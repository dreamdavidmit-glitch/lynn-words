import {cleanCook,cleanFishFlakes,cleanGlaze} from './kitchen-food.js';
import {floorLanding} from './kitchen-physics.js';
import {boardEdit,replayBoard,isPiece,pieceKind,cleanBoardOps,polygonCentre,touchesOverlap} from './kitchen-board.js';

export const vegetables=Object.freeze(['chili','mushroom','scallion']);
export const preparedFoods=Object.freeze(['shrimp','corn','peas']);
export const panAddIns=Object.freeze([...vegetables,'shrimp','tofu','corn','peas','salmon']);
export const ingredients=Object.freeze(['tomato','egg','noodles',...panAddIns]);
export const cuttable=Object.freeze(['tomato',...vegetables,'tofu','salmon']);
export const snackFoods=Object.freeze(['tomato','chili','scallion']);
export function eatIngredient(state,id){
  if(!snackFoods.includes(id)||!canPick(state,id))return null;
  const floor={...state.floor};delete floor[id];
  return {...state,spots:{...state.spots,[id]:'eaten'},floor};
}
export const seasonings=Object.freeze({
  soy:{step:2,max:36,unit:'毫升',kind:'pour'},
  pepper:{step:1,max:16,unit:'撮',kind:'shake'},
  vinegar:{step:2,max:32,unit:'毫升',kind:'pour'}
});
export const labels=Object.freeze({
  fridge:'冰箱',tomato:'番茄',egg:'鸡蛋',noodles:'面条',chili:'小米辣',mushroom:'香菇',scallion:'小葱',soy:'生抽',pepper:'黑胡椒',vinegar:'米醋',knife:'菜刀',mix:'鸡蛋碗',knob:'灶台旋钮',
  shrimp:'虾仁',tofu:'嫩豆腐',corn:'玉米粒',peas:'青豆',salmon:'三文鱼柳',
  pot:'炒锅',jug:'水壶',spoon:'锅铲',salt:'盐罐',oil:'油瓶',faucet:'水龙头',shells:'蛋壳',bin:'垃圾桶',bowl:'餐碗',board:'案板',counter:'台面'
});
export const tips=Object.freeze([
  '冰箱打开后，想先拿哪样就拿哪样。',
  '番茄放上案板；拿刀从一边划到另一边，也能画一个闭环挖出中间的形状。',
  '放下刀就可以逐块拿番茄：放在案板别处、继续切，或只放这一块进锅。',
  '整颗鸡蛋敲在碗沿或锅沿；蛋壳留在小碟上，可以拿去垃圾桶。',
  '空水壶先拿去水龙头接水，再倒进锅。食材入锅的次序由你决定。',
  '拿盐罐决定用量；拿勺子在汤里画圈或来回推。',
  '锅里有水、有食材并且开了火，就能盛碗。'
]);
export const MAX_SALT=80,MAX_OIL=45;
export const heatLevels=Object.freeze(['关火','小火','中火','大火']);
export const tools=Object.freeze(['knife','spoon','salt','oil','jug',...Object.keys(seasonings)]);
const generalSpots=['fridge','counter','pot','floor','bin'];
const spotValues=Object.fromEntries(ingredients.map(id=>[id,id==='tomato'?['fridge','board','pot','floor','bin']:
  id==='egg'?['fridge','counter','mix','pot','floor','bin']:cuttable.includes(id)?[...generalSpots,'board']:generalSpots]));
export const normalizeDishTitle=value=>typeof value==='string' ? Array.from(value.trim().replace(/\s+/g,' ')).slice(0,36).join('') : '';
export function nameDish(state,value){
  const title=normalizeDishTitle(value);
  return state.served&&title!==state.title ? {...state,title}:state;
}
export function freshKitchen(){
  return {version:4,open:false,spots:Object.fromEntries(ingredients.map(id=>[id,'fridge'])),boardOps:[],vegOps:{chili:[],mushroom:[],scallion:[],tofu:[],salmon:[]},lastCut:[],floor:{},
    bowlSpot:'counter',title:'',cook:{},glaze:{},fishFlakes:[],season:{soy:0,pepper:0,vinegar:0},
    heat:0,hot:false,water:false,jugFull:false,shells:'none',oil:0,salt:0,stirred:0,served:false};
}
export function restoreKitchen(saved) {
  const blank=freshKitchen();
  if(!saved)return blank;
  if(saved.version===3){
    return restoreKitchen({...saved,version:4,boardOps:Array.isArray(saved.cuts)?saved.cuts.map(path=>({t:'c',path})):[]});
  }
  if(saved.version!==4){
    if(!Number.isInteger(saved.step)||saved.step<0||saved.step>12)return blank;
    const step=saved.version===2 ? saved.step : saved.step>=10 ? saved.step+1 : saved.step;
    const got=Array.isArray(saved.got) ? saved.got : [];
    return restoreKitchen({version:4,open:step===1,
      spots:{tomato:step>=6?'pot':got.includes('tomato')?'board':'fridge',
        egg:step>=9?'pot':step>=4?'mix':got.includes('egg')?'counter':'fridge',
        noodles:step>=8?'pot':got.includes('noodles')?'counter':'fridge'},
      boardOps:Array.isArray(saved.cuts)?saved.cuts.map(path=>({t:'c',path})):[],hot:step>=5,water:step>=7,served:step>=12,salt:saved.salt,stirred:saved.stirred});
  }
  for(const id of ingredients){
    const spot=saved.spots?.[id];
    if(!spotValues[id].includes(spot)&&!(spot==='eaten'&&snackFoods.includes(id)))continue;
    if(spot==='floor'){
      const landing=floorLanding(saved.floor?.[id]);
      if(!landing)continue;
      blank.floor[id]=landing;
    }
    blank.spots[id]=spot;
  }
  for(const id of tools){const coords=floorLanding(saved.floor?.[id]);if(coords)blank.floor[id]=coords;}
  if(['counter','bin'].includes(saved.shells))blank.shells=saved.shells;
  else if(saved.shells==='floor'){
    const coords=floorLanding(saved.floor?.shells);
    if(coords){blank.shells='floor';blank.floor.shells=coords;}
  }
  if(saved.served&&['table','desk','carried'].includes(saved.bowlSpot))blank.bowlSpot=saved.bowlSpot;
  else if(saved.served&&saved.bowlSpot==='floor'){
    const coords=floorLanding(saved.floor?.bowl);
    if(coords){blank.bowlSpot='floor';blank.floor.bowl=coords;}
  }
  for(const [id,{max}] of Object.entries(seasonings))
    if(Number.isInteger(saved.season?.[id]))blank.season[id]=Math.max(0,Math.min(max,saved.season[id]));
  const boardOps=cleanBoardOps(saved.boardOps);
  const vegOps=Object.fromEntries(cuttable.filter(id=>id!=='tomato').map(id=>[id,cleanBoardOps(saved.vegOps?.[id])]));
  const heat=Number.isInteger(saved.heat)&&saved.heat>=0&&saved.heat<heatLevels.length?saved.heat:saved.hot===true?2:0;
  const restored={...blank,heat,cook:cleanCook(saved.cook),glaze:cleanGlaze(saved.glaze),fishFlakes:cleanFishFlakes(saved.fishFlakes),
    title:saved.served?normalizeDishTitle(saved.title):'',
    jugFull:saved.jugFull===true,
    oil:Number.isInteger(saved.oil)?Math.max(0,Math.min(MAX_OIL,saved.oil)):0,
    open:saved.open===true,hot:heat>0,water:saved.water===true,served:saved.served===true,
    boardOps,vegOps,
    lastCut:Array.isArray(saved.lastCut)?cuttable.filter(id=>saved.lastCut.includes(id)&&
      (id==='tomato'?boardOps:vegOps[id]).at(-1)?.t==='c'):
      boardOps.at(-1)?.t==='c'?['tomato']:[],
    salt:Number.isInteger(saved.salt) ? Math.max(0,Math.min(MAX_SALT,saved.salt)) : 0,
    stirred:Number.isFinite(saved.stirred) ? Math.max(0,Math.min(80,saved.stirred)) : 0};
  if(restored.served&&!saved.cook){
    for(const id of mealFoodIds(restored))restored.cook[id]=[1,0];
    for(const p of potParts(restored))restored.cook[p.id]=[1,0];
  }
  return restored;
}
export const cutsFor=(state,id)=>id==='tomato'?state.boardOps:state.vegOps[id];
const setCuts=(state,id,ops)=>id==='tomato'?{...state,boardOps:ops}:{...state,vegOps:{...state.vegOps,[id]:ops}};
const prepCache=new WeakMap();
function prepView(state){
  const prior=prepCache.get(state);
  if(prior)return prior;
  const v={board:[],pot:[],floor:[],cooked:new Set()};
  for(const id of cuttable){
    const ops=cutsFor(state,id);
    if(state.spots[id]!=='board'||!ops.length)continue;
    for(const part of replayBoard(ops,id)){
      if(v[part.where])v[part.where].push(part);
      if(part.where==='pot')v.cooked.add(id);
    }
  }
  prepCache.set(state,v);return v;
}
export const boardParts=state=>prepView(state).board;
export const potParts=state=>prepView(state).pot;
export const mealVisual=state=>{const glaze=cleanGlaze(state.glaze);return {v:1,...(Object.keys(glaze).length?{glaze}:{}),dressing:{soy:state.season.soy,vinegar:state.season.vinegar,pepper:state.season.pepper,oil:state.oil},broken:state.stirred>.06||state.water,cook:cleanCook(state.cook),...(state.fishFlakes?.length?{fishFlakes:state.fishFlakes.slice()}:{ }),cuts:potParts(state).map(({id,kind,poly,offset})=>({id,kind,poly,offset}))};};
export const floorParts=state=>prepView(state).floor;
const onBoardPolys=(state,except)=>cuttable.flatMap(id=>id!==except&&state.spots[id]==='board'?
  replayBoard(cutsFor(state,id),id).filter(p=>p.where==='board').map(p=>p.poly):[]);
export const canUseKnife=state=>!state.served&&cuttable.some(id=>state.spots[id]==='board'&&
  (!cutsFor(state,id).length||replayBoard(cutsFor(state,id),id).some(p=>p.where==='board')));
function movePart(state,id,op){
  const kind=pieceKind(id);
  const ops=boardEdit(cutsFor(state,kind),op,kind);
  if(!ops)return null;
  if(op.t==='m'){
    const next=replayBoard(ops,kind).find(p=>p.id===id);
    if(onBoardPolys(state,kind).some(p=>touchesOverlap(p,next.poly)))return null;
  }
  return setCuts({...state,lastCut:[]},kind,ops);
}
const foodInPot=(state,id)=>state.spots[id]==='pot'||prepView(state).cooked.has(id);
export const hasTomato=state=>foodInPot(state,'tomato');
export const vesselContents=state=>({water:state.water,oil:state.oil>0,
  ...Object.fromEntries(ingredients.map(id=>[id,foodInPot(state,id)]))});
export const mealFoodIds=state=>ingredients.filter(id=>foodInPot(state,id));
export function mealDetails(state){
  const food=mealFoodIds(state).map(id=>labels[id]);
  const flavor=[];
  if(state.oil)flavor.push('食用油 '+state.oil+' 毫升');
  if(state.salt)flavor.push('盐 '+state.salt/4+' 克');
  for(const [id,spec] of Object.entries(seasonings))
    if(state.season[id])flavor.push(labels[id]+' '+state.season[id]+' '+spec.unit);
  return {food,flavor,water:state.water};
}
export const canServe=state=>!state.served&&(state.water||(state.oil>0&&state.stirred>.06))&&state.hot&&ingredients.some(id=>foodInPot(state,id));
export const dishType=state=>!state.water&&state.oil>0 ? 'kitchen-fry' : hasTomato(state)&&state.spots.egg==='pot'&&state.spots.noodles==='pot' ? 'tomato-noodles' : 'kitchen-soup';
export const dishName=id=>({'tomato-noodles':'番茄鸡蛋面','kitchen-fry':'一盘小炒','kitchen-soup':'一碗热汤'}[id]||'一份餐点');
export function canPick(state,id){
  if(id==='bowl')return state.served;
  if(id==='shells')return state.shells==='counter'||state.shells==='floor';
  if(isPiece(id))return boardParts(state).some(p=>p.id===id)||floorParts(state).some(p=>p.id===id);
  if(state.served&&!ingredients.includes(id))return false;
  if(cuttable.includes(id)&&state.spots[id]==='board'&&cutsFor(state,id).length)return false;
  const spot=state.spots[id];
  if(spot)return spot!=='eaten'&&spot!=='mix'&&spot!=='pot'&&spot!=='bin'&&(spot!=='fridge'||state.open);
  return (tools.includes(id)||id==='pot')||id==='mix'&&state.spots.egg==='mix';
}
export function dropTargets(state,item){
  if(item==='bowl')return state.served?['table','serve-counter']:[];
  if(item==='shells')return canPick(state,item)?['bin']:[];
  if(state.served)return (ingredients.includes(item)||isPiece(item))&&canPick(state,item)?['bin']:[];
  if(isPiece(item))return canPick(state,item) ? ['board','pot','bin'] : [];
  if(item==='tomato')return [state.spots.tomato==='board'?null:'board',state.open&&state.spots.tomato!=='fridge'?'fridge':null,'pot','bin'].filter(Boolean);
  if(item==='egg')return [state.spots.egg==='counter'?null:'counter','mix',state.open&&state.spots.egg!=='fridge'?'fridge':null,'pot','bin'].filter(Boolean);
  if(item==='noodles'||panAddIns.includes(item))return [state.spots[item]==='counter'?null:'counter',
    cuttable.includes(item)&&state.spots[item]!=='board'?'board':null,state.open&&state.spots[item]!=='fridge'?'fridge':null,'pot','bin'].filter(Boolean);
  if(item==='mix')return ['pot'];
  if(item==='jug')return state.jugFull?(state.water?[]:['pot']):['faucet'];
  if(item==='pot')return ['bowl'];
  return [];
}
export function kitchenAction(state,used,where=null,position=null) {
  if(!where){
    if(used==='fridge')return {...state,open:!state.open};
    if(used==='knob'&&!state.served){
      const heat=[2,0,3,1][state.heat]??0;
      return {...state,heat,hot:heat>0};
    }
    return null;
  }
  if(!canPick(state,used))return null;
  if(used==='bowl'){
    if(where==='floor'){
      const coords=floorLanding(position);
      return coords?{...state,bowlSpot:'floor',floor:{...state.floor,bowl:coords}}:null;
    }
    if(!['table','serve-counter','desk','carried'].includes(where))return null;
    const bowlSpot=where==='serve-counter'?'counter':where;
    if(state.bowlSpot===bowlSpot)return state;
    const floor={...state.floor};delete floor.bowl;
    return {...state,bowlSpot,floor};
  }
  if(where==='rest'){
    if(!tools.includes(used))return null;
    if(!state.floor[used])return state;
    const floor={...state.floor};delete floor[used];
    return {...state,floor};
  }
  if(where==='floor'){
    const coords=floorLanding(position);
    if(!coords)return null;
    if(used==='shells')return {...state,shells:'floor',floor:{...state.floor,shells:coords}};
    if(isPiece(used)){
      return movePart(state,used,{t:'d',id:used,x:coords[0],z:coords[1]});
    }
    if(tools.includes(used))return {...state,floor:{...state.floor,[used]:coords}};
    if(!ingredients.includes(used))return null;
    return {...state,spots:{...state.spots,[used]:'floor'},floor:{...state.floor,[used]:coords}};
  }
  if(!dropTargets(state,used).includes(where))return null;
  if(isPiece(used)){
    if(where==='board'){
      const p=boardParts(state).find(part=>part.id===used)||floorParts(state).find(part=>part.id===used);
      if(!position)return p.where==='board'?state:null; // Return to the exact spot it was picked up from.
      const [x,z]=position,old=polygonCentre(p.poly);
      if(p.where==='board'&&Math.hypot(x-old[0],z-old[1])<.002)return state;
      return movePart(state,used,{t:'m',id:used,x,z});
    }
    return movePart(state,used,{t:where==='bin'?'x':'p',id:used});
  }
  if(used==='pot')return canServe(state)?{...state,served:true,bowlSpot:'counter'}:null;
  if(used==='jug')return where==='faucet'?{...state,jugFull:true}:{...state,water:true,jugFull:false};
  if(used==='shells'){
    const floor={...state.floor};delete floor.shells;
    return {...state,shells:'bin',floor};
  }
  if(used==='mix')return {...state,spots:{...state.spots,egg:'pot'}};
  if(ingredients.includes(used)){
    if(where==='board'&&replayBoard([],used).some(a=>onBoardPolys(state,used).some(b=>touchesOverlap(a.poly,b))))return null;
    const floor={...state.floor};delete floor[used];
    const shells=used==='egg'&&['mix','pot'].includes(where)?'counter':state.shells;
    return {...state,spots:{...state.spots,[used]:where},shells,floor};
  }
  return null;
}
export function freeCut(state,stroke) {
  if(!canUseKnife(state))return null;
  let next=state;const changed=[];
  for(const id of cuttable){
    if(state.spots[id]!=='board')continue;
    const ops=boardEdit(cutsFor(state,id),{t:'c',path:stroke},id);
    if(ops){next=setCuts(next,id,ops);changed.push(id);}
  }
  return changed.length ? {...next,lastCut:changed} : null;
}
export function undoCut(state) {
  if(state.served||!state.lastCut.length)return null;
  let next=state;
  for(const id of state.lastCut){
    const ops=cutsFor(state,id);
    if(state.spots[id]!=='board'||ops.at(-1)?.t!=='c')return null;
    next=setCuts(next,id,ops.slice(0,-1));
  }
  return {...next,lastCut:[]};
}
export function shakeSalt(state,amount=1){
  if(state.served||!Number.isInteger(amount)||amount<1||state.salt>=MAX_SALT)return null;
  return {...state,salt:Math.min(MAX_SALT,state.salt+amount)};
}
export function recordMix(state,travel){
  if(state.served||(!state.water&&!state.oil)||!Number.isFinite(travel)||travel<=0)return null;
  return {...state,stirred:Math.min(80,state.stirred+travel)};
}

export function pourOil(state,ml=3){
  if(state.served||!Number.isInteger(ml)||ml<1||state.oil>=MAX_OIL)return null;
  return {...state,oil:Math.min(MAX_OIL,state.oil+ml)};
}

export function addSeasoning(state,id){
  const spec=seasonings[id];
  if(!spec||state.served||state.season[id]>=spec.max)return null;
  return {...state,season:{...state.season,[id]:Math.min(spec.max,state.season[id]+spec.step)}};
}
