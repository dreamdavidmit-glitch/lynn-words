const endpoint='/room/kitchen-mail';
const size=new TextEncoder();

export function mountKitchenMail({stage,role,request,getMeal,draw}){
  if(!request)return null;
  const peer=role==='lynn'?'David':'Lynn',slot=document.createElement('div'),panel=document.createElement('dialog');
  const style=document.createElement('style');
  style.textContent=`
  .kitchen-mail-slot{display:flex;justify-content:flex-end;margin:.45rem 0}.kitchen-mail-slot[hidden]{display:none}
  .kitchen-mail-slot button,.kitchen-mail button{min-height:44px;padding:.4rem .8rem;font:650 .82rem system-ui;border:1px solid #bd9ece;border-radius:.7rem;background:#f3e6f9;color:#453053;cursor:pointer}
  .kitchen-mail button:disabled{opacity:.55}.kitchen-mail :focus-visible,.kitchen-mail-slot button:focus-visible{outline:2px solid #8557a6;outline-offset:2px}
  .kitchen-mail-slot.is-fullscreen{position:absolute;top:53px;right:10px;z-index:12;margin:0}
  .kitchen-mail{box-sizing:border-box;inline-size:min(29rem,calc(100vw - 1.5rem));max-block-size:min(37rem,84dvh);overflow:auto;padding:1rem;color:#362543;background:#fcf7fc;border:1px solid #dbc6e5;border-radius:1rem;font:15px/1.45 system-ui;box-shadow:0 12px 42px #34234057;overscroll-behavior:contain}
  .kitchen-mail::backdrop{background:#26192f88}.kitchen-mail header,.kitchen-mail footer{display:flex;justify-content:space-between;gap:.5rem;align-items:center;flex-wrap:wrap}
  .kitchen-mail h2{font-size:1.15rem;margin:0}.kitchen-mail h3{margin:.65rem 0 .25rem;font-size:.95rem}.kitchen-mail p{margin:.25rem 0;overflow-wrap:anywhere;white-space:pre-wrap}
  .kitchen-mail textarea{box-sizing:border-box;width:100%;padding:.45rem;border:1px solid #aa8ab9;border-radius:.5rem;font:16px system-ui;color:#362543;background:white;display:block}
  .kitchen-mail form{margin-top:.7rem}.kitchen-mail form[hidden],.kitchen-mail button[hidden]{display:none!important}
  `;
  slot.className='kitchen-mail-slot';slot.hidden=true;
  slot.innerHTML='<button type="button" data-kitchen-mail-open>共用餐桌</button>';
  panel.className='kitchen-mail';panel.setAttribute('aria-label','共用餐桌');
  panel.innerHTML='<header><h2>共用餐桌</h2><button type="button" data-mail-close aria-label="关闭共用餐桌">关闭</button></header><section><h3>留给你的菜</h3><p data-mail-in></p><button type="button" data-mail-take hidden>领取这份菜</button></section><section><h3>你送出的菜</h3><p data-mail-out></p></section><form hidden><label>随菜留一句（选填）<textarea maxlength="240" rows="2"></textarea></label><button type="submit">留给对方</button></form><p data-mail-guide></p><footer><button type="button" data-mail-refresh>刷新餐桌</button><p data-mail-status role="status" aria-live="polite"></p></footer>';
  stage.append(style,panel);
  const frame=stage.closest('.monster-room');
  const dock=()=>{const full=document.fullscreenElement===stage||!frame;slot.classList.toggle('is-fullscreen',full);if(full)stage.append(slot);else {const next=frame.nextElementSibling;(next?.classList.contains('kitchen-guide')?next:frame).insertAdjacentElement('afterend',slot);}};
  dock();document.addEventListener('fullscreenchange',dock);
  const openButton=slot.querySelector('button'),form=panel.querySelector('form'),note=form.querySelector('textarea'),send=form.querySelector('button');
  const el=key=>panel.querySelector('[data-mail-'+key+']');
  const key='lynn:kitchen-mail:v1:'+role;
  let enabled=null,active=false,locked=false,dead=false,mine=null,incoming=null,roomTrigger=null;
  let draft=null;
  try{draft=JSON.parse(sessionStorage.getItem(key))||null;}catch{}
  function persist(){try{sessionStorage.setItem(key,JSON.stringify(draft));}catch{}}
  const say=text=>{el('status').textContent=text;};
  const servingName=item=>item.title||({ 'tomato-noodles':'番茄鸡蛋面','kitchen-soup':'一碗热汤','kitchen-fry':'一盘小炒'}[item.dish]||'一份菜');
  function render(){
    slot.hidden=!active||enabled===false;
    if(!panel.open)return;
    const meal=getMeal(),ours=meal&&meal.id===draft?.packet?.requestId;
    const sent=ours&&(draft.sent||mine?.id===meal.id);
    el('in').textContent=incoming?peer+' 留给你的《'+servingName(incoming)+'》'+(incoming.takenAt?' · 已领取':'')+(incoming.note?'\n'+incoming.note:''):'暂时没有新的留餐。';
    el('out').textContent=mine?'《'+servingName(mine)+'》'+(mine.takenAt?' · 对方已领取':' · 等待对方领取'):'你还没有送出菜品。';
    el('take').hidden=!incoming||!!incoming.takenAt;el('take').disabled=locked;
    el('refresh').disabled=locked;
    form.hidden=!meal||!!sent||enabled!==true;
    if(!form.hidden){
      const retry=ours&&!draft.sent;
      send.textContent=retry?'重试发送这份菜':'留给 '+peer;
      send.disabled=locked;
      note.readOnly=retry||locked;
      if(retry&&note.value!==draft.packet.note)note.value=draft.packet.note;
    }
    el('guide').textContent=enabled===false?'共用餐桌暂未开放。':
      sent?'这份菜已经送出。':!meal?'做好一道菜并放上餐桌，即可主动留给对方。':'点「留给对方」才会送出这一份菜，桌上的本地料理会保留。';
  }
  function accept(data){enabled=data.available===true;mine=data.mine||null;incoming=data.incoming||null;paint();}
  function paint(){draw(mine?.takenAt?null:mine,incoming?.takenAt?null:incoming);}
  async function act(task){if(locked||dead)return;locked=true;render();try{await task();}catch(e){if(!dead)say(e.status===401?'登录已失效，请重新登录。':e.message||'暂时连不上餐桌，请重试。');}finally{locked=false;if(!dead)render();}}
  function refresh(announce=false){
    return act(async()=>{
      if(announce)say('正在刷新餐桌…');
      try{
        accept(await request(endpoint));
        if(announce)say('餐桌已刷新。');
      }catch(e){
        if(e.status===404){enabled=false;mine=incoming=null;paint();say('共用餐桌暂未开放。');return;}
        throw e;
      }
    });
  }
  function open(trigger=null){
    if(dead||(!active&&!trigger)||enabled===false)return false;
    if(!panel.open){roomTrigger=trigger;panel.showModal();say('');render();refresh();}
    return true;
  }
  openButton.onclick=()=>open();el('close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{
    const trigger=roomTrigger;roomTrigger=null;
    if(trigger?.isConnected&&!trigger.hidden)trigger.focus({preventScroll:true});
    else if(active&&!slot.hidden)openButton.focus({preventScroll:true});
  });
  el('refresh').onclick=()=>refresh(true);
  el('take').onclick=()=>act(async()=>{
    if(!incoming||incoming.takenAt)return;
    say('正在领取…');
    const result=await request(endpoint+'/'+encodeURIComponent(incoming.id)+'/take',{method:'POST'});
    incoming=result.serving;paint();say(result.alreadyTaken?'这份菜已经领取过。':'已领取这份菜。');
  });
  form.onsubmit=event=>{
    event.preventDefault();
    act(async()=>{
      const meal=getMeal();if(!meal||enabled!==true)return;
      if(draft?.packet?.requestId!==meal.id){
        const {id,...dish}=meal;
        const packet={requestId:id,...dish,note:note.value.trim()};
        // Preserve the recipe, but omit optional fine mesh data for exceptionally complex cuts.
        if(size.encode(JSON.stringify(packet)).length>90*1024)packet.visual=null;
        draft={packet,sent:false};persist();
      }
      if(draft.sent)return;
      say('正在送出…');
      const result=await request(endpoint,{method:'POST',body:JSON.stringify(draft.packet)});
      mine=result.serving;draft.sent=true;persist();note.value='';paint();say('已留给 '+peer+'。');
    });
  };
  return {enter(){active=true;render();refresh();},leave(){active=false;slot.hidden=true;if(panel.open)panel.close();},open:()=>open(),openFromRoom:trigger=>open(trigger),redraw(){if(active){paint();render();}},
    destroy(){dead=true;active=false;document.removeEventListener('fullscreenchange',dock);slot.remove();panel.remove();style.remove();}};
}
