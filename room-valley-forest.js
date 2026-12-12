import * as T from './vendor/three/three.module.min.js';

// The two terraces share a single stand on the slope. Draw one branch at
// high resolution and fan it out around each trunk in staggered whorls.
function bough(snow,random) {
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=384;
  const c=canvas.getContext('2d');
  function shoot(x,y,length,angle,size) {
    c.save();c.translate(x,y);c.rotate(angle);
    c.strokeStyle=snow?'#213345':'#363b28';c.lineWidth=size*.3;
    c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.stroke();
    for(let i=0;i<46;i++){
      const u=i/46,h=size*(1-.64*u)*(.7+random()*.7);
      c.strokeStyle=snow ? ['#263849','#172939','#43596a'][i%3] : ['#384e37','#183028','#899157'][i%3];
      c.lineWidth=2+random()*3;
      c.beginPath();c.moveTo(length*u,0);
      c.lineTo(length*u+h*.85,(i%2?1:-1)*h);c.stroke();
    }
    if(snow && random()>.29) {
      const drifts=3+Math.floor(random()*5);
      for(let k=0;k<drifts;k++){
        const t=k/drifts,r=size*(1-.5*t)*(.38+random()*.67);
        c.fillStyle='#69819c';c.beginPath();c.ellipse(t*length,-r*.52,r*1.54,r*.88,0,0,Math.PI*2);c.fill();
        c.fillStyle=random()>.4?'#b1c6de':'#c3d6e9';
        c.beginPath();c.ellipse(t*length,-r*.93,r*1.46,r*.66,-.08,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  for(let i=0;i<61;i++){
    const u=i/61,x=30+635*u,y=128+113*Math.sin(u*2.17);
    const length=(1-u*.56)*(113+random()*86);
    shoot(x,y,length,i%3===0 ? -.52-random()*.6 : .2+random()*.63,16+random()*10);
  }
  shoot(642,225,94,-.43,18);
  // Solid swatch for the tapered trunks, packed into the same draw call.
  c.fillStyle='#685449';c.fillRect(0,0,32,32);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function frameValley(scene,{snow,night,mobile}) {
  let seed=19643;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const map=bough(snow,random);
  const forest=new T.Group();
  forest.name='Alpine terrace';
  scene.add(forest);
  const pos=[],uv=[],rgb=[],indices=[];
  // World positions in metres. Keep the chapel visible from both desks.
  const trees=[[-26,11,4.7],[-23,14,2.45],[-21,12,-.18],[-13,15,.82],
    [-11.3,11,3.8],[-8.7,14,5.8],[-7.15,10.85,3.45],[-4.45,13,.63],
    [-2.7,11,-.87],[4.8,14,.36],[6.9,12,3.35],[8.9,10,5.6],[12,15,4.3]];
  for(const [x,z,top] of trees) {
    const radius=1.47+random()*.58;
    const height=top+6.4;
    const trunk=pos.length/3;
    for(let i=0;i<=6;i++){
      const angle=i*Math.PI/3;
      for(const base of [0,1]){
        const r=base ? .081 : .006;
        pos.push(x+r*Math.cos(angle),top+.05-height*base,z+r*Math.sin(angle));
        rgb.push(.42,.45,.49);uv.push(.02,.96);
      }
      const k=trunk+2*i;
      if(i) indices.push(k-2,k-1,k,k,k-1,k+1);
    }
    const count=Math.ceil(height*(mobile?2.55:3.45)),n=mobile?6:8;
    for(let row=0;row<count;row++){
      const drop=row*height/count;
      const span=.09+radius*(1-Math.exp(-drop*.267));
      for(let j=0;j<n;j++){
        const a=(j+.21*random())*Math.PI*2/n+row*2.4;
        const dx=Math.cos(a),dz=Math.sin(a);
        const len=span*(.68+.53*random());
        const y=top-drop-random()*.24;
        const tilt=.30/(drop+.56)-.09-.31*random();
        const shade=(.51+.60*random())*(.85+.22*dx);
        // Roll sprays across the branch axis so end-on boughs still have width.
        const roll=(j%2 ? 1 : -1)*(.24+random()*.32);
        const start=pos.length/3;
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const d=len*(u-.035);
          const lateral=len*(v-.65)*roll;
          pos.push(x+d*dx-dz*lateral,y+len*(v-.65)*.56+d*tilt,z+d*dz+dx*lateral);
          const light=shade*(.26+.59*v+.52*u);
          const rim=snow ? 0 : Math.max(0,dx*.8+dz*.45)*u*v*shade*1.72;
          rgb.push(light+rim*1.8,light+rim,light+rim*.42);uv.push(.066+.934*u,v);
        }
        indices.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices);
  const needles=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaToCoverage:true,alphaTest:.23,toneMapped:false});
  const canopy=new T.Mesh(geo,needles);
  canopy.raycast=()=>{};
  forest.add(canopy);
  const day=new T.Color(0xffe1bd),blue=new T.Color(snow ? 0x93a6ce : 0x7084a9);
  const setPhase=t=>needles.color.copy(day).lerp(blue,t);
  setPhase(night?1:0);
  return setPhase;
}
