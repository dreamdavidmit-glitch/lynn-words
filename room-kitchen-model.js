import {warmPortion,moveMorsel,separateMorsels,flakePressure,coatSurface,glazeFoods} from './kitchen-food.js';
import * as T from './vendor/three/three.module.min.js';
import {meadowPlateGeometry} from './kitchen-ceramics.js';
import {buildWaterJet} from './room-kitchen-water.js';
import {buildOilSizzle} from './room-kitchen-sizzle.js';
import {buildSeasoningBloom} from './room-kitchen-sauce.js';
import {MAX_POINTS,panWave,makeDrop,cutBoard,boardOrigins,simmer,stoveDrop,freshThermal,stepThermal,fishFlakeParts} from './kitchen-physics.js';
import {boardParts,potParts,floorParts,vesselContents,panAddIns,cuttable,cutsFor,heatLevels,tools,dishType,mealVisual,mealFoodIds} from './kitchen-core.js';
import {isPiece} from './kitchen-board.js';
import {buildCutSurfaces,buildSoupSurface,buildSeasoningFlow,tomatoBody,foodLook,eggLook,buildChefKnife,buildProduce,buildEggContents,buildEggShells,buildVegetable} from './room-kitchen-hands.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const color=(c,extra={})=>new T.MeshStandardMaterial({color:c,roughness:.64,...extra});
const basic=(c,extra={})=>new T.MeshBasicMaterial({color:c,...extra});
function mesh(g,geometry,material,x,y,z,shadow=true){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;g.add(m);return m;
}
const box=(g,w,h,d,m,x,y,z,shadow=true)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z,shadow);
const cyl=(g,rt,rb,h,m,x,y,z,n=30)=>mesh(g,new T.CylinderGeometry(rt,rb,h,n),m,x,y,z);
const round=(g,r,m,x,y,z)=>mesh(g,new T.SphereGeometry(r,22,14),m,x,y,z);
const group=(g,x,y,z)=>{const base=new T.Group();base.position.set(x,y,z);g.add(base);return base;};
function ring(g,r,t,m,x,y,z){
  const o=mesh(g,new T.TorusGeometry(r,t,10,40),m,x,y,z);o.rotation.x=-Math.PI/2;return o;
}
function paint(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

// Shared, static reflection source: plaster above, wood below, and the two pendant shades.
function kitchenReflections(){
  const t=paint(256,128,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    for(const [a,tint] of [[0,'#b8a999'],[.32,'#dbd3cc'],[.50,'#937d75'],[.61,'#61564e'],[1,'#483934']])sky.addColorStop(a,tint);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    for(const x of [63,153]){
      const g=c.createRadialGradient(x,34,1,x,34,21);
      g.addColorStop(0,'#fff2d9');g.addColorStop(.36,'#ffdeb69c');g.addColorStop(1,'#ffdeb600');
      c.fillStyle=g;c.fillRect(x-22,12,44,44);
    }
    c.fillStyle='#f4dfbe';c.fillRect(172,56,37,2);
  });t.mapping=T.EquirectangularReflectionMapping;return t;
}
function oak(){
  return paint(768,768,(ctx,w,h)=>{
    const tones=['#8b6958','#977665','#886957','#a1816d','#94725e','#775849'];
    for(let row=0;row<16;row++){
      const y=row*h/16,height=h/16,cuts=[0,120+(row*193)%320,505+(row*89)%157,w];
      for(let j=0;j<cuts.length-1;j++){
        const x=cuts[j],length=cuts[j+1]-x,t=tones[(row*5+j*3)%tones.length];
        ctx.fillStyle=t;ctx.fillRect(x,y,length,height);
        const grad=ctx.createLinearGradient(x,y,x+length,y+height);
        grad.addColorStop(0,'#35271b1e');grad.addColorStop(.55,'#f9cd8d19');grad.addColorStop(1,'#2e20192c');
        ctx.fillStyle=grad;ctx.fillRect(x,y,length,height);
        ctx.save();ctx.beginPath();ctx.rect(x,y,length,height);ctx.clip();
        const node=x+length*(.24+.42*Math.abs(Math.sin(row*2.01+j))),grainY=y+height*.52;
        for(let i=0;i<33;i++){
          ctx.strokeStyle=i%5===0?'#43271958':i%3===0?'#e5c3a040':'#65453329';
          ctx.lineWidth=.58+(i%4)*.17;ctx.beginPath();
          for(let k=0;k<=40;k++){
            const px=x+length*k/40,base=y+2+i*1.39;
            const warp=Math.exp(-Math.pow((px-node)/(length*.21),2))*Math.sin((base-grainY)*.18)*4.4;
            const py=base+warp+1.8*Math.sin(k*.18+row*.7+i*.21)+.64*Math.sin(k*.53+row+i*.29);
            ctx[k?'lineTo':'moveTo'](px,py);
          }
          ctx.stroke();
        }
        if((row+j)%4===0)for(let k=0;k<4;k++){
          ctx.beginPath();ctx.strokeStyle='#50312052';
          ctx.ellipse(node,grainY,3+k*4.6,.7+k*1.12,-.05,0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle='#36291e6d';ctx.fillRect(x,y,1.5,height);ctx.fillRect(x,y,length,1.35);
        ctx.fillStyle='#e2c0a12d';ctx.fillRect(x+2,y+1.3,length-2,.75);
      }
    }
  });
}
function choppingGrain(){
  return paint(640,384,(ctx,w,h)=>{
    for(let band=0;band<8;band++){
      const y=band*h/8;
      const grad=ctx.createLinearGradient(0,y,w,y+h/8);
      grad.addColorStop(0,band%3===0?'#a97753':'#b68965');
      grad.addColorStop(.65,band%2?'#c79a71':'#bb8a60');
      grad.addColorStop(1,'#b3815b');
      ctx.fillStyle=grad;ctx.fillRect(0,y,w,h/8);
      ctx.fillStyle='#73432644';ctx.fillRect(0,y,w,1.7);
      for(let i=0;i<13;i++){
        const y0=y+3+i*3.4;
        ctx.strokeStyle=i%4===0?'#83502b34':'#f5c39739';
        ctx.lineWidth=i%6===0?1.2:.6;ctx.beginPath();ctx.moveTo(0,y0);
        ctx.bezierCurveTo(w*.28,y0+Math.cos(i+band)*3,w*.71,y0-3,w,y0);ctx.stroke();
      }
    }
    for(let i=0;i<65;i++){
      const x=w*(.22+(i*17%59)/105),y=h*(.29+(i*23%47)/104),d=2+i%13;
      ctx.strokeStyle=i%3===0?'#784c3522':'#ffe2be37';ctx.lineWidth=.62;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d,y+Math.sin(i*.67)*d);ctx.stroke();
    }
  });
}
function roundedBoard(w,d,r){
  const a=w*.5,b=d*.5,o=new T.Shape();
  o.moveTo(-a+r,-b);o.lineTo(a-r,-b);o.quadraticCurveTo(a,-b,a,-b+r);
  o.lineTo(a,b-r);o.quadraticCurveTo(a,b,a-r,b);
  o.lineTo(-a+r,b);o.quadraticCurveTo(-a,b,-a,b-r);
  o.lineTo(-a,-b+r);o.quadraticCurveTo(-a,-b,-a+r,-b);o.closePath();
  return o;
}
function soft(g,w,h,d,r,m,x,y,z){
  const e=Math.min(h*.22,d*.23,r*.43),inner=Math.max(.001,r-e);
  const geo=new T.ExtrudeGeometry(roundedBoard(w-e*2,h-e*2,inner),{
    depth:d-e*2,curveSegments:5,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:e,bevelThickness:e
  });
  geo.translate(0,0,-(d-e*2)*.5);return mesh(g,geo,m,x,y,z);
}
function lineTube(parent,xyz,r,mat){
  const path=new T.CatmullRomCurve3(xyz.map(p=>V(...p)));
  return mesh(parent,new T.TubeGeometry(path,22,r,9,false),mat,0,0,0);
}
function basinGeometry(){
  const rows=[
    [.883,.686,.060,.973],[.853,.656,.057,.970],[.820,.619,.064,.955],[.794,.599,.069,.934],
    [.761,.569,.077,.854],[.710,.514,.085,.820],[.608,.421,.082,.806],[.415,.285,.06,.804],
    [.130,.117,.027,.798],[.006,.005,.001,.798]
  ];
  const n=64,vertices=[],indices=[],uv=[];
  for(const [w,d,r,y] of rows)
    for(const p of roundedBoard(w,d,r).getSpacedPoints(n).slice(0,-1)){
      vertices.push(p.x,y,-p.y);uv.push(p.x*1.11+.5,.5-p.y*1.49);
    }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){
    const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;
    indices.push(a,c,b,b,c,d);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();return geo;
}
function brushed(){
  const c=document.createElement('canvas');c.width=256;c.height=128;
  const ctx=c.getContext('2d');ctx.fillStyle='#a6a6a6';ctx.fillRect(0,0,256,128);
  for(let i=0;i<128;i++){
    const a=.06+.14*(.5+.5*Math.sin(i*71.8));
    ctx.fillStyle=i%3?'rgba(220,220,220,'+a+')':'rgba(61,61,61,'+a+')';ctx.fillRect(0,i,256,1);
  }
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
function backsplash(){
  return paint(768,512,(ctx,w,h)=>{
    ctx.fillStyle='#c4b6a8';ctx.fillRect(0,0,w,h);
    for(let row=0;row<8;row++)for(let col=-1;col<6;col++){
      const x=col*w/5+(row%2?w/10:0),y=row*h/8,m=(row*7+col+21)%5;
      const g=ctx.createLinearGradient(x,y,x+w/5,y+h/8);
      g.addColorStop(0,['#f5e9dc','#efe4d8','#fbf1e5','#f4e9e0','#f4e6d9'][m]);
      g.addColorStop(.62,['#eadbd0','#f5e9dd','#eee0d4','#f0e2d9','#ecdecf'][m]);
      g.addColorStop(1,'#d7c7ba');ctx.fillStyle=g;ctx.fillRect(x+1.7,y+1.7,w/5-3.4,h/8-3.4);
      ctx.fillStyle='#fff5';ctx.fillRect(x+3,y+3,w/5-6,1.2);
      for(let i=0;i<32;i++){
        ctx.fillStyle=i%2?'#a88d741c':'#fff6e62d';
        ctx.fillRect(x+4+(i*53+row*9)%140,y+5+(i*41+col*13+130)%48,1.2,.65);
      }
    }
  });
}
function stone(){
  return paint(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#e9ddd0';ctx.fillRect(0,0,w,h);
    for(let i=0;i<880;i++){
      ctx.fillStyle=i%3===0?'#a98f7833':'#fff6e947';
      ctx.fillRect((i*97.49)%w,(i*i*37.37)%h,.5+i%3*.53,.6+i%2*.6);
    }
    for(let j=0;j<5;j++)for(let k=0;k<3;k++){
      ctx.strokeStyle=k===0?'#c4a78e42':k===1?'#fbf1e580':'#a9877531';ctx.lineWidth=k===0?3.8:k===1?1.05:.48;
      const line=j*h/5+k*2.3,phase=j*1.91;
      ctx.beginPath();
      for(let x=0;x<=w;x+=5){
        const y=line+.18*x+16*Math.sin(x*.024+phase)+5.2*Math.sin(x*.084+phase);
        ctx[x?'lineTo':'moveTo'](x,y);
      }
      ctx.stroke();
    }
  });
}
function tag(label,ink='#eadec8',paper='#56445b'){
  return paint(512,128,(ctx,w,h)=>{
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#be9e79';ctx.lineWidth=4;ctx.strokeRect(12,12,w-24,h-24);
    ctx.font='600 45px Georgia, system-ui';ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(label,w/2,h/2+3);
  });
}
function nameplate(g,label,x,y,z,w,h){
  return mesh(g,new T.PlaneGeometry(w,h),basic(0xffffff,{map:tag(label),toneMapped:false}),x,y,z,false);
}
function dish(g,m,x,y,z,scale=1) {
  const b=group(g,x,y,z);b.scale.setScalar(scale);
  const profile=[[0,.009],[.082,.009],[.110,.015],[.111,.024],[.145,.045],[.170,.075],[.192,.117],
    [.198,.129],[.196,.137],[.189,.141],[.182,.133],[.174,.115],[.150,.072],[.128,.052],[.086,.045],[0,.045]];
  mesh(b,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),56),m,0,0,0);
  ring(b,.191,.0031,color(0xad8e9c,{roughness:.32}),0,.137,0);
  ring(b,.178,.0016,color(0xc9aeae,{roughness:.43}),0,.095,0).castShadow=false;
  return b;
}
function strands(g,r,y,m) {
  // Offset nests and tapered curvature rather than nine copies of the same loop.
  for(let i=0;i<12;i++){
    const a=i*2.39996,d=r*(.24+.54*((i*7)%11)/11),cx=.15*r*Math.cos(a),cz=.17*r*Math.sin(a);
    const pts=[];
    for(let j=0;j<=18;j++){
      const f=j/18,t=a+f*(3.7+.24*(i%6)),rad=d*(.87+.12*Math.sin(2*t+i))+.11*r*f;
      pts.push(V(cx+Math.cos(t)*rad+.01*Math.sin(1.7*t+i),
        y+.005*(1+Math.sin(t*2+i))+.009*(1-d/r)*Math.sin(Math.PI*f),
        cz+Math.sin(t)*rad*.92));
    }
    mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),29,.0039+.00034*(i%4),7,false),m,0,0,0);
  }
}

// Two instanced layers for actual seasoning; no garnish is invented for an unseasoned dish.
function surfaceSeasoning(parent,r,y){
  const root=group(parent,0,y,0),pose=new T.Object3D();
  function scatter(n,geo,mat,seed,size){
    const m=new T.InstancedMesh(geo,mat,n);root.add(m);
    for(let i=0;i<n;i++){
      const a=i*2.399963+seed,rr=r*Math.sqrt(((i*17+seed)%n+.4)/n),w=size*(.56+.38*(1+Math.sin(i*3.7)));
      pose.position.set(rr*Math.cos(a),.0008,rr*Math.sin(a));pose.rotation.set(0,a,0);pose.scale.set(w,w*.17,w*(.65+.24*Math.cos(i)));
      pose.updateMatrix();m.setMatrixAt(i,pose.matrix);
    }m.count=0;return m;
  }
  const oil=scatter(31,new T.SphereGeometry(1,14,7),color(0xe7b24d,{roughness:.16,transparent:true,opacity:.69,depthWrite:false}),5,.0056);
  const pepper=scatter(37,new T.IcosahedronGeometry(1,0),color(0x48392e,{roughness:.84}),3,.0021);
  return (d={},wet=true)=>{root.position.y=wet?y:y*.50;oil.count=wet?Math.min(31,Math.ceil((d.oil||0)*.8)):0;pepper.count=Math.min(37,Math.ceil((d.pepper||0)*2.4));};
}
function fryPlate(parent){
  const plate=group(parent,0,0,0);
  const glaze=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.37,clearcoat:.26,clearcoatRoughness:.40});
  mesh(plate,meadowPlateGeometry(T),glaze,0,0,0).name='blender-meadow-plate';
  return plate;
}
function finishFry(root,kind,[done,brown],d){
  if(!d)return;
  const oil=Math.min(1,(d.oil||0)/22),soy=Math.min(1,(d.soy||0)/30);
  const warmth=new T.Color(kind==='shrimp'||kind==='egg'||kind==='salmon'?0xd99b55:0xa66a38);
  const used=new Set();
  root.traverse(n=>{for(const m of [].concat(n.material||[])){
    if(used.has(m)||!m.color)continue;
    used.add(m);
    m.color.lerp(warmth,soy*(.075+done*.12));
    m.roughness=T.MathUtils.lerp(m.roughness,.31,oil*(.25+done*.24)*(1-brown*.4));
    if(m.isMeshPhysicalMaterial){m.clearcoat=Math.max(m.clearcoat,oil*.32);m.clearcoatRoughness=.42;}
  }});
}
function emptyMealModel(g){
  const materials=new Set(),textures=new Set(),geos=new Set();
  g.traverse(n=>{if(n.geometry)geos.add(n.geometry);[].concat(n.material||[]).forEach(m=>materials.add(m));if(n.isInstancedMesh)n.dispose();});
  materials.forEach(m=>{Object.values(m).forEach(t=>{if(t?.isTexture)textures.add(t);});m.dispose();});
  geos.forEach(v=>v.dispose());textures.forEach(v=>v.dispose());g.clear();
}
// Plated uncut tomato softens into five portions; cut pieces retain their saved geometry.
function platedTomato(plate,pair,dressing){
  const done=T.MathUtils.clamp(pair[0],0,1),brown=T.MathUtils.clamp(pair[1],0,1);
  const peel=new T.Color(0xb13927).lerp(new T.Color(0x8a2d21),.28*brown);
  const flesh=new T.Color(0xf48251).lerp(new T.Color(0xe66b37),.45*done);
  const core=new T.Color(0xf4ac6c), pocket=new T.Color(0xd45a38), seed=new T.Color(0xfde0a2);
  const position=[],colors=[],count=10,r=.049,h=.019;
  const point=(i,radius,y)=>{const a=-.92+1.84*i/count;return [radius*Math.cos(a),y,radius*Math.sin(a)];};
  function tri(a,b,c,ca,cb=ca,cc=ca){
    for(const [v,k] of [[a,ca],[b,cb],[c,cc]]){position.push(...v);colors.push(k.r,k.g,k.b);}
  }
  for(let i=0;i<count;i++){
    const outer=point(i,r,h*.72),next=point(i+1,r,h*.72);
    const inner=point(i,r*.56,h),inside=point(i+1,r*.56,h);
    tri([0,h*.66,0],inside,inner,core,pocket,pocket);
    tri(inner,inside,next,pocket,pocket,peel);tri(inner,next,outer,flesh,peel,peel);
    const last=point(i,r*.97,0),end=point(i+1,r*.97,0);
    tri(outer,next,end,peel);tri(outer,end,last,peel);
    if(i===2||i===5||i===8){
      const at=point(i+.4,r*.60,h+.0012);
      tri([at[0]-.002,at[1],at[2]-.001], [at[0]-.001,at[1],at[2]+.0013], [at[0]+.0024,at[1],at[2]],seed);
    }
  }
  for(const i of [0,count]){
    const lip=point(i,r,h*.72),bottom=point(i,r*.97,0);
    tri([0,0,0],[0,h*.66,0],lip,core);tri([0,0,0],lip,bottom,flesh);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.39});
  const portions=new T.InstancedMesh(geo,mat,5),pose=new T.Object3D();
  portions.name='plated-tomato-portions';portions.receiveShadow=true;plate.add(portions);
  for(const [i,[x,z,a]] of [[-.097,-.043,1.36],[-.080,.002,.53],[-.079,.054,-.54],[-.029,.076,-1.40],[-.030,-.060,2.58]].entries()){
    pose.position.set(x,.021+(i%2)*.003,z);
    pose.rotation.set(.12-i*.035,a,.06+i*.025);pose.scale.setScalar(1-(i%3)*.077);
    pose.updateMatrix();portions.setMatrixAt(i,pose.matrix);
  }
  finishFry(portions,'tomato',pair,dressing);
}
// A finished scramble reads as folded curds, not the raw yolk used during cooking.
function platedScramble(plate,[done,brown],dressing,paired){
  const geo=new T.SphereGeometry(1,13,8),p=geo.attributes.position,colors=[];
  const cream=new T.Color(0xffe49a),gold=new T.Color(0xf3ad37),amber=new T.Color(0xc67d2b),shade=new T.Color();
  const amount=T.MathUtils.clamp(brown,0,1);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const ridge=.5+.5*Math.sin(x*8+z*3+.65*Math.sin(z*9));
    const scallop=1+.13*Math.cos(Math.atan2(z,x)*3)+.12*ridge;
    const crease=Math.max(0,.32-Math.abs(x+.44*z-.2))*.50;
    p.setXYZ(i,x*scallop,y+(.33*ridge-.18-crease)*(1-y*y),z*scallop);
    shade.copy(gold).lerp(cream,T.MathUtils.clamp(.40+.22*y+.22*ridge+.07*(1-done),0,1));
    shade.lerp(amber,(.22+.24*ridge)*amount*(1-y*.36));
    colors.push(shade.r,shade.g,shade.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.48,clearcoat:.16,clearcoatRoughness:.43});
  const count=17,curds=new T.InstancedMesh(geo,mat,count),pose=new T.Object3D();
  curds.name='plated-folded-egg';curds.receiveShadow=true;plate.add(curds);
  for(let i=0;i<count;i++){
    const a=i*2.39996,spread=.071*Math.sqrt((i+.5)/count),size=.74+.26*(1+Math.sin(i*2.1));
    const x=(paired?.042:0)+Math.cos(a)*spread*(paired?.77:1),z=-.009+Math.sin(a)*spread;
    const thick=.009+(.004+.002*Math.cos(i*2))*size;
    pose.position.set(x,.024+thick*(.81+.32*(1-i/count)),z);
    pose.rotation.set(.17*Math.cos(a),a,.18*Math.sin(a));pose.scale.set(size*.025,thick,size*.018);
    pose.updateMatrix();curds.setMatrixAt(i,pose.matrix);
  }
  finishFry(curds,'egg',[done,brown],dressing);
}
// Re-create the actual recipe in the room scene. Each plate owns its meshes and materials.
export function buildRoomMeal(parent,meal){
  const dry=meal.dish==='kitchen-fry',plate=dry?fryPlate(parent):dish(parent,color(0xece4ee,{roughness:.28}),0,0,0,.98);
  const visual=meal.visual,d=visual?.dressing,food=new Set(meal.food),cuts=visual?.cuts||[],sliced=new Set(cuts.map(p=>p.kind));
  const base=dry?.024:.095;
  const ceramic=dry&&plate.getObjectByName('blender-meadow-plate'),ray=ceramic?new T.Raycaster():null;
  const start=V(),normal=V(),pos=V();
  if(ray){plate.updateWorldMatrix(true,true);normal.set(0,-1,0).transformDirection(plate.matrixWorld);}
  function seatOnPlate(part,node){
    if(!ray)return;
    part.updateWorldMatrix(true,false);
    start.set(node.position.x,.18,node.position.z);part.localToWorld(start);ray.set(start,normal);
    const foot=ray.intersectObject(ceramic,false)[0];
    if(!foot)return;
    pos.copy(foot.point);part.worldToLocal(pos);
    if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
    node.position.y=pos.y-node.geometry.boundingBox.min.y*node.scale.y+.00015;
  }
  const level=id=>visual?visual.cook?.[id]||[0,0]:[1,.10];
  if(cuts.length){
    const cutGroup=group(plate,0,base+.003,0),dummy=()=>new T.Group();
    const factory=buildCutSurfaces(dummy(),dummy(),dummy(),dummy());
    factory.portions(cutGroup,cuts,false,true,visual?.fishFlakes);
    cutGroup.name='bowl-cut-pieces';
    for(const node of cutGroup.children){
      const {portionKind:kind,foodPiece:id,cookFrom}=node.userData,pair=level(cookFrom||id);
      if(dry){node.position.x*=.76;node.position.z*=.76;}
      foodLook(node,kind,pair,visual?.glaze?.[cookFrom||id]);if(dry){seatOnPlate(cutGroup,node);finishFry(node,kind,pair,d);}
    }
    const maps=new Set();cutGroup.traverse(n=>[].concat(n.material||[]).forEach(m=>{if(m.map)maps.add(m.map);}));
    factory.dispose(maps);
  }
  if(meal.dish!=='kitchen-fry'){
    const d=visual?.dressing||{},broth=new T.Color(0xe9dcc0);
    if(food.has('tomato')||sliced.has('tomato'))broth.lerp(new T.Color(0xc66b40),.60);
    if(food.has('egg'))broth.lerp(new T.Color(0xe4bc82),.25);
    broth.lerp(new T.Color(0x643f2b),Math.min(.72,(d.soy||0)*.019)).lerp(new T.Color(0xb99a6d),(d.vinegar||0)*.006);
    cyl(plate,.157,.138,.010,color(broth,{roughness:.21,transparent:true,opacity:.71,depthWrite:false}),0,.091,0,48);
    const meniscus=ring(plate,.156,.0015,color(broth.clone().lerp(new T.Color(0xffefc1),.28),{roughness:.17}),0,.096,0);
    meniscus.castShadow=false;surfaceSeasoning(plate,.144,.096)(d);
  }
  if(dry&&d?.pepper)surfaceSeasoning(plate,.093,.060)(d,false);
  if(food.has('noodles')||(!food.size&&meal.dish==='tomato-noodles')){
    const pasta=group(plate,0,base,0);strands(pasta,.153,.005,color(0xe7ba69,{roughness:.48}));foodLook(pasta,'noodles',level('noodles'));
  }
  if(dry&&food.has('tomato')&&!sliced.has('tomato'))platedTomato(plate,level('tomato'),d);
  if(!dry&&food.has('tomato')&&!sliced.has('tomato')&&visual){const m=mesh(plate,tomatoBody(.060),color(0xac4831),-.064,base-.008,-.026);m.scale.y=.72;foodLook(m,'tomato',level('tomato'));}
  if(!dry&&food.has('tomato')&&!visual){
    const skin=color(0xbc5037,{roughness:.50}),flesh=color(0xe2945c,{roughness:.48});
    for(let i=0;i<5;i++){
      const a=i*2.39996,x=.084*Math.cos(a),z=.084*Math.sin(a);
      const wedge=mesh(plate,new T.CylinderGeometry(.024,.027,.012,18,1,false,0,Math.PI*1.25),[skin,flesh,flesh],x,.102,z);
      wedge.rotation.set(i*.09,a,.14);
    }
  }
  if(food.has('egg')){
    const pair=level('egg');
    if(dry&&(visual?.broken??true))platedScramble(plate,pair,d,food.has('tomato'));
    else{
      const eggGroup=group(plate,-.013,dry?.023:.093,-.012),e=buildEggContents(eggGroup,1.08);
      eggLook(e,pair,visual?!!visual.broken:true,!dry);if(dry)finishFry(eggGroup,'egg',pair,d);
    }
  }
  const sides=panAddIns.filter(id=>food.has(id)&&!sliced.has(id));
  for(const [i,id] of sides.entries()){
    const a=i*2.39996,r=dry?.048:sides.length===1?.071:.068;
    const part=group(plate,Math.cos(a)*r,base,Math.sin(a)*r);part.rotation.y=a+.3;
    part.scale.setScalar(sides.length<3?.98:.88);buildVegetable(id,part,false);
    if(id==='peas'||id==='corn'){
      part.position.x=0;part.position.z=0;
      for(const [j,kernel] of part.children.entries()){
        const mixWithEgg=dry&&food.has('egg');
        const t=j*2.39996+i+.60*Math.sin(j);
        const rr=mixWithEgg?(j%4===0?.035:.072+.058*Math.sqrt(j/17)):dry?.017+.088*Math.sqrt(j/17):.022+.105*Math.sqrt(j/17);
        kernel.position.set(rr*Math.cos(t),.004+.003*Math.sin(j*.9)+(dry?Math.max(0,rr-.078)*.24:0),rr*Math.sin(t)*.88);
      }
    }
    const pair=level(id);foodLook(part,id,pair,visual?.glaze?.[id]);
    if(dry){if(id==='peas'||id==='corn')for(const kernel of part.children)seatOnPlate(part,kernel);finishFry(part,id,pair,d);}
  }
  return plate;
}

export function buildKitchenScene() {
  const scene=new T.Scene();scene.background=new T.Color(0x514353);
  scene.environment=kitchenReflections();scene.environmentIntensity=.48;
  const wall=color(0xece0df),lilac=color(0x877396),lightLilac=color(0xac95b7),shadow=color(0x574664);
  const wood=color(0xd6bb9d,{map:oak(),roughness:.78});
  const brush=brushed();
  const copper=color(0xc3a177,{metalness:.54,roughness:.37,roughnessMap:brush});
  const brassEdge=color(0xd6b78b,{metalness:.55,roughness:.28});
  const sinkMetal=color(0xa39a91,{metalness:.45,roughness:.39,roughnessMap:brush,side:T.DoubleSide});
  const slab=stone(),marble=new T.MeshPhysicalMaterial({color:0xf1e4db,map:slab,roughness:.49,clearcoat:.16,clearcoatRoughness:.41});
  const ivory=color(0xf4eadb,{roughness:.46}),iron=color(0x3c3540,{metalness:.34,roughness:.44});
  const green=color(0x62714a);
  const dough=color(0xf4cd79),porcelain=new T.MeshPhysicalMaterial({color:0xeee4e2,roughness:.30,clearcoat:.4,clearcoatRoughness:.34});
  const soupMat=new T.MeshPhysicalMaterial({color:0xb6c5c7,roughness:.23,clearcoat:.21,
    transparent:true,opacity:.46,depthWrite:false});
  const clearTint=new T.Color(0xb6c5c7),tomatoTint=new T.Color(0xc47b4e),eggTint=new T.Color(0xe1c89d);
  const targets=new Map(),props=new Map();
  const bg=group(scene,0,0,0);
  const floor=mesh(bg,new T.PlaneGeometry(6.4,7),wood,0,-.012,-.13,false);floor.rotation.x=-Math.PI/2;
  box(bg,6.5,3.12,.18,wall,0,1.55,-3.08,false);
  box(bg,.20,3.12,6.84,wall,-3.21,1.55,.26,false);
  box(bg,.20,3.12,6.84,wall,3.21,1.55,.26,false);
  box(bg,6.5,3.12,.17,wall,0,1.55,3.63,false);
  const exitTrim=color(0x583c55,{roughness:.57}),exitWood=color(0x96799b,{roughness:.52});
  const exitDoor=box(bg,1.24,2.31,.095,exitWood,-.63,1.155,3.49);
  targets.set('exit',exitDoor);
  for(const x of [-1.285,.025])box(bg,.085,2.40,.145,exitTrim,x,1.20,3.45);
  box(bg,1.39,.088,.147,exitTrim,-.63,2.362,3.45);
  for(const y of [.57,1.58])soft(bg,1.012,.780,.024,.035,lightLilac,-.63,y,3.431);
  soft(bg,.15,.027,.073,.009,brassEdge,-.20,1.04,3.40);
  nameplate(bg,'走廊',-.63,2.04,3.430,.27,.093).rotation.y=Math.PI;
  box(bg,6.49,.12,6.96,color(0xe2d6dc),0,3.12,.22,false);
  for(const x of [-3.09,3.09])box(bg,.065,.14,6.7,shadow,x,.07,.23,false);
  const tile=mesh(bg,new T.PlaneGeometry(4.5,1.02),color(0xfffcf8,{map:backsplash(),roughness:.52}),.56,1.46,-2.976,false);
  tile.castShadow=false;

  const cabinets=group(scene,0,0,0);
  soft(cabinets,4.58,.70,1.12,.017,shadow,.55,.391,-2.43);
  box(cabinets,1.78,.17,1.10,shadow,-.84,.805,-2.43);
  box(cabinets,1.18,.118,1.10,shadow,.64,.761,-2.43);
  box(cabinets,.450,.17,1.10,shadow,1.46,.805,-2.43);
  box(cabinets,.27,.17,1.10,shadow,2.702,.805,-2.43);
  const skirting=color(0x423747,{roughness:.73});
  box(cabinets,4.45,.113,.045,skirting,.53,.073,-1.84);
  box(cabinets,4.37,.014,.029,copper,.54,.136,-1.794);
  const doors=[-.99,-.22,.56,1.34,2.12];
  for(const x of doors){
    soft(cabinets,.733,.68,.049,.022,lilac,x,.471,-1.837);
    soft(cabinets,.629,.563,.029,.023,lightLilac,x,.468,-1.813);
    soft(cabinets,.538,.478,.014,.018,lilac,x,.465,-1.793);
    for(const dx of [-.070,.070])cyl(cabinets,.013,.012,.023,copper,x+dx,.680,-1.774).rotation.x=Math.PI*.5;
    lineTube(cabinets,[[x-.073,.682,-1.778],[x-.065,.682,-1.745],[x,.687,-1.730],
      [x+.065,.682,-1.745],[x+.073,.682,-1.779]],.0085,brassEdge);
  }
  soft(cabinets,1.78,.098,1.2,.025,marble,-.84,.916,-2.41);
  const stoveDeck=soft(cabinets,1.190,.098,1.2,.025,marble,.645,.916-stoveDrop,-2.41);
  stoveDeck.name='lower-stove-deck';
  soft(cabinets,.455,.098,1.2,.025,marble,1.4675,.916,-2.41);
  soft(cabinets,.287,.098,1.2,.024,marble,2.697,.916,-2.41);
  for(const z of [-2.880,-1.940])soft(cabinets,.887,.098,.268,.018,marble,2.12,.916,z);
  const basin=mesh(cabinets,basinGeometry(),sinkMetal,2.12,0,-2.41);
  basin.name='sink-basin';basin.castShadow=false;
  const rim=roundedBoard(.837,.640,.065).getSpacedPoints(72).slice(0,-1).map(p=>V(p.x,0,-p.y));
  mesh(cabinets,new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),78,.0048,7,true),
    brassEdge,2.12,.974,-2.41,false);
  ring(cabinets,.047,.005,copper,2.12,.803,-2.405);
  cyl(cabinets,.039,.040,.006,iron,2.12,.802,-2.405,24);
  // A recessed strainer with cut-through perforations; dark well shows below each hole.
  const drain=new T.Shape();drain.absarc(0,0,.038,0,Math.PI*2,false);
  for(let row=0;row<3;row++){
    const n=row===0?1:row===1?7:13;
    for(let i=0;i<n;i++){
      const a=(i+(row%2)*.5)*Math.PI*2/n,rr=row*.0129,hole=new T.Path();
      hole.absarc(rr*Math.cos(a),rr*Math.sin(a),row?.0024:.0041,0,Math.PI*2,true);drain.holes.push(hole);
    }
  }
  const grateGeo=new T.ShapeGeometry(drain,10);
  grateGeo.rotateX(-Math.PI/2);
  const grate=mesh(cabinets,grateGeo,sinkMetal,2.12,.8065,-2.405,false);grate.name='sink-strainer';
  cyl(cabinets,.055,.063,.020,brassEdge,2.14,.975,-2.852);
  cyl(cabinets,.030,.043,.062,copper,2.14,1.010,-2.852);
  const faucetPath=new T.CatmullRomCurve3([V(2.14,1.015,-2.852),V(2.14,1.275,-2.852),
    V(2.14,1.377,-2.793),V(2.14,1.358,-2.657),V(2.14,1.266,-2.59),V(2.14,1.214,-2.59)]);
  mesh(cabinets,new T.TubeGeometry(faucetPath,44,.018,15,false),copper,0,0,0);
  cyl(cabinets,.020,.020,.026,brassEdge,2.14,1.218,-2.59);
  cyl(cabinets,.012,.013,.002,iron,2.14,1.203,-2.59);
  ring(cabinets,.017,.0022,brassEdge,2.14,1.235,-2.59);
  // Recessed aerator mesh, clipped to the circular aperture.
  for(let i=-2;i<=2;i++){const span=2*Math.sqrt(.0105**2-(i*.0038)**2);
    box(cabinets,span,.00065,.0007,sinkMetal,2.14,1.2017,-2.59+i*.0038,false);
    box(cabinets,.0007,.00065,span,sinkMetal,2.14+i*.0038,1.2018,-2.59,false);}

  cyl(cabinets,.028,.036,.073,copper,2.28,1.002,-2.83);
  const tapLever=group(cabinets,2.28,1.048,-2.83);
  cyl(tapLever,.015,.019,.024,brassEdge,0,0,0);
  lineTube(tapLever,[[0,.013,0],[.005,.014,.068],[.012,.025,.112]],.0068,brassEdge);
  targets.set('faucet',box(cabinets,.28,.43,.35,new T.MeshBasicMaterial({visible:false}),2.14,1.23,-2.61,false));

  // A continuous finished wall, with shallow shelves rather than a panoramic opening.
  const wallShelf=group(bg,.57,1.99,-2.889);wallShelf.name='kitchen-solid-wall';
  const ash=color(0xa89185,{map:oak(),roughness:.73});
  soft(wallShelf,2.07,.060,.27,.014,ash,0,0,.053);
  for(const x of [-.78,.78]){
    lineTube(wallShelf,[[x,-.175,-.048],[x,-.080,-.012],[x,-.026,.127]],.010,copper);
  }
  const lightBar=basic(0xf0cfa6);
  soft(wallShelf,1.56,.012,.021,.004,lightBar,0,-.035,.119).castShadow=false;
  const softTask=new T.PointLight(0xfde1c5,2.17,2.6,2);
  softTask.position.set(.53,1.88,-2.66);scene.add(softTask);
  for(const [x,r,h,c] of [[-.72,.083,.142,0xcead9b],[-.46,.074,.188,0xb0a0a3],[.62,.092,.204,0x918a74]]){
    const shape=[[0,0],[r*.87,0],[r,.014],[r,h*.65],[r*.95,h*.89],[r*.79,h],[r*.71,h],[0,h]];
    mesh(wallShelf,new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),34),color(c,{roughness:.38}),x,.03,.055);
    cyl(wallShelf,r*.81,r*.84,.024,copper,x,h+.042,.055,24);
  }
  const ribbed=soft(wallShelf,.39,.507,.027,.033,color(0xa47c60,{map:choppingGrain(),roughness:.73}),.20,.244,-.030);
  ribbed.rotation.z=-.062;
  ring(wallShelf,.011,.0016,brassEdge,.187,.446,-.012).rotation.x=0;
  const led=basic(0xffdcb2);
  soft(bg,1.40,.071,.35,.012,shadow,2.55,2.075,-2.784);
  box(bg,1.18,.013,.026,led,2.55,2.035,-2.655,false);
  const ceramic=[0xbf947c,0xb0a4b9,0x8e9d80];
  const jars=[2.20,2.56,2.87];
  for(let i=0;i<jars.length;i++){
    const x=jars[i],r=[.087,.081,.094][i],h=[.187,.218,.149][i];
    const mat=new T.MeshPhysicalMaterial({color:ceramic[i],roughness:.43,clearcoat:.38,clearcoatRoughness:.24});
    const profile=[[0,0],[r*.71,0],[r*.76,.004],[r*.76,.009],[r*.91,.013],
      [r*.98,h*.16],[r,h*.27],[r*.99,h*.71],[r*.96,h*.81],[r*.91,h*.88],
      [r*.81,h*.93],[r*.80,h],[r*.73,h+.002],[r*.70,h],[0,h]];
    mesh(bg,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32),mat,x,2.112,-2.72);
    cyl(bg,r*.86,r*.86,.024,copper,x,2.112+h+.012,-2.72,26);
    const band=basic(0xe8ddc6);
    ring(bg,r*.982,.0025,band,x,2.112+h*.26,-2.72).castShadow=false;
    round(bg,.012,brassEdge,x,2.112+h+.032,-2.72).scale.y=.67;
  }
  for(const x of [-.63,1.53]){
    cyl(bg,.064,.070,.024,brassEdge,x,3.048,-.80,26);
    cyl(bg,.010,.010,.44,iron,x,2.82,-.80,16);
    const shape=[[.185,.007],[.193,.020],[.187,.042],[.157,.097],[.105,.161],[.050,.201],[.028,.207]];
    const shade=mesh(bg,new T.LatheGeometry(shape.map(([r,y])=>new T.Vector2(r,y)),48),
      color(0xb59cad,{side:T.DoubleSide,roughness:.58}),x,2.48,-.80,false);
    ring(bg,.186,.005,copper,x,2.492,-.80).castShadow=false;
    ring(bg,.052,.004,brassEdge,x,2.680,-.80).castShadow=false;
    round(bg,.057,led,x,2.486,-.80).scale.y=.56;
  }

  // Lavender enamel refrigerator, with a real pivot rather than a card overlay.
  const cold=group(scene,-2.52,0,-2.43);
  const cool=new T.MeshPhysicalMaterial({color:0xc4b3ce,roughness:.40,clearcoat:.34,clearcoatRoughness:.23}),lining=color(0xf0e6e1),edge=color(0x655a71);
  soft(cold,.93,2.20,.115,.026,lilac,0,1.13,-.45);
  for(const x of [-.435,.435]){
    soft(cold,.102,2.21,.81,.023,lilac,x,1.13,-.046);
    soft(cold,.025,2.05,.73,.011,lining,x*.86,1.15,-.044);
  }
  soft(cold,.95,.13,.83,.024,lilac,0,2.224,-.05);
  soft(cold,.95,.17,.83,.024,lilac,0,.13,-.05);
  box(cold,.76,1.92,.02,lining,0,1.20,-.369);
  const shelfMat=new T.MeshPhysicalMaterial({color:0xcfcbc5,roughness:.29,clearcoat:.36});
  const runners=group(cold,0,0,0);
  for(const y of [.48,.80,1.10,1.40]){
    soft(runners,.76,.044,.68,.012,shelfMat,0,y,-.02);
    soft(runners,.76,.022,.031,.008,ivory,0,y-.009,.327);
    for(const x of [-.36,.36])box(cold,.038,.035,.64,lining,x,y-.038,-.03);
  }
  // A dedicated shallow fish tray above the main drawers, still within standing sight.
  soft(runners,.385,.022,.308,.012,shelfMat,-.018,1.690,-.020);
  soft(runners,.385,.020,.022,.005,ivory,-.018,1.689,.135);
  for(const x of [-.192,.158])box(cold,.033,.027,.280,lining,x,1.666,-.018);
  soft(cold,.022,.38,.037,.009,led,-.357,1.78,-.285).castShadow=false;
  const hinge=group(cold,-.46,0,.38);
  const door=soft(hinge,.92,2.12,.12,.037,cool,.46,1.15,.014);
  soft(hinge,.842,.570,.030,.025,lightLilac,.46,1.865,.085);
  soft(hinge,.842,1.374,.030,.025,lightLilac,.46,.804,.085);
  // Split the inset fronts with one visible recessed dark joint and a fine lower lip.
  box(hinge,.852,.022,.009,edge,.46,1.565,.095,false);
  box(hinge,.827,.004,.006,brassEdge,.46,1.549,.102,false);
  for(const y of [.15,2.14])soft(hinge,.813,.028,.023,.009,edge,.46,y,-.048);
  for(const x of [.055,.865])soft(hinge,.025,2.021,.024,.009,edge,x,1.15,-.048);
  for(const [y,length] of [[1.13,.29],[1.89,.19]]){
    const points=[[.779,y-length*.5,.109],[.785,y-length*.41,.160],
      [.788,y,.170],[.785,y+length*.41,.160],[.779,y+length*.5,.109]];
    const pull=mesh(hinge,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),16,.0153,8,false),brassEdge,0,0,0,false);
    pull.name='fridge-brass-pull';
    for(const sign of [-1,1])box(hinge,.044,.038,.020,copper,.779,y+sign*length*.5,.104,false);
  }
  soft(hinge,.925,.021,.124,.010,edge,.46,1.566,.023);
  soft(hinge,.106,.028,.005,.006,brassEdge,.169,2.029,.104).castShadow=false;
  targets.set('fridge',door);
  const fridgeLight=new T.PointLight(0xffead3,0,1.25,2);
  fridgeLight.position.set(-2.54,1.58,-2.27);
  scene.add(fridgeLight);

  const work=group(scene,0,0,0);
  const boardGeo=new T.ExtrudeGeometry(roundedBoard(.91,.55,.049),{
    depth:.038,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,curveSegments:8
  });
  boardGeo.rotateX(-Math.PI/2);
  const uv=boardGeo.attributes.uv, positions=boardGeo.attributes.position;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(positions.getX(i)+.46)/.92,(positions.getZ(i)+.28)/.56);
  mesh(work,boardGeo,color(0xe2cbb3,{map:choppingGrain(),roughness:.77}),-1.15,.969,-2.22);
  const gutter=roundedBoard(.797,.440,.045).getSpacedPoints(48).slice(0,-1).map(p=>V(p.x,0,-p.y));
  mesh(work,new T.TubeGeometry(new T.CatmullRomCurve3(gutter,true),64,.0028,6,true),
    color(0x805c45,{roughness:.86}),-1.15,1.010,-2.22,false);
  const cook=group(work,0,-stoveDrop,0);
  const glassTop=new T.MeshPhysicalMaterial({color:0x342c3c,roughness:.25,clearcoat:.45,metalness:.14});
  const frameMetal=color(0x928187,{roughness:.40,metalness:.42});
  soft(cook,1.07,.039,.743,.017,glassTop,.64,.979,-2.36);
  soft(cook,1.108,.018,.784,.016,frameMetal,.64,.979,-2.36);
  box(cook,.984,.006,.014,brassEdge,.64,.987,-1.978,false);
  const heat=ring(cook,.237,.008,basic(0xee6036,{transparent:true,opacity:0}),.58,1.006,-2.42);
  const print=color(0xc0a9af,{roughness:.55});
  ring(cook,.223,.0036,print,.58,1.001,-2.42).castShadow=false;
  ring(cook,.258,.002,print,.58,1.001,-2.42).castShadow=false;
  for(let i=0;i<7;i++){
    const a=i*Math.PI/6,p=box(cook,.003,.001,.009,print,
      1.015+Math.cos(a)*.064,1.002,-2.06+Math.sin(a)*.064,false);
    p.rotation.y=Math.PI/2-a;
  }
  const knob=cyl(cook,.045,.051,.038,ivory,1.015,1.007,-2.06,30);
  ring(cook,.043,.0024,copper,1.015,1.023,-2.06).castShadow=false;
  const needle=soft(cook,.011,.008,.039,.004,copper,1.015,1.031,-2.06);
  const pilot=round(cook,.006,basic(0x623f43),.882,1.005,-2.01);pilot.scale.y=.29;pilot.castShadow=false;
  targets.set('knob',knob);

  const corner=group(scene,.99,.75,.35);
  soft(corner,1.80,.105,.97,.029,marble,0,.05,0);
  soft(corner,1.69,.053,.87,.018,wood,0,-.007,0);
  for(const x of [-.72,.72])for(const z of [-.36,.36]){
    soft(corner,.086,.75,.086,.013,wood,x,-.35,z);
    soft(corner,.088,.032,.088,.008,copper,x,-.706,z);
  }
  soft(corner,1.57,.058,.57,.013,shadow,0,-.48,0);
  const tableTap=box(corner,1.74,.08,.91,new T.MeshBasicMaterial({visible:false}),0,.103,0,false);
  targets.set('table',tableTap);
  const herb=group(corner,.63,.104,-.28);herb.scale.setScalar(.76);
  const clay=color(0xb49582,{roughness:.69});
  mesh(herb,new T.LatheGeometry([[0,0],[.072,0],[.085,.024],[.098,.115],[.106,.148],[.103,.163],[.092,.164],[.081,.13],[0,.122]]
    .map(([r,y])=>new T.Vector2(r,y)),34),clay,0,0,0);
  ring(herb,.099,.003,color(0xd4b6a1),0,.151,0);
  cyl(herb,.089,.084,.013,color(0x45392b,{roughness:.98}),0,.135,0);
  const plantStem=color(0x65714c,{roughness:.76});
  for(let i=0;i<8;i++){
    const a=i*2.3999,d=.062+(i%3)*.028,yy=.21+(i%4)*.033;
    const px=d*Math.cos(a),pz=d*Math.sin(a);
    lineTube(herb,[[0,.144,0],[px*.36,yy-.042,pz*.38],[px,yy,pz]],.0029,plantStem);
    const blade=new T.Shape();
    blade.moveTo(0,0);blade.bezierCurveTo(.018,.001,.034,.032,0,.075);
    blade.bezierCurveTo(-.026,.051,-.016,.007,0,0);
    const geo=new T.ShapeGeometry(blade,14),p=geo.attributes.position;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j);p.setXYZ(j,x,y,-x*x*9+y*y*4);
    }
    geo.computeVertexNormals();
    const leaf=mesh(herb,geo,color(i%2===0?0x6e8052:0x7d8759,{side:T.DoubleSide,roughness:.66}),px,yy,pz);
    leaf.rotation.set(.48+Math.sin(a)*.12,-a,.67*Math.cos(a));leaf.castShadow=false;
  }
  const runner=paint(256,128,(ctx,w,h)=>{
    ctx.fillStyle='#938193';ctx.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=2){ctx.fillStyle=i%6?'#f4dccf18':'#523b5326';ctx.fillRect(i,0,.9,h);}
    for(let i=0;i<h;i+=3){ctx.fillStyle=i%9?'#dac3ae1c':'#5850672c';ctx.fillRect(0,i,w,.8);}
    ctx.strokeStyle='#d2b6ad';ctx.lineWidth=2;ctx.strokeRect(9,9,w-18,h-18);
    ctx.strokeStyle='#69576d';ctx.lineWidth=1.1;ctx.strokeRect(14,14,w-28,h-28);
  });
  const rug=mesh(bg,new T.PlaneGeometry(2.38,.72),color(0xa68b9d,{map:runner,roughness:1}),.09,.003,-1.214,false);rug.rotation.x=-Math.PI/2;
  const dishMat=color(0xf4dbc8,{roughness:.36});
  const linen=mesh(corner,new T.PlaneGeometry(.73,.58),color(0xb6a3b4,{map:runner,roughness:1,side:T.DoubleSide}),0,.106,.015,false);
  linen.rotation.set(-Math.PI/2,0,-.028);
  const folded=soft(corner,.27,.010,.22,.006,color(0xb5a3b7,{roughness:.94}),-.62,.112,.24);
  folded.rotation.y=.16;
  const sharedLeft=group(corner,.24,.095,-.20),sharedRight=group(corner,-.30,.095,-.20);
  sharedLeft.scale.setScalar(.83);sharedRight.scale.setScalar(.83);
  const sharedBowls={mine:sharedLeft,incoming:sharedRight};
  // The target volumes are raycastable but do not draw; the actual food is geometry.
  const clear=new T.MeshBasicMaterial({visible:false});
  function prop(name,xyz,hit,draw){
    const g=group(scene,...xyz);draw(g);props.set(name,g);
    targets.set(name,box(g,...hit,clear,0,hit[1]*.39,0,false));
    return g;
  }
  const tomatoProp=prop('tomato',[-2.70,1.163,-2.35],[.28,.23,.26],()=>{});
  const cutPieces=group(scene,cutBoard.x,1.014,cutBoard.z);
  const eggProp=prop('egg',[-2.43,1.693,-2.18],[.110,.142,.111],()=>{});
  const noodlesProp=prop('noodles',[-2.59,.603,-2.26],[.28,.13,.19],()=>{});
  buildProduce(tomatoProp,eggProp,noodlesProp);
  const veggieHomes={chili:[-2.41,1.163,-2.15],mushroom:[-2.70,1.693,-2.34],scallion:[-2.38,.603,-2.21],
    shrimp:[-2.212,1.693,-2.24],tofu:[-2.824,1.693,-2.17],corn:[-2.203,1.163,-2.19],peas:[-2.207,.603,-2.27],salmon:[-2.54,1.693,-2.20]};
  const veggieHit={chili:[.198,.068,.104],mushroom:[.171,.080,.160],scallion:[.101,.070,.240],
    shrimp:[.153,.085,.112],tofu:[.120,.080,.109],corn:[.118,.066,.107],peas:[.120,.065,.107],salmon:[.168,.064,.094]};
  const veggieProps=Object.fromEntries(panAddIns.map(id=>[id,prop(id,veggieHomes[id],veggieHit[id],o=>buildVegetable(id,o))]));
  const cuttableProps={tomato:tomatoProp,...veggieProps};
  const prepMeshes=Object.fromEntries(Object.entries(cuttableProps).map(([id,p])=>[id,p.children.filter(o=>o!==targets.get(id))]));
  const boardHomes=Object.fromEntries(cuttable.map(id=>[id,[cutBoard.x+boardOrigins[id][0],1.014,cutBoard.z+boardOrigins[id][1]]]));
  const restingKnife=prop('knife',[-1.42,.977,-1.881],[.33,.096,.145],buildChefKnife);
  restingKnife.rotation.x=-Math.PI/2;
  const boardDrop=group(scene,-1.15,1.015,-2.22);
  targets.set('board',box(boardDrop,.875,.082,.54,clear,0,0,0,false));
  props.set('board',boardDrop);
  const counterDrop=group(scene,-.49,.978,-2.03);
  targets.set('counter',box(counterDrop,.50,.09,.28,clear,0,0,0,false));
  props.set('counter',counterDrop);
  const mix=prop('mix',[-.63,.971,-2.31],[.39,.18,.40],o=>dish(o,porcelain,0,0,0));
  const beaten=group(mix,0,.058,0);
  const bowlEgg=buildEggContents(beaten,.88);bowlEgg.cooked.visible=false;
  const shellDish=group(scene,-.42,.974,-2.60);
  const shellDishMesh=dish(shellDish,porcelain,0,0,0,.54);
  const looseShells=prop('shells',[-.42,1.013,-2.60],[.20,.11,.14],o=>{
    const [left,right]=buildEggShells(o);
    left.position.set(-.047,.026,-.011);left.rotation.set(-1.86,.48,.23);
    right.position.set(.043,.025,.014);right.rotation.set(-1.86,-.72,-.27);
  });
  let binLid;
  const bin=prop('bin',[2.71,0,-.90],[.41,.55,.42],o=>{
    const stainless=color(0x737784,{roughness:.36,metalness:.58});
    const walls=[[0,.017],[.154,.017],[.170,.045],[.185,.418],[.182,.435],[.171,.435],[.158,.062],[0,.048]];
    mesh(o,new T.LatheGeometry(walls.map(([r,y])=>new T.Vector2(r,y)),40),stainless,0,0,0);
    const liner=[[0,.052],[.147,.052],[.160,.087],[.173,.412],[.173,.423],[.168,.423],[.157,.087],[0,.061]];
    mesh(o,new T.LatheGeometry(liner.map(([r,y])=>new T.Vector2(r,y)),34),iron,0,0,0);
    cyl(o,.158,.158,.037,iron,0,.024,0);
    ring(o,.177,.014,iron,0,.434,0);
    binLid=group(o,0,.436,-.18);
    const lid=[[0,-.012],[.17,-.012],[.185,-.007],[.193,.003],[.188,.013],[.174,.021],[0,.022]];
    mesh(binLid,new T.LatheGeometry(lid.map(([r,y])=>new T.Vector2(r,y)),40),stainless,0,0,.18);
    ring(binLid,.186,.0028,brassEdge,0,.011,.18).castShadow=false;
    soft(o,.096,.031,.13,.013,iron,0,.037,.171);
    for(const x of [-.025,0,.025])soft(o,.004,.003,.072,.0013,brassEdge,x,.055,.187).castShadow=false;
  });
  const jug=prop('jug',[1.31,.970,-2.67],[.22,.30,.25],o=>{
    const profile=[[0,.005],[.057,.005],[.071,.013],[.078,.038],[.079,.083],[.083,.179],[.082,.208],
      [.076,.224],[.069,.223],[.068,.047],[0,.034]];
    const body=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),p=body.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),front=Math.max(0,x/.084)**10* Math.max(0,(y-.177)/.048)**2;
      p.setXYZ(i,x+.012*front,y+.009*front,z);
    }
    body.computeVertexNormals();mesh(o,body,porcelain,0,0,0);
    ring(o,.073,.0025,brassEdge,0,.218,0).castShadow=false;
    ring(o,.078,.0013,color(0xb29ba0),0,.074,0).castShadow=false;
    lineTube(o,[[-.061,.194,0],[-.114,.180,0],[-.131,.139,0],[-.111,.086,0],[-.071,.076,0]],.0092,porcelain);
    const contents=cyl(o,.068,.068,.009,new T.MeshPhysicalMaterial({
      color:0xb8cbd0,roughness:.25,transparent:true,opacity:.72,depthWrite:false
    }),0,.177,0);
    contents.name='jugWater';contents.visible=false;
  });
  const pot=prop('pot',[simmer.x,simmer.base,simmer.z],[.52,.215,.51],o=>{
    const profile=[[0,0],[.154,.003],[.194,.017],[.219,.049],[.234,.104],
      [.232,simmer.rim],[.226,simmer.rim+.001],[.221,.115],[.203,.063],[.182,.030],[.148,simmer.bottom],[0,simmer.bottom]];
    const panGeo=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),56);
    // Keep the shell and cooking surface in two draw calls, not a material per ring.
    const outside=[],inside=[],old=panGeo.index.array,step=profile.length-1;
    for(let i=0;i<old.length;i+=6){
      const into=(i/6)%step>=5?inside:outside;
      for(let j=0;j<6;j++)into.push(old[i+j]);
    }
    panGeo.setIndex(outside.concat(inside));
    panGeo.addGroup(0,outside.length,0);panGeo.addGroup(outside.length,inside.length,1);
    const castMetal=color(0x62566a,{roughness:.55,metalness:.49,roughnessMap:brush});
    const cookingFinish=new T.MeshPhysicalMaterial({color:0x66534e,roughness:.57,metalness:.41,clearcoat:.11,clearcoatRoughness:.46,roughnessMap:brush});
    const pan=mesh(o,panGeo,[castMetal,cookingFinish],0,0,0);pan.name='pan-shell';
    const panLip=ring(o,.229,.0060,color(0xe0baa3,{roughness:.37,metalness:.49}),0,simmer.rim,0);panLip.castShadow=false;
    const baseRing=ring(o,.156,.0026,iron,0,.006,0);baseRing.name='pan-base-ring';baseRing.castShadow=false;
    for(const side of [-1,1]){
      const rivet=round(o,.008,brassEdge,side*.209,.079,side*.023);rivet.scale.x=.5;
      rivet.name='pan-inner-rivet';rivet.castShadow=false;
    }
    const loop=ring(o,.046,.008,copper,-.258,.089,0);loop.scale.set(.82,1.04,1);
    // The ferrule and oval grip share a local axis so the rivets sit in the wood, not above it.
    const grip=group(o,.210,.080,.007);grip.rotation.z=.095;
    function turned(name,profile,mat){
      const geo=new T.LatheGeometry(profile.map(([along,r])=>new T.Vector2(r,along)),32);
      geo.rotateZ(-Math.PI/2);geo.scale(1,.77,1);
      const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i));
      const m=mesh(grip,geo,mat,0,0,0);m.name=name;return m;
    }
    turned('pan-ferrule',[[0,0],[0,.016],[.023,.018],[.054,.018],[.062,.022],[.078,.022],[.080,.019],[.080,0]],copper);
    turned('pan-walnut-grip',[[.077,0],[.077,.018],[.085,.022],[.102,.025],[.134,.024],[.178,.022],
      [.215,.023],[.263,.027],[.285,.027],[.296,.024],[.302,.016],[.304,0]],color(0xc49674,{map:choppingGrain(),roughness:.54}));
    for(const [x,r] of [[.117,.0245],[.259,.0266]])cyl(grip,.0041,.0041,.0017,brassEdge,x,.77*r,0,16).castShadow=false;
  });
  const {surface:liquid,apply:applySoup}=buildSoupSurface(pot,soupMat);
  liquid.name='pot-water';
  const waterJet=buildWaterJet(scene);
  let jugWork=null,tint=0,thermal=freshThermal();
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,5),
    new T.MeshPhysicalMaterial({color:0xf2e4cd,roughness:.26,transparent:true,opacity:.51,depthWrite:false}),28);
  bubbles.name='pan-bubbles';bubbles.frustumCulled=false;pot.add(bubbles);
  const bubblePose=new T.Object3D();
  const oilMat=new T.MeshPhysicalMaterial({color:0xc3a273,roughness:.20,clearcoat:.69,
    clearcoatRoughness:.21,transparent:true,opacity:.27,depthWrite:false});
  const {surface:oilFilm,apply:applyOil}=buildSoupSurface(pot,oilMat,simmer.oil);
  oilFilm.name='pot-oil';
  const sizzle=buildOilSizzle(pot),sizzleSources=[];
  const middleSources={egg:{x:-.015,z:.008,radius:.060},noodles:{x:.022,z:-.018,radius:.080}};
  // The falling stream is temporary; the pool and grains are drawn from the saved totals.
  const vinegarTint=new T.Color(0xd2a363),soyTint=new T.Color(0x61351f),sauceTint=new T.Color();
  const sauceMat=new T.MeshPhysicalMaterial({color:vinegarTint,roughness:.17,clearcoat:.73,
    transparent:true,opacity:.66,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const puddleShape=new T.CircleGeometry(1,54),puddleVertices=puddleShape.attributes.position;
  for(let i=1;i<puddleVertices.count;i++){
    const x=puddleVertices.getX(i),y=puddleVertices.getY(i),a=Math.atan2(y,x);
    const r=1+.042*Math.sin(3*a+.6)+.024*Math.cos(5*a+2);
    puddleVertices.setXY(i,x*r,y*r);
  }
  puddleShape.computeBoundingSphere();
  const saucePool=mesh(pot,puddleShape,sauceMat,0,0,0,false);
  saucePool.name='pot-seasoning-pool';saucePool.rotation.x=-Math.PI/2;saucePool.renderOrder=2;saucePool.visible=false;
  const grainsShape=new T.IcosahedronGeometry(1,0),grainPose=new T.Object3D();
  const potGrains=Object.fromEntries([['salt',0xf1e2d2],['pepper',0x473025]].map(([id,tint])=>{
    const o=new T.InstancedMesh(grainsShape,color(tint,{roughness:.82}),72);
    o.name='pot-'+id+'-grains';o.count=0;o.frustumCulled=false;pot.add(o);return [id,o];
  }));
  const settledSeason={soy:0,vinegar:0,salt:0,pepper:0},sauceBloom=buildSeasoningBloom(pot),sauceImpact={id:'',x:0,z:0};
  function settleSeasoning(state,dt,flow,waterStart,oilShown,blend){
    const airborne=seasoning&&seasoningTime<seasoning.started+218?seasoning.id:null;
    for(const id of Object.keys(settledSeason)){
      const target=id==='salt'?state.salt:state.season[id];
      if(!target)settledSeason[id]=0;
      else if(id!==airborne)settledSeason[id]+=(target-settledSeason[id])*(1-Math.exp(-dt*11));
    }
    const {soy,vinegar,salt,pepper}=settledSeason,amount=soy+vinegar;
    const aqueous=waterStart>0,waterLevel=aqueous?waterStart+amount*.00023*blend:0;
    const dry=simmer.bottom+.0026;
    const level=Math.max(oilShown?simmer.oil+.0014:dry, dry+.00022*amount);
    saucePool.visible=!aqueous&&amount>.04&&!state.served;
    const reach=Math.min(.158,.035*Math.sqrt(amount));
    if(seasoning){sauceImpact.id=seasoning.id;sauceImpact.x=seasoning.at.x-simmer.x;sauceImpact.z=seasoning.at.z-simmer.z;}
    const bloom=sauceBloom.tick({soy,vinegar,impact:seasoning?sauceImpact:null,water:aqueous,level:waterLevel,flow,dt,served:state.served});
    const offset=Math.max(0,.146-reach*.83);
    const shift=Math.min(1,offset/Math.max(.00001,bloom.center.length()));
    const cx=bloom.center.x*shift,cz=bloom.center.y*shift;
    if(saucePool.visible){
      sauceMat.color.copy(vinegarTint).lerp(soyTint,soy/amount);
      sauceMat.opacity=.69+Math.min(.18,soy*.009);
      saucePool.scale.set(reach,reach*(.86+.12*Math.min(1,Math.abs(flow.speed)*.4)),1);
      saucePool.position.x=cx;saucePool.position.z=cz;
      saucePool.position.y=level+.001*Math.sin(seasoningTime*.009)*flow.ripple;
    }
    for(const [id,o] of Object.entries(potGrains)){
      const count=id==='salt'?(aqueous||amount>.75?0:Math.round(salt*5)):Math.round(pepper*8);
      o.count=Math.min(72,count);o.visible=o.count>0&&!state.served;
      if(!o.visible)continue;
      const radius=aqueous?.15:oilShown?.121:.135;
      for(let i=0;i<o.count;i++){
        const angle=i*2.399963+flow.angle*.49,d=radius*Math.sqrt(((i*43+13)%73)/73);
        const x=Math.cos(angle)*d,z=Math.sin(angle)*d;
        const grainLevel=aqueous?waterLevel:Math.hypot(x-cx,z-cz)<reach?level:oilShown?simmer.oil:dry;
        const wave=aqueous?panWave(flow,x,z,simmer.water):0;
        const size=(id==='salt'?.0019:.00145)*(1+(i*11%13)*.046);
        grainPose.position.set(x,grainLevel+wave+.0007,z);
        grainPose.rotation.set(i*.43,i*2.6,i*.78);grainPose.scale.set(size,size*.63,size*.86);
        grainPose.updateMatrix();o.setMatrixAt(i,grainPose.matrix);
      }
      o.instanceMatrix.needsUpdate=true;
    }
    return {soy:Math.max(0,soy-bloom.freshSoy*.88),vinegar:Math.max(0,vinegar-bloom.freshVinegar*.78),waterLevel,level:saucePool.visible?level:0,reach,cx,cz,amount,soyShare:amount>0?soy/amount:0};
  }
  // Keep the short bottles above the pan's rim and outside its picking volume.
  const shelfTop=1.055;
  soft(work,.394,.035,.178,.010,wood,.268,shelfTop-.0175,-2.886);
  soft(work,.383,.012,.012,.003,brassEdge,.268,shelfTop+.003,-2.801).castShadow=false;
  for(const x of [.118,.419])soft(work,.023,.092,.035,.009,copper,x,shelfTop-.063,-2.945);
  const seasoningFlow=buildSeasoningFlow(scene);
  let seasoning=null,seasoningTime=0;
  const bottleSpecs={
    oil:{at:[-.445,.970,-2.875],r:.061,h:.289,tint:0x807741,cap:0xad7f40,
      ink:'#4b4b2b',paper:'#eee4b0',trim:'#a29351',name:'食用油',en:'COOKING OIL',sill:.133},
    soy:{at:[-.145,.967,-2.74],r:.069,h:.232,tint:0x492819,cap:0x843b35,
      ink:'#652d28',paper:'#f0dbb9',trim:'#aa664d',name:'生抽',en:'LIGHT SOY',sill:.102},
    vinegar:{at:[.169,shelfTop,-2.886],r:.056,h:.219,tint:0xa47845,cap:0x86492b,
      ink:'#62422b',paper:'#eddfbc',trim:'#b99166',name:'米醋',en:'RICE VINEGAR',sill:.090},
    pepper:{at:[.365,shelfTop,-2.886],r:.055,h:.152,tint:0x5b4b43,cap:0x383132,
      ink:'#40312a',paper:'#dcd0bd',trim:'#8a7560',name:'黑胡椒',en:'BLACK PEPPER',sill:.077},
    salt:{at:[1.591,.969,-2.28],r:.060,h:.175,tint:0xe7d9ce,cap:0x9c859d,
      ink:'#574059',paper:'#f3ebec',trim:'#a483a5',name:'海盐',en:'SEA SALT',sill:.084}
  };
  for(const [id,spec] of Object.entries(bottleSpecs)){
    const {at,r,h,tint,cap,ink,paper,trim,name,en,sill}=spec;
    const shaker=id==='salt'||id==='pepper',neck=r*(shaker?.80:id==='oil'?.37:.43);
    const hit=id==='oil'?[.19,.34,.17]:id==='salt'?[.16,.25,.16]:[.176,h+.035,.158];
    prop(id,at,hit,o=>{
      const plinth=h*.062,shoulder=shaker?h*.77:id==='oil'?h*.57:h*.62;
      const profile=[[0,0],[r*.80,0],[r*.95,plinth*.34],[r,plinth],[r,shoulder],
        [r*.97,shoulder+.008],[r*.83,h*.75],[neck*1.04,h*.846],[neck,h*.913],[0,h*.913]];
      mesh(o,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),40),
        new T.MeshPhysicalMaterial({color:tint,roughness:id==='salt'?.34:.24,clearcoat:.73,
          clearcoatRoughness:.24}),0,0,0);
      const capMat=color(cap,{metalness:id==='oil'||shaker?.36:.10,roughness:.34});
      const collar=neck*(shaker?1.09:1.12),capY=h*.927;
      cyl(o,collar,collar,.023,capMat,0,capY,0,36);
      ring(o,collar*.989,.0016,capMat,0,capY-.009,0).castShadow=false;
      const flutes=shaker?24:18;
      const grooves=new T.InstancedMesh(new T.BoxGeometry(.0019,.015,.0017),capMat,flutes),groovePose=new T.Object3D();
      for(let i=0;i<flutes;i++){
        const a=i/flutes*Math.PI*2;groovePose.position.set(Math.sin(a)*collar,capY,Math.cos(a)*collar);groovePose.rotation.y=a;
        groovePose.updateMatrix();grooves.setMatrixAt(i,groovePose.matrix);
      }grooves.receiveShadow=true;o.add(grooves);
      const mouthY=capY+(shaker?.014:id==='oil'?.041:.026);
      if(shaker){
        cyl(o,collar*.99,collar,.005,capMat,0,mouthY-.002,0,36);
        for(let i=0,n=id==='salt'?7:5;i<n;i++){
          const a=i*Math.PI*2/(n-1),d=i===0?0:collar*.49;
          const radius=id==='salt'?.0025:.0031;
          cyl(o,radius,radius,.0009,iron,d*Math.cos(a),mouthY+.001,d*Math.sin(a),12).castShadow=false;
        }
      }else{
        const spout=neck*(id==='oil'?.46:.59);
        cyl(o,spout*.90,neck*.85,mouthY-capY-.009,id==='oil'?brassEdge:capMat,0,(mouthY+capY+.009)*.5,0,28);
        ring(o,spout*.84,.002,id==='oil'?brassEdge:capMat,0,mouthY,0).castShadow=false;
        cyl(o,spout*.71,spout*.71,.0009,iron,0,mouthY-.001,0,24).castShadow=false;
      }
      const nozzle=group(o,0,mouthY+.001,0);nozzle.name='seasoning-mouth-'+id;
      const map=paint(384,256,(ctx,w,H)=>{
        ctx.fillStyle=paper;ctx.fillRect(0,0,w,H);
        ctx.strokeStyle=trim;ctx.lineWidth=3;ctx.strokeRect(10,10,w-20,H-20);
        ctx.strokeStyle=trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(48,59);ctx.lineTo(w-48,59);ctx.stroke();
        ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='600 21px Georgia, serif';ctx.fillText('LITTLE KITCHEN',w/2,37);
        ctx.font='700 83px "Microsoft YaHei",sans-serif';ctx.fillText(name,w/2,124);
        ctx.font='600 25px Georgia, serif';ctx.fillText(en,w/2,190);
        ctx.fillStyle=trim;ctx.fillRect(w*.35,219,w*.30,4);
      });
      const labelArc=id==='oil'?1.98:1.78;
      mesh(o,new T.CylinderGeometry(r+.0012,r+.0012,shaker?.070:.085,22,1,true,-labelArc/2,labelArc),
        color(0xffffff,{map,roughness:.79}),0,sill,0,false);
      ring(o,r*.974,.0019,color(tint,{roughness:.32}),0,plinth+.004,0).castShadow=false;
    });
  }
  const diced=group(pot,0,.15,0),cooked=group(pot,0,0,0),eggInPot=group(cooked,0,.148,0);
  const panEgg=buildEggContents(eggInPot);
  panEgg.raw.name='pot-egg-raw';panEgg.cooked.name='pot-egg-cooked';
  const veggieOffsets=[[-.068,.058],[.066,.028],[.011,-.090],[-.059,-.069],[.069,-.052],[.006,.066],[.012,.004],[.001,-.025]];
  const veggieLayer=parent=>Object.fromEntries(panAddIns.map((id,i)=>{
    const [x,z]=veggieOffsets[i],g=group(parent,x,0,z);g.scale.setScalar(.71);
    g.name="meal-food-"+id;buildVegetable(id,g,false);g.visible=false;return [id,g];
  }));
  const veggiesInPot=veggieLayer(cooked);
  const noodlesInPot=group(cooked,0,0,0);noodlesInPot.name='pot-noodles';
  strands(noodlesInPot,.153,.007,dough.clone());
  const eggAction=group(scene,0,0,0),spill=group(eggAction,0,0,0),splitting=group(eggAction,0,0,0);
  const eggDrop=buildEggContents(spill,.72);eggDrop.cooked.visible=false;
  const [shellLeft,shellRight]=buildEggShells(splitting);
  eggAction.name='egg-crack';splitting.name='egg-shell-split';eggAction.visible=false;let crack=null;
  const spoon=prop('spoon',[1.37,1.014,-2.11],[.34,.10,.18],o=>{
    soft(o,.211,.023,.024,.008,color(0x684939,{roughness:.65}),-.035,.023,0);
    cyl(o,.0045,.0045,.002,brassEdge,-.096,.036,0,12);
    cyl(o,.0045,.0045,.002,brassEdge,-.014,.036,0,12);
    const face=roundedBoard(.110,.074,.012);
    for(const y of [-.020,0,.020]){
      const hole=new T.Path();hole.absellipse(.004,y,.027,.0035,0,Math.PI*2,true,0);face.holes.push(hole);
    }
    const blade=new T.ExtrudeGeometry(face,{depth:.0028,bevelSize:.0008,bevelThickness:.0006,bevelSegments:2,curveSegments:8});
    blade.rotateX(-Math.PI/2);
    const vp=blade.attributes.position;for(let i=0;i<vp.count;i++){
      const x=vp.getX(i),z=vp.getZ(i);vp.setY(i,vp.getY(i)+.0034*(z/.037)**2-.060*x);
    }blade.computeVertexNormals();mesh(o,blade,color(0xa9a2a2,{metalness:.58,roughness:.32,roughnessMap:brush}),.115,.017,0);
    lineTube(o,[[.050,.022,0],[.067,.021,0],[.083,.018,0]],.005,iron);

  });
  const trace=new T.BufferGeometry();
  const tracePoints=new T.Float32BufferAttribute(new Float32Array((MAX_POINTS+1)*3),3);
  trace.setAttribute('position',tracePoints);
  const guide=new T.Line(trace,new T.LineBasicMaterial({color:0xffe3a9,transparent:true,opacity:.86,depthTest:false}));
  guide.frustumCulled=false;guide.visible=false;guide.renderOrder=6;scene.add(guide);
  const guideEnd=round(scene,.006,basic(0xffe5a1,{depthTest:false}),0,0,0,false);
  guideEnd.visible=false;guideEnd.renderOrder=7;
  let kitchenCeramic;
  const bowl=prop('bowl',[-.185,.949,-2.14],[.48,.22,.46],o=>{kitchenCeramic=dish(o,porcelain,0,0,0,1.17);});
  const dryDisplay=group(bowl,0,0,0);dryDisplay.scale.setScalar(1.17);dryDisplay.visible=false;
  let dryRecipeState=null,dryRecipeKey='';
  const bowlHome=V(-.185,.949,-2.14),bowlTable=V(.99,.852,.27);
  targets.set('serve-counter',box(scene,.48,.12,.41,clear,bowlHome.x,.997,bowlHome.z,false));
  const served=group(bowl,0,0,0);
  const platedVeg=veggieLayer(served);
  for(const g of Object.values(platedVeg))g.position.y=.119;
  const dressBowl=surfaceSeasoning(served,.160,.122);
  const platedBroth=cyl(served,.174,.15,.016,soupMat,0,.114,0);
  const platedNoodles=group(served,0,0,0),platedSlices=group(served,0,0,0),platedEgg=group(served,0,0,0);
  strands(platedNoodles,.151,.129,dough.clone());
  platedEgg.position.y=.121;
  const servedEgg=buildEggContents(platedEgg,.85);
  diced.name='pan-cut-pieces';platedSlices.name='bowl-cut-pieces';
  platedSlices.position.y=.120;
  const floorCut=group(scene,0,0,0);
  const pieces=buildCutSurfaces(cutPieces,diced,platedSlices,floorCut);
  function setSharedDishes(mine,incoming){
    for(const [name,meal] of Object.entries({mine,incoming})){
      const g=sharedBowls[name];if(g.userData.meal===meal)continue;
      const recipe=meal?JSON.stringify([meal.dish,meal.food,meal.visual]):null;
      g.userData.meal=meal;
      if(g.userData.recipe===recipe)continue;
      if(g.children.length)emptyMealModel(g);
      g.userData.recipe=recipe;g.visible=!!meal;if(meal)buildRoomMeal(g,meal);
    }
  }

  const vapour=paint(64,64,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(w*.5,h*.55,1,w*.5,h*.5,w*.49);
    g.addColorStop(0,'#fff5e8b5');g.addColorStop(.5,'#fff5e85f');g.addColorStop(1,'#fff5e800');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const steam=Array.from({length:8},(_,i)=>{
    const a=new T.Sprite(new T.SpriteMaterial({map:vapour,transparent:true,depthWrite:false,opacity:0}));
    a.scale.setScalar(.14+i*.01);scene.add(a);return a;
  });
  const beam=new T.DirectionalLight(0xffe0bc,2.38);
  beam.position.set(-1.35,3.02,-.64);beam.target.position.set(.47,.82,-2.28);
  beam.castShadow=true;beam.shadow.mapSize.set(1024,1024);
  beam.shadow.camera.left=-3.4;beam.shadow.camera.right=3.4;beam.shadow.camera.top=3.1;beam.shadow.camera.bottom=-3.1;
  beam.shadow.camera.far=10;beam.shadow.camera.updateProjectionMatrix();beam.shadow.bias=-.00045;beam.shadow.normalBias=.02;beam.shadow.radius=2.2;
  const fill=new T.DirectionalLight(0xe7d8ff,.8);fill.position.set(2.8,2.8,2.4);
  scene.add(new T.HemisphereLight(0xfff1e2,0x83716a,.88),beam,beam.target,fill);
  const bulb=new T.PointLight(0xffd8a6,8.6,5,2);bulb.position.set(.8,2.31,-.80);scene.add(bulb);
  let motion=null,drag=null,registered=[];
  const falls=new Map();
  const forgetCopy=node=>{if(node){scene.remove(node);if(node.userData.ownsGeometry)node.geometry.dispose();}};
  const destinations={
    tomato:[-1.16,1.014,-2.29],egg:[-.69,1.015,-2.06],noodles:[-.099,.969,-2.20],
    chili:[-.793,.971,-2.50],mushroom:[-.49,.970,-2.19],scallion:[-.345,.969,-2.01],
    shrimp:[-.78,.971,-2.74],tofu:[-.61,.971,-2.73],corn:[-.95,.971,-2.62],peas:[-.97,.971,-2.76],salmon:[-.57,.971,-2.45]
  };
  // Four shallow rows: even the highest food sits below a standing player's eyes.
  const fridgePos={tofu:[-2.78,1.443,-2.168],shrimp:[-2.30,1.443,-2.181],salmon:[-2.54,1.718,-2.398],
    tomato:[-2.73,1.143,-2.205],egg:[-2.48,1.143,-2.205],chili:[-2.26,1.143,-2.205],
    mushroom:[-2.75,.843,-2.215],corn:[-2.51,.843,-2.20],peas:[-2.275,.843,-2.20],
    noodles:[-2.69,.523,-2.22],scallion:[-2.36,.523,-2.22]};
  const packs={},packHits={},basket=color(0xc8b395),paper=color(0xece3cb),mint=color(0xa4c9b6);
  const film=new T.MeshPhysicalMaterial({color:0xe6f8ef,roughness:.19,transparent:true,opacity:.16,depthWrite:false});
  const packSpec={tofu:[.225,.195,.076,'嫩豆腐',0x708c74],shrimp:[.218,.195,.074,'虾仁',0xbe796d],salmon:[.202,.171,.069,'三文鱼柳',0xce835e],
    tomato:[.237,.191,.036,'番茄',0xa96c5d],egg:[.148,.164,.048,'鲜鸡蛋',0xab9166],
    chili:[.184,.168,.045,'小米辣',0xac6852],mushroom:[.194,.196,.06,'鲜香菇',0x906e56],
    corn:[.192,.168,.061,'玉米粒',0xc69946],peas:[.195,.168,.061,'青豆',0x709264],
    noodles:[.303,.218,.065,'鲜面条',0xb69a58],scallion:[.168,.274,.041,'小葱',0x82a181]};
  for(const [id,[w,d,h,title,tint]] of Object.entries(packSpec)){
    const [x,y,z]=fridgePos[id],g=group(scene,x,y-.017,z);packs[id]=g;g.name='fridge-pack-'+id;
    const labelHit=box(g,Math.min(w*.86,.152),.046,.007,clear,0,.019,d/2+.005,false);labelHit.userData.pantryId=id;packHits[id]=labelHit;
    const sealed=['tofu','shrimp','corn','peas','noodles','salmon'].includes(id),rim=sealed?mint:basket;
    soft(g,w,.021,d,.008,sealed?paper:basket,0,.002,0);
    for(const side of [-1,1]){
      box(g,.007,h,d,sealed?film:rim,side*(w-.007)/2,h/2,0);
      box(g,.009,.006,d,rim,side*w/2,h,0);
      box(g,w,h,.006,sealed?film:paper,0,h/2,side*(d-.006)/2);
      box(g,w,.005,.009,rim,0,h,side*d/2);
    }
    if(sealed){
      const seal=new T.PlaneGeometry(w-.010,d-.008,14,10);seal.rotateX(-Math.PI/2);
      const v=seal.attributes.position;
      for(let i=0;i<v.count;i++){
        const u=v.getX(i)/(w-.010)+.5,t=v.getZ(i)/(d-.008)+.5,span=Math.sin(Math.PI*u)*Math.sin(Math.PI*t);
        v.setY(i,span*(.0018+.0012*Math.sin(11*u+8*t))+.0010*span*Math.sin(24*(u-t)));
      }
      seal.computeVertexNormals();mesh(g,seal,film,0,h+.002,0,false).name='pantry-seal';
    }
    const tex=paint(256,72,(ctx,W,H)=>{ctx.fillStyle='#fff6df';ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#'+tint.toString(16).padStart(6,'0');ctx.fillRect(0,0,15,H);
      ctx.fillStyle='#483d38';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 44px sans-serif';ctx.fillText(title,W/2,H/2);});
    tex.colorSpace=T.SRGBColorSpace;
    mesh(g,new T.PlaneGeometry(Math.min(w*.86,.152),.044),basic(0xffffff,{map:tex}),0,.019,d/2+.005,false);
  }
  const toolHomes=new Map(tools.map(id=>[id,props.get(id).position.clone()]));
  const toolFloorY=id=>id==='knife'?.057:id==='spoon'?.013:id==='shells'?.018:.004;
  function startCrack(target){
    if(crack)return;
    const center=target==='pot'?V(simmer.x,simmer.base+simmer.rim-.012,simmer.z):V(-.63,1.082,-2.31);
    const whole=visualCopy('egg',true);
    crack={target,center,whole,t:0};eggAction.visible=true;
  }
  function clearCrack(){
    if(crack?.whole)forgetCopy(crack.whole);
    crack=null;eggAction.visible=false;
  }
  function tickCrack(dt){
    if(!crack)return;
    const {center,whole}=crack,t=crack.t;
    crack.t+=dt;
    if(t>=.88){clearCrack();return;}
    if(whole){
      whole.visible=t<.24;
      whole.position.copy(center);
      whole.position.x+=.115*(1-Math.min(1,t/.24));
      whole.position.y+=.05+.055*Math.cos(t/.24*Math.PI);
      whole.rotation.z=-.44+t*1.2;
    }
    const open=Math.max(0,Math.min(1,(t-.24)/.38));
    eggAction.position.copy(center);
    splitting.visible=t>=.24;
    shellLeft.position.set(-.025-.057*open,.070+.020*open,0);
    shellRight.position.set(.025+.058*open,.070+.016*open,0);
    shellLeft.rotation.set(-.7,0,.87+1.4*open);
    shellRight.rotation.set(.7,0,-.87-1.4*open);
    spill.visible=t>=.29&&t<.68;
    spill.position.set(.013,.079-.49*Math.max(0,t-.29)**1.45,0);
    spill.scale.y=.8+open*.32;
  }
  function jugPose(kind,progress){
    jugWork={kind,progress};
    if(kind==='fill')dragTo('jug',V(2.14,.857,-2.585),0,0);
    else dragTo('jug',V(simmer.x-.237,simmer.y+.288,simmer.z),0,-1.64);
  }
  function stopJug(){jugWork=null;waterJet.hide();cancelDrag();}
  const bodies=new Map(),spoonPressure=new Map();
  function placeBody(b){
    const o=b.node,p=b.frame;if(!o)return;o.position.x=p?(b.x-p.position.x)/p.scale.x:b.x;o.position.z=p?(b.z-p.position.z)/p.scale.z:b.z;o.rotation.y=b.angle+b.turn;if(b.rollX!==undefined){o.rotation.x=b.rollX;o.rotation.z=b.rollZ;}
  }
  function moveFood(node,key,kind,dt,flow,wet,frame=null){
    let b=bodies.get(key);const home=node.userData.panHome||=[node.position.x,node.position.z,node.rotation.y];
    if(!b){
      const radius=frame?.007:node.userData.foodPiece?Math.min(.037,Math.max(.009,Math.sqrt(node.userData.area||.002)*.24)):kind==='tomato'?.035:.026;
      b={x:frame?frame.position.x+home[0]*frame.scale.x:home[0],z:frame?frame.position.z+home[1]*frame.scale.z:home[1],
        vx:0,vz:0,turn:0,angle:home[2],kind,radius};bodies.set(key,b);
    }
    b.frame=frame;b.node=node;moveMorsel(b,flow,wet,dt);placeBody(b);
  }
  function update(state,now,delta,reducedMotion,flow){
    const {spots}=state,contents=vesselContents(state);
    const dt=Math.min(.06,Math.max(0,delta));tickCrack(dt);
    const hasFood=contents.tomato||contents.egg||contents.noodles||panAddIns.some(id=>contents[id]);
    stepThermal(thermal,{heat:state.served?0:state.heat,water:contents.water,oil:contents.oil,food:hasFood},dt);
    for(const n of ['knife','mix','jug','pot','spoon','salt','bowl'])props.get(n).visible=true;
    for(const [id,home] of toolHomes){
      const o=props.get(id),at=state.floor[id];o.visible=true;
      if(at)o.position.set(at[0],toolFloorY(id),at[1]);
      else o.position.copy(home);
    }
    const shellOnFloor=state.shells==='floor',shellSpot=state.floor.shells;
    looseShells.position.set(shellOnFloor?shellSpot[0]:-.42,shellOnFloor?toolFloorY('shells'):1.016,shellOnFloor?shellSpot[1]:-2.60);
    looseShells.visible=(shellOnFloor||state.shells==='counter')&&!crack;
    shellDishMesh.visible=state.shells==='counter'||!!crack;
    const throwing=Array.from(falls.values()).some(f=>f.target==='bin');
    bin.userData.isOpen=throwing;
    binLid.rotation.x=T.MathUtils.lerp(binLid.rotation.x,throwing?-1.12:0,Math.min(1,dt*13));
    props.get('jug').getObjectByName('jugWater').visible=state.jugFull;
    const filling=jugWork?.kind==='fill',pouring=jugWork?.kind==='pour';
    const phase=jugWork?.progress||0;
    const volume=T.MathUtils.clamp((phase-.08)/.79,0,1);
    const edge=jugWork?Math.min(1,phase*9,(1-phase)*8):0;
    tapLever.rotation.y=T.MathUtils.lerp(tapLever.rotation.y,filling?.67:0,Math.min(1,dt*16));
    const waterInHand=drag?.getObjectByName('jugWater');
    if(waterInHand){
      waterInHand.visible=filling?volume>.035:pouring?volume<.97:state.jugFull;
      waterInHand.position.y=filling?.052+.122*volume:pouring?.175-.117*volume:.177;
      const filmRadius=filling?.93+.07*volume:pouring?1-.073*volume:1;
      waterInHand.scale.set(filmRadius,1,filmRadius);
    }
    const fullWaterY=simmer.base+simmer.water;
    const bottomY=fullWaterY-(1-volume)*.050;
    if(filling)waterJet.tick(V(2.14,1.203,-2.59),V(2.14,.907+.125*volume,-2.585),now/1000,edge,false);
    else if(pouring){
      waterJet.tick(V(simmer.x-.014,simmer.y+.270,simmer.z),V(simmer.x,bottomY,simmer.z),now/1000,edge,true);
      flow.x=0;flow.z=0;flow.ripple=Math.max(flow.ripple,edge*.42);
      flow.rippleAge=(now*.001)%1;
    }else waterJet.hide();
    const priorHinge=hinge.rotation.y;
    hinge.rotation.y=T.MathUtils.lerp(hinge.rotation.y,state.open?-1.53:0,reducedMotion ? 1 : 1-Math.exp(-delta*10));
    // Keep shelves back until the hinged door clears their path, then slide them out on rails.
    fridgeLight.intensity=.64*T.MathUtils.smoothstep(-hinge.rotation.y,.025,.52);
    const rail=T.MathUtils.smoothstep(-hinge.rotation.y,.95,1.50)*.237;
    runners.position.z=rail;
    for(const [n,g] of Object.entries({tomato:tomatoProp,egg:eggProp,noodles:noodlesProp,...veggieProps})){
      if(spots[n]==='floor'){
        const [x,z]=state.floor[n];g.position.set(x,n==='egg'?.006:.003,z);
      }else g.position.fromArray(spots[n]==='fridge'?fridgePos[n]:spots[n]==='board'?boardHomes[n]:destinations[n]);
      packs[n].position.z=fridgePos[n][2]+rail;
      if(spots[n]==='fridge')g.position.z+=rail;
      packs[n].visible=state.open&&spots[n]==='fridge'&&drag?.userData.kitchenDrag!==n;
      g.visible=spots[n]==='fridge' ? state.open : !['mix','pot','bin','eaten'].includes(spots[n]);
    }
    const board=boardParts(state),potContents=potParts(state);
    const wet=!!contents.water;
    const heatFood=(id,kind,thin=1)=>{
      if(state.served)return state.cook[id]||[0,0];
      const pair=state.cook[id]||=[0,0];if(!falls.has(id)&&!(kind==='egg'&&crack)&&dt>0)warmPortion(pair,kind,thermal.temperature,wet,dt,thin);
      return pair;
    };
    const changedCuts=pieces.update(state,board,potContents,floorParts(state));
    if(changedCuts){
      for(const id of registered){targets.delete(id);props.delete(id);}
      registered=[];
      for(const [id,object] of pieces.boardObjects){
        targets.set(id,object);props.set(id,object);registered.push(id);
      }
    }
    for(const object of pieces.boardObjects.values())object.visible=true;
    cutPieces.visible=board.length>0;
    for(const id of cuttable) for(const mesh of prepMeshes[id])
      mesh.visible=spots[id]!=='board'||!cutsFor(state,id).length;
    beaten.visible=spots.egg==='mix'&&(!crack||crack.t>.68);
    const preview=pouring&&volume>.025;
    liquid.visible=(contents.water||preview)&&!state.served;
    const waterStart=preview?simmer.water+bottomY-fullWaterY:simmer.water;
    liquid.scale.set(preview?.57+.43*volume:1,1,preview?.57+.43*volume:1);
    diced.visible=(contents.tomato||potContents.length>0)&&!state.served;
    const changing=contents.water&&thermal.temperature>47&&(contents.tomato||contents.egg||panAddIns.some(id=>contents[id]));
    tint=T.MathUtils.lerp(tint,changing?1:0,dt*(changing?.56:2.5));
    oilFilm.visible=state.oil>0&&!state.water&&!state.served;
    const amount=T.MathUtils.clamp(state.oil/45,0,1);
    const filmed=.40+.57*Math.sqrt(amount);oilFilm.scale.set(filmed,1,filmed);
    oilMat.opacity=.15+.18*Math.sqrt(amount);
    const sauce=settleSeasoning(state,dt,flow,liquid.visible?waterStart:0,oilFilm.visible,preview?volume:1);
    function glazeFor(id,kind,node,portion=false){
      if(!glazeFoods.includes(kind))return null;
      if(!state.served&&!contents.water&&saucePool.visible&&node.visible){
        const d=Math.hypot(node.position.x-sauce.cx,node.position.z-sauce.cz);
        const depth=Math.min(1,sauce.amount/3.5),extent=portion?T.MathUtils.clamp(Math.sqrt(node.userData.area||0)*.26,.010,.021):.030;
        const contact=depth*(1-T.MathUtils.smoothstep(d,Math.max(.003,sauce.reach*.44),sauce.reach+extent));
        if(contact>.015)(state.glaze||={})[id]=coatSurface(state.glaze?.[id],contact,sauce.soyShare,dt,kind);
      }
      return state.glaze?.[id];
    }
    const {waterLevel}=sauce;
    liquid.position.y=liquid.visible?waterLevel-simmer.water:0;
    soupMat.color.copy(clearTint).lerp(contents.tomato||contents.chili?tomatoTint:eggTint,tint*.86);
    if(sauce.vinegar+sauce.soy>0){
      sauceTint.copy(vinegarTint).lerp(soyTint,sauce.soy/(sauce.vinegar+sauce.soy));
      soupMat.color.lerp(sauceTint,Math.min(.64,sauce.vinegar*.009+sauce.soy*.019));
    }
    soupMat.opacity=preview?.21+.25*volume:.46+tint*.32;
    const foodBed=liquid.visible?waterLevel:oilFilm.visible?simmer.oil:simmer.bottom+.004;
    diced.position.y=foodBed-.0005;
    tickSeasoning(now,dt,Math.max(foodBed,sauce.level),liquid.visible||oilFilm.visible||saucePool.visible,flow);
    cooked.visible=!state.served;
    noodlesInPot.visible=contents.noodles;noodlesInPot.position.y=foodBed;
    for(const id of panAddIns){
      const g=veggiesInPot[id];g.visible=spots[id]==='pot'&&!falls.has(id);
      g.position.y=foodBed+(state.hot?.003*Math.sin(now*.016):0);
      platedVeg[id].visible=spots[id]==='pot';
      if(spots[id]==='pot'){const pair=heatFood(id,id);foodLook(state.served?platedVeg[id]:g,id,pair,glazeFor(id,id,g));
        if(!state.served){
          if(id==='corn'||id==='peas')g.children.forEach((grain,i)=>moveFood(grain,id+i,id,dt,flow,wet,g));
          else moveFood(g,id,id,dt,flow,wet);
        }}
    }
    const eggReady=contents.egg&&(!crack||crack.t>.68)&&motion?.verb!=='mix';
    eggInPot.visible=eggReady;
    if(contents.egg){const pair=heatFood('egg','egg');eggLook(panEgg,pair,state.stirred>.06||wet,wet);eggLook(servedEgg,pair,state.stirred>.06||wet,wet);}
    eggInPot.position.y=foodBed+.008;
    if(contents.noodles){const pair=heatFood('noodles','noodles');foodLook(noodlesInPot,'noodles',pair);foodLook(platedNoodles,'noodles',pair);}
    if(liquid.visible)applySoup(flow);if(oilFilm.visible)applyOil(flow);
    const heatedFish=new Set();
    for(const o of (state.served?platedSlices:diced).children){
      const kind=o.userData.portionKind,id=o.userData.foodPiece||kind;if(!kind)continue;
      const thin=o.userData.foodPiece?Math.min(.94,.44+Math.sqrt(o.userData.area||.005)*3.7):1;
      const cookedFrom=o.userData.cookFrom;
      const pair=cookedFrom&&heatedFish.has(cookedFrom)?state.cook[cookedFrom]:heatFood(cookedFrom||id,kind,thin);
      if(cookedFrom)heatedFish.add(cookedFrom);
      foodLook(o,kind,pair,cookedFrom?state.glaze?.[cookedFrom]:glazeFor(id,kind,o,true));
      if(!state.served&&!wet&&kind==='salmon'&&!cookedFrom&&!state.fishFlakes?.includes(id)){
        const level=flakePressure(spoonPressure.get(id)||0,pair[0],flow,Math.hypot(o.position.x-flow.x,o.position.z-flow.z),dt);
        spoonPressure.set(id,level);
        if(level>=1){
          const raw=potContents.find(p=>p.id===id);
          if(raw&&fishFlakeParts(raw).length===2){
            state.fishFlakes=[...(state.fishFlakes||[]),id];
            const body=bodies.get(id);
            if(body)for(const j of [0,1]){
              const side=j===0?1:-1,span=.011*side;
              const offset=dir=>span*dir;
              bodies.set(id+'~'+j,{...body,node:null,x:body.x+offset(.57),z:body.z-offset(.82),vx:body.vx+span*8,vz:body.vz-span*7,radius:body.radius*.73});
            }
            bodies.delete(id);spoonPressure.delete(id);continue;
          }
          spoonPressure.set(id,0);
        }
      }
      if(!state.served){moveFood(o,id,kind,dt,flow,wet);o.position.y=panWave(flow,o.position.x,o.position.z,foodBed)+.002;
        o.rotation.z=(wet?.13:.045)*flow.ripple*Math.sin(flow.angle+(o.userData.floatPhase||0));}
    }
    if(!state.served&&bodies.size>1){
      separateMorsels(bodies.values());
      for(const b of bodies.values())placeBody(b);
    }
    const plated=state.served;
    sizzleSources.length=0;
    if(!plated&&oilFilm.visible){
      for(const body of bodies.values()){
        // Any detached or replaced piece is no longer a source.
        if(sizzleSources.length>=12)break;
        const n=body.node;
        if(n?.parent&&n.visible&&n.parent.visible&&(!body.frame||body.frame.parent?.visible))
          {body.sizzleRadius=body.kind==='salmon'&&!n.userData.foodPiece?Math.max(.045,body.radius):body.radius;sizzleSources.push(body);}
      }
      if(eggReady)sizzleSources.push(middleSources.egg);
      if(noodlesInPot.visible)sizzleSources.push(middleSources.noodles);
    }
    sizzle.tick({seconds:now*.001,dt,temperature:thermal.temperature,oiled:oilFilm.visible,wet,served:plated,
      sources:sizzleSources,level:foodBed,agitation:flow.brush?Math.hypot(flow.dx,flow.dz):0,reducedMotion});
    if(plated&&state.bowlSpot==='floor'&&state.floor.bowl)bowl.position.set(state.floor.bowl[0],.01,state.floor.bowl[1]);
    else bowl.position.copy(plated&&state.bowlSpot==='table'?bowlTable:bowlHome);
    const dryPlated=plated&&dishType(state)==='kitchen-fry';
    if(dryRecipeState!==state){
      dryRecipeState=state;
      const recipe=dryPlated?{dish:'kitchen-fry',food:mealFoodIds(state),visual:mealVisual(state)}:null;
      const key=recipe?JSON.stringify(recipe):'';
      if(key!==dryRecipeKey){emptyMealModel(dryDisplay);dryRecipeKey=key;if(recipe)buildRoomMeal(dryDisplay,recipe);}
    }
    kitchenCeramic.visible=!dryPlated;dryDisplay.visible=dryPlated;served.visible=plated&&!dryPlated;
    heat.material.opacity=state.hot&&!plated?.14+state.heat*.15+.057*Math.sin(now*.008):0;
    needle.rotation.y=T.MathUtils.lerp(needle.rotation.y,state.heat*.58,Math.min(1,dt*13));
    bubbles.visible=contents.water&&!plated&&thermal.boil>.09;
    if(bubbles.visible){
      const count=Math.ceil(bubbles.count*thermal.boil);
      for(let i=0;i<bubbles.count;i++){
        const s=now*(.00067+(i%7)*.00009)+i*.618,u=s-Math.floor(s),a=i*2.39996;
        const r=.016+.129*Math.sqrt((i*.672137)%1);
        bubblePose.position.set(r*Math.cos(a),waterLevel-.008+u*.019,r*Math.sin(a));
        const size=i<count?(.002+.006*Math.sin(u*Math.PI))*thermal.boil:0;
        bubblePose.scale.set(size,size*(.75+.35*u),size);
        bubblePose.updateMatrix();bubbles.setMatrixAt(i,bubblePose.matrix);
      }
      bubbles.instanceMatrix.needsUpdate=true;
    }
    pilot.material.color.setHex(state.hot?0xf09a6b:0x623f43);
    platedBroth.visible=contents.water; if(plated){
      dressBowl({...state.season,oil:state.oil},contents.water);
      const floor=contents.water?.119:.058;platedEgg.position.y=floor;platedSlices.position.y=floor;
      platedNoodles.position.y=contents.water?0:-.061;
      for(const id of panAddIns)platedVeg[id].position.y=floor;
    }
    platedNoodles.visible=contents.noodles;platedEgg.visible=contents.egg;platedSlices.visible=contents.tomato||potContents.length>0;
    const steamOpacity=plated?Math.min(.26,thermal.steam):thermal.steam*(wet?1:.83);
    for(const [i,s] of steam.entries()){
      const t=reducedMotion ? i/steam.length : (now*.00048+i*.153)%1;
      const origin=plated?bowl.position:pot.position;
      s.visible=steamOpacity>.023;
      const activeSource=!plated&&!wet&&sizzleSources.length?sizzleSources[i%sizzleSources.length]:null;
      const dx=(activeSource?.x||0)*(.82-.25*t),dz=(activeSource?.z||0)*(.82-.25*t);
      s.position.set(origin.x+dx+Math.sin(i+t*5)*(.025+.062*t),origin.y+(activeSource?.11:.21)+t*.43,origin.z+dz+Math.cos(i+t*4)*.053);
      s.material.opacity=Math.sin(t*Math.PI)*.35*steamOpacity;
      s.scale.set(.10+t*.15,.14+t*.18,1);
    }
    if(motion){
      const f=Math.min(1,(now-motion.start)/400), src=motion.mesh;
      src.position.lerpVectors(motion.from,motion.to,f);
      src.position.y+=Math.sin(Math.PI*f)*.19;
      src.rotation.z=motion.verb==='knife' ? -.40+Math.sin(f*Math.PI)*.60 : Math.sin(f*Math.PI)*1.02;
      if(f>=1){forgetCopy(src);motion=null;}
      else if(props.has(motion.verb))props.get(motion.verb).visible=false;
    }
    const wasFalling=falls.size>0;
    for(const [id,fall] of falls){
      const time=fall.elapsed;
      fall.elapsed+=T.MathUtils.clamp(delta,0,.08);
      if(time>=fall.path.end){
        if(fall.target==='pot'&&(state.water||state.oil>0)){
          flow.x=fall.to.x-simmer.x;flow.z=fall.to.z-simmer.z;flow.rippleAge=0;
          const volume=({tofu:.95,tomato:1,peas:.35,corn:.4,scallion:.33,shrimp:.60})[id]??.56;
          flow.ripple=Math.max(flow.ripple,Math.min(1,volume*Math.sqrt((fall.from.y-fall.to.y)/.43))*(state.water?1:.45));
        }
        forgetCopy(fall.mesh);falls.delete(id);continue;
      }
      const t=Math.min(1,time/Math.max(.016,fall.path.impact));
      fall.mesh.position.lerpVectors(fall.from,fall.to,t);
      fall.mesh.position.y=fall.to.y+fall.path.sample(time);
      const turn=id==='bowl'?.11:fall.target==='floor'?.68:.33;
      fall.mesh.rotation.set((id==='knife'?-Math.PI/2:0)+Math.sin(t*Math.PI)*turn,turn*Math.sin(t*Math.PI),turn*Math.sin(2*t*Math.PI));
      if(props.has(id))props.get(id).visible=false;
      if(fall.target==='pot'){
        if(id==='noodles') noodlesInPot.visible=false;else if(veggiesInPot[id])veggiesInPot[id].visible=false;
      }
    }
    if(!state.served){
      diced.children.forEach(o=>{o.visible=!falls.has(o.userData.foodPiece|| (o.userData.wholeTomato?'tomato':null));});
    }
    if(plated&&['desk','carried'].includes(state.bowlSpot))bowl.visible=false;
    if(drag?.userData.kitchenDrag&&props.has(drag.userData.kitchenDrag))props.get(drag.userData.kitchenDrag).visible=false;
    return changedCuts || Math.abs(priorHinge-hinge.rotation.y)>.012 || !!motion || wasFalling || !!crack || !!jugWork || !!throwing;
  }
  function visualCopy(id,temporaryGeometry=false){
    const g=props.get(id);if(!g)return null;
    const o=g.clone(true);o.visible=true;
    if(temporaryGeometry&&isPiece(id)){o.geometry=o.geometry.clone();o.userData.ownsGeometry=true;}
    scene.add(o);return o;
  }
  function cancelDrag(){if(drag){forgetCopy(drag);drag=null;}guide.visible=false;guideEnd.visible=false;endSeasoning(0,true);}
  function bladeLine(path,pending=false){
    const points=path.slice(0,MAX_POINTS);
    points.forEach((p,i)=>tracePoints.setXYZ(i,p.x,p.y+.049,p.z));
    trace.setDrawRange(0,points.length);tracePoints.needsUpdate=true;guide.visible=points.length>1;
    guide.material.opacity=pending?.55:.86;guideEnd.visible=pending&&guide.visible;
    if(guideEnd.visible){guideEnd.position.copy(points.at(-1));guideEnd.position.y+=.049;}
  }
  function dragTo(id,point,angle=null,tilt=0){
    if(drag&&drag.userData.kitchenDrag!==id){forgetCopy(drag);drag=null;}
    if(!drag){drag=visualCopy(id);if(drag)drag.userData.kitchenDrag=id;}
    if(drag){
      drag.userData.aim=true;drag.scale.setScalar(1);
      drag.position.copy(point);drag.position.y+=angle===null?.05:0;
      if(angle!==null){
        drag.rotation.set(0,-angle,tilt,'YXZ');
        const [tipX,tipY]=id==='spoon'?[.114,.022]:id==='knife'?[.090,.009]:[0,0];
        const along=tipX*Math.cos(tilt)-tipY*Math.sin(tilt);
        drag.position.x-=Math.cos(angle)*along;drag.position.z-=Math.sin(angle)*along;
        drag.position.y-=tipX*Math.sin(tilt)+tipY*Math.cos(tilt);
      }
    }
  }
  const hand=V(),handRotation=new T.Quaternion(),pourRotation=new T.Quaternion(),scratchRotation=new T.Quaternion(),pourEuler=new T.Euler(0,0,0,'YXZ');
  const nozzleWorld=V(),nozzleOffset=V(),seasonLanding=V(),seasonTiltStart=V(),axisY=V(0,1,0),axisZ=V(0,0,1);
  function startSeasoning(point,now,id){
    if(seasoning?.id!==id||seasoning.released||now>seasoning.until+380){
      seasoning={id,aim:point.clone(),at:point.clone(),started:seasoningTime,until:now+340,
        stop:null,snapped:false,returning:false,wrist:0};
    }else{
      seasoning.aim.copy(point);seasoning.until=now+340;seasoning.returning=false;
    }
  }
  function aimSeasoning(point){
    if(seasoning&&!seasoning.returning)seasoning.aim.copy(point);
  }
  function endSeasoning(now,abort=false){
    if(abort){seasoning=null;seasoningFlow.clear();return;}
    if(seasoning){
      seasoning.released=true;seasoning.until=Math.min(seasoning.until,now);
    }
  }
  function tickSeasoning(now,dt,bed,wet,flow){
    // Keep a short tap visible even if a rendered frame is late. Doses remain on real input time.
    const clock=seasoningTime+=dt*1000;
    seasonLanding.set(simmer.x,simmer.base+bed,simmer.z);
    if(!seasoning||!drag){seasoningFlow.update(clock,null,null,seasonLanding,0,0,wet);return;}
    const a=seasoning;
    if(a.stop===null&&now>=a.until&&clock>=a.started+145)a.stop=clock;
    if(a.stop!==null&&clock>a.stop+310){
      a.returning=true;seasoningFlow.update(clock,null,null,seasonLanding,0,0,wet);return;
    }
    const shaker=a.id==='pepper'||a.id==='salt',tilt=shaker?-2.77:-1.85;
    a.at.lerp(a.aim,1-Math.exp(-dt*22));
    seasonLanding.x=a.at.x;seasonLanding.z=a.at.z;
    const active=a.stop===null,shake=active&&shaker?Math.sin(clock*.038)*.24:0;
    const nozzle=drag.getObjectByName('seasoning-mouth-'+a.id);
    const time=Math.min(1,Math.max(0,(clock-a.started)/85));
    if(!a.snapped){
      seasonTiltStart.copy(drag.position);pourRotation.copy(drag.quaternion);a.snapped=true;
    }
    const u=1-(1-time)**3;
    nozzleWorld.set(a.at.x+(shaker?-.020:-.038),seasonLanding.y+(shaker?.255:.235),a.at.z-.013);
    pourEuler.set(shake*.34,-.11,tilt+shake);
    drag.quaternion.copy(pourRotation).slerp(handRotation.setFromEuler(pourEuler),u);
    drag.scale.setScalar(.94+.06*u);
    nozzleOffset.copy(nozzle.position).multiplyScalar(drag.scale.x).applyQuaternion(drag.quaternion);
    drag.position.copy(nozzleWorld).sub(nozzleOffset).lerp(seasonTiltStart,1-u);
    drag.userData.aim=true;
    nozzle.getWorldPosition(nozzleWorld);
    // Start the visible stream only once the mouth is in place; in-flight drops survive release.
    const ready=a.started+56;
    seasoningFlow.update(clock,a.id,nozzleWorld,seasonLanding,ready,a.stop??clock+1,wet);
    if(active&&wet&&!shaker&&clock>ready+180){
      flow.x=seasonLanding.x-simmer.x;flow.z=seasonLanding.z-simmer.z;
      flow.ripple=Math.max(flow.ripple,.17);
    }
  }
  function carry(id,camera,bite=0){
    if(!id){if(drag)cancelDrag();return;}
    if(drag?.userData.kitchenDrag===id&&drag.userData.aim&&!seasoning?.returning)return;
    if(drag&&drag.userData.kitchenDrag!==id)cancelDrag();
    if(!drag){drag=visualCopy(id);if(drag)drag.userData.kitchenDrag=id;}
    if(drag){
      const scale=id==='pot'?.67:.94;
      hand.set(.27-.22*bite,-.245+.16*bite,-.63+.39*bite).applyQuaternion(camera.quaternion).add(camera.position);
      handRotation.copy(camera.quaternion).multiply(scratchRotation.setFromAxisAngle(axisY,id==='knife'?-.54:.18))
        .multiply(scratchRotation.setFromAxisAngle(axisZ,id==='knife'?.13:.04));
      if(seasoning?.returning&&seasoning.id===id){
        const a=seasoning;a.wrist+=1;
        drag.position.lerp(hand,.31);drag.quaternion.slerp(handRotation,.31);
        drag.scale.setScalar(T.MathUtils.lerp(drag.scale.x,scale,.31));
        if(drag.position.distanceToSquared(hand)>.0001&&a.wrist<10)return;
        seasoning=null;
      }
      drag.userData.aim=false;drag.scale.setScalar(scale);
      drag.position.copy(hand);drag.quaternion.copy(handRotation);
    }
  }
  function animate(from,to,at,point=null){
    if(!to||!props.has(from)||!props.has(to))return;
    if(motion)forgetCopy(motion.mesh);
    const original=props.get(from),held=drag?.userData.kitchenDrag===from ? drag : original;
    const o=visualCopy(from,true);if(!o)return;
    const src=held.getWorldPosition(new T.Vector3()),dest=point?.clone() || props.get(to).getWorldPosition(new T.Vector3());
    if(isPiece(from)&&to==='board')dest.y=1.018;else dest.y+=.13;
    motion={mesh:o,from:src,to:dest,start:at,verb:from};
  }
  function dropFood(id,target,point=null){
    const original=props.get(id);if(!original)return;
    const held=drag?.userData.kitchenDrag===id ? drag : original;
    const src=held.getWorldPosition(new T.Vector3()),o=visualCopy(id,true);if(!o)return;
    let dest;
    if(target==='table')dest=bowlTable.clone();
    else if(target==='serve-counter')dest=bowlHome.clone();
    else if(target==='bin')dest=V(bin.position.x,.30,bin.position.z);
    else if(target==='rest')dest=toolHomes.get(id)?.clone();
    else if(target==='floor')dest=point&&V(point.x,(toolHomes.has(id)||id==='shells')?toolFloorY(id):id==='egg'?.006:.003,point.z);
    else if(target==='pot'){
      const dx=(point?.x??simmer.x)-simmer.x,dz=(point?.z??simmer.z)-simmer.z;
      const k=Math.min(1,.136/(Math.hypot(dx,dz)||1));dest=V(simmer.x+dx*k,simmer.y,simmer.z+dz*k);
    }
    else if(target==='board')dest=point?V(point.x,1.017,point.z):V(...boardHomes[id]);
    else dest=V(...destinations[id]);
    if(!dest){forgetCopy(o);return;}
    const horizontal=Math.hypot(src.x-dest.x,src.z-dest.z);
    if(target!=='floor'&&horizontal>.38){src.x=dest.x;src.z=dest.z;}
    else if(horizontal>.38){src.x=dest.x+(src.x-dest.x)*.38/horizontal;src.z=dest.z+(src.z-dest.z)*.38/horizontal;}
    src.y=dest.y+T.MathUtils.clamp(src.y-dest.y,.20,target==='floor'?1.6:.57);
    const elasticity={peas:.38,corn:.22,tomato:.23,tofu:.025,shrimp:.07,noodles:.04,egg:.10,knife:.07,bowl:.055,spoon:.15};
    const bounce=target==='pot'||target==='bin'?0:(elasticity[id]??.13)*(target==='floor'?1:.73);
    o.position.copy(src);o.rotation.set(0,0,0);
    falls.set(id,{from:src,to:dest,elapsed:0,path:makeDrop(src.y-dest.y,bounce),mesh:o,target});
  }
  function clearFalls(){
    for(const f of falls.values())forgetCopy(f.mesh);
    falls.clear();bodies.clear();spoonPressure.clear();sizzle.reset();sauceBloom.reset();clearCrack();stopJug();tint=0;thermal=freshThermal();
  }
  return {scene,targets,packHits,props,beam,sharedBowls,update,dragTo,cancelDrag,animate,bladeLine,carry,dropFood,clearFalls,
    setSharedDishes,startCrack,jugPose,stopJug,
    heatStatus(state){
      const level=heatLevels[state.heat]||heatLevels[0];
      if(!state.heat)return thermal.temperature>48?'关火 · 还有余温':'关火';
      if(thermal.boil>.72)return level+' · 水在沸腾';
      if(thermal.boil>.14)return level+' · 水在轻轻冒泡';
      if(!state.water&&thermal.temperature>120)return level+' · 锅已热';
      return level+' · 正在升温';
    },
    isFalling:id=>falls.has(id)||(id==='shells'&&!!crack),restingPoint:id=>toolHomes.get(id)?.clone(),
    get falling(){return falls.size+(crack?1:0);},
    startSeasoning,aimSeasoning,endSeasoning,releaseMaterials(){
      cancelDrag();clearFalls();pieces.dispose();scene.environment?.dispose();scene.environment=null;
    }};
}
