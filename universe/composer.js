import {directors,props,surfaces,hulls,presets,coords,charted,canonical} from './coordinates.js';
import {field,select,group,row,toggle,button as b,note,range,read,choices} from './components.js';
import {escape as E,day} from './world.js';
import {decodeModel} from './model-data.js';
// Optional controls must have the same initial and redisplayed values, without adding fields to saved items.
const controlDefaults={
  rotationX:0,rotationY:0,inclination:11.86,atmosphere:1,
  roughness:.72,metalness:.05,emissive:0,lamp:'#fff9f1',lux:1
};
export function journal(c,kind,a,doc,id){
  const director=directors.includes(kind),flight=kind==='vessel',land=kind==='landmark';
  const advanced=['star','planet','moon','personal','station','ship','satellite','ring','belt','nebula','building','occasion'].includes(kind);
  const custom=['station','ship','satellite','building'].includes(kind)||land;
  const texture=['planet','moon','personal','occasion'].includes(kind);
  const options=()=>Object.fromEntries(c.browse().filter(o=>charted.includes(o.kind)||o.kind==='constellation'||o.kind==='wish').map(o=>[o.id,o.name]));
  const origin=coords({style:a,id:kind==='personal'?c.me:id});
  let html='',extra='';
  if(director){
    a.frames??=[];a.layout??='arc';a.opening??='';a.ending??='';
    html=`<div class="stack sequence">
      ${note(kind==='exhibit'?'展品沿路线依次布置。私人内容只在有权限的人的展厅里出现。':'按下方顺序播放。作品附件中的首个音频可作为配乐，原回忆仍受各自的分享范围保护。')}
      ${row(select('天体或星座','anchorTarget',options()),b('addFrame',kind==='exhibit'?'添加展品':'添加镜头','add'))}
      <div id="reel"></div>
      ${kind==='exhibit'?select('展厅布局','layout',{arc:'环形展厅',hall:'平行艺廊'},a.layout):''}
      ${field('片头','opening',a.opening,'text','maxlength="100"')+field('片尾','ending',a.ending,'text','maxlength="100"')}
      </div>`;
  }
  if(flight)extra=`${row(select('机身工艺','finish',hulls,a.finish),field('推进器','air',a.air,'color'),field('内饰','sea',a.sea,'color'))}
    ${row(select('驾驶舱','cabin',{arch:'拱架',bubble:'穹顶',twin:'双梁'},a.cabin),select('外饰','trim',{fin:'尾翼',pods:'侧舱',none:'净面'},a.trim))}
    ${row(field('徽标','insignia',a.insignia,'text','maxlength="12"'),select('舱内摆件','decor',{fern:'盆栽',gem:'晶石',plain:'留白'},a.decor))}
    ${note('仅自己可见时，对方的停泊舱显示标准机型。')}`;
  if(kind==='creature'){
    a.pattern??='ray';extra=row(select('鳍翼','pattern',{ray:'流线',lace:'星冠',moth:'蝶翼'},a.pattern),field('触角色','air',a.air,'color'));
  }
  if(land){
    a.site??='home';a.ground??=[0,2];a.prop??='plaque';
    extra=select('装饰类型','prop',props,a.prop)+note(surfaces[a.site]+' · 地面坐标 '+a.ground.join(' / '))+
      select('关联回忆','link',{'':'不关联',...Object.fromEntries(c.items().filter(o=>o.kind==='star').map(o=>[o.id,o.name]))},a.link)+
      range('朝向','angle',a.angle,-180,180,1);
  }
  if(kind==='occasion'){
    a.festival??='custom';
    extra=select('纪念日类型','festivalType',{custom:'自定义纪念日',birthday:'我的生日'},a.festival)+
      note('每年按北京时间的月日显示特别星座。仅在你选择分享后，对方才会看到这个纪念日星球。');
  }
  if(advanced||flight||custom){
    const setting=key=>a[key]??controlDefaults[key];
    const num=(key,label,v,min,max,step=.01)=>field(label,key,v,'number',`min="${min}" max="${max}" step="${step}"`);
    const axis=origin.map((v,i)=>num('axis'+i,'XYZ'[i],+v.toFixed(3),-70,70,.001));
    const coordsUI=advanced?toggle('使用精确起始坐标','precise',!!a.xyz)+row(...axis)
      +note('以标准星图为准。勾选后可沿三个轴调节，公转会从此处开始。')
      +row(range('俯仰 °','rotationX',setting('rotationX'),-180,180,1),range('偏航 °','rotationY',setting('rotationY'),-180,180,1))
      +range('轨道倾角 °','inclination',setting('inclination'),-90,90,.01)
      +row(num('period','公转周期（秒）',a.period??'',12,86400,1),num('dayLength','自转周期（秒）',a.dayLength??'',5,86400,1))
      +note('周期留空时使用普通速度。周期优先于速度。')
      +row(num('seed','地形种子',a.seed??'',0,65535,1),num('count','星尘数量',a.count??'',12,400,1))
      +range('大气厚度','atmosphere',setting('atmosphere'),.1,2.5):'';
    html+=group('高级设计 · 轨道与材质',field('自定义编号','serial',a.serial??'','text','maxlength="16"')+coordsUI+
      row(range('粗糙度','roughness',setting('roughness'),.15,1),range('金属度','metalness',setting('metalness'),0,.82))+
      range('自发光','emissive',setting('emissive'))+row(field('灯色','lamp',setting('lamp'),'color'),range('光照强度','lux',setting('lux'),0,3))+
      (custom?'<label class="upload">导入静态模型<input name="modelFile" type="file" accept=".glb,.gltf"></label>'+note('单网格 GLB 或内嵌 glTF，4 MB，最多 4 万三角面。仅导入几何，使用当前颜色。'):'')+
      (texture?'<label class="upload">上传球面贴图<input name="textureFile" type="file" accept="image/*"></label>':''));
  }
  html+=extra;
  return {html,controlDefaults,attach(section,ops){
    const form=section.querySelector('form'),get=k=>form.elements.namedItem(k);
    function render(){
      if(!director)return;
      const map=options(),prior=get('anchorTarget').value;
      get('anchorTarget').innerHTML=choices(map,prior);
      section.querySelector('#reel').innerHTML=a.frames.map((f,i)=>`<details data-frame="${i}">
        <summary>${String(i+1).padStart(2,'0')}　${E(map[f.ref]||'暂不可见')}　·　${E(presets[f.shot]||'推进')}</summary>
        <div class="stack">${row(b('upFrame','前移','',i),b('downFrame','后移','',i),b('delFrame','移除','close',i))}
        ${field('字幕','frameCaption',f.caption,'text','maxlength="140"')}
        ${row(select('运镜','frameShot',presets,f.shot),field('时长（秒）','frameDuration',f.duration,'number','min="2" max="60"'))}
        ${c.scene&&!c.scene.local?b('captureFrame',f.pose?'重拍机位':'到星图取景','camera',i):''}
        ${row(range('视野 °','frameFov',f.fov,16,88,1),range('景深','frameAperture',f.aperture))}
        ${toggle('跟焦目标','frameAuto',f.auto)}
        ${range('焦点距离','frameFocus',f.focus,.15,180,.05)}
        ${row(range('曝光','frameExposure',f.exposure,.35,2),range('主光','frameLight',f.light,.2,3))}
        ${range('时间倍率 · 0 暂停天体','frameSpeed',f.speed,0,3,.05)}</div></details>`).join('');
    }
    render();
    let framing=null;
    const prune=()=>{
      if(director){
        const map=options();a.frames=a.frames.filter(f=>Object.hasOwn(map,f.ref));render();
      }
      if(land){
        const select=get('link');
        for(const opt of [...select.options])if(opt.value&&!c.find(opt.value))opt.remove();
        if(!c.find(a.link))delete a.link;
      }
    };
    section.addEventListener('click',e=>{
      const btn=e.target.closest('[data-u]');if(!btn||!director)return;
      const action=btn.dataset.u,i=Number(btn.dataset.id),items=a.frames;
      if(!action.endsWith('Frame'))return;
      if(action==='captureFrame'){
        framing=i;c.fold(false);c.scene.direct(true);c.scene.focus(items[i].ref);c.notify('拖动星图构图，再点「继续编辑」保存机位。');return;
      }
      ops.remember();
      if(action==='addFrame'){
        if(items.length>=36)return c.notify('单个作品最多 36 个镜头。');
        const ref=get('anchorTarget').value;if(!ref)return;
        items.push(frameFor(ref));
      }else if(action==='delFrame')items.splice(i,1);
      else if(action==='upFrame'&&i>0)items.splice(i-1,0,items.splice(i,1)[0]);
      else if(action==='downFrame'&&i<items.length-1)items.splice(i+1,0,items.splice(i,1)[0]);
      render();ops.touch();
    });
    return {prune,render,capture(){
      if(framing==null)return;
      const f=a.frames[framing];framing=null;if(!f)return;
      ops.remember();f.shot='custom';f.pose=c.scene.pose();f.fov=Math.round(c.scene.fov());render();ops.touch();
    },input(el,v){
      const key=el.name;
      if(key==='festivalType'){a.festival=v;return true;}
      if(key==='anchorTarget')return true;
      if(key.startsWith('frame')){
        const f=a.frames[+el.closest('[data-frame]').dataset.frame];if(f)f[key[5].toLowerCase()+key.slice(6)]=v;return true;
      }
      if(key==='precise'||key.startsWith('axis')){
        if(key!=='precise')get('precise').checked=true;
        if(get('precise').checked)a.xyz=origin.map((_,i)=>Number(get('axis'+i).value));else delete a.xyz;
        return true;
      }
      if(['serial','rotationX','rotationY','period','dayLength','atmosphere','seed','count','inclination','roughness','metalness','emissive','lux','lamp'].includes(key)){
        if(el.value==='')delete a[key];else a[key]=v;return true;
      }
      return false;
    }};
  }};
}
export function frameFor(ref,shot='ease',caption=''){
  return {ref,shot,caption,duration:6,fov:43,focus:12,auto:true,aperture:0,exposure:1,light:1,speed:1};
}
export async function safeModel(file){
  if(!/\.(glb|gltf)$/i.test(file.name)||file.size>4194304)throw Error('请选择 4 MB 以内的 .glb 或 .gltf。');
  const bytes=new Uint8Array(await file.arrayBuffer()),{mime}=decodeModel(bytes);return new File([bytes],file.name,{type:mime});
}
