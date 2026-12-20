import * as T from './vendor/three/three.module.min.js';
import {davidRoomX,hallZ,suiteZone} from './room-suite.js';
import {parseDrawing,drawingPostAllowed,drawingLimit} from './board-drawing.mjs?v=boarddraw2';

const centerX=davidRoomX/2, wallZ=hallZ-1.02+.024;
const colors=['#57416e','#243951','#a7566b','#387963'];
const label=role=>role==='david'?'David':'Lynn';
const uid=()=>globalThis.crypto?.randomUUID?.() || 'board-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const compare=(a,b)=>(a.seq??Infinity)===(b.seq??Infinity)?0:(a.seq??Infinity)-(b.seq??Infinity);

export function mountHallBoard({scene,stage,hud,camera,canvas,box,role,shared,previewOnly=false,send,retry=()=>{}}){
  const group=new T.Group();group.position.set(centerX,1.64,wallZ);group.scale.set(.88,.88,1);scene.add(group);
  const birch=new T.MeshStandardMaterial({color:0xa17d5e,roughness:.52});
  const trim=new T.MeshStandardMaterial({color:0x5b4e64,roughness:.52});
  box(group,[2.52,1.49,.040],birch,[0,0,.004]);
  for(const y of [-.748,.748])box(group,[2.56,.051,.07],trim,[0,y,.012]);
  for(const x of [-1.255,1.255])box(group,[.052,1.52,.07],trim,[x,0,.012]);
  box(group,[1.08,.060,.17],birch,[.58,-.788,.083]); // marker tray
  for(const [i,color] of colors.entries()){
    const barrel=new T.MeshStandardMaterial({color,roughness:.45});
    box(group,[.15,.023,.023],barrel,[.25+i*.21,-.740,.109],[0,-.16,0]);
  }
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=608;
  const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const face=new T.Mesh(new T.PlaneGeometry(2.46,1.46),new T.MeshBasicMaterial({map:texture,toneMapped:false}));face.position.z=.030;group.add(face);
  const paper=sheet.getContext('2d');
  const drawLayer=document.createElement('canvas');drawLayer.width=664;drawLayer.height=390;
  const ink=drawLayer.getContext('2d');
  const records=new Map(), key=(author,id)=>author+':'+id;
  let nearby=false,dialog=null,area=null,notes=null,form=null,undo=null,stat=null,color=0,pointer=null,stroke=null,qty=0,offline=false,ready=false;
  let pendingDrawing=null,capacity=180,sending=0,receipt="",importError="";
  let layoutFrame=0,draftText='',eraseMode=false,drawingPreview=null,updateDrawing=()=>{};
  const ray=new T.Raycaster(), aim=new T.Vector2();
  function path(ctx,data,w,h){
    if(!data?.points?.length)return;
    const p=data.points,x=i=>p[i]*w/1023,y=i=>p[i]*h/1023;
    ctx.strokeStyle=ctx.fillStyle=colors[data.color];ctx.lineWidth=3.3;ctx.lineCap=ctx.lineJoin='round';
    ctx.beginPath();
    if(p.length===2){ctx.arc(x(0),y(1),1.9,0,Math.PI*2);ctx.fill();return;}
    ctx.moveTo(x(0),y(1));
    // Round corners locally, never join separate pen lifts or shift long lines.
    for(let i=2;i<p.length-2;i+=2){
      const cx=x(i),cy=y(i+1);
      const ax=x(i-2)-cx,ay=y(i-1)-cy,bx=x(i+2)-cx,by=y(i+3)-cy;
      const u=Math.hypot(ax,ay),v=Math.hypot(bx,by);
      if(!u||!v)continue;
      const radius=Math.min(6,u*.47,v*.47)*(ax*bx+ay*by>0 ? .42 : 1);
      ctx.lineTo(cx+ax*radius/u,cy+ay*radius/u);
      ctx.quadraticCurveTo(cx,cy,cx+bx*radius/v,cy+by*radius/v);
    }
    ctx.lineTo(x(p.length-2),y(p.length-1));ctx.stroke();
  }
  function entries(kind){
    const removed=new Set([...records.values()].filter(v=>v.kind==='erase').map(v=>typeof v.data==='string'?key(v.author,v.data):key(v.data?.author,v.data?.id)));
    return [...records.values()].filter(v=>v.kind===kind&&!removed.has(key(v.author,v.id)));
  }
  function lines(ctx,text,max){
    const out=[];let line='';
    for(const c of text){
      if(c==='\n'||ctx.measureText(line+c).width>max){out.push(line);line=c==='\n'?'':c;}
      else line+=c;
    }
    if(line)out.push(line);
    return out;
  }
  function rebuildInk(){
    ink.clearRect(0,0,664,390);
    for(const item of entries('stroke'))path(ink,item.data,664,390);
  }
  function paint(){
    if(layoutFrame)cancelAnimationFrame(layoutFrame);layoutFrame=0;
    paper.fillStyle='#fffaf0';paper.fillRect(0,0,1024,608);
    paper.fillStyle='#ede6f2';paper.fillRect(0,0,1024,115);
    paper.fillStyle='#51405f';paper.font='700 40px system-ui, sans-serif';paper.fillText('走廊白板',38,58);
    paper.font='21px Georgia, serif';paper.fillText('LYNN   &   DAVID',43,91);
    paper.fillStyle='#756580';paper.font='700 24px system-ui';paper.fillText('公告',39,156);paper.fillText('随手画',349,156);
    paper.fillStyle='#f2e7d1';paper.fillRect(32,179,286,414);
    paper.fillStyle='#fffdf9';paper.fillRect(338,179,662,414);
    const pinned=entries('note').slice(-2).reverse();
    if(!pinned.length){paper.fillStyle='#756580';paper.font='22px system-ui';paper.fillText('还没有公告',49,225);}
    pinned.forEach((n,i)=>{
      const y=186+198*i;
      paper.fillStyle=i?'#faf2dc':'#f8e4bf';paper.fillRect(42,y,266,181);
      paper.fillStyle='#8c6b91';paper.beginPath();paper.arc(278,y+19,6,0,Math.PI*2);paper.fill();
      paper.fillStyle='#5c4464';paper.font='bold 19px system-ui';paper.fillText(label(n.author),56,y+28);
      paper.fillStyle='#3f3743';paper.font='20px system-ui';
      const rows=lines(paper,n.data,236);rows.slice(0,4).forEach((l,j)=>paper.fillText(j===3&&rows.length>4?l.slice(0,-1)+'…':l,56,y+62+25*j));
    });
    if(stroke){
      // The WebGL face and dialog share the same coordinate space.
      paper.drawImage(drawLayer,343,186,652,397);
      paper.save();paper.translate(343,186);path(paper,stroke,652,397);paper.restore();
    }else paper.drawImage(drawLayer,343,186,652,397);
    texture.needsUpdate=true;
    if(area){const c=area.getContext('2d');c.clearRect(0,0,664,390);c.drawImage(drawLayer,0,0);if(stroke)path(c,stroke,664,390);
      const visible=drawingPreview||pendingDrawing;
      if(visible){c.save();c.globalAlpha=.78;for(const inkStroke of visible.strokes)path(c,inkStroke,664,390);c.restore();}
    }
  }
  function schedulePaint(){if(!layoutFrame)layoutFrame=requestAnimationFrame(paint);}
  function renderNotes(){
    if(!notes)return;
    notes.replaceChildren();
    const items=entries('note').reverse();
    if(!items.length){const p=document.createElement('p');p.textContent='这里还没有公告。';notes.append(p);}
    for(const note of items){
      const row=document.createElement('article'),author=document.createElement('strong'),body=document.createElement('p');
      author.textContent=label(note.author);body.textContent=note.data;row.append(author,body);
      const del=document.createElement('button');del.type='button';del.textContent='撤下';
      del.setAttribute('aria-label','撤下 '+label(note.author)+' 的公告');
      del.onclick=()=>{if(confirm('从共享白板撤下 '+label(note.author)+' 的这条公告？两边都会移除。'))eraseItem(note);};
      row.append(del);
      notes.append(row);
    }
    if(undo)undo.disabled=!entries('stroke').some(s=>s.author===role);
  }
  function accept(incoming,drawing,accepted){
    if(drawing){
      pendingDrawing=null;
      if(!accepted)drawingPreview=drawing;
      receipt=accepted?'已贴好 '+drawing.strokes.length+' 笔。':'白板空间已变化，画稿已退回预览。';
      updateDrawing();schedulePaint();
    }
    if(!incoming.length)return;
    for(const v of incoming)records.set(key(v.author??role,v.id),{...v,author:v.author??role});
    const ordered=[...records.values()].sort(compare).slice(-360);
    records.clear();for(const v of ordered)records.set(key(v.author,v.id),v);
    rebuildInk();schedulePaint();renderNotes();updateDrawing();
  }
  function queue(count,disconnected,loaded,limit=180,pending=null){
    capacity=limit;pendingDrawing=pending;sending=pending?.strokes?.length||0;
    qty=count;offline=disconnected;ready=loaded;
    if(!stat)return;
    const t=!shared?'只在当前房间可见':qty?(offline?'已暂存在这个标签页，联网后补传':'正在同步…'):offline?'白板暂未连接':ready?'白板已同步':'正在读取白板…';
    if(stat.textContent!==t)stat.textContent=t;
    updateDrawing();
  }
  function commit(kind,data){const m={id:uid(),kind,data};accept([m]);send(m);}
  function eraseItem(item){commit('erase',item.author===role?item.id:{author:item.author,id:item.id});}
  function eraseStroke(e){
    const r=area.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    for(const item of entries('stroke').reverse()){
      const p=item.data.points;
      for(let i=0;i<p.length;i+=2){
        const j=Math.max(0,i-2);
        const ax=p[j]*r.width/1023,ay=p[j+1]*r.height/1023;
        const dx=p[i]*r.width/1023-ax,dy=p[i+1]*r.height/1023-ay;
        const t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(x-ax-t*dx,y-ay-t*dy)<=10){eraseItem(item);return;}
      }
    }
  }
  function finish(){
    if(pointer===null)return;
    const data=stroke;stroke=null;pointer=null;
    if(data?.points.length)commit('stroke',data);
  }
  const style=document.createElement('style');style.textContent=`
    .room-hall-board-action{position:absolute;left:50%;bottom:125px;transform:translateX(-50%);min-height:40px;pointer-events:auto}
    .room-board-dialog{box-sizing:border-box;width:min(93vw,780px);max-height:88dvh;overflow:auto;color:#49374e;background:#fbf8f3;padding:clamp(12px,3vw,24px);border:1px solid #cbb9d4;border-radius:19px;font:15px system-ui}
    .room-board-dialog::backdrop{background:#21183291}
    .room-board-dialog header,.room-board-tools{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}
    .room-board-dialog h2,.room-board-dialog h3{margin:6px 0}.room-board-dialog button{padding:7px 11px;border:1px solid #d8c9dc;border-radius:9px;background:#fff;color:#49374e;cursor:pointer}
    .room-board-dialog button[aria-pressed="true"]{outline:2px solid #8566ab;outline-offset:2px}
    .room-board-grid{display:grid;grid-template-columns:1.45fr 1fr;gap:16px;margin-top:12px}
    .room-board-ink{display:block;width:100%;height:auto;touch-action:none;cursor:crosshair;background:#fffefa;border:1px solid #e0d4e2;border-radius:9px;margin-bottom:8px}
    .room-board-dialog textarea{box-sizing:border-box;width:100%;min-height:74px;padding:8px;border:1px solid #cbb9d4;border-radius:8px;background:#fff;color:inherit;resize:vertical}
    .room-board-import{margin:8px 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap}.room-board-import p{flex-basis:100%;margin:0;color:#655075}.room-board-import [hidden]{display:none}
    .room-board-dialog form{display:grid;gap:6px}.room-board-dialog form button{justify-self:end}
    .room-board-notes{max-height:24vh;overflow:auto}.room-board-notes article{padding:9px;margin:6px 0;background:#f9edcf;border-radius:8px}
    .room-board-notes article p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0}
    .room-board-grid>section{min-width:0}.room-board-ink{box-sizing:border-box}
    .room-board-dialog button{min-height:40px;white-space:nowrap;font:600 14px system-ui}
    .room-board-dialog button:disabled{cursor:default;opacity:.55}
    .room-board-tools{justify-content:flex-start;gap:5px}
    .room-board-tools button:nth-child(-n+4){border-radius:20px;padding:6px 8px}
    .room-board-tools button:nth-child(-n+4)::before{display:inline-block;content:'';width:9px;height:9px;border-radius:50%;background:currentColor;margin-right:5px}
    .room-board-tools button[aria-pressed=true]{background:#f3edff;outline-offset:0}
    .room-board-import{background:#f2ecf8;border-radius:14px;padding:12px;gap:8px}
    .room-board-import .board-post{background:#684995;color:white;border-color:transparent}
    .room-board-import p{font-size:13px;line-height:1.6;overflow-wrap:anywhere}
    .room-board-dialog [data-board-status]{font-size:13px;color:#665379}
    @media(max-width:600px){.room-board-grid{grid-template-columns:1fr;gap:8px}}
  `;stage.append(style);
  const trigger=document.createElement('button');trigger.type='button';trigger.className='room-light-trigger room-hall-board-action';trigger.hidden=true;trigger.textContent='查看走廊白板';hud.append(trigger);
  function open(){
    if(!nearby||dialog)return false;
    dialog=document.createElement('dialog');dialog.className='room-board-dialog';dialog.setAttribute('aria-label','走廊白板');
    dialog.innerHTML=`<header><div><h2>走廊白板</h2><span data-board-status role="status"></span></div><button type="button" data-board-close>合上白板</button></header>
      <div class="room-board-grid"><section><h3>随手画</h3><canvas class="room-board-ink" width="664" height="390" aria-label="白板绘画区"></canvas><div class="room-board-tools"></div></section>
      <section><h3>公告</h3><form><label for="hall-board-note">留言给路过的人</label><textarea id="hall-board-note" maxlength="480" placeholder="写好后贴到白板上"></textarea><button>贴上公告</button></form><div class="room-board-notes"></div></section></div>`;
    area=dialog.querySelector('canvas');notes=dialog.querySelector('.room-board-notes');form=dialog.querySelector('form');
    stat=dialog.querySelector('[data-board-status]');const field=form.querySelector('textarea');field.value=draftText;
    field.oninput=()=>{draftText=field.value;};
    form.onsubmit=e=>{e.preventDefault();const value=field.value.trim();if(!value)return;commit('note',value);field.value='';draftText='';};
    const tools=dialog.querySelector('.room-board-tools');
    const swatches=['紫','蓝','玫瑰','绿'].map((name,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=name;b.style.color=colors[i];
      b.setAttribute('aria-pressed',String(color===i));b.onclick=()=>{color=i;swatches.forEach((c,j)=>c.setAttribute('aria-pressed',String(i===j)));};
      tools.append(b);return b;
    });
    const eraser=document.createElement('button');eraser.type='button';eraser.textContent='橡皮擦';
    eraser.title='点一笔即可从共享画板移除，两边都会同步';
    eraser.setAttribute('aria-pressed','false');
    eraser.onclick=()=>{eraseMode=!eraseMode;eraser.setAttribute('aria-pressed',String(eraseMode));area.style.cursor=eraseMode?'pointer':'';};
    tools.append(eraser);
    if(role==='david'&&shared){
      const panel=document.createElement('div');panel.className='room-board-import';
      const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
      const button=(text,callback)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=callback;return b;};
      const choose=button('导入 CLI 画稿',()=>input.click());
      const status=document.createElement('p');status.setAttribute('role','status');
      const cancel=button('取消预览',()=>{revision++;importError=receipt='';drawingPreview=null;updateDrawing();schedulePaint();});

      let revision=0;
      const share=button(previewOnly?'贴到本地测试白板':'贴到共享白板',()=>{
        updateDrawing();if(!drawingPreview||share.disabled)return;
        const confirmed=drawingPreview.strokes;
        if(!confirm(previewOnly?'把画稿贴到本地测试白板？不会发送。':'把这 '+confirmed.length+' 笔贴到共享白板？Lynn 会看到。'))return;
        const data={id:uid(),strokes:confirmed};
        receipt='';importError='';drawingPreview=null;
        pendingDrawing=data;send({kind:'drawing',data});
        updateDrawing();schedulePaint();
      });
      const retryButton=button('重新连接',()=>{retryButton.textContent='正在重连…';retry();});
      share.className='board-post';
      function updateDrawingPanel(){
        const strokes=drawingPreview?.strokes.length||0;
        cancel.hidden=share.hidden=!strokes;
        choose.disabled=!!sending;
        retryButton.hidden=!offline||!shared;
        if(!offline)retryButton.textContent='重新连接';
        const live=new Set([...entries('stroke'),...entries('note')]);
        const ordered=[...records.values()],first=ordered.findIndex(m=>live.has(m));
        const used=first<0?0:ordered.length-first;
        const available=Math.max(0,capacity-used);
        const capacityText='白板余量 '+available+' 笔';
        const reason=!shared?'当前房间未开启同步。':offline?'连接中断，联网后会自动重试。':
          !ready?'正在读取共享白板…':capacity!==360?'请刷新房间以连接新版白板。':
          sending?'正在同步，请留在当前页面。':qty?'还有 '+qty+' 条操作待同步。':
          strokes>available?'还差 '+(strokes-available)+' 个位置。请先取消预览，整理最早的内容，或减少画稿笔数。':'';
        share.disabled=!!importError||!!reason||!drawingPostAllowed({role,shared,ready,offline,queued:qty,records:used,strokes,capacity});
        const prefix=sending?'待确认 · '+sending+' 笔':strokes?'仅你可见 · '+strokes+' 笔':'单次最多 180 笔 · JSON';
        const text=importError||[prefix,ready&&capacity===360?capacityText:'',reason||receipt||
          (previewOnly?'本地测试，不会发送。':strokes?'确认后 Lynn 才能看到。':'')].filter(Boolean).join(' · ');
        if(status.textContent!==text)status.textContent=text;
      }
      updateDrawing=updateDrawingPanel;
      input.onchange=async()=>{
        const file=input.files?.[0],current=++revision;
        input.value='';
        if(!file)return;
        importError='正在检查画稿…';receipt='';updateDrawing();
        try{
          if(file.size>drawingLimit)throw new Error('画稿太大，最多 1 MB。');
          const prepared=parseDrawing(await file.text());
          if(revision!==current||!panel.isConnected)return;
          if(pointer!==null)throw new Error('请先结束正在画的这一笔，再导入。');
          importError='';drawingPreview=prepared;updateDrawing();schedulePaint();
        }catch(error){if(revision===current&&panel.isConnected){importError=error.message;updateDrawing();}}
      };
      panel.append(input,choose,cancel,share,retryButton,status);tools.after(panel);updateDrawing();
    }
    undo=document.createElement('button');undo.type='button';undo.textContent='撤回一笔';undo.title='撤回我上一笔';
    undo.onclick=()=>{const mine=entries('stroke').findLast(v=>v.author===role);if(mine)commit('erase',mine.id);};tools.append(undo);
    function sample(e){
      const bounds=area.getBoundingClientRect(),q=n=>Math.round(Math.max(0,Math.min(1,n))*1023);
      const x=q((e.clientX-bounds.left)/bounds.width),y=q((e.clientY-bounds.top)/bounds.height),p=stroke.points;
      if(p.length&&Math.hypot(p.at(-2)-x,p.at(-1)-y)<4)return;
      if(p.length>=256)stroke.points=p.filter((_,i)=>i%4<2);
      stroke.points.push(x,y);schedulePaint();
    }
    area.onpointerdown=e=>{if(pointer!==null||e.button!==0||drawingPreview||sending)return;if(eraseMode){eraseStroke(e);return;}pointer=e.pointerId;stroke={color,points:[]};area.setPointerCapture(pointer);sample(e);};
    area.onpointermove=e=>{if(e.pointerId===pointer)sample(e);};
    area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{if(e.pointerId!==pointer)return;if(e.type==='pointerup')sample(e);finish();};
    dialog.querySelector('[data-board-close]').onclick=()=>dialog.close();
    dialog.onclose=()=>{finish();eraseMode=false;drawingPreview=null;updateDrawing=()=>{};dialog.remove();dialog=area=notes=form=undo=stat=null;canvas.focus({preventScroll:true});};
    stage.append(dialog);dialog.showModal();queue(qty,offline,ready,capacity,pendingDrawing);renderNotes();paint();return true;
  }
  trigger.onclick=open;
  function aimed(x,y){
    if(!nearby)return false;
    aim.set(x,y);camera.updateMatrixWorld();face.updateWorldMatrix(true,false);
    ray.setFromCamera(aim,camera);
    return !!ray.intersectObject(face)[0];
  }
  paint();
  window.addEventListener('pagehide',finish);
  return {
    accept,queue,
    interact(x=0,y=0){return aimed(x,y)&&open();},
    step(available,light){
      const level=.52+.44*T.MathUtils.clamp(light,0,1);
      if(face.material.color.r!==level)face.material.color.setScalar(level);
      const p=camera.position;
      const next=available&&suiteZone(p.x)==='hall'&&Math.hypot(p.x-centerX,p.z-wallZ)<2.0;
      if(next!==nearby){nearby=next;trigger.hidden=!next;}
    },
    destroy(){
      finish();window.removeEventListener('pagehide',finish);
      if(layoutFrame)cancelAnimationFrame(layoutFrame);
      if(dialog){dialog.onclose=null;dialog.remove();}
      style.remove();trigger.remove();
    }
  };
}
