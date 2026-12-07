// Dimensionless cooking simulation for the shared kitchen; not food safety temperatures.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const foods=['tomato','egg','noodles','chili','mushroom','scallion','shrimp','tofu','corn','peas','salmon'];
const cutKinds=['tomato','chili','mushroom','scallion','tofu','salmon'];
const pieceKey=/^piece-(?:(chili|mushroom|scallion|tofu|salmon)-)?(?:origin(?:-[0-9]+)?|[0-9]+-[0-9]+-[0-9]+)$/;
export const glazeFoods=Object.freeze(['salmon','tofu','mushroom']);
const finite01=v=>Number.isFinite(v)&&v>=0&&v<=1;
export function cleanFishFlakes(v) {
  return Array.isArray(v)?[...new Set(v.filter(id=>typeof id==='string'&&id.length<50&&pieceKey.exec(id)?.[1]==='salmon'))].slice(0,32):[];
}
export function flakePressure(current,done,flow,distance,delta){
  if(done<.86||!flow.brush||distance>.052)return Math.max(0,current-delta*.26);
  const speed=Math.hypot(flow.dx,flow.dz);
  return Math.min(1,current+delta*Math.max(0,speed-.085)*(1-distance/.059)*5.1);
}
export function cleanGlaze(v){
  const out={};if(!v||typeof v!=='object')return out;
  for(const [id,a] of Object.entries(v).slice(0,72))
    if((glazeFoods.includes(id)||glazeFoods.includes(pieceKey.exec(id)?.[1]))&&Array.isArray(a)&&a.length===2&&a.every(finite01)&&a[0]>0)
      out[id]=a.map(x=>Math.round(x*1000)/1000);
  return out;
}
export function coatSurface(previous,contact,soyShare,dt,kind){
  const grip=1-Math.exp(-clamp(dt,0,.06)*(kind==='mushroom'?6.2:4.5)*clamp(contact,0,1));
  const old=previous?.[0]||0,stain=previous?.[1]||0;
  const next=old+(1-old)*grip;
  return [next,stain+(clamp(soyShare,0,1)-stain)*grip];
}
export function cleanCook(v){
  const out={};if(!v||typeof v!=='object')return out;
  for(const [id,a] of Object.entries(v).slice(0,148))
    if((foods.includes(id)||pieceKey.test(id))&&Array.isArray(a)&&a.length===2&&a.every(finite01))out[id]=[...a];
  return out;
}
export function cleanFoodVisual(v){
  if(!v||v.v!==1)return null;
  let budget=5800;
  const cuts=[],seen=new Set(),vec=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.1);
  for(const p of (Array.isArray(v.cuts)?v.cuts:[]).slice(0,128)){
    const kind=typeof p?.id==='string'&&pieceKey.exec(p.id);if(!kind||seen.has(p.id)||p.kind!==(kind[1]||'tomato')||!cutKinds.includes(p.kind)||!vec(p.offset))continue;
    if(!Array.isArray(p.poly)||!p.poly.length||p.poly.length>16)continue;
    let n=0;if(!p.poly.every(r=>Array.isArray(r)&&r.length>=3&&r.length<=512&&(n+=r.length)<=budget&&r.every(vec)))continue;
    budget-=n;seen.add(p.id);cuts.push({kind:p.kind,id:p.id,offset:p.offset,poly:p.poly});
  }
  const d=v.dressing;
  const dressing=d&&typeof d==='object'?Object.fromEntries(Object.entries({soy:36,vinegar:32,pepper:16,oil:45}).map(([k,max])=>[k,Number.isFinite(d[k])?clamp(d[k],0,max):0])):null;
  const fishFlakes=cleanFishFlakes(v.fishFlakes).filter(id=>cuts.some(p=>p.id===id));
  const glaze=cleanGlaze(v.glaze);
  for(const id of Object.keys(glaze))if(id.startsWith('piece-')&&!cuts.some(p=>p.id===id))delete glaze[id];
  return {v:1,broken:v.broken===true,cook:cleanCook(v.cook),cuts,...(dressing?{dressing}:{}),...(fishFlakes.length?{fishFlakes}:{}),
    ...(Object.keys(glaze).length?{glaze}:{})};
}
const seconds={salmon:8.9,shrimp:5.7,egg:4.4,tofu:10,mushroom:7.4,tomato:7,corn:6.2,peas:5.7,noodles:9,chili:4.8,scallion:3.8};
export function warmPortion(pair,kind,temp,wet,dt,thickness=1){
  const t=Math.min(.12,Math.max(0,dt)),flux=clamp((temp-43)/54,0,1.85);
  pair[0]=clamp(pair[0]+t*flux/(seconds[kind]||8)/clamp(thickness,.46,1.35));
  if(!wet&&pair[0]>.57&&temp>121)pair[1]=clamp(pair[1]+t*clamp((temp-121)/75,0,1.4)/13);
  return pair;
}
// Independent pan-plane bodies. Ladle impulses are local; viscous drag stops them and the rim contains them.
export function moveMorsel(b,flow,wet,dt){
  const t=clamp(dt,0,.08),d=Math.hypot(b.x-flow.x,b.z-flow.z);
  const k=flow.brush?Math.max(0,1-d/(wet?.14:.087)):0;
  const grain=b.kind==='peas'||b.kind==='corn',block=b.kind==='tofu';
  const size=clamp((b.radius||.02)/.023,.4,1.8);
  const mobility=(block?.63:grain?1.35:b.kind==='noodles'?.74:1)/Math.sqrt(size);
  const damping=(wet?3.6:grain?5:8)/mobility,drag=Math.exp(-t*damping);
  // Integrate drag analytically: at 30 and 120 fps an identical stroke travels the same distance.
  const impulse=(1-drag)/damping,dx=((flow.dx||0)*k*2.6-(wet?flow.speed*b.z*.9:0))*mobility,
    dz=((flow.dz||0)*k*2.6+(wet?flow.speed*b.x*.9:0))*mobility;
  b.x+=b.vx*impulse+dx*(t-impulse)/damping;b.z+=b.vz*impulse+dz*(t-impulse)/damping;
  b.vx=b.vx*drag+dx*impulse;b.vz=b.vz*drag+dz*impulse;
  b.turn+=t*(b.vx*3-b.vz*2);
  if(grain){b.rollX=(b.rollX||0)+b.vz*t/b.radius*(wet?.3:.86);b.rollZ=(b.rollZ||0)-b.vx*t/b.radius*(wet?.3:.86);}
  const r=Math.hypot(b.x,b.z),edge=.159-b.radius;
  if(r>edge){const nx=b.x/r,nz=b.z/r,s=Math.max(0,nx*b.vx+nz*b.vz);
    b.x=nx*edge;b.z=nz*edge;b.vx-=1.24*s*nx;b.vz-=1.24*s*nz;}
}
export function separateMorsels(iter){
  // Nearby cells only. Keep the contact approximation bounded in a very crowded pan.
  const grid=new Map(),cell=.08;
  for(const a of iter){
    const ix=Math.floor(a.x/cell),iz=Math.floor(a.z/cell);
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const neighbors=grid.get((ix+dx+8)*32+iz+dz+8);if(!neighbors)continue;
      for(const b of neighbors){
        let x=a.x-b.x,z=a.z-b.z,d=Math.hypot(x,z),overlap=a.radius+b.radius-d;
        if(overlap<=0)continue;
        if(d<.00001){x=1;z=0;}else{x/=d;z/=d;}
        const ma=a.radius*a.radius*(a.kind==='tofu'?1.25:1),mb=b.radius*b.radius*(b.kind==='tofu'?1.25:1);
        const wa=mb/(ma+mb),wb=1-wa,push=Math.min(.016,overlap*.80);
        a.x+=x*push*wa;b.x-=x*push*wb;a.z+=z*push*wa;b.z-=z*push*wb;
        const impulse=Math.min(0,(a.vx-b.vx)*x+(a.vz-b.vz)*z)*1.06;
        a.vx-=impulse*x*wa;a.vz-=impulse*z*wa;b.vx+=impulse*x*wb;b.vz+=impulse*z*wb;
      }
    }
    const key=(ix+8)*32+iz+8;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(a);
  }
  for(const bucket of grid.values())for(const b of bucket){const edge=.159-b.radius,d=Math.hypot(b.x,b.z);if(d>edge){b.x*=edge/d;b.z*=edge/d;}}
}
export const phaseName=([done,brown]=[0,0])=>brown>.68?'焦香':brown>.16?'煎黄':done>.86?'熟了':done>.24?'正在变熟':'刚下锅';
