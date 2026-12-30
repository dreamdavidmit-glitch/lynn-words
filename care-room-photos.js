(() => {
  'use strict';
  const endpoint='https://lynn-words-sync.lynn-words-work.workers.dev';
  const cap=1_500_000;
  let panel=null, session=null, photos=[], supported=false;
  const token=()=>{try{return sessionStorage.getItem('lynn:careAdminToken');}catch(_){return null;}};
  const active=card=>card===panel && session===token();
  const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node;};
  async function api(path,options={}) {
    if (!session || session!==token()) throw Error('请重新登录关心面板。');
    const response=await fetch(endpoint+path,{
      ...options,signal:AbortSignal.timeout(35000),
      headers:{Authorization:'Bearer '+session,...options.headers}
    });
    if (!response.ok) {
      const info=await response.json().catch(()=>null);
      throw Error(info?.error || '照片请求失败，请重试。');
    }
    return response;
  }
  const scope='david';
  const compress=async file=>(await window.LynnRoomPhotoUpload.prepare(file)).blob;
  function renderList() {
    const list=panel.querySelector('.care-mini-list');
    panel.querySelector('[data-album-count]').textContent=photos.length+' / 24 张';
    const occupied=new Map(photos.map(p=>[p.wallSlot,p.id]));
    list.replaceChildren();
    if (!photos.length) list.append(el('p','David 的相册还是空的。'));
    for (const photo of photos) {
      const row=el('article','');
      const title=el('strong',photo.caption || '照片 '+photo.id);
      title.style.cssText='flex-basis:auto;min-width:3em';
      const controls=el('div','');
      controls.style.cssText='display:flex;gap:10px;align-items:center;justify-content:space-between;flex:0 1 205px';
      row.append(title,controls);
      const select=document.createElement('select');
      select.style.width='145px';
      select.setAttribute('aria-label',(photo.caption || '照片 '+photo.id)+'的位置');
      for (let i=-1;i<12;i++) {
        const option=el('option',i<0 ? '仅在相册' : '第 '+(i+1)+' 个画框');
        option.value=String(i);
        option.disabled=i>=0 && occupied.has(i) && occupied.get(i)!==photo.id;
        select.append(option);
      }
      select.value=String(photo.wallSlot);
      select.onchange=()=>perform(async current=>{
        const wallSlot=Number(select.value);
        try {
          await api('/room/photos/'+photo.id,{method:'PATCH',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({wallSlot,frameStyle:photo.frameStyle || 'walnut'})});
        } catch (error) {select.value=String(photo.wallSlot);throw error;}
        if (!active(current)) return;
        // A failed follow-up read does not undo a confirmed move.
        photo.wallSlot=wallSlot;
        const message=wallSlot<0 ? '已从墙上取下，照片还在相册里。' : '已挂到第 '+(wallSlot+1)+' 个画框。';
        try { await refresh(); }
        catch {
          if (!active(current)) return;
          renderList();
          status(message+' 列表未刷新，请稍后刷新相册。');
          return;
        }
        if (active(current)) status(message);
      },row);
      const remove=el('button','删除');
      remove.type='button';
      remove.onclick=()=>{
        if (!confirm('永久删除 David 的这张照片及相框留言？')) return;
        perform(async current=>{
          await api('/room/photos/'+photo.id,{method:'DELETE'});
          if (!active(current)) return;
          await refresh();
          if (active(current)) status('照片已删除。');
        });
      };
      controls.append(select,remove);list.append(row);
    }
  }
  function status(message) {
    const line=panel.querySelector('[role=status]');
    line.style.marginTop=message?'8px':'';
    line.textContent=message;
  }
  async function refresh() {
    const current=panel;
    const data=await (await api('/room/photos')).json();
    if (!active(current)) return;
    supported=Array.isArray(data.davidPhotos);
    if (!supported) throw Error('照片服务尚未更新，请稍后重试。');
    photos=data.davidPhotos;
    renderList();
  }
  async function perform(action,row) {
    const current=panel, fields=current?.querySelector('fieldset');
    if (!fields || fields.disabled || !active(current)) return;
    fields.disabled=true;
    current.querySelector('[data-row-error]')?.remove();
    status('正在处理…');
    try { await action(current); }
    catch(error) {
      if (!active(current)) return;
      const message=error.name==='TimeoutError'?'照片请求超时，请先刷新相册确认结果。':error.message || '操作没完成，请重试。';
      if (row?.isConnected) {
        const hint=el('p',message);
        hint.dataset.rowError='';
        hint.setAttribute('role','alert');
        row.after(hint);
        status('');
      } else status(message);
    } finally {
      fields.disabled=false;
      if (active(current)) current.querySelector('[type=submit]').disabled=!supported;
    }
  }
  function makePanel() {
    const card=document.createElement('section');
    card.className='paper-panel care-david-album';
    card.innerHTML='<div class="panel-heading"><div><span>DAVID’S ROOM</span><h2>David 的窗边相册</h2></div><a class="text-button" href="david-room.html">进入 David 的房间 →</a></div><details><summary>上传和管理照片 <small data-album-count></small></summary><p>挂上墙的照片，两个人都能看到。取下后仍留在 David 的相册里。</p><fieldset><form class="care-soft-form"><label>选择相册里的图片<input name="photo" type="file" accept="image/*,.heic,.heif"></label><label>照片配文（选填）<input name="caption" type="text" maxlength="120" placeholder="想记住这一刻的什么？"></label><button type="submit" disabled>上传到 David 的相册</button></form><p role="status" style="overflow-wrap:anywhere"></p><button type="button" data-discard-upload style="margin:10px 10px 0 0;padding:8px 12px;color:var(--v-plum);background:var(--v-wash)" hidden>丢弃待上传照片</button><button type="button" data-refresh>刷新相册</button><div class="care-mini-list"></div></fieldset></details>';
    const season=window.LynnFestivals?.previewQuery?.();
    if (season) card.querySelector('a[href="david-room.html"]').search=season;
    const details=card.querySelector('details'), form=card.querySelector('form');
    const discard=card.querySelector('[data-discard-upload]'), submit=form.querySelector('[type=submit]');
    const picker=form.elements.photo, caption=form.elements.caption;
    const outbox=window.LynnRoomPhotoUpload;
    let draft=null;
    function showDraft(value) {
      draft=value;
      discard.hidden=!draft;
      picker.closest('label').hidden=!!draft;
      caption.readOnly=!!draft;
      submit.textContent=draft?'重试上传':'上传到 David 的相册';
      if (draft) {
        picker.value='';
        caption.value=draft.caption;
      }
    }
    const retryHint=()=>draft.durable===false?'照片只保留在此页，请先重试，不要刷新。':'照片和配文已留在本机，可以重试上传。';
    const reload=()=>perform(async()=>{
      // A failed list read must not hide a locally saved retry.
      const [remote,local]=await Promise.allSettled([refresh(),outbox.get(scope)]);
      if (!active(card)) return;
      if (local.status==='rejected') throw local.reason;
      showDraft(local.value);
      if (remote.status==='rejected') throw remote.reason;
      status(draft?retryHint():'');
    });
    details.ontoggle=()=>{if (details.open&&!supported) reload();};
    card.querySelector('[data-refresh]').onclick=reload;
    discard.onclick=()=>perform(async()=>{
      await outbox.clear(scope);
      form.reset();showDraft(null);
      if (active(card)) status('已丢弃待上传的照片和配文。');
    });
    form.onsubmit=event=>{
      event.preventDefault();
      const file=picker.files[0];
      if (!supported || !active(card)) return;
      perform(async()=>{
        if(!draft && !file)throw Error('请先选择照片。');
        if(!draft){
          status('正在整理照片…');
          const [blob,takenAt]=await Promise.all([compress(file),Promise.resolve().then(()=>window.LynnPhotoDates?.fromFile(file)).catch(()=>null)]);
          if(!active(card))return;
          const next={id:crypto.randomUUID(),caption:caption.value.trim(),blob,takenAt};
          next.durable=await outbox.save(scope,next);
          if(!active(card))return;
          showDraft(next);
        }
        status('正在上传照片…');
        const headers={'Content-Type':draft.blob.type,'X-Photo-Caption':encodeURIComponent(draft.caption)};
        if(draft.takenAt)headers['X-Photo-Taken-At']=draft.takenAt;
        let created;
        try{
          created=await (await api('/room/photos?upload='+encodeURIComponent(draft.id),{method:'POST',headers,body:draft.blob})).json();
          if(!Number.isSafeInteger(created?.photo?.id)||created.photo.id<1)throw Error('还没收到上传确认。');
        }catch(err){
          const reason=err.name==='TypeError'||err.name==='TimeoutError'?'网络暂时没连上。'
            : err.name==='SyntaxError'?'还没收到上传确认。':err.message;
          throw Error(reason+' '+retryHint());
        }
        if(!active(card))return;
        await outbox.clear(scope);
        if(!active(card))return;
        form.reset();showDraft(null);
        // A retry after a lost acknowledgement may already be in the refreshed list.
        photos=[created.photo,...photos.filter(p=>p.id!==created.photo.id)];
        renderList();
        status(created.photo.wallSlot<0 ? '已存进相册；有空画框后可再挂上去。' : '已挂上第 '+(created.photo.wallSlot+1)+' 个画框。');
      });
    };
    return card;
  }
  window.LynnCarePhotos=Object.freeze({compress});
  window.addEventListener('lynn-care-rendered',()=>{
    const content=document.querySelector('.care-content'), current=token();
    if (!content || !current) return;
    if (!panel || session!==current) {
      panel?.remove();
      session=current;photos=[];supported=false;panel=makePanel();
    }
    if (!content.contains(panel)) content.prepend(panel);
  });
})();
