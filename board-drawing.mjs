const format='lynn-board-drawing';
export const drawingLimit=1024*1024;
const maxStrokes=180, maxCoordinates=256;
const exact=(value,keys)=>value && typeof value==='object' && !Array.isArray(value) &&
  Object.keys(value).sort().join(',')===keys;
export function parseDrawing(text){
  if(typeof text!=='string' || new TextEncoder().encode(text).length>drawingLimit) throw new Error('画稿太大，最多 1 MB。');
  let value;
  try { value=JSON.parse(text); } catch { throw new Error('不是有效的白板画稿 JSON。'); }
  if(!exact(value,'format,strokes,version')||value.format!==format||value.version!==1||
    !Array.isArray(value.strokes)||!value.strokes.length||value.strokes.length>maxStrokes)
    throw new Error('画稿需使用版本 1，且包含 1–180 笔。');
  const strokes=value.strokes.map(s=>{
    if(!exact(s,'color,points')||!Number.isInteger(s.color)||s.color<0||s.color>3||
      !Array.isArray(s.points)||s.points.length<2||s.points.length>maxCoordinates||s.points.length%2||
      !s.points.every(x=>Number.isInteger(x)&&x>=0&&x<=1023)) throw new Error('笔画颜色或坐标无效。');
    return {color:s.color,points:s.points.slice()};
  });
  return {format,version:1,strokes};
}
export function meteorDrawing(){
  return {format,version:1,strokes:[
    {color:0,points:[390,220,409,233,431,234,415,251,416,275,394,260,372,273,375,249,359,231,383,233,390,220]},
    {color:0,points:[420,265,500,326,583,374,671,407,756,422]},
    {color:0,points:[402,279,482,348,560,397,645,432,705,449]},
    {color:2,points:[385,293,452,361,519,411,580,447]},
    {color:0,points:[596,263,596,305]},
    {color:0,points:[580,284,612,284]},
    {color:1,points:[738,316,738,345]},
    {color:1,points:[727,330,749,330]}
  ]};
}
export function drawingPostAllowed({role,shared,ready,offline,queued,records,strokes,capacity=180}){
  return role==='david' && shared===true && ready===true && !offline && queued===0 &&
    Number.isInteger(records) && records>=0 && Number.isInteger(strokes) && strokes>=1 && strokes<=maxStrokes &&
    records+strokes<=capacity;
}
