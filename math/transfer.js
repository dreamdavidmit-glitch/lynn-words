import {snapshot,statistics,stamp,cursor,emptyProgress} from './progress.js';
import {publish} from './share.js?v=math64';
const storage='lynn:david:math:v1';
export const defaults='1 + x ² − ( ) π C 2 sin cos tan sec csc cot ln arc e ′'.split(' ');
const device=()=>({client:crypto.randomUUID(),after:0,revision:0,queue:[]});
const active=s=>!!s.round||Object.keys(s.items).length>0;
const issue=e=>e.status===401?'请重新登录 Care。':e.status===409?'本机和云端各有答题记录。合并前会在本机保留一份副本，续练位置以云端为准。':
  e.status===429?'同步请求受限，请稍后再试。':
  e.status===400?'有记录需要核对，本机数据已保留。':'连接暂时中断。';

// A local outbox survives tab close, connection loss and lost responses.
// The local-only v1 record is not uploaded until David chooses to enable it.
export function notebook(auth,request,defaults,onChange){
  const state={...emptyProgress(),keys:[...defaults],shared:0};
  const view={busy:false,local:'',problem:'',shareProblem:'',merge:false,blocked:false,conflict:false};
  let previous=null,damaged=false,pending=false,timer,retries=0;
  function read(){
    try{
      const raw=localStorage.getItem(storage);
      if(!raw||raw===previous)return;
      const saved=JSON.parse(raw);
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error();
      const p=snapshot(saved);
      if(saved.items&&Object.keys(saved.items).length>Object.keys(p.items).length)
        throw Error();
      if(saved.link&&(!Array.isArray(saved.link.queue)||!saved.link.client))throw Error();
      if(saved.round&&!p.round)view.local='上次的题组已失效，答题记录仍保留。';
      Object.assign(state,saved,p);
      if(!Array.isArray(saved.keys)||!saved.keys.length||!saved.keys.every(k=>typeof k==='string')||
        saved.keys.join(' ')==='− ( ) / ^ ² √ π sin cos tan sec csc cot ln ′')state.keys=[...defaults];
      previous=raw;
    }catch{
      damaged=true;
      view.local='本机旧记录暂时读不出，已保留原件。请不要清除浏览器数据。';
    }
  }
  read();
  function save(){
    if(damaged||!auth())return;
    try{
      const text=JSON.stringify(state);
      if(previous===text)return;
      if(localStorage.getItem(storage)!==previous){
        view.local='另一个窗口刚更新了进度，请先回首页同步。';return;
      }
      localStorage.setItem(storage,text);
      previous=text;
      view.local='';
    }catch(e){
      view.local=(e.name==='QuotaExceededError'?'本机存储空间不足。':'本机保存失败。')+'请先不要关闭页面。';
    }
  }
  function enqueue(event){
    // Summary delivery can fail even after the private progress queue drained.
    // This bit stays local; it is not part of a progress snapshot or event.
    if(event.type==='grade'&&!state.autoOff)state.summaryPending=true;
    if(state.link)state.link.queue.push({...event,op:crypto.randomUUID(),at:event.at??Date.now()});
    save();
    if(state.link||event.type==='grade')sync();
    else onChange();
  }
  function enable(){
    if(!auth()||(state.link&&!view.conflict)||damaged||view.busy)return;
    // Cloned browser profiles can fork the same client sequence. Keep one local
    // recovery copy, then import conservatively, never replay an ambiguous grade.
    if(view.merge||view.conflict){
      try{
        if(!previous||previous!==localStorage.getItem(storage))throw Error();
        localStorage.setItem(storage+':before-merge',previous);
      }catch{
        view.problem='暂时存不下合并前的副本，未覆盖任何记录。请检查本机存储后再试。';
        onChange();return;
      }
    }
    state.link=device();
    view.merge=view.conflict=false;
    view.problem='';
    enqueue({type:'import',value:snapshot(state)});
  }
  function changed(type,extra={}){
    enqueue(type==='pace'?{type,value:state.dailyLimit}:{type,...extra,round:cursor(state.round)});
  }
  function schedule(){
    if(retries>=3||!navigator.onLine||!auth())return;
    clearTimeout(timer);
    timer=setTimeout(()=>sync(),[8000,30000,90000][retries++]);
  }
  function restore(reply){
    // Receiving a private notebook is not permission to publish it. In
    // particular, a missing star can mean the owner opted out before day one.
    if(reply.progress&&!state.link){
      if(reply.note?.mode!=='shared')state.autoOff=true;
      if(!active(state))state.link=device();
    }
    view.merge=!!reply.progress&&!state.link;
    if(!state.link)return false;
    if(!reply.progress||reply.revision<state.link.revision)throw Error('stale');
    state.link.revision=reply.revision;
    const before=JSON.stringify(snapshot(state));
    const p=snapshot(reply.progress);
    if(Object.keys(p.items).length!==Object.keys(reply.progress.items).length)throw Error('version');
    Object.assign(state,p);
    return before!==JSON.stringify(p);
  }
  async function share(note,action){
    if(state.stopPending)action='off';
    view.blocked=note?.mode==='deleted'||note?.mode==='edited';
    if(state.link&&note?.mode==='shared'&&(note.aligned||note.previous)&&action!=='on')
      state.shared=note.version;
    if(view.blocked){
      state.shared=0;state.autoOff=true;state.stopPending=false;
      view.shareProblem=note.mode==='deleted'?'数学手记已删除，不会自动重建。':'数学手记已另作编辑，自动分享已暂停。';
      return;
    }
    if(action==='auto'){
      if(state.autoOff){view.shareProblem='';return;}
      if(note?.mode==='private'||(note?.mode==='missing'&&state.shared)){
        state.shared=0;state.autoOff=true;return;
      }
      if(!Object.keys(state.items).length)return;
      if(view.merge){view.shareProblem='本机与云端各有进度，合并后再更新统计。';return;}
      if(state.link&&note?.aligned&&note.date===stamp(Date.now())){
        view.shareProblem='';return;
      }
      if(!state.shared)action='first';
    }
    if(action==='on'&&view.merge){
      view.shareProblem='请先合并本机进度，再分享完整的统计。';return;
    }
    if(action==='on'&&!Object.keys(state.items).length){
      state.autoOff=false;return;
    }
    const local={shared:state.shared||0,autoOff:!!state.autoOff},day=stamp(Date.now());
    try{
      await publish(local,statistics(state,day),day,action,note);
      if(!auth())return;
      if(action==='off')state.stopPending=false;
      Object.assign(state,local);view.shareProblem='';
    }catch(e){
      if(!auth())return;
      if(local.autoOff&&action==='auto')Object.assign(state,local);
      view.shareProblem=action==='off'?'尚未停止分享，联网后会重试。':
        e.status===409?'统计版本已变，未覆盖另一台设备。请重新同步。':
        local.autoOff&&action==='auto'?'分享状态已更改，自动分享已暂停。':'Lynn 的统计暂未更新。';
      if(e.status===409&&retries===0&&!state.stopPending){retries++;pending=true;}
      else if(!e.status||e.status>=500||e.status===409)schedule();
    }
  }
  async function sync(action='auto'){
    if(!auth()||damaged)return;
    if(view.busy){pending=true;return;}
    clearTimeout(timer);
    view.busy=true;onChange();
    let refreshed=false;
    try{
      do{
        pending=false;
        const link=state.link;
        const packet=link?.queue.length?{client:link.client,after:link.after,events:link.queue.slice(0,16)}:undefined;
        const reply=await request(packet);
        if(!auth())return;
        // A second tab may already have acknowledged this exact packet.
        read();
        if(damaged)return;
        if(packet){
          const current=state.link;
          if(current?.client!==packet.client||current.after!==packet.after||
            !packet.events.every((e,i)=>e.op===current.queue[i]?.op)){pending=true;continue;}
          current.after+=packet.events.length;
          current.queue.splice(0,packet.events.length);
        }
        if(state.link?.queue.length){save();pending=true;continue;}
        refreshed=restore(reply)||refreshed;
        view.conflict=false;view.problem='';save();
        await share(reply.note,action);
        if(!auth())return;
        if(!pending){
          if(view.shareProblem&&!state.autoOff&&!view.merge)state.summaryPending=true;
          else if(state.summaryPending)state.summaryPending=false;
        }
        action='auto';
        save();
      }while(pending&&auth());
      if(!view.shareProblem)retries=0;
    }catch(e){
      if(!auth())return;
      view.conflict=e.status===409&&!!state.link?.queue.length;
      view.problem=issue(e);
      if(state.stopPending){await share(null,'off');save();}
      if(!e.status||e.status>=500)schedule();
    }finally{
      view.busy=false;
      if(auth())onChange(refreshed);
    }
  }
  function toggle(){
    if(!auth()||damaged||view.busy)return;
    if(state.shared||state.stopPending){
      state.stopPending=true;state.autoOff=true;save();sync('off');
    }else if(state.autoOff)sync('on');
    else{state.autoOff=true;view.shareProblem='';save();onChange();}
  }
  function otherTab(){
    if(!auth()||damaged)return;
    read();onChange(true);
  }
  return {state,view,auth,enable,changed,sync,toggle,save,otherTab};
}

// A pending upload and a simultaneous click must use the same outbox.
// Starting the transfer alone does not load the editor, paper or grader.
let current;
export function prepareMath(checked,request){
  if(!checked())return;
  if(!current?.auth()){
    const next=notebook(checked,request,defaults,refresh=>next.render?.(refresh));
    current=next;
  }
  if(!current.view.busy)current.sync();
  return current;
}
if(typeof window!=='undefined'){
  window.addEventListener('storage',e=>{if(e.key===storage)current?.otherTab();});
  window.addEventListener('online',()=>{
    if(!current?.auth()||current.view.busy)return;
    const s=current.state;
    if(current.render||s.link?.queue.length||s.stopPending||(s.summaryPending&&!s.autoOff))current.sync();
  });
}
