import {mountKitchenMail} from './room-kitchen-mail.js';
import {mountTastingJournal} from './room-kitchen-journal.js';
import {phaseName} from './kitchen-food.js';
import * as T from './vendor/three/three.module.min.js';
import {davidRoomX,hallZ,suiteZone} from './room-suite.js';
import {buildKitchenScene} from './room-kitchen-model.js';
import {mountRoomDelivery} from './room-kitchen-delivery.js?v=dine1';
import {eatIngredient,snackFoods,labels,ingredients,tools,seasonings,nameDish,mealDetails,mealFoodIds,mealVisual,canUseKnife,freshKitchen,restoreKitchen,canPick,dropTargets,kitchenAction,canServe,dishType,dishName,boardParts,floorParts,
  freeCut,undoCut,shakeSalt,pourOil,addSeasoning,recordMix} from './kitchen-core.js';
import {cutBoard,simmer,MAX_POINTS,fillState,moveSpoon,releaseSpoon,stepWater,floorLanding} from './kitchen-physics.js';
import {isPiece,pieceKind,boardBounds} from './kitchen-board.js';

const center=davidRoomX/2, doorZ=hallZ+1.02-.07;
const make=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const names={lynn:'Lynn',david:'David'};
const uid=()=>globalThis.crypto?.randomUUID?.() || 'kitchen-'+Date.now()+'-'+Math.random().toString(36).slice(2);

function buildEntrance(scene,box) {
  const g=new T.Group();g.position.set(center,0,doorZ);g.rotation.y=Math.PI;scene.add(g);
  const material=(color,roughness=.59,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const trim=material(0x4e384b),wood=material(0x896f93),recess=material(0x6b5477),brass=material(0xbe9875,.38,.68);
  const glass=new T.MeshStandardMaterial({color:0xb3a0b1,emissive:0xa26d63,emissiveIntensity:.24,roughness:.39});
  const door=box(g,[1.24,2.30,.086],wood,[0,1.15,.013]);
  for(const x of [-.676,.676])box(g,[.092,2.46,.161],trim,[x,1.23,.02]);
  box(g,[1.45,.107,.16],trim,[0,2.406,.018]);
  box(g,[1.31,.040,.224],brass,[0,.02,.074]);
  for(const y of [.54,1.56]){
    box(g,[1.012,.82,.034],recess,[0,y,.063]);
    box(g,[.898,.70,.039],y>1?glass:wood,[0,y,.076]);
  }
  for(const x of [-.226,0,.226])box(g,[.021,.72,.017],trim,[x,1.56,.101]);
  box(g,[.90,.021,.017],trim,[0,1.56,.108]);
  box(g,[.086,.19,.024],brass,[-.476,1.04,.088]);
  box(g,[.16,.023,.073],brass,[-.421,1.073,.137]);
  const c=document.createElement('canvas');c.width=512;c.height=120;
  const ctx=c.getContext('2d');ctx.fillStyle='#422f47';ctx.fillRect(0,0,512,120);
  ctx.strokeStyle='#ccab80';ctx.lineWidth=4;ctx.strokeRect(12,12,488,96);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f9e4c7';ctx.font='600 48px system-ui';
  ctx.fillText('小  厨  房',256,61);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(.81,.194),new T.MeshBasicMaterial({map,toneMapped:false}));sign.position.set(0,2.612,.078);g.add(sign);
  return door;
}


const css=`
.kitchen-review-invite:not([hidden]){position:absolute;z-index:12;left:50%;bottom:64px;transform:translateX(-50%);padding:9px 15px;border:1px solid #c7a9b5;border-radius:16px;color:#493347;background:#fff4dc;cursor:pointer;max-width:80%;pointer-events:auto}
.kitchen-journal{box-sizing:border-box;width:min(380px,92%);max-height:80%;overflow:auto;border:1px solid #dbc9b9;border-radius:18px;padding:22px;background:#fff9ef;color:#3d2c38;font:15px/1.5 system-ui}.kitchen-journal::backdrop{background:#24192f85}.kitchen-journal h3{margin:.15em 0}.kitchen-journal form{float:right}.kitchen-journal small{display:block;color:#77596a}.kitchen-journal fieldset{display:flex;gap:7px;flex-wrap:wrap;border:0;padding:5px 0}.kitchen-journal fieldset label{cursor:pointer;white-space:nowrap}.kitchen-journal textarea{box-sizing:border-box;width:100%;font:inherit}.kitchen-journal button{border:1px solid #bfa4ad;border-radius:8px;padding:5px 10px;color:#493547;background:#f8edef;cursor:pointer}.kitchen-journal article{border-top:1px solid #dccbc2;padding:.65em 0}.kitchen-journal article p{white-space:pre-wrap;overflow-wrap:anywhere;margin:.25em 0}
.kitchen-entry{position:absolute;left:50%;bottom:58px;transform:translateX(-50%);z-index:6;pointer-events:auto;min-height:40px}
.kitchen-ui{position:absolute;z-index:9;inset:0;color:#fff3e8;font:14px/1.4 system-ui;pointer-events:none}
.kitchen-ui [hidden],.kitchen-entry[hidden],.kitchen-ui[hidden]{display:none}
.kitchen-ui button,.kitchen-ui :is(textarea,input),.kitchen-ui .kitchen-table{pointer-events:auto}
.kitchen-ui button{color:inherit;font:750 12px system-ui;background:#392d43e6;border:1px solid #f1d6bf70;border-radius:13px;min-height:40px;padding:7px 13px;cursor:pointer}
.kitchen-ui button:disabled{opacity:.55;cursor:default}.kitchen-ui button:focus-visible{outline:2px solid #fff3b9;outline-offset:2px}
.kitchen-ui [data-exit]{position:absolute;top:11px;left:11px}
.kitchen-ui :is([data-setdown],[data-name-dish]){position:absolute;right:11px;bottom:11px;background:#f4dfbd;color:#413343;border-color:#ffffe5;font-weight:800;min-height:44px}
.kitchen-ui [data-snack]{position:absolute;right:11px;bottom:63px}.kitchen-delivery [data-eat-hint]{bottom:80px}
.kitchen-ui.has-held .kitchen-hint{max-width:min(48%,calc(100% - 224px))}
[data-kitchen-aim] .room-3d-hud>i{border-color:#fff2c9;box-shadow:0 0 0 3px #fff0c53b,0 0 11px #fff5c775}
.kitchen-hint{position:absolute;margin:0;left:50%;bottom:11px;transform:translateX(-50%);width:max-content;max-width:62%;box-sizing:border-box;text-align:center;padding:7px 12px;border-radius:16px;background:#33263cdb;border:1px solid #e2c7b166;font-size:12px}
.kitchen-table{position:absolute;right:11px;top:11px;width:min(274px,78%);max-height:68%;overflow:auto;background:#302438ee;border:1px solid #f0d5bd80;border-radius:14px;padding:12px}
.kitchen-table p{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0;font-size:12px}.kitchen-table h3{margin:0 0 7px}
.kitchen-table :is(input,textarea){box-sizing:border-box;width:100%;resize:vertical;min-height:55px;background:#fffbf8;color:#432f4c;border:1px solid #f2dbbd;border-radius:8px;padding:7px;font:inherit;margin:6px 0}
.kitchen-table :is(label,input){display:block}.kitchen-table input{min-height:42px}.kitchen-table-actions{display:flex;flex-wrap:wrap;gap:6px}
.room-3d-stage[data-kitchen-mode] .room-3d-hud>:not(.room-joystick):not(i){visibility:hidden}
.kitchen-delivery [data-delivery-open]{position:absolute;bottom:12px;right:12px;background:#f4dfbd;color:#413343;border-color:#fff2d6}
.kitchen-delivery .kitchen-table{top:54px}
.kitchen-delivery [data-desk-set]:not(:disabled){background:#f4dfbd;color:#413343;border-color:#fff2d6}
.kitchen-delivery :is([data-delivery-open],[data-desk-set],[data-desk-send]){min-height:44px}
.kitchen-delivery [data-carry-hint]{bottom:52px;max-width:min(64%,385px)}
.kitchen-delivery h3{font-size:15px}
.kitchen-ui [data-guide-open]{position:absolute;right:10px;top:10px;min-height:44px}
.kitchen-guide{box-sizing:border-box;width:100%;margin-top:8px;padding:9px 12px;border-radius:12px;background:#f7edf9;color:#382946;border:1px solid #dcc8e6;font:14px/1.4 system-ui}
.room-3d-stage:fullscreen .kitchen-guide{position:absolute;z-index:11;top:58px;left:10px;width:min(250px,calc(100% - 20px));background:#f7edf9ed}
.kitchen-guide button{font:700 12px system-ui;padding:7px 11px;border-radius:10px;border:1px solid #b49dc6;background:#f4e9f8;color:#382946;cursor:pointer}
.kitchen-guide button:focus-visible{outline:2px solid #8557b5;outline-offset:2px}
.kitchen-guide button:disabled{opacity:.55}
.kitchen-guide p{margin:2px 0 6px;color:#3d2e48;font-size:13px}
.kitchen-guide strong{display:block;color:#694883;font-size:12px}
.kitchen-guide-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.kitchen-guide-actions button{min-height:44px}
.kitchen-guide-actions [data-guide-action]{color:#33263b;background:#f1dab8;border-color:#cbaa80}
.kitchen-guide-mark{position:absolute;inline-size:44px;block-size:44px;transform:translate(-50%,-50%);border:2px solid #ffe6a1;border-radius:50%;box-shadow:0 0 12px #ffb969;pointer-events:none}
.kitchen-near{position:absolute;right:10px;top:61px;display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;max-inline-size:calc(100% - 20px)}
.kitchen-near button{min-height:44px}
.kitchen-ui [data-status]{position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);width:max-content;max-width:80%;margin:0;padding:6px 10px;border-radius:8px;background:#38283df0;color:#fff2dc;font-size:12px;pointer-events:none}
.kitchen-guide[hidden],.kitchen-guide-mark[hidden],.kitchen-near[hidden],.kitchen-ui [data-status][hidden]{display:none!important}
@media(max-width:600px){
  .monster-room:has(>.room-3d-stage[data-kitchen-mode]){min-height:clamp(318px,57svh,450px)}
  .kitchen-hint{left:auto;right:9px;transform:none;max-width:calc(100% - 116px);font-size:11px}
  .kitchen-ui.has-held .kitchen-hint{right:9px;bottom:64px;max-width:calc(100% - 116px)}
  .kitchen-ui.has-held:has([data-snack]:not([hidden])) .kitchen-hint{bottom:112px}
  .kitchen-ui .kitchen-table{box-sizing:border-box;width:min(300px,calc(100% - 24px));max-height:calc(100% - 118px);overscroll-behavior:contain}
  .kitchen-delivery .kitchen-table{max-height:calc(100% - 136px)}
  .kitchen-table :is(textarea,input){font-size:16px}
  .kitchen-table-actions button{min-height:44px}
}
@media(orientation:landscape) and (max-height:520px){
  .monster-room:has(>.room-3d-stage[data-kitchen-mode]){height:clamp(160px,calc(100svh - 168px),320px);min-height:0;aspect-ratio:auto}
  .room-3d-stage[data-kitchen-mode] .room-joystick{width:clamp(58px,17svh,76px);bottom:9px;left:9px}
  .kitchen-guide{padding:6px 9px;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8px;align-items:center}
  .kitchen-guide p{margin:2px 0 0;grid-column:1;font-size:12px}
  .kitchen-guide-actions{grid-column:2;grid-row:1 / 3;justify-content:flex-end}
  .kitchen-hint,.kitchen-ui.has-held .kitchen-hint{left:50%;transform:translateX(-50%);right:auto;max-width:calc(100% - 220px);bottom:8px}
  .kitchen-ui [data-exit],.kitchen-ui [data-guide-open]{top:7px;min-height:40px}
  .kitchen-near{top:52px}
  .kitchen-ui .kitchen-table{top:50px;max-height:calc(100% - 58px)}
}
`;

export function mountRoomKitchen({scene,stage,hud,canvas,renderer,roomCamera,box,disposeScene,windowTexture,role='lynn',api,sharedRequest,reducedMotion,onToggle,dinner}) {
  let active=false,model=null,selected=null,heldOnReturn=null,mealId=null,pointer=null,shareId=null,note='',remote={},netBusy=false,dead=false;
  let state=freshKitchen(),flow=fillState(),notice='',until=0,jugTask=null,deskNote='',deskRoom=role,servedAt=0;
  let yaw=0,pitch=-.075,aspect=1,aimedItem=null,aimAfter=0,walkCycle=0,eyeSway=0;
  const key='lynn:kitchen:v1:'+role;
  try{
    const draft=JSON.parse(sessionStorage.getItem(key));
    state=restoreKitchen(draft?.state);heldOnReturn=typeof draft?.held==='string'&&canPick(state,draft.held)?draft.held:null;mealId=typeof draft?.mealId==='string'?draft.mealId:null;shareId=draft?.shareId||null;note=draft?.note||'';deskNote=draft?.deskNote||'';
    deskRoom=['lynn','david'].includes(draft?.deskRoom)?draft.deskRoom:role;
    servedAt=state.served&&Number.isFinite(draft?.servedAt)?draft.servedAt:0;
  }catch{}
  const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({state,held:active?(bite?null:selected):heldOnReturn,mealId,shareId,note,deskNote,deskRoom,servedAt}));}catch{}};
  const plateHeat=()=>{const age=Date.now()-servedAt;return state.served&&age>=0?Math.max(0,Math.min(1,(240000-age)/150000)):0;};
  const c=new T.PerspectiveCamera(55,1,.055,30);
  c.rotation.order='YXZ';
  const walkPos=new T.Vector3(-.63,1.57,2.34);
  const ray=new T.Raycaster(),ndc=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),0);
  const tmp=new T.Vector3(),hallDoor=buildEntrance(scene,box);
  const preventKitchenMenu=e=>{if(active)e.preventDefault();};
  canvas.addEventListener('contextmenu',preventKitchenMenu);
  const entry=make('button','进入小厨房','room-light-trigger kitchen-entry');entry.type='button';entry.hidden=true;
  const style=make('style');style.textContent=css;stage.append(style);hud.append(entry);
  const ui=make('div',null,'kitchen-ui');ui.hidden=true;
  ui.innerHTML='<button type="button" data-exit>← 返回走廊</button><p class="kitchen-hint"></p><button type="button" data-snack hidden>吃掉</button><button type="button" data-setdown hidden>放下</button><button type="button" data-name-dish hidden>给菜起名</button><form class="kitchen-table" aria-label="给菜起名" hidden><h3>给菜起个名字</h3><p data-meal-details></p><label for="lynn-kitchen-dish-name">菜名</label><input id="lynn-kitchen-dish-name" data-dish-title type="text" maxlength="72" placeholder="比如：小米辣炒鸡蛋"><div class="kitchen-table-actions"><button type="submit">保存菜名</button><button type="button" data-close-name>关闭</button><button type="button" data-new-dish>收碗，开新一锅</button></div></form><aside class="kitchen-table" aria-label="共用餐桌" hidden><h3>给对方留一份</h3><p data-incoming></p><p data-outgoing></p><textarea aria-label="给对方留句话" placeholder="给对方留句话"></textarea><div class="kitchen-table-actions"><button type="button" data-put>留一份</button><button type="button" data-take hidden>收下</button><button type="button" data-shared-eat hidden>吃这份菜</button><button type="button" data-close>关闭</button></div><p role="status" data-kitchen-net></p></aside>';
  ui.insertAdjacentHTML('beforeend','<button type="button" data-guide-open>料理指引</button><section class="kitchen-guide" aria-label="番茄炒蛋上手指引" hidden><strong></strong><p></p><div class="kitchen-guide-actions"><button type="button" data-guide-action></button><button type="button" data-guide-skip>跳过</button></div></section><i class="kitchen-guide-mark" aria-hidden="true" hidden></i><div class="kitchen-near" aria-label="附近可操作物件" hidden><button type="button" data-near-action></button></div><p data-status role="status" hidden></p>');
  stage.append(ui);
  const find=s=>ui.querySelector(s);
  const table=find('aside.kitchen-table'),field=table.querySelector('textarea'),netStatus=find('[data-kitchen-net]'),hint=find('.kitchen-hint'),setdown=find('[data-setdown]');
  const naming=find('form'),dishInput=find('[data-dish-title]'),nameButton=find('[data-name-dish]');
  const guide=find('.kitchen-guide'), guideOpen=find('[data-guide-open]'), guideAction=find('[data-guide-action]'), guideSkip=find('[data-guide-skip]'), mark=find('.kitchen-guide-mark'), closeAction=find('[data-near-action]'), cookingStatus=find('[data-status]');
  const sceneFrame=stage.closest('.monster-room');
  const landscape=matchMedia('(orientation:landscape) and (max-height:520px)');
  const alignKitchen=()=>{
    if(document.fullscreenElement===stage)return;
    requestAnimationFrame(()=>{if(active)stage.scrollIntoView({block:'start',behavior:'instant'});});
  };
  landscape.addEventListener?.('change',alignKitchen);
  function dockGuide(){if(document.fullscreenElement===stage||!sceneFrame)stage.append(guide);else sceneFrame.insertAdjacentElement('afterend',guide);}
  dockGuide();document.addEventListener('fullscreenchange',dockGuide);
  const stations={fridge:[-2.23,-.98],stove:[-.10,-1.29],table:[-.48,.36]};
  const guideKey='lynn:kitchen-intro:v1:'+role;
  let guideShown=true, guidedStir=null, normalAction=null;
  try{guideShown=localStorage.getItem(guideKey)!=='seen';}catch{}
  const dock=new T.Vector3(), projection=new T.Vector3();
  const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function dismissGuide(){
    guideShown=false;try{localStorage.setItem(guideKey,'seen');}catch{}
    updateUI();guideOpen.focus({preventScroll:true});
  }
  guideSkip.onclick=dismissGuide;
  guideOpen.onclick=()=>{guideShown=!guideShown;if(!guideShown){dismissGuide();return;}updateUI();guideAction.focus({preventScroll:true});};
  function guidePlan(){
    if(state.served){
      if(state.bowlSpot==='table'||myDesk())return [5,'菜已经上桌。接下来可以给它起名、试吃，或者自由料理。','开始自由料理','done',null,null];
      return selected==='bowl'?[5,'把餐碗放到餐桌上。','放到餐桌','table','table','table']:
        [5,'端起刚盛好的菜。','端起餐碗','bowl','bowl','stove'];
    }
    if(selected==='pot')return [4,'对着餐碗盛出。','盛到餐碗','bowl','bowl','stove'];
    if(selected==='tomato'||selected==='egg')return [3,selected==='egg'?'在锅边敲开鸡蛋。':'把番茄放入锅里。',selected==='egg'?'把鸡蛋敲进锅':'把番茄放进锅','pot','pot','stove'];
    const missing=['tomato','egg'].find(x=>!mealFoodIds(state).includes(x)&&canPick({...state,open:true},x));
    if(missing&&!selected){
      if(!state.open)return [1,'先打开冰箱。今天做番茄炒蛋，番茄也可以先放上案板切。','打开冰箱','fridge','fridge','fridge'];
      return [2,missing==='tomato'?'从冰箱里拿一个番茄。':'再从冰箱里拿一个鸡蛋。',missing==='tomato'?'拿番茄':'拿鸡蛋',missing,missing,state.spots[missing]==='fridge'?'fridge':'stove'];
    }
    if(selected==='oil')return [3,'往锅里倒一点油。','倒一点油','dose','pot','stove'];
    if(selected==='spoon')return [3,'翻动锅里的食材，也可以用手指在锅里拖动。','翻炒一下','stir','pot','stove'];
    if(selected)return [3,'先放下手里的物品，再接着做。','放下'+label(selected),'put',null,null];
    if(!state.hot)return [3,'转动灶台旋钮开火。','开火','knob','knob','stove'];
    if(!state.oil&&!state.water)return [3,'先拿油瓶。','拿油瓶','oil','oil','stove'];
    if(!canServe(state))return [3,'拿锅铲翻炒几下。','拿锅铲','spoon','spoon','stove'];
    return [4,'关掉指引也可以继续自由做菜。现在端起炒锅准备盛盘。','端起炒锅','pot','pot','stove'];
  }
  function atStation(place){
    if(!place)return true;
    const [x,z]=stations[place];return Math.hypot(walkPos.x-x,walkPos.z-z)<.72;
  }
  const stationNames={fridge:'冰箱',stove:'炉台',table:'餐桌'};
  function face(target){
    const fallback=target==='fridge'?[stations.fridge[0],1.43,-2.2]:target==='table'?[.99,.84,.27]:[simmer.x,simmer.y,simmer.z];
    const obj=model.targets.get(target);
    if(obj)obj.getWorldPosition(dock);else dock.set(...fallback);
    const dx=dock.x-walkPos.x,dz=dock.z-walkPos.z;
    if(Math.hypot(dx,dz)<.05)return;
    yaw=Math.atan2(-dx,-dz);pitch=Math.atan2(dock.y-walkPos.y,Math.hypot(dx,dz));pose();
  }
  function gotoStation(place,target){
    const [x,z]=stations[place];walkPos.set(x,1.57,z);eyeSway=0;face(target);updateUI();
  }
  guideAction.onclick=()=>{
    if(!active||bite||jugTask||guidedStir)return;
    const [, , ,id,target,station]=guidePlan();
    if(id==='done'){dismissGuide();return;}
    if(id==='put'){setdown.click();return;}
    if(!atStation(station)){gotoStation(station,target);return;}
    if(id==='dose'){if(dose('oil',new T.Vector3(simmer.x,simmer.y,simmer.z))){model.endSeasoning(performance.now()+250);model.dropFood('oil','rest');selected=null;save();updateUI();}return;}
    if(id==='stir'){
      if(!state.oil&&!state.water){show('先往锅里倒油或加水。');return;}
      guidedStir={elapsed:0,travel:0};guideAction.disabled=true;return;
    }
    interact(id);
  };
  closeAction.onclick=()=>{if(normalAction){interact(normalAction);canvas.focus({preventScroll:true});}};
  function updateGuide(){
    if(!active)return;
    guideOpen.setAttribute('aria-expanded',String(guideShown));
    const panelOpen=!table.hidden||!naming.hidden;
    guideOpen.hidden=panelOpen;
    guide.hidden=!guideShown||panelOpen;
    const [step,hintText,button,,target,station]=guidePlan();
    if(!guide.hidden){
      setText(guide.querySelector('strong'),step+' / 5 · 番茄炒蛋');
      setText(guide.querySelector('p'),hintText);
      setText(guideAction,atStation(station)?button:'到'+stationNames[station]+'旁');
      setText(guideSkip,step===5&&state.bowlSpot==='table'?'关闭':'跳过');
      guideAction.disabled=!!(jugTask||guidedStir||bite);
    }
    const chosen=aimedItem&&['fridge','knob','pot','table','bowl'].includes(aimedItem)?aimedItem:
      !selected?(atStation('fridge')?'fridge':atStation('stove')?'pot':null):null;
    normalAction=chosen;
    closeAction.parentElement.hidden=guideShown||panelOpen||!chosen;
    if(chosen)setText(closeAction,chosen==='fridge'?(state.open?'关闭冰箱':'打开冰箱'):chosen==='pot'?(selected?'放进炒锅':canServe(state)?'端起炒锅':'查看炒锅'):chosen==='knob'?'调火力':chosen==='bowl'?'端起餐碗':'操作餐桌');
    mark.hidden=true;
    if(!guide.hidden&&target&&model?.targets.has(target)){
      model.targets.get(target).getWorldPosition(projection);projection.project(c);
      if(projection.z>-1&&projection.z<1&&Math.abs(projection.x)<.91&&Math.abs(projection.y)<.88){
        mark.hidden=false;mark.style.left=(50+50*projection.x)+'%';mark.style.top=(50-50*projection.y)+'%';
      }
    }
    cookingStatus.hidden=!notice||panelOpen;
    if(notice)setText(cookingStatus,notice);
  }
  const roomDish=()=>state.title?'《'+state.title+'》':dishName(dishType(state));
  const sharedDish=item=>item.title?'《'+item.title+'》':dishName(item.dish);
  const other=role==='lynn'?'david':'lynn';
  const delivery=mountRoomDelivery(scene,roomCamera,box,disposeScene,role,reducedMotion);
  const deliveryUI=make('div',null,'kitchen-ui kitchen-delivery');stage.append(deliveryUI);
  deliveryUI.innerHTML='<p class="kitchen-hint" data-eat-hint role="status" hidden></p><p class="kitchen-hint" data-carry-hint hidden></p><button type="button" data-delivery-open hidden></button><aside class="kitchen-table" aria-label="房间餐桌" hidden><h3 data-desk-heading></h3><p data-desk-meals></p><div class="kitchen-table-actions"><button type="button" data-desk-set hidden>放到桌上</button><button type="button" data-desk-send hidden>留给对方</button><button type="button" data-desk-take hidden>收下这份菜</button><button type="button" data-desk-eat hidden>吃自己的菜</button><button type="button" data-gift-eat hidden>吃对方做的菜</button><button type="button" data-desk-pick hidden>重新端起</button><button type="button" data-desk-clear hidden>收碗，开新一锅</button><button type="button" data-dine hidden>坐下吃面</button><button type="button" data-memory hidden>晚餐纪念卡</button><button type="button" data-desk-close>关闭</button></div><p data-desk-status role="status"></p></aside>';
  const dfind=s=>deliveryUI.querySelector(s),deliveryPanel=dfind('aside'),deliveryOpen=dfind('[data-delivery-open]');
  const carryHint=dfind('[data-carry-hint]');
  const journal=mountTastingJournal({stage,role,api,dishName,canvas}); journal.attach(table);journal.attach(deliveryPanel);
  const deskStatus=dfind('[data-desk-status]');
  let tableZone=null,nearDesk=null,nextDeliveryCheck=0,cachedState=null,cachedMeal=null;
  const carrying=()=>state.served&&state.bowlSpot==='carried';
  const myDesk=()=>state.served&&state.bowlSpot==='desk';
  const roomServing=m=>m?.destination==='room'&&!m.takenAt?m:null;
  const onDeskAt=zone=>myDesk()&&deskRoom===zone;
  const occupied=zone=>onDeskAt(zone)||!!roomServing(zone===role?remote.incoming:remote.mine);
  let bite=null;
  function readyGift(m,place){return m?.destination===place&&!m.eatenAt?m:null;}
  const openCard=z=>remote.cards?.[z]?.note;
  const atWork=zone=>!!zone&&((zone==='lynn'&&dinner)||carrying()||onDeskAt(zone)||openCard(zone)||(zone===role?remote.incoming?.destination==='room':remote.mine?.destination==='room'));
  function plate(){
    if(cachedState!==state){cachedState=state;cachedMeal=state.served?{dish:dishType(state),food:mealFoodIds(state),visual:mealVisual(state)}:null;}
    return cachedMeal;
  }
  function closeDelivery(focus=true){
    deliveryPanel.hidden=true;tableZone=null;deskStatus.textContent='';
    if(focus)canvas.focus({preventScroll:true});
  }
  function clearMeal(){
    model?.clearFalls();state=freshKitchen();flow=fillState();heldOnReturn=null;mealId=null;shareId=null;note='';deskNote='';deskRoom=role;servedAt=0;field.value='';save();
  }
  function renderDelivery(){
    if(!tableZone)return;
    const own=tableZone===role,carried=carrying(),onDesk=onDeskAt(tableZone),full=occupied(tableZone),incoming=own?roomServing(remote.incoming):null;
    const outgoing=own?null:roomServing(remote.mine);
    dfind('[data-desk-heading]').textContent=names[tableZone]+' 的桌上';
    const lines=[];
    const dining=tableZone==='lynn'&&dinner;
    dfind('[data-dine]').hidden=!dining||carried;
    dfind('[data-memory]').hidden=!dining||!dinner?.state.card;
    if(dining&&!carried)lines.push(dinner.state.count===4?'你的面吃完啦，还可以坐下陪对方。':'两碗热面已经摆好。坐在桌边，等对方一起开动。');
    if(carried)lines.push('手里端着'+roomDish()+'。');
    if(onDesk)lines.push('放在桌上：'+roomDish());
    if(carried)lines.push(full?'桌上没有空位，菜先留在手里。':'有一个空位。放到桌上只在本机显示，不会发给对方。');
    const card=remote.cards?.[tableZone];if(card?.note)lines.push(names[tableZone]+' 的桌边便签 · '+card.title+'\n'+card.note);
    else if(onDesk&&deskNote)lines.push('桌边便签：'+deskNote);
    const last=own?remote.incoming:remote.mine;
    if(last?.destination==='room'&&last.takenAt)lines.push(sharedDish(last)+(last.eatenAt?' · 已享用':' · 已收下')+(last.note?'\n'+last.note:''));
    if(incoming)lines.push(names[other]+' 送来了'+sharedDish(incoming)+'。'+(incoming.note?'\n'+incoming.note:''));
    if(outgoing)lines.push('你留下了'+sharedDish(outgoing)+'，等 '+names[other]+' 来收。'+(outgoing.note?'\n'+outgoing.note:''));
    dfind('[data-desk-meals]').textContent=lines.join('\n\n')||'桌上暂时没有新餐点。';
    const set=dfind('[data-desk-set]');set.hidden=!carried;set.disabled=full;
    const send=dfind('[data-desk-send]');send.hidden=!onDesk||!shared;
    const take=dfind('[data-desk-take]');take.hidden=!incoming;take.disabled=netBusy||!api;
    dfind('[data-desk-pick]').hidden=!onDesk;
    dfind('[data-desk-clear]').hidden=!onDesk;
    dfind('[data-desk-eat]').hidden=!(onDesk||carried);
    const ge=dfind('[data-gift-eat]');ge.hidden=!own||!readyGift(remote.incoming,'room');ge.disabled=netBusy;

  }
  function refreshRoom(){
    if(!api||netBusy)return;
    nextDeliveryCheck=performance.now()+30000;
    network(async()=>{remote=await api('/room/kitchen');return '';},deskStatus);
  }
  function openDelivery(zone){
    if(bite||!atWork(zone))return false;
    tableZone=zone;
    deskStatus.textContent='';deliveryPanel.hidden=false;renderDelivery();
    dfind(carrying()&&!occupied(zone)?'[data-desk-set]':'[data-desk-close]').focus({preventScroll:true});
    return true;
  }
  function placeAtDesk(){
    if(!carrying()||!tableZone)return;
    if(delivery.near(true)!==tableZone){deskStatus.textContent='再走近餐桌一点。菜还在手里。';return;}
    if(occupied(tableZone)){renderDelivery();deskStatus.textContent='桌上没有空位，菜还在手里。';return;}
    const next=kitchenAction(state,'bowl','desk');
    if(!next)return;
    deskRoom=tableZone;deskNote='';state=next;heldOnReturn=null;save();renderDelivery();
    deskStatus.textContent='已放到桌上，只在本机显示。';
    dfind('[data-desk-pick]').focus({preventScroll:true});
  }
  deliveryOpen.onclick=()=>{
    if(!openDelivery(nearDesk))return;
    if(carrying()&&!occupied(nearDesk))placeAtDesk();
  };
  dfind('[data-dine]').onclick=()=>{
    if(tableZone!=='lynn'||carrying()||!dinner||bite)return;
    closeDelivery();dinner.join();
  };
  dfind('[data-memory]').onclick=()=>dinner?.read();
  dfind('[data-desk-close]').onclick=()=>closeDelivery();
  dfind('[data-desk-set]').onclick=placeAtDesk;
  dfind('[data-desk-pick]').onclick=()=>{
    if(!onDeskAt(tableZone))return;
    state=kitchenAction(state,'bowl','carried');save();closeDelivery();
  };
  dfind('[data-desk-clear]').onclick=()=>{
    if(onDeskAt(tableZone)){clearMeal();closeDelivery();}
  };
  dfind('[data-desk-send]').onclick=event=>{
    if(!onDeskAt(tableZone)||delivery.near(true)!==tableZone)return;
    if(!shared?.openFromRoom(event.currentTarget))deskStatus.textContent='暂时连不上共用餐桌，菜还在桌上。';
  };
  dfind('[data-desk-take]').onclick=()=>network(async()=>{
    const dish=roomServing(remote.incoming);
    if(tableZone!==role||!dish)return;
    await takeMeal(dish.id);
    return '你收下了'+sharedDish(dish)+'。';
  },deskStatus);
  function updateDelivery(free,now){
    delivery.sync(plate(),state.bowlSpot,deskRoom,roomServing(remote.incoming),roomServing(remote.mine),active,now,plateHeat());
    deliveryUI.hidden=active;
    if(active)return;
    nearDesk=delivery.near(free);
    if(tableZone&&nearDesk!==tableZone&&!netBusy)closeDelivery(false);
    deliveryOpen.hidden=!atWork(nearDesk)||!deliveryPanel.hidden;
    if(bite)deliveryOpen.hidden=true;
    if(!deliveryOpen.hidden)setText(deliveryOpen,carrying()&&!occupied(nearDesk)?'放到桌上':'查看 '+names[nearDesk]+' 的餐桌');
    carryHint.hidden=!carrying()||!deliveryPanel.hidden;
    if(!carryHint.hidden){
      const text=roomDish()+' · 端到房间桌边再放下';
      if(carryHint.textContent!==text)carryHint.textContent=text;
    }
    if(!nextDeliveryCheck||(nearDesk&&now>=nextDeliveryCheck))refreshRoom();
    tickBite(now,false);
  }
  function interactRoom(free,point=null){
    if(!deliveryPanel.hidden){closeDelivery();return true;}
    return openDelivery(delivery.near(free,point));
  }
  const closeName=()=>{naming.hidden=true;canvas.focus({preventScroll:true});};
  nameButton.onclick=()=>{
    if(!state.served||selected||myDesk())return;
    const actual=mealDetails(state);
    find('[data-meal-details]').textContent='入锅：'+actual.food.join('、')
      +(actual.water?'（加了水）':'')+'\n调味：'+(actual.flavor.join('、')||'没有加调料')+(panSummary()?'\n出锅时：'+panSummary():'');
    table.hidden=true;naming.hidden=false;dishInput.value=state.title;dishInput.focus({preventScroll:true});
  };
  find('[data-close-name]').onclick=closeName;
  naming.onsubmit=e=>{
    e.preventDefault();state=nameDish(state,dishInput.value);save();
    closeName();show(state.title?'菜名已保存：'+roomDish():'已恢复默认菜名。');renderTable();
  };
  find('[data-new-dish]').onclick=()=>{
    clearMeal();closeName();show('餐碗收好了，可以开新一锅。');
  };
  field.value=note;field.oninput=()=>{note=field.value;save();};
  const label=id=>isPiece(id)?labels[pieceKind(id)]+'块':labels[id]||'餐桌';
  const loose=id=>id==='shells'||id==='bowl'||ingredients.includes(id)||tools.includes(id)||isPiece(id);
  const food=id=>ingredients.includes(id)||isPiece(id);
  const show=(s,ms=2200)=>{notice=s;until=performance.now()+ms;updateUI();};
  function panSummary(){
    const groups=new Map();
    for(const [id,level] of Object.entries(state.cook)){
      const label=labels[isPiece(id)?pieceKind(id):id],phase=phaseName(level);
      if(!groups.has(label))groups.set(label,new Set());groups.get(label).add(phase);
    }
    return [...groups].map(([id,phases])=>id+'：'+[...phases].join('/')).join(' · ');
  }
  function contextual(id){
    if(!id)return '';
    if(id==='exit')return selected==='bowl'?'端着菜出门':'点门返回走廊';
    if(selected){
      const what=label(selected);
      if(id==='bin')return '点垃圾桶丢掉'+what;
      if(id==='pot')return selected==='jug'?(state.jugFull?'点炒锅倒水':'空壶 · 先去水龙头接水')
        : selected==='egg'?'点锅沿敲蛋':'点炒锅放入'+what;
      if(id==='faucet')return state.jugFull?'水壶已经接满了':'点水龙头接水';
      if(id==='board')return '点案板放下'+what;
      if(id==='counter'||id==='serve-counter')return '点台面放下'+what;
      if(id==='bowl'&&selected==='pot')return '点餐碗盛出';
      if(id==='table')return '点餐桌放下餐碗';
      if(id==='mix')return '点碗沿敲蛋';
      if(id==='fridge')return '点冰箱放回'+what;
      return '';
    }
    if(id==='fridge')return state.open?'点一下关冰箱':'点一下开冰箱';
    if(id==='knob')return model.heatStatus(state)+' · 点旋钮换火力';
    if(id==='faucet')return '水龙头 · 拿空水壶过来接';
    if(id==='bin')return '垃圾桶 · 可以丢掉蛋壳和不用的食材';
    if(id==='pot')return [panSummary(),canServe(state)?'点锅盛菜':model.heatStatus(state)].filter(Boolean).join(' · ');
    if(id==='bowl')return '点一下端起'+roomDish();
    if(id==='table')return '点餐桌查看留餐';
    return '点一下拿起'+label(id);
  }
  function startBite(id,caption,meal=null,ticket=null){
    bite={id,caption,meal,ticket,start:performance.now(),duration:reducedMotion?300:1250};
    if(!active){closeDelivery(false);dfind('[data-eat-hint]').hidden=false;dfind('[data-eat-hint]').textContent='正在吃'+caption+'。';}
    if(active){save();table.hidden=true;show('正在吃'+caption+'。',bite.duration);}
  }
  function tickBite(now,inKitchen){
    if(!bite)return 0;
    const t=Math.min(1,Math.max(0,(now-bite.start)/bite.duration));
    const u=reducedMotion?0:Math.sin(Math.PI*t)**1.3;
    if(bite.meal)delivery.taste(bite.meal,inKitchen?c:roomCamera,inKitchen?model.scene:scene,u);
    if(t<1)return u;
    const {caption:label,ticket}=bite;bite=null;delivery.endTaste();
    dfind('[data-eat-hint]').hidden=true;
    if(inKitchen){selected=null;model.cancelDrag();show('吃完了'+label+'。');}else renderDelivery();
    if(ticket)journal.afterMeal(ticket);
    return 0;
  }
  function eatOwnPlate(){
    const caption=roomDish(),meal=plate(),ticket={id:uid(),cook:role,title:state.title,dish:meal.dish};
    clearMeal();selected=null;startBite('meal',caption,meal,ticket);
  }
  const eatHeld=find('[data-snack]');
  eatHeld.onclick=()=>{
    if(bite||!selected)return;
    const id=selected;
    if(id==='bowl'&&state.served){eatOwnPlate();}
    else{
      const next=eatIngredient(state,id);if(!next)return;
      startBite(id,label(id));state=next;save();updateUI();
    }
  };
  dfind('[data-desk-eat]').onclick=()=>{
    if(bite||!(carrying()||onDeskAt(tableZone)))return;
    closeDelivery();eatOwnPlate();
  };
  function eatGift(place,status){
    if(bite||!readyGift(remote.incoming,place))return;
    network(async()=>{
      const m=remote.incoming,res=await api('/room/kitchen/'+encodeURIComponent(m.id)+'/eat',{method:'POST'});
      remote={...remote,incoming:res.serving};startBite('meal',sharedDish(m),m,{id:m.id,title:m.title,dish:m.dish,cook:other});return '吃完后仍可查看随餐留言。';
    },status);
  }
  dfind('[data-gift-eat]').onclick=()=>eatGift('room',deskStatus);
  find('[data-shared-eat]').onclick=()=>eatGift('shared',netStatus);
  function updateUI(){
    stage.dataset.kitchenAirborne=String(model?.falling||0);
    stage.dataset.kitchenState=state.served?'served':state.water?'simmer':state.oil?'fry':'prep';
    if(selected)stage.dataset.kitchenHeld=selected;else delete stage.dataset.kitchenHeld;
    eatHeld.hidden=!!bite||!(snackFoods.includes(selected)||selected==='bowl'&&state.served);
    if(!eatHeld.hidden)eatHeld.textContent='吃'+(selected==='bowl'?'这碗菜':label(selected));
    setdown.hidden=!!bite||!selected;setdown.disabled=!!jugTask;
    nameButton.hidden=!state.served||!!selected||myDesk();
    nameButton.textContent=state.title?'改菜名':'给菜起名';
    ui.classList.toggle('has-held',!!selected||state.served);
    if(selected)setdown.textContent='放下'+label(selected);
    let words;
    if(selected==='bowl')words=roomDish()+' · 可以端出厨房，也可以放在这儿';
    else if(seasonings[selected])words=labels[selected]+' · 对着锅按住'+(seasonings[selected].kind==='pour'?'倒':'撒');
    else if(selected==='knife')words='菜刀 · 在案板上的食材上按住划动';
    else if(selected==='oil')words='油瓶 · 对着锅按住倒油';
    else if(selected==='spoon')words='锅铲 · '+model.heatStatus(state)+' · 按住锅里拖动';
    else if(selected==='salt')words='盐罐 · 对着锅撒盐';
    else if(selected==='pot')words='炒锅 · 点餐碗盛出';
    else if(selected==='egg')words='鸡蛋 · 点碗或炒锅，在边沿敲开';
    else if(selected==='shells')words='蛋壳 · 点水槽旁边的垃圾桶丢掉';
    else if(selected==='jug')words=state.jugFull?'水壶里有水 · 点锅倒进去':'空水壶 · 到水槽旁点水龙头接水';
    else if(selected)words='手上：'+label(selected)+(food(selected)?' · 点物件放下，或点垃圾桶丢掉':' · 点物件放下，点地板松手');
    else if(state.served)words=roomDish()+(myDesk()?' · 放在 '+names[deskRoom]+' 的房间桌上':state.bowlSpot==='table'?' · 点餐桌可以留餐':'做好了 · 可以直接端走');
    else words='走近后点物件互动 · 电脑也可按 E';
    const value=notice||contextual(aimedItem)||words;
    if(hint.textContent!==value)hint.textContent=value;updateGuide();
  }
  function renderTable(){
    const other=names[role==='lynn'?'david':'lynn'];
    const mine=remote.mine?.destination!=='room'?remote.mine:null,incoming=remote.incoming?.destination!=='room'?remote.incoming:null;
    find('[data-outgoing]').textContent=mine ? (mine.takenAt ? other+' 已经收下你留的餐点。' : '你给 '+other+' 留了一碗，等对方来收。') : '你的餐位现在是空的。';
    find('[data-incoming]').textContent=incoming&&!incoming.takenAt
      ? other+' 给你留了'+sharedDish(incoming)+'。'+(incoming.note ? '\n'+incoming.note : '') : '暂时没有留给你的新餐点。';
    if(incoming?.takenAt)find('[data-incoming]').textContent=sharedDish(incoming)+(incoming.eatenAt?' · 已享用':' · 已收下')+(incoming.note?'\n'+incoming.note:'');
    const eat=find('[data-shared-eat]');eat.hidden=!readyGift(incoming,'shared');eat.disabled=netBusy;
    find('[data-put]').disabled=!api || netBusy || !state.served || state.bowlSpot!=='table' || !!(remote.mine&&(!remote.mine.takenAt||remote.mine.id===shareId));
    find('[data-take]').hidden=!incoming||!!incoming.takenAt;
    find('[data-take]').disabled=!api||netBusy;
    if(model)model.setSharedDishes(mine?.takenAt?null:mine,incoming?.takenAt?null:incoming);
  }
  async function network(task,status=netStatus){
    if(!api){status.textContent='登录后才能留餐。';return;}
    if(netBusy)return;
    netBusy=true;status.textContent='正在连接餐桌…';renderTable();renderDelivery();
    try{const text=await task();if(!dead)status.textContent=text || '';}
    catch(error){if(!dead)status.textContent=error.message || '餐桌暂时连不上，请重试。';}
    finally{netBusy=false;if(!dead){renderTable();renderDelivery();}}
  }
  async function takeMeal(id){
    const next=await api('/room/kitchen/'+encodeURIComponent(id)+'/take',{method:'POST'});
    remote={...remote,incoming:next.serving};
    return next.serving;
  }
  async function postMeal(destination){
    if(!shareId||remote.mine?.takenAt&&remote.mine.id===shareId){shareId=uid();save();}
    const next=await api('/room/kitchen',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({requestId:shareId,note,dish:dishType(state),title:state.title,destination,food:mealFoodIds(state),visual:mealVisual(state)})});
    if((next.serving.destination||'shared')!==destination)throw Error('这份菜已留在原来的位置，请先收下旧餐点。');
    remote={...remote,mine:next.serving};
  }
  function showTable(){
    cancelPointer();naming.hidden=true;table.hidden=false;renderTable();
    network(async()=>{remote=await api('/room/kitchen');});
  }
  find('[data-close]').onclick=()=>{table.hidden=true;canvas.focus({preventScroll:true});};
  find('[data-take]').onclick=()=>network(async()=>{
    const id=remote.incoming?.destination!=='room'&&remote.incoming?.id;if(!id)return;
    return '你收下了'+sharedDish(await takeMeal(id))+'。';
  });
  find('[data-put]').onclick=()=>network(async()=>{
    if(!state.served||state.bowlSpot!=='table')return;
    await postMeal('shared');
    clearMeal();
    return '已经给对方留在餐桌上了。';
  });

  function pose(){
    c.position.copy(walkPos);c.position.y+=eyeSway;c.rotation.set(pitch,yaw,0,'YXZ');c.updateMatrixWorld();
  }
  const shared=mountKitchenMail({stage,role,request:sharedRequest,getMeal(){
    if(!state.served||selected||(active?state.bowlSpot!=='table':!onDeskAt(tableZone)))return null;
    if(!mealId){mealId=crypto.randomUUID();save();}
    return {id:mealId,dish:dishType(state),title:state.title||'',food:mealFoodIds(state),visual:mealVisual(state)};
  },draw(mine,incoming){if(active&&model)model.setSharedDishes(mine,incoming);}});
  function enter(){
    if(active||dead||bite)return;
    model||=buildKitchenScene();
    cutDraft=[];walkCycle=eyeSway=0;active=true;selected=carrying()?'bowl':heldOnReturn&&canPick(state,heldOnReturn)?heldOnReturn:null;heldOnReturn=null;notice='';aimedItem=null;aimAfter=0;walkPos.set(-.63,1.57,2.34);
    closeDelivery(false);deliveryUI.hidden=true;
    if(selected)model.update(state,performance.now(),0,reducedMotion,flow);yaw=0;pitch=-.075;pose();
    entry.hidden=true;ui.hidden=false;table.hidden=true;stage.dataset.kitchenMode='walk';
    canvas.setAttribute('aria-label','共用小厨房：用方向键或摇杆移动，拖动环顾，走近后点真实物件或按 E。');
    renderer.shadowMap.needsUpdate=true;onToggle?.(true);updateUI();
    if(innerWidth<=600||landscape.matches)alignKitchen();
    shared?.enter();
    if(api)network(async()=>{remote=await api('/room/kitchen');});
  }
  function exit(){
    if(!active||bite&&!dead)return;
    if(selected==='bowl'&&state.served)state=kitchenAction(state,'bowl','carried')||state;
    heldOnReturn=selected&&canPick(state,selected)?selected:null;shared?.leave();
    cancelPointer();jugTask=null;guidedStir=null;model.stopJug();active=false;selected=null;ui.hidden=true;table.hidden=true;naming.hidden=true;guide.hidden=true;
    save();
    for(const key of ['kitchenMode','kitchenState','kitchenHeld','kitchenAirborne','kitchenAim'])delete stage.dataset[key];
    canvas.setAttribute('aria-label','3D 照片房间。点击后使用 W A S D 移动，拖动查看四周。');
    onToggle?.(false);renderer.shadowMap.needsUpdate=true;canvas.focus({preventScroll:true});
  }
  entry.onclick=enter;find('[data-exit]').onclick=exit;
  const direct=['fridge','knob','table','bin','faucet','exit'];
  function available(){
    if(selected==='jug')return ['faucet','pot','exit'];
    if(selected)return [...dropTargets(state,selected),...(state.open&&state.spots[selected]==='fridge'?['fridge']:[]),'exit'];
    return ['exit','fridge','knob','table','faucet','bin',...(state.served&&!myDesk()&&!carrying()?['bowl']:[]),...ingredients,...tools,'pot','mix','shells',
      ...boardParts(state).map(p=>p.id),...floorParts(state).map(p=>p.id)]
      .filter(id=>!model.isFalling(id)&&(direct.includes(id)||canPick(state,id)));
  }
  function cast(event){
    const rect=canvas.getBoundingClientRect();
    ndc.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(ndc,c);
  }
  function aimed(){ray.setFromCamera(ndc.set(0,0),c);}
  function hitRay(allow=available(),maxDist=2.22){
    const objects=allow.map(id=>model.targets.get(id)).filter(Boolean);
    if(state.open&&!selected)for(const id of ingredients)if(allow.includes(id)&&state.spots[id]==='fridge')objects.push(model.packHits[id]);
    const hits=ray.intersectObjects(objects,false).filter(h=>h.distance<maxDist);
    let hit=hits[0];
    if(state.open&&!selected&&(hit?.object===model.targets.get('fridge')||hit?.object.userData.pantryId)){
      hit=hits.find(h=>ingredients.some(id=>state.spots[id]==='fridge'&&model.targets.get(id)===h.object))||hit;
    }
    if(hit?.object.userData.pantryId)return hit.object.userData.pantryId;
    return hit ? allow.find(id=>model.targets.get(id)===hit.object) : null;
  }
  function nearTouchTarget(event,far=false){
    if(event.pointerType!=='touch')return null;
    const rect=canvas.getBoundingClientRect(),allow=far?['fridge','pot','knob','table']:available();
    let best=null,dist=Infinity;
    for(const id of ['fridge','pot','knob','table']){
      if(!allow.includes(id))continue;
      model.targets.get(id)?.getWorldPosition(dock);
      if(dock.distanceTo(c.position)>(far?20:2.26))continue;
      projection.copy(dock).project(c);
      if(projection.z<=-1||projection.z>=1)continue;
      const d=Math.hypot(event.clientX-(rect.left+rect.width*(.5+.5*projection.x)),event.clientY-(rect.top+rect.height*(.5-.5*projection.y)));
      if(d<29&&d<dist){dist=d;best=id;}
    }
    return best;
  }
  function planePoint(y){
    plane.constant=-y;
    return ray.ray.intersectPlane(plane,tmp)?tmp.clone():null;
  }
  const close=p=>!!p&&p.distanceTo(c.position)<2.25;
  const localCut=p=>[p.x-cutBoard.x,p.z-cutBoard.z];
  const localSoup=p=>[p.x-simmer.x,p.z-simmer.z];
  function onBoard(p,pad=0){
    if(!close(p))return false;
    const [x,z]=localCut(p);
    return x>boardBounds.left-pad&&x<boardBounds.right+pad&&z>boardBounds.back-pad&&z<boardBounds.front+pad;
  }
  const inPan=p=>close(p)&&Math.hypot(...localSoup(p))<=simmer.r+.018;
  function release(coords){
    if(!selected||jugTask)return false;
    if(loose(selected)){
      const next=kitchenAction(state,selected,'floor',coords);
      if(!next)return false;
      const [x,z]=coords;
      model.dropFood(selected,'floor',new T.Vector3(x,0,z));state=next;
    }else if(!['mix','pot'].includes(selected))return false;
    cancelPointer();selected=null;save();updateUI();return true;
  }
  function releaseAhead(){
    const near=1.07,from=walkPos;
    const tryAt=a=>floorLanding([from.x-Math.sin(a)*near,from.z-Math.cos(a)*near]);
    let spot=tryAt(yaw);
    // At the counter/wall, don't clamp the item into the camera's own feet.
    if(Math.hypot(spot[0]-from.x,spot[1]-from.z)<.46){
      for(const turn of [.52,-.52,.91,-.91,1.44,-1.44,2.15,-2.15]){
        const p=tryAt(yaw+turn);
        if(Math.hypot(p[0]-from.x,p[1]-from.z)>.55){spot=p;break;}
      }
    }
    return release(spot);
  }
  setdown.onclick=()=>{
    const id=selected;
    if(!id||jugTask)return;
    const rest=model.restingPoint(id);
    if(rest&&rest.distanceTo(c.position)<=1.85){
      const next=kitchenAction(state,id,'rest');
      if(next){
        model.dropFood(id,'rest');cancelPointer();selected=null;state=next;save();
        show(label(id)+'已放回台面。');
      }
    }else{
      aimed();
      const target=hitRay(dropTargets(state,id).filter(x=>x==='board'||x==='counter'||x==='table'||x==='serve-counter'));
      if(target)interact(target);
      else if(releaseAhead()&&loose(id))show(label(id)+'放在地上了，可以捡起来。');
    }
    canvas.focus({preventScroll:true});
  };
  function dose(lab,p){
    const spec=seasonings[lab];
    const next=lab==='oil'?pourOil(state):spec?addSeasoning(state,lab):shakeSalt(state);
    if(!next)return false;
    const now=performance.now();
    model.startSeasoning(p,now,lab);
    state=next;save();
    show(lab==='oil'?'锅里有 '+state.oil+' 毫升油':spec?labels[lab]+' '+state.season[lab]+' '+spec.unit:'盐 '+(state.salt/4).toFixed(2)+' 克');
    return true;
  }
  function interact(id){
    if(jugTask)return;
    notice='';
    if(id==='exit'){exit();return;}
    if(!selected){
      if(id==='table'){if(api)showTable();else if(!shared?.open())show('这是你的餐桌。端起餐碗后点桌面，就能上桌。');return;}
      if(id==='faucet'){show('拿空水壶过来接水。');return;}
      if(id==='bin'){show('拿着蛋壳或不想用的食材，再点这里丢掉。');return;}
      if(id==='fridge'||id==='knob'){
        const next=kitchenAction(state,id);
        if(next){state=next;save();show(id==='knob'?model.heatStatus(state):(state.open?'冰箱开了':'冰箱关了'));}
        return;
      }
      if(id==='pot'&&!canServe(state)){
        show(model.heatStatus(state)+' · 放入食材、开火，倒油后用锅铲翻炒。');return;
      }
      if(canPick(state,id)&&!model.isFalling(id)){selected=id;save();updateUI();}
      return;
    }
    if(!id){
      const floor=planePoint(0);
      if(close(floor)&&floor.x>=-2.73&&floor.x<=2.73&&floor.z>=-1.49&&floor.z<=2.98){
        const pos=floorLanding([floor.x,floor.z]);
        if(Math.hypot(pos[0]-floor.x,pos[1]-floor.z)<.06&&release(pos))return;
      }
      updateUI();return;
    }
    if(id==='fridge'&&state.open&&state.spots[selected]==='fridge'){
      const what=label(selected);selected=null;cancelPointer();save();show(what+'放回原位了。');return;
    }
    if(selected==='jug'&&['faucet','pot'].includes(id)){
      const next=kitchenAction(state,'jug',id);
      if(!next){show(id==='faucet'?'水壶已经接满了。':state.jugFull?'锅里已经有水。':'水壶是空的，先去水龙头接水。');return;}
      cancelPointer();jugTask={kind:id==='faucet'?'fill':'pour',time:0,next};
      show(id==='faucet'?'在水龙头下面接水…':'正在把水倒进锅…');return;
    }
    if(selected==='pot'&&model.falling){show('等食材落进锅里。');return;}
    const at=id==='board'&&isPiece(selected)?planePoint(cutBoard.y):null;
    const next=kitchenAction(state,selected,id,at?localCut(at):null);
    if(!next){
      if(id==='board')show('找一块空位置放下。');else show('手上的'+label(selected)+'还不能用在'+label(id)+'。');
      return;
    }
    const movingBowl=selected==='bowl'&&(id==='table'||id==='serve-counter');
    const cracking=selected==='egg'&&(id==='mix'||id==='pot'),discarding=id==='bin',discardLabel=discarding?label(selected):'';
    if(selected==='pot'&&next.served&&!state.served){mealId=null;servedAt=Date.now();}
    if(next!==state){
      if(movingBowl)model.dropFood('bowl',id);
      else if(cracking)model.startCrack(id);
      else if(discarding)model.dropFood(selected,'bin');
      else if(food(selected)&&['board','counter','pot'].includes(id))model.dropFood(selected,id,at);
      else model.animate(selected,id,performance.now());
    }
    state=next;selected=null;cutDraft=[];cancelPointer();save();
    if(cracking)show('敲开了鸡蛋，蛋壳留在台面的小碟上。');
    else if(discarding)show(discardLabel+'丢进垃圾桶了。');
    else if(movingBowl)show(id==='table'?roomDish()+'放到餐桌上了。':roomDish()+'放回台面了。');
    else updateUI();
  }
  function labor(){
    if(state.served)return null;
    if(selected==='knife'&&canUseKnife(state)&&!model.falling)return 'cut';
    if(selected==='spoon'&&(state.oil||state.water))return 'stir';
    if(selected==='oil')return 'oil';
    if(selected==='salt'||seasonings[selected])return selected;
    return null;
  }
  function attemptWork(){
    const lab=labor(),p=lab?planePoint(lab==='cut'?cutBoard.y:simmer.y):null;
    return lab&&(lab==='cut'?onBoard(p,.022):inPan(p))?{lab,p}:null;
  }
  let cutDraft=[];
  function sample(path,p){
    if(!p||path.at(-1)?.distanceTo(p)<.002)return;
    // Keep both endpoints and remove the least visible bend first.
    if(path.length>=MAX_POINTS){
      let remove=1,loss=Infinity;
      for(let i=1;i<path.length-1;i++){
        const a=path[i-1],b=path[i],c=path[i+1];
        const dx=c.x-a.x,dz=c.z-a.z,span=dx*dx+dz*dz;
        const u=T.MathUtils.clamp(((b.x-a.x)*dx+(b.z-a.z)*dz)/Math.max(span,1e-9),0,1);
        const error=(b.x-a.x-u*dx)**2+(b.z-a.z-u*dz)**2;
        if(error<loss){loss=error;remove=i;}
      }
      path.splice(remove,1);
    }
    path.push(p);
  }
  function cancelPointer(finishSeasoning=false){
    const id=pointer?.id;pointer=null;
    if(finishSeasoning)model?.endSeasoning(performance.now());else model?.cancelDrag();
    releaseSpoon(flow);
    if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  }
  function pointerDown(event){
    if(jugTask||bite)return;
    const twoFinger=!!pointer&&event.pointerType==='touch'&&pointer.type==='touch'&&pointer.id!==event.pointerId;
    const lookOnly=event.button===2||twoFinger;
    if(!lookOnly&&event.button!==0)return;
    if(twoFinger)cancelPointer();
    if(pointer)return;
    if(selected!=='knife')cutDraft=[];
    if(!naming.hidden){closeName();return;}
    if(!table.hidden){table.hidden=true;return;}
    cast(event);
    const work=lookOnly?null:attemptWork(),p=work?.p;
    const joining=work?.lab==='cut'&&cutDraft.at(-1)?.distanceTo(p)<.024;
    const path=work?.lab==='cut'?(joining?cutDraft.slice():[p]):[];
    if(joining)sample(path,p);
    pointer={id:event.pointerId,type:event.pointerType,lookOnly,x:event.clientX,y:event.clientY,moved:false,lab:work?.lab,
      path,previous:p,travel:0,due:0};
    if(work?.lab==='cut'){model.dragTo('knife',p,0,-.21);model.bladeLine(path);}
    else if(work?.lab==='stir'){moveSpoon(flow,localSoup(p));model.dragTo('spoon',p,0,-.24);}
    else if(work?.lab&&dose(work.lab,p))pointer.due=performance.now()+340;
    canvas.setPointerCapture(event.pointerId);event.preventDefault();
  }
  function pointerMove(event){
    if(pointer?.id!==event.pointerId)return;
    const obj=pointer;
    if(obj.lab==='cut'){
      const samples=event.getCoalescedEvents?.()||[];
      for(const e of samples.length?samples:[event]){
        cast(e);const p=planePoint(cutBoard.y);
        if(!onBoard(p,.028)){obj.previous=null;continue;}
        const prev=obj.previous||obj.path.at(-1)||p;
        if(prev.distanceTo(p)>.001) obj.dir=Math.atan2(p.z-prev.z,p.x-prev.x);
        sample(obj.path,p);obj.previous=p;
      }
      if(obj.previous){model.dragTo('knife',obj.previous,obj.dir||0,-.23);model.bladeLine(obj.path);}
      return;
    }
    if(obj.lab){
      cast(event);const p=planePoint(obj.lab==='cut'?cutBoard.y:simmer.y);
      if(!(obj.lab==='cut'?onBoard(p,.028):inPan(p))){
        if(obj.lab==='stir')releaseSpoon(flow);
        else if(obj.lab!=='cut')model.endSeasoning(performance.now());
        if(obj.lab!=='cut')obj.previous=null;
        return;
      }
      const prev=obj.previous||p,dir=Math.atan2(p.z-prev.z,p.x-prev.x);obj.previous=p;
      if(obj.lab==='stir'){obj.travel+=moveSpoon(flow,localSoup(p));model.dragTo('spoon',p,dir,-.28);}
      else model.aimSeasoning(p);
      return;
    }
    const dx=event.clientX-obj.x,dy=event.clientY-obj.y;
    if(!obj.moved&&Math.hypot(dx,dy)<5)return;
    obj.moved=true;obj.x=event.clientX;obj.y=event.clientY;
    yaw-=dx*.004;pitch=T.MathUtils.clamp(pitch-dy*.004,-1.48,.68);pose();
  }
  function pointerUp(event){
    if(pointer?.id!==event.pointerId)return;
    const obj=pointer;
    if(event.type==='pointercancel'||event.type==='lostpointercapture'){cancelPointer();return;}
    cast(event);
    if(obj.lab==='cut'){
      const end=planePoint(cutBoard.y);
      if(onBoard(end,.032))sample(obj.path,end);
      const next=freeCut(state,obj.path.flatMap(localCut));
      cutDraft=next?[]:obj.path.length>=2?obj.path:[];
      if(next){state=next;save();show('切开了。');}
      else if(cutDraft.length)show('可以从刀线的亮点接着切，也可以在别处起笔。');
    }else if(obj.lab==='stir'){
      const next=recordMix(state,obj.travel);
      if(next){state=next;save();show(state.oil&&!state.water?(state.hot?'锅里正在翻炒 · 可以用锅盛出':'翻动了食材 · 开火后就能炒'):'搅匀了。');}
    }else if(!obj.lab&&!obj.moved&&!obj.lookOnly){
      const id=hitRay()||nearTouchTarget(event);
      if(id)interact(id);
      else {const far=hitRay(['fridge','pot','knob','table'],20)||nearTouchTarget(event,true);if(far)show('走近'+label(far)+'再操作。'+(guideShown?' 也可以用料理指引到旁边。':''));else interact(null);}
    }
    cancelPointer(!!obj.lab&&obj.lab!=='cut'&&obj.lab!=='stir');
    if(obj.lab==='cut'&&cutDraft.length)model.bladeLine(cutDraft,true);
  }
  function nearHall(free){
    const p=roomCamera.position;
    return free&&suiteZone(p.x)==='hall'&&Math.abs(p.x-center)<1.12&&p.z>hallZ-.70&&p.z<doorZ+.06;
  }
  function tryEnter(free,pointerNDC=null){
    if(!nearHall(free))return false;
    const check=pointerNDC?(ray.setFromCamera(pointerNDC,roomCamera),ray.intersectObject(hallDoor).length>0)
      :roomCamera.getWorldDirection(tmp).z>.28;
    if(check)enter();return check;
  }
  function keyAction(code){
    if(bite)return true;
    if(code==='Escape'){if(!naming.hidden)closeName();else if(!table.hidden)table.hidden=true;else exit();return true;}
    if(code==='KeyG')return releaseAhead();
    if(code==='KeyZ'&&selected==='knife'){
      if(cutDraft.length){cutDraft=[];model.cancelDrag();show('清除了还没切开的刀线。');return true;}
      const next=undoCut(state);if(next){state=next;save();show('撤销了一刀。');}return true;
    }
    if(code!=='KeyE')return false;
    if(jugTask)return true;
    if(!table.hidden){table.hidden=true;return true;}
    aimed();const work=attemptWork();
    if(work?.lab==='oil'||work?.lab==='salt'||seasonings[work?.lab]){
      if(dose(work.lab,work.p))model.endSeasoning(performance.now());return true;
    }
    const id=hitRay();if(id)interact(id);else {const far=hitRay(['fridge','pot','knob','table'],20);if(far)show('走近'+label(far)+'再操作。');else interact(null);}return true;
  }
  let nextHeatSave=0,nextGuide=0;
  function draw(now,delta,screenWidth,screenHeight,motion){
    const a=screenWidth/Math.max(1,screenHeight);
    if(aspect!==a||c.aspect!==a){
      aspect=a;c.aspect=a;c.fov=a<1?Math.min(82,T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(55/2))/a))):55;c.updateProjectionMatrix();
    }
    const paused=!!(pointer?.lab||jugTask||bite||guidedStir||!table.hidden||!naming.hidden||stage.querySelector('dialog[open]'));
    const forward=paused?0:(motion.forward||0),side=paused?0:(motion.side||0);
    const dt=T.MathUtils.clamp(delta,0,.06),steps=dt*1.44/Math.max(1,Math.hypot(forward,side));
    const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*steps;
    const dz=(-forward*Math.cos(yaw)-side*Math.sin(yaw))*steps;
    function walkable(x,z){return !(x>-.03&&x<2.04&&z>-.27&&z<1.04)&&Math.hypot(x-2.71,z+.90)>.27;}
    const x=T.MathUtils.clamp(walkPos.x+dx,-2.84,2.84),z=T.MathUtils.clamp(walkPos.z+dz,-1.56,3.12);
    const oldX=walkPos.x,oldZ=walkPos.z;
    if(walkable(x,walkPos.z))walkPos.x=x;
    if(walkable(walkPos.x,z))walkPos.z=z;
    const travelled=Math.hypot(walkPos.x-oldX,walkPos.z-oldZ);
    walkCycle+=travelled*(Math.PI*2/.78);
    const want=reducedMotion||paused||!travelled?0:Math.sin(walkCycle*2)*(selected?.004:.009);
    eyeSway+= (want-eyeSway)*(1-Math.exp(-dt*17));
    pose();
    if(notice&&now>until){notice='';updateUI();}
    if(pointer?.previous&&pointer.due&&now>=pointer.due)
      pointer.due=dose(pointer.lab,pointer.previous)?now+340:0;
    if(jugTask){
      const task=jugTask;
      task.time+=Math.min(.06,delta);
      const progress=task.time/(task.kind==='fill'?1.05:.87);
      if(progress>=1){
        state=task.next;jugTask=null;model.stopJug();save();
        show(task.kind==='fill'?'水接满了，可以拿到锅边。':'水倒进锅里了。');
      }else model.jugPose(task.kind,progress);
    }
    if(guidedStir){
      guidedStir.elapsed+=Math.min(.06,delta);const fraction=Math.min(1,guidedStir.elapsed/.65),theta=fraction*Math.PI*3.6;
      const dx=Math.cos(theta)*.10,dz=Math.sin(theta)*.10;
      guidedStir.travel+=moveSpoon(flow,[dx,dz]);
      model.dragTo('spoon',new T.Vector3(simmer.x+dx,simmer.y,simmer.z+dz),theta,-.24);
      if(fraction===1){state=recordMix(state,guidedStir.travel)||state;guidedStir=null;releaseSpoon(flow);model.cancelDrag();selected=null;save();show('翻炒好了，可以盛出。');}
    }
    stepWater(flow,delta);
    const eating=tickBite(now,true);
    model.carry(selected,c,eating);
    if(model.update(state,now,delta,reducedMotion,flow))renderer.shadowMap.needsUpdate=true;
    delivery.steamInKitchen(model.scene,c,state.served?model.props.get('bowl'):null,selected==='bowl'&&state.served,now,plateHeat());
    if(!pointer&&!jugTask&&table.hidden&&naming.hidden&&now>=aimAfter){
      aimAfter=now+92;aimed();const id=hitRay();
      if(aimedItem!==id){
        aimedItem=id;
        if(id)stage.dataset.kitchenAim=id;else delete stage.dataset.kitchenAim;
        if(!notice)updateUI();
      }else if(!notice&&(selected==='spoon'||id==='knob'||id==='pot'))updateUI();
    }
    stage.dataset.kitchenAirborne=String(model.falling);
    if(!state.served&&now>=nextHeatSave&&Object.keys(state.cook).length){save();nextHeatSave=now+2000;}
    if(now>=nextGuide){nextGuide=now+140;updateGuide();}
    renderer.render(model.scene,c);
  }
  return {
    get active(){return active;},
    draw,tryEnter,keyAction,pointerDown,pointerMove,pointerUp,cancelPointer,
    dinnerSteam:delivery.dinnerSteam,interactRoom,closeRoomCard:()=>{if(deliveryPanel.hidden)return false;closeDelivery();return true;},
    updateHall(free,now){
      entry.hidden=!nearHall(free);updateDelivery(free,now);
    },
    destroy(){
      dead=true;exit();cancelPointer();canvas.removeEventListener('contextmenu',preventKitchenMenu);
      journal.destroy();shared?.destroy();landscape.removeEventListener?.('change',alignKitchen);document.removeEventListener('fullscreenchange',dockGuide);guide.remove();style.remove();ui.remove();entry.remove();deliveryUI.remove();delivery.destroy();
      if(model){model.beam.shadow.dispose();model.releaseMaterials();disposeScene(model.scene);}
    }
  };
}
