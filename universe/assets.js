import * as T from '../vendor/three/three.module.min.js';
import {decodeModel} from './model-data.js';
import {paint,put} from './forms.js';

// Per scene cache. Do not reuse private object URLs across authors or sessions.
export function assets(api,alive){
  const loads=new Map(),owned=new Set(),queue=[];
  let jobs=0;
  function pump(){
    if(!alive())return;
    while(jobs<3&&queue.length){
      jobs++;const {work,done,fail}=queue.shift();
      work().then(done,fail).finally(()=>{jobs--;pump();});
    }
  }
  function get(k,work){
    if(!loads.has(k))loads.set(k,new Promise((done,fail)=>{queue.push({work,done,fail});pump();}));
    return loads.get(k);
  }
  function blob(d,id){
    return get(d.id+'-'+d.version+'-'+id,()=>api.file(d.key||d.id,id));
  }
  async function texture(d,set){
    try{
      const id=d.key||d.id;
      const ids=d.style.texture?[d.style.texture]:d.base&&!d.key?[]:(d.detail|| (await api.item(id)).detail).files;
      for(const f of ids){
        if(!alive())return;
        const b=await blob(d,f);if(!b.type.startsWith('image/'))continue;
        const im=await createImageBitmap(b,{imageOrientation:'flipY',resizeWidth:768,resizeQuality:'medium'});
        if(!alive()){im.close();return;}
        const tex=new T.Texture(im);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;owned.add(tex);set(tex);return;
      }
    }catch{/* A revoked attachment leaves its procedural placeholder. */}
  }
  async function model(d,parent,size){
    try{
      const b=await blob(d,d.style.model);if(!alive())return;
      const {points,index}=decodeModel(new Uint8Array(await b.arrayBuffer()));if(!alive())return;
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(points,3));
      if(index)geo.setIndex(new T.BufferAttribute(index,1));
      geo.center();geo.computeVertexNormals();geo.computeBoundingSphere();
      const a=d.style,m=paint(a.color,a.roughness??.72,a.metalness??.12);
      const mesh=put(parent,geo,m);mesh.scale.setScalar(size*.5/Math.max(.00001,geo.boundingSphere.radius));
    }catch{/* Invalid assets are not passed to the renderer. */}
  }
  return {texture,model,free(){queue.length=0;loads.clear();for(const t of owned){t.image.close?.();t.dispose();}owned.clear();}};
}
export async function photoBlob(renderer,low,cam,draw,restore,width,height){
  const canvas=renderer.domElement,max=low?2560:4096,limit=low?3900000:9000000;
  const f=Math.min(1,max/width,max/height,Math.sqrt(limit/(width*height)),renderer.capabilities.maxTextureSize/Math.max(width,height));
  const w=Math.floor(width*f),h=Math.floor(height*f);
  try{
    cam.clearViewOffset();renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();draw();
    return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('显存不足，请降低分辨率。')),'image/jpeg',.96));
  }finally{restore();}
}

// Three's internal 3D placeholder textures require clean pixel unpack state when
// another renderer used this canvas just before the scene change.
export function retire(renderer,lose){
  const gl=renderer.getContext();
  if(!gl.isContextLost()){
    renderer.resetState();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  }
  renderer.dispose();
  if(lose&&!gl.isContextLost())renderer.forceContextLoss();
}
