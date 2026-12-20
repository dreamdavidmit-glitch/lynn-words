import * as T from './vendor/three/three.module.min.js';

// Flat meshes with baked transforms are shared by the shelf, its inspector and the letter viewer.
export function glass(parent,state,x=0,y=0,angle=0){
  const frame=new T.Matrix4().makeRotationY(angle).setPosition(x,y+106,0);
  const gold=0xffce80;
  const metal=c=>new T.MeshStandardMaterial({color:c,roughness:.29,metalness:.39,emissive:c,emissiveIntensity:.14});
  function add(g,m,a=0,b=0,c=0,z=0){
    g.rotateZ(z);g.translate(a,b,c);g.applyMatrix4(frame);
    const mesh=new T.Mesh(g,m);mesh.name='keepsake:twins:glass';parent.add(mesh);
    return mesh;
  }
  function thread(points,r,color){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),26,r,7,false),metal(color));
  }
  const ring=(a,r,t)=>add(new T.TorusGeometry(r,t,8,56).rotateY(Math.PI/2),metal(gold),a);
  const shell=new T.MeshPhongMaterial({color:0xc3eaff,transparent:true,opacity:.14,shininess:108,specular:0xffffff,depthWrite:false,side:T.DoubleSide});
  add(new T.CapsuleGeometry(88,192,14,60).rotateZ(Math.PI/2),shell).renderOrder=2;
  const glaze=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.43,depthWrite:false});
  for(const [rad,h,depth] of [[1.6,56,69],[.65,49,74],[.9,-61,65]]){
    add(new T.CylinderGeometry(rad,rad,183,8),glaze,0,h,depth,Math.PI/2).renderOrder=3;
  }
  for(const i of [-1,1]){
    ring(i*97,88,2.3);ring(i*103,87.8,.85);
    add(new T.SphereGeometry(6,12,10),metal(gold),i*184);
    add(new T.BoxGeometry(22,22,74),metal(0x956898),i*87,-91);
  }
  add(new T.CapsuleGeometry(7,235,4,24).rotateZ(Math.PI/2),metal(gold),0,-101);
  function letter(sign,color){
    const f=new T.Matrix4().makeRotationZ(-sign*.135).setPosition(sign*66,0,14+sign*3);
    function paper(coords,z,tint){
      const shape=new T.Shape(coords.map(([a,b])=>new T.Vector2(a,b)));
      const g=new T.ExtrudeGeometry(shape,{depth:2,bevelSize:1,bevelThickness:1,bevelSegments:2});
      add(g.translate(0,0,z).applyMatrix4(f),metal(tint));
    }
    paper([[-51,-35],[51,-35],[51,35],[-51,35]],0,color);
    paper([[-50,-34],[0,6],[50,-34]],3,sign<0?0x8bbcf0:0xb995e7);
    paper([[-51,35],[51,35],[0,-6]],6,sign<0?0xdaf2ff:0xf1deff);
    add(new T.CylinderGeometry(8,8,4,18).rotateX(Math.PI/2).translate(0,-3,11).applyMatrix4(f),metal(gold));
  }
  if(state.david_seal)letter(-1,0xa5d8ff);
  if(state.lynn_seal)letter(1,0xcaa7ff);
  if(state.david_seal&&state.lynn_seal){
    add(new T.CylinderGeometry(89,89,13,64,1,true),metal(gold),0,0,0,Math.PI/2);
    for(const i of [-1,1]){
      ring(7*i,89,1);
      thread([[0,28,88],[i*26,51,80],[i*37,35,86],[i*23,24,92],[0,28,88]],3.4,gold);
      thread([[0,28,88],[i*14,6,94],[i*22,-23,87]],2.4,gold);
    }
    add(new T.SphereGeometry(8,16,10),metal(0xffac57),0,28,93);
  }
  const sparks=new T.BufferGeometry(),points=[];
  for(let i=1;i<=60;i++){
    const a=Math.sin(i*79)*147,b=Math.cos(i*23)*54;
    for(const [u,v] of [[.9,2.9],[2.4,.6]]){
      const z=39+Math.sin(i)*7;
      points.push(a-u,b,z,a,b-v,z,a+u,b,z,a-u,b,z,a+u,b,z,a,b+v,z);
    }
  }
  sparks.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const stars=add(sparks,new T.MeshBasicMaterial({color:0xffedac,transparent:true,depthWrite:false,side:T.DoubleSide}));
  stars.name='keepsake:twins:stars';
  function brighten(now){
    const fraction=Math.max(0,Math.min(1,(now-state.created)/Math.max(1,state.opens-state.created)));
    stars.material.opacity=.16+.84*fraction**2;
  }
  brighten(state.now);
  return brighten;
}

export function display(host,state){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,2,1,1500);
  camera.position.set(0,30,510);camera.lookAt(0,0,0);
  renderer.setSize(860,430,false);
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-hidden','true');host.append(canvas);
  scene.add(new T.HemisphereLight(0xfffaff,0xe5caff,1.8));
  const key=new T.DirectionalLight(0xffeed9,2.2);key.position.set(-3,6,5);scene.add(key);
  const g=new T.Group();scene.add(g);
  const shine=glass(g,state,0,-106);
  let start,offset=.14;
  function paint(){g.rotation.y=offset;renderer.render(scene,camera);}
  canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(start==null)return;
    offset+=(e.clientX-start)*.012;start=e.clientX;paint();
  };
  canvas.onlostpointercapture=()=>{start=null;};
  paint();
  return {update(now){shine(now);paint();},dispose(){
    for(const mesh of g.children){mesh.geometry.dispose();mesh.material.dispose();}
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }};
}
