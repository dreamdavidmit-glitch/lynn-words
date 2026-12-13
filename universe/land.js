import * as T from '../vendor/three/three.module.min.js';
import {group,put,box,orb,cyl,hoop,rod,glow,paint,grain,sign,light,tau,instance} from './forms.js';
import {biosphere} from './biosphere.js';
import {companion} from './craft.js';
import {random} from './objects.js';
import {buildings,batch,canyon,sailboat,village} from './landmarks.js';
import {spruce} from './grove.js';
import {surfaces} from './coordinates.js?v=sky5';

export function createLand(env){
  const {scene,data,hot,spot,model}=env,biome=biosphere(env),floor=biome.height;
  const dune=data.place==='knowledge',ice=data.place==='mood'||!dune&&data.sky==='christmas';
  const pine=paint('#235049'),wood=grain('#915e4c','wood',2),cedar=grain('#c39368','wood',3),slate=paint('#47425c',.82),stone=grain(dune?'#e3b48b':'#ae9297','stone');
  const trim=grain('#625565','metal'),gold=paint('#bc8a58',.55,.31),snow=paint('#eff0fa');
  const {cabin,deck,lamp,observatory,window}=buildings({ice,dune,wood,cedar,slate,stone,trim,gold,snow});
  const rad=ice?'#536687':dune?'#377581':'#504367';
  let sail;
  if(dune){
    canyon(scene);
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
    sail=sailboat(scene);
    const rock=paint('#746478',.94),cream=paint('#f4d7b7'),brick=paint('#9b4753',.82);
    const isle=group(scene,-8.64,0,-24.68);
    for(let i=0;i<9;i++)orb(isle,2.3,.65+i%3*.25,2.12,rock,Math.cos(i*2.4)*2,.061,Math.sin(i*2.4)*1.23,8);
    for(let i=0;i<5;i++)cyl(isle,1.13-i*.1,1.23-i*.1,1.18,i%2?brick:cream,0,1.46+i*1.17,0,24);
    cyl(isle,1.17,1.09,.235,slate,0,6.79,0);
    cyl(isle,.65,.71,1.21,glow('#ffe498',2.37),0,7.49,0,12);
    for(let i=0;i<8;i++)cyl(isle,.039,.039,1.41,slate,.69*Math.cos(i*tau/8),7.49,.69*Math.sin(i*tau/8),6);
    cyl(isle,.05,1.11,1.16,brick,0,8.65,0);
    cyl(isle,.02,.04,.93,gold,0,9.37,0);
    for(let j=0;j<10;j++)cyl(isle,.027,.031,.59,slate,1.044*Math.cos(j*tau/10),7.066,1.044*Math.sin(j*tau/10),6);
    for(const y of [6.79,7.34,8.14])hoop(isle,1.05,.038,slate,0,y,0).rotation.x=Math.PI*.5;
    batch(isle);
  }
  function item(p,type,color,doc){
    const pigment=paint(color);
    switch(type){
      case 'pine':
        cyl(p,.104,.181,2.29,wood,0,1.09,0);
        put(p,spruce(ice),paint(color,.9,0,{vertexColors:true,side:T.DoubleSide})).scale.setScalar(1.23);break;
      case 'flower':{
        const petals=[],stalks=[],centers=[];
        for(let i=0;i<17;i++){
          const r=Math.sqrt(i+1)*.131,x=r*Math.sin(i*2.4),z=r*Math.cos(i*2.4),h=.47+.16*Math.cos(i*5);
          stalks.push([x,h/2,z,.012,h,.012]);centers.push([x,h,z,.048,.043,.048]);
          for(let k=0;k<6;k++){
            const a=k*tau/6;petals.push([x+.066*Math.sin(a),h+.01,z+.066*Math.cos(a),.048,.029,.061,a]);
          }
        }
        const seed=new T.IcosahedronGeometry(1);
        instance(p,seed,pigment,petals);instance(p,seed,gold,centers);
        instance(p,new T.CylinderGeometry(1,1,1,5),pine,stalks);break;
      }
      case 'lamp':lamp(p,pigment,1.73);batch(p);break;
      case 'bench':
        for(const x of [-.73,.73]){
          for(const s of [-1,1])rod(p,[x,-.211,s*.288],[x,.534,s*.184],.052,trim,8);
          rod(p,[x,.387,-.201],[x,1.061,-.372],.044,trim,8);
          box(p,.096,.071,.689,trim,x,.431,0);
        }
        for(let i=0;i<4;i++)box(p,2.041,.071,.145,wood,0,.494,i*.158-.236,.019);
        for(let j=0;j<3;j++)box(p,2.034,.137,.084,j===1?pigment:wood,0,.655+j*.165,-.22-j*.044,.028).rotation.x=-.234;
        batch(p);break;
      case 'house':cabin(p,color);break;
      case 'deck':deck(p);break;
      case 'plaque':
        box(p,1.27,1.53,.42,stone,0,.741,0,.14);box(p,1.14,.62,.084,pigment,0,1.04,.223,.04);
        sign(p,doc?.name||'小词窝星球',1.02,.271,0,1.04,.274);break;
      default:
        cyl(p,.633,.789,.48,stone,0,.228,0);
        if(doc?.style.model)model(doc,group(p,0,1.64,0),1.96);
        else put(p,new T.TorusKnotGeometry(.6,.106,94,9),pigment,0,1.26,0);
    }
  }
  function base(x,z){return group(scene,x,floor(x,z),z);}
  const hut=base(-6.93,1.17);hut.rotation.y=.39;cabin(hut,rad);light(hut,'#ffc68a',3.6,0,2.38,2.79,5);
  const dome=base(9.27,-.464);dome.rotation.y=-.62;observatory(dome);
  const pier=base(0,-3.44);deck(pier);
  const lights=group(scene);
  for(const [x,z] of [[-2.43,2.9],[2.76,3.69],[-1.81,-.87],[2.06,-1.32]]){
    lamp(group(lights,x,floor(x,z),z),slate,ice?.438:dune?.335:.574);
    if(z>0)light(lights,'#ffbb74',ice?1.68:.86,x+.2*Math.sign(x),floor(x,z)+.782,z+.231,3.45);
  }
  batch(lights);
  const bench=base(4.41,-1.25);bench.rotation.y=-.83;item(bench,'bench',rad);
  const residence=dune?'Sirocco':ice?'Juniper Lodge':'Iris Lodge';
  const arrival=dune?[[1.42,2.65,11.96],[-1.06,5.15,-7.26]]:ice?[[-.83,2.48,10.75],[.69,5.24,-8]]:[[-.95,2.66,13.62],[-2.36,3.9,-7.1]];
  spot(surfaces[data.place],pier,...arrival);
  spot(residence,hut,[1.47,2.16,7.94],[0,2.54,.36]);
  spot('Meridian',dome,[-1.48,2.09,8.82],[0,2.61,0]);
  spot(ice?'Aurora Pier':dune?'Solstice':'West Pier',pier,[-1.31,1.897,1.74],[-2.36,3.91,-13]);
  hot(hut,residence+' · 回忆','archive','',[0,2.42,2.02],8);hot(dome,'Meridian · 星图','map','',[0,3.4,2.31]);
  hot(pier,'望远镜 · 摄影','photo','',[.82,2.11,-.83],6);
  const city=base(-8.05,18.9);city.rotation.y=Math.PI;
  village(city,floor,{window,stone,ice,dune,gold,slate});
  spot('Lucent',city,[.61,3.14,12.46],[0,4.64,0]);hot(city,'Lucent · 档案','archive','',[0,3.34,2.41],14);
  for(const doc of data.items.filter(x=>x.kind==='landmark'&&x.style.site===data.place)){
    const a=doc.style,p=base(...a.ground);p.rotation.y=a.angle*Math.PI/180;p.scale.setScalar(a.size);
    item(p,a.prop,a.color,doc);hot(p,doc.name,'open',doc.id,[0,2.3,0]);
    spot(doc.name,p,[0,1.64,5],[0,1.22,0]);
  }
  const friend=companion(scene,data.pet?.style||{color:'#b096da',air:'#ffe1a6'});
  friend.g.scale.setScalar(.73);
  hot(friend.g,data.pet?.name||'Pip','pet','',[0,.64,0],5.5);
  return {limit:31,height:floor,eye:1.67,block:0,allowed:(x,z)=>floor(x,z)>.09&&
    Math.hypot(x-9.27,z+.46)>2.83&&!(Math.abs(x+6.93)<2.47&&Math.abs(z-1.17)<2.27)&&!(x<.1&&x>-17&&z>17.1),
    update(t,dt){
      if(sail){sail.position.y=.061+.074*Math.sin(t*.76);sail.rotation.x=.067*Math.sin(t*1.05);}
      biome.update(t,dt);
      friend.g.position.set(-2.31+Math.sin(t*.49)*1.47,2.52+Math.cos(t*1.32)*.212,-1.41+Math.cos(t*.46));
      friend.g.rotation.y=2.73+t*.445;friend.animate(t,data.rest);
    }};
}
