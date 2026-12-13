// Shared vocabulary for the WebGL scene and its keyboard / text counterpart.
import {extended,anchors,defaultsShip,catalogNo,coords,titles,legacy,surfaces} from './coordinates.js?v=sky5';
export const kinds={...extended,star:'恒星',planet:'行星',moon:'卫星',ring:'行星环',belt:'小行星带',station:'空间站',
  satellite:'人造卫星',ship:'飞船',nebula:'星云',building:'地表建筑',constellation:'星座',wish:'许愿流星',
  signal:'星光',comet:'彗星信件',entry:'个人视角',personal:'个人星球',settings:'偏好'};
export const structures=['planet','moon','ring','belt','station','satellite','ship','nebula','building'];
export const regions={home:titles.home,mood:titles.mood,knowledge:titles.knowledge,memory:titles.memory,david:titles.david,lynn:titles.lynn,rim:'外围星域'};
export const names={lynn:'Lynn',david:'David'};
export const categories=['日常','学习','运动','旅行','节日','成长','共同经历','其他'];
export const defaults={journeys:true,bookmarks:[],quality:'auto',lines:true,reduce:false,quiet:false,sound:false,volume:.45,music:.4,air:.32,fx:.5,density:.75,bloom:.36,exposure:1};
export const day=ms=>new Date(ms+28800000).toISOString().slice(0,10);
export const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
export const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const uid=()=>crypto.randomUUID();
export const hash=s=>Array.from(s).reduce((v,c)=>Math.imul(v^c.charCodeAt(0),16777619)>>>0,2166136261);
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const position=anchors;
const base=[
  ['home','#938aca','#8cbfff','#12396d','garden',{water:.53,buildings:true,forest:true,polar:true,cloud:.64,spin:.07}],
  ['mood','#dfbad8','#f6b7ff','#61488e','ice',{cloud:.05}],
  ['knowledge','#e3ac6a','#ffe5b6','#465075','desert',{rings:true,moons:1,tilt:-23,cloud:.21}],
  ['memory','#82bccb','#b0e4ff','#172c5e','gas',{rings:true,tilt:26,moons:1}],
  ['david','#5267c8','#b7a2ff','#0b234e','garden',{polar:true,moons:1}],
  ['lynn','#ce93c8','#ffc6dd','#423773','garden',{rings:true,tilt:-17,cloud:.5}],
  ['haven','#c3b7ca','#ffe6a8','#51387d','brushed',{tilt:-12,spin:.06}],
  ['dawn','#ffdb9e','#ffac76','#ffcc80','plasma',{}]
];
export const initial=base.map(([id,color,air,sea,material,options])=>({
  id,name:titles[id],kind:id==='haven'?'station':id==='dawn'?'star':names[id]?'personal':'planet',author:names[id]?id:null,base:true,
  style:{color,air,sea,material,spin:.24,water:.47,cloud:.35,tilt:8,size:1,power:1,angle:0,height:0,
    orbit:0,speed:0,moons:0,region:'home',...options}
}));
export function sceneData(records){
  const built=initial.map(b=>{
    const personal=b.kind==='personal'&&records.find(i=>i.kind==='personal'&&i.author===b.id);
    return personal?{...personal,id:b.id,key:personal.id,base:true}:b;
  });
  return built.concat(records.filter(i=>['star','wish','comet','signal','occasion',...structures].includes(i.kind)));
}
export function freshStyle(kind,id){
  return {color:kind==='star'?'#ffc58e':'#af97f5',air:'#97caff',sea:'#194373',power:1,
    material:kind==='star'?'plasma':'garden',category:'日常',region:kind==='wish'?'rim':'memory',
    orbit:3.6+hash(id)%41*.11,angle:hash(id+'a')%360,height:(hash(id+'b')%30-15)/9,
    size:1,spin:.28,speed:kind==='moon'?.24:kind==='planet'?.11:0,tilt:16,moons:0,cloud:.43,water:.52,
    ...(kind==='vessel'?defaultsShip:{}),
    tags:[],alpha:.66,motion:'arc',join:false,rings:false,polar:false,buildings:false,forest:false,gift:''};
}
export function historical(item,axis,end,scope){
  if(!end)return true;
  const date=axis==='event'?item.event:day(item.created);
  return date<=end && (scope==='all'||date.startsWith(end.slice(0,scope==='month'?7:4)));
}
export function matches(item,q) {
  const s=item.style;
  const name=[item.name,legacy[item.id],surfaces[item.id],catalogNo(item),coords(item).map(n=>n.toFixed(2)).join(' '),...(s.tags||[])].join(' ').toLowerCase();
  return (!q.word||name.includes(q.word.toLowerCase()))&&(!q.date||item.event===q.date)&&
    (!q.author||q.author===item.author)&&(!q.kind||q.kind===item.kind)&&
    (!q.category||q.category===s.category)&&(!q.favorite||item.pinned);
}
