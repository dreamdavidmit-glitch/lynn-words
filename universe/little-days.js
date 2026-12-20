import {day,stamp,freshStyle,hash,names,escape as E} from './world.js?v=sky5';
import {button as b,field,note} from './components.js?v=quiet1';
const step=86400000;
const shift=(d,n)=>day(Date.parse(d)+n*step);
export function left(ms){
 const m=Math.max(0,Math.ceil(ms/60000));
 return m?(Math.floor(m/1440)?Math.floor(m/1440)+' 天 ':'')+Math.floor(m%1440/60)+' 小时 '+m%60+' 分钟':'已到开启时间，刷新信箱';
}
export function dayShelf(c,selected){
 const yesterday=day(c.now()-step);
 const date=/^20\d\d-\d\d-\d\d$/.test(selected)&&selected<=yesterday?selected:yesterday;
 const root=c.show('每日星球','One day, one planet',`<div class="stack">
 <div style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:end;gap:6px">
 ${date>'2000-01-01'?b('days','前一天','',shift(date,-1)):'<span></span>'}
 ${field('北京日期','day',date,'date','min="2000-01-01" max="'+yesterday+'"')}
 ${date<yesterday?b('days','后一天','',shift(date,1)):'<span></span>'}</div>
 <div data-model hidden style="height:186px;position:relative"><canvas aria-label="当天的 3D 星球" style="width:100%;height:100%;touch-action:none"></canvas></div><div data-globe></div><div data-count style="display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:10px" role="status">正在找这一天的学习足迹…</div>
 <div data-links class="stack"></div>
 ${b('capsules','时间胶囊','time')}
 <div data-share></div>${note('每天北京零点后生成。只引用你现在能看的回忆，不另外复制正文或照片。')}</div>`,'library');
 root.querySelector('input').onchange=e=>{if(e.target.value&&e.target.validity.valid)c.command('days',e.target.value);};
 let scene,disposed=false;
 c.dayDispose=()=>{disposed=true;scene?.destroy();scene=null;};
 const model=root.querySelector('[data-model]');
 const update=()=>{
   const items=c.items().filter(x=>x.event===date&&x.kind==='star');
   const moods=items.filter(x=>x.style.tags?.includes('心情')).length;
   const hue=(Math.floor(Date.parse(date)/step)*137+items.length*9)%360;
   root.querySelector('[data-globe]').innerHTML=`<div style="padding:20px 0 8px;text-align:center">
    <div aria-hidden="true" style="width:124px;aspect-ratio:1;margin:10px auto 22px;position:relative;border-radius:50%;background:radial-gradient(circle at 27% 19%,#fff9ec 0%,transparent 25%),radial-gradient(circle at 26% 24%,transparent 32%,#130c4455 62%,#17103e 94%),repeating-linear-gradient(157deg,hsl(${hue} 72% 81%) 0%,#c4aeef 18%,hsl(${hue} 64% 55%) 31%,#fbcaae 38%);box-shadow:0 0 38px #b994fa61,inset 2px 2px 6px #fff8">
    <i style="position:absolute;inset:34% -26%;border-radius:50%;border:4px solid #f6ddaecc;border-top-color:transparent;transform:rotate(-21deg)"></i>
    ${items.slice(0,9).map((_,i)=>'<i style="position:absolute;left:50%;top:50%;width:6px;height:6px;border-radius:50%;background:#fff4c7;box-shadow:0 0 7px #ffd289;transform:rotate('+i*137+'deg) translateX(78px)"></i>').join('')}</div>
    <strong>${E(date)} · ${items.length?items.length+' 颗回忆星'+(moods?'，其中 '+moods+' 颗心情星':''):'安静的一天'}</strong></div>`;
   if(scene){
     const id='day-'+date,n=hash(id);
     const style={...freshStyle('planet',id),rings:true,moons:Math.min(items.length,3),
       color:['#b39be8','#e197ab','#98c6fa','#eac489','#87d9bb'][n%5],water:.2+(n%58)/100,cloud:.22+(n%30)/100,tilt:n%39};
     scene.set([{id,name:date,kind:'planet',event:date,author:c.me,style}]);
     root.querySelector('[data-globe] [aria-hidden]').hidden=true;
   }
   root.querySelector('[data-links]').innerHTML=items.map(x=>b('open',names[x.author]+' · '+x.name,'star',x.id)).join('');
 };
 c.panelUpdate=update;update();
 if(c.scene&&!c.settings.reduce)c.loadScene().then(({createScene})=>{
   if(disposed||!root.isConnected)return;
   model.hidden=false;
   scene=createScene(model.querySelector('canvas'),null,{...c.settings,quality:'low'},()=>{},true);
   update();
 }).catch(()=>{scene?.destroy();scene=null;model.hidden=true;if(!disposed)update();});
 const count=root.querySelector('[data-count]'),share=root.querySelector('[data-share]');
 async function load(){
  try{
   const data=await c.api.json('/days?date='+date);
   if(!root.isConnected)return;
   count.innerHTML=Object.entries(data.counts).map(([id,n])=>'<div style="border-radius:16px;border:1px solid #dbcfff40;background:#b490e10f;padding:12px"><small>'+E(names[id])+(id==='lynn'?' · 四级':' · 阅读')+'</small><br><strong style="font-size:24px">'+Number(n)+'</strong> 个新词</div>').join('');
   share.innerHTML=note(data.since?'从 '+data.since+' 起分享每日新词数。关闭后对方将看不到这些数字。':'新词数默认仅自己可见。开启后从今天起分享，不补发以前的数据。')+'<button type="button" data-opt></button>';
   const opt=share.querySelector('[data-opt]');
   opt.textContent=data.since?'停止分享新词数':'从今天起分享我的新词数';
   opt.onclick=async()=>{opt.disabled=true;try{await c.api.json('/days',{share:!data.since});await load();}catch(e){opt.disabled=false;c.error(e);}};
  }catch(e){if(root.isConnected)count.innerHTML=note('学习足迹暂时没取到。')+b('days','重新读取','',date);}
 }
 load();
 const tick=async()=>{
   if(disposed)return;
   if(selected===''&&day(c.now()-step)!==date){c.command('days');return;}
   if(!document.hidden)await load();
   if(!disposed)setTimeout(tick,60000);
 };
 setTimeout(tick,60000);
}
export function capsules(c){
 const root=c.show('时间胶囊','Letters to the future',`<div class="stack">
 ${note('给 '+names[c.other]+' 写封信，或者放一张照片。到约定的北京时间，对方才能打开。')}
 ${b('seal','写一封未来的信','edit','','primary')}
 <div data-arrival></div><div data-list class="stack"></div>${b('mail','前往信箱','mail')}</div>`,'library');
 if(window.Duo?.twins&&window.Duo.request){
   const open=document.createElement('button');open.type='button';open.textContent='双人时间胶囊 · 两封信一起打开';
   open.onclick=()=>window.Duo.twins();root.querySelector('[data-arrival]').before(open);
 }
 let times=[];
 function render(){
  const now=c.now();
  root.querySelector('[data-arrival]').innerHTML=times.filter(t=>t>now||!c.items().some(x=>x.kind==='comet'&&x.style.capsule&&x.author===c.other&&x.delivery===t)).map(t=>note('一颗胶囊正在路上 · '+stamp(t)+' · '+left(t-now))).join('');
  root.querySelector('[data-list]').innerHTML=c.items().filter(x=>x.kind==='comet'&&x.style.capsule).sort((a,b)=>b.delivery-a.delivery).map(x=>
   b('open',(x.author===c.me?'寄给对方':'收到')+' · '+x.name,'mail',x.id)+note(stamp(x.delivery)+' · '+(x.delivery>now?'还有 '+left(x.delivery-now):'已开启'))).join('');
 }
 c.panelUpdate=render;render();
 c.api.json('/days').then(d=>{times=d.pending;render();}).catch(()=>{root.querySelector('[data-arrival]').textContent='暂时读不到在途胶囊，请重新打开。';});
 const tick=()=>{if(root.isConnected&&c.panelUpdate===render){render();setTimeout(tick,30000);}};
 setTimeout(tick,30000);
}
