const day=t=>new Date(t+28800000).toISOString().slice(0,10);
const reasons=['发音错误','重音不对','开头被截断','像其他语言','机械音明显','释义有误','例句不自然'];
export async function littleDays(req,db,url,role,reply,learning){
  if(!role)return reply({error:'请重新登录。'},401);
  const now=Date.now(),today=day(now),method=req.method;
  const who=role==='words'?'david':role,other=who==='david'?'lynn':'david';
  const error=(error,status=400)=>reply({error},status);
  let d={};
  if(method==='POST'){
    if(Number(req.headers.get('Content-Length'))>4096)return error('文字太长了。');
    try{const t=await req.text();if(t.length>2048)return error('文字太长了。');d=JSON.parse(t);}
    catch{return error('请检查内容。');}
    if(!d||typeof d!=='object')return error('请检查内容。');
  }
  if(url.pathname==='/universe/days'){
    if(role==='words')return error('请从房间进入。',403);
    if(method==='POST'){
      if(typeof d.share!=='boolean')return error('请确认分享范围。');
      if(d.share)await db.prepare('INSERT OR IGNORE INTO day_sharing(who,since_day) VALUES(?,?)').bind(who,today).run();
      else await db.prepare('DELETE FROM day_sharing WHERE who=?').bind(who).run();
      return reply({ok:true});
    }
    if(method!=='GET')return error('方法不支持。',405);
    const date=url.searchParams.get('date')||day(now-86400000);
    if(!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||day(Date.parse(date))!==date||date>=today)return error('请选择北京今天以前的日期。');
    const prefs=new Map((await db.prepare('SELECT who,since_day FROM day_sharing').all()).results.map(r=>[r.who,r.since_day]));
    const counts={};
    await Promise.all([who,other].map(async id=>{
      if(id===other&&(!prefs.has(id)||prefs.get(id)>date))return;
      counts[id]=(await learning(id,date)).reading;
    }));
    // Only the opening instant, never the title, item identifier, body or files.
    const pending=(await db.prepare("SELECT delivery FROM universe_items WHERE kind='comet' AND deleted=0 AND audience=? AND delivery>? AND agreed=1 AND json_extract(style,'$.capsule')=1 ORDER BY delivery LIMIT 24").bind(who,now).all()).results.map(r=>r.delivery);
    return reply({date,counts,pending,since:prefs.get(who)||null,now});
  }
  if(method==='GET'&&role==='david'){
    const stage=url.searchParams.get('stage');
    if(['todo','review','done'].includes(stage)){
      const page=Math.max(0,Math.min(10000,parseInt(url.searchParams.get('page'),10)||0));
      const condition=stage==='done'?'r.resolved>0':'r.resolved=0 AND q.id IS '+(stage==='review'?'NOT ':'')+'NULL';
      const rows=await db.prepare('SELECT r.* FROM word_reports r LEFT JOIN report_review q ON q.id=r.id WHERE '+condition+' ORDER BY r.created DESC,r.id LIMIT 31 OFFSET ?').bind(page*30).all();
      return reply({rows:rows.results.slice(0,30),more:rows.results.length>30});
    }
    const closed=url.searchParams.get('closed')==='1';
    const page=Math.max(0,Math.min(10000,Number.parseInt(url.searchParams.get('page'),10)||0));
    const rows=await db.prepare('SELECT * FROM word_reports WHERE resolved '+(closed?'>0':'=0')+' ORDER BY created DESC,id LIMIT 31 OFFSET ?').bind(page*30).all();
    return reply({rows:rows.results.slice(0,30),more:rows.results.length>30});
  }
  if(method!=='POST')return error('仅 Care 可以查看。',403);
  if(Array.isArray(d.ids)){
    if(role!=='david')return error('仅 Care 可以处理。',403);
    const ids=[...new Set(d.ids)];
    if(!['todo','review','done'].includes(d.stage)||!ids.length||ids.length>30||!ids.every(id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)))return error('请检查选择。');
    const keys=ids.map(()=>'?').join(',');
    const update=db.prepare('UPDATE word_reports SET resolved=? WHERE id IN ('+keys+')').bind(d.stage==='done'?now:0,...ids);
    const queue=d.stage==='review'
      ?db.prepare('INSERT OR REPLACE INTO report_review(id,reviewed) SELECT id,? FROM word_reports WHERE id IN ('+keys+')').bind(now,...ids)
      :db.prepare('DELETE FROM report_review WHERE id IN ('+keys+')').bind(...ids);
    const [result]=await db.batch([update,queue]);
    return reply({ok:true,changed:result.meta.changes});
  }
  if(typeof d.id!=='string'||!/^[a-f0-9-]{36}$/.test(d.id))return error('缺少反馈编号。');
  if(typeof d.resolve==='boolean'){
    if(role!=='david')return error('仅 Care 可以处理。',403);
    const r=await db.prepare('UPDATE word_reports SET resolved=? WHERE id=?').bind(d.resolve?now:0,d.id).run();
    return r.meta.changes?reply({ok:true}):error('反馈已不存在。',404);
  }
  if(!(role==='words'?['词序阅读','词序听力']:role==='lynn'?['四级','小窝听力']:[]).includes(d.book))return error('请从对应词卡提交。',403);
  if(!reasons.includes(d.reason)||!['ref','word','note','playback'].every(k=>typeof d[k]==='string'&&d[k].length<={ref:100,word:200,note:300,playback:96}[k])||!d.word.trim()||!d.ref.trim())return error('请检查词条和反馈内容。');
  const r=await db.prepare('INSERT OR IGNORE INTO word_reports(id,author,book,ref,word,reason,note,playback,created) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM word_reports WHERE author=? AND created>?)<30')
    .bind(d.id,who,d.book,d.ref,d.word,d.reason,d.note,d.playback,now,who,now-60000).run();
  if(!r.meta.changes){
    const prev=await db.prepare('SELECT * FROM word_reports WHERE id=? AND author=?').bind(d.id,who).first();
    if(!prev)return error('提交过快，请稍后重试。',429);
    if(['book','ref','word','note','reason'].some(k=>prev[k]!==d[k]))return error('这条反馈已提交，请重新打开。',409);
  }
  return reply({ok:true});
}
