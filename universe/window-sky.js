// Angular coordinates on the same dome used by the room and the finder.
export function locationFor(id){
  let seed=2166136261;
  for(const char of id)seed=Math.imul(seed^char.charCodeAt(0),16777619);
  seed=Math.imul(seed^(seed>>>16),0x7feb352d);
  seed=Math.imul(seed^(seed>>>15),0x846ca68b);
  const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
  const x=(rand()-.5)*1.35,y=.302+rand()*.275;
  return {x,y:Math.hypot(x-.155,y-.347)<.078?y+.134:y};
}
export function visibleSky(items,who){
  const prefs=items.find(o=>o.kind==='settings'&&o.author===who)?.style||{};
  const stars=items.filter(o=>o.kind==='star').map(o=>({
    id:o.id,name:o.name,color:o.style.color,...locationFor(o.id)
  }));
  const mail=items.filter(o=>['signal','comet'].includes(o.kind)&&o.author!==who&&!o.opened)
    .sort((a,b)=>(b.delivery||b.created)-(a.delivery||a.created))
    .map(o=>({id:o.id,color:o.style.color,kind:o.kind}));
  return {stars,mail,quiet:!!prefs.quiet,reduce:!!prefs.reduce};
}
export function nearest(stars,x,y,radius){
  let best=null;
  for(const star of stars){
    const d=Math.hypot((x-star.x)*Math.cos(y),y-star.y);
    if(d<radius){best=star;radius=d;}
  }
  return best;
}
