import {formulaPanel} from './formula-sky.js';
import {moonlight} from './moonlight.js';
import {day,stamp,escape as E,uid,names,kinds,matches,structures,initial,regions,defaults,categories} from './world.js?v=sky5';
import {button as b,select,range,row,note,toggle,group,field,read} from './components.js?v=quiet1';

const caption=i=>i.base?'初始星域':(names[i.author]||'')+' · '+i.event;
const title=i=>i.kind==='settings'?'个人偏好':i.name;
export const itemButton=(i,a='open')=>`<button type="button" class="result" data-u="${a}" data-id="${E(i.id)}">
  <i style="--object:${i.style.color||'#c6aaff'}"></i><span><strong>${E(title(i))}</strong>
  <small>${E(kinds[i.kind])} · ${E(caption(i))}</small></span>${i.pinned?'✦':'↗'}</button>`;
export const list=(items,message='这里暂时没有记录。')=>items.map(i=>itemButton(i)).join('')||note(message);
export function atlas(c){
  const filters=c.filters;
  const root=c.show('宇宙图鉴','Atlas',`<div class="stack">
    ${field('','word',filters.word,'search','placeholder="搜索名称、标签或编号" aria-label="搜索名称、标签或编号"')}
    ${row(select('天体类型','kind',{'':'全部类型',...Object.fromEntries(Object.entries(kinds).filter(([k])=>!['entry','settings'].includes(k)))},filters.kind),
      select('创建者','author',{'':'所有人',...names},filters.author))}
    ${row(field('纪念日','date',filters.date,'date'),select('主题','category',{'':'所有主题',...Object.fromEntries(categories.map(v=>[v,v]))},filters.category))}
    ${row(toggle('只看收藏','favorite',filters.favorite),b('clear','清空筛选'))}
    ${c.scene?'':b('recover','重试 3D 画面','sky')}
    <section id="results"></section></div>`,'atlas');
  const update=()=>{
    const docs=c.browse();
    const choices=docs.filter(i=>matches(i,filters));
    const recent=c.recent.map(id=>docs.find(o=>o.id===id)).filter(Boolean);
    const normal=!Object.values(filters).some(Boolean);
    root.querySelector('#results').innerHTML=(normal&&recent.length?group('本次最近访问',list(recent)):'')+
      `<h3>${choices.length} 个结果</h3>`+list(choices,'没有符合条件的内容。');
  };
  root.oninput=e=>{filters[e.target.name]=read(e.target);update();};
  root.querySelector('[data-u=clear]').onclick=()=>{c.filters={};atlas(c);};
  c.panelUpdate=update;update();
}
export function construction(c){
  c.show('建造与收藏','Create & Build',`<div class="stack">
    ${b('new','创造恒星','star','star','primary')}
    ${row(b('new','连接星座','sky','constellation'),b('new','许一颗流星','flight','wish'))}
    ${b('personal','装扮我的星球','edit')}
    ${c.settings.journeys?row(b('archive','故事与展览','atlas'),b('studio','制作影片','camera')):''}
    <h3>添加天体或装饰</h3><div class="grid">${structures.map(k=>b('new',kinds[k],'build',k)).join('')}</div>
    ${note('选择星域，拖动方位和高度即可安放。创作默认只有你自己能看见。')}
    <h3>我的愿望</h3>${list(c.items().filter(i=>i.kind==='wish'&&i.author===c.me),'愿望会一直保留，直到你主动修改或删除。')}</div>`);
}
export function postOffice(c){
  const root=c.show('宇宙邮局','Interstellar Post',`<div class="stack">
    ${row(b('new','送一束星光','star','signal','primary'),b('new','寄彗星信件','mail','comet'))}
    ${note('没有回复时限。信件时间均为北京时间。')}<section id="letters"></section></div>`);
  const update=()=>{
    const mail=c.items().filter(i=>['signal','comet'].includes(i.kind)).sort((a,b)=>b.created-a.created);
    const incoming=mail.filter(i=>i.author!==c.me);
    const sent=mail.filter(i=>i.author===c.me);
    root.querySelector('#letters').innerHTML=c.waiting.map(w=>`<div class="invitation">
      <p>${names[w.author]} 提议在 ${stamp(w.delivery)} 开启一封信</p>${b('agree','同意这个日期','time',w.id)}</div>`).join('')+
      '<h3>收到的星光和信</h3>'+list(incoming,'下次有星光经过，它也会留在这里。')+
      '<h3>我的寄件</h3>'+sent.map(i=>itemButton(i)+note(!i.agreed?'等待双方约定':i.delivery>c.now()?stamp(i.delivery)+' 送达':'已送达')).join('');
  };
  c.panelUpdate=update;update();
}
const moods={exhausted:'想歇歇',tired:'有点累',low:'低落',okay:'平静',good:'开心',excited:'兴奋'};
const moodColors={exhausted:'#cfbbf7',tired:'#aebff5',low:'#c4c4ff',okay:'#a3dad6',good:'#edbc96',excited:'#f795b9'};
export async function moon(c,chosen=day(c.now())){
  const root=c.show('心情月球','今晚 · '+moonlight(c.now()).label,`<div class="stack">
    ${field('浏览月份','month',chosen.slice(0,7),'month','max="'+day(c.now()).slice(0,7)+'"')}
    <div class="dates"></div><div id="feeling"></div>
    ${note('只显示心情日历里已经分享的记录。从房间进入时，选中的月光也会照进窗户。')}</div>`,'lunar');
  const inRoom=!!document.querySelector('.room-3d-stage [data-trip="moon"]');
  const moonStatus=document.createElement('p');
  moonStatus.role='status';
  function tint(value){
    c.scene?.color('mood',value||'#dfbad8');
    window.dispatchEvent(new CustomEvent('lynn-room-moonlight',{detail:value}));
    moonStatus.textContent=!value?'已恢复月色。':inRoom?'月光已带回房间，夜色下看得最清楚。':'月色已更新。';
  }
  const reset=document.createElement('button');
  reset.textContent='恢复原月色';reset.onclick=()=>tint(null);
  root.append(moonStatus,reset);
  if(inRoom)root.insertAdjacentHTML('beforeend',b('exit','返回 3D 房间','back'));
  const dates=root.querySelector('.dates'),info=root.querySelector('#feeling');
  let request=0;
  async function selectDay(date){
    const n=++request;
    dates.querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x.dataset.date===date));
    info.textContent='正在查看 '+date;
    const result=await c.api.calendar('day='+date);
    if(n!==request||!info.isConnected)return;
    info.innerHTML='<h3>'+date+'</h3>';
    for(const [author,m] of Object.entries(result.entries||{})){
      if(!m)continue;
      const el=document.createElement('article');el.className='story';
      el.innerHTML=`<small>${names[author]} · ${E(moods[m.level]||m.level)}</small><p>${E(m.note)}</p>`+
        row(b('light','用这种月光','star'),b('moodStar','收藏为恒星','add'));
      el.querySelector('[data-u=light]').onclick=()=>tint(moodColors[m.level]||'#dfbad8');
      el.querySelector('[data-u=moodStar]').onclick=()=>c.create('star',{name:'Moonlight · '+date,event:date,
        style:{region:'mood',moodDay:date,color:moodColors[m.level]||'#dfbad8'},
        detail:{text:author===c.me?m.note||'':'',files:[]}});
      info.append(el);
    }
    if(!Object.values(result.entries||{}).some(Boolean))info.append('这一天没有已分享的心情。');
    const related=c.items().filter(i=>i.kind==='star'&&i.style.moodDay===date);
    if(related.length)info.insertAdjacentHTML('beforeend','<h3>那一天的恒星</h3>'+list(related));
    const album=await c.api.album();
    if(n!==request||!info.isConnected)return;
    const photos=[...album.photos,...album.davidPhotos].filter(p=>p.takenAt?.slice(0,10)===date);
    for(const p of photos){
      const figure=document.createElement('figure');info.append(figure);
      figure.innerHTML=`<figcaption>${E(p.caption||'同日相册')}</figcaption>`;
      c.media(figure,c.api.photo(p.id));
    }
  }
  async function month(m){
    const n=++request;
    info.textContent='';dates.textContent='正在读取心情日历…';
    const result=await c.api.calendar('month='+m);
    if(n!==request||!dates.isConnected)return;
    const marks=new Set([...result.days.david,...result.days.lynn]);
    c.scene?.dates([...marks].sort(),date=>selectDay(date).catch(c.error));
    const [y,mo]=m.split('-').map(Number),first=(new Date(Date.UTC(y,mo-1,1)).getUTCDay()+6)%7;
    dates.innerHTML=[...'一二三四五六日'].map(v=>'<span>'+v+'</span>').join('')+'<span></span>'.repeat(first);
    for(let i=1;i<=new Date(Date.UTC(y,mo,0)).getUTCDate();i++){
      const date=m+'-'+String(i).padStart(2,'0');
      const btn=document.createElement('button');btn.type='button';btn.textContent=i;btn.dataset.date=date;btn.disabled=date>result.today;
      if(marks.has(date))btn.className='marked';
      btn.onclick=()=>selectDay(date).catch(c.error);dates.append(btn);
    }
    const available=[...marks].sort().at(-1);
    await selectDay(chosen.startsWith(m)?chosen:available||m+'-01');
  }
  root.querySelector('input').onchange=e=>{if(e.target.value)month(e.target.value).catch(c.error);};
  await month(chosen.slice(0,7));
}
export async function knowledge(c){
  const root=c.show('知识星球','学习足迹',note('正在整理你的学习记录…'));
  formulaPanel(c,root);
  const content=root.lastElementChild;
  let r;
  try{r=await c.api.json('/learning');}
  catch{content.textContent='单词学习记录暂时不可用。';return;}
  if(!root.isConnected)return;
  const ideas=[{name:'今天新学了 '+r.reading+' 个词',title:'New Words · '+r.reading,show:r.reading>0},
    {name:'完成 '+r.listening+' 组听力练习',title:'Soundwaves · '+r.listening,show:r.listening>0},
    ...(r.completed||[]).map(book=>({name:'完成词本 · '+book,title:'Last Page · '+book,show:true})),
    ...r.milestones.map(m=>({name:m.title,show:true,date:day(Date.parse(m.achieved_at))})),
    ...[['一场考试','Milestone'],['学会一个新概念','Eureka'],['完成一个项目','Finish Line']].map(([name,title])=>({name,title,show:true}))].filter(i=>i.show);
  content.innerHTML=`<div class="stack">${note('我的累计单词记录 '+r.learned+' 词 · 今日新词 '+r.reading+
    (r.listening!=null?' · 听力进度 '+r.listening+' 组':''))}
    <h3>选一件事，放进星空</h3>${ideas.map((s,i)=>b('achievement',s.name,'add',i)).join('')}
    ${note('选择后可以改写内容。只有确认保存才会创建恒星。')}
    <h3>学习星域</h3>${list(c.items().filter(i=>i.kind==='star'&&i.style.category==='学习'))}</div>`;
  root.querySelectorAll('[data-u=achievement]').forEach(btn=>btn.onclick=()=>{
    const idea=ideas[btn.dataset.id];c.create('star',{name:(idea.title||idea.name).slice(0,72),event:idea.date||day(c.now()),style:{category:'学习',region:'knowledge'}});
  });
}
export function modes(c){
  const root=c.show('自由探索','Explore',`<div class="stack">
    ${c.settings.journeys?row(b('launch','驾驶飞船','flight'),b('expedition','更多地点','sky')):''}
    ${row(b('orbit','环绕观察','mode'),b('free','自由飞行','flight'))}
    ${note('拖动改变方向，双指或滚轮缩放。自由飞行用 WASD 移动、Q/E 升降，也可以按住方向按钮。Shift 拖动平移。')}
    ${row(b('observe','观赏模式','eye'),b('full','全局视角','frame'))}
    <h3>自选导览</h3>${note('按下方顺序依次靠近。星座会沿着已连接的恒星展开。')}
    <div class="tour"></div>
    ${b('tour','开始导览','play','','primary')}
    <h3>共同探索</h3><div id="co"></div></div>`);
  const update=()=>{
    const tour=root.querySelector('.tour');
    const checked=new Map([...tour.querySelectorAll('input')].map(input=>[input.name,input.checked]));
    tour.innerHTML=c.browse().filter(i=>!['wish','comet','signal'].includes(i.kind))
      .map(i=>toggle(i.name,'tour-'+i.id,checked.get('tour-'+i.id)??i.base)).join('');
    const inv=c.invitation;
    root.querySelector('#co').innerHTML=note('双方主动加入后，临时共享当前镜头。退出后停止共享，不保存浏览历史。')+
      (inv?.accepted&&c.joined===inv.nonce?row(b('follow',c.following?'停止跟随':'跟随对方'),b('leave','退出共同探索')):
        inv?.host===c.other?row(b('accept','同意共享镜头'),b('leave','忽略')):
        inv?.host===c.me?b('leave','撤销邀请'):b('invite','邀请 '+names[c.other]+' 一起看','star'));
  };
  c.panelUpdate=update;update();
}
export function timeline(c){
  const zone=c.get('#timeline'),today=day(c.now());
  const all=c.items();
  const min=[...all.flatMap(o=>[o.event,day(o.created)]),day(c.now()-86400000*30)].sort()[0];
  const duration=Math.round((Date.parse(today)-Date.parse(min))/86400000);
  zone.hidden=false;
  zone.innerHTML=`<div class="time-fields">
    ${select('','axis',{event:'事件发生日',created:'天体创建日'})}${field('','date',today,'date',`min="${min}" max="${today}"`)}
    ${select('','scope',{all:'截至当天',month:'当月',year:'当年'})}
    ${select('','speed',{'1':'1×','7':'7×','30':'30×'})}
    ${b('play','播放','play')+b('present','回到现在','close')}</div>
    <input type="range" min="0" max="${duration}" value="${duration}" aria-label="拖动浏览历史">
    <div id="historyNote"></div>`;
  const $=k=>zone.querySelector('[name='+k+']'),slider=zone.querySelector('[type=range]');
  const show=()=>{
    if(!valid())return;
    c.timeline={end:$('date').value,axis:$('axis').value,scope:$('scope').value};
    c.draw();c.closePanel();if(!c.scene)atlas(c);
    zone.querySelector('#historyNote').textContent='只读 · '+c.items().filter(o=>o.kind==='star').length+' 颗恒星 · 按当前分享权限显示';
  };
  function valid(){return $('date').value&&$('date').checkValidity();}
  function slide(){ $('date').value=new Date(Date.parse(min)+Number(slider.value)*86400000).toISOString().slice(0,10);show();}
  zone.oninput=e=>{
    if(e.target===slider)slide();
    else if(valid()){slider.value=(Date.parse($('date').value)-Date.parse(min))/86400000;show();}
  };
  const play=zone.querySelector('[data-u=play]');
  function pause(){clearInterval(c.timer);c.timer=0;play.textContent='播放';}
  play.onclick=()=>{
    if(c.timer)return pause();
    if(+slider.value>=duration)slider.value=0;
    slide();play.textContent='暂停';
    c.timer=setInterval(()=>{slider.value=Number(slider.value)+Number($('speed').value);slide();if(+slider.value>=duration)pause();},540);
  };
  show();
}

export function preferences(c){
  const s=c.settings;
  const rendering=toggle('显示启程与高级功能','journeys',s.journeys)+
    toggle('显示轨道和星座','lines',s.lines)+
    select('画质 · 下次进入生效','quality',{auto:'自动',low:'省电',high:'高细节'},s.quality)+
    range('星云浓度','density',s.density)+range('环境曝光','exposure',s.exposure,.35,2)+range('柔光','bloom',s.bloom);
  const levels=range('主音量','volume',s.volume)+range('音乐','music',s.music)+range('环境','air',s.air)+range('交互音效','fx',s.fx);
  const root=c.show('宇宙设置','Preferences',`<div class="stack">
    ${toggle('减少动态效果','reduce',s.reduce)+toggle('关闭星光动画和提醒','quiet',s.quiet)}
    ${toggle('在本次探索中启用声音','sound',s.sound)}
    ${c.simple?group('调节音量',levels)+group('探索与画面设置',rendering):levels+rendering}
    ${row(b('default','恢复默认'),b('savePref','保存设置','tune','','primary'))}
    <h3>我的数据</h3>${note('可单独撤回或删除自己创建的内容，包括附带的文件。导出包含自己的文字、配置和原附件，请妥善保管。')}
    ${row(b('mine','管理与删除'),b('export','导出个人数据'))}
    ${b('text','文字图鉴','atlas')}</div>`);
  root.oninput=e=>{
    const t=e.target;s[t.name]=read(t);
    if(t.name==='sound'&&s.sound)c.audio.enable();
    if(t.type==='range')t.previousElementSibling.value=t.value;
    if(c.scene)Object.assign(c.scene.photo,{exposure:s.exposure,bloom:s.bloom});
    c.audio.mix();c.draw();
  };
  root.querySelector('[data-u=default]').onclick=()=>{
    Object.assign(s,defaults);c.audio.mix();
    if(c.scene)Object.assign(c.scene.photo,{exposure:s.exposure,bloom:s.bloom});
    preferences(c);c.draw();
  };
}
export function photography(c){
  if(!c.scene)return c.notify('当前设备未打开 3D 场景。');
  const p=c.scene.photo;
  const root=c.show('宇宙摄影','Photo Mode',`<div class="stack">
    ${b('shoot','拍摄照片','camera','','primary')}<div id="taken"></div>
    ${row(b('freePhoto','自由取景','flight'),b('observe','隐藏界面','eye'))}
    ${toggle('暂停天体运动','paused',p.paused)}
    ${range('视野 °','fov',Math.round(c.scene.fov()),16,88,1)}
    <details><summary>调焦、曝光与滤镜</summary><div class="stack">
    ${range('对焦距离','focus',p.focus,.2,100,.1)+range('景深','aperture',p.aperture)}
    ${range('曝光','exposure',p.exposure,.35,2)+range('柔光','bloom',p.bloom)}
    ${select('滤镜','filterId',['原色','暮金','冷蓝','黑白'].reduce((o,x,i)=>({...o,[i]:x}),{}),p.filterId)}
    </div></details>
    ${select('画幅','format',{'2560x1440':'横屏壁纸 · 16∶9','1440x2560':'手机壁纸 · 9∶16','2048x2048':'方形 · 1∶1',custom:'自定义尺寸'},innerWidth<innerHeight?'1440x2560':'2560x1440')}
    <div id="custom" hidden>${row(field('宽','width',1920,'number','min="320" max="4096"'),field('高','height',1080,'number','min="320" max="4096"'))}</div>
    ${note('照片只包含三维画面。超出设备显存预算时会等比缩小。')}
    ${c.settings.journeys?b('studio','电影工作室','play'):''}</div>`,'camera');
  const input=k=>root.querySelector('[name='+k+']');
  root.oninput=e=>{
    const t=e.target;
    if(t.type==='range')t.previousElementSibling.value=t.value;
    if(t.name==='fov')c.scene.fov(Number(t.value));
    else if(t.name==='format')root.querySelector('#custom').hidden=t.value!=='custom';
    else if(t.name in p)p[t.name]=t.name==='paused'?t.checked:Number(t.value);
  };
  const shoot=root.querySelector('[data-u=shoot]');
  shoot.onclick=async()=>{
    const format=input('format').value;
    const [w,h]=format==='custom'?[Number(input('width').value),Number(input('height').value)]:format.split('x').map(Number);
    if(![w,h].every(n=>Number.isInteger(n)&&n>=320&&n<=4096))return c.notify('请设置 320 至 4096 像素之间的尺寸。');
    shoot.disabled=true;
    try{
      const blob=await c.scene.capture(w,h);
      if(!root.isConnected)return;
      const taken=root.querySelector('#taken'),id=uid(),date=day(c.now());
      taken.innerHTML=`<img src="${c.url(blob)}" alt="宇宙照片预览">${note('下载原图只保存在本机。存入相册后，照片可能展示在双方可见的房间照片墙上。')}${row(b('download','下载原图'),b('album','存入房间相册'))}`;
      taken.querySelector('[data-u=download]').onclick=()=>c.download(blob,'Universe-'+date+'.jpg');
      taken.querySelector('[data-u=album]').onclick=async e=>{
        const btn=e.currentTarget;btn.disabled=true;
        try{await c.api.albumSave(blob,date,id);c.notify('照片已存入你的房间相册。');}
        catch(err){btn.disabled=false;c.error(err);}
      };
    }catch(e){c.error(e);}finally{shoot.disabled=false;}
  };
}
export async function mine(c,download=false){
  const root=c.show('我的宇宙数据','Personal archive',note('正在读取你创建的内容…'));
  const items=[];let after='';
  do{
    const page=await c.api.json('/mine?after='+after);
    items.push(...page.items);after=page.next;
  }while(after&&root.isConnected);
  if(!root.isConnected)return;
  if(download){
    let size=0;const files={};
    for(const item of items)for(const f of item.detail.files||[]){
      if(!root.isConnected)return;
      const blob=await c.api.file(item.id,f);size+=blob.size;
      if(size>24*1024**2){
        c.download(new Blob([JSON.stringify(files)],{type:'application/json'}),'Universe-media-'+uid()+'.json');
        for(const key of Object.keys(files))delete files[key];
        size=blob.size;
      }
      files[f]=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);
      });
    }
    c.download(new Blob([JSON.stringify({version:1,items,files})],{type:'application/json'}),'Universe-'+c.me+'-'+day(c.now())+'.json');
    c.notify('已生成你的个人数据文件。');
  }
  root.innerHTML=note('只列出你的内容。删除会移除这条记录和附件，另一位作者仍保有自己的文字。')+
    items.map((o,i)=>`<article class="story"><strong>${E(title(o))}</strong><small>${E(kinds[o.kind])} · ${o.event}</small>
      <p>${E(o.detail.text)}</p>${row(o.audience!=='private'&&!['signal','comet'].includes(o.kind)?b('unshare','撤回分享','',i):'',b('erase','删除','',i,'danger'))}</article>`).join('');
  root.onclick=async e=>{
    const btn=e.target.closest('[data-u]');if(!btn)return;const item=items[btn.dataset.id];
    if(!item)return;
    try{
      if(btn.dataset.u==='erase'){
        if(!confirm('确定删除「'+title(item)+'」及其附件？此操作不可恢复。'))return;
        await c.api.del(item);
      }else if(btn.dataset.u==='unshare'){
        await c.api.save({...item,op:uid(),audience:'private'});
      }else return;
      await c.refresh(true);await mine(c);
    }catch(e){c.error(e);}
  };
}
