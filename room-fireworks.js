import * as THREE from './vendor/three/three.module.min.js';

import { valleyLongitude } from './room-dusk.js';
import { buildMist } from './room-mist.js';

// Times are detonation offsets in ms, not entry-relative launch times. The
// zero shell climbs in the *previous* loop; the two stars join it only once.
const midnight = Date.parse('2027-01-01T00:00:00+08:00');
const loopMs = 19800, smokeMs = 4050;
const launches = [
  {at:0,     lift:1100, x:1.4,   y:13.8, z:40,   spread:5.9, tint:0xffce70, willow:true},
  {at:3240,  lift:900,  x:-4.8,  y:15.6, z:43.5, spread:5.4, tint:0xc7a4ff, ring:true},
  {at:5020,  lift:1120, x:6.9,   y:14.4, z:42,   spread:5.2, tint:0x79bcff},
  {at:6960,  lift:1040, x:-2.3,  y:13.4, z:38.5, spread:5.3, tint:0xffc571, willow:true},
  {at:9170,  lift:1050, x:-5.1,  y:16.8, z:45,   spread:5.2, tint:0xc19aff, star:true, chime:200},
  {at:9490,  lift:980,  x:7.7,   y:17.2, z:46,   spread:5.4, tint:0x71b5ff, star:true, chime:420},
  {at:11600, lift:1010, x:2.8,   y:11.8, z:35,   spread:4.4, tint:0xffbe98},
  {at:13450, lift:1090, x:6.7,   y:15.1, z:44,   spread:5.1, tint:0xd1acff, ring:true},
  {at:15560, lift:1110, x:-3.2,  y:14.6, z:40,   spread:5.7, tint:0xffda8d, willow:true},
  {at:17720, lift:1020, x:6.8,   y:14.2, z:41.5, spread:5.3, tint:0x89caff}
];

function buildBuffer(capacity, points) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(capacity*3), shades = new Float32Array(capacity*4);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('sparkShade', new THREE.BufferAttribute(shades,4).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0,0);
  const material=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false,
    uniforms:{pixels:{value:600}},
    vertexShader:`
      attribute vec4 sparkShade;
      uniform float pixels;
      varying vec4 vSpark;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*view;
        ${points ? 'gl_PointSize=clamp(pixels * (0.23 + 0.52*sparkShade.a) / -view.z,2.0,13.0);' : ''}
        vSpark=sparkShade;
      }`,
    fragmentShader:`
      varying vec4 vSpark;
      void main(){
        ${points ? `float radius = length(gl_PointCoord * 2.0 - 1.0);
        float lens = 0.82 * exp(-radius * radius * 7.3) + 0.18 * exp(-radius * radius * 2.8);
        gl_FragColor = vec4(mix(vSpark.rgb,vec3(1.0,0.96,0.86),0.30*(1.0-radius)),vSpark.a*lens*(1.0-smoothstep(.78,1.0,radius)));` :
        'gl_FragColor = vSpark;'}
        #include <colorspace_fragment>
      }`
  });
  const object=points ? new THREE.Points(geometry,material) : new THREE.LineSegments(geometry,material);
  object.frustumCulled=false;
  return {object, positions, shades, size:0};
}

export function buildHarborFireworks(room, scene, harborUniforms, mobile) {
  const count=mobile ? 72 : 108;
  const tailSteps=mobile ? 4 : 6;
  const lines=buildBuffer(count*tailSteps*2*3,false);
  const heads=buildBuffer(count*3+12,true);
  lines.object.renderOrder=-3;
  heads.object.renderOrder=-2;
  room.add(lines.object, heads.object);
  const smoke=buildMist(room,25,-4);
  const ember=new THREE.Color(0xffa044);
  const particleTint=new THREE.Color();
  // A small amount of the distant light comes through the glass.
  const spill=new THREE.RectAreaLight(0xffc590,0,8.5,4.4);
  spill.position.set(0,3.4,4.46);
  spill.lookAt(0,1.6,-4.2);
  scene.add(spill);

  const pearl=new THREE.Color(0xfff3ce);
  const bursts=launches.map((item,index) => {
    const color=new THREE.Color(item.tint);
    const rim=item.star || item.ring ? count*5/6 : 0;
    let maxLife=0;
    const dispersal=Array.from({length:count},(_,i)=>{
      const seed=Math.sin(i*129.13+index);
      let x,y,z,life,shade=color;
      if (i<rim) {
        // Equal samples per edge keep both five-point outlines legible on mobile.
        const angle=Math.PI/2+(item.x<0 ? -.14 : .14);
        if (item.star) {
          const edge=10*i/rim, k=Math.floor(edge), mix=edge-k;
          const a=angle+k*Math.PI/5, b=a+Math.PI/5;
          const r=(k%2 ? .46 : 1)*(1-mix), s=(k%2 ? 1 : .46)*mix;
          x=Math.cos(a)*r+Math.cos(b)*s;
          y=Math.sin(a)*r+Math.sin(b)*s;
          if (!mix) shade=pearl;
        } else {
          const a=angle+i/rim*Math.PI*2;
          x=Math.cos(a)*(1+.035*seed);
          y=Math.sin(a)*.92;
        }
        z=y*(item.star ? -.18 : .38)+seed*.045;
        life=1.96+.17*seed;
      } else {
        // Fibonacci sphere, or a broad upper canopy with shorter lower boughs.
        const rise=1-2*(i-rim+.5)/(count-rim);
        const angle=i*2.399963+index*.78;
        y=item.willow ? .41+.59*rise : rise;
        const radial=Math.sqrt(1-y*y);
        x=Math.cos(angle)*radial;
        z=Math.sin(angle)*radial*.82;
        life=item.willow ? 2.62+.26*rise+.29*seed : 1.86+.23*seed;
        if (rim || i%8===0) shade=pearl;
      }
      maxLife=Math.max(maxLife,life);
      const speed=item.spread*(i<rim ? 1 : rim ? .38 : .86+.14*seed);
      return {x:x*speed,y:y*speed,z:z*speed,life,shade,shine:.72+.28*Math.sin(i*36.17)**2};
    });
    return {...item,color,dispersal,maxLife,u:valleyLongitude(Math.atan2(item.x,item.z))};
  });
  // Reuse the same time samples for every spark in a shell and both ends
  // of adjacent line segments. No temporary vectors in the frame loop.
  const samples=Array.from({length:tailSteps+1},(_,i)=>({
    weight:(1-i/tailSteps)**1.25, travel:0, drop:0, drift:0
  }));

  function add(buffer,x,y,z,color,alpha) {
    const index=buffer.size++;
    const pos=index*3, rgba=index*4;
    buffer.positions[pos]=x; buffer.positions[pos+1]=y; buffer.positions[pos+2]=z;
    buffer.shades[rgba]=color.r;buffer.shades[rgba+1]=color.g;buffer.shades[rgba+2]=color.b;
    buffer.shades[rgba+3]=alpha;
  }
  function setCounts(buffer) {
    const geo=buffer.object.geometry;
    geo.setDrawRange(0,buffer.size);
    if (buffer.size) {
      geo.attributes.position.needsUpdate=true;
      geo.attributes.sparkShade.needsUpdate=true;
    }
  }
  function trail(i,last,x,y,z,color,alpha) {
    if (i===0) add(heads,x,y,z,color,Math.min(1,alpha*1.15));
    const fade=alpha*samples[i].weight;
    if (i>0) add(lines,x,y,z,color,fade);
    if (i<last) add(lines,x,y,z,color,fade);
  }
  function comet(burst,time) {
    // Keep the ignition point alive until the first sparks have separated.
    const age=burst.lift/1000+time;
    const alpha=.88*THREE.MathUtils.smoothstep(age,0,.06)*(1-THREE.MathUtils.smoothstep(time,0,.19));
    // Retract the fuse before the third shell needs all its line vertices.
    const spacing=.043*(1-THREE.MathUtils.smoothstep(time,0,.12));
    const last=spacing ? Math.min(tailSteps,Math.ceil(age/spacing)) : 0;
    for(let i=0;i<=last;i++){
      const t=THREE.MathUtils.clamp(1+(Math.min(time,0)-i*spacing)*1000/burst.lift,0,1);
      const progress=t*(1.65-.65*t);
      trail(i,last,burst.x+(t-1)*.84,1.3+(burst.y-1.3)*progress,
        burst.z+(1-t)*2.2,pearl,alpha);
    }
  }
  function bloom(burst,time,crown) {
    const willow=burst.willow;
    const drag=willow ? .72 : .97;
    const gravity=willow ? 1.33 : burst.star ? .64 : 1.02;
    const length=willow ? .36+.72*THREE.MathUtils.smoothstep(time,.45,2.35) : burst.star ? .18 : .29;
    const spacing=length/tailSteps;
    const last=Math.min(tailSteps,Math.ceil(time/spacing));
    for(let i=0;i<=last;i++){
      const t=Math.max(0,time-i*spacing), sample=samples[i];
      sample.travel=(1-Math.exp(-drag*t))/drag*(crown ? 1.15 : 1);
      sample.drop=gravity*t*t;
      sample.drift=(willow ? .15 : .08)*t*t;
    }
    const opening=THREE.MathUtils.smoothstep(time,.02,.18);
    const fadeFrom=willow ? .46 : burst.star ? .38 : .26;
    for(const path of burst.dispersal) {
      if(time>=path.life) continue;
      const age=time/path.life;
      const flicker=1-age*(.19+.19*Math.sin(time*20+path.x*9));
      const alpha=opening*path.shine*flicker*(1-THREE.MathUtils.smoothstep(age,fadeFrom,1));
      const color=willow ? particleTint.copy(path.shade).lerp(ember,.72*age*age) : path.shade;
      for(let i=0;i<=last;i++){
        const sample=samples[i];
        trail(i,last,burst.x+path.x*sample.travel+sample.drift,
          burst.y+path.y*sample.travel-sample.drop,burst.z+path.z*sample.travel,color,alpha);
      }
    }
  }
  function update(_elapsed, animate, darkness = 0) {
    // Sample the wall clock once, even after a suspended tab. Reduced motion
    // always paints the same still, with no pulsing light inside the room.
    const offset=animate ? Date.now()-midnight : 1370;
    lines.size=heads.size=0;
    smoke.reset();
    let glow=0, lightX=0;
    let reflections=0;
    for (const flash of harborUniforms) flash.set(0,0,0,0);
    for (const burst of bursts) {
      // Wrap each flight, not the entire sky. Include negative pre-midnight
      // offsets and let the last shell's sparks and mist run out naturally.
      const phase=(offset-burst.at+burst.lift)%loopMs;
      let ms=(phase<0 ? phase+loopMs : phase)-burst.lift;
      if (burst.star && offset>=burst.chime-burst.lift && offset<=burst.chime+smokeMs) {
        ms=offset-burst.chime;
      }
      if(ms>smokeMs) continue;
      const time=ms/1000;
      const crown=burst.at===0 && offset===ms;
      if(time<.19) comet(burst,time);
      if(time<-.08) continue;
      const flash=(crown ? .94 : .68)*(time<0 ? THREE.MathUtils.smoothstep(time,-.08,0) : Math.exp(-time*4.3));
      glow+=flash;
      lightX+=flash*burst.x/burst.z;
      if(time<2.25 && reflections<harborUniforms.length) {
        const afterglow=.021*Math.max(0,1-time/2)*THREE.MathUtils.smoothstep(time,0,.13);
        harborUniforms[reflections++].set(burst.u,flash*.16+afterglow,time,burst.color.g);
      }
      if(time>.02 && time<burst.maxLife) bloom(burst,time,crown);
      if(time<=.16) continue;
      const smokeFade=THREE.MathUtils.smoothstep(time,.16,.86)*(1-THREE.MathUtils.smoothstep(time,1.30,smokeMs/1000));
      const spread=1-Math.exp(-time*1.14);
      for(let i=0;i<5;i++){
        const a=i*2.399963+burst.x;
        smoke.add(burst.x+Math.cos(a)*1.72*spread+time*.29,
          burst.y+Math.sin(a)*.78*spread+time*.12,burst.z+Math.sin(a)*1.60*spread,
          .85+time*.67+i*.22,(.078+flash*.23)*smokeFade, i*91.17+time*.61);
      }
    }
    spill.intensity=animate ? Math.min(glow,.96) * (.35-.17*darkness) : 0;
    spill.position.x=glow>.003 ? 4.46*lightX/glow : 0;
    spill.lookAt(spill.position.x*.5,1.6,-4.2);
    smoke.flush();
    setCounts(lines);setCounts(heads);
  }
  return {update, resize(height){heads.object.material.uniforms.pixels.value=height;smoke.resize(height);}};
}
