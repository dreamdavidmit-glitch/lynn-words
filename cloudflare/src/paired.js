// Column identifiers below are selected only by the authenticated account.
export async function paired(req,db,url,who,now,page,ok,fail){
  if(!['lynn','david'].includes(who))return fail('请先登录。',401);
  const other=who==='lynn'?'david':'lynn';
  // Only a server-issued window pinned to the caller's exact original seal can
  // allow an edit. The partner resealing must not consume the caller's turn.
  const windowEnd=`(SELECT min(w.ends_at, paired_capsules.opens)
    FROM paired_rewrite_windows w
    WHERE w.capsule_id=paired_capsules.id AND w.author='${who}'
      AND w.sealed_at=paired_capsules.${who}_seal AND w.sealed_rev=paired_capsules.${who}_rev
      AND paired_capsules.accepted IS NOT NULL AND paired_capsules.declined IS NULL
      AND paired_capsules.reveal IS NULL AND paired_capsules.${other}_seal IS NOT NULL
      AND w.starts_at<=? AND min(w.ends_at,paired_capsules.opens)>max(?,unixepoch()*1000))`;
  // An administrator can grant a single revision with no deadline. A grant
  // cannot follow the next seal. No client-supplied author selects a column.
  const pending=author=>`EXISTS(SELECT 1 FROM paired_reseal_grants g
    WHERE g.capsule_id=paired_capsules.id AND g.author='${author}'
      AND g.revoked_at IS NULL AND g.sealed_rev=paired_capsules.${author}_rev
      AND g.sealed_at=paired_capsules.${author}_seal
      AND paired_capsules.accepted IS NOT NULL AND paired_capsules.declined IS NULL
      AND paired_capsules.reveal IS NULL
      AND paired_capsules.lynn_seal IS NOT NULL AND paired_capsules.david_seal IS NOT NULL)`;
  const mine=pending(who),theirs=pending(other);
  const flags=`${mine} AS rewrite_once,${theirs} AS partner_rewrite_once`;
  const eligible=`(${windowEnd} IS NOT NULL OR ${mine})`;
  const meta=`id,sender,title,invitation,theme,created,opens,accepted,declined,david_seal,lynn_seal,david_ready,lynn_ready,reveal,${windowEnd} AS edit_until,${flags}`;
  const valid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
  const text=v=>typeof v==='string';
  const conflict=()=>fail('状态已变化，请返回胶囊重新查看。',409);
  if(req.method==='GET'){
    const id=url.searchParams.get('id');
    if(url.searchParams.get('alerts')==='1'){
      // One snapshot. Keep ordinary opening events suppressed while either
      // author is editing. Opted-in clients get only their own pending ids.
      const {results}=await db.prepare(`SELECT id,sender,accepted,opens,david_seal,lynn_seal,
        CASE WHEN ${mine} THEN 1 WHEN ${theirs} THEN 2 ELSE 0 END AS editing
        FROM paired_capsules WHERE declined IS NULL AND reveal IS NULL
        AND (opens>? OR (david_seal IS NOT NULL AND lynn_seal IS NOT NULL))
        AND (sender<>? OR accepted IS NOT NULL) ORDER BY created DESC,id`).bind(now,who).all();
      const alerts=[],rewrites=[];
      for(const {editing,...event} of results){
        if(editing===1)rewrites.push(event.id);
        else if(editing===0)alerts.push(event);
      }
      return ok(url.searchParams.get('rewrites')==='1'?{alerts,rewrites}:{alerts});
    }
    if(!id){
      const {results}=await db.prepare('SELECT '+meta+' FROM paired_capsules ORDER BY created DESC,id LIMIT 17 OFFSET ?').bind(now,now,page*16).all();
      return ok({page,rows:results.slice(0,16),more:results.length>16});
    }
    if(!valid(id))return fail('胶囊编号不正确。');
    if(url.searchParams.get('status')==='1'){
      const row=await db.prepare('SELECT '+meta+' FROM paired_capsules WHERE id=?').bind(now,now,id).first();
      return row?ok({row}):fail('未找到这颗胶囊。',404);
    }
    // No letter in list/status/ordinary detail. Only an explicit, authenticated
    // edit request can retrieve the caller's own copy before joint opening.
    if(url.searchParams.get('edit')==='1'){
      const row=await db.prepare(`SELECT id,${who}_rev AS rev,${who}_letter AS draft,${windowEnd} AS edit_until,${mine} AS rewrite_once
        FROM paired_capsules WHERE id=? AND ${eligible}`).bind(now,now,id,now,now).first();
      return row?ok({row}):conflict();
    }
    const row=await db.prepare(`SELECT ${meta},${who}_rev AS rev,
      CASE WHEN ${who}_seal IS NULL THEN ${who}_letter END AS draft,
      CASE WHEN reveal<=? THEN david_letter END AS david,
      CASE WHEN reveal<=? THEN lynn_letter END AS lynn,david_reply,lynn_reply
      FROM paired_capsules WHERE id=?`).bind(now,now,now,now,id).first();
    return row?ok({row}):fail('未找到这颗胶囊。',404);
  }
  if(req.method!=='POST')return fail('操作不支持。',405);
  let d;
  try{
    if(Number(req.headers.get('content-length'))>390000)return fail('整份内容超过存储容量，请先复制保存文字，或移除照片再试。',413);
    const raw=await req.text();
    if(new TextEncoder().encode(raw).byteLength>390000)return fail('整份内容超过存储容量，请先复制保存文字，或移除照片再试。',413);
    d=JSON.parse(raw);
  }catch{return fail('请检查输入。');}
  if(!valid(d?.id))return fail('请重新打开胶囊。');
  const run=async(sql,...args)=>(await db.prepare(sql).bind(...args).run()).meta.changes?ok():conflict();
  const id=d.id;
  if(d.action==='invite'){
    if(!text(d.title)||!d.title.trim()||!text(d.note)||!['iris','dusk','sea'].includes(d.theme))return fail('请检查标题和邀请语。');
    if(!Number.isSafeInteger(d.opens)||d.opens<now+60000||d.opens>now+3653*86400000)return fail('请选一分钟后、十年内的北京时间。');
    return run(`INSERT OR IGNORE INTO paired_capsules(id,sender,title,invitation,theme,created,opens)
      SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM paired_capsules WHERE sender=? AND created>?)<20`,
      id,who,d.title,d.note,d.theme,now,d.opens,who,now-86400000);
  }
  if(d.action==='accept'||d.action==='decline')
    return run(`UPDATE paired_capsules SET ${d.action==='accept'?'accepted':'declined'}=? WHERE id=? AND sender<>? AND opens>? AND accepted IS NULL AND declined IS NULL`,now,id,who,now);
  if(d.action==='draft'||d.action==='seal'||d.action==='reseal'){
    const {body,mood,photo}=d;
    if(!text(body)||!text(mood)||!text(photo)||photo.length>180000||!Number.isSafeInteger(d.rev)||
      (photo&&!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(photo))||
      (d.action!=='draft'&&!body.trim()))return fail('请填写信件，并检查照片格式和大小。');
    if(d.action==='reseal'){
      // Bind to the editor's original session identity too, never use it to
      // choose a column. Recheck the clock after reading a possibly slow body.
      if(d.author!==who)return conflict();
      const at=Date.now();
      return run(`UPDATE paired_capsules SET ${who}_letter=?,${who}_rev=${who}_rev+1,${who}_seal=?
        WHERE id=? AND ${who}_rev=? AND ${eligible}`,
        JSON.stringify({body,mood,photo}),at,id,d.rev,at,at);
    }
    return run(`UPDATE paired_capsules SET ${who}_letter=?,${who}_rev=${who}_rev+1,${who}_seal=?
      WHERE id=? AND accepted IS NOT NULL AND ${who}_rev=? AND ${who}_seal IS NULL AND opens>?`,
      JSON.stringify({body,mood,photo}),d.action==='seal'?now:null,id,d.rev,now);
  }
  if(d.action==='ready'){
    // A short readiness lease prevents yesterday's click from unlocking today's letter.
    return run(`UPDATE paired_capsules SET ${who}_ready=?,
      reveal=CASE WHEN ${other}_ready>? THEN ? END
      WHERE id=? AND opens<=? AND david_seal IS NOT NULL AND lynn_seal IS NOT NULL AND reveal IS NULL
        AND NOT ${mine} AND NOT ${theirs}`,
      now+60000,now,now+4000,id,now);
  }
  if(d.action==='reply'&&text(d.body)&&d.body.trim())
    return run(`UPDATE paired_capsules SET ${who}_reply=? WHERE id=? AND reveal<=? AND ${who}_reply IS NULL`,d.body,id,now);
  return fail('请检查内容。');
}
