// Node-only, offline regression tests. No credentials, local profile or production bindings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atMonth,clashes,envelope,hasDuplicate,monthCells,previewImport,stats,today} from '../scholar/plan.js';
import {dashboard} from '../scholar/ui.js';
import {validate,previewLessons} from '../scholar/forms.js';
import {combineFacts,makeUniversities,researchURL,schoolFrom,subjects,subjectResult} from '../scholar/university.js';
import {schoolFacts} from '../cloudflare/src/scholar-facts.js';
import {lookupQS,subjectIndex} from '../cloudflare/src/scholar-qs.js';

const read = name => JSON.parse(readFileSync(new URL('../scholar/'+name+'.json',import.meta.url),'utf8'));
const directory=read('schools');
const state={version:8,items:[],trash:[]};
const lesson = {title:'A 课',kind:'course',date:'2028-02-29',start:'08:10',end:'09:00',location:'C2'};
const base = {id:'owner-example',title:'大学',kind:'university',schoolId:'example',major:'Computing'};
const qs = (year,rank) => ({rank,year,url:'https://example.invalid/school'});
const ask = async (query,method='GET') => {
  const url=new URL('https://example.invalid/scholar/rank?'+query);
  return schoolFacts(new Request(url,{method}),url,(data,status)=>({data,status}));
};

test('local calendar uses Beijing midnight, Monday-first weeks and stable end-of-month math',()=>{
  assert.equal(today(Date.parse('2026-12-31T15:59:59.999Z')),'2026-12-31');
  assert.equal(today(Date.parse('2026-12-31T16:00:00Z')),'2027-01-01');
  assert.equal(atMonth('2028-01-31',1),'2028-02-29');
  assert.equal(atMonth('2027-01-31',1),'2027-02-28');
  assert.equal(atMonth('2027-01-01',-1),'2026-12-01');
  for(const d of ['2027-01-31','2028-02-29','2027-08-01']){
    const all=monthCells(d);
    assert.equal(new Date(all[0]).getUTCDay(),1);
    assert.equal(new Date(all.at(-1)).getUTCDay(),0);
    assert.equal(all.length%7,0);
    assert(all.includes(d));assert.equal(new Set(all).size,all.length);
  }
});

test('planned vs remaining, category progress, achievements and scores do not bleed across types',()=>{
  const items=[{...lesson,kind:'project',progress:40,result:'   '},{...lesson,kind:'project',status:'done',result:'poster'},
    {...lesson,kind:'competition',progress:10},{...lesson,kind:'exam',score:'7.5',target:'8.0'},
    {...lesson,kind:'project',progress:'',title:'<draft>'}];
  assert.deepEqual(stats(items,'project'),{total:3,done:1,results:1,mean:47});
  assert.deepEqual(stats(items,'competition'),{total:1,done:0,results:0,mean:10});
  assert.deepEqual(stats(items,'enrichment'),{total:0,done:0,results:0,mean:0});
  const html=dashboard({owner:false,board:{items},day:lesson.date});
  assert.match(html,/还剩 4 项/);assert.match(html,/7\.5/);assert.match(html,/8\.0/);
  assert.match(html,/&lt;draft&gt;/);assert.doesNotMatch(html,/<draft>|data-act="(?:toggle|import|add)"/);
});

test('same day intersections include nesting, not touching ends or different days',()=>{
  const inner={...lesson,start:'08:15',end:'08:25'};
  const inside={...lesson,start:'08:35',end:'09:00'};
  const edge={...lesson,start:'09:00',end:'09:20'};
  const next={...inner,date:'2028-03-01'};
  assert.deepEqual(clashes([inner,inside,next,lesson,edge]),new Set([lesson,inner,inside]));
});

test('preview resolves spacing, shows both room and note versions, no automatic replacement',()=>{
  const incoming={...lesson,title:'Ａ　 课 ',location:'B3',notes:'<img src=x>'};
  const p=previewImport([lesson],[incoming,lesson]);
  assert.equal(p.accepted.length,0);assert.equal(p.duplicate,2);
  assert.deepEqual(p.changed,[{old:lesson,incoming}]);
  const view=previewLessons({...state,items:[lesson]},{items:[incoming],warnings:[],skipped:0});
  assert.deepEqual(view.accepted,[]);
  assert.match(view.html,/C2/);assert.match(view.html,/B3/);
  assert.match(view.html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(view.html,/<img |type="submit"/);
  assert.equal(lesson.location,'C2');
});

test('incomplete imports need confirmation and capacity failure never offers a submit button',()=>{
  const review=previewLessons(state,{items:[lesson],warnings:['<partial>'],skipped:4});
  assert.match(review.html,/<details open>.*&lt;partial&gt;/s);
  assert.match(review.html,/name="confirm" required/);
  const no=previewLessons(state,{items:[],warnings:['文本为空'],skipped:0});
  assert.match(no.html,/<details open>.*文本为空/s);assert.doesNotMatch(no.html,/type="submit"/);
  for (const board of [{...state,trash:Array(4000).fill(lesson)},
    {...state,items:Array(155).fill({...lesson,notes:'山'.repeat(4000)})}]){
    const excess=previewLessons(board,{items:[{...lesson,title:'新课'}],warnings:[],skipped:0});
    assert.equal(excess.accepted.length,0);assert.match(excess.html,/超出规划容量/);
    assert.doesNotMatch(excess.html,/type="submit"/);
  }
});

test('retry operation id is scoped to the old revision and the exact mutation',()=>{
  let i=0;const id=()=>String(++i);
  const changes=[{action:'put',item:lesson}];
  const pending=envelope(state,changes,null,id);
  assert.equal(envelope(state,structuredClone(changes),pending,id),pending);
  assert.notEqual(envelope({...state,version:9},changes,pending,id).opId,pending.opId);
  assert.notEqual(envelope(state,[{action:'delete',id:'key'}],pending,id).opId,pending.opId);
});

test('same school supports different majors; manual ranking pairs require ordered periods',()=>{
  assert(!hasDuplicate([base],{...base,id:'new',major:'Stats'}));
  assert(hasDuplicate([base],{...base,id:'new',major:' computing '}));
  assert.equal(validate({...base,csPeriod:'2024–2024',csRank:'1'},state),'');
  assert(validate({...base,csPeriod:'2024-2023',csRank:'1'},state));
  assert(validate({...base,majorRank:'23'},state));
  assert(validate({...base,csRank:'0',csPeriod:'2024-2025'},state));
  assert.equal(schoolFrom(base,{id:'other',name:'Not this school',url:'https://example.invalid/',qsSlug:'different'}).qsSlug,'');
  assert.equal(schoolFrom({...base,title:'Saved'},{id:base.schoolId,name:'Outside'}).name,'Saved');
});

test('subject choices and their citations agree with the directory — no fill-in ranks',async()=>{
  assert.equal(directory.length,new Set(directory.map(row=>row.id)).size);
  const labels=subjectIndex();
  assert(Object.keys(labels).length>0);
  let count=0;
  for(const [slug,fields] of Object.entries(labels)){
    const hit=directory.filter(d=>d.qsSlug===slug);
    assert.equal(hit.length,1,slug);
    const sheet=await lookupQS(slug);
    assert.deepEqual(sheet.subjects.map(({id,name})=>({id,name})),fields);
    for (const row of sheet.subjects){
      count++;
      assert(subjects[row.id],row.id);
      assert.match(row.url,/^https:\/\//);assert.match(String(row.year),/^20\d{2}$/);
      assert(row.rank&&row.name);
      const html=subjectResult(row);
      assert(html.includes(String(row.rank).replace(/^=/,'')));
      assert.doesNotMatch(html,/#=/);
    }
  }
  assert(count>Object.keys(labels).length);
  assert.deepEqual((await lookupQS('not-an-official-school')).subjects,[]);
  assert.equal(researchURL,'https://csrankings.org/#/index?all&world');
});

test('newer year wins, ties prefer named university over open data and the previous date survives failed refresh',()=>{
  const prior={world:{...qs('2026','42'),source:'校方公布'}};
  const open={world:qs('2027','26'),checkedAt:Date.now()};
  const record=['Q1234',2025,21];
  assert.equal(combineFacts({open,school:{world:qs('2027','=25')}},record,'',prior).world.rank,'=25');
  assert.equal(combineFacts({open,school:{world:qs('2026','36')}},record,'',prior).world.rank,'26');
  const failed=combineFacts({},record,'',prior);
  assert(failed.stale);assert.equal(failed.world.rank,'42');
  assert.equal(combineFacts({}).world,undefined);
});

test('open-lookup cache contains public IDs only; redirects and conflicting affiliations are not promoted',async t=>{
  const old=globalThis.caches,cache=new Map(),called=[];
  globalThis.caches={default:{match:async req=>cache.get(req.url)?.clone(),put:async (req,res)=>{
    assert(!req.headers.get('authorization'));assert(!req.url.includes('?'));cache.set(req.url,res);
  }}};
  t.after(()=>{if(old)globalThis.caches=old;else delete globalThis.caches});
  const row=(q,r)=>({r:{value:r},q:{value:'http://www.wikidata.org/entity/'+q},d:{value:'2025-01-01'}});
  t.mock.method(globalThis,'fetch',async (href,opt)=>{
    const u=new URL(href);
    called.push({host:u.hostname,redirect:opt.redirect,keys:Object.keys(opt.headers).sort()});
    if(called.length===1)return Response.json({results:{bindings:[row('Q121','4')]}});
    if(called.length===2)return new Response(null,{status:302,headers:{Location:'https://example.invalid/unused'}});
    return Response.json({results:{bindings:[row('Q122','4'),row('Q123','5')]}});
  });
  assert.equal((await ask('ror=not-an-id')).status,400);
  assert.equal((await ask('scope=subjects','POST')).status,405);
  assert.equal((await ask('ror=0aaaaaa00')).data.open.world.rank,'4');
  assert.equal((await ask('ror=0aaaaaa00')).data.open.world.rank,'4');
  assert.equal(called.length,1);
  assert.equal((await ask('ror=0bbbbbb00')).data.open.unavailable,true);
  assert.equal((await ask('ror=0cccccc00')).data.open.world,null);
  assert.equal(called.length,3);
  assert(called.every(v=>v.host==='query.wikidata.org'&&v.redirect==='manual'));
  assert(called.every(v=>v.keys.join(',')==='Accept,User-Agent'));
});

test('a deferred local ranking snapshot can fill a failed web lookup without erasing its status',async t=>{
  const school=directory.find(row => read('world').rows[row.id.slice(-9)]);
  let resolve,delayed=new Promise(r=>resolve=r);
  let changed;const updated=new Promise(r=>changed=r);
  t.mock.method(globalThis,'fetch',async url=>{
    const key=new URL(url).pathname.split('/').at(-1).replace('.json','');
    if(key==='world')await delayed;
    return Response.json(read(key));
  });
  const active=makeUniversities(async()=>{throw Error('mock offline')},()=>true,()=>{
    if(active.cached(school).world)changed();
  });
  await active.init();
  assert.equal((await active.load(school)).world,undefined);
  resolve();
  await Promise.race([updated,new Promise(r=>setTimeout(r,100))]);
  const result=active.cached(school);
  assert.equal(result.world?.rank,String(read('world').rows[school.id.slice(-9)][2]));
  assert.equal(result.stale,true);
});

test('on-demand planner views reuse the same JS module URL, including after cache version bumps',()=>{
  const base = new URL('../scholar/',import.meta.url);
  const loaded = new Map();
  function visit(file) {
    const source = readFileSync(new URL(file,base),'utf8');
    for (const [,path,query=''] of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"]\.\/([\w-]+\.js)(\?[^'"]*)?['"]/g)) {
      if (loaded.has(path)) {
        assert.equal(query,loaded.get(path),file+' would download '+path+' twice');
      } else {
        loaded.set(path,query);
        visit(path);
      }
    }
  }
  visit('entry.js');
  for (const key of ['board.js','university.js','advisor.js','forms.js']) assert.ok(loaded.has(key),key);
});
