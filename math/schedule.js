const minute=60000,day=1440*minute;
const gaps=[10*minute,day,3*day,7*day,14*day,30*day];
export const due=s=>s.due??(s.last||0)+(s.streak>=2?day:gaps[0]);
export function gradeItem(s,correct,now){
  // Early repeats count as attempts, but don't advance the spacing schedule.
  const stage=s.stage??(s.streak>=2?1:s.streak?0:-1);
  const early=s.tries&&now<due(s);
  const next=correct?Math.min(gaps.length-1,stage+(early&&stage>=0?0:1)):-1;
  return {...s,tries:(s.tries||0)+1,streak:correct?(s.streak||0)+1:0,last:now,
    stage:next,due:correct&&early?due(s):now+gaps[Math.max(0,next)]};
}
export function plan(cards,items,now){
  const trained=cards.filter(c=>items[c.id]?.tries).sort((a,b)=>due(items[a.id])-due(items[b.id]));
  const ready=trained.filter(c=>due(items[c.id])<=now);
  const fresh=cards.filter(c=>!items[c.id]?.tries);
  return {ready,fresh,upcoming:trained.slice(ready.length)};
}
export function when(time,now=Date.now()){
  const mins=Math.ceil((time-now)/minute);
  if(mins<=0)return '现在';
  if(mins<60)return mins+' 分钟后';
  const date=new Date(time+8*60*minute);
  return (date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日 '+date.toISOString().slice(11,16);
}
