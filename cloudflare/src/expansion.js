import {canonical,presets,hulls,surfaces,props,directors,charted} from '../../universe/coordinates.js';
export function extraStyle(a,kind,n){
  const {fail,pick,num,text,idOK,color}=n;
  const numbers=(v,len,limit)=>Array.isArray(v)&&v.length===len&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=limit);
  const s={};
  if(a.serial)s.serial=text(a.serial,16);
  if(a.xyz!=null){if(!numbers(a.xyz,3,70))fail('坐标超出范围。');s.xyz=a.xyz;}
  for(const [name,lo,hi] of [['roughness',.15,1],['metalness',0,.82],['emissive',0,1],['lux',0,3],
    ['inclination',-90,90],['period',12,86400],['dayLength',5,86400],['atmosphere',.1,2.5],
    ['seed',0,65535],['count',12,400],['rotationX',-180,180],['rotationY',-180,180]]){
    if(name in a)s[name]=num(a[name],lo,hi,lo);
  }
  if(a.lamp)s.lamp=color(a.lamp,'#ffefd9');
  for(const name of ['model','texture'])if(a[name]!=null){
    if(!idOK(a[name]))fail('素材标识无效。');s[name]=a[name];
  }
  if(kind==='vessel'){
    s.insignia=text(a.insignia,12);s.finish=pick(a.finish,Object.keys(hulls),'porcelain');
    s.cabin=pick(a.cabin,['arch','bubble','twin'],'arch');s.trim=pick(a.trim,['none','fin','pods'],'fin');
    s.decor=pick(a.decor,['fern','gem','plain'],'fern');
  }
  if(kind==='landmark'){
    s.site=pick(a.site,Object.keys(surfaces),'home');s.prop=pick(a.prop,Object.keys(props),'plaque');
    if(!numbers(a.ground,2,42))fail('请在允许的地表范围放置。');
    s.ground=a.ground;
  }
  if(kind==='occasion')s.festival=pick(a.festival,['birthday','custom'],'custom');
  if(kind==='creature')s.pattern=pick(a.pattern,['lace','ray','moth'],'ray');
  if(directors.includes(kind)){
    if(!Array.isArray(a.frames)||!a.frames.length||a.frames.length>36)fail('请选择 1 至 36 个展品或镜头。');
    s.layout=pick(a.layout,['arc','hall'],'arc');
    s.opening=text(a.opening,100);s.ending=text(a.ending,100);
    s.frames=a.frames.map(f=>{
      if(!f||!idOK(f.ref)&&!canonical(f.ref))fail('镜头目标无效。');
      const out={ref:f.ref,shot:pick(f.shot,Object.keys(presets),'ease'),duration:num(f.duration,2,60,6),
        caption:text(f.caption,140),fov:num(f.fov,16,88,43),focus:num(f.focus,.15,180,12),
        aperture:num(f.aperture,0,1,0),exposure:num(f.exposure,.35,2,1),light:num(f.light,.2,3,1),
        speed:num(f.speed,0,3,1),auto:f.auto!==false};
      if(f.pose){
        if(!numbers(f.pose,6,500))fail('机位超出范围。');out.pose=f.pose;
      }
      return out;
    });
  }
  return s;
}
export function flightData(d){
  if(!d||!Array.isArray(d.ship)||d.ship.length!==6||!d.ship.every(v=>Number.isFinite(v)&&Math.abs(v)<=300))return null;
  return {ship:d.ship,seats:d.seats===true,photo:d.photo===true};
}
export const canFrame=kind=>charted.includes(kind)||kind==='constellation'||kind==='wish';
