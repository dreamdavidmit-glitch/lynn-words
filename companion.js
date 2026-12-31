(function (root) {
  'use strict';

  let context = null;
  let photoBusy=false, photoMessage="", photoDraft=null, photoSelection=null, photoCaption='';
  let photoDraftLoading=true, photoPreviewBlob=null, photoPreviewURL='';
  const photoScope=location.pathname.endsWith("/room-preview.html")?"preview-lynn":"lynn";
  let cloud = {companion:{active:false}, milestones:[], surprises:[], photos:[]};
  let loading = null;
  let loaded = false;
  let error = '';
  let room3D = null;
  let room3DModule = null;
  let room3DLoader = null;
  let roomObserver = null;
  let roomPhotosKey = '';
  let wall = null;
  const captionEdits = new Map();
  const moodChoices={exhausted:['😴','超级累','轻松一点'],tired:['🌙','有点累','今天变轻'],low:['🌧️','心情低落','慢慢来'],okay:['☁️','还可以','舒服就好'],good:['✨','状态很好','多走一点'],excited:['🌈','超开心','跟着好心情走']};
  const roomSlots = ['正墙中下','正墙左下','正墙右下','正墙左上','正墙中左上','正墙中右上','正墙右上','左墙前','左墙后','右墙前','右墙中','右墙后'];
  const roomFrames = {walnut:'胡桃木框', champagne:'香槟金框', black:'黑色细框'};
  const roomFurniture = ['bed','lamp','rug','plant','outfit'];
  let wishSending = false;
  let wishStatus = '';
  let wishAttempt = null;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const connected = () => !!root.LynnSync?.connected?.();
  function roomTheme() {
    if (new URLSearchParams(root.location?.search).get('room-style')==='christmas') return 'christmas';
    if (root.location?.pathname?.endsWith('/room-preview.html') && new URLSearchParams(root.location.search).get('room-style')==='everyday') return '';
    if (root.LynnChristmas?.info?.()) return 'christmas';
    return root.LynnFestivals?.info?.()?.slug || '';
  }

  async function load({afterWrite = false} = {}) {
    if (!connected()) return;
    if (loading) {
      if (!afterWrite) return loading;
      await loading;
      return load({afterWrite});
    }
    loading = refreshCloud();
    try { await loading; }
    finally { loading = null; }
  }

  async function refreshCloud() {
    let refresh = true;
    try {
      const next = await root.LynnSync.companion();
      if (!connected()) return;
      const room = document.querySelector('.monster-room');
      const {wishes:priorWishes, ...prior} = cloud;
      const {wishes:nextWishes, ...current} = next;
      if (loaded && !error && room?.dataset.roomTheme === roomTheme() &&
          JSON.stringify(prior) === JSON.stringify(current)) refresh = false;
      cloud = next; loaded = true; error = '';
      if (!refresh && JSON.stringify(priorWishes) !== JSON.stringify(nextWishes)) renderRoomWishes();
    }
    catch (reason) { error = reason.message || '陪伴空间暂时没有连上云端。'; }
    finally { if (refresh) inject(); }
  }

  function moodHTML() {
    const mood=context?.mood;
    if(mood){
      const choice=mood.feeling||mood.level, level=Object.hasOwn(moodChoices,choice)?choice:'okay';
      const [symbol,title]=moodChoices[level];
      return `<section class="companion-card mood-saved" data-weather="${level}">
        <div class="saved-mood weather-intro"><div><span class="companion-label">TODAY'S FEELING</span>
          <h3>${title}</h3><p>${mood.note ? escape(mood.note) : '今天不用解释太多，照顾好自己的节奏就好。'}</p>
          <small>小紫怪已经按这个心情调整了今天的任务。</small></div>
          <span class="weather-imprint" aria-hidden="true"><i class="weather-symbol">${symbol}</i></span>
        </div></section>`;
    }
    return `<section class="companion-card mood-card"><div class="weather-intro"><div><span class="companion-label">A SOFT CHECK-IN</span><h2>今天心里是什么天气？</h2><p>选个心情，今天的任务会跟着调整。想写几句也可以，只有你和管理员能看到。</p></div><span class="weather-imprint" aria-hidden="true"><i class="weather-symbol"></i></span></div><form class="mood-form"><div class="mood-options">${Object.entries(moodChoices).map(([id,[icon,title,hint]])=>`<label><input type="radio" name="level" value="${id}" required><span><i aria-hidden="true" class="weather-symbol">${icon}</i><b>${title}</b><small>${hint}</small></span></label>`).join('')}</div><textarea name="note" rows="2" placeholder="想写的话就留在这里…" aria-label="写下今天的情绪"></textarea><button type="submit">收好今天的心情</button></form></section>`;
  }

  function companionHTML() {
    if (!cloud.companion?.active) return '';
    return `<div class="companion-presence" role="status"><span><i></i>有人正在远处陪你一起认真</span><small>不催你，也不看答案，只是安静在这里。</small></div>`;
  }

  // Keep opened letters in this page only. The existing API owns delivery and
  // records the first open; a second read in this visit must not POST again.
  const openedLetters = new Map();
  let opening = false, deliveryError = '', visit = 0;
  function waitingLetter() {
    return (cloud.surprises || []).find(item =>
      item.unlockDate <= (context?.date || '') && !openedLetters.has(Number(item.id)));
  }
  function paintDelivery() {
    const old = document.querySelector('#app .post-delivery');
    const anchor = context?.route==='home' ? document.querySelector('#app .learning-focus') :
      context?.lessonFinished ? document.querySelector('#app .result') : null;
    const letter=waitingLetter(), ready=context?.goalDone;
    if (!anchor || !connected() || (!letter && !openedLetters.size)) {old?.remove();return;}
    const id=Number(letter?.id), theme=root.LynnPost?.stamp(letter?.gift);
    const left=Math.max(0,(context?.plan?.target||0)-(context?.newToday||0));
    const sealed=letter?`<div class="post-envelope" data-scene="${theme?.scene||'letter'}">
      ${ready?'<i class="post-mini" aria-hidden="true"></i>':`<button type="button" class="post-mini" aria-label="完成目标后可拆信" data-companion-action="open-surprise" data-id="${id}" disabled></button>`}
      <div><strong>${ready?'David 的信，可以拆啦':'David 给你留了一封信'}</strong>
        <p>${ready?'今天的新词目标完成了。':left?`再认识 ${left} 个新词，就能拆开。`:'完成今天的新词目标就能拆开。'}</p>
      </div>
      ${ready?`<button type="button" aria-haspopup="dialog" data-companion-action="open-surprise" data-id="${id}" ${opening?'disabled':''}>${opening?'正在拆信…':deliveryError?'重试拆信':'打开惊喜信 →'}</button>`:''}
    </div>`:'';
    const read=[...openedLetters.values()].reverse().map(item=>{
      const word=root.LynnPost?.unfold(item).paper.word;
      return `<button type="button" aria-haspopup="dialog" data-companion-action="reread" data-id="${Number(item.id)}">
        再读 · ${escape(word||item.gift)}${openedLetters.size>1?' / '+escape(item.unlockDate.slice(5)):''}</button>`;
    }).join('');
    const html=sealed+(deliveryError && letter?`<p class="post-failure" role="status">${escape(deliveryError)}</p>`:'')+
      (read?`<div class="post-archive"><span>这次拆过的信</span>${read}</div>`:'');
    const box=old||document.createElement('section');
    if(box.postMarkup===html)return;
    box.className='post-delivery';
    box.setAttribute('aria-label','David 的来信');
    box.postMarkup=html;
    box.innerHTML=html;
    if(!old)anchor.after(box);
  }

  function roomWishHTML() {
    return `<details class="room-wish">
      <summary>想添件家具？</summary>
      <p>写下想放进房间的家具，可以顺便说说喜欢的颜色或摆放位置。提交后由管理者决定要扣多少星光。</p>
      <form data-room-wish>
        <label>家具愿望<textarea name="body" maxlength="180" rows="3" required placeholder="比如：想在沙发旁放一张浅木色边几。"></textarea></label>
        <button type="submit">送出愿望</button>
      </form>
      <p data-wish-status role="status" hidden></p>
      <ul data-wish-list aria-label="家具愿望记录"></ul>
    </details>`;
  }

  function renderRoomWishes() {
    const panel = document.querySelector('.room-wish');
    if (!panel) return;
    const status = panel.querySelector('[data-wish-status]');
    status.textContent = wishStatus;
    status.hidden = !wishStatus;
    const button = panel.querySelector('button');
    button.disabled = wishSending;
    button.textContent = wishSending ? '正在送出…' : '送出愿望';
    panel.querySelector('textarea').readOnly = wishSending;
    panel.querySelector('[data-wish-list]').innerHTML = (cloud.wishes || []).map(wish => {
      const label = wish.status === 'approved' ? (wish.cost ? `已确认 · 扣除 ${Number(wish.cost)} 点星光` : '已确认 · 免费') :
        wish.status === 'declined' ? '暂不安排' : '待处理';
      return `<li><span>${escape(wish.body)}</span><small>${label}</small></li>`;
    }).join('');
  }

  function photoCaptionEditor(photo) {
    const edit=captionEdits.get(Number(photo.id)), label=photo.caption?'编辑配文':'补写配文';
    return `<details class="room-photo-caption-edit" ${edit?.open?'open':''}><summary>${label}</summary><form data-room-caption-edit>
      <label>照片配文<textarea name="caption" rows="2" maxlength="120" placeholder="写一句这张照片的回忆" ${edit?.busy?'readonly':''}>${escape(edit?.value??photo.caption??'')}</textarea></label>
      <button class="btn compact" type="submit" ${edit?.busy?'disabled':''}>保存配文</button><p role="status">${escape(edit?.status||'')}</p></form></details>`;
  }

  function editCaptionState(node) {
    const id=Number(node.closest('.room-photo')?.dataset.photoId);
    if(!Number.isSafeInteger(id)||id<1)return null;
    if(!captionEdits.has(id))captionEdits.set(id,{});
    return {id,edit:captionEdits.get(id)};
  }

  function roomHTML() {
    const theme = roomTheme();
    const photoList = cloud.photos || [];
    const occupiedSlots = new Map(photoList.map((photo,index) => [Number.isInteger(Number(photo.wallSlot)) ? Number(photo.wallSlot) : index, Number(photo.id)]));
    const photos = photoList.map((photo,index) => {
      const slot = Number(photo.wallSlot)===-1?-1:Number.isInteger(Number(photo.wallSlot)) && Number(photo.wallSlot) >= 0 && Number(photo.wallSlot) < roomSlots.length ? Number(photo.wallSlot) : index;
      const frameStyle = roomFrames[photo.frameStyle] ? photo.frameStyle : 'walnut';
      const slotOptions = `<option value="-1" ${slot===-1?'selected':''}>未上墙 · 保留在相册</option>`+roomSlots.map((name,slotIndex) => `<option value="${slotIndex}" ${slotIndex === slot ? 'selected' : ''} ${occupiedSlots.has(slotIndex) && occupiedSlots.get(slotIndex) !== Number(photo.id) ? 'disabled' : ''}>${slotIndex + 1} · ${name}</option>`).join('');
      const frameOptions = Object.entries(roomFrames).map(([value,name]) => `<option value="${value}" ${value === frameStyle ? 'selected' : ''}>${name}</option>`).join('');
      return `<figure class="room-photo" data-photo-id="${photo.id}"><div class="room-photo-frame"><span data-photo-status>正在取照片…</span><button type="button" class="room-photo-open" data-companion-action="open-room-photo" data-id="${photo.id}" aria-label="在回忆册中查看${escape(photo.caption || '照片')}"><img data-room-photo="${photo.id}" alt=""></button><button type="button" class="photo-retry" data-companion-action="retry-photo" data-id="${photo.id}">重新加载</button></div><figcaption><span>${escape(photo.caption || '房间里的小照片')}</span><span class="room-photo-actions">${slot>=0?`<button type="button" data-companion-action="unhang-photo" data-id="${photo.id}">从墙上取下</button>`:'<small>未上墙</small>'}<button type="button" data-companion-action="delete-photo" data-id="${photo.id}">删除照片</button></span></figcaption>${photoCaptionEditor(photo)}<div class="room-photo-layout"><label>3D 位置<select data-room-photo-slot>${slotOptions}</select></label><label>画框<select data-room-photo-frame>${frameOptions}</select></label><label class="room-photo-date">拍摄日期<input type="date" data-room-photo-date value="${escape(photo.takenAt?.slice(0,10) || '')}" aria-label="拍摄日期"></label></div></figure>`;
    }).join('');
    return `<section class="companion-card room-card"><div class="room-copy"><h2 tabindex="-1">Lynn 的 3D 房间</h2><button type="button" class="room-back" data-space="today">← 返回学习</button><button type="button" class="universe-room" data-universe="room">✧ 小小宇宙</button></div>
      <div class="monster-room" data-room-theme="${escape(theme)}">
        <div class="room-3d-stage" aria-hidden="true"></div>
        <div class="room-load-idle"><button type="button" data-companion-action="open-room">打开 3D 房间</button></div>
        <div class="room-load-error" hidden><p role="status"></p><button type="button" data-companion-action="retry-room">重新加载房间</button></div>
      </div>
      ${roomWishHTML()}<div class="room-gallery"><div class="room-gallery-head"><div><h3>房间照片墙</h3><p>相册可以保存 24 张，墙上可挂 12 张。照片取下后仍在相册里。</p></div></div>
      <form class="room-photo-composer" data-room-photo-composer aria-label="上传房间照片">
        <label class="photo-upload">从相册选择<input aria-label="从相册选择照片" type="file" accept="image/*,.heic,.heif" data-room-upload></label>
        <div class="room-photo-compose-frame room-photo-frame" data-room-upload-frame><span>照片预览</span><img alt="待上传照片预览" data-room-upload-preview hidden></div>
        <label class="photo-caption room-photo-compose-caption">照片配文（选填）<input type="text" maxlength="120" data-room-caption placeholder="想记住这一刻的什么？"></label>
        <div class="room-photo-compose-actions"><button class="btn compact" type="submit" data-room-submit disabled>上传到照片墙</button><button class="btn compact secondary" type="button" data-companion-action="discard-upload" hidden>取消选择</button></div>
        <p role="status" data-room-upload-status></p>
      </form><div class="room-photos">${photos || '<p class="room-photo-empty">照片墙还是空的，第一张由你来选。</p>'}</div></div></section>`;
  }

  function milestonesHTML() {
    const items = cloud.milestones || [];
    return `<section class="companion-card milestone-card"><h2>Lynn 的私人纪念册</h2><p>第一次背词、记住第 100 个词、学完第一本词书，都可以在这里回看。</p>${items.length ? `<div class="milestone-line">${items.slice(0, 8).map(item => `<article><i>✦</i><div><time>${new Date(item.achievedAt).toLocaleDateString('zh-CN',{month:'long',day:'numeric'})}</time><h3>${escape(item.title)}</h3><p>${escape(item.detail)}</p></div></article>`).join('')}</div>` : '<div class="milestone-empty">完成第一次练习后，这里会留下第一条纪念。</div>'}</section>`;
  }

  function inject() {
    if (document.fullscreenElement?.matches('.room-3d-stage')) {
      document.addEventListener('fullscreenchange', inject, {once:true});
      return;
    }
    paintDelivery();
    const previous = document.querySelector('.companion-space');
    const focused = previous?.contains(document.activeElement) ? document.activeElement : null;
    const oldRoom = previous?.querySelector('.room-card');
    const oldMood = previous?.querySelector('.mood-card');
    const oldWish = oldRoom?.querySelector('.room-wish');
    const oldComposer = oldRoom?.querySelector('[data-room-photo-composer]');
    const hero = context?.route === 'home' ? document.querySelector('#app .hero') : null;
    const photosKey = JSON.stringify([cloud.photos||[],cloud.davidPhotos||[]]);
    const keepRoom = !!hero && oldRoom?.querySelector('.monster-room')?.dataset.roomTheme === roomTheme() && roomPhotosKey === photosKey;
    const reopenRoom = !!hero && !!oldRoom?.querySelector('.room-3d-ready, .room-3d-stage.is-loading');
    if (!keepRoom) {
      roomObserver?.disconnect();
      roomObserver = null;
      room3D?.destroy?.(); room3D = null;
      wall?.destroy(); wall = null;
    }
    document.querySelector('.companion-presence')?.remove();
    if (!hero) { previous?.remove(); return; }
    if (cloud.companion?.active) hero.insertAdjacentHTML('beforebegin', companionHTML());
    const space = document.createElement('div');
    space.className = 'companion-space';
    space.innerHTML = `${error ? `<div class="companion-error">${escape(error)}</div>` : ''}${moodHTML()}${keepRoom ? '<div data-room-placeholder></div>' : roomHTML()}${milestonesHTML()}`;
    const target = document.querySelector('#app .today-card') || hero.nextElementSibling || hero;
    target.insertAdjacentElement('afterend', space);
    if (oldMood && !context.mood) space.querySelector('.mood-card').replaceWith(oldMood);
    else {
      const form=space.querySelector('.mood-form');
      if(form)form.orbit=root.LynnMoodStar?.field(form,new Date(Date.now()+28800000).toISOString().slice(0,10),form.querySelector('[type=submit]'));
      root.LynnLetters?.mount(form, 'mood');
    }
    if (keepRoom) space.querySelector('[data-room-placeholder]').replaceWith(oldRoom);
    else {
      if (oldWish) space.querySelector('.room-wish').replaceWith(oldWish);
      else root.LynnLetters?.mount(space.querySelector('.room-wish form'), 'room-wish');
      if (oldComposer) space.querySelector('[data-room-photo-composer]').replaceWith(oldComposer);
      roomPhotosKey = photosKey;
      wall=root.LynnRoomAlbum.createWall(space.querySelector('.room-copy'),id=>root.LynnSync.roomPhoto(id));
      observeRoom(space.querySelector('.room-card'), reopenRoom);
    }
    previous?.remove();
    photoStatus();
    if (focused?.isConnected) focused.focus({preventScroll:true});
    renderRoomWishes();
  }

  function observeRoom(card, reopenRoom) {
    const room = card?.querySelector('.monster-room'), gallery = card?.querySelector('.room-gallery');
    if(!room || !gallery)return; // The countdown view deliberately has no 3D or gallery nodes.
    const isPreview = root.location?.pathname?.endsWith('/room-preview.html');
    if (isPreview || !root.IntersectionObserver) hydratePhotos(gallery);
    else {
      roomObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !entry.target.isConnected) continue;
          observer.unobserve(entry.target);
          if (entry.target === room) mount3DRoom(room);
          else hydratePhotos(gallery);
        }
      }, {rootMargin: '180px 0px'});
      roomObserver.observe(gallery);
      if (!reopenRoom) roomObserver.observe(room);
    }
    if (isPreview || reopenRoom) mount3DRoom(room);
  }

  // Returning to Today only hides the card; it does not disconnect the stage.
  // Reuse a pending engine, but only start its fallback or scene for an open room.
  const localPreview = root.location?.pathname?.endsWith('/room-preview.html');
  const roomOpen = () => localPreview || !!document.querySelector('#app .main[data-view="room"] .room-3d-stage');

  function loadRoom3DEngine() {
    if (root.LynnRoom3D) return Promise.resolve(root.LynnRoom3D);
    if (room3DLoader) return room3DLoader;
    const localAssets = root.location?.protocol === 'file:' && !root.LynnRoomLocalAssets ? new Promise((resolve,reject) => {
      const pack = document.createElement('script');
      pack.src = 'room3d.assets.local.js';
      pack.onload = resolve;
      pack.onerror = () => reject(new Error('请先生成本地房间素材包，或从本地预览网址打开'));
      document.head.appendChild(pack);
    }) : Promise.resolve();
    // One compressed request on the critical path; modules remain a fallback.
    const bundled = () => localAssets.then(() => new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'room3d.bundle.js?v=focus92';
      script.async = true;
      script.dataset.room3dEngine = 'true';
      script.onload = () => root.LynnRoom3D ? resolve(root.LynnRoom3D) : reject(new Error('3D engine did not initialize'));
      script.onerror = () => reject(new Error('3D engine could not be loaded'));
      document.head.appendChild(script);
    }));
    room3DLoader = bundled().catch(error=>{
      if(!/^https?:$/.test(root.location?.protocol) || !roomOpen())throw error;
      return import('./room3d.js?v=focus92').then(engine => (root.LynnRoom3D = engine));
    });
    room3DLoader = room3DLoader.catch(error => { room3DLoader = null; throw error; });
    return room3DLoader;
  }

  async function mount3DRoom(room) {
    const stage = room?.querySelector('.room-3d-stage');
    const active = () => stage?.isConnected && roomOpen();
    if (!active() || stage.classList.contains('is-loading') || room3D) return;
    roomObserver?.unobserve(room);
    const idle = room.querySelector('.room-load-idle');
    idle.hidden = true;
    const failure = room.querySelector('.room-load-error');
    failure.hidden = true;
    stage.classList.add('is-loading');
    try {
      room3DModule ||= await loadRoom3DEngine();
      if (!active()) return;
      if (!room3DModule.supportsRoom3D()) throw new Error('当前浏览器无法打开 3D 房间。');
      const photos=cloud.photos || [], davidPhotos=cloud.davidPhotos || [];
      const exchange=localPreview ? room3DModule.createPreviewRoomExchange('lynn') : (connected() ? root.LynnSync?.roomLive : null);
      room3D = room3DModule.mountRoom3D(stage, {together:!localPreview&&connected()?root.Duo?.request:null,owned:roomFurniture, photos, davidPhotos, photoCatalog:[...photos,...davidPhotos], loadPhotoURL:wall.loadFrame, theme:room.dataset.roomTheme, onPhoto:show3DPhoto, exchange, liveSpeech:!localPreview, kitchenEnabled:!localPreview&&connected(), kitchenMail:!localPreview&&connected()?root.LynnSync?.kitchenMail:null, outboxKey:'lynn:glass-outbox:'+(localPreview?'preview:':'')+'lynn'});
    } catch (reason) {
      if (!active()) return;
      console.warn('[Lynn room] 3D load failed:', reason);
      failure.querySelector('p').textContent = '3D 房间暂时没打开。可以重试，或用支持 3D 的浏览器打开。';
      failure.hidden = false;
    } finally {
      stage.classList.remove('is-loading');
      if (!room3D && failure.hidden) idle.hidden = false;
    }
  }

  async function showPhoto(image, url) {
    const frame = image.closest('.room-photo-frame');
    frame?.classList.remove('loaded', 'failed');
    const ready = new Promise((resolve, reject) => {
      image.addEventListener('load', resolve, {once:true});
      image.addEventListener('error', () => reject(new Error('照片解码失败')), {once:true});
    });
    image.src = url;
    if (!(image.complete && image.naturalWidth > 0)) await ready;
    if (typeof image.decode === 'function') await image.decode().catch(() => {});
    frame?.classList.add('loaded');
  }

  async function hydratePhoto(image, force = false) {
    const id = Number(image.dataset.roomPhoto), frame = image.closest('.room-photo-frame');
    const status = frame?.querySelector('[data-photo-status]');
    try {
      if (force) wall.forget(id);
      const url = await wall.thumbnail(id);
      await showPhoto(image, url);
    } catch (_) {
      frame?.classList.remove('loaded');
      frame?.classList.add('failed');
      if (status) status.textContent = '照片暂时没取到';
    }
  }

  async function hydratePhotos(card) {
    await Promise.allSettled([...card.querySelectorAll('img[data-room-photo]')].map(image => hydratePhoto(image)));
  }

  function photoStatus(){
    const panel=document.querySelector('[data-room-photo-composer]');if(!panel)return;
    const photo=photoDraft||photoSelection,blob=photo?.blob;
    if(photoPreviewBlob!==blob){
      if(photoPreviewURL)URL.revokeObjectURL(photoPreviewURL);
      photoPreviewBlob=blob;photoPreviewURL=blob?URL.createObjectURL(blob):'';
    }
    const frame=panel.querySelector('[data-room-upload-frame]'), img=panel.querySelector('[data-room-upload-preview]');
    frame.classList.toggle('loaded',!!blob);img.hidden=!blob;
    if(blob&&img.getAttribute('src')!==photoPreviewURL)img.src=photoPreviewURL;
    else if(!blob&&img.hasAttribute('src'))img.removeAttribute('src');
    const text=photoMessage||(photoDraft?'上次的照片和配文已留在本机，可以重试上传。':'选图后可以在相框下面写一句，再上传。');
    const status=panel.querySelector('[data-room-upload-status]');
    if(status.textContent!==text)status.textContent=text;
    panel.querySelector('[data-room-upload]').disabled=photoBusy||photoDraftLoading||!!photoDraft;
    const caption=panel.querySelector('[data-room-caption]'), value=photoDraft?.caption??photoCaption;
    if(caption.value!==value)caption.value=value;
    caption.readOnly=photoBusy||!!photoDraft;
    const submit=panel.querySelector('[data-room-submit]');
    submit.disabled=photoBusy||photoDraftLoading||!photo;
    submit.textContent=photoDraft?'重试上传':'上传到照片墙';
    const discard=panel.querySelector('[data-companion-action="discard-upload"]');
    discard.hidden=!photo;discard.disabled=photoBusy;
    discard.textContent=photoDraft?'丢弃待上传照片':'取消选择';
  }
  Promise.resolve(root.LynnRoomPhotoUpload?.get(photoScope)).then(x=>{photoDraft=x||null;}).finally(()=>{photoDraftLoading=false;photoStatus();});
  async function selectPhoto(file){
    if(photoBusy||photoDraftLoading||photoDraft)return;
    photoBusy=true;photoSelection=null;photoMessage='正在准备预览…';photoStatus();
    try{
      const [prepared,takenAt]=await Promise.all([root.LynnRoomPhotoUpload.prepare(file),Promise.resolve().then(()=>root.LynnPhotoDates?.fromFile(file)).catch(()=>null)]);
      photoSelection={blob:prepared.blob,takenAt};
      photoMessage='照片还没上传。可以在相框下面写一句，再点「上传到照片墙」。';
    }catch(reason){photoMessage=reason?.message||'这张照片无法预览，请另选一张。';}
    finally{photoBusy=false;photoStatus();}
  }
  async function sendPhoto(){
    if(photoBusy||photoDraftLoading||(!photoDraft&&!photoSelection))return;
    photoBusy=true;photoMessage='正在准备上传…';photoStatus();
    try{
      if(!photoDraft){
        photoDraft={...photoSelection,id:crypto.randomUUID(),caption:photoCaption.trim()};
        photoSelection=null;
        if(!await root.LynnRoomPhotoUpload.save(photoScope,photoDraft))photoDraft.memoryOnly=true;
      }
      if(navigator.onLine===false)throw Error('暂未联网。');
      if(!connected()) { root.LynnSync?.open?.();throw Error('请登录后重试上传。'); }
      const draft=photoDraft;
      photoMessage='正在上传…';photoStatus();
      const result=await root.LynnSync.uploadRoomPhoto(draft.blob,draft.caption,draft.takenAt,draft.id);
      if(!Number.isSafeInteger(result?.photo?.id)||result.photo.id<1)throw Error('上传结果暂未确认，请点重试。');
      photoDraft=null;photoCaption='';await root.LynnRoomPhotoUpload.clear(photoScope);
      cloud.photos=[result.photo,...(cloud.photos||[]).filter(p=>p.id!==result.photo.id)];
      photoMessage=result?.photo?.wallSlot<0?'已存进相册，可以选空画框挂上。':'照片已挂上墙。';
      inject();
      try{await load({afterWrite:true});}catch{}
    }catch(reason){
      const message=reason?.name==='TypeError'||reason?.name==='TimeoutError'?'网络暂时没连上。':reason?.message||'照片暂时没传上去。';
      photoMessage=message+(photoDraft?(photoDraft.memoryOnly?' 当前页已保留照片，请勿刷新，稍后点重试。':' 这张照片已保留在本机，稍后点重试。'):'');
    }finally{photoBusy=false;photoStatus();}
  }

  function showLetter(letter) {
    if(root.LynnPost) return root.LynnPost.read(letter,{
      onReturn:()=>document.querySelector(`.post-delivery [data-companion-action="reread"][data-id="${Number(letter.id)}"]`)?.focus({preventScroll:true})
    });
    const layer = document.createElement('div'); layer.className = 'surprise-modal';
    layer.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="surprise-title"><button type="button" data-companion-action="close-letter" aria-label="关闭">×</button><div class="opened-gift">${escape(letter.gift)}</div><span class="companion-label">JUST FOR LYNN</span><h2 id="surprise-title">今天的惊喜信</h2><p>${escape(letter.body).replace(/\n/g,'<br>')}</p><small>完成今天的目标以后，它才来到你手里。</small></section>`;
    document.body.appendChild(layer); requestAnimationFrame(() => layer.classList.add('show'));
  }

  function show3DPhoto(photo) {
    root.LynnRoomAlbum.open(photo,{
      photos:(photo.owner==='david' ? cloud.davidPhotos : cloud.photos) || [],loadURL:wall.loadURL,isAvailable:connected,
      draftScope:location.pathname.endsWith('/room-preview.html') ? 'preview-lynn' : 'lynn',
      readNotes:root.LynnSync?.roomPhotoNotes,postNote:root.LynnSync?.postRoomPhotoNote,
      retryPhoto:wall.forget
    });
  }

  document.addEventListener('submit', event => {
    const wish = event.target.closest('[data-room-wish]');
    if (wish) {
      event.preventDefault();
      if (wishSending) return;
      if (!connected()) { root.LynnSync?.open?.(); return; }
      const text = wish.elements.body.value.trim();
      if (!text) { wishStatus = '请先写下想添的家具。'; renderRoomWishes(); return; }
      wishAttempt = wishAttempt?.text === text ? wishAttempt : {text, key:crypto.randomUUID()};
      wishSending = true;
      wishStatus = '';
      renderRoomWishes();
      root.LynnSync.submitRoomWish(text,wishAttempt.key).then(({wish:created}) => {
        cloud.wishes = [created,...(cloud.wishes || []).filter(item => item.id !== created.id)];
        wish.reset();
        root.LynnLetters?.clear('room-wish');
        wishAttempt = null;
        wishStatus = '愿望送到啦。处理结果会留在这里。';
      }).catch(reason => { wishStatus = reason.message || '愿望暂时没送到，可以再试一次。'; })
        .finally(() => { wishSending = false; renderRoomWishes(); });
      return;
    }
    const form = event.target.closest('.mood-form'); if (!form) return;
    event.preventDefault(); const data = new FormData(form), level = String(data.get('level') || ''), note = String(data.get('note') || '').trim();
    root.dispatchEvent(new CustomEvent('lynn-mood-submit', {detail:{level, note,orbit:form.orbit?.snapshot()}}));
  });

  document.addEventListener('change', async event => {
    const dateInput = event.target.closest('[data-room-photo-date]');
    if (dateInput) {
      const id = Number(dateInput.closest('.room-photo')?.dataset.photoId);
      const photo = cloud.photos.find(item => Number(item.id) === id);
      if (!photo) return;
      const previous = photo.takenAt?.slice(0,10) || '';
      if (dateInput.value === previous) return;
      dateInput.disabled = true;
      try {
        await root.LynnSync.updateRoomPhotoDate(id,dateInput.value || null);
        await load({afterWrite:true});
      } catch (reason) {
        dateInput.value = previous;
        error = reason.message || '拍摄日期没有保存，请再试一次。';
        inject();
      } finally { dateInput.disabled = false; }
      return;
    }
    const layoutInput = event.target.closest('[data-room-photo-slot], [data-room-photo-frame]');
    if (layoutInput) {
      const figure = layoutInput.closest('.room-photo'), id = Number(figure?.dataset.photoId);
      const wallSlot = Number(figure?.querySelector('[data-room-photo-slot]')?.value);
      const frameStyle = String(figure?.querySelector('[data-room-photo-frame]')?.value || 'walnut');
      const controls = [...(figure?.querySelectorAll('select') || [])]; controls.forEach(control => { control.disabled = true; });
      try { await root.LynnSync.updateRoomPhotoLayout(id, wallSlot, frameStyle); await load({afterWrite:true}); }
      catch (reason) {
        const photo = cloud.photos.find(item => Number(item.id) === id);
        if (photo) {
          figure.querySelector('[data-room-photo-slot]').value = photo.wallSlot;
          figure.querySelector('[data-room-photo-frame]').value = photo.frameStyle || 'walnut';
        }
        error = reason.message || '照片位置没有保存，请再试一次。'; inject();
      }
      finally { controls.forEach(control => { control.disabled = false; }); }
      return;
    }
    const input = event.target.closest('[data-room-upload]'); if (!input) return;
    const file = input.files?.[0]; if (!file) return;
    input.value='';
    await selectPhoto(file);
  });

  document.addEventListener('input', event => {
    if(event.target.matches('[data-room-caption]'))photoCaption=event.target.value;
    if(event.target.matches('[data-room-caption-edit] textarea')){
      const state=editCaptionState(event.target);
      if(state)state.edit.value=event.target.value;
    }
  });
  document.addEventListener('toggle', event => {
    if(!event.target.matches?.('.room-photo-caption-edit')||!event.target.isConnected)return;
    const state=editCaptionState(event.target);
    if(state)state.edit.open=event.target.open;
  },true);
  document.addEventListener('submit', event => {
    if(!event.target.matches('[data-room-photo-composer]'))return;
    event.preventDefault();sendPhoto();
  });
  document.addEventListener('submit', async event => {
    const form=event.target;if(!form.matches('[data-room-caption-edit]'))return;
    event.preventDefault();
    const state=editCaptionState(form);
    if(!state||state.edit.busy)return;
    const {id,edit}=state;
    if(!connected()){root.LynnSync?.open?.();return;}
    const input=form.elements.caption,button=form.querySelector('button'),status=form.querySelector('[role=status]');
    edit.value=input.value;edit.open=true;edit.busy=true;button.disabled=true;input.readOnly=true;
    status.textContent=edit.status='正在保存配文…';
    try{
      const result=await root.LynnSync.updateRoomPhotoCaption(id,edit.value);
      if(result?.photo?.id!==id||typeof result.photo.caption!=='string')throw new Error('暂未确认配文已保存。');
      cloud.photos=(cloud.photos||[]).map(photo=>Number(photo.id)===id?{...photo,caption:result.photo.caption}:photo);
      delete edit.value;edit.status=result.photo.caption?'配文已保存。':'配文已清空。';
    }catch(reason){edit.status=(reason?.message||'配文没有保存。')+' 文字仍在，可以重试。';}
    finally{
      edit.busy=false;
      const current=document.querySelector(`[data-photo-id="${id}"] [data-room-caption-edit]`);
      if(current){
        current.elements.caption.readOnly=false;current.querySelector('button').disabled=false;
        current.querySelector('[role=status]').textContent=edit.status;
      }
    }
    if(edit.value===undefined){inject();await load({afterWrite:true});}
  });
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-companion-action]'); if (!button) return;
    const action = button.dataset.companionAction;
    if (action==='discard-upload'&&!photoBusy){
      const hadDraft=!!photoDraft;
      photoBusy=true;photoDraft=null;photoSelection=null;photoCaption='';photoMessage='已取消选择。';
      if(hadDraft)await root.LynnRoomPhotoUpload.clear(photoScope);
      photoBusy=false;photoStatus();return;
    }
    if (action === 'close-letter') { button.closest('.surprise-modal')?.remove(); return; }
    if (action === 'open-room-photo') {
      show3DPhoto(cloud.photos.find(photo => Number(photo.id) === Number(button.dataset.id)));
      return;
    }
    if (action === 'open-room' || action === 'retry-room') { mount3DRoom(button.closest('.monster-room')); return; }
    if (action === 'reread') {
      const previous=openedLetters.get(Number(button.dataset.id));
      if(connected() && previous)showLetter(previous);
      return;
    }
    if (action === 'open-surprise') {
      const id=Number(button.dataset.id), started=visit;
      if(opening || !connected() || !context?.goalDone || context.date!==root.PublicModel.day() || Number(waitingLetter()?.id)!==id)return;
      opening=true; deliveryError=''; paintDelivery();
      try{
        const {letter}=await root.LynnSync.openSurprise(id);
        if(started!==visit || !connected())return;
        if(Number(letter?.id)!==id || typeof letter.body!=='string')throw Error('没有读到完整的信，请重试。');
        openedLetters.set(id,letter);
        cloud.surprises=cloud.surprises.filter(item=>Number(item.id)!==id);
        paintDelivery();
        if(document.querySelector('#app .post-delivery')?.getClientRects().length && !document.querySelector('[aria-modal="true"]')) showLetter(letter);
      }catch(reason){
        if(started===visit)deliveryError=reason.name==='TypeError'?'网络没连上，请重试。':reason.message || '暂时没能拆信，请重试。';
      }finally{
        if(started===visit){opening=false;paintDelivery();}
      }
      return;
    }
    if (action === 'retry-photo') {
      const image = button.closest('.room-photo-frame')?.querySelector('img[data-room-photo]');
      if (!image) return;
      button.disabled = true;
      const status = button.closest('.room-photo-frame')?.querySelector('[data-photo-status]');
      if (status) status.textContent = '正在重新取照片…';
      await hydratePhoto(image, true);
      button.disabled = false;
      return;
    }
    if (action === 'unhang-photo') {
      const id=Number(button.dataset.id),photo=cloud.photos.find(p=>Number(p.id)===id);if(!photo)return;
      button.disabled=true;
      try{await root.LynnSync.updateRoomPhotoLayout(id,-1,photo.frameStyle||'walnut');await load({afterWrite:true});}
      catch(reason){error=reason.message;inject();}
      finally{button.disabled=false;}
      return;
    }
    if (action === 'delete-photo') {
      if (!confirm('永久删除这张照片及背面的留言？如果只想腾出画框，请选「从墙上取下」。')) return;
      button.disabled = true;
      try { const id = Number(button.dataset.id); await root.LynnSync.removeRoomPhoto(id); wall?.forget(id); await load({afterWrite:true}); }
      catch (reason) { error = reason.message; inject(); }
    }
  });

  let wasConnected = false;
  root.addEventListener('lynn-sync-status', () => {
    const online = connected();
    if (online === wasConnected) return;
    wasConnected = online;
    if (online && context?.route === 'home') load();
    if (!online) {
      visit++;opening=false;deliveryError='';openedLetters.clear();cloud.surprises=[];
      document.querySelector('dialog.paper-letter')?.close();
      root.LynnRoomAlbum?.close();inject();
    }
  });
  function refreshHome() {
    if (!document.hidden && connected() && context?.route === 'home') load();
  }
  document.addEventListener('visibilitychange', refreshHome);
  setInterval(refreshHome, 60_000);
  root.addEventListener('pagehide', event => {
    if (event.persisted) return;
    wall?.destroy();
    if(photoPreviewURL)URL.revokeObjectURL(photoPreviewURL);
    photoPreviewURL='';photoPreviewBlob=null;
  });
  root.addEventListener('pageshow', photoStatus);

  root.LynnCompanion = {
    render(nextContext) {
      const enteringHome = context?.route !== 'home' && nextContext.route === 'home';
      const finishedNow = nextContext.lessonFinished && !context?.lessonFinished && nextContext.goalDone;
      context = nextContext;
      inject();
      if ((enteringHome || finishedNow) && connected()) load();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
