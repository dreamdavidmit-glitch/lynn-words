import {cleanFoodVisual,foods} from '../../kitchen-food.js';

const path='/room/kitchen-mail', key=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const dishes=new Set(['tomato-noodles','kitchen-soup','kitchen-fry']), allowedFood=new Set(foods);
const utf8=new TextEncoder(), limit=96*1024;
const clean=(value,max)=>typeof value==='string'?[...value.trim()].slice(0,max).join(''):'';
async function boundedJSON(request){
  if(!/^application\/json\b/i.test(request.headers.get('Content-Type')||'')||!request.body)throw Error('invalid');
  if(Number(request.headers.get('Content-Length')||0)>limit)throw new RangeError();
  const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
  let length=0,result='';
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if((length+=value.byteLength)>limit){await reader.cancel().catch(()=>{});throw new RangeError();}
      result+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(result+decoder.decode());
  }finally{reader.releaseLock();}
}
const shape=row=>row?{id:row.request_id,sender:row.sender,createdAt:row.created_at,takenAt:row.taken_at,...JSON.parse(row.packet)}:null;
const fields='sender,request_id,packet,created_at,taken_at';

export async function kitchenMail(request,env,actor,reply){
  const url=new URL(request.url),p=url.pathname;
  if(env.KITCHEN_SHARED_ENABLED!=='1')return reply({error:'共用餐桌暂未开放。'},404);
  if(actor!=='lynn'&&actor!=='david')return reply({error:'请用 Lynn 或 David 的账户登录。'},401);
  if(url.search)return reply({error:'餐桌不接受身份或其他网址参数。'},400);
  const other=actor==='lynn'?'david':'lynn';
  const find=(sender,id)=>env.DB.prepare('SELECT '+fields+' FROM room_kitchen_mail WHERE sender=? AND request_id=?').bind(sender,id);
  if(p===path&&request.method==='GET'){
    const latest=who=>env.DB.prepare('SELECT '+fields+' FROM room_kitchen_mail WHERE sender=? ORDER BY (taken_at IS NULL) DESC, created_at DESC, request_id DESC LIMIT 1').bind(who).first();
    const [mine,incoming]=await Promise.all([latest(actor),latest(other)]);
    return reply({available:true,mine:shape(mine),incoming:shape(incoming)});
  }
  if(p===path&&request.method==='POST'){
    let b;
    try{b=await boundedJSON(request);}catch(e){return reply({error:e instanceof RangeError?'菜品细节太大，无法发送。':'留餐数据格式不正确。'},e instanceof RangeError?413:400);}
    const names=new Set(['requestId','dish','title','note','food','visual']);
    if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!names.has(k))||
      typeof b.requestId!=='string'||!key.test(b.requestId)||!dishes.has(b.dish)||typeof b.title!=='string'||typeof b.note!=='string'||
      !Array.isArray(b.food)||b.food.length===0||b.food.length>foods.length||!b.food.every(id=>allowedFood.has(id)))
      return reply({error:'请从已上桌的菜品发起留餐。'},400);
    const food=[...new Set(b.food)],visual=cleanFoodVisual(b.visual);
    if(visual)visual.cuts=visual.cuts.filter(part=>food.includes(part.kind));
    const packet=JSON.stringify({dish:b.dish,title:clean(b.title,72),note:clean(b.note,240),food,visual});
    if(utf8.encode(packet).length>limit)return reply({error:'菜品细节太大，无法发送。'},413);
    const id=b.requestId.toLowerCase(),now=new Date().toISOString();
    const ops=[
      env.DB.prepare('INSERT OR IGNORE INTO room_kitchen_mail(sender,request_id,packet,created_at) VALUES(?,?,?,?)').bind(actor,id,packet,now),
      find(actor,id)
    ];
    const [write,read]=await env.DB.batch(ops);
    const row=read.results?.[0];
    if(!row)return reply({error:'上一份还在桌上，等对方领取后再送。'},409);
    if(row.packet!==packet)return reply({error:'这条发送编号已经用于另一份菜。'},409);
    return reply({serving:shape(row)},Number(write.meta?.changes)>0?201:200);
  }
  const take=p.match(/^\/room\/kitchen-mail\/([a-f0-9-]+)\/take$/i);
  if(take&&request.method==='POST'&&key.test(take[1])){
    const id=take[1].toLowerCase();
    const changed=env.DB.prepare('UPDATE room_kitchen_mail SET taken_at=? WHERE sender=? AND request_id=? AND taken_at IS NULL').bind(new Date().toISOString(),other,id);
    const [write,read]=await env.DB.batch([changed,find(other,id)]);
    const row=read.results?.[0];
    if(!row)return reply({error:'这份留餐不存在或不属于你。'},404);
    return reply({serving:shape(row),alreadyTaken:!Number(write.meta?.changes)});
  }
  return reply({error:'餐桌操作不存在。'},404);
}
