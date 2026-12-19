/* Run from the repository with Node 24 and esbuild 0.28.2 on PATH or ESBUILD_BINARY_PATH. */
const {execFileSync}=require('node:child_process');
const {readFileSync,readdirSync}=require('node:fs');
const {strict:assert}=require('node:assert');
const cwd=require('node:path').resolve(__dirname,'..');
const run=(bin,args)=>execFileSync(bin,args,{cwd,encoding:'utf8',maxBuffer:8*1024*1024});
const read=file=>readFileSync(require('node:path').join(cwd,file),'utf8').replaceAll('\r\n','\n');
const esbuild=process.env.ESBUILD_BINARY_PATH || 'esbuild';
assert.equal(run(esbuild,['--version']).trim(),'0.28.2');
const built=run(esbuild,['room3d.js','--bundle','--format=iife','--global-name=LynnRoom3D','--minify']);
assert.equal(built.replaceAll('\r\n','\n')===read('room3d.bundle.js'),true,'Rebuild room3d.bundle.js before publishing');
const ref=(file,name)=>{
  const result=read(file).match(new RegExp(name.replaceAll('.','\\.')+'\\?v=[a-zA-Z0-9._-]+'));
  assert.ok(result,file+' missing '+name);
  return result[0];
};
assert.equal(ref('companion.js','room3d.bundle.js'),ref('david-room.js','room3d.bundle.js'));
for(const file of ['companion.js','release.js'])assert.equal(ref('index.html',file),ref('sw.js',file));
ref('david-room.html','david-room.js');
run('git',['diff','--cached','--check']);
for(const file of readdirSync(__dirname).filter(f=>/^test_.*\.[cm]js$/.test(f)||f==='test-board-drawing.mjs').sort()){
  console.log('Testing',file);
  execFileSync(process.execPath,['tools/'+file],{cwd,stdio:'inherit'});
}
console.log('Room build, entry points and regression tests passed.');
