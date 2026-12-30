import * as T from './vendor/three/three.module.min.js';

// Paint once per viewer. No remote images or additional render passes.
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  return t;
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function ocean(c){
  let seed=839;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const sea=c.createLinearGradient(0,0,0,720);
  ['#308db1','#124974','#0d2b58','#0d183b','#080f29'].forEach((v,i)=>sea.addColorStop(i/4,v));
  c.fillStyle=sea;c.fillRect(0,0,1440,720);
  c.globalCompositeOperation='lighter';
  glow(c,616,4,560,'#208bab');
  glow(c,635,12,175,'#9ddfff');
  glow(c,1240,370,390,'#211030');
  for(let i=0;i<55;i++){
    const x=330+rand()*640,w=6+rand()*55;
    const light=c.createLinearGradient(0,0,0,240+rand()*430);
    light.addColorStop(0,'rgba(118,224,255,'+rand()*.105+')');
    light.addColorStop(1,'transparent');
    c.fillStyle=light;c.beginPath();c.moveTo(x,0);c.lineTo(x+w,0);
    c.lineTo((x+w-680)*3+540,720);c.lineTo((x-680)*3+540,720);c.fill();
  }
  for(let i=0;i<900;i++){
    const x=rand()*1440,y=rand()**2*82;
    c.strokeStyle='rgba(165,244,255,'+rand()*.36*(1-y/82)+')';
    c.lineWidth=rand()*3;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+27,y-5,x+rand()*89,y+rand()*6);c.stroke();
  }
  for(let i=0;i<640;i++){
    const x=rand()*1440,y=rand()*720,r=rand()**4*2+.45;
    c.fillStyle='rgba(170,244,255,'+rand()*.64+')';
    c.beginPath();c.arc(x,y,r,0,7);c.fill();
    if(r>2)glow(c,x,y,r*4,'#4371a0');
  }
  c.globalCompositeOperation='source-over';
  const shade=c.createRadialGradient(710,310,210,710,310,830);
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'#020824ad');
  c.fillStyle=shade;c.fillRect(0,0,1440,720);
}
function jelly(c){
  glow(c,128,102,123,'#65bbff80');
  c.translate(128,116);
  const g=c.createLinearGradient(0,-78,0,178);
  ['#edffff','#93e8ffa6','#b69dff92','#9774ff44','transparent'].forEach((v,i)=>g.addColorStop(i/4,v));
  c.fillStyle=g;c.strokeStyle=g;
  for(let i=-5;i<=5;i++){
    c.beginPath();c.moveTo(i*11,0);
    for(let j=0;j<160;j++)c.lineTo(i*(11-j*.043)+Math.sin(i*3+j*.08)*(5+Math.cos(i)*3)+j*.14,j);
    c.lineWidth=i%2?1.5:5;c.stroke();
  }
  c.beginPath();c.moveTo(-80,0);c.bezierCurveTo(-80,-97,80,-97,80,0);
  for(let i=80;i>-80;i-=20)c.quadraticCurveTo(i-10,14,i-20,0);
  c.fill();c.lineWidth=2;c.strokeStyle='#dcfaff';c.stroke();
  c.strokeStyle='#fff9';c.lineWidth=1;
  for(let i=-3;i<=3;i++){
    c.beginPath();c.moveTo(0,-71);c.quadraticCurveTo(i*25,-53,i*20,0);c.stroke();
  }
  glow(c,-19,-45,39,'#ffffffba');
}
function bubble(c){
  const g=c.createRadialGradient(32,32,10,32,32,30);
  g.addColorStop(0,'transparent');g.addColorStop(.86,'#81cfff40');g.addColorStop(1,'#bdeaffdf');
  c.fillStyle=g;c.beginPath();c.arc(32,32,30,0,7);c.fill();
  c.strokeStyle='white';c.lineWidth=4;c.beginPath();c.arc(32,32,24,3.75,4.65);c.stroke();
}

// Use the water texture for a small screen-space refraction at grazing angles.
function crystal(water){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{water:{value:water},size:{value:new T.Vector2()}},
    vertexShader:`
      varying vec3 N,V;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal; V=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 N,V;
      uniform sampler2D water;
      uniform vec2 size;
      void main(){
        vec3 n=normalize(N);
        float f=1.-clamp(dot(n,normalize(V)),0.,1.);
        vec3 sea=texture2D(water,gl_FragCoord.xy/size-n.xy*f*.15).rgb;
        float rim=pow(f,2.2);
        float gloss=smoothstep(.55,.8,n.y)*(1.-smoothstep(.8,.92,n.y));
        float line=exp(-abs(n.y-.77)*95.)+exp(-abs(n.y+.82)*80.)*.55;
        float side=exp(-abs(length(n.xy)-.97)*125.);
        vec3 tint=mix(sea,vec3(.41,.88,1.),.44+rim*.46);
        float a=.055+.5*rim+gloss*.14;
        float spec=line*.53+side*.64+pow(f,6.)*.8;
        gl_FragColor=vec4(mix(tint,vec3(.94,1.,1.),min(1.,spec*1.4)),min(1.,a+spec));
        #include <colorspace_fragment>
      }`
  });
}

export function display(host,state){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement,scene=new T.Scene();
  const camera=new T.PerspectiveCamera(30,2,1,1600);
  camera.position.z=530;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:-1';
  canvas.setAttribute('aria-hidden','true');host.append(canvas);
  const water=texture(1440,720,ocean),bell=texture(256,320,jelly),air=texture(64,64,bubble);
  scene.background=water;
  const group=new T.Group();scene.add(group);
  scene.add(new T.HemisphereLight(0xfffbff,0xa9c5ff,1.6));
  for(const [x,y,z,p] of [[-4,6,5,3],[4,-1,3,1.2],[0,4,-2,3]]){
    const l=new T.DirectionalLight(0xfff6e9,p);l.position.set(x,y,z);scene.add(l);
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);parent.add(o);return o;
  }
  const gold=new T.MeshStandardMaterial({color:0xffcd80,metalness:.52,roughness:.26});
  const edge=new T.MeshBasicMaterial({color:0xffebbc});
  const glass=crystal(water);
  mesh(group,new T.CapsuleGeometry(83,202,24,80).rotateZ(Math.PI/2),glass).renderOrder=5;
  const ring=(x,r,t,m)=>mesh(group,new T.TorusGeometry(r,t,10,96).rotateY(Math.PI/2),m,x);
  for(const s of [-1,1]){
    ring(s*101,83,1.65,gold);ring(s*105,83,.56,edge);
    mesh(group,new T.SphereGeometry(4,18,12),gold,184*s);
    mesh(group,new T.SphereGeometry(2,14,10),edge,187*s);
  }
  const letters=[];
  function letter(s){
    const o=new T.Group();group.add(o);letters.push({s,o});
    const colors=s<0?[0x86bafa,0x659bed,0xc6e6ff]:[0xc19bf7,0x9d70e1,0xe6d3ff];
    const paper=(coords,z,color)=>{
      const shape=new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)));
      mesh(o,new T.ExtrudeGeometry(shape,{depth:1,bevelThickness:.7,bevelSize:.7,bevelSegments:3}),
        new T.MeshStandardMaterial({color,roughness:.78}),0,0,z);
    };
    paper([[-49,-32],[49,-32],[49,32],[-49,32]],0,colors[0]);
    paper([[-48,-32],[0,4],[48,-32]],2,colors[1]);
    paper([[-49,32],[49,32],[4,-5],[0,-6],[-4,-5]],4,colors[2]);
    mesh(o,new T.CylinderGeometry(7.7,7.7,2.8,32).rotateX(Math.PI/2),gold,0,-4,7);
    mesh(o,new T.TorusGeometry(6,.5,6,32),edge,0,-4,8.6);
    mesh(o,new T.OctahedronGeometry(3.8),edge,0,-4,9).scale.x=.65;
  }
  if(state.david_seal)letter(-1);
  if(state.lynn_seal)letter(1);
  if(letters.length===2){
    mesh(group,new T.CylinderGeometry(84,84,8,96,1,true).rotateZ(Math.PI/2),gold);
    for(const s of [-1,1]){
      ring(s*4,84,.65,edge);
      for(const path of [[[0,33,80],[s*20,51,72],[s*30,41,79],[s*21,32,86],[0,33,80]],
          [[0,33,80],[s*10,23,85],[s*13,7,89],[s*18,-3,90]]]){
        mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),36,2.2,9),gold);
      }
    }
    mesh(group,new T.SphereGeometry(6,24,16),gold,0,33,85);
    mesh(group,new T.OctahedronGeometry(4.5),edge,0,33,90);
  }
  const dust=[];
  for(let i=0;i<54;i++){
    const x=Math.sin(i*31.6)*154,y=Math.cos(i*13)*Math.sqrt(1-(x/186)**2)*58;
    for(const [u,v] of [[.56,2.7],[1.9,.48]])dust.push(x-u,y,36,x,y-v,36,x+u,y,36,x-u,y,36,x+u,y,36,x,y+v,36);
  }
  const sparks=new T.BufferGeometry();
  sparks.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const stars=mesh(group,sparks,new T.MeshBasicMaterial({color:0xffeda9,transparent:true,side:T.DoubleSide,depthWrite:false}));
  const shine=now=>{
    const f=T.MathUtils.clamp((now-state.created)/Math.max(1,state.opens-state.created),0,1);
    stars.material.opacity=.16+.84*f*f;
  };
  shine(state.now);
  const drift=[];
  for(let i=0;i<25;i++){
    const animal=i<3;
    const o=new T.Sprite(new T.SpriteMaterial({map:animal?bell:air,transparent:true,opacity:animal ? .85:.46,depthWrite:false}));
    const x=animal?[-.82,.8,.61][i]:Math.sin(i*49.2)*.97;
    const y=animal?[.46,-.35,.74][i]:0;
    const w=animal?[68,88,37][i]:5+7*(i%4)/3;
    o.material.rotation=animal?(i===0 ? .36:-.29):0;
    o.position.z=-145;
    scene.add(o);drift.push({o,x,y,w,animal});
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=.11,grab=null,time=0,frame=0,last=0,visible=false,dead=false;
  function draw(){
    group.position.y=9+Math.sin(time*.95)*3;
    group.rotation.set(.07,angle,-.075+Math.sin(time*.64)*.024);
    for(const {o,s} of letters){
      o.position.set(letters.length===1?0:s*65,Math.sin(time*1.25+s)*4,6);
      o.rotation.z=-s*.115+Math.cos(time*.97+s)*.05;
    }
    drift.forEach(({o,x,y,w,animal},i)=>{
      const phase=time*.8+i;
      const height=animal?y*175+Math.sin(phase)*9:((time*(8+i%5)+i*113)%410)-205;
      o.position.set(x*camera.aspect*176+Math.cos(phase)*5,height,-145);
      o.scale.set(w,animal?w*(1.23+Math.sin(phase*2)*.055):w,1);
    });
    renderer.render(scene,camera);
  }
  function resize(){
    if(dead)return;
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(devicePixelRatio||1,2,1400/width);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(canvas.width===w&&canvas.height===h&&camera.aspect===width/height&&glass.uniforms.size.value.x)return;
    renderer.setSize(w,h,false);
    renderer.getDrawingBufferSize(glass.uniforms.size.value);
    camera.aspect=width/height;
    camera.position.z=Math.max(514,870/camera.aspect);
    camera.updateProjectionMatrix();
    if(visible&&!document.hidden)draw();
  }
  function tick(now){
    frame=0;
    if(dead||!visible||document.hidden||reduced.matches)return;
    if(now-last>=40){
      time+=Math.min(.09,(now-last)/1000);last=now;draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function resume(){
    cancelAnimationFrame(frame);frame=0;last=performance.now();
    if(!dead&&visible&&!document.hidden){
      draw();if(!reduced.matches)frame=requestAnimationFrame(tick);
    }
  }
  const observer=new ResizeObserver(resize),inView=new IntersectionObserver(([e])=>{visible=e.isIntersecting;resume();});
  observer.observe(host);inView.observe(host);
  document.addEventListener('visibilitychange',resume);reduced.addEventListener('change',resume);
  canvas.onpointerdown=e=>{grab=e.clientX;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(grab===null)return;
    angle+=(e.clientX-grab)*.012;grab=e.clientX;draw();
  };
  canvas.onlostpointercapture=()=>{grab=null;};
  // Size synchronously; the first visible intersection owns the initial paint.
  resize();
  return {
    update(now){shine(now);if(reduced.matches&&visible&&!document.hidden)draw();},
    dispose(){
      dead=true;cancelAnimationFrame(frame);observer.disconnect();inView.disconnect();
      document.removeEventListener('visibilitychange',resume);reduced.removeEventListener('change',resume);
      const materials=new Set();
      scene.traverse(o=>{
        if(o.isMesh)o.geometry.dispose();
        if(o.material)materials.add(o.material);
      });
      for(const item of [...materials,water,bell,air])item.dispose();
      renderer.dispose();renderer.forceContextLoss();canvas.remove();
    }
  };
}
