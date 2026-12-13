import {lessons} from './tutorial.js?v=hands7';
import {practiceWorld} from './practice-world.js?v=hands7';
import {stamp} from './world.js?v=sky5';

const memory=new Map();
const keyFor=who=>'llu:'+who+':hands-on-v1';
function read(key){
  try{return memory.get(key)??localStorage.getItem(key);}catch{return memory.get(key);}
}
function write(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,value);}catch{}
}
export const completed=who=>read(keyFor(who))==='done';

export async function introduction({who,host,signal,loadScene,settings,exit,replay=false}){
  const key=keyFor(who),single=replay&&replay!=='practice';
  const course=single?[replay]:Object.keys(lessons).filter(k=>k!=='settings');
  let chapter=replay?0:Math.max(0,course.indexOf(read(key))),index=0;
  const live=host.getRootNode(),prior=live.activeElement;
  const layer=document.createElement('div'),sandbox=layer.attachShadow({mode:'open'});
  // Reusing the real panels in a separate tree keeps their ids and events isolated.
  const ready=Array.from(live.querySelectorAll('link[rel=stylesheet]'),link=>new Promise(resolve=>{
    const clone=link.cloneNode();clone.onload=clone.onerror=resolve;sandbox.append(clone);
  }));
  const page=document.createElement('section');page.className='workshop';
  page.innerHTML=`<div class="mentor">
    <div class="lesson-row"><button class="practice-out">${replay?'返回教程':'退出宇宙'}</button>
      <b></b><button class="restart">重练本节</button></div>
    <div class="progress"><i></i></div>
    <div class="cue"><div aria-live="polite"><h2 class="instruction" id="guide" tabindex="-1"></h2>
      <p class="practice-note"></p></div><button class="primary use-example" hidden></button></div>
    </div><main class="training simple"></main>`;
  host.inert=true;host.hidden=true;host.after(layer);sandbox.append(page);
  const get=s=>page.querySelector(s),world=get('main'),note=get('.practice-note'),use=get('.use-example');
  const courseTitle=get('b'),instruction=get('.instruction');
  await Promise.all(ready);
  if(signal.aborted){layer.remove();return false;}
  const trial=practiceWorld(world,who,settings,loadScene);
  let step,targets=[],busy=false,done=false,finished=false;
  const allowed=el=>targets.some(t=>t.contains(el)||t.closest('label')?.contains(el));
  function position(){
    const box=get('#content'),focus=get('.practice-focus');
    if(!focus||!box.contains(focus)||focus.closest('.save-row,.bar'))return;
    const rect=focus.getBoundingClientRect(),area=box.getBoundingClientRect();
    const space=area.height-(get('.save-row')?.offsetHeight||0);
    if(rect.bottom>area.top+space-10||rect.top<area.top+10)
      box.scrollTop+=rect.top-area.top-Math.max(10,(space-rect.height)/2);
  }
  const resize=new ResizeObserver(position);resize.observe(world);
  const viewport=window.visualViewport;
  function fit(){
    const keyboard=viewport?.scale===1&&viewport.height<innerHeight-85;
    page.style.height=keyboard?viewport.height+'px':'';
    page.style.top=keyboard?viewport.offsetTop+'px':'';
    world.classList.toggle('keyboard',keyboard);
    position();
  }
  viewport?.addEventListener('resize',fit);
  viewport?.addEventListener('scroll',fit);
  function highlight(message=''){
    const [name,steps]=lessons[course[chapter]];
    step=steps[index];
    courseTitle.textContent=(single?'':(chapter+1)+' / '+course.length+'　')+name;
    get('.progress i').style.width=100*(chapter+(index+1)/steps.length)/course.length+'%';
    instruction.textContent=step.text;
    note.textContent=(message||'练习不会保存或发送')+'　·　第 '+(index+1)+' / '+steps.length+' 步';
    world.querySelectorAll('.practice-focus').forEach(el=>el.classList.remove('practice-focus'));
    targets=[...world.querySelectorAll(step.selector)];
    for(const t of targets){
      for(let el=t.parentElement;el&&el!==world;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
      (t.closest('label,.swatches')||t).classList.add('practice-focus');t.setAttribute('aria-describedby','guide');
    }
    for(const el of world.querySelectorAll('button, input, textarea, select, a, canvas, summary'))el.inert=!allowed(el);
    use.hidden=!step.example;use.textContent='用示例';
    instruction.focus({preventScroll:true});
    position();requestAnimationFrame(position);
    if(!targets.length)note.textContent='页面没有打开，请点「重练本节」。';
  }
  function start(message){
    index=0;if(!replay)write(key,course[chapter]);
    trial.reset();highlight(message);
  }
  async function advance(){
    if(busy||done||finished)return;
    busy=true;
    try{
      await trial.display(step.view);
      if(finished)return;
      if(++index<lessons[course[chapter]][1].length){highlight();return;}
      if(++chapter<course.length){start('✓ 上一节练好了，本节仍是模拟');return;}
      done=true;world.inert=true;get('.restart').hidden=true;
      courseTitle.textContent='练习完成';
      instruction.textContent=single?'练好了，随时可以回来再试。':'六节都练完了，去自己的宇宙看看吧。';
      note.textContent='练习内容已清空，没有寄信或发送邀请。';
      trial.reset();
      use.hidden=false;use.textContent=replay?'返回教程':'进入宇宙';use.focus();
    }catch(err){console.error(err);note.textContent='这一步没能打开，请重练本节。';}
    finally{busy=false;}
  }
  return new Promise(resolve=>{
    function finish(ok){
      if(finished)return;
      finished=true;signal.removeEventListener('abort',abort);resize.disconnect();
      viewport?.removeEventListener('resize',fit);
      viewport?.removeEventListener('scroll',fit);
      if(ok&&!replay)write(key,'done');
      trial.destroy();layer.remove();host.hidden=false;host.inert=false;
      if(replay)prior?.focus({preventScroll:true});
      resolve(ok);
    }
    const abort=()=>finish(false);
    signal.addEventListener('abort',abort,{once:true});
    get('.practice-out').onclick=()=>replay?finish(false):exit();
    get('.restart').onclick=()=>{if(!busy&&!done)start();};
    page.onkeydown=e=>{
      if(e.key==='Escape'&&replay){e.preventDefault();e.stopPropagation();finish(false);}
      if(e.key==='Enter'&&!e.isComposing&&step.example&&e.target.tagName==='INPUT'){
        e.preventDefault();use.click();
      }
    };
    world.addEventListener('click',e=>{
      if(busy||done||!allowed(e.target)){
        e.preventDefault();e.stopImmediatePropagation();
        if(!busy&&!done){note.textContent='试试金色边框里的操作。';position();}
        return;
      }
      if(e.target.closest('button')){
        e.preventDefault();
        // Let the real editor's click handler update the draft first.
        world.addEventListener('click',advance,{once:true});
      }
    },true);
    world.onchange=e=>{
      if(!targets.includes(e.target)||step.example)return;
      if(step.value&&e.target.value!==step.value){
        note.textContent='再试一次，'+step.text;return;
      }
      advance();
    };
    world.oninput=e=>{
      if(step.example&&targets.includes(e.target))use.textContent=e.target.value.trim()?'填好了':'用示例';
    };
    use.onclick=()=>{
      if(busy)return;
      if(done)return finish(true);
      if(!step.example)return;
      const target=targets[0];
      if(!target.value.trim()){
        target.value=step.example==='tomorrow'?stamp(Date.now()+86400000).replace(' ','T'):step.example;
        target.dispatchEvent(new Event('input',{bubbles:true}));
      }
      if(target.name==='deliver'&&!(Date.parse(target.value.slice(0,16)+':00+08:00')>Date.now())){
        note.textContent='请选未来的北京时间，清空后可用示例。';return;
      }
      advance();
    };
    start();
  });
}
