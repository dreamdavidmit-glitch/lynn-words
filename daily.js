(() => {
  'use strict';
  const care=!!document.getElementById('care-app');
  const endpoint='https://lynn-words-sync.lynn-words-work.workers.dev';
  const names=['晨光热茶','雨窗读书','星星被窝','金色银杏','草莓野餐','圣诞雪窗',
    '桌前暖灯','湖边月光','香草小院','星星饼干','山间暮色','紫色来信'];
  const picture=n=>'assets/checkin/checkin-'+String(n).padStart(2,'0')+'.webp';
  const node=(tag,text)=>{const element=document.createElement(tag);if(text)element.textContent=text;return element;};
  const token=()=>{try{return sessionStorage.getItem('lynn:careAdminToken');}catch(_){return null;}};
  const jsonBody=body=>({headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(window.Duo)window.Duo.request=(path,body)=>api(path,body?{method:'POST',...jsonBody(body)}:{});
  const dateQuery=day=>'?date='+encodeURIComponent(day);
  async function request(path,options={}) {
    if (!care) return window.LynnSync.dailyRequest(path,options);
    const current=token();
    if (!current) throw Error('请先登录关心面板。');
    const response=await fetch(endpoint+path,{
      signal:AbortSignal.timeout(25000),...options,
      headers:{Authorization:'Bearer '+current,...options.headers}
    });
    if (!response.ok) throw Object.assign(Error((await response.json().catch(()=>null))?.error || '请求失败，请重试。'),{status:response.status});
    if (current!==token()) throw Error('登录状态已变化。');
    return response;
  }
  const api=async(path,options)=>await (await request(path,options)).json();
  const shanghai=now=>new Date(now+8*3_600_000).toISOString();
  let dialog, dialogURL, dialogTurn=0;
  function dismissDialog() {
    dialogTurn++;
    if (dialogURL) URL.revokeObjectURL(dialogURL);
    dialogURL=null;
    dialog?.remove();
    dialog=null;
  }
  document.addEventListener('click',async event=>{
    const trigger=event.target.closest('[data-memory-photo]');
    if (!trigger) return;
    const id=Number(trigger.dataset.memoryPhoto);
    if (!Number.isSafeInteger(id) || id<1) return;
    dismissDialog();
    const turn=dialogTurn;
    const layer=node('dialog');layer.className='daily-memory-dialog';
    layer.setAttribute('aria-label','记忆照片');
    const close=node('button','关闭');close.type='button';close.onclick=()=>layer.close();
    const title=node('h2','新来的记忆照片');
    const status=node('p','正在打开照片…');status.setAttribute('role','status');
    const img=node('img');img.hidden=true;img.alt='信箱里的记忆照片';
    layer.append(close,title,status,img);
    layer.addEventListener('close',()=>{if (dialog===layer)dismissDialog();});
    layer.addEventListener('keydown',e=>{if(e.key==='Escape')e.stopPropagation();});
    document.body.append(layer);dialog=layer;layer.showModal();
    // Treat opening the notification as acknowledging it, even if the photo was taken down.
    api('/messages/photo/'+id+'/read',{method:'POST'})
      .then(()=>window.dispatchEvent(new Event('lynn-photo-notice-read'))).catch(()=>{});
    try {
      const blob=await (await request('/room/photos/'+id)).blob();
      if (turn!==dialogTurn) return;
      if (!blob.size) throw Error('照片没有读到。');
      dialogURL=URL.createObjectURL(blob);img.src=dialogURL;
      await img.decode();
      if (turn===dialogTurn) {img.hidden=false;status.hidden=true;}
    } catch (error) {
      if (turn===dialogTurn) status.textContent=error?.message==='图片不存在。'
        ? '这张照片可能已经取下或删除了。' : '照片暂时没读到，关闭后可以重新打开。';
    }
  });

  // A new image is shown only once its bytes have decoded; older requests cannot overwrite it.
  function imageViewer(img) {
    let serial=0, liveURL=null;
    return async (card,base,status)=>{
      const turn=++serial;
      if(liveURL) URL.revokeObjectURL(liveURL);
      liveURL=null;img.removeAttribute('src');img.hidden=true;
      if (!card) return;
      status.textContent='正在准备图片…';
      const reveal=async(src)=>{
        const sample=new Image();sample.src=src;await sample.decode();
        if(turn!==serial)return;
        img.src=src;img.hidden=false;
      };
      try {
        if (card.custom) {
          const blob=await (await request(base+'/image'+dateQuery(card.day))).blob();
          if(turn!==serial)return;
          liveURL=URL.createObjectURL(blob);await reveal(liveURL);
        } else await reveal(picture(card.template));
        if(turn===serial)status.textContent='';
      } catch (_) {
        if(turn!==serial)return;
        if (card.custom) {
          try {await reveal(picture(card.template));if(turn===serial)status.textContent='自定义图暂时没读到，先显示默认插画。';return;}
          catch (_) {}
        }
        if(turn===serial)status.textContent='图片暂时没读到，重新打开可以重试。';
      }
    };
  }

  const davidPath=care?'/care/daily/david':'/daily/david';
  const beijingTime=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const moodText=text=>{const p=node('p',text);p.style.whiteSpace='pre-wrap';p.style.overflowWrap='anywhere';return p;};
  const sharedCarePath=(care?'/care':'')+'/daily/david/care/';
  async function prepareCarePicture(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请选择 JPG、PNG 或 WebP 图片。');
    if(file.size<=1_450_000)return file;
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=url;await img.decode();
      const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight)),canvas=node('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const pen=canvas.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,canvas.width,canvas.height);pen.drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));
      if(!blob||blob.size>1_450_000)throw Error('图片太大，请换一张小一些的。');
      return blob;
    }finally{URL.revokeObjectURL(url);}
  }
  function davidCareComposer(){
    const box=node('section');box.className='companion-card daily-card shared-care';
    box.innerHTML='<div class="daily-eyebrow">互相关心</div><h2>关心 David</h2><p>让他知道你在，也可以把一封信留到合适的时间。</p><details><summary>陪伴、留言和打卡图</summary><div class="shared-care-actions"><button type="button" data-company>我在陪你</button><button type="button" data-mailbox>打开两人的信箱</button></div><p data-info role="status"></p><div class="shared-care-tools"><form data-kind="note"><h3>定时留言</h3><label>想说的话<textarea name="body" rows="3" required></textarea></label><label>投递时间（北京时间）<input name="date" type="datetime-local" required></label><button type="submit">安排投递</button><ul data-pending="note"></ul></form><form data-kind="surprise"><h3>学完才能拆的信</h3><label>惊喜信<textarea name="body" rows="3" required></textarea></label><label>生效日期<input name="date" type="date" required></label><label>小礼物<select name="gift"><option>💜</option><option>🎁</option><option>🍎</option><option>🌷</option><option>⭐</option><option>🧋</option></select></label><button type="submit">留下惊喜信</button><ul data-pending="surprise"></ul></form><form data-kind="card"><h3>明天的打卡图</h3><label>默认插画<select name="template"></select></label><label>或从相册上传<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label><div class="shared-care-actions"><button type="submit">设置明日图片</button><button type="button" data-clear-card>恢复默认轮换</button></div></form></div></details>';
    const details=box.querySelector('details'),status=box.querySelector('[data-info]');
    const wishes=node('details');wishes.innerHTML='<summary>看看他的家具愿望</summary><section class="wish-admin"></section>';
    details.after(wishes);
    let refreshWishes;
    wishes.ontoggle=()=>{
      if(!wishes.open)return;
      if(refreshWishes)void refreshWishes();
      else refreshWishes=window.LynnCareFurniture?.mount(wishes.querySelector('section'),api,sharedCarePath+'wishes');
    };
    const company=box.querySelector('[data-company]'),cardForm=box.querySelector('[data-kind="card"]');
    const dateInputs=[...box.querySelectorAll('input[name="date"]')];
    let state=null,card=null,busy=false;
    names.forEach((name,i)=>{const option=node('option',name);option.value=String(i+1);cardForm.elements.template.append(option);});
    for(const form of box.querySelectorAll('[data-kind="note"],[data-kind="surprise"]'))window.LynnLetters?.mount(form,'david-'+form.dataset.kind);
    box.querySelector('[data-mailbox]').onclick=()=>document.querySelector('.message-pill')?.click();
    function paint(){
      const active=!!state?.companion?.active;
      company.textContent=active?'结束陪伴':'我在陪你';company.setAttribute('aria-pressed',String(active));
      if(state){
        dateInputs[0].value ||= shanghai(Date.now()+3600000).slice(0,16);
        dateInputs[1].value ||= state.day;
        dateInputs[1].min=state.day;
      }
      for(const [kind,items] of [['note',state?.notes||[]],['surprise',state?.letters||[]]]){
        const list=box.querySelector('[data-pending="'+kind+'"]');
        list.replaceChildren(...items.slice(0,12).map(item=>{
          const li=node('li'),done=item.deliveredAt||item.openedAt;
          const time=kind==='note'?beijingTime.format(new Date(item.scheduledFor)):item.unlockDate;
          li.append(node('strong',item.body),node('small',time+' · '+(done?'已送达或打开':'等待中')));
          if(!done){const cancel=node('button','撤回');cancel.type='button';cancel.onclick=()=>act(async()=>{
            await api(sharedCarePath+kind+'/'+item.id,{method:'DELETE'});return '已撤回。';
          });li.append(cancel);}
          return li;
        }));
      }
    }
    async function refresh(){
      state=await api(sharedCarePath+'overview');
      paint();
    }
    async function init(){
      const [overview,image]=await Promise.all([api(sharedCarePath+'overview'),api(sharedCarePath+'card')]);
      state=overview;card=image.card;cardForm.elements.template.value=String(card.template);
      paint();
      return '已读取两人的关心设置。';
    }
    async function act(action,{reload=true}={}){
      if(busy)return;
      busy=true;const buttons=[...box.querySelectorAll('button')];buttons.forEach(b=>{b.disabled=true;});
      try{const text=await action();if(reload)await refresh();status.textContent=text;}
      catch(e){status.textContent=e.message||'暂时没有完成，请重试。';}
      finally{busy=false;buttons.forEach(b=>{b.disabled=false;});}
    }
    details.ontoggle=()=>{if(details.open)void act(init,{reload:false});};
    company.onclick=()=>act(async()=>{
      await api(sharedCarePath+'company',{method:'POST',...jsonBody({active:!state?.companion?.active})});
      return state?.companion?.active?'陪伴已结束。':'David 的 Care 会显示 45 分钟的陪伴提示。';
    });
    for(const form of box.querySelectorAll('[data-kind="note"],[data-kind="surprise"]')){
      form.onsubmit=e=>{
        e.preventDefault();const kind=form.dataset.kind,values=Object.fromEntries(new FormData(form)),draft=window.LynnLetters?.read('david-'+kind);
        void act(async()=>{
          const body=kind==='note'?{body:values.body,scheduledFor:values.date+':00+08:00'}:{body:values.body,unlockDate:values.date,gift:values.gift};
          await api(sharedCarePath+kind,{method:'POST',...jsonBody(body)});
          if(Object.entries(values).every(([key,value])=>form.elements.namedItem(key).value===value)){
            form.elements.body.value='';window.LynnLetters?.clear('david-'+kind,draft);
          }
          return kind==='note'?'已安排，到点后会进入两人的信箱。':'已留下，David 完成词序阅读目标后才会看到正文。';
        });
      };
    }
    cardForm.onsubmit=e=>{
      e.preventDefault();const selected=Number(cardForm.elements.template.value),file=cardForm.elements.image.files[0];
      void act(async()=>{
        if(!card)throw Error('还没拿到明天的日期，请重新展开卡片。');
        const blob=file?await prepareCarePicture(file):null;
        const opts=blob?{headers:{'Content-Type':blob.type},body:blob}:jsonBody({template:selected});
        card=(await api(sharedCarePath+'card'+dateQuery(card.day),{method:'PUT',...opts})).card;
        if(cardForm.elements.image.files[0]===file)cardForm.elements.image.value='';
        return '已保存明天的打卡图 · '+card.day;
      },{reload:false});
    };
    box.querySelector('[data-clear-card]').onclick=()=>act(async()=>{
      if(!card)throw Error('还没拿到明天的日期，请重新展开卡片。');
      card=(await api(sharedCarePath+'card'+dateQuery(card.day),{method:'DELETE'})).card;
      cardForm.elements.template.value=String(card.template);return '已恢复默认轮换。';
    },{reload:false});
    return box;
  }
  function davidCareInbox(){
    const box=node('section');box.className='paper-panel daily-card daily-care shared-care';
    box.innerHTML='<div class="daily-eyebrow">来自 Lynn 的关心</div><h2>我的关心角</h2><p data-company-note hidden></p><details><summary>打卡和惊喜信</summary><div class="shared-care-actions"><button type="button" data-check>今日打卡</button></div><p data-info role="status"></p><img class="daily-art" alt="David 的今日打卡图" hidden><p data-image-status role="status"></p><div data-surprises></div><div data-opened></div></details>';
    const detail=box.querySelector('details'),status=box.querySelector('[data-info]'),button=box.querySelector('[data-check]');
    const notes=box.querySelector('[data-surprises]'),company=box.querySelector('[data-company-note]');
    const wishlist=node('details');wishlist.innerHTML='<summary>我的家具愿望</summary><p data-wallet role="status"></p><form><label>想添什么家具？<textarea name="body" rows="2" maxlength="180" required></textarea></label><button type="submit">请 Lynn 看看</button></form><ul></ul>';
    detail.after(wishlist);
    const wishForm=wishlist.querySelector('form'),wallet=wishlist.querySelector('[data-wallet]'),wishList=wishlist.querySelector('ul');
    let wishAttempt=null,submitting=false;
    async function readWishes(){
      const data=await api(sharedCarePath+'wishes');
      wallet.textContent=`可用 ${data.available} 点星光 · 已扣 ${data.spent} 点`;
      wishList.replaceChildren(...data.wishes.map(wish=>{
        const row=node('li'),note=wish.status==='approved'?`已确认 · ${wish.cost} 点星光`:wish.status==='declined'?'暂不安排':'等待 Lynn';
        row.append(node('strong',wish.body),node('small',note));return row;
      }));
    }
    wishlist.ontoggle=()=>{if(wishlist.open)readWishes().catch(e=>{wallet.textContent=e.message;});};
    wishForm.onsubmit=async event=>{
      event.preventDefault();
      if(submitting)return;
      const field=wishForm.elements.body,body=field.value.trim();if(!body)return;
      if(wishAttempt?.body!==body)wishAttempt={body,requestKey:crypto.randomUUID()};
      const button=wishForm.querySelector('button');button.disabled=true;submitting=true;
      try{
        await api(sharedCarePath+'wishes',{method:'POST',...jsonBody(wishAttempt)});
        wishAttempt=null;if(field.value.trim()===body)field.value='';
        await readWishes();
      }catch(e){wallet.textContent=e.message;}
      finally{button.disabled=false;submitting=false;}
    };
    const show=imageViewer(box.querySelector('img'));let shown='',busy=false;
    function pictureOf(card){
      if(!card||shown===card.day)return;
      shown=card.day;void show(card,sharedCarePath.slice(0,-1),box.querySelector('[data-image-status]'));
    }
    box.refreshShared=async()=>{
      if(!box.isConnected||document.hidden)return;
      try{
        const s=await api(sharedCarePath+'inbox');
        if(!box.isConnected)return;
        company.hidden=!s.companion.active;
        company.textContent=s.companion.active?'Lynn 正在远处陪你一起认真。':'';
        if(!detail.open||busy)return;
        button.textContent=s.checkedAt?'今天已打卡':'今日打卡';button.disabled=!!s.checkedAt;pictureOf(s.card);
        notes.replaceChildren(...s.letters.map(letter=>{
          const block=node('article');block.append(node('h3',letter.gift+' Lynn 留了一封信'));
          const open=node('button',s.goalDone?'打开惊喜信':`阅读新词 ${Math.min(s.learned,s.goal)} / ${s.goal} · 完成后解锁`);
          open.type='button';open.disabled=!s.goalDone;block.append(open);
          open.onclick=async()=>{
            if(busy)return;busy=true;open.disabled=true;
            try{
              const result=await api(sharedCarePath+'surprise/'+letter.id,{method:'POST'});
              const area=box.querySelector('[data-opened]'),card=node('article');card.append(node('strong','Lynn 的惊喜信'),moodText(result.letter.body));area.append(card);block.remove();
            }catch(e){status.textContent=e.message;open.disabled=false;}
            finally{busy=false;}
          };
          return block;
        }));
      }catch(e){if(detail.open)status.textContent=e.message||'暂时读不到，展开后可以重试。';}
    };
    detail.ontoggle=()=>{if(detail.open)void box.refreshShared();};
    button.onclick=async()=>{
      if(busy)return;busy=true;button.disabled=true;
      try{const s=await api(sharedCarePath+'check-in',{method:'POST'});pictureOf(s.card);button.textContent='今天已打卡';status.textContent='今日打卡已收好。';}
      catch(e){status.textContent=e.message;button.disabled=false;}
      finally{busy=false;}
    };
    return box;
  }
  const role=care?'david':'lynn';
  const links=async()=> (await import('./universe/mood-star.js?v=hands7')).moodLinks(role);
  async function syncMood(date,choice,expected){
    let client;
    try{
      client=await links();
      return await client.sync(date,choice,expected);
    }catch(error){
      return '心情星未同步，原星星可能仍可见。'+(error.message||'请在日历重试。');
    }finally{client?.close();}
  }
  // Layout selects the tab after mounting the controls. A discarded form must
  // not be retained while its unread select is waiting for the first visit.
  const waitingStars=new WeakMap();
  const onTab=(el,view='mood')=>!document.hidden&&el?.isConnected&&el.closest('.main,.care-page')?.dataset.view===view;
  function wakeStars(root){
    root?.querySelectorAll('[data-mood-star]').forEach(el=>waitingStars.get(el)?.());
  }
  // state() may fetch multiple pages. Only watch an active read, never a
  // write or an in-flight lookup whose version is needed by a save.
  const pausedStar=Symbol();
  async function readStar(el,view,client,read,needed){
    let paused=false;
    const pause=()=>{
      if(!onTab(el,view)&&!needed?.()){paused=true;client.close();}
    };
    const observer=new MutationObserver(pause);
    observer.observe(el.closest('.main,.care-page'),{attributes:true,attributeFilter:['data-view']});
    observer.observe(document.getElementById(care?'care-app':'app'),{childList:true});
    document.addEventListener('visibilitychange',pause);
    try{return await read();}
    catch(error){if(paused)return pausedStar;throw error;}
    finally{observer.disconnect();document.removeEventListener('visibilitychange',pause);}
  }
  function starField(form,date,anchor){
    const box=node('label');box.className='mood-orbit';
    box.innerHTML='<span>✧ 把这天的心情变成星星</span><select data-mood-star aria-label="心情星可见范围"><option value="off">不生成星星</option><option value="private">生成 · 仅自己可见</option><option value="shared">生成 · 双方共享</option></select><span class="orbit-info">只影响小小宇宙，心情日历的分享范围不变。</span>';
    anchor.before(box);
    const select=box.querySelector('select'),hint=box.lastChild;
    let pending,run=0,savingRun,original,initial='off';
    function explain(){
      hint.textContent=select.value==='off'?(original?'保存后移除这颗自动生成的星，保留日历记录。':'不影响心情日历原有的分享范围。'):
        '保存后在「看看回忆」搜“心情”。再改这天的记录，星星也会更新。';
    }
    select.onchange=explain;
    const view=form.matches('.mood-form')?'together':'mood';
    const visible=()=>onTab(select,view);
    function load(day){
      const current=++run;let client;
      const defer=()=>waitingStars.set(select,()=>{if(visible())load(day);});
      original=undefined;select.disabled=true;select.value=initial='off';hint.textContent='正在查看星星…';
      pending=undefined;
      if(!visible()){defer();return;}
      waitingStars.delete(select);
      pending=links().then(async api=>{
        client=api;
        if(current!==run)return;
        if(!visible()){defer();return;}
        const found=await readStar(select,view,api,()=>api.find(day),()=>current===savingRun);
        if(current!==run)return;
        if(found===pausedStar){if(visible())load(day);else defer();return;}
        original=found||null;
        select.value=initial=found?.audience||'off';
        if(found)select.options[0].textContent='移除心情星';
        else select.options[0].textContent='不生成星星';
        explain();
      }).catch(()=>{if(current===run)hint.textContent='未读到星星，保存时将保留原设置。';})
        .finally(()=>{client?.close();if(current===run&&!waitingStars.has(select))select.disabled=false;});
    }
    if(date)queueMicrotask(()=>load(date)); // calendar editors are appended after construction
    return {load,changed:()=>select.value!==initial,
      async snapshot(){
        const value=select.value,waiting=select.disabled;
        if(waiting)savingRun=run;
        await pending;
        return [waiting||(original===undefined&&value==='off')?'':value,original];
      }};
  }
  window.LynnMoodStar={sync:syncMood,field:starField};
  const moodChoices={exhausted:['😴','超级累'],tired:['🌙','有点累'],low:['🌧️','心情低落'],okay:['☁️','还可以'],good:['✨','状态很好'],excited:['🌈','超开心']};
  const moodBadge=level=>{
    const [icon,title]=moodChoices[level],item=node('strong'),symbol=node('i',icon);
    item.className='daily-mood-badge';item.dataset.weather=level;
    symbol.className='weather-symbol';symbol.setAttribute('aria-hidden','true');
    item.append(symbol,' '+title);return item;
  };
  const moodOptions=()=>Object.entries(moodChoices).map(([id,[icon,title]])=>'<label><input type="radio" name="level" value="'+id+'"><span><i aria-hidden="true" class="weather-symbol">'+icon+'</i><b>'+title+'</b></span></label>').join('');
  const weekdayNames=['一','二','三','四','五','六','日'];
  const monthStep=(key,n)=>{
    const [year,month]=key.split('-').map(Number), i=year*12+month-1+n;
    return String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
  };
  function makeMoodCalendar(){
    const section=node('section');section.className='daily-card mood-calendar';
    section.id='mood-calendar';
    section.innerHTML='<div class="daily-eyebrow">OUR LITTLE DAYS</div><h2>心情日历</h2><p>选一天，看看彼此的心情，也可以补记或修改自己的记录。</p><div class="mood-cal-head"><button type="button" data-move="-1" aria-label="上个月">‹</button><strong data-month aria-live="polite">心情日历</strong><button type="button" data-move="1" aria-label="下个月">›</button></div><div class="mood-cal-days" aria-hidden="true"></div><div class="mood-cal-grid" role="group" aria-label="选择日期"></div><div class="mood-cal-legend"><span><i class="david-dot"></i>David</span><span><i class="lynn-dot"></i>Lynn</span><button type="button" data-today>回到今天</button></div><p class="daily-status" data-calendar-status role="status"></p><button type="button" data-calendar-retry hidden>重试</button><div class="mood-cal-read" aria-live="polite"></div>';
    const find=s=>section.querySelector(s),grid=find('.mood-cal-grid'),display=find('.mood-cal-read'),feedback=find('[data-calendar-status]'),retry=find('[data-calendar-retry]');
    let today='',month='',selected='',index={david:[],lynn:[]},desired='current',monthGeneration=0,dayGeneration=0,mode=null,retryAction=null;
    let loadedMonth='',shownDetail='',detailTurn=0,resume,lastRead=-Infinity;
    const targetMonth=()=>month===today.slice(0,7)||!month?'current':month;
    // Pause between the month, day and star requests, not explicit saves.
    function ensure(){
      if(!onTab(section)||mode)return;
      const next=resume;resume=null;
      if(next){lastRead=performance.now();next();}
      else if(!month)load(desired);
      else if(performance.now()-lastRead>=(care?60_000:45_000))load(targetMonth(),{quiet:true});
    }
    for(const btn of section.querySelectorAll('[data-move]'))btn.disabled=true;
    find('.mood-cal-days').append(...weekdayNames.map(d=>node('span',d)));
    function focusDay(){
      (grid.querySelector('[aria-pressed="true"]:not(:disabled)') || find('[data-today]')).focus();
    }
    function stayOnMonth(){
      // A tap on a visible day (or its edit button) supersedes an earlier month request.
      ++monthGeneration;
      mode=null;
      retry.hidden=true;retryAction=null;feedback.textContent='';
    }
    function paint(){
      if(!month)return;
      const active=document.activeElement;
      const hadDay=grid.contains(active)||section.contains(active)&&active.matches('[data-move]');
      const [year,num]=month.split('-').map(Number);
      find('[data-month]').textContent=year+' 年 '+num+' 月';
      find('[data-move="1"]').disabled=month>=today.slice(0,7);
      find('[data-move="-1"]').disabled=month==='0001-01';
      if(loadedMonth!==month){
        const first=(new Date(month+'-01T12:00:00Z').getUTCDay()+6)%7;
        const length=(Date.parse(monthStep(month,1)+'-01T12:00:00Z')-Date.parse(month+'-01T12:00:00Z'))/86400000;
        const blanks=Array.from({length:first},()=>node('span'));
        const cells=Array.from({length},(_,i)=>{
          const key=month+'-'+String(i+1).padStart(2,'0'),btn=node('button');
          btn.type='button';btn.dataset.date=key;
          const dots=node('span');dots.className='mood-cal-dots';dots.setAttribute('aria-hidden','true');
          for(const role of ['david','lynn']){const dot=node('i');dot.className=role+'-dot';dots.append(dot);}
          btn.append(node('span',String(i+1)),dots);return btn;
        });
        grid.replaceChildren(...blanks,...cells);loadedMonth=month;
      }
      for(const btn of grid.querySelectorAll('button')){
        const key=btn.dataset.date,d=index.david.includes(key),l=index.lynn.includes(key);
        btn.classList.toggle('is-david',d);btn.classList.toggle('is-lynn',l);
        btn.setAttribute('aria-label',key+(d||l?'，'+[d&&'David',l&&'Lynn'].filter(Boolean).join('和')+'有记录':''));
        btn.setAttribute('aria-pressed',String(key===selected));
        if(key===today)btn.setAttribute('aria-current','date');else btn.removeAttribute('aria-current');
        btn.disabled=key>today;
      }
      if(hadDay&&(!active.isConnected||active.disabled))focusDay();
    }
    const drafts=new Map();
    let editing='',posting=false;
    function edit(date,value,article,button){
      if(posting)return;
      editing=date;button.hidden=true;
      const form=node('form');form.className='calendar-editor';
      form.innerHTML='<div class="david-mood-options">'+moodOptions()+'</div><textarea rows="3" aria-label="心情文字" placeholder="想给这一天留点什么？"></textarea><div><button type="submit">保存心情</button> <button type="button">取消</button></div><small role="status"></small>';
      const field=form.querySelector('textarea'),status=form.querySelector('small'),draft=drafts.get(date)||value;
      const orbit=starField(form,date,field.nextElementSibling);
      field.value=draft?.note||'';
      for(const radio of form.elements.level)radio.checked=radio.value===draft?.level;
      const data=()=>({level:form.elements.level.value||null,note:field.value.trim()});
      form.oninput=()=>drafts.set(date,{...data(),note:field.value});
      form.querySelector('[type=button]').onclick=()=>{
        const returnFocus=form.contains(document.activeElement);
        drafts.delete(date);editing='';form.remove();button.hidden=false;
        if(returnFocus)button.focus({preventScroll:true});
      };
      form.onsubmit=async e=>{
        e.preventDefault();if(posting)return;
        const item=data();
        if(!item.level&&(!care||!item.note)){status.textContent='请选择心情。';return;}
        posting=true;status.textContent='正在保存…';
        const choice=orbit.snapshot();
        for(const el of form.elements)el.disabled=true;
        try{
          let saved;
          if(care){
            saved=await api(davidPath,{method:'PUT',...jsonBody({day:date,calendarEdit:true,...item})});
            if(saved.day!==date)throw Error('日期不一致，请刷新重试。');
          }else await window.LynnCalendarSave({...item,date});
          const message=await syncMood(date,...await choice);
          if(care)section.dispatchEvent(new CustomEvent('calendar-saved',{detail:saved}));
          drafts.delete(date);editing='';
          if(section.isConnected&&selected===date){
            shownDetail='';await load(month,{quiet:true});
            if(!form.isConnected)feedback.textContent=date+' 的心情已保存。'+message;
            else {form.remove();button.hidden=false;feedback.textContent='已保存，重新选择日期可查看。'+message;}
          }
        }catch(err){status.textContent=err.message||'保存失败，请重试。';}
        finally{posting=false;for(const el of form.elements)el.disabled=false;}
      };
      article.append(form);field.focus();
    }
    function error(message,again){feedback.textContent=message;retryAction=again;retry.hidden=false;}
    async function choose(date,{quiet=false}={}){
      if(quiet&&editing)return;
      if(!onTab(section)){resume=()=>choose(date,{quiet});return;}
      editing='';const turn=++dayGeneration;selected=date;paint();
      if(!quiet)display.replaceChildren(node('p','正在打开 '+date+'…'));
      try{
        const result=await api(davidPath+'?day='+date);
        // A background read can finish after the user started typing.
        if(turn!==dayGeneration||!section.isConnected||(quiet&&editing))return;
        const signature=JSON.stringify([date,result.entries]);
        detailTurn=turn;
        if(quiet&&signature===shownDetail)return;
        shownDetail=signature;
        const entries=['david','lynn'].map(role=>{
          const title=role==='david'?'David':'Lynn', value=result.entries[role], article=node('article');article.className='mood-cal-entry '+role;
          article.append(node('h3',title));
          if(Object.hasOwn(moodChoices,value?.level))article.append(moodBadge(value.level));
          article.append(moodText(value?.note||(value?'只选择了心情，没有留下文字。':title+' 这天没有留记录。')));
          if(role===(care?'david':'lynn')){
            const button=node('button',drafts.has(date)?'继续编辑':value?'编辑这天的心情':date===today?'记录今天的心情':'补记这天的心情');
            button.type='button';button.className='calendar-edit';
            button.onclick=()=>{stayOnMonth();edit(date,value,article,button);};article.append(button);
            if(drafts.has(date))edit(date,value,article,button);
          }
          return article;
        });
        display.replaceChildren(node('h3',date.replaceAll('-',' / ')),...entries);
        // Look up only links visible to this account. A failed lookup must not hide the diary.
        if(Object.values(result.entries).some(Boolean)){
          // A quiet reread of identical entries keeps these nodes. An old lookup
          // may still finish for them, never for a replacement day or session.
          const current=()=>entries[0].isConnected&&selected===date&&shownDetail===signature;
          const listStars=(read=detailTurn)=>links().then(async client=>{
            try{
              if(!current())return;
              if(!onTab(section)){resume=listStars;return;}
              const stars=await readStar(section,'mood',client,()=>client.visible(date));
              if(!current())return;
              if(stars===pausedStar){if(onTab(section))listStars();else resume=listStars;return;}
              for(const star of stars){
                const article=display.querySelector('.mood-cal-entry.'+star.author);
                if(!article||!result.entries[star.author])continue;
                const go=node('button','✧ 查看心情星');
                go.className='calendar-star';go.type='button';
                go.dataset.universe=care?'care':'home';go.dataset.star=star.id;
                article.append(go);
              }
            }finally{client.close();}
          }).catch(()=>{
            if(!current())return;
            // A visible reread may have finished while this lookup was failing.
            // Spend that refresh once; otherwise wait for the next visible read.
            if(read!==detailTurn&&!editing&&onTab(section))listStars();
            else shownDetail='';
          });
          if(onTab(section))listStars();else resume=listStars;
        }
        if(!quiet){retry.hidden=true;feedback.textContent='';}
      }catch(_){
        if(turn!==dayGeneration||!section.isConnected||quiet)return;
        display.replaceChildren();error('这天的心情没读到，请重试。',()=>choose(date));
      }
    }
    async function load(target='current',{quiet=false,jump=false}={}){
      if(quiet&&editing)return;
      const turn=++monthGeneration;desired=target;mode=true;resume=null;
      if(!onTab(section)){mode=null;++dayGeneration;resume=()=>load(target,{quiet,jump});return;}
      lastRead=performance.now();
      if(!quiet){++dayGeneration;retry.hidden=true;feedback.textContent='正在翻日历…';}
      try{
        const next=await api(davidPath+'?month='+encodeURIComponent(target));
        if(turn!==monthGeneration||!section.isConnected)return;
        if(quiet&&editing)return;
        const oldMonth=month,previous=selected;today=next.today;month=next.month;index=next.days;
        selected=jump?today:previous.startsWith(month+'-')&&previous<=today?previous:today.startsWith(month+'-')?today:
          [...new Set([...index.david,...index.lynn])].sort().at(-1)||month+'-01';
        if(!quiet){feedback.textContent='';retry.hidden=true;}
        paint();
        await choose(selected,{quiet:quiet&&oldMonth===month&&previous===selected});
      }catch(_){
        if(turn===monthGeneration&&section.isConnected&&!quiet)error('日历暂时没连上，请重试。',()=>load(target,{jump}));
      }finally{if(turn===monthGeneration)mode=null;}
    }
    section.addEventListener("click",e=>{if(posting){e.preventDefault();e.stopPropagation();}},true);
    grid.onclick=e=>{const btn=e.target.closest('button[data-date]');if(btn){stayOnMonth();choose(btn.dataset.date);}};
    for(const btn of section.querySelectorAll('[data-move]'))btn.onclick=()=>{if(month)load(monthStep(month,Number(btn.dataset.move)));};
    find('[data-today]').onclick=()=>load('current',{jump:true});
    retry.onclick=()=>{
      if(document.activeElement===retry)focusDay();
      retryAction?.();
    };
    return {section,ensure,refresh(force=false){
      if(force)load(targetMonth());
      else if(onTab(section)&&!mode){
        if(resume||!month)ensure();
        else load(targetMonth(),{quiet:true});
      }
    },suspend(){
      ++monthGeneration;++dayGeneration;mode=null;shownDetail='';
      resume=month?()=>load(targetMonth(),{quiet:true}):null;
    }};
  }
  // Reuse the original controls (and their handlers), including the report manager.
  const shortcuts={
    '复习节奏':['调整记忆间隔','#bc8037','#fff0d6','<circle cx="24" cy="24" r="16" fill="white"/><path d="M24 13v12l8 4M15 4l-9 8M33 4l9 8M14 37l-4 5M34 37l4 5"/>'],
    '今天的小事':['一起留下的片段','#9363ca','#efe3fc',
      '<g transform="rotate(-9 24 24)"><rect x="10" y="10" width="26" height="31" rx="5" fill="#c0a0ed"/><rect x="13" y="7" width="25" height="31" rx="4" fill="white"/><path d="M18 7v31M23 28h10m-10 4h6"/><path fill="#ffce69" stroke="#d79543" d="m28 12 2 4 4 1-3 3 .6 4-3.6-2-4 2 .8-4-3-3 4-1Z"/></g>'],
    '词汇收藏夹':['重温彼此的词卡','#348c89','#dcf4ef',
      '<rect x="12" y="9" width="26" height="31" rx="4" transform="rotate(12 25 24)" fill="#93d8ca"/><g transform="rotate(-7 21 24)"><rect x="8" y="7" width="26" height="32" rx="4" fill="white"/><path d="M14 26h14m-14 5h9"/><path d="M15 21l3.5-8 3.5 8m-5.5-3h4"/><path d="M25 7v12l3.5-3 3.5 3V7Z" fill="#75ccbc"/></g>'],
    '双人胶囊':['写给未来的我们','#cc668e','#fce4ee',
      '<g transform="rotate(-9 24 24)"><rect x="6" y="14" width="35" height="24" rx="5" fill="white"/><path d="m7 35 13-11h7l13 11" fill="#ffe9ee"/><path d="m7 16 16 12 17-12" fill="#ffcedf"/><path d="M24 31c-12-7-3-12 0-8 4-4 11 1 0 8Z" fill="#ee8cab"/></g><path d="m34 3 1.7 4.3L40 9l-4.3 1.7L34 15l-1.7-4.3L28 9l4.3-1.7Z" fill="#ffd47d" stroke="#db9f4b"/>'],
    '词卡纠错 · 查看反馈':['查看发音反馈','#bc8037','#fff0d6',
      '<rect x="8" y="8" width="25" height="32" rx="4" fill="white"/><path d="M14 15h13m-13 6h8m-8 12h4"/><path d="m21 33 2-7 15-16q2-2 4 0l2 2q2 2 0 4L28 32Z" fill="#ffcf77"/><path d="m35 13 6 6M23 26l5 6M21 33l3-1-2-2Z"/>']
  };
  function decorateShortcuts(bar,reports){
    if(!bar)return;
    bar.classList.add('care-shortcuts');
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','快捷入口');
    for(const btn of bar.children){
      const label=btn.textContent,meta=shortcuts[label];
      if(!meta)continue;
      const [hint,ink,tint,art]=meta;
      btn.style.setProperty('--accent',ink);
      btn.style.setProperty('--tint',tint);
      const icon=node('span'),copy=node('span'),sub=node('small',hint);
      icon.className='care-sketch';icon.setAttribute('aria-hidden','true');
      icon.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
      sub.setAttribute('aria-hidden','true');
      copy.append(node('strong',btn===reports?'词卡纠错':label),sub);
      btn.replaceChildren(icon,copy);
    }
  }
  if (care) {
    let davidCalendar;
    let davidPanel,davidAuth,davidDay='',davidSaved=null,lastTouch=-Infinity,beatBusy=false;
    function touchCare(){
      if(document.hidden||!token()||!document.querySelector('.care-content')||beatBusy||performance.now()-lastTouch<52_000)return;
      beatBusy=true;lastTouch=performance.now();
      api(davidPath,{method:'POST'}).catch(()=>{}).finally(()=>{beatBusy=false;});
    }
    let wordsEntry,wordsEntryAuth=null,sharedInbox,sharedInboxAuth;
    // A draft belongs to this Care login and tab. A newly opened tab can
    // inherit a copy of sessionStorage; only a reload should resume it.
    const mathDraft='lynn:david:math:draft:v1';
    const forgetDraft=()=>{try{sessionStorage.removeItem(mathDraft);}catch{}};
    let mathSession=token();
    if(!mathSession||performance.getEntriesByType('navigation')[0]?.type!=='reload')forgetDraft();
    // Both logout and an expired overview replace the Care root's children.
    new MutationObserver(()=>{
      const current=token();
      if(current!==mathSession){
        forgetDraft();mathSession=current;
        document.querySelector('dialog.formula[open]')?.close();
      }
    }).observe(document.getElementById('care-app'),{childList:true});
    window.addEventListener('hashchange',()=>{
      if(location.hash==='#math'&&wordsEntry?.isConnected&&wordsEntryAuth===token())
        wordsEntry.querySelector('button.words-entry-action')?.click();
    });
    function mountDavidCare(){
      const area=document.querySelector('.care-content'),auth=token();
      if(!area||!auth)return;
      if(!wordsEntry||wordsEntryAuth!==auth){
        wordsEntryAuth=auth;
        const link=node('a');wordsEntry=node('div');wordsEntry.className='words-entry';link.dataset.myWords='';
        const defaultTarget='https://david-cixu.pages.dev/?from=care';
        link.setAttribute('aria-label','我的背词，打开词序');
        link.href=defaultTarget;
        wordsEntry.innerHTML='<span class="words-entry-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C9 4 5 4 3 4.8v13.4c2-.8 6-.8 9 1.5 3-2.3 7-2.3 9-1.5V4.8C19 4 15 4 12 6.5Zm0 0v13.2M6 8.7c1.4-.2 2.7.1 3.6.6m4.8 0c.9-.5 2.2-.8 3.6-.6M6 12.4c1.4-.2 2.7.1 3.6.6"/></svg></span><span class="words-entry-copy"><small>IELTS · AP CALCULUS BC</small><strong>我的学习</strong><span>阅读、听力与公式默写</span></span><span class="words-entry-action">打开词序 <span aria-hidden="true">↗</span></span>';
        const actions=node('div'),math=node('button','背数学');
        actions.className='learn-actions';
        const old=wordsEntry.lastElementChild;
        link.className=math.className='words-entry-action';
        link.append(...old.childNodes);old.replaceWith(actions);actions.append(link,math);
        const mathProgress=packet=>api('/care/math-progress',packet?
          {method:'PUT',...jsonBody(packet),cache:'no-store'}:{cache:'no-store'});
        const checked=()=>token()===auth;
        math.type='button';
        math.onclick=async()=>{
          try{
            const {openMath}=await import('./math/practice.js?v=swell91');
            openMath(checked,mathProgress,mathDraft);
          }catch{math.textContent='重试背数学';flushMath();}
        };
        // A saved round or a linked device alone is not an outbox.
        function flushMath(){
          if(!checked())return;
          let saved;
          try{saved=JSON.parse(localStorage.getItem('lynn:david:math:v1'));}catch{return;}
          const link=saved?.link;
          const queued=link?.client&&Array.isArray(link.queue)&&link.queue.length>0;
          if(!queued&&saved?.stopPending!==true&&!(saved?.summaryPending===true&&!saved.autoOff))return;
          if(!navigator.onLine){window.addEventListener('online',flushMath,{once:true});return;}
          import('./math/transfer.js?v=flow86').then(m=>m.prepareMath(checked,mathProgress))
            .catch(()=>window.addEventListener('online',flushMath,{once:true}));
        }
        if(location.hash==='#math')math.click();
        else flushMath();
        api('/care/david/words-link').then(({url})=>{
          if(!url||token()!==auth||!wordsEntry.contains(link))return;
          const target=new URL(url);
          if(target.protocol!=='https:'||target.username||target.password)return;
          const entry=new URL(target);entry.searchParams.set('from','care');
          link.href=entry.href;
          link.onclick=event=>{
            if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||token()!==auth)return;
            const tab=window.open(entry.href,'_blank');
            if(!tab)return; // Popup blocked: open the normal password entry in this tab.
            event.preventDefault();
            let sent=false,timer;
            const cleanup=()=>{clearTimeout(timer);window.removeEventListener('message',onReady);};
            async function onReady(event){
              if(sent||event.origin!==target.origin||event.source!==tab||event.data?.kind!=='cixu:ready'||
                 !/^[a-f0-9-]{36}$/.test(event.data?.nonce||''))return;
              sent=true;const {nonce}=event.data;
              let reply={kind:'cixu:entry',nonce};
              try{
                const grant=await api('/care/david/words-link',{method:'POST'});
                if(token()===auth&&grant.origin===target.origin&&typeof grant.token==='string')reply.token=grant.token;
              }catch(_){}
              if(!tab.closed)tab.postMessage(reply,target.origin);
              cleanup();
            }
            window.addEventListener('message',onReady);timer=setTimeout(cleanup,15000);
          };
        }).catch(()=>{});
      }
      const portals=area.parentElement.querySelector('.care-portals');
      if(portals){
        if(wordsEntry.parentElement!==portals)portals.prepend(wordsEntry);
      }else if(wordsEntry.nextElementSibling!==area)area.before(wordsEntry);
      if(!sharedInbox||sharedInboxAuth!==auth){
        sharedInbox?.remove();sharedInbox=davidCareInbox();sharedInboxAuth=auth;
      }
      if(!sharedInbox.isConnected)area.append(sharedInbox);
      if(!davidPanel||davidAuth!==auth){
        davidPanel?.remove();davidAuth=auth;davidDay='';davidSaved=null;lastTouch=-Infinity;
        const box=node('section');box.className='paper-panel daily-card daily-care';
        box.innerHTML='<div class="weather-intro"><div><div class="daily-eyebrow">A LITTLE NOTE FROM DAVID</div><h2>David 的每日心情</h2><p>Care 在前台时，Lynn 能看到你在线和最近出现时间。心情只有点保存后才会分享。</p></div><span class="weather-imprint" aria-hidden="true"><i class="weather-symbol"></i></span></div><form class="care-soft-form"><fieldset class="david-mood-picker"><legend>今天心里是什么天气？</legend><div class="david-mood-options"></div></fieldset><label>想跟 Lynn 说的话（可不填）<textarea name="note" rows="4" placeholder="今天忙完以后，路过了那家小店…"></textarea></label><div class="daily-actions"><button type="submit" disabled>保存并分享给 Lynn</button><button type="button" data-david-clear hidden>撤下今天的分享</button><button type="button" data-david-load hidden>重试读取</button></div></form><p role="status"></p>';
        box.querySelector('.david-mood-options').innerHTML=moodOptions();
        const form=box.querySelector('form'),field=form.elements.note,save=form.querySelector('[type=submit]'),clear=box.querySelector('[data-david-clear]'),retry=box.querySelector('[data-david-load]'),status=box.querySelector('[role=status]');
        const orbit=starField(form,null,box.querySelector('.daily-actions'));
        davidCalendar=makeMoodCalendar();
        box.append(davidCalendar.section);
        let busy=false,loading=false,edits=0;
        const current=()=>davidPanel===box&&token()===auth;
        const level=()=>form.elements.level.value||null;
        const apply=mood=>{for(const radio of form.elements.level)radio.checked=radio.value===mood?.level;field.value=mood?.note||'';};
        const update=()=>{
          const value=field.value.trim(),pick=level();
          save.disabled=busy||loading||!davidDay||(!pick&&!value)||(!orbit.changed()&&value===(davidSaved?.note||'')&&pick===(davidSaved?.level||null));
          clear.hidden=!davidSaved;clear.disabled=busy||loading;
        };
        davidCalendar.section.addEventListener('calendar-saved',({detail})=>{
          if(detail.day!==davidDay)return;
          const clean=field.value.trim()===(davidSaved?.note||'')&&level()===(davidSaved?.level||null);
          davidSaved=detail.mood;orbit.load(detail.day);if(clean)apply(davidSaved);update();
        });
        const load=async()=>{
          if(busy||loading)return;
          const previous=edits,clean=field.value.trim()===(davidSaved?.note||'')&&level()===(davidSaved?.level||null);
          loading=true;update();retry.hidden=true;status.textContent='正在读取今天的心情…';
          try{
            const info=await api(davidPath);
            if(!current())return;
            davidDay=info.day;davidSaved=info.mood;orbit.load(info.day);
            if(clean&&edits===previous)apply(davidSaved);
            status.textContent='北京时间 '+davidDay+(davidSaved?' · 今天已分享':' · 今天还没有分享');
          }catch(error){if(current()){status.textContent=error.message;retry.hidden=false;}}
          finally{loading=false;if(current())update();}
        };
        async function publish(removing=false){
          if(busy||loading||!davidDay||!current())return;
          const before=edits,note=removing?'':field.value.trim(),pick=removing?null:level();
          if(!removing&&!pick&&!note)return;
          const choice=orbit.snapshot();
          busy=true;update();status.textContent=removing?'正在撤下…':'正在保存…';
          try{
            const response=await request(davidPath,{method:'PUT',...jsonBody({day:davidDay,note,level:pick})});
            const next=await response.json();if(!current())return;
            const message=await syncMood(next.day,...(removing?['off']:await choice));
            if(!current())return;
            davidDay=next.day;davidSaved=next.mood;orbit.load(next.day);
            if(edits===before)apply(davidSaved);
            status.textContent=removing?'今天的分享已撤下。':'已保存，Lynn 的首页和心情日历都会更新。';
            status.textContent+=message;davidCalendar.refresh(true);
          }catch(error){
            if(current()){status.textContent=error.message;retry.hidden=false;}
          }finally{busy=false;if(current())update();}
        }
        box.addEventListener('lynn-mood-prefill',({detail})=>{
          const clean=field.value.trim()===(davidSaved?.note||'')&&level()===(davidSaved?.level||null);
          if(!current()||busy||loading||!clean||orbit.changed()||davidDay!==detail.day||davidDay!==new Date(Date.now()+28800000).toISOString().slice(0,10)||
             typeof detail.text!=='string'||!detail.text.trim())return;
          field.value=detail.text;
          field.dispatchEvent(new Event('input',{bubbles:true}));
          detail.accepted=true;
          field.focus();
        });
        form.addEventListener('input',()=>{edits++;update();});
        form.onsubmit=e=>{e.preventDefault();publish();};
        clear.onclick=()=>publish(true);retry.onclick=load;davidPanel=box;load();
      }
      if(!area.contains(davidPanel))area.prepend(davidPanel);
      touchCare();
    }
    window.addEventListener('lynn-use-mood-draft',({detail})=>{
      if(detail&&davidPanel?.isConnected&&!davidPanel.closest('[hidden]'))
        davidPanel.dispatchEvent(new CustomEvent('lynn-mood-prefill',{detail}));
    });
    window.addEventListener('lynn-care-rendered',mountDavidCare);
    const showing=view=>!document.hidden && document.querySelector('.care-page')?.dataset.view===view;
    const refreshShelf=event=>{
      touchCare();
      if(showing('mood')){
        if(event)wakeStars(davidPanel);
        davidCalendar?.refresh();
      }
      if(showing('letters'))void sharedInbox?.refreshShared();
    };
    window.addEventListener('lynn-care-mood',()=>{wakeStars(davidPanel);davidCalendar?.ensure();});
    window.addEventListener('lynn-care-letters',()=>{
      if(showing('letters'))void sharedInbox?.refreshShared();
    });
    document.addEventListener('visibilitychange',refreshShelf);
    window.addEventListener('pageshow',touchCare);
    window.addEventListener('online',()=>{lastTouch=-Infinity;touchCare();});
    setInterval(refreshShelf,60_000);
    let panel, activeToken;
    function mountCare() {
      const area=document.querySelector('.care-content'), auth=token();
      if (!area || !auth) return;
      if (!panel || activeToken!==auth) {
        panel?.remove();activeToken=auth;
        let card=null,running=false;
        const section=node('section');section.className='paper-panel daily-card daily-care';
        section.innerHTML='<div class="daily-eyebrow">A LITTLE GIFT FOR TOMORROW</div><h2>明天的打卡图片</h2><details><summary>设置或预览</summary><p class="daily-date"></p><p>不设置就自动轮换小紫怪插画。Lynn 点「今日打卡」后才会看到。</p><img class="daily-art" alt="明天的打卡图预览" hidden><p class="daily-image-status" role="status"></p><form><fieldset disabled><label>选一张默认插画 <select name="template"></select></label><label>或从相册上传 <input name="image" type="file" accept="image/*"></label><div class="daily-actions"><button type="submit">设为明天的打卡图</button><button type="button" data-clear>恢复自动轮换</button></div></fieldset></form><button type="button" data-reload>刷新明日设置</button><p class="daily-status" role="status"></p></details>';
        const form=section.querySelector('form'), fields=form.querySelector('fieldset');
        const notice=section.querySelector('.daily-status');
        const select=form.elements.template;
        names.forEach((name,i)=>{const option=node('option',name);option.value=String(i+1);select.append(option);});
        const show=imageViewer(section.querySelector('img'));
        const showCard=()=>show(card,'/care/daily/card',section.querySelector('.daily-image-status'));
        function apply(next) {
          // Do not discard the selected photo until the server confirms a usable card.
          if (!/^\d{4}-\d{2}-\d{2}$/.test(next?.day) || !Number.isInteger(next.template) ||
              next.template<1 || next.template>names.length || typeof next.custom!=='boolean') {
            throw Error('还没收到完整的打卡图信息，请刷新明日设置。');
          }
          card=next;
          section.querySelector('.daily-date').textContent='北京时间 '+next.day+' · '+(next.configured?'已设置':'自动轮换');
          select.value=String(next.template);
          showCard();
        }
        async function act(action) {
          if (running) return;
          running=true;
          fields.disabled=true;notice.textContent='正在处理…';
          try {
            const [next,text,clearPhoto]=await action();
            if (auth!==token() || auth!==activeToken) return;
            apply(next);
            if (clearPhoto) form.elements.image.value='';
            notice.textContent=text;
          } catch (error) {
            if (auth!==token() || auth!==activeToken) return;
            if (error.name==='SyntaxError') notice.textContent='打卡图信息没读完整，请刷新明日设置。';
            else if (['TypeError','TimeoutError','AbortError'].includes(error.name)) notice.textContent='暂时没连上，请检查网络后重试。';
            else notice.textContent=error.message || '操作没完成，请重试。';
          } finally {running=false;fields.disabled=!card;}
        }
        const loadCard=()=>act(async()=>[(await api('/care/daily/card'))?.card,'']);
        section.querySelector('details').ontoggle=e=>{if(e.target.open)loadCard();};
        section.querySelector('[data-reload]').onclick=loadCard;
        select.onchange=()=>show({...card,custom:false,template:Number(select.value)},'/care/daily/card',section.querySelector('.daily-image-status'));
        form.onsubmit=e=>{
          e.preventDefault();if(!card)return;
          act(async()=>{
            const file=form.elements.image.files[0];
            const data=file ? await window.LynnCarePhotos.compress(file) : null;
            const options=data ? {headers:{'Content-Type':data.type},body:data} : jsonBody({template:Number(select.value)});
            const next=await api('/care/daily/card'+dateQuery(card.day),{method:'PUT',...options});
            return [next?.card,'已设好，明天打卡时会显示。',true];
          });
        };
        section.querySelector('[data-clear]').onclick=()=>{
          if(!card)return;
          act(async()=>{
            const next=await api('/care/daily/card'+dateQuery(card.day),{method:'DELETE'});
            return [next?.card,'已恢复自动轮换。',true];
          });
        };
        panel=section;
      }
      if (!area.contains(panel)) area.prepend(panel);
    }
    window.addEventListener('lynn-care-manage',mountCare);
    function addShelf(){
      const host=document.querySelector('.care-content');
      if(!host||!window.Duo||host.querySelector('.duo-bar'))return;
      const reports=host.querySelector('.review-reports');
      const anchor=reports||host.querySelector('.care-portals');
      if(!anchor)return;
      Duo.memory?.(host);
      const bar=Duo.mount(host);
      anchor.after(bar);
      if(reports)bar.append(reports);
      decorateShortcuts(bar,reports);
    }
    window.addEventListener('lynn-care-rendered',addShelf);addShelf();
    // The overview may already be present on a fast response before this deferred file runs.
    if(document.querySelector('.care-content .presence-card')){
      mountDavidCare();
      if(showing('manage')&&window.LynnCarePhotos)mountCare();
    }
    return;
  }

  let davidLynn,lynnCalendar,scrollToMood=false,davidLoading=false,lastDavidLoad=-Infinity,davidRoute='';
  function davidCard(){
    const box=node('div');box.className='david-home-overview';
    box.innerHTML='<section class="daily-card david-presence-card" aria-label="David 的在线状态" data-david-presence="loading"><div class="david-presence-copy"><span class="david-presence-kicker"><i aria-hidden="true"></i><span data-david-kicker>DAVID · CARE</span></span><h2 data-david-state role="status">正在连接 Care…</h2><p data-david-presence-note>稍等一下，正在更新在线状态。</p><div class="presence-actions"><span class="david-last-seen" data-david-last hidden></span><button type="button" class="presence-write" data-message-action="open" aria-haspopup="dialog">给 David 留言<span aria-hidden="true">→</span></button></div></div><div class="david-presence-friend" aria-hidden="true"><span data-david-message>等一小会儿</span><img src="mascot.svg" alt="" width="110" height="110" loading="lazy"></div></section><section class="companion-card daily-card david-mood-home"><div class="daily-eyebrow">A LITTLE NOTE FROM DAVID</div><h2>David 的今日心情</h2><div data-david-today></div><button type="button" data-action="nav" data-page="report" data-open-mood>打开两人的心情日历</button><details hidden><summary>翻看最近七天</summary><div data-david-history></div></details></section>';
    box.querySelector('[data-open-mood]').onclick=()=>{scrollToMood=true;};
    const study=node('section');study.className='companion-card daily-card david-study';
    study.innerHTML='<div class="david-study-title"><div><span class="daily-eyebrow">词序 · 学习记录</span><h2>David 的学习</h2></div><span class="david-study-status" role="status" data-study-status>正在读取</span></div><div class="david-study-stats" data-study-stats hidden><div><strong>—</strong><span>今日阅读新词</span></div><div><strong>—</strong><span>累计练过</span></div><div><strong>—</strong><span>近 7 天学习</span></div><div><strong>—</strong><span>今日答题</span></div><div><strong>—</strong><span>今日正确率</span></div><div><strong>—</strong><span>今日有效学习</span></div></div><p data-study-tracks hidden></p><small data-study-last></small><details><summary>查看学习日历 <span aria-hidden="true">＋</span></summary><ol class="david-study-week" aria-label="最近七天"></ol><details class="david-study-month"><summary>近 31 天明细</summary><ol class="david-study-history"></ol></details></details>';
    const status=study.querySelector('[data-study-status]'),stats=study.querySelector('[data-study-stats]');
    const target=node('div');
    target.className='david-study-goal';
    target.innerHTML='<div class="david-goal-dial"><svg viewBox="0 0 128 128" aria-hidden="true"><defs><linearGradient id="david-target-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#76549d"/><stop offset=".55" stop-color="#a77aca"/><stop offset="1" stop-color="#e78bab"/></linearGradient></defs><circle class="david-goal-track" cx="64" cy="64" r="56"/><circle class="david-goal-fill" cx="64" cy="64" r="56" pathLength="100" stroke="url(#david-target-gradient)"/></svg><div class="david-goal-count"><strong>—</strong><span></span></div></div><div class="david-goal-copy"><strong>今日阅读目标</strong><p>等 David 同步后，这里会显示今天的进度。</p><small>按北京时间 · 每天更新</small></div>';
    const math=node('p');
    math.className='math-progress';math.hidden=true;
    stats.before(target,math);
    async function refreshMath(){
      try{
        const {readProgress}=await import('./math/share.js?v=math64');
        const text=await readProgress();
        if(!study.isConnected||!connected())return;
        math.hidden=!text;
        math.textContent=text?'背数学 · '+text:'';
      }catch{math.hidden=true;math.textContent='';}
    }
    const dial=target.querySelector('.david-goal-dial'),fill=target.querySelector('.david-goal-fill');
    const goalNumber=target.querySelector('.david-goal-count strong'),goalTotal=target.querySelector('.david-goal-count span'),goalNote=target.querySelector('p');
    function showGoal(count,goal,note){
      const ready=Number.isSafeInteger(goal)&&goal>0&&Number.isSafeInteger(count)&&count>=0;
      goalNumber.textContent=ready?count:'—';
      goalTotal.textContent=ready?'/ '+goal+' 词':'';
      const pct=ready?100*Math.min(count,goal)/goal:0;
      fill.style.strokeDashoffset=String(100-pct);
      dial.setAttribute('role','img');
      dial.setAttribute('aria-label',ready?`今日阅读新词 ${count} 个，目标 ${goal} 个，完成 ${Math.round(pct)}%`:'今日阅读进度暂无数据');
      goalNote.textContent=ready?(count>=goal?'今天的阅读目标达成了。':`离今天的目标还差 ${goal-count} 个新词。`):note;
    }
    showGoal(null,null,'等 David 同步后，这里会显示今天的进度。');
    const detail=study.querySelector('details'),week=study.querySelector('.david-study-week');
    const history=study.querySelector('.david-study-history'),numbers=stats.querySelectorAll('strong');
    const tracks=study.querySelector('[data-study-tracks]'),lastSync=study.querySelector('[data-study-last]');
    const duration=seconds=>seconds>0&&seconds<60?'不到 1 分钟':Math.floor((seconds||0)/60)+' 分钟';
    const accuracy=part=>part?.attempts?Math.round(part.correct*100/part.attempts)+'%':'—';
    let loading=false,lastRead=-Infinity;
    const showStatus=text=>{if(status.textContent!==text)status.textContent=text;};
    box.updateWords=async(force=false)=>{
      if(loading||(!force&&performance.now()-lastRead<35000))return;
      loading=true;lastRead=performance.now();
      refreshMath();
      try{
        const info=await api('/daily/david/words');
        if(!study.isConnected||!connected())return;
        const recent=info.days.slice(-7),today=recent.find(d=>d.date===info.day);
        const active=d=>d.actions>0||d.newWords>0||d.study?.attempts>0||d.study?.seconds>0;
        const todayStudy=today?.study;
        status.dataset.online=String(info.online);
        showStatus(info.online?'词序在线':!info.updatedAt?'还没有同步进度':info.lastSeenAt?'最近打开 · '+beijingTime.format(new Date(info.lastSeenAt)):'词序未在线');
        stats.hidden=!info.updatedAt;detail.hidden=!info.updatedAt;
        showGoal(info.updatedAt?today?.newWords:null,info.readingGoal,info.updatedAt?'暂未收到今日目标数据。':'等 David 同步后，这里会显示今天的进度。');
        [today?.newWords??0,info.total,recent.filter(active).length+' 天',todayStudy?.attempts??'—',accuracy(todayStudy),todayStudy?duration(todayStudy.seconds):'—'].forEach((n,i)=>{numbers[i].textContent=n;});
        tracks.hidden=!info.updatedAt||!info.tracks;
        tracks.textContent=info.tracks ? `阅读 ${info.tracks.reading.practiced} 个 · 听力 ${info.tracks.listening.practiced} 项 · 跨日记住 ${info.remembered} 项`:'';
        lastSync.textContent=info.updatedAt?'进度同步于 '+beijingTime.format(new Date(info.updatedAt))+'（北京时间）':'';
        week.replaceChildren(...recent.map(d=>{
          const row=node('li'),date=node('time',d.date.slice(5).replace('-','/')),mark=node('i');
          date.dateTime=d.date;mark.setAttribute('aria-hidden','true');row.dataset.active=String(active(d));
          if(d.date===info.day)row.setAttribute('aria-current','date');
          row.setAttribute('aria-label',d.date+' · '+(active(d)?`${d.newWords} 个新词，${d.actions} 次学习操作`:'无学习记录'));
          row.append(date,mark);return row;
        }));
        history.replaceChildren(...info.days.slice().reverse().map(d=>{
          const row=node('li'),date=node('time',d.date);date.dateTime=d.date;
          const text=d.study ? `阅读新词 ${d.newWords} · ${d.study.attempts} 题 · 正确率 ${accuracy(d.study)} · ${duration(d.study.seconds)}`
            : active(d)?`阅读新词 ${d.newWords} · 未记录当日答题与时长`:'无学习记录';
          row.append(date,node('span',text));
          return row;
        }));
      }catch(_){
        delete status.dataset.online;showStatus('暂时读不到，打开日历重试');detail.hidden=false;
        if(stats.hidden)showGoal(null,null,'暂时读不到进度，打开日历可重试。');
      }
      finally{loading=false;}
    };
    detail.addEventListener('toggle',()=>{if(detail.open)void box.updateWords(true);});
    box.append(study,davidCareComposer());decorateShortcuts(window.Duo?.mount(box));
    return box;
  }
  function showDavidPresence(card,info){
    const when=info?.lastSeenAt?new Date(info.lastSeenAt):null;
    const valid=when&&Number.isFinite(when.getTime());
    const state=info?.online?'online':!info||(when&&!valid)?'unknown':valid?'offline':'first';
    const content={
      online:['ONLINE NOW','David 在线','他的关心面板正开着。','他在这儿'],
      offline:['OFFLINE','David 暂时离线','留句话，他回来时就能看到。','等他回来'],
      first:['DAVID · CARE','等 David 来看看','他打开关心面板后，这里会更新。','我陪你等'],
      unknown:['DAVID · CARE','暂时没连上','稍后会再试一次。','等一会儿'],
    }[state];
    card.querySelector('.david-presence-card').dataset.davidPresence=state;
    ['kicker','state','presence-note','message'].forEach((name,i)=>{
      const el=card.querySelector('[data-david-'+name+']');if(el.textContent!==content[i])el.textContent=content[i];
    });
    const stamp=card.querySelector('[data-david-last]');
    stamp.hidden=!valid||info?.online===true;
    const text=stamp.hidden?'':'上次在线 · '+beijingTime.format(when);
    if(stamp.textContent!==text)stamp.textContent=text;
    stamp.title='北京时间';
    stamp.setAttribute('aria-label',text?text+'（北京时间）':'');
  }
  function appendMood(where,item,empty){
    if(Object.hasOwn(moodChoices,item?.level))where.append(moodBadge(item.level));
    if(item?.note||empty)where.append(moodText(item?.note||empty));
  }
  async function refreshDavid(){
    const card=davidLynn;
    if(davidLoading||!onTab(card,'together')||!connected())return;
    davidLoading=true;lastDavidLoad=performance.now();
    void card.updateWords();
    try{
      const info=await api(davidPath);
      if(card!==davidLynn||!card.isConnected||!connected())return;
      showDavidPresence(card,info);
      const current=info.moods.find(m=>m.day===info.day), past=info.moods.filter(m=>m.day!==info.day);
      const mood=card.querySelector('[data-david-today]');
      mood.replaceChildren();appendMood(mood,current,current?'':'David 今天还没分享心情。');
      const history=card.querySelector('[data-david-history]');
      history.replaceChildren(...past.map(item=>{const row=node('article');row.append(node('strong',item.day));appendMood(row,item,'');return row;}));
      card.querySelector('details').hidden=!past.length;
    }catch(_){
      if(card===davidLynn)showDavidPresence(card,null);
    }finally{
      davidLoading=false;
      // The home card may have been replaced while the request was in flight.
      // Discard the old response above and refresh only the newly mounted card.
      if(card!==davidLynn&&davidLynn?.isConnected)void refreshDavid();
    }
  }
  // The home/report picker updates data-view without rendering the route again.
  let watchedMain;
  const moodView=new MutationObserver(()=>{
    if(document.hidden||!connected())return;
    wakeStars(watchedMain);
    if(performance.now()-lastDavidLoad>=25_000)refreshDavid();
    lynnCalendar?.ensure();
  });
  function renderDavid(route){
    davidRoute=route;
    const main=connected()&&(route==='home'||route==='report')?document.querySelector('#app .main'):null;
    if(main!==watchedMain){
      moodView.disconnect();watchedMain=main;
      if(main)moodView.observe(main,{attributes:true,attributeFilter:['data-view']});
    }
    if(!connected()){lynnCalendar?.suspend();lynnCalendar?.section.remove();lynnCalendar=null;}
    if(route==='report'&&connected()){
      const studyCalendar=document.querySelector('#app .activity-panel');
      if(studyCalendar){
        lynnCalendar||=makeMoodCalendar();
        if(!lynnCalendar.section.isConnected)studyCalendar.after(lynnCalendar.section);
        lynnCalendar.ensure();
        if(scrollToMood){scrollToMood=false;requestAnimationFrame(()=>lynnCalendar?.section.scrollIntoView({block:'start'}));}
      }
    }else if(lynnCalendar){
      lynnCalendar.suspend();lynnCalendar.section.remove();
    }
    if(route!=='home'||!connected()){davidLynn?.remove();davidLynn=null;lastDavidLoad=-Infinity;return;}
    const hero=document.querySelector('#app .hero');if(!hero)return;
    if(!davidLynn)davidLynn=davidCard();
    if(!davidLynn.isConnected)hero.after(davidLynn);
    if(performance.now()-lastDavidLoad>=25_000)refreshDavid();
  }
  const refreshMoods=event=>{
    if(document.hidden||!connected())return;
    if(event)wakeStars(watchedMain);
    refreshDavid();lynnCalendar?.refresh();
  };
  document.addEventListener('visibilitychange',refreshMoods);
  window.addEventListener('online',refreshMoods);
  setInterval(refreshMoods,45_000);
  let panel, notice, data, clockAt=performance.now(), saving=false, lastError='', artKey='', dueKey='';
  let showArt, pollTimer, alarmTimer, activeRead, refreshAfterSave=false;
  const connected=()=>window.LynnSync?.connected?.();
  const remoteNow=()=>data ? data.clock.now+Math.max(0,performance.now()-clockAt) : Date.now();
  function scheduleLoad(delay) {
    clearTimeout(pollTimer);
    if (!document.hidden && connected()) pollTimer=setTimeout(load,delay);
  }
  function placeNotice() {
    // The app replaces .main on every question. Move the same disclosure back, without acknowledging it.
    if (notice && !notice.isConnected) document.querySelector('#app .main .topline')?.after(notice);
  }
  function midnight() {
    activeRead=null; // Yesterday's response cannot set the clock back.
    hint();
    load();
  }
  function hint() {
    clearTimeout(alarmTimer);
    if (!connected() || !data) {notice?.remove();notice=null;dueKey='';return;}
    if (document.hidden) return;
    const now=remoteNow(), current=shanghai(now), day=current.slice(0,10), time=current.slice(11,16);
    if (day!==data.clock.day) {notice?.remove();notice=null;dueKey='';return;}
    // Already sorted by Beijing time. Wake locally at the next due minute, or refresh at midnight.
    const next=data.reminders.find(item=>item.time>time && item.dismissedDay!==day);
    const at=Date.parse(day+'T'+(next?.time || '00:00')+':00+08:00')+(next ? 0 : 86_400_000);
    alarmTimer=setTimeout(next ? hint : midnight,Math.ceil(at-now)+1);
    const due=data.reminders.filter(item=>item.time<=time && item.dismissedDay!==day);
    const item=due[0], key=item ? JSON.stringify([day,item.id,item.label,item.time]) : '';
    const count=due.length>1 ? due.length+' 条提醒' : '提醒';
    if (key===dueKey) {
      const badge=notice?.querySelector('small');
      if (badge && badge.textContent!==count) badge.textContent=count;
      return;
    }
    dueKey=key;notice?.remove();notice=null;
    if (!item) return;
    const card=node('aside'), details=node('details'), summary=node('summary');
    card.className='daily-reminder-toast';card.setAttribute('aria-label','每日提醒');
    const line=node('span',item.time+' · '+item.label);line.setAttribute('role','status');
    summary.append(node('small',count),line);
    details.append(summary,node('p','按北京时间每天提醒。「知道啦」只确认今天这一条。'));
    const failure=node('p');failure.setAttribute('role','alert');
    const button=node('button','知道啦');button.type='button';button.disabled=saving;
    // Share the daily write guard: invalidate older reads before POST, and block reads until it settles.
    button.onclick=()=>perform(async()=>{
      failure.textContent='';
      try {
        await api('/daily/reminders/'+item.id+'/dismiss'+dateQuery(day),{method:'POST'});
        if (data?.clock.day===day) {
          data.reminders=data.reminders.map(reminder=>reminder.id===item.id ? {...reminder,dismissedDay:day} : reminder);
        }
      } catch (error) {
        failure.textContent=error.message || '没能确认，请重试。';
        button.textContent='重试确认';
      }
    });
    card.append(details,button,failure);notice=card;placeNotice();
  }
  function renderData() {
    hint();
    if (notice) notice.querySelector('button').disabled=saving;
    if (!panel) return;
    const check=panel.querySelector('[data-check]');
    panel.querySelector('.daily-status').textContent=lastError;
    panel.querySelector('.daily-reload').hidden=!lastError;
    check.disabled=saving || !data;
    check.textContent=data?.checkedAt ? '今日已打卡 ✓' : '今日打卡，拆开图片';
    panel.querySelector('.daily-date').textContent=data ? '北京时间 '+data.clock.day : '按北京时间更新';
    const field=panel.querySelector('form fieldset');
    field.disabled=!data || saving;
    const imgArea=panel.querySelector('.daily-today-art');
    imgArea.hidden=!data?.checkedAt;
    const key=data?.checkedAt ? JSON.stringify(data.card) : '';
    if (key!==artKey) {
      artKey=key;
      showArt(data?.checkedAt ? data.card : null,'/daily',imgArea.querySelector('.daily-image-status'));
    }
    const list=panel.querySelector('.daily-reminder-list');
    const listKey=JSON.stringify(data?.reminders.map(x=>[x.id,x.time,x.label]) || []);
    if (list.dataset.key===listKey) return;
    list.dataset.key=listKey;list.replaceChildren();
    if (!data?.reminders.length) {list.append(node('p','还没设置每日提醒。'));return;}
    for (const item of data.reminders) {
      const li=node('li');
      li.append(node('span',item.time+' · '+item.label));
      const edit=node('button','编辑'), remove=node('button','移除');
      edit.type=remove.type='button';
      edit.onclick=()=>{
        const form=panel.querySelector('form');
        form.dataset.edit=String(item.id);form.elements.label.value=item.label;form.elements.time.value=item.time;
        form.querySelector('[data-save-label]').textContent='保存修改';form.querySelector('[data-cancel]').hidden=false;
        form.elements.label.focus();
      };
      remove.onclick=()=>perform(async()=>{
        await api('/daily/reminders/'+item.id,{method:'DELETE'});
        const form=panel.querySelector('form');
        if (Number(form.dataset.edit)===item.id) resetForm(form);
        data.reminders=data.reminders.filter(x=>x.id!==item.id);
      });
      li.append(edit,remove);list.append(li);
    }
  }
  async function load() {
    if (document.hidden || !connected()) return;
    if (saving) {refreshAfterSave=true;return;}
    scheduleLoad(45_000);
    if (activeRead) return;
    const ticket=activeRead=Symbol();
    try {
      const next=await api('/daily');
      if (ticket!==activeRead || !connected()) return;
      data=next;clockAt=performance.now();lastError='';renderData();
    } catch (error) {
      if(ticket===activeRead && connected()){
        lastError=error.message || '打卡和提醒暂时读不到。';renderData();
      }
    } finally {if (activeRead===ticket) activeRead=null;}
  }
  async function perform(action) {
    if (saving || !connected() || !data) return;
    saving=true;activeRead=null;lastError='';renderData();
    try {await action();}
    catch(error){lastError=error.message || '操作没完成，请重试。';}
    finally {
      saving=false;renderData();
      if (refreshAfterSave) {refreshAfterSave=false;load();}
    }
  }
  function resetForm(form) {
    form.reset();delete form.dataset.edit;
    form.querySelector('[data-save-label]').textContent='添加提醒';
    form.querySelector('[data-cancel]').hidden=true;
  }
  function mount() {
    if (panel) return panel;
    const section=node('section');section.className='daily-card daily-home';
    section.innerHTML='<div class="daily-eyebrow">ONE SMALL MOMENT</div><div class="daily-heading"><div><h2>每日打卡</h2><p class="daily-date"></p></div><button type="button" data-check disabled>今日打卡，拆开图片</button></div><div class="daily-today-art" hidden><img class="daily-art" alt="今日打卡插画" hidden><p class="daily-image-status" role="status"></p></div><details><summary>给自己设个每日提醒</summary><p>按北京时间每天提醒。网页没开，今天再回来时会补提醒。</p><ul class="daily-reminder-list"></ul><form><fieldset disabled><label>要提醒什么 <input name="label" maxlength="100" placeholder="例如：带上水杯" required></label><label>几点提醒 <input name="time" type="time" required></label><div class="daily-actions"><button type="submit" data-save-label>添加提醒</button><button type="button" data-cancel hidden>取消编辑</button></div></fieldset></form></details><p class="daily-status" role="status"></p><button type="button" class="daily-reload" hidden>重新载入</button>';
    showArt=imageViewer(section.querySelector('img'));
    const reload=section.querySelector('.daily-reload');
    reload.onclick=load;
    section.querySelector('[data-check]').onclick=()=>{
      if (data?.checkedAt) {
        showArt(data.card,'/daily',section.querySelector('.daily-image-status'));
        return;
      }
      perform(async()=>{
        const next=await api('/daily/check-in',{method:'POST'});
        data={...data,...next};clockAt=performance.now();
      });
    };
    const form=section.querySelector('form');
    form.querySelector('[data-cancel]').onclick=()=>resetForm(form);
    form.onsubmit=e=>{
      e.preventDefault();
      const label=form.elements.label.value.trim(),time=form.elements.time.value;
      const id=Number(form.dataset.edit)||null;
      if (!label || !time) return;
      perform(async()=>{
        const result=await api('/daily/reminders'+(id ? '/'+id : ''),{method:id ? 'PUT' : 'POST',...jsonBody({label,time})});
        const old=data.reminders.find(x=>x.id===result.id);
        data.reminders=[...data.reminders.filter(x=>x.id!==result.id),{...old,id:result.id,label,time}].sort((a,b)=>a.time.localeCompare(b.time)||a.id-b.id);
        resetForm(form);
      });
    };
    return section;
  }
  function render(route) {
    renderDavid(route);
    placeNotice();
    if (route!=='home' || !connected()) {panel?.remove();return;}
    const target=document.querySelector('#app .hero');
    if (!target) return;
    panel=mount();
    if (!panel.isConnected) target.after(panel);
    window.Duo?.memory?.(panel);
    renderData();
    if (!data && !lastError) load();
  }
  window.LynnDaily={render};
  window.addEventListener('lynn-sync-status',()=>{
    renderDavid(davidRoute);
    if (!connected()) {activeRead=null;clearTimeout(pollTimer);data=null;lastError='';panel?.remove();hint();return;}
    if (!data) load();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) activeRead=null;
    hint();
    scheduleLoad(160);
  });
  window.addEventListener('online',()=>scheduleLoad(160));
})();
