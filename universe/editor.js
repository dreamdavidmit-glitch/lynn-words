import {uid,escape as E,day,stamp,names,kinds,regions,categories,freshStyle,structures,initial,hash} from './world.js?v=sky5';
import {button as b,field,area,select,range,toggle,row,note,group,palette,read} from './components.js?v=quiet1';
import {journal,safeModel} from './composer.js?v=polish67';
import {directors} from './coordinates.js?v=sky5';
import {quickForm} from './quick-form.js?v=hands7';
const nameBank={
  ship:['Wayfarer','Skylark','Kestrel'],planet:['雾汐星','月白星','琉璃星','暮云星'],moon:['皎月','弦月','微澜'],
  ring:['Halo','Frostline','Silk'],belt:['Silver Strand','Aster Drift'],station:['Port Sol','Solarium','Arbour'],
  building:['Lantern House','Highland','Little Harbor'],satellite:['Scout','Beacon','Courier'],nebula:['Afterglow','Wisteria','Celadon'],
  creature:['Pip','Fenn','Milo','Clover'],constellation:['Lyra','The Compass','Wild Swan'],
  landmark:['Willow','Cedar','Saffron','Bluebell'],star:['Vega','Aria','Northlight','Dusk','Lark','Alba','Solis']
};
const mailKinds=['signal','comet'];
const titleMap={star:'Create a Star',constellation:'Constellation Studio',entry:'Your Perspective',
  wish:'Shooting Star',comet:'Comet Post',signal:'Starlight',personal:'My Planet'};
const events={学习:'学习',运动:'运动',旅行:'旅行',成长:'成长',愿望:'个人目标',体验:'想体验的事',目的地:'想去的地方',其他:'自定义愿望'};
const visual=['vessel','occasion','creature','star','personal','wish','comet','signal',...structures];
export function edit(ctx,kind,original=null,seed={}){
  const {me,other,now,show,refresh,loadScene,api,notify,draw,audio}=ctx;
  const id=original?.id||uid(),personal=kind==='personal',star=kind==='star',constel=kind==='constellation',
    entry=kind==='entry',mail=mailKinds.includes(kind),planet=['personal','planet','moon'].includes(kind),
    physical=planet||structures.includes(kind);
  const base=personal?initial.find(o=>o.id===me):null;
  const options=nameBank[kind]||[];
  let serial=hash(id)%Math.max(1,options.length);
  const candidate=()=>options[serial++%options.length];
  const doc={id,kind,name:base?.name||(star||constel?'':candidate()||''),event:day(now()),audience:mail?other:'private',
    detail:{text:'',url:'',files:[]},version:0,...original,...seed};
  const style=structuredClone({...freshStyle(kind,id),...base?.style,...original?.style,...seed.style});
  doc.style=style;doc.detail=structuredClone(doc.detail);doc.detail.files||=[];
  if(constel)style.edges||=[];
  const stars=()=>ctx.items().filter(i=>i.kind==='star');
  const starOptions=()=>Object.fromEntries([['','请选择恒星'],...stars().map(o=>[o.id,o.name])]);
  const audience={private:'仅自己可见',[other]:'指定给 '+names[other],shared:'双方共享'};
  const tags=style.tags||[];
  const addon=journal(ctx,kind,style,doc,id);
  const section=show(original?'编辑'+kinds[kind]:entry?'写下我的视角':mail?kind==='signal'?'送一束星光':doc.capsule?'封存时间胶囊':'寄一封彗星信':kind==='personal'?'我的星球':'创建'+kinds[kind],
    titleMap[kind]||'Universe Builder',`<form class="stack" id="construct">
    ${!doc.capsule&&visual.includes(kind)&&ctx.scene?'<div class="preview"><canvas aria-label="实时 3D 预览"></canvas><small>LIVE · 实时预览</small></div>':''}
    ${planet?'<div class="row halos">'+b('rollRing','生成星环','sky')+b('clearRing','移除星环')+'</div>':''}
    ${constel?`<div class="stack lines-editor">${note('在星图中依次点两颗自建恒星即可连线，也可以在下方选择。')}
      <div class="row">${select('起点','from',starOptions())}${select('终点','to',starOptions())}</div>
      ${b('edge','添加连线','add')}<div id="edgeList"></div>${b('fold','收起面板，在星图上选点','sky')}</div>`:''}
    ${star?'':note(names[me]+(mail?'  →  '+names[other]:' · 创建者'))}
    <div class="row name-design">
      ${field(entry?'视角标题':mail?'标题':'名称','name',doc.name,'text','required maxlength="72" placeholder="给这段记忆起个名字"')}
      ${options.length&&!original?b('suggest','取名灵感','star'):''}
    </div>
    ${!mail?row(field('纪念日期','event',doc.event,'date','required'),select('可见范围','audience',audience,doc.audience)):''}
    ${kind==='comet'?select('投递方式 · 北京时间','mode',doc.capsule?{date:'到时开启'}:{now:'现在送达',date:'指定日期',holiday:'节日送达',agreement:'两人约定日期'})+
      '<div id="schedule" hidden>'+select('选择节日','festival',{'12-25':'圣诞节','01-01':'元旦','12-24':'平安夜','10-01':'国庆节','custom':'其他日期'})+
      field('到达时间 · 北京','deliver',stamp(now()+86400000).replace(' ','T'),'datetime-local')+
      note(doc.capsule?'对方只能看到开启时间，正文和照片到时才可读取。寄出后可在信箱撤回。':'选择约定日期时，对方只会收到日期邀请。双方同意且到达约定时间后才会开放信件。')+'</div>':''}
    ${!mail&&!entry&&!['vessel','creature','landmark'].includes(kind)&&!directors.includes(kind)?row(select('所属星域','region',regions,style.region),select('类别','category',kind==='wish'?events:categories,style.category)):''}
    ${addon.html}
    ${area(entry?'从我的角度':kind==='personal'?'星球介绍':mail?doc.capsule?'信件正文':'留言':kind==='wish'?'我的愿望':constel?'星座介绍':'故事','text',doc.detail.text)}
    ${star||entry?toggle('双方同意后，将我的文字并列为共同回忆','join',style.join):''}
    ${mail?select('附上已开放的恒星','link',{'':'不附加',...Object.fromEntries(stars().filter(i=>i.audience!=='private').map(i=>[i.id,i.name]))},style.link):''}
    ${kind==='signal'?row(select('划过方式','motion',{arc:'弧线',rain:'星雨',spiral:'旋舞'},style.motion),
      field('随行小物件','gift',style.gift,'text','maxlength="36" placeholder="一枚贝壳 🐚"')):''}
    ${!entry?group('光色与外观',
      row(field('主色','color',style.color,'color'),physical?field('大气','air',style.air,'color'):null,planet?field('海洋','sea',style.sea,'color'):null)+
      (constel?range('连线透明度','alpha',style.alpha,.12,1):
      (star||physical?select('表面材质','material',star?{plasma:'流动等离子',pearl:'珍珠白芯',flare:'日冕耀斑'}:palette,style.material):'')+
      range('大小','size',style.size,.3,3,.05)+range('亮度','power',style.power,.3,1.8,.05)+
      (planet?range('海陆比例','water',style.water)+range('云量','cloud',style.cloud)+range('卫星数量','moons',style.moons,0,4,1)+
        row(toggle('星环','rings',style.rings),toggle('极光','polar',style.polar))+
        row(toggle('小屋','buildings',style.buildings),toggle('树林','forest',style.forest)):'')
      ),!star):''}
    ${physical||star?group('位置与公转',
      note(kind==='building'?'建筑附着在所选星球上。方位决定经度，高度决定纬度。':'按星域中心定位。速度为零时位置固定。')+
      range('方位','angle',style.angle,-360,360,1)+range('高度','height',style.height,-18,18,.1)+
      (kind==='building'?'':range('轨道半径','orbit',style.orbit,0,34,.1)+range('公转速度','speed',style.speed,-2,2,.01))+
      range('倾斜','tilt',style.tilt,-180,180,1)+range('自转','spin',style.spin,-2,2,.01)+
      b('place','在星图中查看位置','eye')):''}
    ${!mail?field('标签 · 用空格分隔','tags',tags.join(' '),'text','maxlength="240"'):''}
    ${field('相关链接','url',doc.detail.url,'url','placeholder="https://"')}
    <div class="media-edit"><b>${constel?'星座封面 · 首张图片':'照片、音频与短视频'}</b><div id="existing"></div>
      <label class="upload">添加附件<input type="file" name="files" multiple accept="image/*,audio/*,video/*"></label>
      <small>最多 8 份。照片自动压缩，影音每份不超过 6 MB。</small></div>
    <div class="row">${b('undo','撤销')+b('redo','重做')+b('reset','还原外观')}</div>
    <div id="formError" role="alert"></div><div class="save-row">
    ${b('cancel','取消')}<button class="primary" type="submit">${original?'保存修改':mail?doc.capsule?'封存并寄出':'确认寄出':entry?'保存视角':'确认创建'}</button></div></form>`,'editing');
  let preview=null,alive=true,working=false,op=uid(),dirty=false,pending=[],undo=[],redo=[],frame=0,source='';
  const form=section.querySelector('form'),el=k=>form.elements.namedItem(k);
  if(doc.capsule){
    for(const key of ['name','text'])el(key).removeAttribute('maxlength');
    section.closest('#panel').classList.add('sealed-letter');
    const files=form.querySelector('.media-edit');
    el('text').closest('label').after(files);
    el('text').placeholder='写给未来某一天的你…';
    files.querySelector('b').textContent='放入照片或一段声音';
    el('link').closest('label').hidden=true;
    el('url').closest('label').hidden=true;
    el('mode').closest('label').hidden=true;
    form.querySelectorAll('details').forEach(n=>n.hidden=true);
    form.querySelector('[data-u=undo]')?.closest('.row')?.setAttribute('hidden','');
  }
  if(star){
    form.classList.add('memory-form');
    const name=el('name'),story=el('text').closest('label'),files=form.querySelector('.media-edit');
    const date=el('event').closest('.row');
    // Reorder the same controls so editing and validation keep one source of truth.
    date.after(story,files);
    const group=document.createElement('details');
    group.innerHTML='<summary>分类、标签与分享选项</summary><div class="stack"></div>';
    files.after(group);
    group.querySelector('div').append(el('region').closest('.row'),el('tags').closest('label'),el('url').closest('label'),el('join').closest('label'));
    name.placeholder='给这颗星起个名字';
    el('text').placeholder='这一刻，有什么想记住的？';
    files.querySelector('label').firstChild.textContent='＋ 添加照片、录音或短片';
    form.querySelector('button[type=submit]').textContent=original?'保存修改':'点亮恒星';
  }
  const compact=ctx.simple&&['star','personal','signal'].includes(kind)
    ?quickForm(ctx,form,doc,style,original,patch=>{
      if(working)return;
      remember();lastInput=null;Object.assign(style,patch);values();
    }):null;
  function ringControls(){
    if(!planet)return;
    const button=form.querySelector('[data-u=rollRing]'),caption=style.rings?'换款星环':'生成星环';
    button.querySelector('span').textContent=caption;
    button.title=caption;button.setAttribute('aria-label',caption);
    form.querySelector('[data-u=clearRing]').hidden=!style.rings;
  }
  ringControls();
  const error=msg=>{section.querySelector('#formError').textContent=msg;};
  const draft=()=>({...doc,id:personal?me:id,author:me,style:{...style,tags:[...style.tags]}});
  const setPreview=()=>{
    if(!alive)return;
    if(preview)preview.set([draft()]);
    if(constel||ctx.placing)draw();
  };
  function touch(){
    dirty=true;op=uid();cancelAnimationFrame(frame);frame=requestAnimationFrame(setPreview);
  }
  function snap(){return structuredClone({d:doc,style});}
  function remember(){
    undo.push(snap());if(undo.length>36)undo.shift();redo=[];
  }
  function values(){
    for(const input of form.elements){
      const key=input.name;if(input.closest('[data-frame]')||key?.startsWith('axis')||key==='precise'||key==='anchorTarget')continue;
      if(!key||['files','from','to','deliver','festival','mode'].includes(key))continue;
      if(key==='tags')input.value=style.tags.join(' ');
      else{
        const v=['text','url'].includes(key)?doc.detail[key]:key in style?style[key]:doc[key];
        if(input.type==='checkbox')input.checked=!!v;
        else input.value=v??addon.controlDefaults[key]??'';
        if(input.type==='range')input.previousElementSibling.value=input.value;
      }
    }
    extras.prune();if(constel)edges();ringControls();compact?.sync();media();touch();
  }
  function restore(a,b){
    if(!a.length)return;
    b.push(snap());const s=a.pop();
    Object.assign(doc,s.d);for(const k of Object.keys(style))delete style[k];Object.assign(style,s.style);doc.style=style;reconcile();values();
  }
  function edges(){
    section.querySelector('#edgeList').innerHTML=style.edges.map(([a,c],i)=>
      b('removeEdge',`${ctx.find(a)?.name||'—'}  ·  ${ctx.find(c)?.name||'—'}`,'close',i)).join('')||
      note(stars().length<2?'请先创建至少两颗恒星。':'还没有连线。');
    el('from').value=source;
  }
  function addEdge(a,c){
    if(!a||!c||a===c)return notify('请选择两颗不同的恒星。');
    if(style.edges.some(pair=>pair.includes(a)&&pair.includes(c)))return notify('这条连线已存在。');
    if(style.edges.length>=80)return notify('一组最多 80 条线。');
    remember();style.edges.push([a,c]);source='';edges();el('to').value='';
    audio.cue('line');touch();
  }
  function media(){
    compact?.updateCount(pending.length);
    section.querySelector('#existing').innerHTML=doc.detail.files.map((f,i)=>b('unlink','附件 '+(i+1),'close',f)).join('')+
      pending.map(f=>b('dropFile',f.file.name,'close',f.id)).join('');
  }
  function schedule(){
    if(kind!=='comet')return;
    const mode=el('mode').value,fest=el('festival').value;
    section.querySelector('#schedule').hidden=mode==='now';
    el('festival').parentElement.hidden=mode!=='holiday';
    if(mode==='holiday'&&fest!=='custom'){
      let year=Number(day(now()).slice(0,4));
      if(year+'-'+fest<=day(now()))year++;
      el('deliver').value=year+'-'+fest+'T09:00';
    }
  }
  const extras=addon.attach(section,{remember,touch});
  if(constel)edges();media();schedule();
  function mountPreview(){
    if(preview||!alive||!ctx.scene)return;
    loadScene().then(({createScene})=>{
    if(!alive||preview)return;
    preview=createScene(section.querySelector('canvas'),null,{...ctx.settings,quality:'low'},()=>{},true);
    setPreview();
  }).catch(()=>{if(alive)notify('设备未能打开 3D 预览，仍可编辑保存。');});
  }
  if(!doc.capsule&&visual.includes(kind)&&ctx.scene){
    const collapsed=form.querySelector('.preview')?.closest('details');
    if(collapsed)collapsed.addEventListener('toggle',()=>{if(collapsed.open)mountPreview();},{once:true});
    else mountPreview();
  }
  let lastInput=null;
  form.oninput=e=>{
    const input=e.target,key=input.name;
    if(!key||key==='files'||working)return;
    if(lastInput!==input){remember();lastInput=input;}
    const v=read(input);
    if(input.type==='range')input.previousElementSibling.value=v;
    if(extras.input(input,v)){touch();return;}
    if(key==='text'||key==='url')doc.detail[key]=v;
    else if(key==='tags')style.tags=String(v).trim().split(/[,，\s]+/).filter(Boolean).slice(0,12);
    else if(['name','audience','event'].includes(key))doc[key]=v;
    else if(key==='mode'||key==='festival')schedule();
    else if(key==='link'){if(v)style.link=v;else delete style.link;}
    else if(['join','gift','rings','polar','buildings','forest'].includes(key)||Object.hasOwn(style,key))style[key]=v;
    if(key==='rings')ringControls();compact?.sync();
    touch();
  };
  form.onchange=async e=>{
    lastInput=null;
    if(['modelFile','textureFile'].includes(e.target.name)){
      const key=e.target.name==='modelFile'?'model':'texture',file=e.target.files[0];if(!file)return;
      e.target.value='';
      try{
        const valid=key==='model'?await safeModel(file):file;
        if(!alive||working)return;
        const asset={file:valid,id:uid(),key};remember();
        if(style[key])doc.detail.files=doc.detail.files.filter(f=>f!==style[key]);
        pending=pending.filter(f=>f.key!==key);pending.push(asset);style[key]=asset.id;
        media();touch();error('');
      }catch(err){error(err.message);}
    }
    if(e.target.name==='files'){
      for(const file of e.target.files)pending.push({file,id:uid()});
      e.target.value='';media();touch();
    }
  };
  form.onclick=e=>{
    const btn=e.target.closest('[data-u]');if(!btn)return;
    const {u,id:key}=btn.dataset;
    if(working)return;
    if(u==='edge')addEdge(el('from').value,el('to').value);
    else if(u==='removeEdge'){remember();style.edges.splice(+key,1);edges();touch();}
    else if(u==='suggest'&&options.length){
      remember();lastInput=null;
      let next=candidate();if(next===doc.name)next=candidate();
      el('name').value=doc.name=next;touch();
    }
    else if(u==='rollRing'||u==='clearRing'){
      remember();lastInput=null;
      if(u==='rollRing'){
        const tilts=[-24,16,-9,32,-37,8];
        style.tilt=tilts[(tilts.indexOf(style.tilt)+1)%tilts.length];
      }
      style.rings=u==='rollRing';values();
    }
    else if(u==='undo')restore(undo,redo);
    else if(u==='redo')restore(redo,undo);
    else if(u==='unlink'){remember();doc.detail.files=doc.detail.files.filter(v=>v!==key);media();touch();}
    else if(u==='dropFile'){const staged=pending.find(v=>v.id===key);if(staged?.uploaded)api.json('/files/'+key,{},'DELETE').catch(()=>{});pending=pending.filter(v=>v.id!==key);media();touch();}
    else if(u==='reset'){
      remember();
      for(const key of ['xyz','seed','count','period','dayLength','inclination','rotationX','rotationY','atmosphere','lamp','lux','roughness','metalness','emissive'])delete style[key];
      Object.assign(style,freshStyle(kind,id),base?.style||{});
      if(el('precise'))el('precise').checked=false;
      values();
    }
    else if(u==='cancel')ctx.simple?ctx.command('back'):ctx.dismiss();
    else if(u==='place'||u==='fold'){ctx.fold(u==='place');setPreview();}
  };
  form.onsubmit=async e=>{
    e.preventDefault();if(working||!alive)return;
    if(directors.includes(kind)&&!style.frames.length)return error('请添加至少一个镜头或展品。');
    for(const key of ['model','texture'])if(style[key]&&!doc.detail.files.includes(style[key])&&!pending.some(v=>v.id===style[key]))delete style[key];
    if(constel&&!style.edges.length)return error('至少需要一条连线。');
    if(doc.detail.files.length+pending.length>8)return error('附件总数超过 8 份。');
    if(!doc.name.trim())return error('请填写名称。');
    if(kind==='comet'){
      doc.mode=el('mode').value;doc.delivery=Date.parse(el('deliver').value+':00+08:00');
      if(doc.mode!=='now'&&!(doc.delivery>now()))return error('请选择未来的北京时间。');
    }
    working=true;const submit=form.querySelector('[type=submit]'),label=submit.textContent;
    submit.disabled=true;form.inert=true;
    try{
      for(const p of pending){
        submit.textContent='上传附件…';
        if(!p.uploaded)p.uploaded=await api.upload(p.file,p.id);
      }
      submit.textContent='保存中…';
      await api.save({...doc,op,detail:{...doc.detail,files:[...doc.detail.files,...pending.map(f=>f.uploaded)]}});
      if(!alive)return;
      pending=[];dirty=false;working=false;ctx.dismiss(true);
      audio.cue(star?'star':mail?kind:'tap');
      if(ctx.simple&&star)ctx.solo=id;
      await refresh(true,original?null:id);
      const target=personal?me:entry?doc.parent:id;
      if(ctx.afterSave)ctx.afterSave(target,kind,!!original);else if(ctx.find(target))ctx.pick(target);
      notify(star&&!original?'已保存到「看看回忆」。':mail?'已经寄出。':original?'修改已保存。':'已保存在小小宇宙。');
    }catch(e){
      if(!alive)return;
      error(e.message||'保存失败，草稿还在。');
      if(e.status===409){
        section.querySelector('#formError').insertAdjacentHTML('beforeend',b('latest','查看最新版本'));
        section.querySelector('[data-u=latest]').onclick=async()=>{
          const latest=await api.item(id);
          const msg=`${latest.name}\n${latest.detail.text}\n\n放弃当前草稿并载入这个版本？`;
          if(confirm(msg)){ctx.dismiss(true);edit(ctx,kind,latest);}
        };
      }
    }finally{working=false;submit.disabled=false;form.inert=false;submit.textContent=label;}
  };
  function reconcile(){
    // A shared parent may disappear while the other person is drafting a story.
    // Preserve the person's own text. Never retain the removed star in pickers.
    if(doc.parent){
      const gone=!ctx.find(doc.parent);
      form.querySelector('[type=submit]').disabled=gone;
      if(gone)error('这颗恒星目前不可见，你仍可复制自己的草稿。');
      else if(section.querySelector('#formError').textContent.startsWith('这颗恒星'))error('');
    }
    extras.prune();if(!mail&&!constel)return;
    const options=stars().filter(i=>!mail||i.audience!=='private');
    const allowed=new Set(options.map(i=>i.id));
    for(const key of mail?['link']:['from','to']){
      const select=el(key),value=select.value;
      select.replaceChildren(new Option(mail?'不附加':'请选择恒星',''),...options.map(o=>new Option(o.name,o.id)));
      select.value=allowed.has(value)?value:'';
    }
    if(mail){
      if(!allowed.has(style.link))delete style.link;
    }else{
      if(!allowed.has(source))source='';
      style.edges=style.edges.filter(pair=>pair.every(id=>allowed.has(id)));
      edges();
    }
  }
  ctx.editor={kind,id,draft,reconcile,capture:extras.capture,get working(){return working;},get dirty(){return dirty;},
    pick(item){
      if(!constel)return;
      if(item?.kind!=='star'||item.base)return notify('请选择自己创建或对方开放的恒星。');
      if(!source){source=item.id;edges();notify('已选 '+item.name+'，再选一颗恒星。');}
      else addEdge(source,item.id);
    },
    dispose(){
      alive=false;cancelAnimationFrame(frame);preview?.destroy();
      for(const p of pending)if(p.uploaded)api.json('/files/'+p.id,{},'DELETE').catch(()=>{});
    }
  };
}
