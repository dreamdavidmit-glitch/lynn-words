import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './universe_fixture.mjs';
import {matches} from '../math/check.js';
import {cards} from '../math/cards.js';
import {cards as deck} from '../math/ap7.js';
import {daily,specials,cards as all} from '../math/daily-formulas.js';
test('daily formulas: paired specials, bilingual cues, Beijing midnight and missed days',()=>{
  assert.equal(new Set(all.map(c=>c.id)).size,113);
  assert.equal(new Set(specials.map(c=>c.id)).size,28);
  for(const c of specials){
    assert.ok(question(c).length>10&&hint(c).length>6&&c.pair.zh);
    assert.ok(matches(c,c.answer));
  }
  const t=Date.UTC(2026,11,21,15,59),next=t+60000;
  const ids=list=>list.map(c=>c.id);
  assert.deepEqual(ids(daily({},2,t).fresh),['atan','bc-itan']);
  const s={atan:{tries:1,first:t,last:t,due:t+600000}};
  assert.equal(daily(s,1,t).fresh.length,0);
  assert.deepEqual(ids(daily(s,2,t).fresh),['bc-itan']);
  assert.deepEqual(ids(daily(s,1,next).review),['atan']);
  assert.equal(daily(s,1,next+86400000).catchUp,true);
  s.atan.last=next;
  assert.equal(daily(s,1,next).review.length,0);
  assert.equal(daily(s,1,next+86400000).review.length,0);
  assert.deepEqual(ids(daily({sin:{tries:1,last:t}},1,next).review),['sin']);
});

test('AP through U7: original ids, source references, audible prompts and numerical examples',()=>{
  assert.equal(new Set(deck.map(c=>c.id)).size,deck.length);
  assert.deepEqual(deck.slice(0,cards.length).map(({unit,...row})=>row),cards);
  assert.deepEqual(Array.from({length:8},(_,u)=>deck.filter(c=>c.unit===u).length),[20,9,19,8,5,9,15,16]);
  for(const c of deck.slice(cards.length)){
    assert.ok(c.unit>=1&&c.unit<=7&&c.page>=1&&c.page<=23);
    assert.ok(question(c).length>10&&hint(c).length>6);
    assert.ok(matches(c,c.answer)&&!matches(c,''));
  }
  const check=(id,s)=>matches(deck.find(c=>c.id==='bc-'+id),String(s));
  assert.ok(check('rate',0.02*40*(80-40))&&!check('rate',40));
  assert.ok(check('e2',1.5+0.5*(0.5+1.5)));
  assert.ok(check('trap',(1+5)*2/2)&&check('slope',2-3));
  assert.ok(check('isin','-cos(x)+C')&&!check('isin','-cos(x)'));
});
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
  await publish(state,text,date,'first');
  assert.equal(await read(),text);
  assert.equal((await call(null,path)).status,401);
  await publish(state,text+' · 答对 2 次',date,'auto');
  assert.equal(await read(),text+' · 答对 2 次');
  const stale={...state};
  await publish(state,text,date,'off');
  assert.equal(await read(),'');
  const another={shared:0};
  await publish(another,text,date,'first');
  assert.equal(another.autoOff,true);
  assert.equal(await read(),'');
  await assert.rejects(publish(stale,text,date,'auto'));
  assert.equal(await read(),'');
});

import {gradeItem,due,plan,when} from '../math/schedule.js';
import {question,hint} from '../math/coach.js';
test('every formula has a spoken prompt and coaching cue',()=>{
  for(const card of cards){
    assert.ok(question(card).length>10&&hint(card).length>6);
  }
  assert.equal(question(cards[0]),'What is the derivative of cosine of x?');
});
test('spaced recall, early practice, lapse and legacy progress',()=>{
  const now=Date.UTC(2026,11,18,15,55),ten=600000,day=86400000;
  const old={tries:4,streak:3,last:now-day};
  assert.equal(due(old),now);
  const first=gradeItem({},true,now);
  assert.equal(first.due,now+ten);
  assert.equal(gradeItem(first,true,now+1000).due,first.due);
  assert.equal(plan(cards,{cos:first},now+ten-1).ready.length,0);
  assert.equal(plan(cards,{cos:first},now+ten).ready[0].id,'cos');
  let s=first;
  for(const d of [1,3,7,14,30,30]){
    const at=s.due;
    s=gradeItem(s,true,at);
    assert.equal(s.due,at+d*day);
  }
  const missed=gradeItem(s,false,s.last+1);
  assert.equal(missed.due,s.last+1+ten);
  assert.equal(missed.streak,0);
  assert.equal(when(now+day,now),'12 月 19 日 23:55');
});
