import {button as b} from './components.js?v=quiet1';

const lessons={
  star:[
    ['[name=name]','从「看看回忆」点「写一段回忆」就能到这里。先起个名字，写下故事。'],
    ['[name=audience]','选谁能看到这颗星。纪念日期可以改成事情发生的那天。'],
    ['.custom summary','想换颜色或大小，点「自定义外观」。也可以直接用默认样式。'],
    ['[type=submit]','点「创建星星」才会保存。以后从「看看回忆」就能找到它。']
  ],
  personal:[
    ['.swatches','首页点「我的星球」就能到这里。试试点一种主题。'],
    ['.switches','点「星环」或「卫星」来开关，再给星球取个名字。'],
    ['[name=audience]','写好介绍后选择谁能看，最后点「保存星球」。']
  ],
  planet:[
    ['[name=name]','从「自由探索 → 建造 → 行星」也能到这里。先给行星起个名字。'],
    ['[name=region]','选择行星所在的星域。想让对方看到，记得修改可见范围。'],
    ['[name=material]','选一种表面材质，也可以点「生成星环」。'],
    ['[type=submit]','确定后点「确认创建」。点「取消」可以放弃这次修改。']
  ],
  comet:[
    ['[name=name]','从「更多 → 写彗星信」也能到这里。先写标题，确认收件人。'],
    ['[name=mode]','选择投递方式。指定日期按北京时间送达，约定日期需要对方同意。'],
    ['[name=text]','写下留言，可以附上照片、音频或已分享的回忆。'],
    ['[type=submit]','点「确认寄出」才会发送。未送达的信可在「我的寄件」取消。']
  ],
  signal:[
    ['[name=name]','确认收件人，写下标题和想说的话。'],
    ['[name=link]','可以附上照片或已分享的回忆。确认后，点「送给」才会寄出。']
  ],
  settings:[
    ['[name=reduce]','从「更多」进入偏好设置。想让镜头平稳些，就打开「减少动态效果」。'],
    ['[name=quiet]','可以关掉星光提醒。收到的内容会留在「更多」里的信箱。'],
    ['[data-u=savePref]','点「保存设置」记住偏好。声音每次进入都需要手动打开。']
  ]
};
export function tutorials(c){
  const panel=c.get('#panel'),list=c.get('#content');
  let requested='';
  function menu(){
    c.show('新手教程','从这里开始',`<div class="stack menus">
      <p>选一件想学的事，跟着提示操作。随时可以跳过。</p>
      ${b('lesson','重看入门练习 · 含共同探索','play','practice')}
      ${b('lesson','创建一颗回忆星 · 设置分享范围','star','star','primary')}
      ${b('lesson','装扮星球 · 星环和卫星','sky','personal')}
      ${b('lesson','建造一颗新行星','build','planet')}
      ${b('lesson','写信和定时寄送','mail','comet')}
      ${b('lesson','给对方送束星光','mail','signal')}
      ${b('lesson','调整动画和提醒','tune','settings')}
      <small>教程使用真实编辑页，只有你点保存或发送才会提交。</small>
    </div>`,'tutorial');
  }
  async function start(kind){
    if(kind==='practice')return c.replayIntro();
    if(!Object.hasOwn(lessons,kind))return;
    requested=kind;
    try{
      if(['star','signal','comet','planet'].includes(kind))await c.run('new',kind);
      else await c.run(kind);
    }finally{requested='';}
  }
  function close(){
    panel.querySelector('.coach')?.remove();
    list.querySelector('.guided')?.classList.remove('guided');
  }
  function attach(kind){
    if(!c.simple||!lessons[kind])return;
    if(requested!==kind)return;
    close();
    const card=document.createElement('section');
    card.className='coach';card.setAttribute('aria-label','操作引导');
    card.innerHTML=`<div aria-live="polite"><small></small><span></span></div>
      <div class="steps"><button type="button">跳过</button><button type="button">上一步</button><button type="button">下一步</button></div>`;
    list.before(card);
    const [skip,prev,next]=card.querySelectorAll('button');
    const steps=lessons[kind];let current=0;
    function render(i){
      if(i===steps.length){close();return;}
      current=i;
      const [selector,copy]=steps[i];
      const target=list.querySelector(selector);
      list.querySelector('.guided')?.classList.remove('guided');
      if(!target){close();return;}
      const block=target.closest('label')||target;
      block.classList.add('guided');
      card.querySelector('small').textContent=`教程  ${i+1} / ${steps.length}`;
      card.querySelector('span').textContent=copy;
      prev.hidden=!i;next.textContent=i===steps.length-1?'知道了':'下一步';
      const box=list.getBoundingClientRect(),rect=block.getBoundingClientRect();
      if(!i&&rect.bottom<=box.bottom-88)list.scrollTop=0;
      else if(!target.matches('[type=submit]')&&(rect.top<box.top+10||rect.bottom>box.bottom-88))
        list.scrollTop+=rect.top-box.top-18;
    }
    prev.onclick=()=>render(current-1);next.onclick=()=>render(current+1);skip.onclick=close;
    render(0);
  }
  return {menu,start,attach,close};
}
