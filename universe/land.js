import * as T from '../vendor/three/three.module.min.js';
import {group,put,box,orb,cyl,hoop,rod,glass,glow,paint,grain,sign,light,tau,instance} from './forms.js';
import {biosphere} from './biosphere.js';
import {companion} from './craft.js';
import {random} from './objects.js';

export function createLand(env){
  const {scene,data,hot,spot,model}=env,biome=biosphere(env),floor=biome.height;
  const ice=data.place==='mood'||data.sky==='christmas',dune=data.place==='knowledge';
  const pine=paint('#235049'),wood=grain('#915e4c','wood',2),cedar=grain('#c39368','wood',3),slate=paint('#47425c',.82),stone=grain('#ae9297','stone');
  const trim=grain('#7c6571','metal'),gold=paint('#bc8a58',.55,.31),window=glow('#ffcd85',1.59),snow=paint('#eff0fa');
  const rad=ice?'#839bb8':dune?'#be7253':'#725d94';
  const lanterns=[];
  // Give each arrival a distinct silhouette against the horizon.
  if(dune){
    const clay=grain('#b87456','stone',4),rock=grain('#864935','stone',2);
    for(const s of [-1,1]){
      const pillar=base(s*7.8,-20);pillar.rotation.y=s*.19;
      for(let i=0;i<9;i++){
        const r=4-i*.22+Math.cos(i*1.52)*.43;
        const ledge=cyl(pillar,r,r+.23,1.27,i%3?clay:rock,s*(i<5?0:-.2*(i-4)),i*1.17,0,9);
        ledge.scale.z=1.47;ledge.rotation.z=s*.04;
      }
    }
    const arc=new T.CatmullRomCurve3([[-7.7,7,-20],[-5,9,-20],[-1,9.82,-20],[3,9.62,-20],[7.8,7.64,-20]].map(p=>new T.Vector3(...p)));
    put(scene,new T.TubeGeometry(arc,18,1.11,7,false),clay);
  }else if(ice){
    const icebergs=[],rand=random(56);
    for(let i=0;i<36;i++){
      const r=.38+rand()*1.71;
      icebergs.push([(rand()-.5)*61,-.09,-10-rand()*27,r,.21+rand()*.18,r*1.26,rand()*tau]);
    }
    instance(scene,new T.DodecahedronGeometry(1),paint('#bcbce4',.53),icebergs);
    const stones=paint('#786990',.86);
    for(const s of [-1,1]){
      const plinth=base(3.46*s,-2.46);
      cyl(plinth,.235,.374,1.55,stones,0,.68,0,7);
      const chime=hoop(plinth,.512,.043,gold,0,1.89,0);
      put(chime,new T.OctahedronGeometry(.202),glow('#82e6ef',1.58));
      light(plinth,'#94e3eb',3,0,1.84,0,3.6);
      hot(plinth,'翻开心情月历','mood','',[0,2.42,0],5);
    }
  }else{
    const rock=paint('#746478',.94),cream=paint('#f4d7b7'),brick=paint('#9b4753',.82);
    const isle=group(scene,-8.64,0,-24.68);
    for(let i=0;i<9;i++)orb(isle,2.3,.65+i%3*.25,2.12,rock,Math.cos(i*2.4)*2,.061,Math.sin(i*2.4)*1.23,8);
    for(let i=0;i<5;i++)cyl(isle,1.13-i*.1,1.23-i*.1,1.18,i%2?brick:cream,0,1.46+i*1.17,0,24);
    cyl(isle,1.17,1.09,.235,slate,0,6.79,0);
    cyl(isle,.65,.71,1.21,glow('#ffe498',2.37),0,7.49,0,12);
    for(let i=0;i<8;i++)cyl(isle,.039,.039,1.41,slate,.69*Math.cos(i*tau/8),7.49,.69*Math.sin(i*tau/8),6);
    cyl(isle,.05,1.11,1.16,brick,0,8.65,0);
    cyl(isle,.02,.04,.93,gold,0,9.37,0);
    for(const y of [6.79,7.34,8.14])hoop(isle,1.05,.038,slate,0,y,0).rotation.x=Math.PI*.5;
  }
  function cabin(g,color){
    const m=paint(color);
    box(g,4.45,.53,3.93,stone,0,.19,0,.06);
    box(g,4.26,2.48,3.73,cedar,0,1.65,0);
    const truss=new T.Shape();truss.moveTo(-2.14,0);truss.lineTo(2.14,0);truss.lineTo(0,1.49);truss.closePath();
    put(g,new T.ExtrudeGeometry(truss,{depth:3.61,bevelEnabled:false}),wood,0,2.84,-1.83);
    for(const side of [-1,1]){
      const roof=box(g,2.93,.178,4.38,m,side*1.19,3.56,0,.043);roof.rotation.z=-side*.601;
      if(ice)box(g,2.99,.126,4.45,snow,side*1.21,3.7,0,.052).rotation.z=-side*.601;
      for(let i=-3;i<=3;i++)box(g,2.96,.055,.05,wood,side*1.2,3.65,i*.68).rotation.z=-side*.601;
      const x=1.235*side;
      box(g,1.13,1.286,.13,wood,x,1.798,1.899);
      box(g,.979,1.138,.032,window,x,1.798,1.974);
      box(g,.055,1.2,.06,wood,x,1.798,2.03);box(g,1,.062,.056,wood,x,1.798,2.034);
      box(g,1.36,.078,.259,wood,x,1.11,2.04);
      for(const z of [-1.71,1.8])box(g,.14,2.56,.18,wood,side*2.077,1.62,z);
      for(let i=0;i<9;i++)box(g,.06,.04,3.88,wood,side*2.146,.78+i*.237,0);
      for(let i=0;i<5;i++)orb(g,.05,.075,.05,window,side*(.41+i*.42),3.842-i*.296,2.164,10);
    }
    box(g,.865,2.13,.123,wood,0,1.459,1.914,.042);orb(g,.059,.059,.062,gold,.26,1.341,2.04);
    box(g,.56,.58,.018,window,0,2.016,1.984);box(g,.37,1.66,.428,stone,-1.229,3.997,-.85);
    hoop(g,.36,.06,gold,0,3.46,1.852);cyl(g,.332,.332,.04,window,0,3.46,1.837).rotation.x=1.571;
    for(let i=0;i<4;i++)box(g,1.41,.12,.29,wood,0,.397-i*.109,2.07+i*.252,.033);
  }
  function deck(g){
    for(let i=-6;i<=6;i++)box(g,5.48,.123,.29,cedar,0,.18,i*.313,.022);
    for(const side of [-1,1]){
      for(const z of [-1.8,-.6,.57,1.74])cyl(g,.055,.069,1.97,wood,side*2.62,.114,z,10);
      rod(g,[side*2.62,1.08,-1.9],[side*2.62,1.08,1.84],.059,trim);
    }
    const lens=group(g,.69,.235,-.64);
    for(let i=0;i<3;i++)rod(lens,[.56*Math.cos(i*2.1),0,.56*Math.sin(i*2.1)],[0,1.23,0],.044,gold);
    const tube=group(lens,0,1.23,0);tube.rotation.x=-1.12;
    cyl(tube,.182,.153,1.337,slate);for(const y of [-.66,0,.66])cyl(tube,.196,.196,.082,gold,0,y,0);
    cyl(tube,.16,.16,.022,glass(),0,.713,0);
  }
  function observatory(g){
    cyl(g,2.58,2.68,2.17,stone,0,1.063,0,48);
    cyl(g,2.73,2.74,.29,trim,0,2.238,0,56);
    put(g,new T.SphereGeometry(2.467,48,18,0,tau,0,Math.PI*.5),paint('#667795',.6,.26),0,2.403,0);
    for(const x of [-.42,.42])hoop(g,2.47,.057,gold,x,2.41,0,Math.PI).rotation.y=Math.PI/2;
    for(let i=0;i<21;i++){
      const k=group(g);k.rotation.y=i*tau/21;box(k,.322,.71,.11,window,0,1.22,2.52,.037);
    }
    const telescope=group(g,0,4.18,.981);telescope.rotation.x=1.021;
    cyl(telescope,.31,.28,3.46,slate);cyl(telescope,.38,.38,.27,gold,0,1.612,0);
    cyl(telescope,.283,.283,.03,trim,0,1.755,0);
  }
  function item(p,type,color,doc){
    const pigment=paint(color);
    switch(type){
      case 'pine':
        cyl(p,.104,.181,2.29,wood,0,1.09,0);for(let i=0;i<4;i++)cyl(p,.045,1.12-i*.19,1.82,i?pine:pigment,0,1.64+i*.67,0,10);break;
      case 'flower':
        for(let i=0;i<13;i++){
          const x=.46*Math.sin(i*2.4),z=.41*Math.cos(i*2.4),h=.48+.23*Math.sin(i);
          cyl(p,.012,.012,h,pine,x,h/2,z,5);orb(p,.121,.09,.121,pigment,x,h,z,9);
        }break;
      case 'lamp':
        cyl(p,.057,.098,2.58,trim,0,1.284,0);box(p,.33,.487,.33,window,0,2.76,0,.051);
        cyl(p,.08,.36,.23,pigment,0,3.08,0,6);if(lanterns.length<3)lanterns.push(light(p,'#ffc880',11,0,2.5,0,6));break;
      case 'bench':
        for(const x of [-.729,.729])box(p,.12,.645,.51,trim,x,.297,0,.04);
        for(let i=0;i<4;i++)box(p,2.21,.119,.17,wood,0,.583,i*.185-.29,.025);
        box(p,2.24,.39,.137,pigment,0,.974,-.351,.053);break;
      case 'house':cabin(p,color);break;
      case 'deck':deck(p);break;
      case 'plaque':
        box(p,1.27,1.53,.42,stone,0,.741,0,.14);box(p,1.14,.62,.084,pigment,0,1.04,.223,.04);
        sign(p,doc?.name||'小小宇宙',1.02,.271,0,1.04,.274);break;
      default:
        cyl(p,.633,.789,.48,stone,0,.228,0);
        if(doc?.style.model)model(doc,group(p,0,1.64,0),1.96);
        else put(p,new T.TorusKnotGeometry(.6,.106,94,9),pigment,0,1.26,0);
    }
  }
  function base(x,z){return group(scene,x,floor(x,z),z);}
  const hut=base(-6.93,1.17);hut.rotation.y=.39;cabin(hut,rad);light(hut,'#ffb967',8,0,2.7,2.32,5);
  const dome=base(9.27,-.464);dome.rotation.y=-.62;observatory(dome);
  const pier=base(0,-3.44);deck(pier);
  for(let i=0;i<4;i++)item(base((i%2?1:-1)*2.32,1.63+Math.floor(i/2)*5.26),'lamp',rad);
  item(base(4.41,-1.25),'bench',rad);item(base(-3.61,-1.19),'flower','#c479ca');
  spot(dune?'沙海拱门':ice?'极光码头':'灯塔海岸',pier,[0,1.91,12.41],[dune?1.8:ice?0:-2.14,dune?4.71:ice?5.62:3.41,-7.59]);
  spot('林间小屋',hut,[1,1.57,7.35],[0,2.1,0]);spot('天文台',dome,[0,1.65,8.48],[0,2.64,0]);
  spot(ice?'雪山镜湖':dune?'风蚀峡谷':'海岸草地',pier,[-2,1.74,1.91],[-5,1.56,-13]);
  hot(hut,'小屋 · 回忆','archive','',[0,2.42,2.02]);hot(dome,'天文台 · 星图','map','',[0,3.4,2.31]);
  hot(pier,'望远镜 · 摄影','photo','',[.69,2.11,-.64]);
  const city=base(-8.05,18.9),rand=random(106);city.rotation.y=Math.PI;
  const blocks=[],windows=[];
  for(let i=0;i<42;i++){
    const x=i%7*2.71-7.8,z=-Math.floor(i/7)*2.9,h=2.5+rand()*5.78;
    blocks.push([x,h*.5-.45,z,2.03,h+1.43,2.18,0,rand()>.5?'#77708a':'#a68471']);
    for(let y=1.4;y<h;y+=.83)for(const dx of [-.48,.12,.67])if(rand()<.77)windows.push([x+dx,y,z+1.104,.28,.317,.045]);
  }
  instance(city,new T.BoxGeometry(),paint('#ffffff'),blocks);instance(city,new T.BoxGeometry(),window,windows);
  spot('微光城',city,[0,1.91,9.6],[0,3.13,0]);hot(city,'城市档案','archive','',[0,3.34,2.41]);
  for(const doc of data.items.filter(x=>x.kind==='landmark'&&x.style.site===data.place)){
    const a=doc.style,p=base(...a.ground);p.rotation.y=a.angle*Math.PI/180;p.scale.setScalar(a.size);
    item(p,a.prop,a.color,doc);hot(p,doc.name,'open',doc.id,[0,2.3,0]);
    spot(doc.name,p,[0,1.64,5],[0,1.22,0]);
  }
  const friend=companion(scene,data.pet?.style||{color:'#b096da',air:'#ffe1a6'});
  hot(friend.g,data.pet?.name||'星尘鳐','pet','',[0,.64,0]);
  return {limit:31,height:floor,eye:1.67,block:0,allowed:(x,z)=>floor(x,z)>.09&&
    Math.hypot(x-9.27,z+.46)>2.83&&!(Math.abs(x+6.93)<2.47&&Math.abs(z-1.17)<2.27)&&!(x<.1&&x>-17&&z>17.1),
    update(t,dt){
      biome.update(t,dt);
      friend.g.position.set(-2.31+Math.sin(t*.49)*1.47,2.52+Math.cos(t*1.32)*.212,-1.41+Math.cos(t*.46));
      friend.g.rotation.y=2.73+t*.445;friend.animate(t,data.rest);
    }};
}
