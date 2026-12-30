(() => {
  let roomAlbum=null;

  // Keep the wall grid independent of the longest caption. Existing slots stay in DOM order.
  const layout=document.createElement('style');
  layout.textContent=`
    .room-gallery,.room-gallery .room-photo {min-width:0}
    .room-gallery .room-photos {grid-template-columns:repeat(auto-fill,minmax(min(100%,max(156px,25% - 9px)),1fr))}
    .room-gallery .room-photo figcaption {flex-direction:column;align-items:stretch;gap:6px;padding:9px 0 0;font-size:13px}
    .room-gallery .room-photo figcaption>span:first-child {
      white-space:normal;overflow-wrap:anywhere;line-height:1.5;min-height:3em;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;color:var(--v-ink,#594169)
    }
    .room-gallery .room-photo .room-photo-actions {display:flex;gap:6px;align-items:center;justify-content:space-between;overflow:visible}
    .room-gallery .room-photo .room-photo-actions button {
      flex:1;width:auto;height:auto;min-height:44px;padding:5px 3px;border-radius:11px;font-size:12px;line-height:1.4
    }
    .room-gallery .room-photo [data-companion-action=unhang-photo] {background:var(--v-wash,#f3e9fa);color:var(--v-plum,#674480)}
    .room-gallery .room-photo-layout {grid-template-columns:repeat(auto-fit,minmax(min(100%,106px),1fr))}
    .room-gallery .room-photo-layout label {min-width:0;font-size:12px;color:var(--v-muted,#755e7c)}
    .room-gallery .room-photo-layout :is(select,input) {min-height:40px}
    /* Only the photo or notes row shrinks on short screens. */
    .room-photo-viewer[open] {grid-template-rows:auto minmax(0,1fr)}
    .room-photo-viewer figure:not([hidden]) {display:flex;flex-direction:column;overflow:auto}
    .room-photo-viewer figcaption {flex:none}
    .room-photo-viewer .room-album-back:not([hidden]) {min-height:0;overflow:auto}
  `;
  document.head?.append(layout);
  function photoMoment(photo) {
    const value = photo.takenAt || photo.createdAt;
    const time = Date.parse(value?.length === 10 ? value + 'T00:00:00' : value);
    return Number.isFinite(time) ? time : 0;
  }

  function open(photo,{photos:items,loadURL,retryPhoto,readNotes,postNote,draftScope,isAvailable=()=>true}) {
    if (!photo || !isAvailable()) return;
    const photos = [...items].sort((a,b) => photoMoment(a) - photoMoment(b) || Number(a.id) - Number(b.id));
    let index = photos.findIndex(item => Number(item.id) === Number(photo.id));
    if (index < 0) {
      if (!photo.url) return;
      index = photos.length;
      photos.push(photo);
    }
    roomAlbum?.close();
    const focusBefore = document.activeElement;
    const album = document.createElement('dialog');
    album.className = 'room-photo-viewer';
    album.setAttribute('aria-labelledby','room-album-title');
    album.innerHTML = `<header><h2 id="room-album-title">房间回忆册</h2><button type="button" class="room-album-close" aria-label="关闭照片" autofocus>×</button></header>
      <figure><div class="room-album-image"><img alt="" hidden><div class="room-album-status"><p role="status"></p><button type="button" hidden>重试</button></div></div>
      <figcaption><time></time><p class="room-album-caption"></p></figcaption></figure>
      <section class="room-album-back" id="room-album-back" hidden>
        <h3>相框背面</h3><button type="button" data-older hidden>更早的留言</button>
        <ol aria-label="照片留言"></ol><div class="room-note-feedback" role="status"></div>
        <button type="button" data-note-retry hidden>重试读取</button>
        <form><label>留句话<textarea rows="2" required></textarea></label>
        <button type="submit">写到背面</button></form>
      </section>
      <button class="room-album-flip" type="button" aria-controls="room-album-back" aria-expanded="false" hidden>翻到背面留言</button>
      <nav aria-label="翻阅照片"><button type="button" data-room-album-step="-1">上一张</button><output aria-live="polite"></output><button type="button" data-room-album-step="1">下一张</button></nav>`;
    roomAlbum = album;
    const image = album.querySelector('img'), date = album.querySelector('time'), caption = album.querySelector('.room-album-caption');
    const status = album.querySelector('.room-album-status p'), retry = album.querySelector('.room-album-status button');
    const previous = album.querySelector('[data-room-album-step="-1"]'), next = album.querySelector('[data-room-album-step="1"]');
    const count = album.querySelector('output');
    const back=album.querySelector('.room-album-back'), front=album.querySelector('figure');
    const flip=album.querySelector('.room-album-flip'), list=back.querySelector('ol');
    const feedback=back.querySelector('.room-note-feedback'), older=back.querySelector('[data-older]');
    const noteRetry=back.querySelector('[data-note-retry]'), form=back.querySelector('form');
    const field=form.querySelector('textarea'), send=form.querySelector('[type=submit]');
    const busy=new Set();
    let generation=0, threadVersion=0, entries=[], frontPending=false;
    const key=()=>photos[index].id;
    const draftName=id=>'photo:'+draftScope+':'+id;
    const draft=id=>LynnLetters.read(draftName(id)) || {body:'',clientId:''};
    const renderEntries=()=>{
      list.replaceChildren(...entries.map(item=>{
        const li=document.createElement('li'), name=document.createElement('strong'), body=document.createElement('p');
        name.textContent=item.author==='david' ? 'David' : 'Lynn';
        body.textContent=item.body;
        li.append(name,body);
        return li;
      }));
    };
    async function fetchNotes(before) {
      const id=key(),version=++threadVersion;
      feedback.textContent='正在读取留言…';
      older.disabled=true;
      noteRetry.hidden=true;
      try {
        const result=await readNotes(id,before);
        if(version!==threadVersion || !album.open) return;
        entries=before ? [...result.notes,...entries] : result.notes;
        older.hidden=!result.more;
        renderEntries();
        feedback.textContent=entries.length ? '' : '这张照片背面还没有留言。';
      } catch (error) {
        if(version!==threadVersion || !album.open) return;
        feedback.textContent=error.message || '暂时读不到留言。';
        noteRetry.hidden=false;
      } finally {
        if(version===threadVersion) older.disabled=false;
      }
    }
    function drawBack() {
      threadVersion++;
      entries=[];
      back.scrollTop=0;
      renderEntries();
      older.hidden=true;
      field.value=draft(key()).body;
      send.disabled=field.disabled=busy.has(key());
      fetchNotes();
    }
    flip.hidden=!readNotes || !postNote;
    flip.onclick=()=>{
      back.hidden=!back.hidden;
      front.hidden=!back.hidden;
      flip.textContent=back.hidden ? '翻到背面留言' : '翻回照片';
      flip.setAttribute('aria-expanded',String(!back.hidden));
      if (back.hidden) {
        threadVersion++;
        if (frontPending) drawPhoto();
      } else drawBack();
    };
    function saveDraft() {
      const id=key(),previous=draft(id);
      if (!busy.has(id) && previous.body!==field.value) LynnLetters.write(draftName(id),{body:field.value,clientId:''});
    }
    field.oninput=saveDraft;
    field.oncompositionend=saveDraft;
    older.onclick=()=>fetchNotes(entries[0]?.id);
    noteRetry.onclick=()=>fetchNotes();
    form.onsubmit=async event=>{
      event.preventDefault();
      const id=key(),note={...draft(id)},body=field.value.trim();
      if (!body || busy.has(id)) return;
      note.body=field.value;
      note.clientId ||= globalThis.crypto?.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      LynnLetters.write(draftName(id),note);
      busy.add(id);
      field.disabled=send.disabled=true;
      feedback.textContent='正在保存…';
      try {
        await postNote(id,body,note.clientId);
        LynnLetters.clear(draftName(id),note);
        if(album.open && key()===id && !back.hidden) {
          field.value=draft(id).body;
          await fetchNotes();
        }
      } catch (error) {
        if(album.open && key()===id && !back.hidden) feedback.textContent=error.message || '留言还没保存，点按钮重试。';
      } finally {
        busy.delete(id);
        if(album.open && key()===id) field.disabled=send.disabled=false;
      }
    };

    async function drawPhoto() {
      const current = photos[index], render = ++generation;
      previous.disabled = index === 0;
      next.disabled = index === photos.length - 1;
      if (document.activeElement === previous && previous.disabled && !next.disabled) next.focus();
      if (document.activeElement === next && next.disabled && !previous.disabled) previous.focus();
      count.textContent = `${index+1} / ${photos.length}`;
      frontPending = !back.hidden;
      if (frontPending) {
        drawBack();
        return;
      }
      front.scrollTop = 0;
      image.hidden = true;
      image.removeAttribute('src');
      status.textContent = '正在取照片…';
      retry.hidden = true;
      const recordedAt = current.takenAt || current.createdAt;
      const daysOnly = recordedAt?.length === 10;
      const displayDate = new Date(current.takenAt ? current.takenAt + (daysOnly ? 'T00:00:00Z' : 'Z') : current.createdAt);
      date.hidden = !Number.isFinite(displayDate.getTime());
      if (!date.hidden) {
        date.dateTime = recordedAt;
        const format = new Intl.DateTimeFormat('zh-CN',{
          year:'numeric',month:'long',day:'numeric',...(daysOnly ? {} : {hour:'2-digit',minute:'2-digit'}),
          ...(current.takenAt ? {timeZone:'UTC'} : {})
        });
        date.textContent = (current.takenAt ? '拍摄于 ' : '上传于 ') + format.format(displayDate);
      }
      caption.textContent = current.caption || '';
      caption.hidden = !current.caption;
      try {
        const url=await loadURL(current.id);
        if (render !== generation || !album.open) return;
        image.alt = current.caption || '房间里的照片';
        image.src = url;
        await image.decode?.();
        if (render !== generation || !album.open) return;
        status.textContent = '';
        image.hidden = false;
      } catch (error) {
        if (render !== generation || !album.open) return;
        status.textContent = [401,403].includes(error.status) ? '请返回登录并确认查看权限。'
          : error.status===404 ? '照片已移除或不再共享。' : '这张照片暂时没取到，请重试。';
        retry.hidden = false;
      }
    }

    function step(amount) {
      const target = index + amount;
      if (target < 0 || target >= photos.length) return;
      index = target;
      drawPhoto();
    }
    previous.onclick = () => step(-1);
    next.onclick = () => step(1);
    retry.onclick = () => {
      const id = Number(photos[index].id);
      retryPhoto?.(id);
      drawPhoto();
    };
    album.querySelector('.room-album-close').onclick = () => album.close();
    album.addEventListener('keydown', event => {
      if (event.target===field || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    });
    let touch = null;
    image.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      touch = {x:event.clientX,y:event.clientY};
      image.setPointerCapture?.(event.pointerId);
    });
    image.addEventListener('pointerup', event => {
      if (!touch) return;
      const dx = event.clientX - touch.x, dy = event.clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)*1.3) step(dx < 0 ? 1 : -1);
    });
    image.addEventListener('pointercancel', () => { touch = null; });
    album.addEventListener('close', () => {
      generation++;
      threadVersion++;
      album.remove();
      if (roomAlbum === album) {
        roomAlbum = null;
        if (focusBefore?.isConnected && isAvailable()) focusBefore.focus({preventScroll:true});
      }
    });
    const stage = document.fullscreenElement;
    (stage?.matches('.room-3d-stage') ? stage : document.body).appendChild(album);
    album.showModal();
    drawPhoto();
  }

  // Shared by the wall and the album. A failed frame keeps its original
  // texture subscription until an album open, retry, or room teardown.
  function createWall(host, fetchBlob) {
    const urls = new Map(), jobs = new Map(), frames = new Map(), queue = [];
    let active = 0, closed = false;
    const bar = document.createElement('div');
    bar.className = 'wall-load';
    bar.hidden = true;
    const label = document.createElement('span');
    label.setAttribute('role', 'status');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = '重新载入照片';
    bar.append(label, retry);
    host.after(bar);

    function update() {
      const failed = [...frames.values()].filter(f => f.error);
      const denied = failed.some(f => [401,403].includes(f.error.status));
      const missing = failed.some(f => f.error.status === 404);
      bar.hidden = !frames.size;
      retry.hidden = !failed.length;
      label.textContent = denied ? '登录已过期或没有查看权限，请返回登录。'
        : missing ? '部分照片已移除或不再共享，请刷新房间。'
        : failed.length ? failed.length+' 张照片未载入，可重新尝试。'
        : frames.size ? '正在载入照片 · 剩余 '+frames.size+' 张' : '';
    }
    function forget(id) {
      if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
      urls.delete(id);
    }
    async function read(id) {
      const blob = await fetchBlob(id);
      if (closed || !blob?.size || !/^image\/(jpeg|png|webp)$/i.test(blob.type)) throw Error('未取得有效图片');
      const url = URL.createObjectURL(blob);
      try {
        // Decode before handing the URL to the one-shot Three.js texture loader.
        const image = new Image();
        await new Promise((resolve,reject) => {
          image.onload = resolve;
          image.onerror = () => reject(Error('照片解码失败'));
          image.src = url;
        });
        if (closed) throw Error('房间已关闭');
        urls.set(id,url);
        return url;
      } catch (error) { URL.revokeObjectURL(url); throw error; }
    }
    function pump() {
      while (!closed && active < 3 && queue.length) {
        const job = queue.shift();
        active++;
        read(job.id).then(url => {
          const f = frames.get(job.id);
          frames.delete(job.id);
          f?.resolve(url);
          job.resolve(url);
        }, error => {
          const f = frames.get(job.id);
          if (f) {
            const permanent = [400,401,403,404,410,422].includes(error.status);
            if (!closed && !permanent && f.attempts < 2) {
              const delay = ++f.attempts * 900;
              f.timer = setTimeout(() => request(job.id).catch(()=>{}), delay);
            } else f.error = error;
          }
          job.reject(error);
        }).finally(() => {
          jobs.delete(job.id);
          active--;
          update();
          pump();
        });
      }
    }
    function request(id, priority=false) {
      if (closed) return Promise.reject(Error('房间已关闭'));
      if (urls.has(id)) return Promise.resolve(urls.get(id));
      const old = jobs.get(id);
      if (old) {
        const i = queue.indexOf(old);
        if (priority && i>0) queue.unshift(...queue.splice(i,1));
        return old.promise;
      }
      const frame = frames.get(id);
      if (frame) {clearTimeout(frame.timer);frame.error=null;}
      const job = {id};
      job.promise = new Promise((resolve,reject) => Object.assign(job,{resolve,reject}));
      jobs.set(id,job);
      if (priority) queue.unshift(job); else queue.push(job);
      pump();
      update();
      return job.promise;
    }
    function loadFrame(id) {
      if (closed || urls.has(id)) return Promise.resolve(urls.get(id));
      if (!frames.has(id)) {
        const f = {attempts:0};
        f.promise = new Promise(resolve => {f.resolve=resolve;});
        frames.set(id,f);
        request(id).catch(()=>{});
      }
      return frames.get(id).promise;
    }
    function resume() {
      for (const [id,f] of frames) if (f.error) {
        f.attempts=0;
        request(id).catch(()=>{});
      }
    }
    retry.onclick = resume;
    window.addEventListener('online',resume);
    return {
      loadFrame, loadURL:id=>request(id,true), thumbnail:id=>request(id), forget,
      destroy() {
        closed=true;
        window.removeEventListener('online',resume);
        for (const f of frames.values()) {clearTimeout(f.timer);f.resolve(null);}
        frames.clear();
        for (const job of queue.splice(0)) job.reject(Error('房间已关闭'));
        for (const id of urls.keys()) forget(id);
        bar.remove();
      }
    };
  }

  window.LynnRoomAlbum={createWall,open,close:()=>roomAlbum?.close()};
})();
