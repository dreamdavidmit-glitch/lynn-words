// A review belongs to the portion and the diner, not to a reusable table slot.
export function mountTastingJournal({stage,role,api,dishName,canvas}){
  const names={lynn:'Lynn',david:'David'},url='/room/kitchen/tastings';
  const dialog=document.createElement('dialog');dialog.className='kitchen-journal';
  dialog.setAttribute('aria-label','餐后小笺');
  dialog.innerHTML='<form method="dialog"><button aria-label="关闭餐后小笺">关闭</button></form><small>LYNN & DAVID · 厨房手记</small><h3>餐后小笺</h3><p data-caption></p><section hidden><fieldset><legend>这道菜你给几星？</legend></fieldset><label>留句话（选填）<textarea rows="3" placeholder="比如：喜欢豆腐煎脆的那一面。"></textarea></label><button type="button" data-save>保存，给对方看</button></section><p role="status"></p><div data-log></div>';
  stage.append(dialog);
  const q=s=>dialog.querySelector(s),status=q('[role=status]'),field=q('fieldset'),note=q('textarea'),log=q('[data-log]'),save=q('[data-save]');
  const key='lynn:kitchen:journal:'+role+':',read=k=>{try{return JSON.parse(localStorage.getItem(key+k));}catch{return null;}},put=(k,v)=>{try{if(v===null)localStorage.removeItem(key+k);else localStorage.setItem(key+k,JSON.stringify(v));}catch{}};
  let chosen=null,seq=0,destroyed=false,pending=read('pending')||{};
  const request=(method,body)=>api(url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const idKey=r=>r.cook+':'+r.id;
  const title=r=>r.title||dishName(r.dish);
  const score=()=>Number(field.querySelector(':checked')?.value)||0;
  function draft(){if(chosen)put('draft:'+idKey(chosen),{stars:score(),comment:note.value});}
  for(let n=1;n<=5;n++){
    const l=document.createElement('label'),r=document.createElement('input');r.type='radio';r.name='kitchen-tasting-stars';r.value=n;
    l.append(r,n+' 星');field.append(l);
  }
  field.onchange=note.oninput=draft;
  function select(r){
    chosen=r;const d=read('draft:'+idKey(r))||r;
    q('section').hidden=false;q('[data-caption]').textContent='给《'+title(r)+'》留一张餐后小笺。';
    for(const input of field.querySelectorAll('input'))input.checked=Number(input.value)===d.stars;
    note.value=d.comment||'';status.textContent='';save.disabled=false;
  }
  function history(rows){
    log.replaceChildren();
    if(!rows.length){log.textContent='还没有餐后小笺。吃完一份做好的菜，就能留下第一张。';return;}
    for(const r of rows){
      const line=document.createElement('article'),label=document.createElement('strong');label.textContent='《'+title(r)+'》 · '+(r.stars?r.stars+' / 5 星':'还没打分');
      const meta=document.createElement('small');meta.textContent=names[r.cook]+' 做 · '+names[r.eater]+' 吃';
      const comment=document.createElement('p');comment.textContent=r.comment||'';
      line.append(label,meta,comment);
      if(r.eater===role){const b=document.createElement('button');b.type='button';b.textContent=r.stars?'改一改':'写小笺';b.onclick=()=>{select(r);dialog.scrollTop=0;};line.append(b);}
      log.append(line);
    }
  }
  async function flush(){
    for(const [id,m] of Object.entries(pending)){await request('POST',m);delete pending[id];put('pending',Object.keys(pending).length?pending:null);}
  }
  const invite=document.createElement('button');invite.type='button';invite.className='kitchen-review-invite';invite.hidden=true;stage.append(invite);
  let timer;
  function afterMeal(meal){
    if(meal.cook===role){pending[meal.id]=meal;put('pending',pending);if(api)flush().catch(()=>{});}
    invite.textContent='给《'+title(meal)+'》打个分';invite.hidden=false;
    invite.onclick=()=>{invite.hidden=true;open(meal);};clearTimeout(timer);
    timer=setTimeout(()=>{invite.hidden=true;},14000);
  }
  async function open(meal=null){
    const turn=++seq;
    chosen=null;q('section').hidden=true;q('[data-caption]').textContent='一起吃过的菜，两个人都可以回来翻看。';log.replaceChildren();status.textContent='';
    if(!dialog.open)dialog.showModal();
    invite.hidden=true;if(meal)select(meal);
    if(!api){status.textContent='当前未连接餐桌。草稿留在这台设备上。';return;}
    try{await flush();const {entries}=await api(url);if(turn===seq&&!destroyed)history(entries);}
    catch{if(turn===seq)status.textContent='餐桌暂时连不上。草稿会保留，稍后可重试。';}
  }
  save.onclick=async()=>{
    if(!chosen||!score()){status.textContent='先选 1 到 5 星吧。';return;}
    if(!api){draft();status.textContent='尚未同步，草稿已留在本机。';return;}
    const r=chosen,payload={id:r.id,cook:r.cook,comment:note.value,stars:score()};save.disabled=true;const turn=seq;
    try{await flush();await request('PUT',payload);put('draft:'+idKey(r),null);
      if(turn===seq&&!destroyed){await open();status.textContent='已保存，对方也能在餐后小笺里看到。';}}
    catch{if(turn===seq){status.textContent='还没有保存，请重试。';save.disabled=false;}}
  };
  dialog.addEventListener('close',()=>{seq++;canvas.focus({preventScroll:true});});
  function attach(panel){const b=document.createElement('button');b.type='button';b.textContent='餐后小笺';b.onclick=()=>open();panel.querySelector('.kitchen-table-actions').append(b);}
  return {afterMeal,attach,destroy(){destroyed=true;seq++;clearTimeout(timer);invite.remove();dialog.remove();}};
}
