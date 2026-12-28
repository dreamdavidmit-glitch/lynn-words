import {cards} from '../math/daily-formulas.js';
import {readProgress,progressId} from '../math/share.js?v=math64';

export function formulaPoints(items){
  const groups=[...new Set(cards.map(c=>c.group))];
  return cards.flatMap((c,i)=>{
    if(!(items[c.id]?.streak>=2))return [];
    const group=groups.indexOf(c.group);
    const angle=i*Math.PI*2/cards.length+.16;
    const radius=1.89+Math.sin(i*2.26)*.16+Math.sin(i*.79)*.12;
    return [{card:c,group,xyz:[Math.cos(angle)*radius,Math.sin(angle)*radius,.29*Math.sin(angle*3)]}];
  });
}
// Only David's local copy maps IDs to cards. Lynn gets anonymous lights from totals.
export async function formulasFor(c,entries){
  if(c.me==='david'){
    try{return formulaPoints(JSON.parse(localStorage.getItem('lynn:david:math:v1'))?.items||{});}
    catch{return [];}
  }
  if(!entries.some(o=>o.id===progressId&&o.author==='david'&&o.audience==='lynn'))return [];
  const summary=await readProgress();
  const counts=summary.match(/已掌握\s+(\d+)\s*\/\s*(\d+)\s*题/);
  const n=counts?Math.min(Number(counts[1]),Number(counts[2]),cards.length):0;
  return formulaPoints(Object.fromEntries(cards.slice(0,n).map(c=>[c.id,{streak:2}])))
    .map(({xyz,group})=>({xyz,group}));
}
export function formulaPanel(c,root){
  if(c.timeline||!c.formulas||(!c.formulas.length&&c.me!=='david'))return;
  const box=document.createElement('section');box.className='stack';
  const title=document.createElement('h3');
  title.textContent='数学星座 · '+c.formulas.length+' / '+cards.length;
  box.append(title);
  const copy=document.createElement('p');copy.textContent=c.me==='david'?
    '每道公式连续独立答对两次，点亮一颗星。展开知识点复习。':'按 David 分享的掌握总数点亮，星位不对应具体题目。';
  box.append(copy);
  if(c.me==='david'){
    for(const group of new Set(c.formulas.map(p=>p.card.group))){
      const rows=c.formulas.filter(p=>p.card.group===group);
      const block=document.createElement('details'),heading=document.createElement('summary');
      heading.textContent=group+' · '+rows.length;block.append(heading);
      for(const p of rows){
        const row=document.createElement('p');row.textContent=p.card.question+'  →  '+p.card.answer;block.append(row);
      }
      box.append(block);
    }
    const link=document.createElement('a');link.href='care.html#math';link.textContent='打开背数学 ↗';link.style.color='inherit';box.append(link);
  }
  root.prepend(box);
}
