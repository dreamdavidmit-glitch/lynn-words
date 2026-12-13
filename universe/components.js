import {escape as E} from './world.js';
const symbols={
  back:'M19 12H4m7-7-7 7 7 7', close:'M6 6l12 12M6 18 18 6',
  atlas:'M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2ZM9 3v16m6-14v16',
  frame:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 12h8m-4-4v8',
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  tune:'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m9 2v4M7 16v4',
  star:'M12 2c.9 7 3 9 10 10-7 1-9 3-10 10C11 15 9 13 2 12c7-1 9-3 10-10Z',
  mail:'M3 5h18v14H3ZM3 6l9 7 9-7', flight:'M3 10 21 3l-7 18-3-8ZM11 13 21 3',
  time:'M3 11a9 9 0 1 1 2 7M3 5v6h5m4-4v6l4 2',
  build:'m3 7 9-5 9 5-9 5Zm0 0v10l9 5 9-5V7m-9 5v10',
  sky:'M3 17 8 6l7 7 6-9M5 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6-9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  mode:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM15.7 8.3 14 14l-5.7 1.7L10 10Z',
  eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  pin:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',add:'M12 4v16M4 12h16',
  arrow:'M5 12h14m-6-6 6 6-6 6',home:'M3 10 12 3l9 7v11h-7v-7h-4v7H3Z',
  sound:'M3 8h5l5-4v16l-5-4H3ZM16 8q4 4 0 8m3-11q6 7 0 14',
  edit:'M5 15 17 3l4 4L9 19l-6 2ZM14 6l4 4',
  play:'M7 4v16l13-8Z', pause:'M8 5v14m8-14v14'
};
export const icon=k=>symbols[k]?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[k]}"/></svg>`:'';
export const button=(a,title,i='',arg='',cls='')=>`<button type="button" data-u="${a}" data-id="${E(arg)}" class="${cls}" title="${E(title)}" aria-label="${E(title)}">${icon(i)}<span>${E(title)}</span></button>`;
export const field=(label,key,value='',type='text',attrs='')=>`<label>${E(label)}<input name="${key}" type="${type}" value="${E(value)}" ${attrs}></label>`;
export const area=(label,key,value='')=>`<label>${E(label)}<textarea rows="4" name="${key}" maxlength="9000">${E(value)}</textarea></label>`;
export const choices=(list,value)=>Object.entries(Array.isArray(list)?Object.fromEntries(list.map(x=>[x,x])):list).map(([v,text])=>`<option value="${E(v)}" ${String(value)===v?'selected':''}>${E(text)}</option>`).join('');
export const select=(label,key,list,value='')=>`<label>${E(label)}<select name="${key}">${choices(list,value)}</select></label>`;
export const toggle=(title,key,checked=false)=>`<label class="toggle"><input name="${key}" type="checkbox" ${checked?'checked':''}>${E(title)}</label>`;
export const range=(title,key,v,min=0,max=1,step=.01)=>`<label class="range">${E(title)}<output>${E(v)}</output><input name="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${E(v)}"></label>`;
export const row=(...items)=>'<div class="row">'+items.join('')+'</div>';
export const note=t=>`<p class="note">${E(t)}</p>`;
export const group=(title,html,open=false)=>`<details ${open?'open':''}><summary>${E(title)}</summary><div class="stack">${html}</div></details>`;
export const read=input=>input.type==='checkbox'?input.checked:['range','number'].includes(input.type)?Number(input.value):input.value;
export const palette={garden:'山海',ice:'冰川',desert:'沙岩',basalt:'玄武岩',gas:'气态条纹',brushed:'哑光合金'};
export const top=`<canvas id="cosmos" tabindex="0" aria-label="三维宇宙。拖动环绕，滚轮缩放。打开图鉴也可以浏览全部内容。"></canvas>
  <div id="labels"></div><div id="veil"></div>
  <header class="hud"><div class="identity">${button('exit','返回小词窝','back','','round')}
    <div><strong lang="en">Our Little Universe</strong><small>LYNN’S LITTLE WORLD</small></div></div>
    <div class="tools">${button('mode','探索模式','mode','','round')}${button('photo','摄影','camera','','round')}${button('settings','设置','tune','','round')}</div>
  </header>
  <nav class="dock hud" aria-label="宇宙导航">
    ${button('expedition','启程','flight')}${button('atlas','图鉴','atlas')}${button('mail','邮局','mail')}${button('history','时光','time')}${button('full','全景','frame')}
  </nav>
  <div id="callout" class="hud"></div>
  <div id="bottom" class="hud">${button('new','创造恒星','star','star','primary')}${button('build','建造','build')}</div>
  <div id="flight" class="hud" hidden>${['A','W','D','Q','S','E'].map((k,i)=>button('move',['←','前进','→','下降','后退','上升'][i],'','Key'+k)).join('')}</div>
  <div class="status hud"><i></i><span id="status">正在载入星图</span></div>
  <aside id="panel" hidden><div class="bar">${button('back','返回','back','','prev')}<div><small id="kicker"></small><h2 id="heading" tabindex="-1"></h2></div>${button('homePage','主页','home','','panel-home')}${button('dismiss','收起面板','close','','round')}</div><div id="content"></div></aside>
  <div id="travel" hidden></div><aside id="replay" hidden></aside><div id="ritual" hidden></div>
  <div id="timeline" hidden></div>
  <button type="button" id="skip" data-u="skip">跳过动画</button>
  <button type="button" id="restore" data-u="restore" hidden>返回操作</button>
  <div id="notice" role="status" hidden></div>`;
