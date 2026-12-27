// The two windows look onto the same mountain range. Borrow a photographed
// season and a real woven runner, not a made-up texture filename. Identity,
// lights, seating preferences and the holiday calendar retain the actual slug.
import * as THREE from './vendor/three/three.module.min.js';
import { ceramicCup, festiveSteam } from './room-festival-crafts.js';

export const editions = {
  laba:      {view:'lidong',    cloth:'dongzhi',   wood:0xa46e54, throw:0xe3b8a6,rug:0xd2b9ac,trim:0x95545a},
  valentine: {view:'spring',    cloth:'lantern',   wood:0xb7907e, throw:0xe9a9b6,rug:0xe6c4c7,trim:0x94536d},
  may20:     {view:'qingming',  cloth:'qixi',      wood:0xe0b586, throw:0xb0cae1,rug:0xc9bfdc,trim:0x775c94},
  birthday:  {view:'national',  cloth:'newyear',   wood:0xd9a587, throw:0xe9c0e1,rug:0xd2b9d3,trim:0x91597c},
  halloween: {view:'midautumn', cloth:'national',  wood:0x735363, throw:0xe6a464,rug:0x9980a4,trim:0x523649},
  thanks:    {view:'national',  cloth:'midautumn', wood:0xae7954, throw:0xdb9a71,rug:0xdbb598,trim:0x8c4e40}
};
const TAU = Math.PI*2, flat = [Math.PI/2,0,0];
const ease = (n,m=1) => (Math.sin(21.34*n+2.3)+1)*.5*m;

// All positions below are relative to the top, with +Z facing the usual
// approach in that room. None of these ornaments changes the walkable area.
export function setStillLife(parent, theme, tools, david, channels) {
  const {material,addMesh,cylinder,box,sphere,glaze,canvasTexture}=tools;
  const top = new THREE.Group();
  top.position.y=.93;
  top.rotation.y=david ? -2.32 : 2.76;
  top.name='almanac-'+theme;
  parent.add(top);
  const metal=material(0xdda660,{roughness:.31,metalness:.66});
  const cream=material(0xffefdb,{map:glaze,roughness:.34});
  const ink=material(david?0x495b86:0x835272);
  const linen=material(0xffedd6);
  const jade=material(0x4f8367);
  const honey=material(0xffdb85,{emissive:0xff9327,emissiveIntensity:1.35});
  const pot=(host,points,mat,x,y,z)=>addMesh(host,new THREE.LatheGeometry(points.map(p=>new THREE.Vector2(...p)),40),mat,[x,y,z]);
  const ring=(host,r,t,y,mat=metal)=>addMesh(host,new THREE.TorusGeometry(r,t,6,40),mat,[0,y,0],flat);
  const little=(x,z,y=0)=>{
    const g=new THREE.Group();
    top.add(g);g.position.set(x,y,z);return g;
  };
  const wire=(host,path,r,mat)=>addMesh(host,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(path.map(p=>new THREE.Vector3(...p))),12,r,6,false),mat);
  // Per-instance colours keep the berries, grains and petals inexpensive.
  function scatter(host,geo,rows,mat) {
    const mesh=new THREE.InstancedMesh(geo,mat||material(0xffffff),rows.length);
    const obj=new THREE.Object3D();
    for (const [i,[color,pos,scale,rot]] of rows.entries()) {
      obj.position.set(...pos);obj.scale.set(...scale);obj.rotation.set(...(rot||[0,0,0]));
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new THREE.Color(color));
    }
    mesh.receiveShadow=true;
    host.add(mesh);return mesh;
  }
  const fruit=(host,rows)=>scatter(host,new THREE.SphereGeometry(1,12,8),rows);
  const cup=(x,z)=>{
    const stand=little(x,z,-.93);
    ceramicCup(stand,tools,{x:0,z:0,r:.076,color:david?0x9ebcd0:0xd4b0c6,tea:0x9e5835});
  };
  const lamp=(key,label,pos,power,fixtures)=>{
    const light=new THREE.PointLight(0xffb55e,power,1.6,2);
    light.position.set(...pos);top.add(light);
    channels[key]={label,light,material:honey,onIntensity:honey.emissiveIntensity,fixtures};
  };

  if(theme==='laba'){
    const g=little(-.07,-.06);
    pot(g,[[0,0],[.13,0],[.144,.023],[.23,.063],[.293,.166],[.3,.205],[.284,.208],[.269,.158],[.18,.042],[0,.026]],cream,0,0,0);
    ring(g,.292,.008,.204,metal); ring(g,.247,.006,.086,ink);
    cylinder(g,.279,.266,.026,material(0xc28062,{roughness:.36}),[0,.159,0],42);
    const grains=[];
    for(let i=0;i<105;i++){
      const a=i*2.4,r=.245*Math.sqrt(i/105),seed=i%9;
      const size=seed===0 ? .033:seed<3 ? .019:.011;
      grains.push([[0x8e2937,0xf5bc75,0x542643,0xf5d8ba,0xd98162][seed%5],
        [Math.cos(a)*r,.172+ease(i,.007),Math.sin(a)*r],[size*.75,size*.54,size],[0,a,.18]]);
    }
    fruit(g,grains);
    const wood=material(0x7d412f);
    wire(g,[[.108,.19,-.055],[.191,.235,-.12],[.292,.35,-.218],[.34,.388,-.232]],.016,wood);
    sphere(g,.079,wood,[.078,.18,-.035],[1.15,.18,.61]).rotation.y=.44;
    fruit(g,[[0x992d3a,[.081,.207,-.027],[.039,.025,.025],[0,.64,0]]]);
    cup(.37,.105);
    return festiveSteam(top,-.086,.214,-.046);
  }

  if(theme==='birthday'){
    const g=little(-.085,.055);
    const icing=material(0xffe6d2,{roughness:.8}),sponge=material(0xe5a059);
    pot(g,[[0,0],[.155,0],[.155,.037],[.095,.078],[.08,.13],[.34,.153],[.34,.172],[0,.172]],cream,0,0,0);
    ring(g,.337,.006,.168);
    cylinder(g,.268,.268,.195,sponge,[0,.271,0],40);
    cylinder(g,.272,.272,.032,material(0xdd617a),[0,.272,0],40);
    ring(g,.265,.013,.247,icing); ring(g,.265,.013,.299,icing);
    pot(g,[[0,.363],[.27,.363],[.275,.385],[.263,.408],[0,.408]],icing,0,0,0);
    const berries=[];
    for(let i=0;i<20;i++){
      const a=TAU*i/20, x=Math.cos(a), z=Math.sin(a);
      berries.push([0xffe7d4,[x*.26,.366,z*.26],[.044,.031+.028*ease(i),.04],[0,-a,0]]);
      if(i%2===0){
        berries.push([0xdf3444,[x*.202,.443,z*.202],[.037,.055,.04],[z*.26,0,-x*.26]]);
        for(let t=-1;t<=1;t+=2)berries.push([0x538453,[x*.202+.014*t,.493,z*.202],[.024,.005,.011],[0,-a,t*.42]]);
      }else berries.push([0xfffcf4,[x*.217,.42,z*.217],[.034,.031,.036]]);
    }
    fruit(g,berries);
    const lit=[];
    for(const x of [-.09,0,.09]){
      const height=x ? .143:.19;
      cylinder(g,.014,.014,height,x?ink:metal,[x,.407+height/2,0],14);
      cylinder(g,.003,.003,.02,ink,[x,.412+height,0],8);
      const flame=sphere(g,.017,honey,[x,.447+height,0],[.84,1.87,.84]);
      flame.castShadow=false;lit.push(flame);
    }
    lamp('birthday-light','愿望蜡烛',[-.08,.69,.126],.28,lit);
    const parcel=little(.317,-.196);parcel.rotation.y=-.3;
    box(parcel,[.24,.194,.21],ink,[0,.097,0]);
    box(parcel,[.25,.042,.22],ink,[0,.191,0]);
    box(parcel,[.036,.214,.224],metal,[0,.107,0]);
    box(parcel,[.253,.214,.032],metal,[0,.107,0]);
    for(const sign of [-1,1])wire(parcel,[[0,.22,0],[sign*.046,.274,0],[sign*.089,.245,0],[0,.218,0]],.009,metal);
    return null;
  }

  if(theme==='halloween'){
    const g=little(-.12,.015,.27);
    const shell=material(0xe36c16,{roughness:.54}), cocoa=material(0x593028);
    const skin=new THREE.SphereGeometry(1,100,32);
    const radius=(a,b)=>.31*Math.cos(b)*(1+.064*Math.cos(10*a));
    const pos=skin.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getX(i),pos.getZ(i)),b=Math.asin(pos.getY(i)),r=radius(a,b);
      pos.setXYZ(i,r*Math.sin(a),.27*Math.sin(b),r*Math.cos(a));
    }
    skin.computeVertexNormals();
    const body=addMesh(g,skin,shell);
    // Fit the carved face to the ribs, rather than pasting a plane in front.
    const grin=new THREE.BufferGeometry(), vertices=[];
    const point=(a,b)=>{
      const r=radius(a,b)+.010;
      return [r*Math.sin(a),.27*Math.sin(b),r*Math.cos(a)];
    };
    function band(start,end,n,bounds) {
      for(let i=0;i<n;i++){
        const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n;
        const [lo,hi]=bounds(a),[lo2,hi2]=bounds(b);
        const A=point(a,lo),B=point(b,lo2),C=point(b,hi2),D=point(a,hi);
        vertices.push(...A,...B,...C,...C,...D,...A);
      }
    }
    for(const a of [-.43,.43])band(a-.198,a+.198,18,t=>[.087,.087+(.198-Math.abs(t-a))*1.95]);
    band(-.13,.13,10,t=>[-.136,-.136+(.13-Math.abs(t))*1.28]);
    band(-.81,.81,52,t=>{
      const bend=t*t;
      return [-.58+.78*bend,-.32+.41*bend-(Math.abs(Math.abs(t)-.31)<.087 ? .126:0)];
    });
    grin.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));grin.computeVertexNormals();
    const gleam=addMesh(g,grin,honey);
    gleam.castShadow=false;
    wire(g,[[0,.237,0],[-.016,.308,0],[.046,.36,-.03]],.034,cocoa);
    sphere(g,.089,jade,[.067,.266,.032],[1,.15,.5]).rotation.z=-.1;
    lamp('pumpkin-light','南瓜小夜灯',[-.12,.286,.54],.20,[body,gleam]);
    const cat=little(.318,-.09),fur=material(0x34283d,{roughness:.94});
    sphere(cat,.145,fur,[0,.167,0],[.85,1.33,.86]);
    sphere(cat,.135,fur,[0,.369,.021],[1,.87,.86]);
    for(const k of [-1,1]){
      addMesh(cat,new THREE.ConeGeometry(.068,.135,5),fur,[k*.088,.469,.02],[0,.3,-k*.26]);
      sphere(cat,.022,honey,[k*.051,.378,.128],[.87,1,.55]);
      sphere(cat,.012,ink,[k*.051,.378,.14],[.32,1.17,.43]);
    }
    wire(cat,[[.046,.07,0],[.178,.047,0],[.185,.18,.026],[.217,.263,.01]],.024,fur);
    ring(cat,.105,.014,.266,ink);sphere(cat,.022,metal,[0,.257,.117]);
    return null;
  }

  if(theme==='may20'){
    const book=little(-.045,.116,.012);
    book.rotation.y=.17;
    // Bend the paper into the gutter, with ink printed on the curved sheet.
    box(book,[.665,.024,.444],ink,[0,.002,0]);
    box(book,[.628,.033,.414],linen,[0,.029,0]);
    const map=canvasTexture(768,512,(ctx,w,h)=>{
      const paper=ctx.createLinearGradient(0,0,w,0);
      for(const [x,c] of [[0,'#fde4c9'],[.36,'#fff6de'],[.5,'#b49b8e'],[.64,'#fff6de'],[1,'#f4dbbc']])paper.addColorStop(x,c);
      ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#613e62';ctx.font='italic 70px Georgia,serif';ctx.fillText('home',64,149);
      ctx.font='italic 31px Georgia,serif';ctx.fillText('noun',68,192);
      ctx.fillStyle='#936088';ctx.font='bold 39px Georgia,serif';ctx.fillText('5 / 20',517,133);
      ctx.strokeStyle='#b49389';ctx.lineWidth=3;
      for(let i=0;i<7;i++){
        ctx.beginPath();ctx.moveTo(69,251+i*26);ctx.lineTo(i===6?224:299-i%3*8,251+i*26);ctx.stroke();
      }
      // A single continuous pen line traces the two facing ridges.
      ctx.strokeStyle='#806593';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(447,326);ctx.lineTo(532,211);
      ctx.lineTo(585,298);ctx.lineTo(623,239);ctx.lineTo(702,327);ctx.stroke();
      ctx.fillStyle='#e49c65';ctx.beginPath();ctx.arc(588,219,18,0,TAU);ctx.fill();
    });
    const page=new THREE.PlaneGeometry(.64,.416,32,1);
    const attr=page.attributes.position;
    for(let i=0;i<attr.count;i++)attr.setZ(i,.03*Math.sin(Math.abs(attr.getX(i))*Math.PI/.32));
    page.computeVertexNormals();
    addMesh(book,page,material(0xffffff,{map,side:THREE.DoubleSide}),[0,.049,0],[-Math.PI/2,0,0]);
    box(book,[.024,.003,.212],material(0xb84365),[.253,.07,.155],[.14,0,0]);
    const lampBase=little(-.266,-.286);
    cylinder(lampBase,.111,.123,.036,metal,[0,.018,0]);
    cylinder(lampBase,.02,.028,.34,metal,[0,.196,0]);
    const orb=sphere(lampBase,.127,honey,[0,.404,0]);
    addMesh(lampBase,new THREE.TorusGeometry(.161,.006,8,42),metal,[0,.404,0],[1.32,.28,.24]);
    lamp('reading-star','书页星灯',[-.266,.428,-.115],.38,[orb]);
    cup(.31,-.256);
    return null;
  }

  // Long stems, folded petals and a small sealed note. This is an ornament,
  // not a real capsule, message or copy of either person's letter.
  const fall=theme==='thanks';
  const vase=little(-.124,-.11);
  pot(vase,[[0,0],[.128,0],[.186,.079],[.174,.215],[.099,.292],[.087,.36],[.103,.39],[.088,.394],[.067,.368],[.074,.314]],fall?ink:cream,0,0,0);
  ring(vase,.097,.006,.389);
  ring(vase,.178,.004,.197);ring(vase,.182,.003,.181);
  const greens=[],heads=[];
  const count=fall?10:7;
  for(let i=0;i<count;i++){
    const a=i*2.4, r=i===0?0:.21+.077*Math.cos(4*i);
    const x=Math.cos(a)*r,y=(fall ? .85:.78)-.21*(r/.29)+ease(i,.088),z=Math.sin(a)*r;
    wire(vase,[[0,.18,0],[x*.15,.365,z*.15],[x*.56,y-.104,z*.56],[x,y,z]],.006,fall?metal:jade);
    greens.push([i%2?0x558b63:0x77944f,[x*.6,y-.115,z*.6],[.029,.113,.009],[.51,a,.67]]);
    if(fall)heads.push([[0xf5b445,0xd65a31,0xc84432][i%3],[x,y,z],[.095,.095,.12],[-.08,a*.27,.76*Math.sin(i*3.7)]]);
    else for(let j=0;j<5;j++){
      const angle=TAU*j/5;
      heads.push([[0xe7465a,0xf4a0a6,0xffddd1][i%3],
        [x+.029*Math.sin(angle),y+.028,z+.029*Math.cos(angle)],[.041,.064,.018],[.23,angle,.14]]);
    }
  }
  fruit(vase,greens);
  if(fall) {
    const maple=new THREE.Shape();
    const outline=[[0,-.26],[-.8,.03],[-.56,.12],[-.75,.56],[-.27,.41],[0,1.12],[.23,.46],[.72,.59],[.55,.09],[.84,.03],[0,-.26]];
    outline.forEach(([x,y],i)=>maple[i?'lineTo':'moveTo'](x,y));
    scatter(vase,new THREE.ExtrudeGeometry(maple,{depth:.02,bevelEnabled:false}),heads);
  } else fruit(vase,heads);
  const note=little(.138,.237);
  note.rotation.y=-.33;
  box(note,[.398,.009,.244],linen,[0,.005,0]);
  for(const sign of [-1,1])wire(note,[[sign*.19,.01,-.11],[sign*.1,.011,-.046],[0,.013,.03]],.0026,metal);
  const seal=material(fall?0xad4121:0xc42349,{roughness:.49});
  cylinder(note,.041,.042,.012,seal,[0,.015,.03],28);
  addMesh(note,new THREE.TorusGeometry(.032,.0025,6,26),metal,[0,.022,.03],flat);
  cup(.362,-.073);
  return null;
}
