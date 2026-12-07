import clip from './vendor/polygon-clipping/index.mjs';

export const cutBoard=Object.freeze({x:-1.16,z:-2.29,y:1.043,r:.098});
export const stoveDrop=.126;
const panBase=1.009-stoveDrop,panWater=.076;
export const simmer=Object.freeze({
  x:.58,z:-2.42,base:panBase,bottom:.017,rim:.123,water:panWater,oil:.037,
  y:panBase+panWater+.011,r:.18
});
export const MAX_CUTS=14,MAX_POINTS=65;
const minArea=.00013,kerf=.00085;
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const dist=(a,b)=>Math.hypot(...diff(a,b));
const ringArea=ring=>Math.abs(ring.reduce((a,p,i)=>a+cross(p,ring[(i+1)%ring.length]),0))*.5;
export function polygonArea(poly) {
  const [outer,...holes]=poly;
  return ringArea(outer)-holes.reduce((sum,r)=>sum+ringArea(r),0);
}
export const boardOrigins=Object.freeze({
  tofu:Object.freeze([-.185,-.084]),tomato:Object.freeze([0,0]),chili:Object.freeze([-.222,.115]),
  mushroom:Object.freeze([.223,-.063]),scallion:Object.freeze([.248,.192]),salmon:Object.freeze([.018,.215])
});
export function freshPieces(kind='tomato') {
  const [cx,cz]=boardOrigins[kind]||boardOrigins.tomato;
  const translate=ring=>[[...ring.map(([x,z])=>[x+cx,z+cz])]];
  const oval=(x,z,rx,rz,phase=0)=>Array.from({length:32},(_,i)=>{
    const a=i/32*Math.PI*2,f=1+.018*Math.cos(a*5+phase);
    return [x+rx*f*Math.cos(a),z+rz*f*Math.sin(a)];
  });
  if(kind==='salmon'){
    const corners=[[-.077,-.033],[-.051,-.044],[.009,-.041],[.062,-.029],[.080,-.010],[.070,.022],[.033,.038],[-.027,.043],[-.067,.036],[-.081,.013]];
    return [translate(corners.flatMap((p,i)=>{
      const q=corners[(i+1)%corners.length];return [p,[(p[0]+q[0])/2,(p[1]+q[1])/2]];
    }))];
  }
  if(kind==='tofu'){
    const ring=[];
    for(let k=0;k<4;k++)for(let j=0;j<=4;j++){
      const a=(k+j/4)*Math.PI/2;
      ring.push([(k===0||k===3?.057:-.057)+.006*Math.cos(a),(k<2?.038:-.038)+.006*Math.sin(a)]);
    }return [translate(ring)];
  }
  if(kind==='chili'){
    const side=sign=>Array.from({length:20},(_,i)=>{
      const u=i/19,r=(.016*(1-u)**.72+.0013)*Math.min(1,.63+u*5);
      return [-.070+u*.147,.038*u*u+sign*r];
    });
    return [translate([...side(-1),...side(1).reverse()])];
  }
  if(kind==='mushroom')return [translate(oval(-.034,-.009,.041,.041,.8)),translate(oval(.035,.035,.031,.031,1.4))];
  if(kind==='scallion')return [0,1,2].map(i=>translate(oval((i-1)*.021,.003+i*.003,.0055,.102-i*.005,i)));
  return [translate(Array.from({length:32},(_,i)=>{
    const a=i/32*Math.PI*2,r=cutBoard.r*(.965+.04*Math.cos(a*5));
    return [r*Math.cos(a),r*Math.sin(a)];
  }))];
}
export function validStroke(s) {
  return Array.isArray(s)&&s.length>=4&&s.length<=MAX_POINTS*2&&s.length%2===0
    &&s.every(n=>Number.isFinite(n)&&Math.abs(n)<=.47)
    &&s.some((_,i)=>i%2===0&&Math.hypot(s[i]-s[0],s[i+1]-s[1])>=.014);
}
export function strokePath(flat){
  if(!validStroke(flat))return [];
  const p=[];
  for(let i=0;i<flat.length;i+=2){
    const q=[flat[i],flat[i+1]];
    if(!p.length||dist(q,p.at(-1))>.0014)p.push(q);
  }
  if(p.length>=4&&dist(p[0],p.at(-1))<.014)p[p.length-1]=p[0];
  return p;
}
function strokeMask(path){
  const masks=[];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],len=dist(a,b);
    if(len<.00015)continue;
    const d=[(b[0]-a[0])/len,(b[1]-a[1])/len],n=[-d[1]*kerf,d[0]*kerf];
    // Caps overlap adjacent quads so a curved blade trace has no seams.
    const start=[a[0]-d[0]*kerf,a[1]-d[1]*kerf],end=[b[0]+d[0]*kerf,b[1]+d[1]*kerf];
    masks.push([[
      [start[0]+n[0],start[1]+n[1]],[end[0]+n[0],end[1]+n[1]],
      [end[0]-n[0],end[1]-n[1]],[start[0]-n[0],start[1]-n[1]]
    ]]);
  }
  return masks;
}
const near=(a,b)=>dist(a,b)<.0000001;
export function openRing(ring){
  return ring.length>2&&near(ring[0],ring.at(-1)) ? ring.slice(0,-1) : ring;
}
export function cutPieces(pieces,stroke) {
  if(pieces.length>=32)return pieces;
  const masks=strokeMask(strokePath(stroke));
  if(!masks.length)return pieces;
  let changes=0;
  const next=pieces.flatMap(p=>{
    let divided;
    try{divided=clip.difference(p,...masks).filter(q=>polygonArea(q)>=minArea);}
    catch(_){return [p];}
    if(divided.length<2||pieces.length+changes+divided.length-1>32)return [p];
    changes+=divided.length-1;
    return divided.map(poly=>poly.map(openRing));
  });
  return changes ? next : pieces;
}
export function fishFlakeParts(entry){
  const [xr,zr]=[0,1].map(i=>entry.poly[0].map(p=>p[i]));
  const x=(Math.min(...xr)+Math.max(...xr))*.5,z=(Math.min(...zr)+Math.max(...zr))*.5;
  const a=.61,xx=.23*Math.cos(a),zz=.23*Math.sin(a),bound=n=>clamp(n,-.47,.47);
  const split=cutPieces([entry.poly],[bound(x-xx),bound(z-zz),x,z,bound(x+xx),bound(z+zz)]);
  if(split.length!==2||split.some(p=>polygonArea(p)<.00036))return [entry];
  return split.map((poly,i)=>({...entry,poly,id:entry.id+'~'+i,cookFrom:entry.id}));
}
export function replayCuts(strokes) {
  return (Array.isArray(strokes) ? strokes : []).slice(0,MAX_CUTS).reduce(cutPieces,freshPieces());
}
export function fillState() {
  return {speed:0,angle:0,x:0,z:0,ripple:0,rippleAge:3,brush:null,dx:0,dz:0,strength:0};
}
export function moveSpoon(flow,point) {
  if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||Math.hypot(...point)>simmer.r)return 0;
  const prev=flow.brush;
  flow.brush=point.slice();flow.x=point[0];flow.z=point[1];
  if(!prev)return 0;
  const d=diff(point,prev),dist=Math.hypot(...d);
  if(dist<.0015||dist>.15)return 0;
  const signed=cross(prev,point)/(simmer.r*simmer.r);
  flow.speed=clamp(flow.speed*.92+signed*6.4,-9,9);
  flow.dx=clamp(flow.dx*.72+d[0]*13,-1,1);
  flow.dz=clamp(flow.dz*.72+d[1]*13,-1,1);
  flow.ripple=clamp(flow.ripple*.80+dist*5.6,0,1);
  flow.rippleAge=0;
  flow.strength=clamp(flow.strength+dist,0,100);
  return dist;
}
export function releaseSpoon(flow){flow.brush=null;}
export function stepWater(flow,dt) {
  dt=clamp(dt,0,.06);
  flow.angle+=flow.speed*dt;
  flow.speed*=Math.exp(-1.72*dt);
  flow.dx*=Math.exp(-4.3*dt);
  flow.dz*=Math.exp(-4.3*dt);
  flow.ripple*=Math.exp(-2.6*dt);
  flow.rippleAge+=dt;
}
export function waterHeight(flow,x,z) {
  const r=Math.min(1,Math.hypot(x,z)/simmer.r), edge=1-r**5;
  const swirl=Math.abs(flow.speed)/9;
  const d=Math.hypot(x-flow.x,z-flow.z);
  return edge * (-.025*swirl*(1-r)**1.4
    +.009*flow.ripple*Math.sin(d*54-flow.rippleAge*19)
    +.017*(flow.dx*x+flow.dz*z)/simmer.r);
}

// Keep waves inside the working surface, especially the thin oil film.
export function panWave(flow,x,z,level=simmer.water){
  const amplitude=level<simmer.water?.54:.87;
  return clamp(waterHeight(flow,x,z)*amplitude,
    simmer.bottom+.003-level,simmer.rim-.012-level);
}

// The same clearance as the walkable aisle, with extra space for the food mesh.
export function floorLanding(point){
  if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return null;
  let [x,z]=point;
  x=clamp(x,-2.73,2.73);z=clamp(z,-1.49,2.98);
  if(x>-.15&&x<2.15&&z>-.39&&z<1.16){
    const exits=[[-.16,z],[2.16,z],[x,-.40],[x,1.17]];
    [x,z]=exits.reduce((a,b)=>dist([x,z],a)<=dist([x,z],b) ? a : b);
  }
  return [x,z].map(n=>Number(n.toFixed(3))||0);
}

// Analytic gravity and damped contact: frame rate does not change the landing.
export function makeDrop(height,restitution){
  const gravity=9.81, bounce=clamp(restitution,0,.45);
  const impact=Math.sqrt(2*Math.max(0,height)/gravity);
  let launch=gravity*impact*bounce;
  const rebounds=[];
  let end=impact;
  for(let i=0;i<2&&launch>.19;i++,launch*=bounce){
    const duration=2*launch/gravity;
    rebounds.push({from:end,to:end+duration,speed:launch});end+=duration;
  }
  return {impact,end,sample(seconds){
    const t=Math.max(0,seconds);
    if(t<impact) return Math.max(0,height-.5*gravity*t*t);
    for(const r of rebounds){
      if(t>=r.from&&t<r.to){
        const offset=t-r.from;
        return Math.max(0,r.speed*offset-.5*gravity*offset*offset);
      }
    }
    return 0;
  }};
}

export function freshThermal(){
  return {temperature:22,steam:0,boil:0,wasWet:false};
}
// Small heat model: one thermal mass, separate wet/dry curves and cold-water load.
export function stepThermal(sim,{heat=0,water=false,oil=false,food=false},delta){
  const dt=clamp(delta,0,.08),level=clamp(Math.round(heat)||0,0,3);
  if(water&&!sim.wasWet)sim.temperature=22+Math.max(0,sim.temperature-22)*.22;
  sim.wasWet=water;
  const target=water?[22,92,100,102][level]:[22,103,168,215][level];
  const rate=level===0?(water?.12:.18):water?.128+level*.067:.19+level*.055;
  sim.temperature+=(target-sim.temperature)*(1-Math.exp(-rate*dt));
  sim.boil=water?clamp((sim.temperature-84)/16,0,1):0;
  const mist=water?clamp((sim.temperature-65)/34,0,.95):oil&&food?clamp((sim.temperature-92)/120,0,.63):0;
  sim.steam+=(mist-sim.steam)*(1-Math.exp(-2.7*dt));
  return sim;
}
