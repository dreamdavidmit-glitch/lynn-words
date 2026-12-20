import {dayShelf,capsules} from './little-days.js?v=pair1';
import {tutorials} from './tutorial.js?v=hands7';
import {button as b,field,select,note,group} from './components.js?v=quiet1';
import {escape as E,names,categories} from './world.js?v=sky5';

export const welcome=`
 <div class="quiet-top hud">
   ${b('exit','小词窝','back')}
   <div class="title-page"><h1>小小宇宙</h1><em lang="en">Our Little Universe</em></div>
   ${b('more','更多','tune')}
 </div>
 <section id="welcome" class="hud" aria-label="小小宇宙首页">
   <div class="map-help">
     ${b('homePage','恢复全景','home','','recenter')}
     ${b('tutorial','新手教程 · 创建与设置','atlas')}
   </div>
   <nav aria-label="日常">
     ${b('memories','看看回忆','atlas')+b('personal','我的星球','sky')+
       b('new','送束星光','star','signal')+b('explore','自由探索','mode')}
   </nav>
 </section>
 <div id="look" class="hud" hidden>${b('back','返回','back')+b('homePage','主页','home')}</div>
 <div class="explore-home hud">${b('homePage','主页','home')}</div>`;

export function memories(c){
  const f=c.memoryFilter??={q:'',sort:'recent',category:''};
  const root=c.show('看看回忆','Memories',`<div class="stack">
    ${c.api?.json?'<div class="grid">'+b('days','每日星球','sky')+b('capsules','时间胶囊','time')+'</div>':''}
    ${b('new','写一段回忆','add','star','primary')}
    ${field('','q',f.q,'search','placeholder="搜索回忆、标签或日期" aria-label="搜索回忆"')}
    <div class="filters">${select('排序与收藏','sort',{recent:'最近添加',date:'按纪念日',pinned:'我的收藏'},f.sort)}
    ${select('类别','category',{'':'全部类别',...Object.fromEntries(categories.map(k=>[k,k]))},f.category)}</div>
    <section id="shelf"></section></div>`,'library');
  const update=()=>{
    const word=f.q.trim().toLowerCase();
    const rows=c.items().filter(o=>o.kind==='star'&&(f.sort!=='pinned'||o.pinned)&&
      (!f.category||o.style.category===f.category)&&
      [o.name,o.event,names[o.author],...(o.style.tags||[])].join(' ').toLowerCase().includes(word))
      .sort((a,b)=>(f.sort==='date'&&b.event.localeCompare(a.event))||b.created-a.created);
    let prev='';
    root.querySelector('#shelf').innerHTML=rows.map(o=>{
      const month=o.event.slice(0,7);
      const section=f.sort==='date'&&prev!==month?'<h3>'+E(month)+'</h3>':'';
      prev=month;
      return section+`<button type="button" class="memory-item" data-u="open" data-id="${E(o.id)}">
        <i style="--light:${/^#[a-f0-9]{6}$/i.test(o.style.color)?o.style.color:'#f4cb9e'}"></i>
        <span>${E(o.name)}<small>${E(o.event)}　${names[o.author]} · ${E(o.style.category)}${o.style.tags?.includes('心情')?' · #心情':''}</small></span>${o.pinned?'★':'›'}</button>`;
    }).join('')||note(word||f.category?'没有匹配的回忆，试试其他日期或名字。':f.sort==='pinned'?'在回忆里点「收藏」，以后就能在这里看到。':'写下第一段回忆，它会成为星空里的一颗星。');
  };
  root.oninput=e=>{f[e.target.name]=e.target.value;update();};
  c.panelUpdate=update;update();
}

export function more(c){
  c.show('更多','Our Little Universe',`<div class="stack menus">
    ${c.api?.json?'<div class="grid">'+b('days','每日星球','sky')+b('capsules','时间胶囊','time')+'</div>':''}
    ${b('mail','收到的星光与信件','mail')}
    <div class="grid">${b('new','许个愿','star','wish')+b('new','写彗星信','edit','comet')+
      b('mood','心情日历','time')+b('knowledge','学习足迹','atlas')+
      b('history','回忆时间轴','time')+b('photo','拍照','camera')+
      b('atlas','全部天体','sky')+b('constellations','星座','star')}</div>
    ${b('settings','偏好与减少动态效果','tune')}
    ${c.scene?'':b('recover','重新载入三维画面','sky')}
    ${group('高级探索',b('explore','切换到探索模式','mode')+
       (c.settings.journeys?b('expedition','飞船与着陆','flight'):'')+b('build','宇宙建造','build'))}
  </div>`, 'more');
}

// Only a mode and dismissed hints are device-local. No memories or camera history.
export function everyday(c,el,opts){
  const get=c.get;
  c.tour=tutorials(c);
  let trail=[],here=null,replaying=false,skipTimer,viewId,ready=false;
  const key=k=>'llu:'+c.me+':'+k;
  function read(k){try{return localStorage.getItem(key(k));}catch{return null;}}
  function write(k,v){try{localStorage.setItem(key(k),v);}catch{}}
  function mode(simple,remember=false){
    c.simple=simple;c.solo=null;
    el.classList.toggle('simple',simple);
    el.classList.remove('readable','minimal','observing','manual-view');
    get('#restore').hidden=get('#look').hidden=true;
    if(remember)write('mode',simple?'simple':'explore');
  }
  function hint(k,text){
    if(!c.simple||read('hint-'+k))return;
    const h=document.createElement('div');h.className='inline-tip';
    h.innerHTML='<span>'+E(text)+'</span>'+b('hideTip','关闭提示','close','','round');
    h.querySelector('button').onclick=e=>{e.stopPropagation();h.remove();};
    get('#content').firstElementChild.prepend(h);
    write('hint-'+k,'seen');
  }
  function track(a,id=''){
    if(!c.simple||replaying)return;
    if(here?.[0]===a&&here[1]===id)return;
    if(here)trail.push(here);
    if(trail.length>15)trail.shift();
    here=[a,id];
  }
  function skipControl(){
    const skip=get('#skip');clearTimeout(skipTimer);
    if(!c.scene||c.settings.reduce){skip.hidden=true;return;}
    skip.hidden=false;skipTimer=setTimeout(()=>skip.hidden=true,620);
  }
  function select(o){
    if(!c.simple||c.timeline)return;
    track('open',o.id);
    if(!['signal','comet','entry'].includes(o.kind)&&c.chart().some(x=>x.id===o.id)){
      c.solo=o.id;c.draw();skipControl();
    }
  }
  async function reset(simple,remember=true){
    if(!c.dismiss(true))return;
    c.simpleHistory=false;
    if(c.timeline)c.command('present');
    if(c.scene?.local)await c.goView('orbit',{recover:true});
    if(!el.isConnected)return;
    c.stopTravel();c.scene?.follow(null);c.following=false;
    here=null;trail=[];mode(simple,remember);c.draw();
    get('#skip').hidden=true;
    c.scene?.full();c.scene?.skip();
    if(!simple&&!c.scene)c.command('atlas');
    if(simple)get('[data-u=memories]').focus({preventScroll:true});
  }
  async function back(){
    if(!c.simple)return c.dismiss();
    if(!c.dismiss(true))return;
    get('#look').hidden=true;
    if(c.timeline){c.command('present');}
    here=trail.pop();
    while(here?.[0]==='open'&&!c.find(here[1]))here=trail.pop();
    if(!here)return reset(true,false);
    c.solo=null;c.draw();c.scene?.full();c.scene?.skip();
    replaying=true;
    try{await c.run(...here);}finally{replaying=false;}
  }
  async function handle(a,id){
    if(a==='homePage'){await reset(true);return true;}
    if(a==='back'){await back();return true;}
    if(a==='explore'){await reset(false);return true;}
    if(a==='seeStar'){
      viewId=id;track('seeStar',id);c.closePanel();
      c.scene?.focus(id,460);skipControl();get('#look').hidden=false;return true;
    }
    if(!c.simple)return false;
    if(['expedition','build','history','constellations','visit','sail','land','studio','mode','tour','walk','freePhoto','observe','launch','gallery','playFilm','archive'].includes(a)){
      await reset(false,false);
      c.simpleHistory=a==='history';
      if(a==='constellations'){c.filters={kind:'constellation'};c.command('atlas');return true;}
      return false;
    }
    if(a==='lesson'){await c.tour.start(id);return true;}
    if(a==='tutorial'){track(a);c.tour.menu();return true;}
    if(['memories','personal','more','mail','settings','atlas','photo','mood','knowledge','new','edit','perspective','mine','realize'].includes(a)){
      track(a,id);
    }
    if(a==='days'){if(here?.[0]!=='days')track(a,id);else here=[a,id];dayShelf(c,id);return true;}
    if(a==='capsules'){track(a);capsules(c);return true;}
    if(a==='seal'){track(a);c.create('comet',{capsule:true,mode:'date',name:'给未来的你'});return true;}
    if(a==='more'){more(c);return true;}
    if(a==='memories'){memories(c);hint('shelf','点开一段回忆，就能读到它的故事。');return true;}
    return false;
  }
  const vv=window.visualViewport;
  const viewport=()=>{
    const keyboard=!!vv&&vv.scale===1&&vv.height<innerHeight-85;
    el.style.height=keyboard?vv.height+'px':'';
    el.style.top=keyboard?vv.offsetTop+'px':'';
    el.classList.toggle('keyboard',keyboard);
  };
  vv?.addEventListener('resize',viewport,opts);vv?.addEventListener('scroll',viewport,opts);
  opts.signal.addEventListener('abort',()=>{clearTimeout(skipTimer);});
  return {handle,back,track,select,mode,
    init(){if(!ready){ready=true;mode(read('mode')!=='explore');}},

    reconcile(){
      if(!get('#look').hidden&&!c.find(viewId)){get('#look').hidden=true;c.solo=null;}
      if(c.solo&&!c.find(c.solo))c.solo=null;
    },
    afterSave(id,kind){
      if(!c.simple)return false;
      if(kind==='star'){
        trail=[['memories','']];here=null;
      }else if(kind==='signal'){trail=[['mail','']];here=null;}
      else{here=null;}
      if(trail.at(-1)?.[0]==='open'&&trail.at(-1)[1]===id)trail.pop();
      if(c.find(id))c.pick(id);
      return true;
    }
  };
}

export function mapBodies(bodies){
  return bodies.map(o=>o.id!=='home'?o:
        {...o,style:{...o.style,rings:true,tilt:21,rotationX:6,air:'#c4b8ff',color:'#a38ed2',sea:'#253479',spin:.026,cloud:.39,buildings:false,forest:false}});
}
