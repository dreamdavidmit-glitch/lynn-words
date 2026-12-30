(() => {
  const maxInput=20*1024*1024, maxOutput=1500000, memory=new Map();
  const typeOf=async file=>{
    const b=new Uint8Array(await file.slice(0,32).arrayBuffer());
    const ascii=(a,e)=>String.fromCharCode(...b.slice(a,e));
    if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
    if(b[0]===137&&ascii(1,4)==='PNG')return 'image/png';
    if(ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP')return 'image/webp';
    if((ascii(4,8)==='ftyp'&&/hei[cfmsvx]|mif1|msf1/.test(ascii(8,32)))||/heic|heif/i.test(file.type)||/\.(heic|heif)$/i.test(file.name||''))return 'image/heic';
    return '';
  };
  async function prepare(file){
    if(!file?.size)throw Error('没有读到照片，请从相册重新选择。');
    if(file.size>maxInput)throw Error('原图超过 20 MB。请先缩小尺寸，再重新选择。');
    const type=await typeOf(file);
    if(!type)throw Error('这不是可识别的照片。请选择 JPG、PNG、WebP 或 HEIC／HEIF。');
    const source=file.type===type?file:file.slice(0,file.size,type);
    let image=null,url=null,canvas;
    try{
      if(typeof createImageBitmap==='function'){
        try{image=await createImageBitmap(source,{imageOrientation:'from-image'});}catch{}
      }
      if(!image){
        url=URL.createObjectURL(source);image=new Image();
        await new Promise((res,rej)=>{image.onload=res;image.onerror=rej;image.src=url;});
      }
    }catch{
      if(url)URL.revokeObjectURL(url);
      throw Error(type==='image/heic'?'这台浏览器读不了 HEIC／HEIF。请先用相册或快捷指令导出为 JPG，再回来选择。':'这张照片读不出来，可能已损坏。请重新下载或另存为 JPG 后再选。');
    }
    try{
      const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
      if(!w||!h||w*h>75000000)throw Error('原图像素过大，请先缩小后再选。');
      canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)throw Error('暂时无法处理照片，请重新打开房间后重试。');
      let drawnRatio;
      for(const [edge,q] of [[1600,.86],[1600,.7],[1200,.72],[900,.66]]){
        const ratio=Math.min(1,edge/Math.max(w,h));
        // A quality-only retry uses the same pixels, including the white background.
        if(ratio!==drawnRatio){
          canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
          ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(image,0,0,canvas.width,canvas.height);
          drawnRatio=ratio;
        }
        const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
        if(jpeg?.type==='image/jpeg'&&jpeg.size>0&&jpeg.size<=maxOutput)return {blob:jpeg,inputType:type,width:canvas.width,height:canvas.height};
      }
      throw Error('压缩后仍大于 1.5 MB，请缩小原图后重新选择。');
    }finally{if(canvas)canvas.width=0;image.close?.();if(url)URL.revokeObjectURL(url);}
  }
  async function store(scope,mode,value){
    const db=await new Promise((res,rej)=>{
      const q=indexedDB.open('lynn-room-photo-outbox-v1',1);
      q.onupgradeneeded=()=>q.result.createObjectStore('draft');
      q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);q.onblocked=rej;
    });
    try{
      return await new Promise((res,rej)=>{
        const tx=db.transaction('draft',mode==='get'?'readonly':'readwrite'),s=tx.objectStore('draft');
        const q=mode==='get'?s.get(scope):mode==='put'?s.put(value,scope):s.delete(scope);
        tx.oncomplete=()=>res(q.result);tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error);
      });
    }finally{db.close();}
  }
  window.LynnRoomPhotoUpload=Object.freeze({
    prepare,
    async get(scope){if(memory.has(scope))return memory.get(scope);try{return await store(scope,'get');}catch{return null;}},
    async save(scope,draft){memory.set(scope,draft);try{await store(scope,'put',draft);return true;}catch{return false;}},
    async clear(scope){memory.set(scope,null);try{await store(scope,'delete');}catch{}}
  });
})();
