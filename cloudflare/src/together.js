import {diary} from './diary.js';
import {paired} from './paired.js';
// Only deliberate two-person actions. Never infer a role from a request field.
const hour=3600000, day=24*hour;
const validId=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const text=(s,max,empty=false)=>typeof s==='string'&&s.length<=max&&(empty||!!s.trim());
const pageOf=url=>Math.min(10000,Math.max(0,parseInt(url.searchParams.get('page'),10)||0));

let station;
export async function beijingWeather(now,get=fetch){
  if(station&&now>=station.at&&now-station.at<600000)return station;
  const response=await get('https://api.open-meteo.com/v1/forecast?latitude=39.90&longitude=116.40&current=temperature_2m,weather_code&timeformat=unixtime',
    {signal:AbortSignal.timeout(5500),cf:{cacheEverything:true,cacheTtl:600}});
  if(!response.ok)throw Error('station');
  const {current:c}=await response.json();
  if(!Number.isFinite(c?.temperature_2m)||!Number.isInteger(c.weather_code)||!Number.isFinite(c.time)||Math.abs(c.time*1000-now)>hour)throw Error('station');
  return station={at:now,observed:c.time*1000,celsius:c.temperature_2m,code:c.weather_code};
}

async function moments(db,now){
  const start=Math.floor((now+8*hour)/day)*day-8*hour;
  const from=new Date(start).toISOString(),until=new Date(now).toISOString();
  // D1 accepts at most five terms per compound SELECT. Keep both groups in one
  // batch with the keepsakes, then take the latest 24 across both timestamp formats.
  const [shared,room,total]=await db.batch([
    db.prepare(`SELECT 'word' AS kind,sender,created AS at FROM gift_words WHERE created BETWEEN ? AND ?
    UNION ALL SELECT 'joined',CASE sender WHEN 'lynn' THEN 'david' ELSE 'lynn' END,joined FROM twin_letters WHERE joined BETWEEN ? AND ?
    UNION ALL SELECT 'invite',sender,created FROM twin_letters WHERE created BETWEEN ? AND ?
    UNION ALL SELECT 'twin',sender,opens FROM twin_letters WHERE joined IS NOT NULL AND opens BETWEEN ? AND ?
    ORDER BY at DESC LIMIT 24`).bind(start,now,start,now,start,now,start,now),
    db.prepare(`SELECT 'meal' AS kind,sender,CAST(strftime('%s',created_at) AS INTEGER)*1000 AS at FROM room_kitchen_mail WHERE created_at BETWEEN ? AND ?
    UNION ALL SELECT 'photo',owner,CAST(strftime('%s',created_at) AS INTEGER)*1000 FROM room_photos WHERE wall_slot BETWEEN 0 AND 11 AND created_at BETWEEN ? AND ?
    ORDER BY at DESC LIMIT 24`).bind(from,until,from,until),
    db.prepare(`SELECT EXISTS(SELECT 1 FROM gift_words) AS book,
    EXISTS(SELECT 1 FROM twin_letters WHERE joined IS NOT NULL AND opens<=?) AS twins,
    EXISTS(SELECT 1 FROM room_kitchen_mail WHERE taken_at IS NOT NULL) AS meal,
    EXISTS(SELECT 1 FROM room_photos WHERE wall_slot BETWEEN 0 AND 11) AS photo`).bind(now)
  ]);
  const events=shared.results.concat(room.results).filter(e=>e.at>=start&&e.at<=now)
    .sort((a,b)=>b.at-a.at).slice(0,24);
  return {events,souvenirs:total.results[0]};
}

export async function together(req,db,url,role,reply,configured=false){
  const now=Date.now(),view=url.searchParams.get('view'),who=role==='words'?'david':role;
  const fail=(error,status=400)=>reply({error},status);
  if(!['lynn','david'].includes(who))return fail('请先登录。',401);
  if(role==='words'&&view!=='words')return fail('请从关心面板进入。',403);
  const page=pageOf(url);
  const ok=(o={})=>reply({ok:true,...o,now,who});
  const list=(r,extra={})=>ok({rows:r.results.slice(0,16),page,more:r.results.length>16,...extra});
  if(view==='diary')return diary(req,db,url,who,now,ok,fail,configured);
  if(view==='paired')return paired(req,db,url,who,now,page,ok,fail);
  if(req.method==='GET'){
    if(view==='today'){
      const result=await moments(db,now);
      const glass=await db.prepare(`SELECT created,opens,david_seal,lynn_seal,reveal,theme FROM paired_capsules
        WHERE (david_seal IS NOT NULL OR lynn_seal IS NOT NULL)
        AND (opens>? OR (david_seal IS NOT NULL AND lynn_seal IS NOT NULL))
        ORDER BY created DESC,id LIMIT 1`).bind(now).first();
      if(glass){result.souvenirs.twins=1;result.souvenirs.glass={...glass,now};}
      return ok(result);
    }
    if(view==='star'){
      const star=await db.prepare(`WITH latest AS (
        SELECT id,opens,created FROM twin_letters WHERE joined IS NOT NULL AND opens<=?
        ORDER BY opens DESC,id LIMIT 1)
        SELECT id,opens,(SELECT count(*) FROM twin_letters AS t WHERE t.created>latest.created
          OR (t.created=latest.created AND t.id<latest.id)) AS ahead FROM latest`).bind(now).first();
      return ok({star:star?{id:star.id,opens:star.opens,page:Math.floor(star.ahead/16)}:null});
    }
    if(view==='weather'){
      try{return ok({weather:await beijingWeather(now)});}
      catch{return fail('气象站暂时未更新，保留当前窗景。',503);}
    }
    if(view==='words'){
      const [items,fixes]=await Promise.all([
        db.prepare('SELECT id,sender,word,meaning,note,created,answer,answered,'+who+'_star AS starred FROM gift_words ORDER BY created DESC,id LIMIT 17 OFFSET ?').bind(page*16).all(),
        db.prepare('SELECT word,reason,resolved FROM word_reports WHERE author=? AND resolved>0 ORDER BY resolved DESC LIMIT 5').bind(who).all()
      ]);
      return list(items,{fixes:fixes.results});
    }
    // Redact at the query boundary, including the author's own letter.
    if(view==='twins')return list(await db.prepare(`SELECT id,sender,created,opens,joined,
      CASE WHEN opens<=? THEN first_letter END AS first_letter,
      CASE WHEN opens<=? THEN second_letter END AS second_letter
      FROM twin_letters ORDER BY created DESC,id LIMIT 17 OFFSET ?`).bind(now,now,page*16).all());
    return fail('未知的栏目。',404);
  }
  if(req.method!=='POST')return fail('不支持此操作。',405);
  let d;
  try{
    if(Number(req.headers.get('Content-Length'))>(view==='twins'?900000:18000))return fail('内容超过存储容量。',413);
    const raw=await req.text();if(view==='twins'?new TextEncoder().encode(raw).length>900000:raw.length>8000)return fail('内容太长。');
    d=JSON.parse(raw);
  }catch{return fail('请检查内容。');}
  if(!validId(d?.id))return fail('请重新打开。');
  const conflict=()=>fail('状态已变化，请重新打开查看。',409);
  if(view==='words'){
    if(d.action==='star'&&typeof d.value==='boolean'){
      const r=await db.prepare('UPDATE gift_words SET '+who+'_star=? WHERE id=?').bind(+d.value,d.id).run();
      return r.meta.changes?ok():conflict();
    }
    if(d.action==='gift'&&text(d.word,200)&&text(d.meaning,500,true)&&text(d.note,300,true)){
      const r=await db.prepare(`INSERT OR IGNORE INTO gift_words(id,sender,word,meaning,note,created)
        SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM gift_words WHERE sender=? AND created>?)<30`)
        .bind(d.id,who,d.word,d.meaning,d.note,now,who,now-60000).run();
      if(r.meta.changes)return ok();
      const prev=await db.prepare('SELECT id FROM gift_words WHERE id=? AND sender=? AND word=? AND meaning=? AND note=?').bind(d.id,who,d.word,d.meaning,d.note).first();
      return prev?ok():fail('发送太快或内容已变，请先查看收藏夹。',409);
    }
    if(d.action==='answer'&&text(d.note,300)){
      const r=await db.prepare('UPDATE gift_words SET answer=?,answered=? WHERE id=? AND sender<>? AND answer IS NULL').bind(d.note,now,d.id,who).run();
      return r.meta.changes?ok():conflict();
    }
  }
  if(view==='twins'&&typeof d.body==='string'&&d.body.trim()){
    if(d.action==='seal'&&Number.isSafeInteger(d.opens)){
      if(d.opens<now+60000||d.opens>now+3653*day)return fail('请选一分钟后、十年以内的北京时间。');
      const r=await db.prepare(`INSERT OR IGNORE INTO twin_letters(id,sender,created,opens,first_letter)
        SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM twin_letters WHERE sender=? AND created>?)<20`)
        .bind(d.id,who,now,d.opens,d.body,who,now-day).run();
      if(r.meta.changes)return ok();
      return await db.prepare('SELECT id FROM twin_letters WHERE sender=? AND id=? AND first_letter=? AND opens=?').bind(who,d.id,d.body,d.opens).first()?ok():fail('今天已写满或已封存，先看看信箱吧。',409);
    }
    if(d.action==='join'){
      const r=await db.prepare('UPDATE twin_letters SET second_letter=?,joined=? WHERE id=? AND sender<>? AND opens>? AND joined IS NULL').bind(d.body,now,d.id,who,now).run();
      return r.meta.changes?ok():conflict();
    }
  }
  return fail('请检查字数、时间和操作。');
}
