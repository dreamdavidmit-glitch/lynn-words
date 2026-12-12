import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from './vendor/three/three.module.min.js';

// Imported maps encode smooth leather and polished boards. Remap the range
// *after* sampling so deep creases keep their variation without mirror glints.
export function satinFinish(mat, minimum) {
  if(!mat.roughnessMap) return;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.finishFloor={value:minimum};
    shader.fragmentShader='uniform float finishFloor;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = mix(finishFloor, 1.0, roughnessFactor);'
    );
  };
}

// Per-room maps shared by every piece. Red is relief, green is roughness.
// Keep these linear and separate from the dyed sRGB albedo.
export function furnitureFinishes(glaze) {
  let seed=72839;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
  function texture(w,h,pixels,colorSpace) {
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    canvas.getContext('2d').putImageData(pixels,0,0);
    const tex=new CanvasTexture(canvas);
    tex.colorSpace=colorSpace;
    tex.wrapS=tex.wrapT=RepeatWrapping;
    tex.anisotropy=4;
    return tex;
  }
  function surface(w,h,sample,scale) {
    const albedo=new ImageData(w,h), relief=new ImageData(w,h);
    for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=4){
      const [r,g,b,height,rough]=sample(x,y);
      const a=albedo.data,d=relief.data;
      a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]=255;
      d[i]=height;d[i+1]=rough;d[i+3]=255;
    }
    const bumpMap=texture(w,h,relief,NoColorSpace);
    return {map:texture(w,h,albedo,SRGBColorSpace),bumpMap,roughnessMap:bumpMap,bumpScale:scale,roughness:1};
  }
  const wood=surface(768,256,(x,y)=>{
    const u=x*Math.PI/384,v=y*Math.PI/128;
    const wave=v+.091*Math.sin(u+2*v)+.062*Math.sin(2*u-v)+.023*Math.sin(5*u+4*v);
    const ring=wave*19+1.25*Math.sin(9*wave);
    const pore=(.5+.5*Math.cos(ring))**7;
    const fiber=Math.sin(wave*109+.61*Math.sin(3*u))+noise();
    const tone=9*Math.sin(ring)+6*Math.sin(5*wave)+6*fiber-19*pore+noise()*12;
    return [191+tone,154+tone,122+tone,141+fiber*25-pore*42,181+24*pore-9*fiber];
  },.00135);
  const linen=surface(384,256,(x,y)=>{
    const over=((x>>2)+(y>>2))%2;
    const yarn=Math.sin((over?x:y)*Math.PI/2);
    const thread=yarn*8+noise()*22;
    return [241+thread,238+thread,234+thread,125+thread*3,238-yarn*10];
  },.00072);
  const hide=surface(384,256,(x,y)=>{
    const grain=5*Math.sin(.31*x+Math.sin(.49*y))*Math.sin(.61*y)+noise()*28;
    return [235+grain,222+grain,207+grain,128+grain*3.2,195-grain];
  },.0011);
  for(const map of [linen.map,linen.bumpMap,hide.map,hide.bumpMap]) map.repeat.set(2,2);
  return {wood,linen,hide,ceramic:{map:glaze,bumpMap:glaze,bumpScale:.0018,roughness:.51}};
}
