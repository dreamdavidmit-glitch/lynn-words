// The navigation frame is independent of the aspect ratio of the atlas.
export const anchors={
  home:[-1.95,0,0,3.12], mood:[-6.1,3.65,1.9,1.03], knowledge:[8.55,2.6,-3.5,1.66],
  memory:[5.65,-3.24,2.7,1.44], david:[-10.9,-2.4,-1.1,1.42], lynn:[1.9,5.35,-3.6,1.18],
  rim:[0,0,-4,0], dawn:[-11.48,5.57,.72,.64], haven:[3.95,1.4,-7.2,1.04]
};
export const canonical=id=>typeof id==='string'&&Object.hasOwn(anchors,id)&&id!=='rim';
export const extended={vessel:'我的飞船',landmark:'地表装饰',story:'故事线',exhibit:'展览',film:'影片',creature:'星灵',occasion:'纪念日'};
export const directors=['film','story','exhibit'];
export const presets={ease:'平滑推进',cut:'直接切换',orbit:'环绕星球',sunrise:'行星日出',voyage:'飞越星云',
  lines:'星座点亮',birth:'恒星诞生',descent:'降落地表',lift:'返回星空',custom:'我的机位'};
export const surfaces={home:'Iris Bay',mood:'Mirror Lake',knowledge:'Ember Vale'};
export const props={pine:'云杉',flower:'星瓣花',lamp:'夜灯',bench:'长椅',house:'木屋',art:'雕塑',deck:'观景平台',plaque:'纪念牌',custom:'自定义装饰'};
export const hulls={porcelain:'陶瓷涂层',titanium:'拉丝钛',carbon:'碳纤维'};
export const defaultsShip={color:'#c1bbde',air:'#74e2ff',sea:'#553c82',finish:'porcelain',insignia:'✦',cabin:'arch',trim:'fin',decor:'fern'};
export const docked=name=>({name:name==='lynn'?'Lumi':'Vesper',style:{...defaultsShip,color:name==='lynn'?'#dcb6d3':'#b3c8da'}});
export const titles={home:'小词窝星球',mood:'心情月球',knowledge:'知识星球',memory:'回忆星球',david:'David 的星球',lynn:'Lynn 的星球',dawn:'初光恒星',haven:'栖光空间站'};
export const sectors={...titles,...surfaces};
export const legacy={home:'Aster 小词窝 主星球',mood:'Selene 心情月球 月历',knowledge:'Atlas 知识星球 学习',memory:'Echo 回忆星球',dawn:'Aurelia 初光',haven:'Haven 栖光空间站'};
export const charted=['star','planet','moon','station','satellite','ship','belt','ring','nebula','building','personal','occasion','vessel','creature'];
const codes={star:'S',planet:'P',constellation:'C',station:'H',vessel:'V',moon:'M',personal:'P'};
export function catalogNo(o){
  const prefix=codes[o.kind]||'A';
  return 'LLU-'+prefix+(o.style?.serial||((o.key||o.id||'').split('-')[0]).toUpperCase());
}
export const declination=a=>(a.inclination??11.86)*Math.PI/180;
export function track(a,phase){
  const r=a.orbit||0,h=r*Math.cos(phase),i=declination(a);
  return [Math.sin(phase)*r,(a.height||0)+h*Math.sin(i),h*Math.cos(i)];
}
export function coords(o){
  const a=o.style||{},fixed=anchors[o.id],base=fixed||anchors[a.region]||anchors.home;
  if(a.xyz)return a.xyz.slice();
  if(fixed&&!a.orbit)return base.slice(0,3);
  return track(a,(a.angle||0)*Math.PI/180).map((x,i)=>x+base[i]);
}
export function season(now,choice='auto'){
  if(choice&&choice!=='auto')return choice;
  const date=new Date(now+28800000).toISOString(),md=date.slice(5,10);
  if(date.startsWith('2026-') ? md>='12-21'&&md<='12-28' : md>='12-24'&&md<='12-29')return 'christmas';
  if(md==='12-31'||md==='01-01')return 'newyear';
  return 'plain';
}
