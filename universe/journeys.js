import {day,names,escape as E,kinds,sceneData,stamp} from './world.js?v=sky5';
import {directors,surfaces,docked,season,coords,catalogNo} from './coordinates.js?v=sky5';
import {frameFor} from './composer.js?v=polish67';
import {button as b,select,group,note,row} from './components.js?v=quiet1';
import {list,atlas,photography} from './panels.js?v=sky13';
import {edit} from './editor.js?v=polish67';
import {videoType} from './recording.js';
const point=o=>coords(o).map(n=>n.toFixed(2)).join('   ');
const isTarget=o=>!['signal','comet','wish'].includes(o.kind);
const cutTypes={sunrise:'行星日出',voyage:'飞船穿越星云',lines:'星座逐渐点亮',birth:'恒星诞生',orbit:'环绕主星球',
  descent:'从太空到地表',lift:'从地表返回宇宙',year:'年度回顾'};
const nameOf=o=>o.key||o.id;
export function detailExtras(c,o,root){
  if(!c.settings.journeys)return;
  const id=nameOf(o),real=!o.base||o.key;
  const target=c.chart().some(v=>v.id===o.id);
  const controls=[];
  if(!c.timeline&&c.scene){
    if(surfaces[o.id]||o.id==='haven')controls.push(b('visit',o.id==='haven'?'进入栖光空间站':'降落 · '+surfaces[o.id],'flight',o.id,'primary'));
    if(!c.simple&&target&&isTarget(o))controls.push(b('sail','驾驶飞船前往','flight',o.id));
    if(o.kind==='vessel'&&o.author===c.me)controls.push(b('launch','开始驾驶','flight'));
    if(o.kind==='exhibit')controls.push(b('gallery','走进展览','eye',id,'primary'));
    if(directors.includes(o.kind))controls.push(b('playFilm',o.kind==='exhibit'?'自动导览':'播放','play',id,'primary'));
    if(o.kind==='film')controls.push(videoType()?b('recordFilm','录制与导出','camera',id):
      note('此浏览器可以播放影片。要保存画面，请使用摄影模式。')+b('photo','导出静帧','camera'));
    if(o.kind==='landmark')controls.push(b('landmark','前往地标','flight',id));
    if(o.kind==='creature')controls.push(b('pet','星灵伙伴','star'));
  }
  if(o.kind==='occasion'&&!c.timeline)controls.push(b('greet','寄一封祝福','mail',id));
  const nav=target&&!c.simple?group('坐标 · '+catalogNo(o),
    note('标准起点    '+point(o))+'<small id="spatial"></small>'+
    note('固定标识    '+id+(o.created?' · 创建于 '+stamp(o.created):' · 初始天体'))+
    row(b('copy','复制内部链接','',id),!real&&!c.timeline?b('bookmark',o.pinned?'取消收藏':'收藏坐标','pin',o.id):'')):'';
  const box=root.querySelector('#buttons');
  box.insertAdjacentHTML('beforeend',`<div class="near">${controls.join('')}</div>${nav}`);
  if(nav){
    const loc=root.querySelector('#spatial');
    const update=()=>{
      if(!loc.isConnected)return;
      const pos=c.scene?.positionOf?.(o.id);
      loc.textContent=pos?'当前标准坐标    '+pos.map(x=>x.toFixed(2)).join('   '):'';
    };
    update();c.coordinateTimer=setInterval(update,750);
  }
  if(directors.includes(o.kind)){
    const frames=o.style.frames.filter(f=>c.find(f.ref));
    root.querySelector('#related').innerHTML='<h3>镜头与节点</h3>'+frames.map((f,i)=>
      b('open',(i+1)+' · '+c.find(f.ref).name,'eye',f.ref)+note(f.caption)).join('');
  }
}
export function journeys(c,el,signal){
  let alive=true,serial=0,bornTimer,seasonTimer,rest=false,flightState=null,theme='auto',lastPet=null,peer=null;
  let pointTimer,shipTimer,priorLight='cycle',priorWeather='auto',skyDate='';
  const get=c.get,canvas=get('#cosmos'),hud=get('#travel'),labels=get('#labels'),bar=get('#ritual');
  const mine=kind=>c.items().find(o=>o.kind===kind&&o.author===c.me);
  const myShip=()=>mine('vessel')||docked(c.me);
  const friendShip=()=>c.items().find(o=>o.kind==='vessel'&&o.author===c.other)||docked(c.other);
  const targetOptions=()=>Object.fromEntries(c.chart().filter(isTarget).map(o=>[o.id,o.name]));
  const art=()=>c.items().filter(o=>o.kind==='star'||o.kind==='constellation').sort((a,b)=>b.created-a.created);
  c.chart=()=>sceneData(c.items()).filter(o=>c.settings.journeys||o.id!=='haven'&&o.kind!=='occasion')
    .map(o=>o.base&&!o.key?{...o,pinned:c.settings.bookmarks.includes(o.id)}:o);
  c.pet=()=>c.items().find(o=>o.id===lastPet&&o.kind==='creature')||mine('creature');
  function birth(doc){
    bar.hidden=!doc;clearTimeout(bornTimer);if(!doc)return;
    bar.innerHTML=`<span>${E(doc.name)}<small>${c.simple?'已保存到「看看回忆」':E(doc.event)+' · '+E(catalogNo(doc))}</small></span>${b('skipBirth','跳过')}`;
    bornTimer=setTimeout(()=>bar.hidden=true,5000);
  }
  function sky(){
    const today=skyDate=day(c.now());
    const custom=c.items().find(o=>o.kind==='occasion'&&o.event.slice(5)===today.slice(5)&&o.style.festival==='birthday');
    c.settings.season=theme==='auto'&&custom?'birthday':season(c.now(),theme);
  }
  function releaseMode(){
    clearInterval(shipTimer);c.scene?.stopFlight?.();el.classList.remove('onboard','walking');
    get('#flight').hidden=true;hud.hidden=true;hud.replaceChildren();flightState=null;
  }
  function controls(flying){
    const local=c.scene?.local;
    el.classList.toggle('walking',!!local);el.classList.toggle('onboard',flying);
    const text=local==='haven'?'栖光空间站':local==='gallery'?'Gallery':surfaces[local]||myShip().name;
    hud.hidden=false;
    hud.innerHTML=`<div id="telemetry"><small>${E(text)}</small><strong></strong></div>
      <div class="pad" aria-label="虚拟摇杆" role="group"><i></i></div>
      <div class="steer">
        ${flying?b('pilotView','视角','eye')+b('destinations','导航','atlas')+b('brake','刹车','','Space')+b('thrust','加速','','KeyW'):
          b('locations','区域','atlas')+(surfaces[local]?b('plant','放置','add'):local==='gallery'?b('galleryNext','下一件','play'):b('use','设施','star'))}
        ${b('returnSky','回星图','frame')}
      </div>`;
    const pad=hud.querySelector('.pad'),nub=pad.querySelector('i');
    let pointer=null;
    function steer(e){
      if(e.pointerId!==pointer)return;
      const r=pad.getBoundingClientRect(),x=(e.clientX-r.x-r.width/2)*2.6/r.width,y=(e.clientY-r.y-r.height/2)*2.6/r.height;
      const f=Math.max(1,Math.hypot(x,y));
      nub.style.transform=`translate(${x/f*36}px,${y/f*36}px)`;c.scene?.stick(x/f,y/f);
    }
    pad.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;pad.setPointerCapture(pointer);steer(e);};
    pad.onpointermove=steer;
    pad.onlostpointercapture=()=>{pointer=null;nub.style.transform='';c.scene?.stick(0,0);};
    for(const btn of hud.querySelectorAll('[data-u=thrust],[data-u=brake]')){
      const k=btn.dataset.id;btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);c.scene.fly(k,true);};
      btn.onlostpointercapture=()=>c.scene?.fly(k,false);
    }
    const line=hud.querySelector('strong');
    if(!flying)line.textContent=local==='gallery'?c.scene.data.exhibit.name:matchMedia('(pointer:coarse)').matches?'拖动环视 · 摇杆行走':'拖动环视 · WASD 行走';
    canvas.focus();
  }
  function flightStatus(stat){
    if(!alive||hud.hidden)return;
    flightState=stat;
    const label=hud.querySelector('strong');
    if(label)label.textContent=stat.stage+'  ·  '+stat.v.toFixed(1)+' u/s  '+stat.route;
  }
  async function go(place,opts={}){
    if(!alive||!c.settings.journeys&&!opts.recover)return;
    const turn=++serial;
    const old=c.scene,local=place!=='orbit',data={place,sky:c.settings.season,me:c.me,items:c.items(),bodies:c.chart(),shows:art(),
      pet:c.pet(),rest,light:priorLight,weather:priorWeather,...opts};
    if(place==='gallery'){
      const doc=c.find(opts.gallery);if(doc?.kind!=='exhibit')return c.notify('当前没有访问这个展览的权限。');
      data.exhibit=doc;data.shows=doc.style.frames.map(f=>c.find(f.ref)).filter(Boolean);
      if(!data.shows.length)return c.notify('展品暂不可见。');
    }
    if(!opts.background)c.closePanel();
    c.switching=true;el.classList.add('crossing');
    try{
      const [lib,builder]=local?await Promise.all([import('./walk.js?v=flow70'),surfaces[place]?import('./land.js?v=sky5'):import('./station.js')]):[await c.loadScene()];
      if(!alive||turn!==serial)return;
      releaseMode();old?.destroy(false);c.scene=null;
      if(local){
        c.scene=lib.createWalk(canvas,labels,c.settings,c,data,builder.createLand||builder.createStation);controls(false);
      }else{
        c.scene=lib.createScene(canvas,labels,c.settings,c.pick,false,c);c.draw();c.scene.skip();
      }
      if(opts.site!=null)c.scene.visit?.(opts.site,true);
      el.classList.remove('text-only');if(!opts.movie&&!opts.background)canvas.focus();
      c.following=false;
    }catch(err){
      if(!alive||turn!==serial)return;
      console.warn('Unable to load the selected scene',err);
      if(!c.scene){el.classList.add('text-only');if(!c.simple)atlas(c);}
      if(opts.movie)throw err;
      c.notify('三维场景暂不可用，仍可使用文字图鉴。');
    }finally{if(turn===serial){c.switching=false;el.classList.remove('crossing');}}
  }
  c.goView=go;
  async function launch(dest,jump=false){
    if(!c.scene)return c.notify('请先恢复三维画面。');
    if(c.scene.local)await go('orbit');
    if(!c.scene)return;
    c.closePanel();get('#flight').hidden=true;
    const helm=c.scene.flyShip({ship:myShip(),peerStyle:friendShip().style,onStatus:flightStatus});
    controls(true);if(peer)helm.peer(peer.flight);
    if(dest)helm.to(dest,jump);
  }
  function changes(changed,added){
    sky();el.classList.toggle('basic',!c.settings.journeys);
    if(changed){
      if(c.director){c.director.stop(false);if(c.scene?.local)void go('orbit');}
      if(c.scene?.helm){releaseMode();if(c.panelUpdate&&!c.editor)c.closePanel();}
    }
    if(c.scene?.local&&!c.switching&&(changed||added)&&!c.director){
      const {local,data}=c.scene;
      const lost=local==='gallery'&&!c.find(data.gallery);
      void go(lost?'orbit':local,{gallery:data.gallery,resume:c.scene.resume(),background:!!c.editor});
    }
  }
  function catalogue(){
    c.show('去哪里？','Explore',`<div class="stack">
      <div class="voyage">${b('launch','驾驶 '+myShip().name,'flight','','primary')}
        ${b('visit','栖光空间站','star','haven')+b('hangar','改装飞船','build')}</div>
      <h3>直接降落</h3><div class="landings">${Object.entries(surfaces).map(([id,name])=>
        `<button type="button" data-u="visit" data-id="${id}"><span>${name}</span><small>${({home:'海岸 · 灯塔',mood:'雪湖 · 极光',knowledge:'峡谷 · 观测站'})[id]}</small></button>`).join('')}</div>
      <h3>留住一段时光</h3>${row(b('archive','故事与展览','atlas'),b('studio','电影工作室','camera'))}
      ${row(b('pet','星灵伙伴','star'),b('festivals','节日与纪念日','time'))}
      ${group('显示选项与快捷键',row(b('screen','切换全屏','frame'),b('minimal','收起工具','eye'))+note('F 驾驶 · V 切换机位 · H 回主星球 · M 收起工具 · Esc 返回。飞行中用 WASD、Q/E、Shift 和空格刹车。'))}</div>`);
  }
  function hangar(){
    c.show('飞船停泊舱','Hangar',`<div class="stack"><h3>${E(myShip().name)}</h3>
      ${row(b('myShip','改装飞船','edit'),b('launch','出发','flight','','primary'))}
      ${b('visit','查看双人停泊位','eye','haven')}
      ${note('离开驾驶模式后，飞船会回到停泊舱。定制内容默认仅自己可见。')}
      ${mine('vessel')?list([mine('vessel')]):''}
      <h3>共同探索</h3>${note('双方加入同一个会话后，才会交换实时机位和飞船位置。')}
      ${b('mode',c.joined?'管理共享镜头':'邀请一起探索','mode')}</div>`);
  }
  function navigation(){
    const helm=c.scene.helm,destinations=targetOptions();
    const root=c.show('航行控制','Flight deck',`<div class="stack">
      <h3>一键跃迁</h3><div class="row routes">${['home','mood','knowledge','haven'].map(id=>b('fastJump',destinations[id],'',id)).join('')}</div>
      ${select('指定目的地','target',destinations,'home')}
      ${row(b('navigate','自动入轨','flight'),b('jump','跃迁','star','', 'primary'),b('manual','手动接管'))}
      ${row(b('homeward','回主星球','home'),b('visit','停靠空间站','frame','haven'))}
      ${select('机位','pilotCamera',{chase:'第三人称跟随',cabin:'驾驶舱',camera:'自由摄影'},helm.view)}
      ${note('前后推力用 W / S，A / D 转向，Q / E 升降。按住空格刹车，Shift 加速。自由摄影中拖动可绕船构图。')}
      ${b('photo','拍摄航行照片','camera')}
      <h3>共同航行</h3><section id="fleet"></section>${b('mode','共同探索设置','mode')}</div>`);
    root.querySelector('[name=pilotCamera]').onchange=e=>{helm.camera(e.target.value);c.closePanel();};
    let last='';
    const update=()=>{
      const stamp=JSON.stringify([c.invitation?.accepted,c.joined,!!peer?.flight,peer?.flight?.seats,peer?.target,peer?.flight?.photo,flightState?.seats,flightState?.photo]);
      if(stamp===last)return;last=stamp;
      const fleet=root.querySelector('#fleet');
      fleet.innerHTML=!c.joined||!c.invitation?.accepted?note('需要双方主动加入。'):`
        ${note('已共享镜头。目的地只会在双方都有权查看时出现。')}
        ${row(b('seats',flightState?.seats?'关闭同乘':'邀请登船'),b('photoPair',flightState?.photo?'结束合影邀请':'邀请合影'))}
        ${peer?.flight?row(b('formation','加入编队'),peer.flight.seats?b('board','接受同乘'):null,b('manual','退出编队')):note('等待对方启航。')}
        ${peer?.target&&c.find(peer.target)?b('followTarget','同往 '+c.find(peer.target).name,'flight',peer.target):''}
        ${peer?.flight?.photo?b('photo','一起取景','camera'):''}${b('leave','退出共同探索')}`;
    };
    update();c.panelUpdate=update;
  }
  function locations(){
    const {local,sites}=c.scene;
    const root=c.show('选择目的地',local==='gallery'?'Exhibition':local==='haven'?'Station':surfaces[local],
      `<div class="stack"><div class="grid">${sites.map((x,i)=>b('spot',x.name,'',i)).join('')}</div>
      ${local==='gallery'?b('galleryRoute','自动观展','play'):''}
      ${local==='haven'?row(b('map','星图'),b('archive','档案室'),b('mail','通信室'))+row(b('lounge','休息舱'),b('hangar','停泊舱')):''}
      ${surfaces[local]?select('光线','climate',{cycle:'昼夜循环',day:'日间',sunset:'日落',night:'夜晚'},priorLight)+
        select('天气','weather',{auto:'自然变化',clear:'晴空',mist:'雾气',shower:'飘雪或阵雨'},priorWeather)+b('plant','在前方放置装饰','add'):''}
      ${b('returnSky','返回星图','sky')}</div>`);
    root.onchange=e=>{
      if(e.target.name==='climate')c.scene.data.light=priorLight=e.target.value;
      if(e.target.name==='weather')c.scene.data.weather=priorWeather=e.target.value;
    };
  }
  function archive(){
    const a=c.items();
    c.show('星际档案室','Archive',`<div class="stack">${row(b('new','编排故事','add','story'),b('new','布置展览','add','exhibit'))}
      ${row(b('studio','电影工作室','camera'),b('memories','回忆相册','atlas'),b('timeGate','历史','time'))}
      ${['exhibit','story','film','constellation'].map(k=>'<h3>'+kinds[k]+'</h3>'+list(a.filter(i=>i.kind===k))).join('')}
      <h3>照片与回忆</h3>${list(art().filter(i=>i.kind==='star').slice(0,20))}</div>`);
  }
  function studio(){
    c.show('电影工作室','Cinematic Studio',`<div class="stack">
      ${b('new','新建影片','add','film','primary')}
      ${note('按镜头记录机位和光线。保存后可播放，浏览器支持时可录制最多 3 分钟。')}
      <h3>镜头预设</h3><div class="grid">${Object.entries(cutTypes).map(([k,v])=>b('preset',v,'',k)).join('')}</div>
      <h3>影片</h3>${list(c.items().filter(o=>o.kind==='film'))}</div>`);
  }
  function preset(k){
    const items=art(),star=items.find(o=>o.kind==='star'),constel=items.find(o=>o.kind==='constellation');
    const year=day(c.now()).slice(0,4),frame=frameFor(k==='lines'?constel?.id||'home':k==='birth'?star?.id||'dawn':'home',k);
    if(k==='lines'&&!constel)return c.notify('先连接一组星座，再制作点亮镜头。');
    const frames=k==='year'?items.filter(o=>o.event.startsWith(year)).sort((x,y)=>x.event.localeCompare(y.event))
      .slice(0,36).map(o=>frameFor(o.id,o.kind==='constellation'?'lines':'orbit',o.event)):[frame];
    if(!frames.length)return c.notify('这一年还没有可回顾的天体。');
    c.create('film',{name:({sunrise:'First Light',voyage:'Star Passage',lines:'Threads of Light',birth:'Ignition',orbit:'Around Aster',descent:'Landfall',lift:'Ascension',year:'Year in Orbit '+year})[k],style:{frames}});
  }
  function festivals(){
    const today=day(c.now()),year=+today.slice(0,4),target=Date.parse((year+1)+'-01-01T00:00:00+08:00');
    const root=c.show('节日与纪念日','Beijing · UTC +8',`<div class="stack">
      ${select('星空主题 · 仅本次','season',{auto:'按北京时间',christmas:'圣诞星夜',newyear:'新年烟花',plain:'常规星空'},theme)}
      <div class="countdown"></div>
      ${row(b('gift','赠送纪念物','star'),b('xmasPhoto','圣诞摄影','camera'))}
      ${row(b('preset','年度回顾','play','year'),b('resolution','New Year Wish','add'),b('newYear','新年恒星','star'))}
      ${row(b('birthday','我的生日星球','add'),b('new','自定义纪念日','add','occasion'))}
      ${note('日期由你设置。每年按月日庆祝，分享范围可以单独修改。')}
      ${list(c.items().filter(o=>o.kind==='occasion'))}</div>`);
    const update=()=>{
      const s=Math.max(0,Math.floor((target-c.now())/1000));
      root.querySelector('.countdown').textContent=`距离 ${year+1} 年还有 ${Math.floor(s/86400)} 天　${[s/3600,s/60,s].map((v,i)=>String(Math.floor(v)%(i?60:24)).padStart(2,'0')).join(' · ')}`;
    };
    update();seasonTimer=setInterval(update,1000);
    root.onchange=e=>{theme=e.target.value;sky();c.draw();};
  }
  function pets(){
    const visible=c.items().filter(o=>o.kind==='creature');
    c.show(c.pet()?.name||'Pip','Stardust Ray',`<div class="stack">
      ${note('鳐形的星尘精灵会在林间和行星环旁游动。它可以随船，也可以休息。')}
      ${b('new','为星灵取个名字','add','creature','primary')+b('rest',rest?'唤醒伙伴':'让伙伴休息','star')}
      ${visible.map(o=>row(b('open',o.name,'eye',o.id),b('adopt','让它跟随','flight',o.id))).join('')}</div>`);
  }
  function afterSave(id,kind,editing){
    if(c.daily.afterSave(id,kind))return;
    if(!editing&&['star','planet','moon','occasion'].includes(kind)&&c.scene&&!c.scene.local){
      c.scene.focus(id);return;
    }
    if(c.find(id))c.pick(id);
  }
  async function action(a,id){
    const sc=c.scene,ship=sc?.helm;
    if(!c.settings.journeys&&!['recover','bookmark'].includes(a))return false;
    if(a==='expedition')catalogue();
    else if(a==='launch'||a==='sail')await launch(id);
    else if(a==='hangar')hangar();
    else if(a==='myShip'){
      const v=mine('vessel');
      if(v)edit(c,'vessel',await c.api.item(v.id));else c.create('vessel',myShip());
    }else if(a==='pilotView'&&ship){
      const views=['chase','cabin','camera'];ship.camera(views[(views.indexOf(ship.view)+1)%3]);
      c.notify({chase:'第三人称跟随',cabin:'驾驶舱',camera:'自由摄影'}[ship.view]);
    }else if(a==='destinations'&&ship)navigation();
    else if(a==='fastJump'&&ship){ship.to(id,true);c.closePanel();canvas.focus();}
    else if(['navigate','jump','followTarget','homeward'].includes(a)){
      const dest=id||get('[name=target]')?.value||'home';
      if(a==='homeward'&&!ship){if(sc?.local)await go('orbit');c.closePanel();c.scene?.focus('home');}
      else await launch(dest,a==='jump'||a==='homeward');
    }else if(['formation','board'].includes(a)&&ship){ship.join(a);c.closePanel();}
    else if(a==='manual'&&ship){ship.manual();c.closePanel();}
    else if(a==='seats'&&ship){ship.toggleSeat();c.notify('同乘状态已更新。');}
    else if(a==='photoPair'&&ship){ship.togglePhoto();c.notify('合影邀请状态已更新。');}
    else if(a==='recover')await go('orbit',{recover:true});
    else if(a==='returnSky'||a==='full'&&(sc?.local||ship)){
      clearInterval(pointTimer);if(sc.local)await go('orbit');else releaseMode();
      c.closePanel();c.scene?.full();
    }else if(a==='visit')await go(id,{site:id==='haven'&&get('#kicker').textContent==='Hangar'?4:0});
    else if(a==='gallery')await go('gallery',{gallery:id});
    else if(a==='landmark'){
      const d=c.find(id);if(d){await go(d.style.site);const n=c.scene?.sites?.findIndex(x=>x.name===d.name);if(n>=0)c.scene.visit(n);}
    }else if(a==='locations'||a==='use')locations();
    else if(a==='spot'){clearInterval(pointTimer);c.closePanel();sc.visit(+id);}
    else if(a==='galleryNext'||a==='galleryRoute'){
      clearInterval(pointTimer);c.closePanel();
      const next=()=>{if(sc!==c.scene){clearInterval(pointTimer);return;}
        const n=sc.data.galleryCursor=((sc.data.galleryCursor??0)+1)%sc.sites.length;sc.visit(n);
        if(!n)clearInterval(pointTimer);};
      next();if(a==='galleryRoute'&&sc.sites.length>1)pointTimer=setInterval(next,5500);
    }else if(a==='map'){
      c.show('全息星图','Holographic Atlas',list(c.chart()).replaceAll('data-u="open"','data-u="locate"'));
    }else if(a==='locate'){await go('orbit');c.pick(id);}
    else if(a==='archive')archive();
    else if(a==='studio')studio();
    else if(a==='timeGate'){if(sc?.local)await go('orbit');c.closePanel();c.command('history');}
    else if(a==='lounge'){
      c.show('舷窗休息舱','Lounge',`<div class="stack">${row(b('chime','轻触星铃','star'),b('tunes',c.settings.sound?'关闭音乐':'开启音乐','play'))}
        ${b('restSeat','坐下看星空','eye')+b('pet','和星灵一起休息','star')}</div>`);
    }else if(a==='restSeat'){c.closePanel();sc.visit(6);}
    else if(a==='chime'||a==='tunes'){
      c.settings.sound=a==='chime'||!c.settings.sound;if(c.settings.sound)c.audio.enable();c.audio.mix();c.audio.cue('star');if(a==='tunes')c.closePanel();
    }else if(a==='plant'){
      const ground=sc.coords();
      if(Math.hypot(...ground)>31)return c.notify('请向场地内移动几步。');
      c.create('landmark',{style:{site:sc.local,ground,region:sc.local,angle:0}});
    }else if(a==='pet')pets();
    else if(a==='adopt'||a==='rest'){
      if(a==='adopt')lastPet=id;else rest=!rest;
      c.rest=rest;c.closePanel();c.draw();
      if(sc?.local)await go(sc.local,{gallery:sc.data.gallery,resume:sc.resume()});
    }else if(a==='festivals')festivals();
    else if(a==='xmasPhoto'){
      theme='christmas';sky();c.draw();
      if(sc?.local)await go('orbit');
      if(c.scene){c.scene.full();c.scene.photo.filterId=1;c.scene.photo.bloom=.48;photography(c);}
    }else if(a==='birthday')c.create('occasion',{name:names[c.me]+`’s Birthday`,style:{festival:'birthday',rings:true}});
    else if(a==='gift')c.create('signal',{name:'Noel',style:{gift:'Golden Pinecone',color:'#ffcc80'}});
    else if(a==='resolution')c.create('wish',{name:'New Year Wish'});
    else if(a==='newYear')c.create('star',{name:day(c.now()).slice(0,4)+' New Year',style:{category:'节日'}});
    else if(a==='greet')c.create('comet',{name:'Wishing You Well',style:{gift:'Stardust'}});
    else if(a==='preset')preset(id);
    else if(a==='playFilm'||a==='recordFilm'){
      const [{playFilm},doc]=await Promise.all([import('./director.js'),c.api.item(id)]);
      if(a==='recordFilm'&&!videoType()){c.notify('此浏览器不支持视频录制，可以播放作品或用摄影导出静帧。');return true;}
      if(sc?.local)await go('orbit');if(ship)releaseMode();
      await playFilm(c,doc,a==='recordFilm');
    }else if(a==='bookmark'){
      const ids=c.settings.bookmarks;c.settings.bookmarks=ids.includes(id)?ids.filter(k=>k!==id):[...ids,id];
      await c.savePref();c.pick(id);
    }else if(a==='copy'){
      const u=new URL(location.href);u.search='';u.hash='u='+id;
      try{await navigator.clipboard.writeText(u.href);c.notify('已复制链接，访问仍需登录并具有查看权限。');}
      catch{window.prompt('复制内部链接',u.href);}
    }else if(a==='screen'){
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(get('main').getRootNode().host.parentElement.requestFullscreen)await document.documentElement.requestFullscreen().catch(()=>c.notify('当前浏览器仅支持沉浸模式。'));
      else c.notify('可用观赏模式隐藏界面。');
    }else if(a==='minimal'){c.closePanel();el.classList.toggle('minimal');}
    else if(a==='skipBirth')sc?.skip();
    else return false;
    return true;
  }
  function receive(payload){
    peer=payload;c.scene?.helm?.peer(peer?.flight);c.panelUpdate?.();
  }
  function send(){
    if(!c.scene||c.scene.local||c.director||c.editor)return null;
    return {pose:c.scene.pose(),...c.scene.helm?.transmit()};
  }
  function bindKeys(e){
    if(c.simple)return;
    const k=e.code,btn=e.target;
    if(btn.matches('input,select,textarea,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey||e.repeat||c.editor)return;
    if(c.director){if(k==='Space'){e.preventDefault();c.director.pause();}return;}
    const key={KeyF:'launch',KeyV:'pilotView',KeyH:'homeward',KeyM:'minimal'}[k];
    if(key&&!c.timeline&&!c.switching)c.command(key);
  }
  el.addEventListener('keydown',bindKeys,{signal});
  Object.assign(c,{birth,afterSave});
  return {action,changes,send,receive,stop:releaseMode,sky,
    dateChanged:()=>skyDate!==day(c.now()),
    beforeClose(){clearInterval(seasonTimer);clearInterval(c.coordinateTimer);},
    destroy(){
      alive=false;serial++;clearInterval(seasonTimer);clearInterval(c.coordinateTimer);clearInterval(pointTimer);
      clearTimeout(bornTimer);clearInterval(shipTimer);c.director?.stop(false);
    }
  };
}
