import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './universe_fixture.mjs';
import {matches} from '../math/check.js';
import {cards} from '../math/cards.js';
import {publish,readProgress} from '../math/share.js';

test('math recall: stable cards and equivalent forms',()=>{
  assert.equal(new Set(cards.map(c=>c.id)).size,50);
  const check=(id,s)=>matches(cards.find(c=>c.id===id),s);
  for(const c of cards)assert.ok(check(c.id,c.answer));
  for(const [id,s] of [['cos','-sinx'],['cos','−sin(x)'],['tan','sec(x)^2'],['sec','tan(x)*sec(x)'],
    ['dc','2cos^2(x)-1'],['asin','1/sqrt(1-x^2)'],['sp','cos(x)sin(y)+sin(x)cos(y)'],
    ['product',"g(x)*f'(x)+g'(x)*f(x)"],['pow','n*x^(n-1)'],['cotperiod','pi']])assert.ok(check(id,s),s);
  for(const [id,s] of [['cos','sinx'],['cos','-sin(x'],['cos','-sin(x²)'],['ln','1'],['pow','nx^n-1'],
    ['atan','1/1+x²'],['product',"f'(x)g(x)+f(x)g(x)"],['cos','']])
    assert.ok(!check(id,s),s);
});

test('David shares only a summary with Lynn, stale clients cannot undo revocation',async t=>{
  const {call,db}=fixture();
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;delete globalThis.location;delete globalThis.sessionStorage;delete globalThis.window;db.close();});
  globalThis.location={pathname:'/care.html'};
  globalThis.sessionStorage={getItem:()=> 'mock'};
  globalThis.fetch=(url,options)=>call('care',new URL(url).pathname.slice(1),options.method,options.body&&JSON.parse(options.body));
  let path;
  globalThis.window={LynnSync:{connected:()=>true,universe:p=>call('user',path='universe'+p)}};
  const state={shared:0},date='2026-12-18',text='AP Calculus BC · '+date+'\n今日默写 3 次';
  const read=async()=>{
    location.pathname='/index.html';
    try{return await readProgress();}finally{location.pathname='/care.html';}
  };
  assert.equal(await read(),'');
  await publish(state,text,date,'on');
  assert.equal(await read(),text);
  assert.equal((await call(null,path)).status,401);
  await publish(state,text+' · 答对 2 次',date,'auto');
  assert.equal(await read(),text+' · 答对 2 次');
  const stale={...state};
  await publish(state,text,date,'off');
  assert.equal(await read(),'');
  await assert.rejects(publish(stale,text,date,'auto'));
  assert.equal(await read(),'');
});
