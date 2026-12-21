import {glass} from './capsule-glass.js';
const shelfLight=new WeakMap();
import * as T from './vendor/three/three.module.min.js';

import {mergeGeometries} from './vendor/three/addons/utils/BufferGeometryUtils.js';

// Miniature workshop. Work in millimetres around a local origin; batch each
// keepsake by finish instead of creating a draw call for every bead or inlay.
const PI=Math.PI,TAU=2*PI,V=T.Vector3;
const gold=0xe5ac61,light=0xffdb92,bronze=0x9d5929,ivory=0xfff0cf,plum=0x603456,ink=0x342347;
function workshop(parent){
  const finishes={},batches=new Map();
  let pose=new T.Matrix4();
  function move(x,y,z,rx,ry,rz,draw){
    const saved=pose;
    pose=pose.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z));
    draw();pose=saved;
  }
  function put(shape,color,finish='silk',x=0,y=0,z=0){
    const attr=shape.attributes.position,colors=new Float32Array(attr.count*3);
    const tint=new T.Color(),shader=typeof color==='function'?color:null;
    if(!shader)tint.set(color);
    for(let i=0;i<attr.count;i++){
      if(shader)shader(tint,attr.getX(i),attr.getY(i),attr.getZ(i));
      tint.toArray(colors,i*3);
    }
    shape.setAttribute('color',new T.BufferAttribute(colors,3));
    if(!shape.index)shape.setIndex(Array.from({length:attr.count},(_,i)=>i));
    shape.deleteAttribute('uv');shape.clearGroups();
    shape.translate(x,y,z).applyMatrix4(pose);
    if(!batches.has(finish))batches.set(finish,[]);
    batches.get(finish).push(shape);
  }
  function flush(name){
    for(const [type,parts] of batches){
      const alloy=type==='alloy',glaze=type==='glaze',lit=type==='lit';
      const mat=finishes[type]??=(lit?new T.MeshBasicMaterial({vertexColors:true}):
        new T.MeshStandardMaterial({vertexColors:true,roughness:alloy?.31:glaze?.25:.69,metalness:alloy?.48:glaze?.045:0}));
      const geometry=mergeGeometries(parts);
      const mesh=new T.Mesh(geometry,mat);mesh.name='keepsake:'+name+':'+type;
      mesh.receiveShadow=true;parent.add(mesh);
      for(const part of parts)part.dispose();
    }
    batches.clear();
  }
  function oval(x,y,z,a,b,c,col,finish='glaze',steps=14){
    put(new T.SphereGeometry(1,steps,Math.max(3,steps/2|0)).scale(a,b,c),col,finish,x,y,z);
  }
  function needle(a,b,r,color,finish='alloy',r2=r,n=9){
    const dir=new V(...b).sub(new V(...a));
    const bar=new T.CylinderGeometry(r2,r,dir.length(),n,1,false);
    bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),dir.normalize()));
    put(bar,color,finish,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  }
  function band(x,y,z,r,t,col,finish='alloy',segments=42){
    put(new T.TorusGeometry(r,t,t<=4?4:6,segments).rotateX(PI/2),col,finish,x,y,z);
  }
  function turn(profile,col,finish='glaze',seg=44){
    put(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),seg),col,finish);
  }
  function pipe(points,thick,col,finish='alloy',n=16){
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    put(new T.TubeGeometry(curve,n,thick,thick>5?6:4,false),col,finish);
  }
  function slab(w,h,d,r,col,finish='silk',bevel=1.5){
    const shape=new T.Shape(),a=w/2-bevel,b=d/2-bevel;
    r=Math.min(r,a,b);
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
    shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
    shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    const geo=new T.ExtrudeGeometry(shape,{curveSegments:4,depth:h-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    put(geo.rotateX(-PI/2).translate(0,-h/2+bevel,0),col,finish);
  }
  function ledge(y,w,h,d,r,col,finish='silk',bevel=1.5){
    move(0,y,0,0,0,0,()=>slab(w,h,d,r,col,finish,bevel));
  }
  function relief(points,z,col,finish='silk',depth=0){
    const s=new T.Shape(points.map(p=>new T.Vector2(...p)));
    const shape=depth?new T.ExtrudeGeometry(s,{depth,bevelEnabled:false}):new T.ShapeGeometry(s);
    put(shape,col,finish,0,0,z);
  }
  function gem(x,y,z,r,color=light){
    relief([[x,y+r*1.31],[x+r*.26,y+r*.28],[x+r,y],[x+r*.24,y-r*.26],
      [x,y-1.31*r],[x-r*.26,y-r*.26],[x-r,y],[x-r*.26,y+r*.26]],z,color,'lit',1);
  }
  return {put,move,flush,oval,needle,band,turn,pipe,ledge,relief,gem};
}

// Rounded cherry moulding, gold bead and a recessed velvet runner.
function library(w){
  const {move,ledge,needle,oval,gem,relief,pipe}=w;
  // Two standing, leather-bound journals and a slim volume leaning on them.
  for(const [i,[x,h,leather,accent,angle]] of [
    [-128,302,0x6c385c,0xb95c83,0],[-37,358,0x323053,0x656295,0],[110,293,0x297077,0x59a5a0,.214]
  ].entries()){
    move(x,i===2?9:0,0,0,i===0?-.045:0,angle,()=>{
      ledge(h/2,74,h-14,170,5,ivory);
      for(const s of [-1,1])move(s*39,h/2,0,0,0,0,()=>ledge(0,7,h,182,3,leather));
      // Rounded spine with raised horizontal tooling and foil fillets.
      needle([0,4,77],[0,h-4,77],42,leather,'silk',42,24);
      for(const y of [14,42,h-40,h-14]){
        needle([0,y-3,77],[0,y+3,77],43.3,gold,'alloy',43.3,24);
        needle([0,y+4,77],[0,y+6,77],42.8,light,'alloy',42.8,24);
      }
      for(let k=-2;k<=2;k++)needle([k*10,h-6,-72],[k*10,h-6,67],.8,0xd0ae82,'silk',.8,4);
      move(0,h*.57,119,0,0,0,()=>{
        oval(0,0,0,25,39,4,accent);
        pipe([[0,40,3],[24,0,-2],[0,-40,3],[-24,0,-2],[0,40,3]],2.2,light,'alloy',20);
        gem(0,0,5,i===1?17:12);
        for(const d of [-1,1])gem(0,d*63,1,5);
      });
      relief([[-12,h-4],[10,h-4],[10,h-66],[-1,h-52],[-12,h-66]],-94,accent);
    });
  }
}

function alpenglow(w){
  const {move,ledge,needle,oval,gem,relief,pipe}=w;
  ledge(8,336,16,141,24,0x744439,'silk',4);
  ledge(17,322,5,130,21,light,'alloy',1);
  // Curved brass diorama: layered ridges stand proud of the night sky.
  move(0,19,6,-.105,0,0,()=>{
    const arch=(r,bottom)=>[[-r,bottom],...Array.from({length:33},(_,j)=>[-r*Math.cos(PI*j/32),202+r*Math.sin(PI*j/32)]),[r,bottom]];
    relief(arch(166,0),-28,0x89533d,'silk',33);
    relief(arch(155,10),6,gold,'alloy',4);
    const top=new T.Color(0x352147),horizon=new T.Color(0xfb9a7f);
    relief(arch(144,21),11,(c,x,y)=>c.copy(top).lerp(horizon,Math.max(0,(346-y)/333)),'lit');
    for(const [r,z,size,color] of [[165,8,6,bronze],[158,12,4,light],[144,17,3.5,light]]){
      pipe(arch(r,166-r).map(([x,y])=>[x,y,z]),size,color,'alloy',56);
      needle([-r,166-r,z],[r,166-r,z],size,color);
    }
    for(let j=0;j<23;j++){
      const a=j*PI/22;
      oval(Math.cos(a)*151,202+Math.sin(a)*151,14,2.3,2.3,2.3,light,'alloy',8);
    }
    oval(35,253,15,37,37,4,0xffdf98,'lit',32);
    for(const [x,y,r] of [[-83,258,8],[-24,310,5],[98,243,4],[-57,212,4],[0,233,3],[65,292,3]])gem(x,y,14,r);
    relief([[-143,26],[-143,170],[-87,207],[-30,141],[36,170],[93,193],[143,151],[143,26]],23,0x9070ab,'silk',4);
    relief([[-143,26],[-143,96],[-77,144],[-14,227],[53,137],[85,169],[143,118],[143,26]],30,0x514472,'silk',5);
    relief([[-81,139],[-14,227],[40,151],[1,179],[-7,168],[-23,195],[-35,165],[-42,178]],36,ivory);
    relief([[63,146],[85,169],[120,138],[84,151],[79,147],[79,155]],36,ivory);
    relief([[-143,28],[-143,111],[-45,119],[22,90],[143,120],[143,28]],38,0x4e8388,'silk',4);
    relief([[-115,26],[-15,76],[50,89],[-19,103],[5,108],[-33,104],[12,89],[-64,77],[-139,34]],43,0xffbd83);
    for(const [x,y,s] of [[-114,44,1.2],[-78,40,.83],[88,50,.87],[117,39,1.34],[55,47,.62]]){
      for(let k=0;k<3;k++){
        const b=y+(k*22)*s,a=(22-k*4)*s;
        relief([[x-a,b],[x,b+47*s],[x+a,b]],46+k*3,k===1?0x183446:0x243058,'silk',2);
      }
    }
    needle([-154,21,43],[154,21,43],6,gold);
    gem(0,19,51,11);
  });
}
function broth(w,served=false){
  const {move,turn,oval,pipe,needle,band,ledge}=w;
  const jade=0x267263;
  turn([[0,0],[74,0],[76,12],[72,22],[101,31],[129,53],[148,78],[161,107],[171,143],[172,156],[169,160],[161,155],[158,141],[154,126],[0,118]],0xfff3dc);
  for(const [r,y,t,c] of [[72,12,3,bronze],[159,103,4,0x344781],[165,121,2,0x415783],[172,155,4,gold]]){
    band(0,y,0,r,t,c,c===gold?'alloy':'glaze');
  }
  for(let i=0;i<14;i++)move(0,0,0,0,i*TAU/14,0,()=>{
    move(0,75,146,-.52,0,0,()=>{
      for(const s of [-1,1])move(s*10,-1,1,0,0,-s*.78,()=>oval(0,0,0,6,13,3,0x5665a2,'glaze',8));
      oval(0,7,1,6,12,3,0x374b7f,'glaze',8);
      oval(0,-12,1,4,4,3,gold,'alloy',8);
    });
    oval(0,138,170,4,4,3,0x374b7f,'glaze',8);
  });
  if(served)w.flush('porcelain');
  // A small nest of continuous golden noodles, soft yolks and spring onions.
  oval(0,137,0,161,12,161,0xb8541d,'glaze',36);
  for(let i=0;i<9;i++){
    const a=i*2.4,r=109-i*5;
    const path=Array.from({length:18},(_,j)=>{
      const t=a+j*.36;
      return [r*Math.cos(t)+22*Math.cos(t*2.6+a),151+2*i+12*Math.sin(t*3.7+i),r*Math.sin(t)+16*Math.sin(a+t*4)];
    });
    pipe(path,5,i%3===0?0xe89024:0xffbf48,'glaze',24);
  }
  move(-60,189,5,-.32,-.22,-.32,()=>{
    oval(0,0,0,48,56,24,ivory,'glaze',22);
    oval(0,-1,19,31,30,12,0xf78113,'glaze',20);
    oval(-10,7,30,7,4,1,0xffdb7d,'lit',10);
  });
  for(const [x,y,z,rot] of [[-105,172,-52,.39],[-52,189,-94,.1],[1,185,-101,-.26]]){
    move(x,y,z,-.19,0,rot,()=>ledge(0,66,94,9,3,0x193a31));
  }
  for(let i=0;i<17;i++){
    const a=i*2.4,r=11+48*(i/17);
    move(32+Math.sin(a)*r,177-i*.55,35+Math.cos(a)*r,.24*Math.cos(a),a,.5+Math.sin(a)*.4,
      ()=>band(0,0,0,9,3,i%3?jade:0x99be52,'glaze',10));
  }
  if(served)return;
  for(const s of [-1,1]){
    move(70+s*17,173,-23,-.2,0,-.47-s*.07,()=>{
      needle([0,-51,0],[0,198,0],4.8,0x752e25,'silk',8.8);
      for(const y of [147,160,191])needle([0,y,0],[0,y+6,0],9,light);
    });
  }
}

function stargazer(w){
  const {move,turn,oval,put,needle,gem,band}=w;
  turn([[0,0],[126,0],[129,8],[126,16],[118,21],[113,37],[99,49],[0,49]],ink);
  for(const [y,r] of [[10,128],[35,115],[49,98]])band(0,y,0,r,3.6,gold);
  turn([[0,46],[78,46],[74,54],[47,65],[36,81],[24,89],[0,89]],gold,'alloy');
  move(0,244,0,0,-.1,-.22,()=>{
    put(new T.TorusGeometry(170,7,8,64),gold,'alloy');
    put(new T.TorusGeometry(158,2.5,6,64),light,'alloy');
    for(let i=0;i<24;i++){
      const t=i*TAU/24;
      oval(164*Math.sin(t),164*Math.cos(t),4,3,3,3,light,'alloy',6);
    }
    oval(0,173,0,13,13,13,bronze,'alloy');
    needle([0,180,0],[0,206,0],4,gold);
    gem(0,205,1,23);
    needle([-164,0,0],[164,0,0],3,gold);
    for(const s of [-1,1])oval(s*169,0,0,10,10,10,light,'alloy');
    move(-45,0,0,0,0,-.12,()=>{
      const quartz=new T.Color(0xd4a3ee);
      const stone=(c,x,y,z)=>c.set(0x553189).lerp(quartz,.36+.27*Math.cos(y*.22+Math.sin(x*.042+z*.04)*1.3)+.15*Math.sin(y*.43));
      oval(0,0,0,73,73,73,stone,'glaze',32);
      move(0,0,0,.35,0,0,()=>{
        band(0,0,0,100,5.2,gold,'alloy',56);
        band(0,0,0,112,2.5,light,'alloy',56);
      });
      oval(-21,35,59,9,7,4,0xffe6f5,'lit',12);
    });
    oval(92,0,0,42,42,42,0xee854d,'glaze',26);
    oval(79,17,35,6,5,3,0xffedce,'lit',10);
    gem(48,0,25,16);
    for(const [x,y,r] of [[-74,-99,9],[32,85,14],[94,70,7],[58,-85,10]]){
      needle([x,y>0?Math.sqrt(158**2-x*x):-Math.sqrt(158**2-x*x),0],[x,y,0],1.3,light,'alloy',1.3,5);
      gem(x,y,2,r);
    }
  });
}
// Model coordinates are millimetres. Each piece now rests on existing furniture.
export function placeMemories(rooms,items){
  const pieces=[];
  for(const [key,draw,room,x,y,z,size,angle] of [
    ['book',library,1,3.69,1.209,-3.91,.00083,0],
    ['photo',alpenglow,1,2.46,.875,3.02,.00086,Math.PI-.23],
    ['twins',stargazer,0,2.84,.628,-3.485,.00048,.12],
    ['meal',broth,0,0,0,0,.001,0]
  ]){
    if(!items[key])continue;
    const g=new T.Group();g.name='memory:'+key;
    const w=workshop(g);
    if(key==='twins'&&items.glass){
      const brighten=glass(g,items.glass),started=performance.now();
      shelfLight.set(g,()=>brighten(items.glass.now+performance.now()-started));
    }else{draw(w);w.flush(key);}
    // The meal is represented by the two real bowls at the table. Keep its
    // original model available in the close-up gallery without a third bowl.
    g.position.set(x,y,z);g.scale.setScalar(size);g.rotation.y=angle;
    if(key==='meal')g.visible=false;
    rooms[room].add(g);pieces.push(g);
  }
  return pieces;
}

export function noodleBowl(){
  const g=new T.Group(),w=workshop(g);broth(w,true);w.flush('noodles');
  g.scale.setScalar(.00072);return g;
}

export function weatherMood(code){
  if([71,73,75,77,85,86].includes(code))return '雪';
  if((code>=51&&code<=67)||(code>=80&&code<=82)||code>=95)return '雨';
  if(code===45||code===48)return '雾';
  return code<=1?'晴':code===2?'多云':'阴';
}

// Inspect the same meshes in
// soft light, without moving the player, changing the save or loading a model.
const titles={book:['星纹书脊','你们送给彼此的词'],photo:['雪山落日','把回忆挂上墙的那天'],
  meal:['一碗热面','有人为你留了一餐'],twins:['双人时间胶囊','蓝色是 David，紫色是 Lynn']};
function inspectShelf(source,keys,index,onClose){
  const dialog=document.createElement('dialog');dialog.className='duo-sheet keepsake-view';
  dialog.setAttribute('aria-label','近看纪念物');
  dialog.innerHTML='<header><strong>我们的纪念物</strong><button type="button" aria-label="关闭">×</button></header>'+
    '<div class="keepsake-studio"></div><div class="keepsake-pages"><button type="button" aria-label="上一件">‹</button>'+
    '<div aria-live="polite"><strong></strong><small></small></div><button type="button" aria-label="下一件">›</button></div>'+
    '<small>拖动转一转 · 双击回正</small>';
  const studio=dialog.querySelector('.keepsake-studio'),[close,back,next]=dialog.querySelectorAll('button');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,1,4000),pivot=new T.Group();
  // Allocated only on demand. No animation loop, no live shadows, no network.
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  const surface=renderer.domElement;
  surface.tabIndex=0;surface.setAttribute('aria-label','用方向键转动纪念物，按 Home 回正');
  studio.append(surface);
  scene.add(pivot,new T.HemisphereLight(0xfff4ec,0xf0cedb,1.55));
  for(const [color,power,x,y,z] of [[0xffead1,2.02,-5,6,5],[0xffcb94,2,4,4,-3],[0xcdd8ff,.72,3,1,3]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  let frame=0,drag=null,scale=1,closed=false;
  function paint(){
    if(closed||frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const w=studio.clientWidth,h=studio.clientHeight;
      if(!w||!h)return;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      if(surface.width!==Math.floor(w*ratio)||surface.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.position.z=scale/Math.min(camera.aspect,1);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    });
  }
  function clear(){
    for(const m of pivot.children){m.material.dispose();m.geometry.dispose();}
    pivot.clear();
  }
  function home(){
    pivot.rotation.set(keys[index]==='meal'?.51:.14,-.21,0,'YXZ');paint();
  }
  function turn(dx,dy){
    pivot.rotation.y+=dx;pivot.rotation.x=T.MathUtils.clamp(pivot.rotation.x+dy,-.45,1.23);paint();
  }
  function show(step){
    clear();pivot.rotation.set(0,0,0);index=(index+step+keys.length)%keys.length;
    const key=keys[index],title=titles[key];
    for(const piece of source)for(const m of piece.children)if(m.name.startsWith('keepsake:'+key+':')){
      pivot.add(new T.Mesh(m.geometry.clone(),m.material.clone()));
    }
    const box=new T.Box3().setFromObject(pivot),centre=box.getCenter(new V());
    for(const m of pivot.children)m.position.sub(centre);
    scale=box.getBoundingSphere(new T.Sphere()).radius*3.16;
    dialog.querySelector('.keepsake-pages strong').textContent=title[0];
    dialog.querySelector('.keepsake-pages small').textContent=title[1];
    home();
  }
  function end(){
    if(closed)return;
    closed=true;cancelAnimationFrame(frame);observer.disconnect();clear();renderer.dispose();renderer.forceContextLoss();
    dialog.remove();onClose();
  }
  const observer=new ResizeObserver(paint);
  surface.onpointerdown=e=>{if(drag)return;surface.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};};
  surface.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    turn((e.clientX-drag.x)*.012,(e.clientY-drag.y)*.01);drag.x=e.clientX;drag.y=e.clientY;
  };
  surface.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  surface.ondblclick=home;
  surface.onkeydown=e=>{
    const move={ArrowUp:[0,-.14],ArrowDown:[0,.14],ArrowLeft:[-.18,0],ArrowRight:[.18,0]}[e.key];
    if(move){e.preventDefault();turn(...move);}
    else if(e.key==='Home'){e.preventDefault();home();}
  };
  if(keys.length===1)back.disabled=next.disabled=true;
  back.onclick=()=>show(-1);next.onclick=()=>show(1);
  close.onclick=()=>dialog.close();dialog.onclose=end;
  try{
    (document.fullscreenElement||document.body).append(dialog);dialog.showModal();
    observer.observe(studio);show(0);
  }catch(error){end();throw error;}
  return ()=>{dialog.close();end();};
}

export function mountSkylight({request,rooms,panel,manual,role,clock,apply}){
  if(!request)return ()=>{};
  let gone=false,seq=0,shelves=[],next=0;
  const key='duo:sky:'+role;
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{};}catch{}
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}};
  function button(){
    const el=document.createElement('button');el.type='button';panel.append(el);return el;
  }
  panel.style.maxHeight='min(52dvh,440px)';panel.style.overflowY='auto';
  const auto=button(),shelf=button(),look=button(),status=document.createElement('small');
  let closeViewer=null,keys=[];
  look.textContent='近看纪念物';look.hidden=true;
  function inspect(i){
    if(!shelves.length||closeViewer||gone)return;
    try{closeViewer=inspectShelf(shelves,keys,i,()=>{closeViewer=null;});}
    catch{status.textContent='当前设备暂时无法打开近景，纪念物仍然保留。';}
  }
  look.onclick=()=>inspect(0);
  status.setAttribute('role','status');status.style.lineHeight='1.5';
  const credit=document.createElement('a');credit.href='https://open-meteo.com/';credit.target='_blank';credit.rel='noopener noreferrer';
  credit.textContent='天气 · Open-Meteo';credit.style.cssText='color:inherit;font-size:12px';
  panel.append(status,credit);
  function sync(){
    auto.textContent=prefs.auto?'北京天气 · 跟随中':'跟随北京天气';
    auto.setAttribute('aria-pressed',String(!!prefs.auto));
    shelf.textContent=shelf.disabled?'纪念物 · 等待第一件':prefs.hide?'显示房间纪念物':'收起房间纪念物';
    shelf.setAttribute('aria-pressed',String(!prefs.hide));
    for(const g of shelves)g.visible=g.name!=='memory:meal'&&!prefs.hide;
  }
  async function inventory(){
    try{
      const {souvenirs,now}=await request('/together?view=today');
      if(gone)return;clock?.setServerTime(now);
      shelf.onclick=show;
      keys=Object.keys(titles).filter(k=>souvenirs[k]);
      shelves=placeMemories(rooms,souvenirs);
      look.hidden=!shelves.length;
      shelf.title=shelves.length?'纪念你们的送词、上墙、留餐和双人胶囊':'送出第一张词卡后，纪念物会出现';
      if(!shelves.length){shelf.textContent='纪念物 · 等待第一件';shelf.disabled=true;}
      else sync();
    }catch{if(!gone){shelf.textContent='纪念物 · 重试';shelf.onclick=inventory;}}
  }
  function show(){prefs.hide=!prefs.hide;sync();save();}
  shelf.onclick=show;
  async function update(){
    const id=++seq;next=Date.now()+600000;status.textContent='正在看北京的天空…';
    try{
      const {weather:w,now}=await request('/together?view=weather');
      if(id!==seq||gone)return;
      clock?.setServerTime(now);
      const mood=weatherMood(w.code);
      apply(mood);
      status.textContent=mood+' · '+w.celsius+' °C · '+new Date(w.observed+28800000).toISOString().slice(11,16)+' 北京时间';
    }catch{if(id===seq&&!gone){status.textContent='天气暂不可用，保留窗景。稍后自动重试。';next=Date.now()+120000;}}
  }
  function cancel(){seq++;prefs.auto=false;status.textContent='';save();sync();}
  auto.onclick=()=>{
    if(prefs.auto){cancel();apply('手动');}
    else{prefs.auto=true;save();sync();update();}
  };
  manual.addEventListener('click',cancel);
  const tick=()=>{
    if(document.hidden)return;
    for(const g of shelves)shelfLight.get(g)?.();
    if(prefs.auto&&Date.now()>=next)update();
  };
  const timer=setInterval(tick,30000);document.addEventListener('visibilitychange',tick);
  sync();inventory();tick();
  const stop=()=>{gone=true;seq++;closeViewer?.();clearInterval(timer);document.removeEventListener('visibilitychange',tick);manual.removeEventListener('click',cancel);};
  stop.viewing=()=>!!closeViewer;
  stop.inspect=(raycaster,zone)=>{
    if(closeViewer||zone==='hall')return false;
    const room=rooms[zone==='lynn'?0:1];
    const hit=raycaster.intersectObjects(shelves.filter(g=>g.visible&&g.parent===room),true)[0];
    if(!hit||hit.distance>4)return false;
    const index=keys.indexOf(hit.object.name.split(':')[1]);
    if(index<0)return false;
    inspect(index);
    return true;
  };
  return stop;
}
