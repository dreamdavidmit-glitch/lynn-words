import * as T from '../vendor/three/three.module.min.js';
import {vessel} from './craft.js';
import {dispose} from './objects.js';
import {button as b,note,row} from './components.js';
import {day,escape as E,clamp} from './world.js';
import {surfaces} from './coordinates.js';
const V=T.Vector3;
import {videoType} from './recording.js';
// A separate compositor records only rendered frames, captions and opted-in audio.
function recorder(canvas,sound,failed){
  const type=videoType();if(!type)throw Error('浏览器无法录制，可播放已保存的镜头或在摄影中导出静帧。');
  const out=document.createElement('canvas'),vertical=canvas.clientHeight>canvas.clientWidth;
  const edge=matchMedia('(pointer: coarse)').matches?960:1280;
  out.width=vertical?Math.round(edge*9/16):edge;out.height=vertical?edge:Math.round(edge*9/16);
  const ctx=out.getContext('2d'),stream=out.captureStream(24),chunks=[];
  let audio,rec,bytes=0,resolve;
  const done=new Promise(r=>resolve=r);
  function close(){stream.getTracks().forEach(t=>t.stop());audio?.close();}
  try{
    if(sound){
      audio=new AudioContext();
      const node=audio.createMediaElementSource(sound),mix=audio.createMediaStreamDestination();
      node.connect(mix);node.connect(audio.destination);stream.addTrack(mix.stream.getAudioTracks()[0]);audio.resume();
    }
    rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:edge===960?2500000:4800000});
    rec.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;chunks.push(e.data);}if(bytes>96*1024*1024)failed();};
    rec.onerror=()=>{resolve(null);close();failed();};
    rec.onstop=()=>{resolve(bytes?new Blob(chunks,{type:rec.mimeType}):null);close();};
    rec.start(900);
  }catch(e){close();throw e;}
  return {paint(source,subtitle,title,poster){
    const w=out.width,h=out.height;
    ctx.fillStyle='#0d0b18';ctx.fillRect(0,0,w,h);
    const factor=Math.min(w/source.width,h/source.height),dw=source.width*factor,dh=source.height*factor;
    ctx.drawImage(source,(w-dw)/2,(h-dh)/2,dw,dh);
    if(poster?.complete&&poster.naturalWidth){
      const q=Math.min(w*.21/poster.naturalWidth,h*.26/poster.naturalHeight);
      ctx.drawImage(poster,w*.053,h*.53,poster.naturalWidth*q,poster.naturalHeight*q);
    }
    const gradient=ctx.createLinearGradient(0,h*.69,0,h);
    gradient.addColorStop(0,'#08071400');gradient.addColorStop(1,'#080714d9');
    ctx.fillStyle=gradient;ctx.fillRect(0,h*.69,w,h*.31);
    ctx.textAlign='center';ctx.fillStyle='#fff1cd';ctx.font='500 '+Math.round(Math.min(w,h)*.042)+'px system-ui';
    ctx.fillText(title,w*.5,h*.86,w*.88);ctx.fillStyle='white';ctx.font=Math.round(Math.min(w,h)*.031)+'px system-ui';
    ctx.fillText(subtitle,w*.5,h*.92,w*.87);
  },pause(v){if(rec.state==='recording'&&v)rec.pause();else if(rec.state==='paused'&&!v)rec.resume();},
    finish(){if(rec.state!=='inactive')rec.stop();return done;}};
}
export async function playFilm(c,doc,record=false){
  if(!c.scene)return c.notify('设备不能渲染 3D 镜头，可以在详情中按顺序阅读。');
  const root=c.get('main'),bar=c.get('#replay'),frames=doc.style.frames.filter(f=>c.find(f.ref));
  if(!frames.length)return c.notify('没有目前可见的镜头。');
  if(record&&frames.reduce((sum,f)=>sum+f.duration,0)>180)return c.notify('录制限 180 秒。请缩短镜头，或直接播放。');
  let index=0,elapsed=0,stopped=false,paused=false,changing=false,prev=null,rig,clip,sound,playingAudio=false,ctxEnv,lastCaption='',animInit=false;
  let image=null,audioURL=null,picURL=null,narration='',lit=null;
  const original={...c.scene.photo},priorFov=c.scene.fov();
  c.closePanel();c.scene.direct?.(true);root.classList.add('cinematic');
  bar.hidden=false;bar.innerHTML=`<div class="titles"><img hidden alt="镜头照片"><small></small><strong></strong><p></p></div>
    <div class="sceneControls">${b('prev','上一个','back')}${b('pause','暂停','pause')}${b('next','下一个','play')}
    ${b('score','播放配乐','star')}${b('stop',record?'结束录制':'退出','close')}</div>`;
  const pick=id=>bar.querySelector('[data-u="'+id+'"]');
  pick('score').hidden=true;
  const title=bar.querySelector('strong'),detail=bar.querySelector('p'),progress=bar.querySelector('small');
  image=bar.querySelector('img');
  function mute(){
    sound?.pause();playingAudio=false;if(pick('score'))pick('score').textContent='播放配乐';
  }
  function music(){
    if(!sound)return;
    if(playingAudio)return mute();
    sound.play().then(()=>{playingAudio=true;if(pick('score'))pick('score').textContent='关闭配乐';}).catch(()=>c.notify('浏览器暂不支持此音轨。'));
  }
  function reset(){
    if(rig){dispose(rig.hull);rig=null;}
    if(lit){lit.u.illumination.value=lit.data.style.lux??1;lit=null;}
    if(ctxEnv){ctxEnv.lines.userData.fade=1;ctxEnv.sun.intensity=2.84;ctxEnv.endBirth();ctxEnv=null;}
    if(picURL)URL.revokeObjectURL(picURL);
    picURL=null;image.hidden=true;image.removeAttribute('src');
    prev=null;narration='';animInit=false;lastCaption='';
  }
  async function stop(save=true){
    if(stopped)return;stopped=true;reset();mute();if(audioURL)URL.revokeObjectURL(audioURL);
    bar.hidden=true;bar.replaceChildren();root.classList.remove('cinematic');
    c.director=null;
    if(c.scene){Object.assign(c.scene.photo,original);c.scene.fov(priorFov);c.scene.direct?.(false);}
    const finished=clip?.finish();
    if(!save)return;
    if(c.scene?.local)await c.goView('orbit');
    c.scene?.full();
    if(finished){
      const blob=await finished;
      if(!blob||!blob.size)return c.notify('视频编码未成功。可重播已保存的镜头或导出静帧。');
      const ext=blob.type.includes('mp4')?'mp4':'webm';
      const node=c.show('影片已生成','Cinematic Studio',`<div class="stack"><video controls playsinline></video>${b('downloadFilm','保存影片','camera','','primary')}${note('视频保存在本机。没有上传到共享空间。')}</div>`);
      node.querySelector('video').src=c.url(blob);node.querySelector('button').onclick=()=>c.download(blob,'LLU-'+day(c.now())+'.'+ext);
    }
  }
  const fail=()=>{stop(false);c.notify('浏览器录制资源不足，影片仍可重播或使用摄影模式保存静帧。');};
  function pause(){
    paused=!paused;clip?.pause(paused);
    if(playingAudio)paused?sound.pause():sound.play().catch(mute);
    pick('pause').textContent=paused?'继续':'暂停';
  }
  async function change(n){
    if(stopped||changing)return;if(n>=frames.length)return stop();changing=true;
    index=clamp(n,0,frames.length-1);reset();elapsed=0;
    const f=frames[index],item=c.find(f.ref);if(!item)return stop(false);
    progress.textContent=`${record?'REC · ':''}${index+1} / ${frames.length}   ${item.event||''}`;title.textContent=item.name;detail.textContent=f.caption||'';
    try{
      const place=f.shot==='lift'?(surfaces[f.ref]?f.ref:'home'):'orbit';
      if((c.scene?.local||'orbit')!==place)await c.goView(place,{movie:true});
      if(stopped)return;
      c.scene?.direct?.(true);
      if(item.key||!item.base){
        const actual=await c.api.item(item.key||item.id);if(stopped)return;
        narration=actual.detail.text.slice(0,125);
        for(const id of actual.detail.files.slice(0,3)){
          const blob=await c.api.file(actual.id,id);if(stopped)return;
          if(blob.type.startsWith('image/')){image.src=picURL=URL.createObjectURL(blob);image.hidden=false;break;}
        }
      }
    }catch(e){stop(false);c.error(e);}
    finally{changing=false;}
  }
  pick('pause').onclick=pause;pick('stop').onclick=()=>stop();pick('score').onclick=music;
  pick('prev').onclick=()=>change(index-1);pick('next').onclick=()=>change(index+1);
  function frame(cam,p,now,dt,env,place){
    if(stopped||changing)return;
    ctxEnv=env;
    const f=frames[index],item=c.find(f.ref);if(!item){stop(false);return;}
    if(!paused)elapsed+=dt;
    if(elapsed>=f.duration){void change(index+1);return;}
    const u=elapsed/f.duration,k=u*u*(3-2*u),intro=!index&&elapsed<1.5&&doc.style.opening,outro=index===frames.length-1&&f.duration-elapsed<1.6&&doc.style.ending;
    const caption=f.caption||narration;
    if(lastCaption!==caption){detail.textContent=caption;lastCaption=caption;}
    title.textContent=intro||outro||item.name;
    p.exposure=f.exposure;p.paused=paused||f.speed===0;p.speed=f.speed;p.aperture=f.aperture;
    cam.fov=f.fov;cam.updateProjectionMatrix();
    if(['descent','lift'].includes(f.shot)){
      const next=f.shot==='lift'?(u<.47?(surfaces[f.ref]?f.ref:'home'):'orbit'):(u<.57?'orbit':surfaces[f.ref]?f.ref:'home');
      if(next!==place){
        changing=true;prev=null;animInit=false;if(rig)dispose(rig.hull);rig=null;ctxEnv=null;
        c.goView(next,{movie:true}).then(()=>{c.scene?.direct?.(true);changing=false;}).catch(e=>{stop(false);c.error(e);});return;
      }
    }
    if(!env){
      const a=f.shot==='lift'?Math.min(1,u/.47):1-clamp((u-.57)/.43,0,1);
      cam.position.set(0,2.84+23*a*a,8+6*a);cam.lookAt(0,1,-4);return;
    }
    const target=env.catalog.get(item.kind==='constellation'?item.style.edges[0]?.[0]:item.id)||env.catalog.get('home');
    if(!target)return;
    const at=target.group.position.clone(),r=target.r*(target.data.style.rings?1.59:1);
    if(!prev)prev={pos:cam.position.clone(),aim:env.center.clone()};
    const angle=f.shot==='orbit'?k*4.21:.69-k*.78;
    let dest=at.clone().add(new V(Math.sin(angle),.3,Math.cos(angle)).multiplyScalar(r*(5.4-k*1.86)/Math.min(1,cam.aspect)));
    let gaze=at;
    if(f.pose&&f.shot==='custom'){dest=new V(...f.pose.slice(0,3));gaze=new V(...f.pose.slice(3));}
    if(f.shot==='sunrise')dest=at.clone().addScaledVector(new V(1.61,.21+k*1.26,-1.98),r);
    if(f.shot==='descent'||f.shot==='lift'){
      const a=f.shot==='lift'?clamp((u-.47)/.53,0,1):1-clamp(u/.57,0,1);
      dest=at.clone().addScaledVector(new V(-.18,.36,.93).normalize(),r*(1.02+a*a*6.38));
    }
    if(f.shot==='lines'){
      env.lines.userData.fade=clamp(u*2,0,1);
      const pts=item.style.edges?.flat().map(id=>env.catalog.get(id)?.group.position).filter(Boolean)||[];
      const sphere=pts.length?new T.Sphere().setFromPoints(pts):new T.Sphere(at,4);
      gaze=sphere.center;dest=gaze.clone().add(new V(0,1,Math.max(6,sphere.radius*4)/Math.min(1,cam.aspect)));
    }
    if(f.shot==='voyage'){
      if(!rig){rig=vessel(env.scene,{},true);rig.hull.scale.setScalar(.42);}
      rig.hull.position.copy(at).add(new V(-6+k*12,1+Math.sin(k*3.1415),r+2));
      rig.hull.rotation.y=-1.11;rig.step(elapsed,.95);
      gaze=rig.hull.position.clone();dest=gaze.clone().add(new V(-2.55,1.29,2.81));
    }
    if(f.shot==='birth'&&!animInit){env.birth(target.id,true);animInit=true;}
    const blend=f.shot==='cut'||settingsReduced()?1:k;
    cam.position.lerpVectors(prev.pos,dest,blend);env.center.lerpVectors(prev.aim,gaze,blend);cam.lookAt(env.center);
    lit=target;lit.u.illumination.value=(lit.data.style.lux??1)*f.light;
    env.sun.intensity=2.84*f.light;p.focus=f.auto?cam.position.distanceTo(gaze):f.focus;
  }
  const settingsReduced=()=>c.settings.reduce;
  c.director={stop,pause,frame,paint:src=>{if(!changing&&!stopped)clip?.paint(src,detail.textContent,title.textContent,image);}};
  try{
    for(const id of doc.detail?.files||[]){
      const blob=await c.api.file(doc.id,id);if(stopped)return;
      if(blob.type.startsWith('audio/')){
        audioURL=URL.createObjectURL(blob);sound=new Audio(audioURL);sound.loop=true;pick('score').hidden=false;break;
      }
    }
    if(record)clip=recorder(c.get('#cosmos'),sound,fail);
    await change(0);
  }catch(e){stop(false);c.notify('当前浏览器无法录制此组合。可直接播放或导出宇宙照片。');}
}
