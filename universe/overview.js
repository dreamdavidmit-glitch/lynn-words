import {hash,clamp} from './world.js?v=sky5';

// x, y, apparent radius and depth, relative to the unobscured part of the canvas.
// These are presentation slots only. Flight and the coordinate editor use world positions.
const wide={
  home:[.50,.46,.176,2],mood:[.275,.405,.069,-2],dawn:[.118,.194,.043,-4],
  lynn:[.438,.095,.056,-1],knowledge:[.762,.208,.097,-2.8],
  david:[.179,.735,.088,1],memory:[.846,.666,.093,0],haven:[.638,.846,.065,-3]
};
const tall={
  home:[.49,.47,.147,2],mood:[.144,.348,.061,-2],dawn:[.163,.102,.034,-4],
  lynn:[.514,.088,.062,-1],knowledge:[.836,.222,.068,-2.8],
  david:[.179,.741,.077,1],memory:[.835,.66,.073,0],haven:[.562,.847,.055,-3]
};
export const mapDistance=26;
export function arrange(canvas,catalog){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const parent=canvas.parentElement,head=parent.querySelector('.quiet-top'),bottom=parent.querySelector('#welcome');
  const phone=w<=700&&h>w,short=h<510;
  const top=(head.offsetHeight?head.offsetTop+head.offsetHeight:60)+(short?1:10);
  const space=Math.max(110,(bottom.offsetHeight?bottom.offsetTop:h-(phone?150:80))-top-(short?8:20));
  const vertical=space>w*.92;
  const width=Math.min(w,space*2.25),unit=Math.min(space,width);
  const left=(w-width)/2,slots=vertical?tall:wide;
  const blocked=[],extra=[];
  function place(o,x,y,r,z){
    const px=(mapDistance-z)*2*Math.tan(43*Math.PI/360)/h;
    o.mapPosition=o.group.position.clone().set((x-w/2)*px,(h/2-y)*px,z);
    o.group.scale.setScalar(r*px/o.r);
    o.group.position.copy(o.mapPosition);
  }
  for(const o of catalog.values()){
    const slot=o.data.twin&&!short?(vertical?[.496,.682,.098,1]:[.358,.813,.083,1]):o.data.base&&slots[o.id];
    if(!slot){extra.push(o);continue;}
    const [u,v,size,z]=slot,x=left+u*width,y=top+v*space;
    const r=unit*size*(o.data.kind==='personal'?clamp(o.data.style.size,.75,1.23):1);
    place(o,x,y,r,z);
    blocked.push([x,y,r*(o.data.style.rings?1.48:1.12)+8],[x,y+r+14,vertical?38:46]);
  }
  if(!extra.length)return;
  // Scatter reproducibly in the gaps, with a minimum separation at each density.
  let seed=47183;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let step=Math.min(72,Math.sqrt(width*space/(extra.length+8))*.88);
  const points=[],budget=220+extra.length*9;
  while(points.length<extra.length&&step>=1){
    const cells=new Map();
    const cell=(x,y)=>Math.floor(x/step)+65536*Math.floor(y/step);
    for(const p of points)cells.set(cell(p.x,p.y),p);
    for(let n=0;n<budget&&points.length<Math.max(16,extra.length);n++){
      const x=left+12+random()*(width-24),y=top+9+random()*(space-21);
      if(blocked.some(([a,b,r])=>(x-a)**2+(y-b)**2<(r+step*.19)**2))continue;
      const id=cell(x,y);
      if(cells.has(id))continue;
      // Keep neighbours out of the same screen-space tap target.
      let crowded=false;
      for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
        const p=cells.get(id+row*65536+col);
        if(p&&(p.x-x)**2+(p.y-y)**2<step*step*.76)crowded=true;
      }
      if(crowded)continue;
      cells.set(id,{x,y});
      const rank=random()+(blocked.some(([a,b])=>Math.abs(a-x)<104&&Math.abs(b-y)<54)?2:0)+
        (x<50||x>w-50||y>top+space-31?1:0);
      points.push({x,y,rank});
    }
    if(points.length<extra.length)step*=.8;
  }
  points.sort((a,b)=>a.rank-b.rank);
  extra.sort((a,b)=>a.id.localeCompare(b.id)).forEach((o,i)=>{
    const {x,y}=points[i]||{x:left+width*.3,y:top+space*(.06+.86*(i*.618%1))};
    const star=['star','signal','wish','comet'].includes(o.data.kind);
    const size=clamp(Math.sqrt(o.data.style.size||1),.67,1.5);
    const depth=hash(o.id)%900/100-6;
    const radius=Math.min(step*(star?.16:.29),unit*(star?.017:.047)*size)*(o.batched?.86+.06*depth:1);
    place(o,x,y,Math.max(1,radius),depth);
  });
}

// Distant memory stars share one draw call. Their individual 3D positions remain
// available for ray picking, and selecting one restores its full surface and halo.
export function starField(T,bodies,height){
  const positions=[],colors=[],radii=[];
  for(const body of bodies){
    positions.push(...body.group.position.toArray());
    colors.push(...new T.Color(body.data.style.color).multiplyScalar(body.data.style.power??1).toArray());
    radii.push(body.r*body.group.scale.x);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('radius',new T.Float32BufferAttribute(radii,1));
  return new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{height:{value:height}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 tint;attribute float radius;uniform float height;varying vec3 color;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        color=tint;gl_Position=projectionMatrix*q;
        gl_PointSize=clamp(3.0*height*radius*projectionMatrix[1][1]/(-q.z),5.,100.);
      }`,
    fragmentShader:`varying vec3 color;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float core=1.-smoothstep(.20,.34,r);
        gl_FragColor=vec4(color+core*.72,core+(.44*exp(-4.*r))*(1.-smoothstep(.65,1.,r)));
      }`
  }));
}
