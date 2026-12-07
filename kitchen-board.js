import clip from './vendor/polygon-clipping/index.mjs';
import {freshPieces,cutPieces,validStroke,polygonArea,MAX_CUTS,floorLanding} from './kitchen-physics.js';

const maxOps=180, cache=new WeakMap();
export const boardBounds=Object.freeze({left:-.415,right:.435,back:-.18,front:.32});
const prefix=kind=>kind==='tomato'?'piece-':'piece-'+kind+'-';
const first=kind=>freshPieces(kind).map((poly,i)=>({id:prefix(kind)+(kind==='tomato'?'origin':'origin-'+i),kind,poly,offset:[0,0],where:'board'}));
const piecePattern=/^piece-(?:(chili|mushroom|scallion|tofu|salmon)-)?(?:origin(?:-[0-9]+)?|[0-9]+-[0-9]+-[0-9]+)$/;
export const isPiece=id=>typeof id==='string'&&piecePattern.test(id);
export const pieceKind=id=>typeof id==='string'&&piecePattern.exec(id)?.[1]||'tomato';
const round=x=>Number(x.toFixed(5)) || 0;

export function polygonCentre(poly) {
  // Bounding centre is stable even for a ring whose centroid is its hole.
  const ring=poly[0], xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
  return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2];
}
const translate=(poly,dx,dz)=>poly.map(ring=>ring.map(([x,z])=>[x+dx,z+dz]));

function result(pieces,op,index) {
  if(op.t==='c'){
    let count=pieces.length, changed=false;
    const next=pieces.flatMap((piece,pos)=>{
      if(piece.where!=='board'||count>=32)return [piece];
      const divided=cutPieces([piece.poly],op.path);
      if(divided.length===1||count+divided.length-1>32)return [piece];
      count+=divided.length-1;changed=true;
      return divided.map((poly,i)=>({...piece,id:prefix(piece.kind)+index+'-'+pos+'-'+i,poly}));
    });
    return changed ? next : pieces;
  }
  const target=pieces.find(p=>p.id===op.id&&(p.where==='board'||p.where==='floor'));
  if(!target)return pieces;
  const {floor,...base}=target;
  if(op.t==='p'||op.t==='x')return pieces.map(p=>p===target ? {...base,where:op.t==='p'?'pot':'bin'} : p);
  if(op.t==='d'){
    const dest=floorLanding([op.x,op.z]);
    return dest ? pieces.map(p=>p===target?{...base,where:'floor',floor:dest}:p) : pieces;
  }
  if(op.t!=='m')return pieces;
  const [x,z]=polygonCentre(target.poly),dx=op.x-x,dz=op.z-z;
  if(target.where==='board'&&Math.hypot(dx,dz)<.002)return pieces;
  const poly=translate(target.poly,dx,dz);
  const b=boardBounds;
  if(poly[0].some(([u,v])=>u<b.left||u>b.right||v<b.back||v>b.front))return pieces;
  try {
    // Two edges may touch. Do not allow one slice to get buried inside another.
    if(pieces.some(p=>p!==target&&p.where==='board'&&clip.intersection(poly,p.poly).some(q=>polygonArea(q)>.000012))) return pieces;
  } catch (_) {return pieces;}
  return pieces.map(p=>p===target ? {...base,where:'board',poly,offset:[p.offset[0]+dx,p.offset[1]+dz]} : p);
}

function validOp(op) {
  if(!op||typeof op!=='object')return false;
  if(op.t==='c')return validStroke(op.path);
  if(!isPiece(op.id))return false;
  return op.t==='p'||op.t==='x'||op.t==='d'&&!!floorLanding([op.x,op.z])||op.t==='m'&&Number.isFinite(op.x)&&Number.isFinite(op.z)&&Math.abs(op.x)<.5&&Math.abs(op.z)<.5;
}
export function cleanBoardOps(value) {
  if(!Array.isArray(value))return [];
  let cuts=0;
  // Preserve indices of valid actions because later actions refer to the piece IDs.
  return value.slice(0,maxOps).map(op=>{
    if(!validOp(op)||op.t==='c'&&cuts++>=MAX_CUTS)return null;
    if(op.t==='c')return {t:'c',path:op.path.map(round)};
    return op.t==='p'||op.t==='x' ? {t:op.t,id:op.id} : {t:op.t,id:op.id,x:round(op.x),z:round(op.z)};
  });
}
export function replayBoard(ops,kind='tomato') {
  if(!Array.isArray(ops)||!ops.length)return first(kind);
  const existing=cache.get(ops);
  if(existing?.has(kind))return existing.get(kind);
  const output=ops.reduce((pieces,op,i)=>validOp(op)?result(pieces,op,i):pieces,first(kind));
  const entry=existing||new Map();entry.set(kind,output);cache.set(ops,entry);return output;
}
export function touchesOverlap(a,b){
  try{return clip.intersection(a,b).some(q=>polygonArea(q)>.000012);}
  catch(_){return true;}
}
export function boardEdit(ops,op,kind='tomato') {
  if(!validOp(op)||ops.length>=maxOps || op.t==='c'&&ops.filter(x=>x?.t==='c').length>=MAX_CUTS)return null;
  const next=op.t==='c' ? {t:'c',path:op.path.map(round)}
    : op.t==='p'||op.t==='x' ? {t:op.t,id:op.id} : {t:op.t,id:op.id,x:round(op.x),z:round(op.z)};
  const before=replayBoard(ops,kind),after=result(before,next,ops.length);
  if(after===before)return null;
  const edited=[...ops,next];cache.set(edited,new Map([[kind,after]]));return edited;
}
