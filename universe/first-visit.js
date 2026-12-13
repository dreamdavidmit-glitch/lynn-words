import {initial,freshStyle} from './world.js?v=sky5';
import {icon} from './components.js?v=quiet1';

// The walkthrough receives no API, editor or user records. All controls change examples only.
const steps=[
  {
    title:'装扮我的星球',path:['首页','我的星球'],
    text:'选好主题，试试开关星环和卫星。填好名字和介绍，选谁能看，再点「保存星球」。',
    options:['星环','卫星'],toggles:true,
    explain:([ring,moon])=>`星环${ring?'已开启':'已关闭'}，卫星${moon?'已开启':'已关闭'}。可以再点一次试试。`
  },
  {
    title:'再造一颗行星',path:['自由探索','建造','行星'],
    text:'给新行星起名，选好「所属星域」。在「光色与外观」里换材质，喜欢了就点「确认创建」。',
    options:['山海','冰川','沙岩'],
    explain:i=>['山海会生成海洋和陆地。','冰川会给地表铺上浅蓝色的冰层。','沙岩会生成暖金色的地表。'][i]+'位置可以用默认值。'
  },
  {
    title:'把回忆变成星星',path:['看看回忆','写一段回忆'],
    text:'写下名字和故事，可以加照片、改日期。选好「可见范围」再点「创建星星」。点星星就能重读。',
    options:['仅自己可见','双方共享'],
    explain:i=>i?'共享后，对方也可以读这段回忆、添加自己的视角。':'默认只有你自己能读到这段回忆。以后可以再分享。'
  },
  {
    title:'寄一封彗星信',path:['更多','写彗星信'],
    text:'写好标题和留言，选好时间，核对收件人后点「确认寄出」。短消息也可以用首页的「送束星光」。',
    options:['现在送达','指定日期','两人约定'],
    explain:i=>['立即寄出。收到的信在「更多 → 收到的星光与信件」里。','选好北京时间，到了那一刻对方才能看信。','先邀请对方确认日期。双方同意且时间到了，才能打开信。'][i]
  },
  {
    title:'一起看星空',path:['自由探索','探索模式','共同探索'],
    text:'点右上角的指南针，找到「共同探索」。发出邀请后，只有对方同意，才会临时共享镜头。',
    options:['发出邀请','一起看','退出'],
    explain:i=>['等待同意时，彼此看不到对方的镜头。','双方同意后，可以点「跟随对方」一起看同一颗星。','点「退出共同探索」即可停止共享，随时都能离开。'][i]
  }
];
const memory=new Map();
function read(key){
  try{return localStorage.getItem(key)??memory.get(key);}catch{return memory.get(key);}
}
function write(key,value){
  memory.set(key,value);
  try{localStorage.setItem(key,value);}catch{}
}
const keyFor=who=>'llu:'+who+':first-visit-v1';
export const completed=who=>read(keyFor(who))==='done';

function sample(index,value){
  const base=initial.find(b=>b.id===(index===4?'memory':'lynn'));
  const style={...base.style,spin:.06};
  if(index===0)return {...base,style:{...style,rings:value[0],moons:Number(value[1])}};
  if(index===1)return {...base,kind:'planet',style:{...style,rings:false,material:['garden','ice','desert'][value],
    color:['#a1c589','#cce4ff','#dea064'][value],sea:['#1b5280','#697aa2','#753f61'][value],polar:value===1,water:[.48,.32,.22][value]}};
  if(index===4)return {...base,style:{...style,moons:value===1?2:1}};
  return {id:'example',name:'星光',kind:index===2?'star':'comet',style:{...freshStyle('star','example'),color:index===2?'#ffcd89':'#afc9ff'}};
}

export function introduction({who,host,signal,loadScene,settings,exit,replay=false}){
  const key=keyFor(who);
  let index=replay?0:Number(read(key));
  if(!Number.isInteger(index)||index<0||index>=steps.length)index=0;
  const choices=[[false,false],0,0,0,0];
  const page=document.createElement('section');
  page.className='first-visit';
  page.setAttribute('aria-labelledby','lesson-title');
  page.innerHTML=`<div class="intro-top">
    <button type="button" class="intro-out">${icon('back')}${replay?'返回教程':'退出宇宙'}</button>
    <span>新手教程　<b></b></span></div>
    <div class="intro-track" aria-hidden="true">${steps.map(()=>'<i></i>').join('')}</div>
    <div class="intro-body">
      <div class="intro-stage"><canvas aria-hidden="true"></canvas></div>
      <div class="intro-copy">
        <h2 id="lesson-title" tabindex="-1"></h2>
        <div class="intro-path"></div>
        <p></p>
        <div class="intro-picks" role="group" aria-label="试一试"></div>
        <div class="intro-result" role="status"></div>
      </div>
    </div>
    <div class="intro-bottom">
      <small>仅供练习，不会保存内容、寄信或发送邀请</small>
      <div><button type="button" class="intro-back">上一步</button>
      <button type="button" class="primary intro-next">下一步</button></div>
    </div>`;
  const get=sel=>page.querySelector(sel);
  const canvas=get('canvas'),picks=get('.intro-picks');
  const back=get('.intro-back'),next=get('.intro-next'),title=get('h2');
  const prior=host.getRootNode().activeElement;
  host.inert=true;host.after(page);
  let preview,finished=false;
  function paint(){
    const item=steps[index],choice=choices[index];
    for(const [i,btn] of [...picks.children].entries()){
      const on=item.toggles?choice[i]:i===choice;
      btn.setAttribute('aria-pressed',on);
      btn.textContent=item.options[i]+(item.toggles?(on?'　开':'　关'):'');
    }
    get('.intro-result').textContent=item.explain(choice);
    try{preview?.set([sample(index,choice)]);}catch{canvas.hidden=true;}
  }
  function render(){
    const item=steps[index];
    get('b').textContent=`${index+1} / ${steps.length}`;
    page.querySelectorAll('.intro-track i').forEach((bar,i)=>bar.classList.toggle('lit',i<=index));
    title.textContent=item.title;
    get('.intro-path').textContent=item.path.join('  ›  ');
    get('p').textContent=item.text;
    picks.replaceChildren(...item.options.map((_,i)=>{
      const btn=document.createElement('button');btn.type='button';
      btn.onclick=()=>{
        if(item.toggles)choices[index][i]=!choices[index][i];
        else choices[index]=i;
        paint();
      };
      return btn;
    }));
    back.hidden=!index;
    next.textContent=index===steps.length-1?(replay?'完成复习':'完成教程，进入宇宙'):'下一步';
    paint();get('.intro-body').scrollTop=0;title.focus({preventScroll:true});
    if(!replay)write(key,String(index));
  }
  return new Promise(resolve=>{
    function finish(done){
      if(finished)return;
      finished=true;signal.removeEventListener('abort',abort);
      if(done&&!replay)write(key,'done');
      page.remove();host.inert=false;
      if(replay)prior?.focus({preventScroll:true});
      try{preview?.destroy();}finally{resolve(done);}
    }
    const abort=()=>finish(false);
    signal.addEventListener('abort',abort,{once:true});
    get('.intro-out').onclick=()=>{if(replay)finish(false);else exit();};
    page.onkeydown=e=>{
      if(e.key==='Escape'&&replay){e.preventDefault();e.stopPropagation();finish(false);}
    };
    next.onclick=()=>{if(index===steps.length-1)return finish(true);index++;render();};
    back.onclick=()=>{if(index>0){index--;render();}};
    render();
    loadScene().then(({createScene})=>{
      if(finished)return;
      preview=createScene(canvas,null,{...settings,quality:'low'},()=>{},true);
      paint();
    }).catch(()=>{canvas.hidden=true;});
  });
}
