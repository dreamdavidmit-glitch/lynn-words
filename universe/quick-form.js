import {button as b,note} from './components.js?v=quiet1';
import {names} from './world.js';

const themes=[
  ['紫色梦境','#bc91ed','#4b3688','#e1b3ff','garden',.48,.38,19],
  ['蓝色海洋','#6fc7c4','#184581','#83ddfc','garden',.73,.41,12],
  ['暖金夕阳','#dea064','#753f61','#ffcc96','desert',.25,.16,-14],
  ['冰雪星球','#cce4ff','#697aa2','#a4f7ff','ice',.32,.13,24],
  ['翡翠森林','#599766','#194e68','#a6edc3','garden',.37,.29,7],
  ['深空星环','#b9a5ec','#463a84','#ffe0ab','gas',.48,.09,-22]
];

// Use the real form controls, including hidden advanced fields, for validation and undo.
export function quickForm(ctx,form,doc,style,original,apply){
  const {kind}=doc,planet=kind==='personal',message=kind==='signal';
  const field=k=>form.elements.namedItem(k),label=k=>field(k).closest('label');
  const name=label('name'),text=label('text'),files=form.querySelector('.media-edit');
  const preview=form.querySelector('.preview'),save=form.querySelector('.save-row');
  const error=form.querySelector('#formError');
  const submit=save.querySelector('[type=submit]');
  const title=planet?'我的星球':message?'送束星光':original?'编辑回忆':'写一段回忆';
  ctx.get('#heading').textContent=title;
  submit.textContent=planet?'保存星球':message?'送给 '+names[ctx.other]:original?'保存修改':'创建星星';
  form.classList.add('quick',kind);
  const rename=(node,s)=>node.firstChild.textContent=s;
  rename(name,planet?'星球名称':message?'标题':'回忆名称');
  rename(text,message?'想说的话':planet?'星球介绍':'想记住的事');
  field('name').placeholder=planet?'星球的名字':message?'给这束光起个名字':'比如，武汉篮球之旅';
  field('text').placeholder=planet?'写一句欢迎的话':message?'给 '+names[ctx.other]+' 留一句话':'那天发生了什么？';
  const extra=document.createElement('details');
  extra.className='custom';
  extra.innerHTML='<summary>'+(message?'星光样式与更多附件':planet?'高级设置':'自定义外观与更多选项')+'</summary><div class="stack"></div>';
  const advanced=extra.lastElementChild;
  const pieces=[];
  const fileLabel=files.querySelector('.upload');
  rename(fileLabel,'＋ 添加照片（可选）');
  const count=document.createElement('small');fileLabel.append(count);
  for(const n of files.querySelectorAll(':scope > small,:scope > b'))n.remove();
  const updateCount=n=>{count.textContent=n?'已选 '+n+' 份附件':'';};
  const audience=!message&&label('audience');
  const flags=document.createElement('div');
  if(planet){
    if(preview)pieces.push(preview);
    const palette=document.createElement('div');palette.className='swatches';
    palette.setAttribute('role','group');palette.setAttribute('aria-label','主题外观');
    themes.forEach(([name,color,sea,air,material,water,cloud,tilt],i)=>{
      const button=document.createElement('button');button.type='button';
      button.style.cssText=`--one:${color};--two:${sea};--three:${air}`;
      button.innerHTML='<i></i>'+name;
      button.onclick=()=>apply({color,sea,air,material,water,cloud,tilt,polar:i===3,rings:i===5,forest:i===4});
      palette.append(button);
    });
    flags.className='row switches';
    flags.innerHTML=b('switchRings','星环')+b('switchMoons','卫星');
    flags.firstChild.onclick=()=>apply({rings:!style.rings});
    flags.lastChild.onclick=()=>apply({moons:style.moons?0:1});
    pieces.push(palette,flags,name,text,audience);
    if(style.model||style.texture)pieces.unshift(Object.assign(document.createElement('small'),{textContent:'已保留你的自定义模型或贴图，它可能遮住部分主题效果。'}));
  }else{
    if(message){
      const recipient=document.createElement('div');recipient.className='recipient';
      recipient.innerHTML='<small>TO</small> '+names[ctx.other]+' <i>✧</i>';
      pieces.push(recipient);
    }
    pieces.push(name,text,files);
    if(message){
      const link=label('link');rename(link,'附上回忆（可选）');
      pieces.push(link);
    }else{
      const fields=document.createElement('div');fields.className='filters';
      fields.append(audience,label('event'));pieces.push(fields);
    }
  }
  for(const n of pieces)n.remove();
  save.remove();error.remove();
  for(const node of [...form.children]){
    if(node.matches('.note')||!node.querySelector('button,select,input,textarea,canvas')&&!node.matches('label'))continue;
    if(node.matches('details'))node.open=false;
    advanced.append(node);
  }
  advanced.insertAdjacentHTML('beforeend',note('附件可用照片、音频或短片。最多 8 份，影音每份不超过 6 MB。'));
  form.replaceChildren(...pieces,extra,error,save);
  if(kind==='star')ctx.daily.hint('write','写下这件小事，保存后就能在「看看回忆」里找到。');
  function sync(){
    if(!planet)return;
    flags.firstChild.setAttribute('aria-pressed',!!style.rings);
    flags.lastChild.setAttribute('aria-pressed',!!style.moons);
    for(const [i,button] of form.querySelectorAll('.swatches button').entries()){
      button.setAttribute('aria-pressed',themes[i][1]===style.color&&themes[i][4]===style.material);
    }
  }
  sync();return {sync,updateCount};
}
