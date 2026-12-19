#!/usr/bin/env node
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const [kind,file,requestId = randomUUID()] = process.argv.slice(2);
const token = process.env.LYNN_DRAFT_TOKEN;
try {
  if (!['note','mood','letter'].includes(kind) || !file) throw new Error('Usage: node tools/lynn-draft.mjs mood|letter|note file.txt [request-uuid]');
  if (!/^[a-f0-9]{64}$/.test(token || '')) throw new Error('Set LYNN_DRAFT_TOKEN securely in this terminal.');
  const source = await readFile(file,'utf8');
  if (!source.trim() || [...source].length > 3000) throw new Error('Draft must be 1–3000 characters.');
  const response = await fetch('https://lynn-words-sync.lynn-words-work.workers.dev/ai/v1/drafts',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({kind,text:source,requestId})
  });
  if (!response.ok) throw new Error(`Draft not confirmed (HTTP ${response.status}); retry with request ID ${requestId}.`);
  const result = await response.json();
  if (result.status!=='draft' || result.id!==requestId) throw new Error(`Unexpected receipt; keep request ID ${requestId} if retrying.`);
  console.log(JSON.stringify({id:result.id,status:result.status}));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
