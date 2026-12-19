#!/usr/bin/env node
import {readFile, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {meteorDrawing,parseDrawing} from '../board-drawing.mjs';

const origin = 'https://lynn-words-sync.lynn-words-work.workers.dev';
const collections = new Set(['messages','board','lynn-moods','david-moods','photos','photo-notes','wishes','glass-marks','exhibits']);
const stats = new Set(['all','status','learning','milestones','checkins']);
const kinds = new Set(['note','mood','letter']);
const requestIdFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const help = `小词窝私人 CLI
  list
  read <内容分类> [before]
  export <内容分类|all> <新文件.json>
  photo <照片编号> <新文件>
  stats [分类]
  draw meteor <新画稿.json>
  draw from <自定义画稿.json> <新画稿.json>
  mood|letter|note <文本文件> [重试 UUID]

读取使用 AI_CONTENT_TOKEN（统计使用 AI_READ_TOKEN）。
写草稿使用 LYNN_DRAFT_TOKEN，不能发布或删除。`;

export async function run(args, {env=process.env, fetcher=fetch, read=readFile, save=writeFile, out=console.log}={}) {
  const [cmd,...tail] = args;
  const numeric = value => /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(Number(value));
  const output = value => out(JSON.stringify(value,null,2));
  const auth = (path, envName, options={}) => {
    const key=env[envName];
    if (!/^[a-f0-9]{64}$/.test(key||'') || key.length!==64) throw new Error('请在本机安全配置 '+envName+'。');
    return fetcher(origin+path,{...options,redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{...options.headers,Authorization:'Bearer '+key}});
  };
  const json = async (path,key,options) => {
    const r=await auth(path,key,options);
    if (!r.ok) throw new Error('接口未确认（HTTP '+r.status+'）。');
    return r.json();
  };
  const content = (path='') => json('/ai/v1/content'+path,'AI_CONTENT_TOKEN');
  const page = (collection, before) => {
    if (!collections.has(collection) || (before!==undefined && !numeric(before))) throw new Error('内容分类或分页位置不正确。');
    return content('/'+collection+'?limit=50'+(before?'&before='+before:''));
  };
  const currentBoard = events => {
    const removed = new Set(events.filter(e=>e.kind==='erase').map(e=>{
      const target=typeof e.data==='string'?{author:e.author,id:e.data}:e.data;
      return JSON.stringify([target?.author,target?.id]);
    }));
    return events.filter(e=>['note','stroke'].includes(e.kind)&&!removed.has(JSON.stringify([e.author,e.eventId])));
  };
  const getAll = async section => {
    const entries=[];
    let before;
    for(let n=0;n<100;n++){
      const response=await page(section,before);
      if(response.section!==section || !Array.isArray(response.entries)) throw new Error('未收到有效的分页结果。');
      entries.push(...response.entries);
      if(response.nextBefore===null) return section==='board'?currentBoard(entries):entries;
      if(!numeric(response.nextBefore)||(before&&Number(response.nextBefore)>=Number(before))) break;
      before=String(response.nextBefore);
    }
    throw new Error('无法安全完成分页；请改用 read 检查。');
  };
  const writeNew = (file, bytes) => save(file,bytes,{flag:'wx',mode:0o600});
  if (!cmd || cmd==='help' || cmd==='--help') return out(help);
  if (cmd==='draw') {
    let drawing,file;
    if(tail[0]==='meteor'&&tail.length===2){drawing=meteorDrawing();file=tail[1];}
    else if(tail[0]==='from'&&tail.length===3){drawing=parseDrawing(await read(tail[1],'utf8'));file=tail[2];}
    else throw new Error('用法：draw meteor <新文件.json> 或 draw from <原文件.json> <新文件.json>');
    await writeNew(file,JSON.stringify(drawing)+'\n');
    return output({status:'local-preview',strokes:drawing.strokes.length,file});
  }
  if (cmd==='list' && !tail.length) return output(await content());
  if (cmd==='read' && tail[0]==='board' && tail.length===1) return output({section:'board',entries:await getAll('board')});
  if (cmd==='read' && tail[0]!=='board' && tail.length>=1 && tail.length<=2) return output(await page(...tail));
  if (cmd==='stats' && tail.length<=1) {
    const section=tail[0]||'all';
    if(!stats.has(section)) throw new Error('未知统计分类。');
    return output(await json('/ai/v1/context?section='+section,'AI_READ_TOKEN'));
  }
  if (cmd==='export' && tail.length===2) {
    const [category,file]=tail;
    if(category!=='all'&&!collections.has(category)) throw new Error('未知内容分类。');
    const result={exportedAt:new Date().toISOString(),collections:{}};
    for(const section of category==='all'?collections:[category])result.collections[section]=await getAll(section);
    await writeNew(file,JSON.stringify(result,null,2)+'\n');
    return output({status:'exported',counts:Object.fromEntries(Object.entries(result.collections).map(([k,v])=>[k,v.length]))});
  }
  if (cmd==='photo' && tail.length===2 && numeric(tail[0])) {
    const response=await auth('/ai/v1/content/photos/'+tail[0],'AI_CONTENT_TOKEN');
    if (!response.ok || !['image/jpeg','image/png','image/webp'].includes(response.headers.get('content-type'))) throw new Error('未读取到照片（HTTP '+response.status+'）。');
    await writeNew(tail[1],Buffer.from(await response.arrayBuffer()));
    return output({status:'exported',photoId:tail[0]});
  }
  if (kinds.has(cmd) && tail.length>=1 && tail.length<=2) {
    const [file,requestId=randomUUID()]=tail;
    if(!requestIdFormat.test(requestId)) throw new Error('重试编号必须为 UUID v4。');
    const source=await read(file,'utf8');
    if(!source.trim()||[...source].length>3000) throw new Error('草稿必须是 1–3000 字。');
    try {
      const record=await json('/ai/v1/drafts','LYNN_DRAFT_TOKEN',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:cmd,text:source,requestId})
      });
      if(record.status!=='draft'||record.id!==requestId||!Number.isSafeInteger(record.createdAt)) throw new Error('返回的草稿回执无效。');
      const day=new Date(record.createdAt+28800000).toISOString().slice(0,10);
      return output({id:record.id,status:'draft',day});
    } catch(error) {
      throw new Error(error.message+' 如需重试，请沿用编号 '+requestId+'。');
    }
  }
  throw new Error(help);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  run(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
