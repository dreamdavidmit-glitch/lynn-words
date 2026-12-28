// Shared by the Care client and Worker. Only card IDs and practice statistics
// cross devices. Typed answers, audio, keyboard layout and sharing stay separate.
import {cards,bj} from './daily-formulas.js';
import {gradeItem} from './schedule.js';

const ids=new Set(cards.map(c=>c.id));
export const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,10);
export const blankDay=date=>({date,tries:0,right:0});
export const emptyProgress=()=>({items:{},today:blankDay(''),dailyLimit:2,round:null});
export const known=id=>ids.has(id);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000;
export const time=n=>Number.isSafeInteger(n)&&n>0&&n<253402271999000;
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
const list=a=>Array.isArray(a)&&a.length<=ids.size&&a.every(known)&&new Set(a).size===a.length;
export function cursor(r){
  if(!record(r)||!list(r.ids)||!count(r.index)||r.index>=r.ids.length||
    !['learn','dictate'].includes(r.phase))return null;
  const rest=r.rest??[],retry=r.retry??[],right=r.right??0;
  if(!list(rest)||!list(retry)||!count(right)||!list([...r.ids,...rest])||
    !retry.every(id=>r.ids.slice(0,r.index).includes(id))||
    right+retry.length!==(r.phase==='learn'?0:r.index))return null;
  return {ids:[...r.ids],rest:[...rest],index:r.index,phase:r.phase,right,retry:[...retry]};
}

export function snapshot(s){
  const p=emptyProgress();
  p.dailyLimit=s?.dailyLimit===1?1:2;
  p.round=cursor(s?.round);
  const t=s?.today;
  if(t&&/^\d{4}-\d\d-\d\d$/.test(t.date)&&count(t.tries)&&count(t.right)&&t.right<=t.tries)
    p.today={date:t.date,tries:t.tries,right:t.right};
  for(const [id,v] of Object.entries(s?.items||{})){
    if(!known(id)||!v||!time(v.last)||!count(v.tries)||!v.tries)continue;
    const item={tries:v.tries,streak:count(v.streak)?Math.min(v.tries,v.streak):0,last:v.last,
      first:time(v.first)?Math.min(v.first,v.last):v.last};
    if(Number.isInteger(v.stage)&&v.stage>=-1&&v.stage<=5)item.stage=v.stage;
    if(time(v.due))item.due=v.due;
    if(count(v.catchUp))item.catchUp=v.catchUp;
    p.items[id]=item;
  }
  return p;
}

// Late offline answers still count but must never rewind a more recent review.
export function attempt(state,id,ok,at){
  const old=state.items[id]||{},first=Math.min(old.first??old.last??at,at);
  const item=old.last>at?{...old,tries:old.tries+1,first}:{...gradeItem(old,ok,at),first};
  if(bj(first)<bj(at)-1&&bj(old.last)===bj(first))item.catchUp=bj(at);
  state.items[id]=item;
  const date=stamp(at);
  if(!state.today?.date||state.today.date<date)state.today=blankDay(date);
  if(state.today.date===date){
    state.today.tries++;
    if(ok)state.today.right++;
  }
}

// Legacy snapshots have no event IDs. Keep the most recent schedule per card;
// use maxima, not sums, for possibly overlapping copies of the same history.
export function mergeLegacy(p,legacy){
  const separate=Object.keys(p.items).length>0&&Object.keys(legacy.items).length>0&&
    Object.keys(legacy.items).every(id=>!p.items[id]);
  for(const [id,item] of Object.entries(legacy.items)){
    const old=p.items[id];
    if(!old){p.items[id]=item;continue;}
    p.items[id]={...(old.last>=item.last?old:item),first:Math.min(item.first,old.first),
      tries:Math.max(old.tries,item.tries)};
  }
  if(legacy.today.date>p.today.date)p.today=legacy.today;
  else if(legacy.today.date===p.today.date){
    const combine=separate&&count(p.today.tries+legacy.today.tries)?(a,b)=>a+b:Math.max;
    p.today.tries=combine(p.today.tries,legacy.today.tries);
    p.today.right=combine(p.today.right,legacy.today.right);
  }
}

export function statistics(p,date){
  const t=p.today?.date===date?p.today:blankDay(date);
  const trained=cards.filter(c=>p.items[c.id]?.tries);
  const mastered=trained.filter(c=>p.items[c.id].streak>=2).length;
  return 'AP Calculus BC · '+date+'\n当日默写 '+t.tries+' 次 · 答对 '+t.right+' 次\n累计练过 '+trained.length+' 题 · 已掌握 '+mastered+' / '+cards.length+' 题';
}
