import {connect} from './api.js';
import {freshStyle,uid} from './world.js?v=sky5';

// The namespace separates calendar links from hand-written stars on the same day.
// A deleted item is a tombstone. Never overwrite or resurrect it.
const prefix=(who,date)=>date.replaceAll('-','')+'-feee-8000-'+(who==='lynn'?'a001':'a002')+'-';
export const linkedMood=o=>o?.kind==='star'&&o.style?.moodDay===o.event&&!!o.event&&o.id.startsWith(prefix(o.author,o.event));
const colors={exhausted:'#c3adf5',tired:'#9dbaf4',low:'#cabcfb',okay:'#98dace',good:'#ffbd84',excited:'#ff9bbb'};
const labels={exhausted:'超级累',tired:'有点累',low:'心情低落',okay:'还可以',good:'状态很好',excited:'超开心'};
const conflict=()=>Error('星星已在别处修改，请重新打开这天的心情。');
export function moodLinks(who,api=connect(()=>{})){
  async function visible(date){
    const state=await api.state();
    if(state.who!==who)throw Error('请重新登录。');
    return state.items.filter(o=>o.event===date&&linkedMood(o));
  }
  const find=async date=>(await visible(date)).find(o=>o.author===who);
  async function sync(date,choice,expected){
    const prior=await find(date);
    if(expected!==undefined&&(prior?.id!==expected?.id||prior?.version!==expected?.version))throw conflict();
    const audience=choice||prior?.audience||'off';
    if(audience==='off'){
      if(prior)await api.del(prior);
      return prior?'已移除对应的心情星。':'';
    }
    if(!['private','shared'].includes(audience))throw conflict();
    // Read the saved calendar row, never a form draft or the other person's entry.
    const mood=(await api.calendar('day='+date)).entries[who];
    if(!mood)throw conflict();
    if(mood.note?.length>9000)throw Error('心情超过 9000 字，星星未更新。');
    const title=labels[mood.level]||'今日随笔';
    // After a withdrawal, derive a fresh suffix from the new calendar revision.
    // Two attempts against the same revision address the same record.
    const revision=Date.parse(mood.updatedAt);
    for(const generation of [0,Number.isFinite(revision)?revision:Date.now()]){
      const id=prior?.id||prefix(who,date)+generation.toString(16).padStart(12,'0').slice(-12);
      const style={...freshStyle('star',id),...prior?.style,region:'mood',category:'日常',tags:['心情'],moodDay:date,
        color:colors[mood.level]||'#c9a4f9'};
      try{
        await api.save({id,version:prior?.version||0,op:uid(),kind:'star',name:date+' · '+title,event:date,
          style,audience,detail:{text:mood.note||title,files:[]}});
        return '已同步到「看看回忆」 · #心情'+(audience==='private'?'（星星仅自己可见）':'（星星双方共享）');
      }catch(error){
        if(error.status!==409||prior)throw error;
        if(await find(date))throw conflict();
      }
    }
    throw conflict();
  }
  return {visible,find,sync,close:api.close};
}
