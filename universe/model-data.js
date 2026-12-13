// Deliberately narrow glTF 2 subset. Neither side invokes a URL or extension loader.
// Rebuild only typed triangle buffers. Scene graphs, scripts and materials are not executed.
export function decodeModel(bytes){
  function check(ok){if(!ok)throw Error('请使用静态三角网格 GLB 或内嵌 glTF，单个网格，最多 4 万三角面，无外部引用、压缩、贴图或动画。');}
  const size=bytes.byteLength;
  check(size>=20&&size<=4194304);
  const header=new DataView(bytes.buffer,bytes.byteOffset,size),u32=i=>header.getUint32(i,true);
  const decode=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
  let doc,bin;
  const glb=u32(0)===0x46546c67;
  if(glb){
    const n=u32(12),p=n+20;
    check(u32(4)===2&&u32(8)===size&&u32(16)===0x4e4f534a&&n<524288&&p+8<=size&&
      u32(p+4)===0x004e4942&&u32(p)===size-p-8);
    doc=decode(bytes.subarray(20,p));bin=bytes.subarray(p+8);
  }else{
    doc=decode(bytes);const uri=doc?.buffers?.[0]?.uri;
    check(typeof uri==='string'&&/^data:application\/(?:octet-stream|gltf-buffer);base64,[a-zA-Z0-9+/]+={0,2}$/.test(uri));
    const raw=atob(uri.slice(uri.indexOf(',')+1));
    bin=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bin[i]=raw.charCodeAt(i);
    delete doc.buffers[0].uri;
  }
  const array=(x,n)=>Array.isArray(x)&&x.length<=n;
  check(doc.asset?.version==='2.0'&&array(doc.buffers,1)&&array(doc.meshes,1)&&array(doc.accessors,32)&&
    array(doc.bufferViews,32)&&array(doc.nodes||[],1)&&array(doc.meshes[0]?.primitives,1));
  check(doc.buffers[0].byteLength<=bin.length&&bin.length-doc.buffers[0].byteLength<=3);
  for(const key of ['extensionsRequired','extensionsUsed','skins','animations','images','textures','cameras'])check(!doc[key]?.length);
  const keys=[doc];let count=0;
  while(keys.length){
    const o=keys.pop();
    for(const [k,v] of Object.entries(o)){
      check(++count<2400&&!['uri','extensions','sparse','targets','__proto__','constructor'].includes(k));
      if(v&&typeof v==='object')keys.push(v);
    }
  }
  const p=doc.meshes[0].primitives[0];check((p.mode??4)===4);
  const natural=n=>Number.isSafeInteger(n)&&n>=0;
  function read(index,indices=false){
    check(natural(index));
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
    check(natural(a.bufferView)&&v.buffer===0&&natural(a.count)&&a.count>0&&a.count<=(indices?120000:70000));
    const C=indices?({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array})[a.componentType]:Float32Array;
    check(indices?C&&a.type==='SCALAR':a.componentType===5126&&a.type==='VEC3');
    const off=a.byteOffset??0,start=v.byteOffset??0,d=C.BYTES_PER_ELEMENT,cols=indices?1:3,stride=v.byteStride??d*cols;
    check([off,start,v.byteLength,stride].every(natural)&&stride>=d*cols&&stride<=252&&stride%d===0&&
      off+(a.count-1)*stride+cols*d<=v.byteLength&&start+v.byteLength<=bin.length);
    const src=new DataView(bin.buffer,bin.byteOffset+start,v.byteLength),out=new C(a.count*cols);
    const read=indices?({1:'getUint8',2:'getUint16',4:'getUint32'})[d]:'getFloat32';
    for(let i=0;i<out.length;i++){
      const value=src[read](off+Math.floor(i/cols)*stride+(i%cols)*d,true);
      check(Number.isFinite(value)&&Math.abs(value)<1e6);out[i]=value;
    }
    return out;
  }
  const points=read(p.attributes.POSITION),index=p.indices==null?null:read(p.indices,true);
  check(index?index.length%3===0&&index.every(n=>n<points.length/3):points.length%9===0);
  return {points,index,mime:glb?'model/gltf-binary':'model/gltf+json'};
}
