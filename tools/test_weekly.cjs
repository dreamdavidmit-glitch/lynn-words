'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const M = require('../model.js');
const at = date => new Date(date + 'T12:00:00').getTime();
const wed = '2026-12-09';
function fixture(){
  const s=M.fresh();
  s.decks.push(M.createDeck('Reading', [{word:'particle',meaning:'微粒'},{word:'practical',meaning:'实用的'}],at(wed)-1000));
  s.activeDeckId=s.decks[0].id;
  return s;
}
function answer(s,date,i,right){
  const d=s.decks[0],id=d.words[i].id,now=at(date);
  M.answer(d,id,right,s.settings,now);
  M.recordDailyAnswer(s,right,now,d.id,id);
}

test('week starts on Monday, compares equal periods and keeps makeups separate',()=>{
  const s=fixture();
  answer(s,'2026-12-01',1,true);
  answer(s,'2026-12-06',1,false);
  answer(s,'2026-12-07',0,true);
  M.makeUpYesterday(s,'2026-12-08',35,at(wed));
  answer(s,wed,0,false);
  answer(s,wed,0,false);
  M.recordStudyTime(s,26000,at('2026-12-07'));
  M.recordStudyTime(s,26000,at(wed));
  const r=M.weeklyReport(M.validate(s),at(wed));
  assert.deepEqual([r.start,r.end,r.studyDays,r.madeUp,r.newWords],['2026-12-07','2026-12-13',3,35,1]);
  assert.equal(r.accuracy,1/3);
  assert.equal(r.days[1].attempts,0);
  assert.equal(r.days[1].activeMs,0);
  assert.equal(r.minutes,1);
  assert.equal(r.previous.attempts,1);
  assert.equal(r.hardest.length,1);
  assert.equal(r.hardest[0].wrong,2);
});

test('later mistakes do not move existing weekly counts, and a repeated sync does not double them',()=>{
  const s=fixture();
  answer(s,wed,0,false);
  answer(s,'2026-12-15',0,false);
  const remote=M.validate(s);
  answer(remote,'2026-12-15',0,false);
  const merged=M.mergeStates(M.mergeStates(s,remote),remote);
  const now=at('2026-12-15');
  assert.equal(M.weeklyReport(merged,now).hardest[0].wrong,2);
  assert.equal(M.weeklyReport(merged,now,-1).hardest[0].wrong,1);
  assert.equal(M.weeklyReport(M.fresh(),now).accuracy,null);
});

test('unknown words, removed decks and old backups do not create weekly counts',()=>{
  const s=fixture();
  answer(s,wed,0,false);
  const mismatched = [['another-deck',s.decks[0].words[0].id,1],[s.activeDeckId,'removed',1]];
  s.dailyLog[wed].misses=mismatched;
  const restored=M.validate(s);
  assert.equal(restored.dailyLog[wed].misses,undefined);
  const legacy=M.weeklyReport(restored,at(wed));
  assert.equal(legacy.hardest[0].wrong,null);
  assert.equal(legacy.partial,true);
  restored.decks=[]; restored.activeDeckId=null;
  const r=M.weeklyReport(M.validate(restored),at(wed));
  assert.equal(r.accuracy,0);
  assert.equal(r.hardest.length,0);
});
