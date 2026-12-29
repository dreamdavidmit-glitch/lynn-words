import {sceneData} from './world.js?v=sky5';
import {top,button} from './components.js?v=quiet1';
import {welcome,memories,more,mapBodies} from './everyday.js?v=hands7';
import {construction,modes,postOffice,preferences} from './panels.js?v=sky5';
import {edit} from './editor.js?v=polish67';
import {inspect} from './details.js?v=polish67';

// This context deliberately cannot use connect(), upload, messaging or account data.
export function practiceWorld(world,me,settings,loadScene){
  world.innerHTML=top+welcome;
  const get=s=>world.querySelector(s),panel=get('#panel'),content=get('#content');
  const photo=new URL('halo.webp',import.meta.url).href;
  const samples=new Map(),items=()=>[...samples.values()];
  let alive=true;
  const c={
    me,other:me==='lynn'?'david':'lynn',items,waiting:[],simple:true,loadScene,now:Date.now,
    settings:{...settings,quality:'low',sound:false},audio:{mix(){}},notify(){},draw:paint,
    api:{item:async id=>samples.get(id),file:()=>photo},
    media(parent,url){const img=new Image();img.src=url;img.alt='练习照片';parent.append(img);},
    get,browse:()=>sceneData(items()),find:id=>samples.get(id),
    show(title,kicker,html,kind=''){
      panel.className=kind;panel.hidden=false;world.classList.add('open');
      get('#heading').textContent=title;get('#kicker').textContent=kicker;
      const div=document.createElement('div');div.innerHTML=html;
      content.replaceChildren(div);content.scrollTop=0;return div;
    }
  };
  function paint(){
    if(!c.scene)return;
    c.scene.set(c.simple?mapBodies(c.browse()):c.browse(),[]);
    c.scene.full();c.scene.skip();
  }
  function home(simple=true){
    c.editor?.dispose();c.editor=null;c.panelUpdate=null;
    c.simple=simple;world.classList.toggle('simple',simple);world.classList.remove('open');
    panel.hidden=true;content.replaceChildren();paint();
  }
  get('#skip').hidden=true;get('#status').textContent='仅供练习';
  loadScene().then(({createScene})=>{
    if(!alive)return;
    c.scene=createScene(get('#cosmos'),get('#labels'),c.settings,()=>{},false,c);
    paint();
  }).catch(()=>{if(alive)world.classList.add('no-render');});
  function save(){
    const draft=structuredClone(c.editor.draft());
    if(draft.kind==='comet'){
      draft.delivery=Date.parse(get('[name=deliver]').value.slice(0,16)+':00+08:00');
      draft.agreed=true;
    }
    if(draft.kind==='star')draft.detail.files=['photo'];
    Object.assign(draft,{created:Date.now(),updated:Date.now(),version:1});
    samples.set(draft.id,draft);home();
  }
  function display(view){
    if(!view)return;
    switch(view){
      case 'home':return home();
      case 'explore':return home(false);
      case 'more':return more(c);
      case 'build':return construction(c);
      case 'memories':return memories(c);
      case 'story':case 'letter':return inspect(c,items().find(o=>o.kind===(view==='letter'?'comet':'star')));
      case 'save':return save();
      case 'mail':return postOffice(c);
      case 'cancel':samples.clear();return home();
      case 'modes':return modes(c);
      case 'accepted':c.joined='practice';c.invitation={host:me,accepted:true,nonce:c.joined};return c.panelUpdate();
      case 'follow':c.following=true;return c.panelUpdate();
      case 'settings':return preferences(c);
      default:{
        edit(c,view);
        const form=get('form');
        form.onsubmit=e=>e.preventDefault();
        if(view==='star'){
          const upload=get('.upload');
          upload.outerHTML=button('sample','＋ 添加照片（示例）','');
          get('[data-u=sample]').onclick=e=>{
            const parent=e.currentTarget.parentNode;
            e.currentTarget.remove();c.media(parent,photo);
          };
        }
        // Force a real choice even if the correct option was already the default.
        for(const key of view==='planet'?['region','material']:['audience']){
          const select=form.elements.namedItem(key);
          if(select?.tagName==='SELECT'){
            const hint=new Option('请选择…','',true,true);hint.disabled=true;select.prepend(hint);hint.selected=true;
          }
        }
        if(view==='personal')form.elements.namedItem('name').value='';
        if(view==='comet')form.elements.namedItem('deliver').value='';
      }
    }
  }
  return {display,reset(){
    samples.clear();c.joined=c.invitation=null;c.following=false;home();
  },destroy(){alive=false;c.editor?.dispose();c.scene?.destroy();samples.clear();}};
}
