// Run inside a private staging copy: node lakeside/prepare.mjs <letter-template>
// The only public build directory is midnight/. The original signed letter
// lives outside the project; it is never written into the static assets.
import {existsSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import {dirname,resolve,relative,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
const here=dirname(fileURLToPath(import.meta.url));
const root=realpathSync(resolve(here,'..'));
assert(process.argv.length===3,'Provide an external invitation template');
const src=realpathSync(process.argv[2]);
const fromProject=relative(root,src);
assert(isAbsolute(fromProject)||fromProject.startsWith('..'+sep),'Keep the personal letter outside the project');
const letter=readFileSync(src,'utf8');
assert(/^\s*<template id="keepsake">[\s\S]+<\/template>\s*$/.test(letter) &&
  letter.includes('id="reader"') && letter.includes('id="dear"') &&
  !/<(?:script|iframe|embed|form|object|style)\b/i.test(letter),'Expected the invitation template');
const shell=readFileSync(resolve(here,'paper-shell.html.in'),'utf8');
const mark='  <!-- sealed-letter -->';
assert.equal(shell.split(mark).length,2);
const page=shell.replace(mark,()=>letter);
assert(!page.includes(mark));
const dest=resolve(here,'channel','paper.private.html');
if(!existsSync(dest))writeFileSync(dest,page,{flag:'wx',mode:0o600});
assert(readFileSync(dest,'utf8')===page,'Use a fresh staging folder; another paper already exists');
console.log('Private invitation assembled and verified, no static assets generated.');
