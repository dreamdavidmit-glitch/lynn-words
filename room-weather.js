import * as T from './vendor/three/three.module.min.js';

const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b);
export function beijingSky(ms=Date.now()){
  const hour=((ms+28800000)%86400000)/3600000;
  const dawn=smooth(hour,5,8.5),day=smooth(hour,8,12);
  const dusk=smooth(hour,16,19.5);
  const phase=1-dawn+dusk;
  return {phase, noon:day*(1-smooth(hour,15,17)),east:1-smooth(hour,8,16),
    label:hour<5||hour>=22?'深夜':hour<11?'晨光':hour<16?'午后':hour<19.5?'黄昏':'夜色'};
}

// Shared angular drawing for the finder, dome and star projector.
export function winterStars(ctx,x,y,size){
  ctx.save();ctx.translate(x,y);ctx.scale(size/200,size/200);
  const dots=[[0,-99],[-37,-48],[-16,-48],[-57,5],[-30,5],[-80,72],[-13,72],[-13,97],[13,97],[13,72],[80,72],[30,5],[57,5],[16,-48],[37,-48]];
  ctx.beginPath();
  for(const [u,v] of dots)ctx.lineTo(u,v);
  ctx.closePath();ctx.strokeStyle='#ffd999b8';ctx.lineWidth=1.8;ctx.stroke();
  for(const [u,v] of dots){
    ctx.beginPath();ctx.fillStyle='#fff3c5';ctx.shadowBlur=8;ctx.shadowColor='#ffad44';
    ctx.arc(u,v,3,0,Math.PI*2);ctx.fill();
  }
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const r=i%2?5:14,a=i*Math.PI/5;
    ctx.lineTo(Math.sin(a)*r,-99-Math.cos(a)*r);
  }
  ctx.closePath();ctx.fill();ctx.restore();
}

export function dressWindows(rooms,reduced){
  const curtains=[],drops=[];
  const cloth=new T.MeshStandardMaterial({color:0xcbbcd2,roughness:.96,side:T.DoubleSide,transparent:true,opacity:.82,depthWrite:false});
  const rain=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},
    vertexShader:`varying vec2 pane;
      void main(){pane=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pane; uniform float time;
      float hash(vec2 p){return fract(sin(dot(p,vec2(29.3,73.1)))*13941.7);}
      vec3 bead(vec2 p,float rate){
        float n=hash(vec2(floor(p.x),12.));
        p.y+=rate*(time*(.36+n*.57)+.12*sin(time*1.7+n*12.))+n*7.;
        vec2 cell=floor(p);float j=hash(cell);
        vec2 q=fract(p)-vec2(.23+j*.54,.19);
        q.x+=.025*sin(p.y*7.+j*32.);
        vec2 k=q*vec2(1.,3.8);
        float r=length(k),size=.05+.065*hash(cell+3.);
        float a=1.-smoothstep(size*.65,size,r);
        float trail=(1.-smoothstep(.0,.034,abs(q.x)))*smoothstep(.0,.04,q.y)*(1.-smoothstep(.05,.57,q.y));
        float glint=1.-smoothstep(.0,size*.55,length(k-vec2(-.32,.39)*size));
        return vec3(a,glint,trail)*step(.39,j);
      }
      void main(){
        vec3 f=bead(pane*vec2(7.,1.22),.44)+bead(pane*vec2(14.,2.44)+3.,0.)*.68;
        gl_FragColor=vec4(mix(vec3(.064,.092,.16),vec3(.94,.97,1.),clamp(f.y*1.8+f.z,0.,1.)),min(.87,f.x*.37+f.y*.68+f.z*.18));
        #include <colorspace_fragment>
      }`
  });
  const glass=new T.PlaneGeometry(13.58,5.96);
  for(const room of rooms){
    const pane=new T.Mesh(glass,rain);pane.position.set(0,3.13,4.53);
    pane.visible=false;pane.raycast=()=>{};drops.push(pane);room.add(pane);
    for(const side of [-1,1]){
      const geo=new T.PlaneGeometry(1,1,40,18);
      const p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const u=p.getX(i)+.5,v=.5-p.getY(i);
        p.setXYZ(i,side*(6.79-u*(.56+.34*v+.22*Math.sin(v*5.8))),6.24-v*6.08+.028*Math.sin(u*23)*v,
          4.11+.079*Math.cos(u*31.42)-.12*v*v);
      }
      geo.computeVertexNormals();
      const curtain=new T.Mesh(geo,cloth);curtain.raycast=()=>{};room.add(curtain);
      const twin=curtains.find(c=>c.side===side);
      curtains.push({geo,base:twin?.base || p.array.slice(),side,zone:room.name.toLowerCase(),twin});
    }
  }
  let last=-1;
  return (seconds,wet,open)=>{
    for(const mesh of drops)mesh.visible=wet&&!open[mesh.parent.name.toLowerCase()];
    if(reduced||seconds-last<.05)return;
    last=seconds;
    if(wet)rain.uniforms.time.value=seconds;
    for(const {geo,base,side,zone,twin} of curtains){
      const p=geo.attributes.position;
      // Both rooms use the same local folds and clock. Only an open door
      // changes the wave; keep separate buffers for independent door motion.
      if(twin && !!open[zone]===!!open[twin.zone]){
        p.array.set(twin.geo.attributes.position.array);
        geo.attributes.normal.array.set(twin.geo.attributes.normal.array);
        p.needsUpdate=geo.attributes.normal.needsUpdate=true;
        continue;
      }
      for(let i=0;i<p.count;i++){
        const k=i*3,v=1-geo.attributes.uv.getY(i);
        const wave=Math.sin(seconds*.89+side*1.78+v*3+base[k]*1.6)*v*v*(open[zone] ? .135 : .047);
        p.setXYZ(i,base[k]+side*wave,base[k+1]+wave*.17,base[k+2]-Math.abs(wave)*1.5);
      }
      p.needsUpdate=true;geo.computeVertexNormals();
    }
  };
}
