import * as T from '../vendor/three/three.module.min.js';
import {group,put,box,orb,cyl,hoop,rod,glow,paint,grain,canvasTex,tau,C,V,instance} from './forms.js';
import {noise} from './terrain.js';

// Bake stationary parts by finish, in the building's own coordinate frame.
// Lights, signs, animated pieces and interaction anchors stay independent.
export function batch(g){
  const sets=new Map();
  g.updateWorldMatrix(true,true);
  const undo=g.matrixWorld.clone().invert();
  g.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.material.transparent||!o.geometry.attributes.uv)return;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(o);
  });
  for(const [mat,parts] of sets){
    if(parts.length<2)continue;
    const geo=new T.BufferGeometry(),indices=[];
    const total=parts.reduce((n,p)=>n+p.geometry.attributes.position.count,0);
    for(const [name,stride] of [['position',3],['normal',3],['uv',2]])
      geo.setAttribute(name,new T.BufferAttribute(new Float32Array(total*stride),stride));
    let cursor=0;
    for(const p of parts){
      const a=p.geometry;
      a.applyMatrix4(new T.Matrix4().multiplyMatrices(undo,p.matrixWorld));
      for(const [name,b] of Object.entries(geo.attributes))b.array.set(a.attributes[name].array,cursor*b.itemSize);
      const n=a.attributes.position.count;
      for(let j=0;j<(a.index?.count??n);j++)indices.push(cursor+(a.index?a.index.getX(j):j));
      cursor+=n;p.removeFromParent();a.dispose();
    }
    geo.setIndex(indices);put(g,geo,mat);
  }
}

export function buildings({ice,dune,wood,cedar,slate,stone,trim,gold,snow}){
  const beam=grain('#603c37','wood'),copper=grain('#a77654','metal'),blue=paint('#314055',.66,.21);
  const amber=glow('#ffe3aa',1.2),recess=paint('#302432'),rope=grain('#c6a07a');
  const window=new T.MeshBasicMaterial({map:canvasTex((ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,0,h);
    for(const [k,c] of [[0,'#a15333'],[.28,'#ffb066'],[.64,'#ffe2a4'],[1,'#c57948']])grad.addColorStop(k,c);
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let x=0;x<w;x++){
      ctx.fillStyle=`rgba(90,40,32,${(.15+.14*Math.cos(x*.28))*(.6+Math.abs(x-128)/82)})`;
      ctx.fillRect(x,0,1,h);
    }
  },128,256)});
  function lamp(p,m,h=.8){
    cyl(p,.066,.092,h,m,0,h/2-.04,0,8);cyl(p,.125,.146,.24,stone,0,.066,0,8);
    for(const y of [h-.11,h+.016,h+.34])cyl(p,.146,.158,.044,gold,0,y,0,8);
    cyl(p,.115,.129,.31,window,0,h+.179,0,8);
    for(let i=0;i<4;i++)cyl(p,.012,.014,.32,m,Math.cos(i*1.571)*.13,h+.18,Math.sin(i*1.571)*.13,5);
    cyl(p,.039,.208,.129,m,0,h+.409,0,8);orb(p,.036,.064,.036,gold,0,h+.486,0,8);
  }
  function pane(p,x,y,z,w,h){
    box(p,w+.15,h+.19,.116,beam,x,y,z);
    box(p,w,h,.046,window,x,y,z+.078);
    for(const dx of [-.24,0,.24])box(p,.035,h+.05,.049,beam,x+dx*w,y,z+.123);
    for(const dy of [-.18,.18])box(p,w+.04,.036,.051,beam,x,y+h*dy,z+.126);
    box(p,w+.32,.079,.32,cedar,x,y-h*.5-.086,z+.083,.018);
  }
  function stairs(g,m){
    for(let i=0;i<4;i++)box(g,1.72,.14,.335,m,0,.391-i*.124,2.56+i*.311,.023);
  }
  function riad(g,m){
    const clay=grain('#d68e62','stone',3);
    box(g,4.71,.78,4.36,stone,0,-.08,0,.11);
    box(g,4.35,2.86,3.72,clay,0,1.61,0,.15);
    for(const y of [2.83,3.11])box(g,4.62,.15,4.05,stone,0,y,0,.065);
    box(g,2.63,1.24,2.46,clay,-.66,3.49,-.33,.11);
    box(g,2.81,.16,2.68,stone,-.66,4.1,-.33,.03);
    put(g,new T.SphereGeometry(1.14,32,12,0,tau,0,Math.PI*.5),m,-.66,4.19,-.33);
    cyl(g,.021,.06,.75,gold,-.66,5.4,-.33);
    orb(g,.14,.16,.14,gold,-.66,5.56,-.33,12);
    for(let i=-1;i<=1;i++){
      const x=i*1.37,r=i?.41:.55,y=i?1.71:1.83;
      box(g,r*2,y-.28,.073,recess,x,.14+y*.5,1.89);
      cyl(g,r,r,.077,recess,x,y,1.89).rotation.x=Math.PI/2;
      hoop(g,r+.038,.066,stone,x,y,1.91,Math.PI);
      for(const s of [-1,1])cyl(g,.071,.102,y,stone,x+s*(r+.04),y*.5,1.93,9);
      if(i)pane(g,x,1.32,1.93,.57,.85);
      else for(let n=-3;n<=3;n++)box(g,.122,1.6,.06,wood,n*.139,1.19,1.955);
      box(g,.19,.56,.04,window,-.66+i*.49,3.59,.91);
    }
    for(let i=-4;i<=4;i++)box(g,.115,.124,.81,beam,.466*i,2.72,2.08);
    const canopy=new T.PlaneGeometry(4.61,1.18,36,10),v=canopy.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),u=.59-v.getY(i);v.setXYZ(i,x,2.79-.29*u-.167*Math.cos(x*.69)-.04*Math.cos(x*14),1.94+u);
    }
    canopy.computeVertexNormals();put(g,canopy,paint('#85403c',.92,0,{side:T.DoubleSide}));
    for(const x of [-2.14,2.14])cyl(g,.044,.054,2.6,beam,x,1.22,3);
    box(g,4.48,.46,1.18,stone,0,.14,1.97,.07);stairs(g,stone);
  }
  function cabin(g,color){
    const roof=grain(color,'metal',3);
    if(dune){riad(g,roof);batch(g);return;}
    const pitch=.766;
    box(g,4.68,.89,4.54,stone,0,-.077,.069,.085);
    box(g,4.26,2.46,3.65,wood,0,1.55,0);
    const truss=new T.Shape();truss.moveTo(-2.14,0);truss.lineTo(2.14,0);truss.lineTo(0,2.07);truss.closePath();
    put(g,new T.ExtrudeGeometry(truss,{depth:3.65,bevelEnabled:false}),cedar,0,2.748,-1.826);
    box(g,4.77,.142,1.09,beam,0,.38,1.93);
    for(let i=-7;i<=7;i++)box(g,.302,.087,1.14,cedar,i*.312,.44,1.93);
    for(let i=0;i<11;i++)box(g,4.31,.181,.046,cedar,0,.599+i*.198,1.84);
    for(const s of [-1,1]){
      const x=s*1.24;
      box(g,3.72,.165,4.88,roof,x,3.691,.213,.054).rotation.z=-s*pitch;
      if(ice){
        box(g,3.72,.225,4.92,snow,x,3.84,.217,.115).rotation.z=-s*pitch;
        for(let i=0;i<12;i++)orb(g,.23,.089+.048*Math.cos(i*1.83),.32,snow,s*2.45,2.583,-1.87+i*.386,9);
      }else for(let i=-4;i<=5;i++)box(g,3.66,.085,.04,copper,x,3.79,.496*i).rotation.z=-s*pitch;
      box(g,3.75,.157,.139,beam,x,3.659,2.64).rotation.z=-s*pitch;
      box(g,3.71,.032,.149,copper,x,3.693,2.655).rotation.z=-s*pitch;
      for(const z of [-1.73,1.77,2.35])box(g,.144,2.35,.167,beam,s*2.069,1.525,z);
      for(let i=0;i<11;i++)box(g,.083,.174,3.71,cedar,s*2.141,.61+.192*i,0);
      pane(g,x,1.59,1.89,1.07,1.284);
      const wall=group(g,s*2.19,0,0);wall.rotation.y=s*Math.PI/2;
      for(const u of [-.91,.91])pane(wall,u,1.51,0,1.08,1.26);
      box(g,.087,1.22,.099,beam,s*.78,3.12,1.905);
      for(let j=0;j<4;j++)box(g,.136,1.38-.177*j,.054,window,s*(.184+j*.185),3.42-.088*j,1.863);
      rod(g,[s*1.91,2.65,2.42],[s*.16,4.46,2.42],.057,beam,6);
      for(let i=0;i<6;i++)orb(g,.038,.06,.038,amber,s*(.33+i*.398),4.38-i*.389,2.63,8);
      for(let i=0;i<6;i++)box(g,.059,.63,.056,beam,s*(1.046+i*.185),.782,2.36);
      box(g,1.25,.084,.143,beam,s*1.535,1.11,2.36);
      if(ice)box(g,1.26,.067,.166,snow,s*1.535,1.159,2.36,.048);
    }
    box(g,4.41,.138,.127,beam,0,2.626,2.366);
    box(g,.16,2.04,.091,beam,0,3.728,1.926);
    box(g,.97,2.12,.14,beam,0,1.471,1.935);
    pane(g,0,1.906,2.005,.54,.78);
    orb(g,.046,.046,.061,gold,.32,1.306,2.059,10);
    for(let j=0;j<12;j++)box(g,.562,.174,.59,stone,-1.266,3.377+j*.183,-.59,.017);
    box(g,.714,.125,.734,beam,-1.266,5.476,-.59,.05);stairs(g,wood);batch(g);
  }
  function deck(g){
    const lens=group(g,.82,.267,-.83);
    if(dune){
      for(let i=0;i<3;i++)cyl(g,2.23+.23*i,2.29+.23*i,.19,i===1?gold:stone,0,.162-i*.175,0,48);
      for(const r of [1.22,1.61,2.08])hoop(g,r,.024,gold,0,.257,0).rotation.x=Math.PI/2;
      for(let i=0;i<32;i++){
        const q=group(g);q.rotation.y=i*tau/32;
        box(q,.044,.021,i%4?.172:.39,copper,0,.257,1.85);
      }
      for(const x of [-1.76,1.76]){
        const p=group(g,x,.25,-.727);cyl(p,.12,.243,1.07,slate,0,.522,0,8);
        cyl(p,.22,.22,.11,gold,0,1.082,0,8);
        for(const a of [-.83,.54])hoop(p,.364,.024,gold,0,1.459,0).rotation.y=a;
        orb(p,.117,.117,.117,amber,0,1.459,0,14);
      }
    }else{
      for(let i=-8;i<=8;i++)box(g,4.64,.141,.232,i%5?cedar:wood,0,.181,i*.243,.01);
      for(const s of [-1,1]){
        const x=2.173*s;
        box(g,.16,.266,4.19,beam,x,.023,0);
        for(let i=0;i<4;i++){
          const z=-1.87+i*1.239;
          cyl(g,.075,.096,2.68,wood,x,-.181,z,12);
          for(const y of [.82,1.105])cyl(g,.081,.081,.074,copper,x,y,z,12);
          if(i===0)lamp(group(g,x,1.152,z),blue,.13);
          if(i<3)for(const y of [.666,1.011]){
            const curve=new T.CatmullRomCurve3([new V(x,y,z),new V(x,y-.133,z+.62),new V(x,y,z+1.239)]);
            put(g,new T.TubeGeometry(curve,9,.022,5,false),rope);
          }
        }
        if(ice)box(g,.413,.081,4.21,snow,x,.268,0,.047);
      }
      for(let i=0;i<3;i++)box(g,1.87,.139,.348,wood,0,.114-i*.119,2.144+i*.32,.028);
    }
    for(let i=0;i<3;i++){
      const x=.539*Math.cos(i*tau/3),z=.539*Math.sin(i*tau/3);
      rod(lens,[x,0,z],[0,1.203,0],.038,wood,8);
      rod(lens,[x*.61,.45,z*.61],[0,.552,0],.014,copper,7);
      cyl(lens,.048,.051,.101,trim,x,.052,z,8);
    }
    cyl(lens,.16,.13,.16,gold,0,1.164,0);
    const tube=group(lens,0,1.34,0);tube.rotation.order='YXZ';tube.rotation.set(-1.081,.676,0);
    cyl(tube,.137,.115,1.121,blue);cyl(tube,.089,.061,.376,trim,0,-.69,0);
    cyl(tube,.165,.152,.257,copper,0,.542,0);
    for(const y of [-.813,-.512,-.122,.168,.461,.645]){
      const r=y<-.6?.09:y<.4?.142:.173;cyl(tube,r,r,.047,gold,0,y,0);
    }
    cyl(tube,.145,.151,.013,slate,0,.673,0);batch(g);
  }
  function observatory(g){
    cyl(g,2.58,2.74,2.73,stone,0,.782,0,64);
    for(const [y,h,r,m] of [[.21,.23,2.78,trim],[.61,.075,2.71,gold],[1.86,.081,2.675,copper],[2.12,.31,2.76,slate],[2.31,.096,2.82,gold],[2.436,.136,2.64,blue]])
      cyl(g,r,r+.025,h,m,0,y,0,64);
    for(let i=0;i<24;i++){
      const k=group(g);k.rotation.y=i*tau/24;
      if(i===0){
        box(k,1.14,1.89,.14,beam,0,.968,2.725,.054);
        for(const x of [-.25,.25])box(k,.37,.87,.046,window,x,1.193,2.812);
      }else if(i>1&&i<23){
        box(k,.419,.998,.157,slate,0,1.247,2.613,.047);
        box(k,.32,.789,.046,window,0,1.247,2.719);
        for(const y of [1.146,1.466])box(k,.348,.035,.044,trim,0,y,2.748);
      }
      if(i%2===1)box(k,.109,1.97,.22,stone,0,1.18,2.692);
    }
    // Paired shells and a recessed shutter leave an actual meridian slit.
    const dome=group(g,0,2.482,0);dome.rotation.y=-.59;
    put(dome,new T.SphereGeometry(2.242,40,16,0,tau,0,Math.PI*.5),recess);
    for(const s of [-1,1]){
      const shell=group(dome);shell.rotation.z=-s*Math.PI/2;
      put(shell,new T.SphereGeometry(2.492,36,16,0,Math.PI,0,1.357),blue).rotation.y=-s*Math.PI/2;
      for(const a of [.56,.89,1.14,1.349]){
        const r=2.494*Math.sin(a);
        hoop(dome,r,.029,a>1.34?gold:trim,s*Math.cos(a)*2.49,0,0,Math.PI).rotation.y=Math.PI/2;
      }
    }
    const telescope=group(dome,0,.46,.17);telescope.rotation.x=.843;
    cyl(telescope,.388,.351,3.44,trim,0,1.76,0);
    for(const y of [2.21,2.49,3.12,3.411])cyl(telescope,.43,.43,.09,gold,0,y,0);
    cyl(telescope,.31,.31,.021,recess,0,3.49,0);batch(g);
  }
  return {cabin,deck,lamp,observatory,window};
}

// Continuous fluted rock with a worn opening. The top and underside weather independently.
export function canyon(scene){
  const strata=paint('#ffffff',.97,0,{side:T.DoubleSide,vertexColors:true});
  const russet=new C('#9a4734'),blush=new C('#f49f65');
  function formation(x,z,w,h,d,bridge){
    const width=bridge?128:44,layers=48;
    const geo=new T.PlaneGeometry(1,1,width,layers),p=geo.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const u=2*p.getX(i),v=p.getY(i)+.5,a=Math.PI*2*v;
      const t=bridge?u:v,mid=bridge?u*w:0,phase=bridge?a:u*Math.PI;
      const y=bridge?Math.sin(phase):v,b=Math.cos(phase),q=Math.sin(phase);
      const fluting=noise(b*5+t*6+x,q*5+v*.72);
      const arch=Math.sqrt(Math.max(0,1-1.13*t*t));
      const thick=.128+.24*(1-arch)+.048*noise(t*7,x);
      const dy=bridge?(.405+.465*arch+thick*y+.082*noise(t*4,z)):(v-.12);
      const band=dy*h+.15*Math.sin(t*4)+.1*fluting;
      const ripple=Math.sin(band*4.2)*.04+.019*Math.sin(band*11.12)+.14*(noise(band*1.6,3)-.5);
      const r=bridge?.86+ripple+.242*fluting:.86-.36*v+.37*fluting+.16*Math.cos(v*5.51)+ripple;
      const cap=v>=1?0:1;
      const X=bridge?mid:x*.067*v+w*r*b*cap;
      const Y=dy*h+.37*(fluting-.41)+.16*noise(X*2+fluting,dy);
      const Z=d*r*(bridge?b*(1-.4*arch):q*cap);
      p.setXYZ(i,X+x,Y,Z+z+.74*noise(X*.51,Y*.36));
      const c=russet.clone().lerp(blush,.35+.22*noise(band*3,z)+.12*Math.sin(band*4.2)+fluting*.24);
      colors.push(...c.multiplyScalar(.77+.28*noise(X*4,Y*5)).toArray());
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();put(scene,geo,strata);
  }
  formation(-1,-23,11.4,11.6,2.68,true);
  for(const k of [[-11.2,-23,4.73,13,4.56],[9.1,-23,3.74,15,4.7],[-14,-21,2.63,9.18,3.51],[11.6,-21,2.4,11.54,3.42],[13.1,-18,2.04,7,2.92],[-9.7,-20,2.36,8,3],[-19.2,-24,2.13,15.9,2.3],[19.3,-26,6.86,11.2,5.42]])formation(...k,false);
}

export function village(g,floor,{window,stone,ice,dune,gold,slate}){
  const towers=[],roofs=[],windows=[],details=[],arches=[];
  const teal=paint(dune?'#4c696d':'#48445e',.66,.19);
  const palette=dune?['#db9a68','#c98460','#f1cc94']:['#a07c78','#736581','#ccb69d','#8e7993'];
  // A rising street, stepping up from the local terrain behind the clock tower.
  const elevation=(x,z)=>floor(g.position.x-x,g.position.z-z)-g.position.y;
  for(let row=0;row<4;row++)for(let col=-3;col<=3;col++){
    if(!col&&row<2)continue;
    const x=col*2.78,z=-row*3.41-.45*Math.sin(col*4.8);
    const base=elevation(x,z),floors=2+row+Math.round(noise(col*6,15+row)*2),w=2.34-.2*noise(x,z);
    const h=base+floors*1.04+.32,style=palette[Math.floor(noise(x,2+z)*palette.length)];
    towers.push([x,h*.5-1.75,z,w,h+3.5,2.38,0,style]);
    roofs.push([x,h+.572,z,1.89,dune?.36:1.28,1.92,Math.PI*.25]);
    details.push([x,h,z,w+.22,.144,2.56],[x+.738,h+.713,z-.43,.278,1.47,.32]);
    for(let r=0;r<floors;r++){
      const y=h-.632-r*1.04;
      details.push([x,y-.478,z+1.212,w+.13,.059,.19]);
      for(const dx of [-.669,0,.669]){
        const lit=noise(x+dx*9,y*12)>.34;
        details.push([x+dx,y,z+1.19,.475,.737,.076]);
        if(lit)windows.push([x+dx,y,z+1.243,.346,.531,.036]);
        arches.push([x+dx,y+.334,z+1.236,.521,.091,.152]);
        arches.push([x+dx,y,z+1.274,.033,.683,.048]);
      }
    }
  }
  const cube=new T.BoxGeometry();
  instance(g,cube,paint('#ffffff',.88),towers);
  instance(g,cube,slate,details);
  instance(g,cube,stone,arches);
  instance(g,cube,window,windows).castShadow=false;
  instance(g,new T.ConeGeometry(1,1,4),ice?paint('#dce3ee'):teal,roofs);
  const tower=group(g,0,elevation(0,0),.66);
  box(tower,2.56,8.55,2.61,stone,0,2.01,0,.069);
  for(const h of [.42,4.04,6.15,6.47])box(tower,2.91,.182,2.89,teal,0,h,0,.036);
  for(const s of [-1,1]){
    box(tower,.21,6.38,.236,slate,s*1.14,3.056,1.31);
    box(tower,.419,1.32,.136,window,s*.429,2.98,1.339);
    box(tower,.051,1.42,.102,teal,s*.429,2.98,1.42);
  }
  for(let i=0;i<11;i++)box(tower,.145,1.69,.18,teal,(i-5)*.144,.682,1.327);
  const face=group(tower,0,5.132,1.344);
  cyl(face,.83,.83,.089,glow('#ffdc9d')).rotation.x=Math.PI/2;
  hoop(face,.851,.083,gold);hoop(face,.683,.02,teal,0,0,.052);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    box(face,.039,.111,.036,teal,.576*Math.sin(a),.576*Math.cos(a),.077).rotation.z=-a;
  }
  rod(face,[0,0,.092],[-.311,.21,.092],.046,teal,6);
  rod(face,[0,0,.093],[.438,.257,.093],.033,teal,6);
  cyl(tower,.68,2.06,1.26,teal,0,7.16,0,4).rotation.y=Math.PI/4;
  cyl(tower,.54,.67,.691,window,0,8.114,0,8);
  cyl(tower,.014,.795,1.883,teal,0,9.383,0,8);
  orb(tower,.123,.18,.123,gold,0,10.334,0,12);batch(tower);
}

export function sailboat(scene){
  const g=group(scene,7.61,.081,-19.64);g.rotation.y=-.71;
  const frame=paint('#663f42'),cloth=paint('#fff2d6',.94,0,{side:T.DoubleSide});
  const keel=orb(g,1.69,.327,.47,frame);keel.rotation.z=.063;
  box(g,2.761,.082,.74,paint('#fff1d7'),0,.273,0,.04);
  cyl(g,.02,.045,3.34,frame,0,1.928,0,9);
  for(const side of [-1,1]){
    const sheet=new T.PlaneGeometry(1,1,9,11),p=sheet.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5;
      p.setXYZ(i,side*(.056+(1-v)*u*(side===1?1.48:1.17)),.534+v*(side===1?2.93:2.49)+u*.102,Math.sin(u*3.14)*(1-v)*.45);
    }
    sheet.computeVertexNormals();put(g,sheet,cloth);
  }
  batch(g);return g;
}
