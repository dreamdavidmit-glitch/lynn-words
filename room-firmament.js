import * as T from './vendor/three/three.module.min.js';
import {environment,grainMap,makeBody,dispose} from './universe/objects.js?v=quiet1';
import {winterStars} from './room-weather.js';

// A private render target keeps the room lights and shadows out of deep space.
export function firmament(festive,reduced){
  const low=matchMedia('(pointer: coarse)').matches;
  const sky=new T.Scene(),eye=new T.PerspectiveCamera(57,1,.04,900);
  const grain=grainMap(),backdrop=environment(sky,grain,low);
  const settings={density:1.04,reduce:reduced};
  const planet=makeBody({id:'iris',kind:'planet',style:{
    size:1.48,material:'garden',color:'#8476a7',sea:'#203361',air:'#b7bcff',
    seed:39,water:.565,cloud:.34,lux:.68,spin:.14,tilt:24,rotationX:9,
    rings:true,polar:true,power:1,atmosphere:1.15
  }},grain,low);
  const moon=makeBody({id:'luna',kind:'moon',style:{
    size:1.14,material:'basalt',seed:7,color:'#d8bdac',air:'#aeb9ee',sea:'#664870',
    water:0,cloud:0,spin:.06,power:1,atmosphere:.35
  }},grain,low);
  sky.add(planet.group,moon.group);
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');
  if(festive)winterStars(g,256,256,420);
  const art=new T.CanvasTexture(c);art.colorSpace=T.SRGBColorSpace;
  const tree=new T.Mesh(new T.PlaneGeometry(9,9),new T.MeshBasicMaterial({
    map:art,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.62
  }));
  tree.visible=festive;sky.add(tree);
  const twins=[0xffb469,0xc2aaff].map(color=>{
    const glow=new T.Sprite(new T.SpriteMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    sky.add(glow);return glow;
  });
  const disc=document.createElement('canvas');disc.width=disc.height=128;
  const pen=disc.getContext('2d'),light=pen.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.055,1],[.12,.52],[.28,.17],[.58,.042],[1,0]])light.addColorStop(p,'rgba(255,255,255,'+a+')');
  pen.fillStyle=light;pen.fillRect(0,0,128,128);
  const spark=new T.CanvasTexture(disc);
  twins.forEach(t=>t.material.map=spark);
  const frame=new T.WebGLRenderTarget(1,1);
  const screen=new T.Scene(),viewer=new T.OrthographicCamera(-1,1,1,-1,0,2);
  viewer.position.z=1;
  function lens(w,h,ceiling){
    const m=new T.ShaderMaterial({
      transparent:ceiling,depthWrite:false,uniforms:{image:{value:frame.texture},wall:{value:ceiling}},
      vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;uniform sampler2D image;uniform bool wall;
      void main(){
        vec2 p=st-.5;
        vec2 q=wall?st+p*dot(p,p)*.07:st;
        vec3 c=texture2D(image,q).rgb;
        c*=1.04-.43*dot(p,p);
        c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
        vec2 edge=min(st,1.-st);
        float fade=smoothstep(0.,.17,min(edge.x*1.51,edge.y));
        gl_FragColor=vec4(pow(c,vec3(.454545)),wall?fade*.97:1.);
      }`
    });
    return new T.Mesh(new T.PlaneGeometry(w,h),m);
  }
  screen.add(lens(2,2,false));
  const lid=lens(13.67,9.02,true);
  lid.position.y=6.622;lid.rotation.set(Math.PI/2,0,Math.PI);
  const size=new T.Vector2();
  let last=-Infinity,previousView=null,previousPair=null;
  const lastPan=new T.Vector2();
  return {screen,viewer,lid,
    render(renderer,now,aspect,view,paired,pan,observer,room){
      const ratio=view?aspect:13.67/9.02;
      renderer.getDrawingBufferSize(size);
      const limit=view?(low?1024:1728):(low?640:1024);
      const w=Math.round(Math.min(limit,limit*ratio,view?size.x:limit)),h=Math.round(w/ratio);
      if(previousView===view&&previousPair===paired&&lastPan.equals(pan)&&now>=last&&now-last<(view?24:80)&&frame.width===w&&frame.height===h)return;
      previousView=view;previousPair=paired;lastPan.copy(pan);last=now;
      frame.setSize(Math.max(1,w),Math.max(1,h));
      const t=reduced?0:(now%86400000)/1000;
      const narrow=T.MathUtils.clamp((1.24-ratio)/.7,0,1);
      eye.aspect=ratio;eye.fov=57+narrow*13;eye.updateProjectionMatrix();
      const x=view?pan.x:(room.position.x-observer.position.x)*.042;
      const y=view?pan.y:-observer.position.z*.045;
      eye.position.set(x*1.45+.18*Math.sin(t*.034),y*.85,0);
      eye.rotation.set(y*.25,-x*.42,0,'YXZ');
      const scale=Math.min(1,ratio*1.34);
      planet.group.position.set((2.25-narrow*1.41)*scale,.66+narrow*.94,-8.6/scale);
      moon.group.position.set((-2.52+narrow*1.14)*scale,-.94-narrow*.62,-5.74/scale);
      tree.position.set((-18+narrow*9)*scale,7.8+9*narrow,-54);
      planet.update(t,8.6);moon.update(t,5.74);
      twins.forEach((s,i)=>{
        s.visible=paired;
        const a=t*.084+i*Math.PI;
        s.position.set((-1.6+Math.cos(a)*1.46)*scale,-1.1-narrow*2.35+Math.sin(a)*1.14, -13+Math.sin(a)*1.8);
        s.scale.setScalar(1.82);
      });
      backdrop(eye,t,settings);
      const old=renderer.getRenderTarget(),update=renderer.shadowMap.needsUpdate;
      try{
        renderer.shadowMap.needsUpdate=false;
        renderer.setRenderTarget(frame);renderer.render(sky,eye);
      }finally{renderer.setRenderTarget(old);renderer.shadowMap.needsUpdate=update;}
    },
    destroy(){dispose(sky);dispose(screen);grain.dispose();art.dispose();spark.dispose();frame.dispose();}
  };
}
