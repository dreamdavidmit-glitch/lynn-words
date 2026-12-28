import {connect} from '../universe/api.js';
export const progressId='2ef5f904-318d-46db-8cc5-9d812345d220';
const id=progressId;
const name='David 的数学手记';
const valid=d=>d.author==='david'&&d.kind==='star'&&d.name===name&&
  d.detail?.text?.startsWith('AP Calculus BC · ')&&!d.detail.url&&!d.detail.files.length;
export async function readProgress(){
  const api=connect(()=>{});
  try{
    const d=await api.item(id);
    return valid(d)&&d.audience==='lynn'?d.detail.text:'';
  }catch(e){if(e.status===404)return '';throw e;}
  finally{api.close();}
}
// Never republish a withdrawn record or overwrite edits made in the universe.
export async function publish(state,text,day,action,note){
  const api=connect(()=>{});
  try{
    let prior;
    if(note?.mode!=='missing'){
      try{prior=await api.item(id);}catch(e){if(e.status!==404)throw e;}
    }
    // First automatic share is create-only. An existing item may belong to
    // another device, have been edited, or have been explicitly withdrawn.
    if(action==='first'&&prior){
      state.autoOff=true;
      return;
    }
    if(prior&&!valid(prior)){
      state.shared=0;state.autoOff=true;
      throw Error('手记已修改，已停止自动更新。');
    }
    if(action==='auto'&&prior?.audience==='lynn'&&prior.detail.text===text){
      state.shared=prior.version;return;
    }
    if(action==='auto'&&prior?.audience==='lynn'&&note?.mode==='shared'&&prior.version!==note.version)
      throw Object.assign(Error('统计版本已更新。'),{status:409});
    if(action==='auto'&&(!prior||prior.audience!=='lynn'||prior.version!==state.shared)){
      state.shared=0;state.autoOff=true;
      throw Error('分享状态有变化，请重新开启。');
    }
    if(action==='off'&&(!prior||prior.audience==='private')){state.shared=0;state.autoOff=true;return;}
    if(action==='on'&&prior&&prior.version!==state.shared&&
      !confirm('将用本机统计替换原来的数学进度摘要，继续吗？'))return;
    if(action==='off'&&prior.version!==state.shared)throw Object.assign(Error('分享版本已更新。'),{status:409});
    const doc={id,op:crypto.randomUUID(),version:prior?.version||0,kind:'star',name,
      event:prior?.event||day,audience:action==='off'?'private':'lynn',
      style:prior?.style||{region:'knowledge',category:'学习',color:'#bfa6ff',angle:82,orbit:8},
      detail:{text:action==='off'?prior.detail.text:text}};
    const result=await api.save(doc);
    state.shared=action==='off'?0:result.version;
    state.autoOff=action==='off';
  }finally{api.close();}
}
