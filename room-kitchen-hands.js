import * as T from './vendor/three/three.module.min.js';
import {polygonArea,simmer,panWave,boardOrigins,freshPieces,fishFlakeParts} from './kitchen-physics.js';
import {polygonCentre} from './kitchen-board.js';

function add(g,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;
}
// Food uses shaped geometry plus local color and microsurface texture, not billboard sprites.
const sample=(i,k=0)=>{const n=Math.sin(i*71.73+k*113.17)*17963.91;return n-Math.floor(n);};
function skinTexture(kind){
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const x=c.getContext('2d'),w=c.width,h=c.height,egg=kind==='egg';
  const pixels=x.createImageData(w,h);
  for(let y=0;y<h;y++)for(let u=0;u<w;u++){
    const a=u/w*Math.PI*2,b=y/h*Math.PI;
    const cloud=Math.sin(a*3+Math.sin(b*5)*.83)*.46+Math.cos(a*8+b*6)*.20
      +Math.sin(a*17+Math.cos(b*14))*.10+Math.cos(a*37+b*31)*.05;
    const shoulder=(Math.max(0,1-y/h)*.95)**5,j=(y*w+u)*4;
    const grain=((Math.imul(u+1,73856093)^Math.imul(y+5,19349663))>>>0)%29/29-.5;
    const ch=egg?[175+cloud*17,126+cloud*15,88+cloud*11]:
      [156+cloud*24+shoulder*13,44+cloud*18+shoulder*19,25+cloud*9+shoulder*9];
    for(let k=0;k<3;k++)pixels.data[j+k]=ch[k]+grain*(egg?7:5);
    pixels.data[j+3]=255;
  }
  x.putImageData(pixels,0,0);
  for(let i=0;i<(egg?1100:2100);i++){
    const r=sample(i,7),u=sample(i,6)*w,v=sample(i,5)*h;
    x.fillStyle=egg?(i%4===0?'#70432c48':'#79513c24'):(i%5===0?'#f9c4822e':'#ff96571c');
    const d=(egg?.31:.23)+r*r*(egg?1.25:.67);
    x.beginPath();x.ellipse(u,v,d,d*.73,0,0,Math.PI*2);x.fill();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function poreMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d'),d=x.createImageData(128,128);
  for(let i=0;i<16384;i++){
    const v=132+(sample(i,11)-.5)*62+9*Math.sin(i*.07);
    d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255;
  }
  x.putImageData(d,0,0);
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
export function tomatoBody(r=.096){
  const geo=new T.SphereGeometry(1,52,36),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)],a=Math.atan2(z,x);
    const lobe=1+.039*Math.cos(a*5+.36)+.024*Math.sin(a*3)+.025*y*Math.cos(a);
    const shoulders=1+.07*y-.045*y*y;
    const dimple=.023*(r/.096)*Math.max(0,y)**13;
    p.setXYZ(i,x*r*lobe*shoulders,r*(.81+.86*y)-dimple+.003*Math.sin(a*3)*Math.sqrt(Math.max(0,1-y*y)),z*r*lobe*shoulders*.96);
  }
  geo.computeVertexNormals();return geo;
}
export function buildProduce(tomato,egg,noodles){
  const bump=poreMap();
  const red=new T.MeshPhysicalMaterial({map:skinTexture('tomato'),bumpMap:bump,bumpScale:.00071,
    roughness:.37,clearcoat:.25,clearcoatRoughness:.3});
  add(tomato,tomatoBody(),red,0,.004,0);
  const leafMaterial=new T.MeshStandardMaterial({roughness:.69,vertexColors:true,side:T.DoubleSide});
  const veinMaterial=new T.MeshStandardMaterial({color:0x706537,roughness:.78});
  for(let k=0;k<5;k++){
    const a=k*Math.PI*2/5+sample(k,3)*.25,len=.033+sample(k,7)*.024;
    const points=[],cols=[],idx=[],veins=[];
    for(let j=0;j<=9;j++){
      const t=j/9,along=.007+len*t,half=(.0035+.0078*Math.sin(t*Math.PI))*(1-t)+.0006;
      const sway=.0035*Math.sin(t*2.2+k),yy=.143+.015*Math.sin(t*Math.PI*1.32)+.003*Math.cos(k*1.8)*t;
      for(const across of [-1,0,1]){
        const d=across*half+sway;
        points.push(Math.cos(a)*along-Math.sin(a)*d,yy+.0024*Math.abs(across)*Math.sin(t*3),Math.sin(a)*along+Math.cos(a)*d);
        const c=new T.Color(across===0?0x787640:(k%2?0x4a532b:0x536037));
        c.multiplyScalar(.78+.31*sample(j,k));cols.push(c.r,c.g,c.b);
      }
      veins.push(new T.Vector3(points.at(-6),yy+.0005,points.at(-4)));
      if(j<9)for(let b=0;b<2;b++){
        const i=j*3+b;idx.push(i,i+3,i+1,i+1,i+3,i+4);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(idx);g.computeVertexNormals();
    add(tomato,g,leafMaterial);
    add(tomato,new T.TubeGeometry(new T.CatmullRomCurve3(veins),9,.00058,4,false),veinMaterial);
  }
  add(tomato,new T.CylinderGeometry(.0034,.0058,.025,14),veinMaterial,.001,.151,-.001).rotation.z=.23;
  const shell=new T.MeshPhysicalMaterial({map:skinTexture('egg'),bumpMap:bump,bumpScale:.001,
    roughness:.67,clearcoat:.031});
  const shellProfile=Array.from({length:37},(_,i)=>{
    const a=i/36*Math.PI,q=Math.cos(a);
    return new T.Vector2(.045*Math.sin(a)*(1+.19*q),.002+.061*(1-q)-.052);
  });
  const eggMesh=add(egg,new T.LatheGeometry(shellProfile,48),shell,0,.052,0);
  eggMesh.rotation.set(.11,0,-.29);
  // Bundle of individual dry strands; combined buffers keep it to three draw calls.
  for(const [batch,hue] of [0xcda05a,0xe2ba73,0xd9ac63].entries()){
    const positions=[],normals=[];
    for(let i=batch;i<54;i+=3){
      const a=i*2.39996,r=.032*Math.sqrt(i/54);
      const yy=.038+Math.sin(a)*r*.86,zz=Math.cos(a)*r*1.28;
      const length=.103+sample(i,3)*.017;
      const points=[-1,-.52,0,.52,1].map((t,j)=>new T.Vector3(t*length,
        yy+.0017*Math.sin(i*1.7+j),zz+.0028*Math.cos(i+j*.86)));
      const tube=new T.TubeGeometry(new T.CatmullRomCurve3(points),8,.0023+sample(i,8)*.00064,5,false);
      const attr=tube.attributes,p=attr.position,n=attr.normal;
      for(const index of tube.index.array){
        positions.push(p.getX(index),p.getY(index),p.getZ(index));normals.push(n.getX(index),n.getY(index),n.getZ(index));
      }
      tube.dispose();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    add(noodles,geo,new T.MeshStandardMaterial({color:hue,roughness:.86}));
  }
  const paper=new T.MeshStandardMaterial({color:0x9b836e,roughness:.95,side:T.DoubleSide,bumpMap:bump,bumpScale:.0017});
  const band=add(noodles,new T.CylinderGeometry(.037,.037,.044,32,1,true),paper,0,.037,0);
  band.rotation.z=Math.PI/2;band.scale.set(.86,1,1.2);
  const hem=add(noodles,new T.BoxGeometry(.028,.002,.022),new T.MeshStandardMaterial({color:0xc5aa8a,roughness:.95}),.003,.069,.006);
  hem.rotation.y=.17;
  // The item origin is its contact point; carry, shelf, counter and floor use the same mesh.
  const bounds=new T.Box3(),part=new T.Box3();
  for(const root of [tomato,egg,noodles]){
    root.updateWorldMatrix(true,true);bounds.makeEmpty();
    const visible=root.children.filter(o=>o.isMesh&&o.material.visible);
    for(const o of visible)bounds.union(part.setFromObject(o,true));
    if(!bounds.isEmpty()){
      const y=root.getWorldPosition(new T.Vector3()).y-bounds.min.y;
      for(const o of visible)o.position.y+=y;
    }
  }
}

export function buildVegetable(id,root,cooked=false){
  if(id==='chili'){
    const positions=[],setSkin=[],indices=[],colors=[],uv=[];
    const rows=44,sides=18,hue=new T.Color(),red=new T.Color(cooked?0xa72e2a:0xc33827);
    for(let j=0;j<=rows;j++){
      const u=j/rows,x=-.070+u*.147,lift=.014+.021*Math.sin(u*1.86),curve=.038*u*u;
      const r=(.017*(1-u)**.73+.0016)*Math.min(1,.55+u*5);
      for(let k=0;k<sides;k++){
        const a=k/sides*Math.PI*2,sz=r*(1+.065*Math.sin(u*10+a*3));
        positions.push(x,lift+Math.cos(a)*sz*.86,curve+Math.sin(a)*sz);
        // A few uneven pockets collapse while broader patches stay smooth.
        const patch=.33+.67*(.5+.5*Math.sin(u*23+a*1.7))**1.6;
        const dent=Math.exp(-((u-.36-.07*Math.sin(a*2))**2)/.0027)*(.42+.58*Math.cos(a+.45)**2);
        const wr=.94+.032*Math.sin(u*53+a*4+.97*Math.sin(a*3+u*17))*patch-.16*dent-.035*Math.sin(u*18-a*2)**2;
        setSkin.push(x*.965,lift*.86+Math.cos(a)*sz*.80*wr,curve*1.11+Math.sin(a)*sz*wr);
        uv.push(u,k/sides);
        hue.copy(red).multiplyScalar(.73+.28*Math.sin(a*.5+u*3)**2+.13*sample(j,k));
        colors.push(hue.r,hue.g,hue.b);
        if(j<rows){
          const p=j*sides+k,q=j*sides+(k+1)%sides;
          indices.push(p,q,p+sides,q,q+sides,p+sides);
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const wilted=g.clone();wilted.setAttribute('position',new T.Float32BufferAttribute(setSkin,3));wilted.computeVertexNormals();
    g.morphAttributes.position=[wilted.attributes.position];g.morphAttributes.normal=[wilted.attributes.normal];wilted.dispose();
    const pepper=add(root,g,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.37,clearcoat:.29,side:T.DoubleSide,
      bumpMap:poreMap(),bumpScale:.00036}));pepper.name='chili-skin';pepper.userData.heatWrinkle=true;
    const stem=new T.CatmullRomCurve3([new T.Vector3(-.065,.018,0),new T.Vector3(-.083,.021,-.004),new T.Vector3(-.095,.033,-.009)]);
    add(root,new T.TubeGeometry(stem,9,.0036,7,false),new T.MeshStandardMaterial({color:0x677747,roughness:.66}));
  }else if(id==='mushroom'){
    for(const [x,z,size] of [[-.034,-.009,1],[.035,.035,.78]]){
      const m=new T.Group();root.add(m);m.position.set(x,0,z);m.scale.setScalar(size);
      const attach=(profile,mat)=>add(m,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),48),mat);
      const silk=new T.MeshStandardMaterial({color:cooked?0xc4a17c:0xd9c0a1,bumpMap:poreMap(),bumpScale:.00044,roughness:.72});
      const stem=attach([[0,.002],[.010,.002],[.014,.005],[.014,.012],[.012,.022],[.010,.032],[.011,.038],[.014,.042],[0,.045]],silk);
      const vertices=stem.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i),a=Math.atan2(z,x);
        const u=y/.045,k=1+.064*Math.sin(a*5+u*.8)+.025*Math.cos(a*9-u*1.4);
        vertices.setXYZ(i,x*k+.004*u*u,y,z*k-.002*u*u);
      }
      stem.geometry.computeVertexNormals();stem.name='shiitake-fibrous-stem';
      const cap=[[0,.039],[.009,.036],[.016,.034],[.025,.031],[.034,.030],[.040,.031],[.044,.034],[.045,.038],[.043,.043],[.038,.049],[.032,.054],[.024,.059],[.015,.062],[.007,.063],[0,.063]];
      const top=attach(cap,new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,bumpMap:poreMap(),bumpScale:.00105,roughness:.76}));
      const p=top.geometry.attributes.position,shade=[],coffee=new T.Color(cooked?0x865d43:0x765140),wheat=new T.Color(0xc7a680),tint=new T.Color();
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x),rim=r/.045;
        const wave=.06*Math.sin(a*5+size)+.028*Math.cos(a*9);
        p.setXYZ(i,x*(1+wave*rim),y+(.0031*Math.sin(a*4)+.0022*Math.cos(a*7+size))*rim,z*(1+wave*rim));
        const fissure=Math.max(0,Math.sin(a*7+r*380+.55*Math.sin(a*5-r*240)))**7;
        const gill=T.MathUtils.smoothstep(y,.032,.052);
        tint.copy(wheat).lerp(coffee,gill*.83).lerp(wheat,(.12+.24*fissure)*gill+rim*.13);
        shade.push(tint.r,tint.g,tint.b);
      }
      top.geometry.setAttribute('color',new T.Float32BufferAttribute(shade,3));top.geometry.computeVertexNormals();
      top.name='shiitake-cap';top.rotation.z=-.05;
      const ribs=new T.MeshStandardMaterial({color:0xc8aa91,roughness:.81,side:T.DoubleSide});
      const pos=[],ix=[];
      for(let i=0;i<54;i++){
        const a=(i+.16*Math.sin(i*2.4))*Math.PI*2/54,start=pos.length/3,extent=.039+.002*Math.sin(i*2.4);
        for(let j=0;j<=5;j++){
          const t=j/5,inner=i%3===0?.012:.020,r=inner+(extent-inner)*t,wave=a+.045*Math.sin(t*3.1);
          const x=r*Math.cos(wave),z=r*Math.sin(wave),y=.034-.006*Math.sin(Math.PI*t);
          pos.push(x,y,z,x,y-(i%3===0?.0021:.00135)*Math.sin(.2+Math.PI*t*.92),z);
          if(j<5){const k=start+j*2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}
        }
      }
      const gills=new T.BufferGeometry();gills.setAttribute('position',new T.Float32BufferAttribute(pos,3));gills.setIndex(ix);gills.computeVertexNormals();
      const g=add(m,gills,ribs);g.castShadow=false;g.name='shiitake-gills';
    }
  }else if(id==='scallion'){
    const palette=[0xd9e5b9,0x94ad75,cooked?0x597d43:0x456f40].map(color=>new T.MeshStandardMaterial({color,roughness:.66}));
    const roots=new T.MeshStandardMaterial({color:0xab977a,roughness:.83});
    for(let i=0;i<3;i++){
      const x=(i-1)*.022,y=.012+i*.004;
      const p=[new T.Vector3(x,y,.096),new T.Vector3(x+.002,y+.004,.04),
        new T.Vector3(x-.004,y+.011,-.019),new T.Vector3(x+.005,y+.023,-.091+i*.013)];
      const tube=new T.TubeGeometry(new T.CatmullRomCurve3(p),16,.0053-i*.00035,8,false);
      tube.clearGroups();
      const step=8*6; tube.addGroup(0,step*5,0);tube.addGroup(step*5,step*4,1);tube.addGroup(step*9,step*7,2);
      add(root,tube,palette);
      for(let j=0;j<3;j++){
        const filament=new T.CatmullRomCurve3([p[0],new T.Vector3(x+j*.0015-.002,y-.002,.104),new T.Vector3(x+j*.002-.003,y,.113)]);
        const hair=add(root,new T.TubeGeometry(filament,4,.00055,4,false),roots);hair.castShadow=false;
      }
    }
  }else if(id==='shrimp'){
    // One tapered abdomen with seven overlapping muscle bands, not a chain of spheres.
    const rows=48,around=20,raw=[],set=[],cols=[],indices=[],uv=[],pigment=[];
    const pearl=new T.Color(0xc3bcb1),spine=new T.Color(0x927e75),milk=new T.Color(0xffe6c7),coral=new T.Color(0xee8862);
    const blend=new T.Color(),cookedColors=[];
    function point(t,a,done){
      const angle=-1.38+t*(2.82+1.17*done),r=.031-.006*t-.004*done;
      const bevel=Math.min(1,.20+Math.sin(Math.PI*Math.min(1,t/.18)*.5)*.80,.30+(1-t)*8);
      const band=(.5+.5*Math.cos(2*Math.PI*(t*7+.08*Math.sin(a))))**6;
      const w=(.0135-.0072*t+.0027*Math.sin(t*Math.PI))*bevel*(1-.085*band)*(1+.08*done);
      return [(r+Math.cos(a)*w)*Math.cos(angle),.014+Math.sin(a)*w*.82+done*.003*Math.sin(t*Math.PI),(r+Math.cos(a)*w)*Math.sin(angle)];
    }
    for(let k=0;k<=rows;k++)for(let l=0;l<=around;l++){
      const t=k/rows,a=l/around*Math.PI*2;
      raw.push(...point(t,a,0));set.push(...point(t,a,1));uv.push(t,l/around);
      const dorsal=(.5+.5*Math.cos(a))*.65+.35*Math.max(0,Math.sin(a));
      const vein=(.5+.5*Math.cos(2*Math.PI*(t*7+.10*Math.sin(a))))**4;
      const speck=sample(k,l)*.047,mark=Math.min(1,(vein*.59+dorsal*.32+speck)*(.63+t*.37));
      blend.copy(pearl).lerp(spine,mark*.72);cols.push(blend.r,blend.g,blend.b);
      blend.copy(milk).lerp(coral,Math.min(1,mark+Math.max(0,t-.74)*1.3));cookedColors.push(blend.r,blend.g,blend.b);
      if(k<rows&&l<around){const p=k*(around+1)+l;indices.push(p,p+around+1,p+1,p+1,p+around+1,p+around+2);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(raw,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    const cookedGeo=geo.clone();cookedGeo.setAttribute('position',new T.Float32BufferAttribute(set,3));cookedGeo.computeVertexNormals();
    geo.morphAttributes.position=[cookedGeo.attributes.position];geo.morphAttributes.normal=[cookedGeo.attributes.normal];
    const shell=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.40,clearcoat:.29,clearcoatRoughness:.47});
    const fanMat=new T.MeshPhysicalMaterial({color:0xe5ac89,side:T.DoubleSide,roughness:.41,clearcoat:.18});
    for(const [x,z,size,twist] of [[-.034,-.017,1,.18],[.033,.022,.80,-.62]]){
      const body=new T.Group();body.position.set(x,0,z);body.rotation.y=twist;body.scale.setScalar(size);root.add(body);
      const shellMesh=add(body,geo,shell);shellMesh.name='prawn-abdomen';shellMesh.userData.prawnFlesh={raw:cols,set:cookedColors};
      const tail=new T.Group();body.add(tail);tail.userData.prawnFan=true;
      for(const side of [-1,0,1]){
        const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(-.0025,.0035,-.0048,.011,-.001,.013);
        shape.bezierCurveTo(.0027,.012,.0038,.006,0,0);
        const leaf=add(tail,new T.ShapeGeometry(shape,10),fanMat);leaf.rotation.x=Math.PI/2;leaf.rotation.z=side*.54;leaf.position.x=side*.0019;
      }
      const a=1.44;tail.position.set(.025*Math.cos(a),.014,.025*Math.sin(a));tail.rotation.y=-a;
      if(cooked)shellMesh.morphTargetInfluences[0]=1;
    }
    cookedGeo.dispose();
  }else if(id==='salmon'){
    const [ox,oz]=boardOrigins.salmon,ring=freshPieces('salmon')[0][0],shape=new T.Shape();
    ring.forEach(([x,z],i)=>shape[i?'lineTo':'moveTo'](x-ox,oz-z));shape.closePath();
    const body=refineCut(new T.ExtrudeGeometry(shape,{depth:.027,bevelSize:.003,bevelThickness:.002,bevelSegments:2}),.009);
    body.rotateX(-Math.PI/2);
    const p=body.attributes.position,u=body.attributes.uv,groups=body.groups.slice();
    body.clearGroups();
    for(const g of groups)for(let i=g.start;i<g.start+g.count;i+=3){
      const y=Math.max(p.getY(i),p.getY(i+1),p.getY(i+2));
      const id=y<.002?2:g.materialIndex===0?0:1;
      const prev=body.groups.at(-1);
      if(prev&&prev.materialIndex===id&&prev.start+prev.count===i)prev.count+=3;else body.addGroup(i,3,id);
      for(let j=i;j<i+3;j++){
        const x=p.getX(j),z=p.getZ(j),h=p.getY(j);
        p.setY(j,.0025+h*(.83+.17*Math.cos((x+.012)*21)+.10*Math.sin(z*29)));
        u.setXY(j,.5+x/.175,id===1?Math.max(0,Math.min(1,h/.031)):.5-z/.104);
      }
    }body.computeVertexNormals();
    const flesh=new T.MeshPhysicalMaterial({map:vegetableFace('salmon'),roughness:.38,clearcoat:.21});
    const edge=new T.MeshPhysicalMaterial({map:cutEdgeTexture('salmon'),roughness:.51,bumpMap:poreMap(),bumpScale:.00044});
    const skin=new T.MeshStandardMaterial({map:salmonSkin(),roughness:.54,metalness:.13});skin.userData.contact=1;
    flesh.userData.fishFlesh=edge.userData.fishFlesh=true;
    addSalmonFlake(body,.027,(i)=>[p.getX(i),p.getZ(i)]);
    const fillet=add(root,body,[flesh,edge,skin]);fillet.name='salmon-fillet';fillet.userData.heatWrinkle='salmon';
  }else if(id==='tofu'){
    const body=new T.BoxGeometry(.030,.025,.028,10,9,10),positions=body.attributes.position;
    const v=new T.Vector3();
    for(let i=0;i<positions.count;i++){
      v.fromBufferAttribute(positions,i);
      const x=T.MathUtils.clamp(v.x,-.013,.013),y=T.MathUtils.clamp(v.y,-.0105,.0105),z=T.MathUtils.clamp(v.z,-.012,.012);
      const wav=.00038*Math.sin(x*587+z*229)*Math.cos(y*421-z*391);
      v.sub(new T.Vector3(x,y,z)).normalize().multiplyScalar(.00235+wav).add(new T.Vector3(x,y,z));
      positions.setXYZ(i,v.x+.00023*Math.sin(z*312),v.y,v.z+.00025*Math.sin(y*440+x*178));
    }
    body.computeVertexNormals();
    const texture=cutEdgeTexture('tofu'),pore=poreMap();
    // The underside in contact with the pan browns more than the pale cut face.
    const faces=[.54,.54,.19,1,.54,.54].map((contact,i)=>{
      const m=new T.MeshStandardMaterial({color:cooked?0xe7bd82:i===2?0xfff5df:0xf2e6cb,
        map:texture,bumpMap:pore,bumpScale:.00059,roughness:.74});m.userData.contact=contact;return m;
    });
    const block=add(root,body,faces,0,.024,0);block.scale.set(4.2,1.92,3.14);block.name='porous-tofu-block';
  }else if(id==='corn'||id==='peas'){
    const corn=id==='corn',seed=new T.SphereGeometry(1,18,14),p=seed.attributes.position,colors=[];
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const seam=Math.exp(-((x-.18*y)**2/.029+(z-.91)**2/.14));
      if(corn){const widen=.84+.23*y;p.setXYZ(j,x*widen*(1+.08*Math.abs(z)),y*.95+.08*x*x,z*(.88+.1*y)-.13*seam);}
      else p.setXYZ(j,x*(1+.022*y),y+.018*x,z-.080*seam);
      const hilum=Math.exp(-(x*x/.13+(y+.32)**2/.074+(z-.86)**2/.15));
      colors.push(1-.10*hilum,1-.14*seam-.16*hilum,1-.19*hilum);
    }seed.setAttribute('color',new T.Float32BufferAttribute(colors,3));seed.computeVertexNormals();
    const tones=(corn?[0xe8aa2f,0xffd46a,0xf4be43]:[0x648945,0x799b4c,0x8eb45c])
      .map(color=>new T.MeshPhysicalMaterial({color,vertexColors:true,roughness:cooked?.40:.55,clearcoat:corn?.21:.12}));
    for(let i=0;i<17;i++){
      const a=i*2.39996,r=.046*Math.sqrt(i/17);
      const o=add(root,seed,tones[i%3],Math.cos(a)*r,.009+(i<5?.011:0),Math.sin(a)*r*.73);
      const k=.86+.20*sample(i,3);
      o.scale.set((corn?.010:.0087)*k,(corn?.007:.0084)*k,(corn?.0062:.0083)*k);o.rotation.y=a+.7;
    }
  }
}

function tomatoSection(){
  const c=document.createElement('canvas');c.width=c.height=768;
  const x=c.getContext('2d'),C=256;x.scale(1.5,1.5);
  const grain=(i,s=0)=>((Math.sin(i*71.73+s*113.17)*17963.91)%1+1)%1;
  const base=x.createRadialGradient(244,226,18,C,C,280);
  base.addColorStop(0,'#d36349');base.addColorStop(.40,'#bf5036');base.addColorStop(.78,'#c65940');base.addColorStop(1,'#882c25');
  x.fillStyle=base;x.fillRect(0,0,512,512);
  x.save();x.translate(C,C);
  for(const [radius,col,w] of [[231,'#a4332a',9],[218,'#cd6949',6],[209,'#b94d3b',2.4]]){
    x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.arc(0,0,radius,0,Math.PI*2);x.stroke();
  }
  for(let cell=0;cell<5;cell++){
    x.save();x.rotate(cell*Math.PI*2/5+.19+grain(cell)*.22);x.scale(.91+grain(cell,2)*.16,.85+grain(cell,1)*.27);
    const shape=new Path2D();
    shape.moveTo(34,-3);
    shape.bezierCurveTo(62,-39,126,-95,170,-75);
    shape.bezierCurveTo(209,-55,206,42,173,66);
    shape.bezierCurveTo(136,94,65,28,34,-3);shape.closePath();
    const gel=x.createLinearGradient(38,-53,192,80);
    gel.addColorStop(0,'#941c22');gel.addColorStop(.34,'#b52c29');gel.addColorStop(.66,'#c83724');gel.addColorStop(1,'#d95c37');
    x.fillStyle=gel;x.fill(shape);
    x.strokeStyle='#df98707a';x.lineWidth=2.4;x.stroke(shape);
    x.save();x.clip(shape);
    for(let i=0;i<53;i++){
      const u=62+grain(i,cell)*137,v=-75+grain(i+71,cell)*152;
      x.fillStyle=i%4===0?'#f78344aa':i%4===1?'#83252b77':'#ffb27f3b';
      x.beginPath();x.ellipse(u,v,1+grain(i+43)*4.1,1+grain(i+66)*2.1,grain(i+92)*4,0,Math.PI*2);x.fill();
    }
    for(let i=0;i<12;i++){
      const u=78+grain(i,cell+12)*112,v=-58+grain(i+85,cell+13)*119;
      x.save();x.translate(u,v);x.rotate(grain(i+43,cell)*6);
      x.fillStyle='#802127';x.beginPath();x.ellipse(1,2,6.8,4.3,0,0,Math.PI*2);x.fill();
      x.fillStyle='#dbbb82';x.beginPath();x.moveTo(-5,0);x.bezierCurveTo(-2,-4,7,-4,6,0);x.bezierCurveTo(5,3,-2,3,-5,0);x.fill();
      x.strokeStyle='#ead6988a';x.lineWidth=.8;x.beginPath();x.moveTo(-3,-.5);x.lineTo(3,-1.3);x.stroke();x.restore();
    }
    x.restore();x.restore();
  }
  const heart=x.createRadialGradient(-5,-4,0,0,0,39);
  heart.addColorStop(0,'#f6a167');heart.addColorStop(.56,'#e8875a');heart.addColorStop(1,'#dd5f44');
  x.fillStyle=heart;x.beginPath();
  for(let i=0;i<40;i++){const a=i/40*Math.PI*2,r=26+6*Math.cos(a*5);x[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}
  x.closePath();x.fill();x.restore();
  for(let i=0;i<1400;i++){
    const u=grain(i,1)*512,v=grain(i+8,2)*512;
    x.fillStyle=i%3===0?'#ffe3c322':'#83222c22';x.fillRect(u,v,1.3,1.2);
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

function salmonSkin(){
  const c=document.createElement('canvas');c.width=384;c.height=192;
  const x=c.getContext('2d'),base=x.createLinearGradient(0,0,0,192);
  base.addColorStop(0,'#4d5556');base.addColorStop(.49,'#7e8380');base.addColorStop(1,'#aaa597');
  x.fillStyle=base;x.fillRect(0,0,384,192);x.lineWidth=.78;
  for(let j=-1;j<22;j++)for(let i=-1;i<44;i++){
    const u=i*9+(j%2)*4.5,v=j*9;
    x.strokeStyle=sample(i+2,j+22)>.73?'#e9e0cb50':'#333e4260';
    x.beginPath();x.ellipse(u,v,4.1,4.6,-.2,.15,2.95);x.stroke();
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function addSalmonFlake(g,depth,original,scale=1){
  const p=g.attributes.position,n=g.attributes.normal,d=[],normal=[],v=new T.Vector3(),step=.00038;
  function relief(x,z,y){
    const wave=x*361+z*138+.64*Math.sin(z*82+x*28)+.31*Math.sin(x*112-z*36);
    const seam=Math.max(0,Math.cos(wave))**4;
    const overlap=(.5+.5*Math.sin(wave+.55))**1.4;
    const patch=.51+.49*Math.sin(z*87+x*47)**2;
    return T.MathUtils.smoothstep(y,.003,depth*.78)*depth*(.045*overlap-.077*seam)*patch;
  }
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),[x,z]=original(i);
    const f=y<=.003?0:relief(x,z,y);
    d.push(p.getX(i),y+f,p.getZ(i));
    if(y<=.003){normal.push(n.getX(i),n.getY(i),n.getZ(i));continue;}
    const dx=(relief(x+step,z,y)-relief(x-step,z,y))/(2*step*scale);
    const dz=(relief(x,z+step,y)-relief(x,z-step,y))/(2*step*scale);
    const dy=(relief(x,z,y+step)-relief(x,z,y-step))/(2*step);
    const ny=n.getY(i)/Math.max(.7,1+dy);
    v.set(n.getX(i)-ny*dx,ny,n.getZ(i)-ny*dz).normalize();
    normal.push(v.x,v.y,v.z);
  }
  g.morphAttributes.position=[new T.Float32BufferAttribute(d,3)];
  g.morphAttributes.normal=[new T.Float32BufferAttribute(normal,3)];
}
function salmonFlesh(ctx,w,h,section){
  const base=ctx.createLinearGradient(0,0,w,h);
  base.addColorStop(0,'#cb6250');base.addColorStop(.58,'#f19b75');base.addColorStop(1,'#df7859');
  ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
  let stride=-w*.08;
  for(let i=0;i<26;i++){
    stride+=w*(.029+.031*sample(i,5));
    const bow=.04*w*(sample(i,7)-.5),twist=(sample(i,4)-.5)*.046*w;
    const path=(t)=>stride+t*(section?-.084:-.162)*w+bow*Math.sin(Math.PI*t)+twist*(Math.sin(t*3.2+i*.21)-.4);
    const fracture=.32+.36*sample(i,11),end=i%5===0?.82+.15*sample(i,6):1.03;
    const line=(start,stop,shift)=>{
      ctx.beginPath();
      for(let j=0;j<=20;j++){
        const t=start+(stop-start)*j/20;
        ctx[j?'lineTo':'moveTo'](path(t)+shift,t*h);
      }ctx.stroke();
    };
    ctx.lineWidth=.9+sample(i,8)*(section?1.6:2.6);
    ctx.strokeStyle=i%4?'#ffdeb8a8':'#ffeacc83';
    line(-.04,fracture,0);line(fracture+.013+.031*sample(i,12),end,(-1+sample(i,13)*2)*1.8);
    if(i%3!==0){
      ctx.lineWidth=.36+.7*sample(i,22);ctx.strokeStyle='#ffcea475';
      line(.24+.13*sample(i,24),.69+.13*sample(i,25),2+sample(i,26)*3);
    }
  }
  for(let i=0;i<720;i++){
    ctx.fillStyle=i%3?'#c9664a17':'#ffe2bd25';
    ctx.fillRect(sample(i,31)*w,sample(i,32)*h,.35+sample(i,33),.42+sample(i,35)*1.1);
  }
}
function vegetableFace(kind){
  const c=document.createElement('canvas');c.width=384;c.height=384;
  const x=c.getContext('2d'),p=x.createLinearGradient(16,30,354,326);
  if(kind==='salmon'){
    salmonFlesh(x,384,384,false);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  const stops=kind==='tofu'?['#ede4ce','#fff9e8','#ded3b9']:kind==='chili'?['#c23929','#e48657','#bd422f']:
    kind==='mushroom'?['#8a644d','#debf9b','#ad7f59']:['#516b46','#a2b884','#dae4b3'];
  stops.forEach((shade,i)=>p.addColorStop(i/2,shade));x.fillStyle=p;x.fillRect(0,0,384,384);
  if(kind==='mushroom')for(let i=0;i<90;i++){
    const a=i*2.39996; x.strokeStyle=i%3?'#674b374a':'#f5ddbb91';x.lineWidth=1.15;
    x.beginPath();x.moveTo(192+Math.cos(a)*34,187+Math.sin(a)*30);
    x.quadraticCurveTo(192+Math.cos(a+.04)*94,187+Math.sin(a+.04)*82,192+Math.cos(a)*204,187+Math.sin(a)*180);x.stroke();
  }
  for(let i=0;i<700;i++){
    const u=sample(i,12)*384,v=sample(i,18)*384;
    x.fillStyle=i%3?'#fff3ba16':'#673b3323';
    if(kind==='chili'&&i<46){
      x.save();x.translate(u,v);x.rotate(sample(i,19)*6);
      x.fillStyle='#dcb987ad';x.beginPath();x.ellipse(0,0,3+sample(i,13)*3,2.4,0,0,Math.PI*2);x.fill();x.restore();
    }else x.fillRect(u,v,kind==='scallion'?1.1:2.2,kind==='scallion'?10:1.2);
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}

function refineCut(src,spacing=.022){
  const p=src.attributes.position,out=[],g=new T.BufferGeometry();
  function split(a,b,c,n){
    const d=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2;
    const ab=d(a,b),bc=d(b,c),ca=d(c,a);
    if(n<7&&Math.max(ab,bc,ca)>spacing**2){
      if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b];
      const m=a.map((v,k)=>(v+b[k])*.5);split(a,m,c,n+1);split(m,b,c,n+1);
    }else out.push(...a,...b,...c);
  }
  for(const group of src.groups){
    const start=out.length/3,read=i=>[p.getX(i),p.getY(i),p.getZ(i)];
    for(let i=group.start;i<group.start+group.count;i+=3)split(read(i),read(i+1),read(i+2),0);
    g.addGroup(start,out.length/3-start,group.materialIndex);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(out,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(out.length/3*2),2));src.dispose();return g;
}
function cutEdgeTexture(kind){
  const c=document.createElement('canvas');c.width=384;c.height=128;
  const x=c.getContext('2d'),pal={tofu:'#f4e9d3',tomato:'#c25239',chili:'#e9905a',mushroom:'#e8d3b5',scallion:'#b3c992'};
  if(kind==='salmon'){
    salmonFlesh(x,384,128,true);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }
  x.fillStyle=pal[kind];x.fillRect(0,0,384,128);
  if(kind==='tofu'||kind==='mushroom'){
    const shade=x.createLinearGradient(0,0,0,128);
    shade.addColorStop(0,kind==='tofu'?'#fff9e493':'#fff1cd64');shade.addColorStop(.60,'#fff9e400');shade.addColorStop(1,'#84694752');
    x.fillStyle=shade;x.fillRect(0,0,384,128);
  }
  for(let i=0;i<220;i++){
    const u=sample(i,7)*384,v=sample(i,9)*128;x.beginPath();
    if(kind==='tofu'){
      const r=.36+sample(i,2)**2*2.65,z=.45+sample(i,6)*.94;
      x.fillStyle=i%3?'#b39a795c':'#fff4dabc';
      x.ellipse(u,v,r,z,i*.43,0,Math.PI*2);x.fill();
      if(i%3===0){x.fillStyle='#fffae399';x.beginPath();x.ellipse(u+.54,v-.63,r*.55,z*.33,i*.43,0,Math.PI*2);x.fill();}
    }
    else if(kind==='scallion'){if(i>20)break;x.strokeStyle=i%2?'#edf0be':'#8aa975';x.lineWidth=1.7;
      x.ellipse(190,61,6+i*8,3+i*3,.03,0,Math.PI*2);x.stroke();}
    else if(kind==='mushroom'){
      x.strokeStyle=i%3?'#977a545c':'#fff0cb97';x.lineWidth=.42+sample(i,4)*.78;
      const from=sample(i,5)*49, len=40+sample(i,6)*55,curve=sample(i,9)*11-5.5;
      x.moveTo(u,from);x.bezierCurveTo(u-2,from+len*.32,u+curve,from+len*.68,u+curve*.44,from+len);x.stroke();
    }
    else{x.strokeStyle=i%3?'#f6ba8366':'#9e342d55';x.moveTo(u,v);x.quadraticCurveTo(u+4,v+3,u+7+sample(i,2)*11,v-2);x.stroke();}
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
export function buildCutSurfaces(boardGroup,potGroup,bowlGroup,floorGroup){
  const texture=tomatoSection(), flesh=new T.MeshPhysicalMaterial({
    map:texture,color:0xefd5ca,roughness:.46,clearcoat:.19,clearcoatRoughness:.35
  });
  const skin=new T.MeshPhysicalMaterial({color:0xa94530,roughness:.41,clearcoat:.20});
  const pulpSide=new T.MeshPhysicalMaterial({map:cutEdgeTexture("tomato"),roughness:.39,clearcoat:.17});
  const styleColors={salmon:[0x8a8e86,0xf7c5a8,.030],tofu:[0xe7ddc4,0xfff0d5,.047],chili:[0xa8362d,0xd9794d,.019],mushroom:[0x825e48,0xc39c74,.023],scallion:[0x628450,0xa9bd7a,.010]};
  const styles=Object.fromEntries(Object.entries(styleColors).map(([id,[outside,inside,height]])=>{
    const map=vegetableFace(id);
    const [ox,oz]=boardOrigins[id];
    const rim=freshPieces(id).flatMap(p=>p.flatMap(ring=>ring.map(([x,z],i)=>{
      const [u,v]=ring[(i+1)%ring.length];
      return [x-ox,z-oz,u-x,v-z];
    })));
    function onSkin(x,z){
      const margin=id==='scallion'?.0017:.0035;
      return rim.some(([u,v,dx,dz])=>{
        const t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/Math.max(.000000001,dx*dx+dz*dz),0,1);
        return Math.hypot(x-u-t*dx,z-v-t*dz)<margin;
      });
    }
    const mats=[
      new T.MeshPhysicalMaterial({map,roughness:.52,clearcoat:.13}),
      new T.MeshStandardMaterial({color:id==='salmon'?0xffffff:outside,map:id==='salmon'?salmonSkin():null,roughness:.51}),
      new T.MeshStandardMaterial({map:cutEdgeTexture(id),roughness:id==="mushroom"?.72:.46})
    ];
    if(id==='salmon'){mats[0].userData.fishFlesh=mats[2].userData.fishFlesh=true;}
    if(id==='tofu'||id==='mushroom'){
      mats[2].bumpMap=mats[2].map;mats[2].bumpScale=id==='tofu'?.00055:.00072;
    }
    return [id,{map,height,outside:onSkin,mats}];
  }));
  const boardObjects=new Map();
  function clear(g){g.traverse(n=>{if(n!==g){n.geometry?.dispose();if(n.userData.ownedFinish)[].concat(n.material).forEach(m=>m.dispose());}});g.clear();}
  function piece(parent,datum,height,scale){
    const {poly,offset,kind}=datum;
    const style=styles[kind],origin=boardOrigins[kind]||boardOrigins.tomato;
    const center=polygonCentre(poly),[cx,cz]=center;
    const shape=new T.Shape();
    const trace=(target,ring)=>{
      for(const [i,[x,z]] of ring.entries())target[i?'lineTo':'moveTo']((x-cx)*scale,-(z-cz)*scale);
      target.closePath();return target;
    };
    trace(shape,poly[0]);shape.holes=poly.slice(1).map(ring=>trace(new T.Path(),ring));
    const outer=poly[0],xs=outer.map(p=>p[0]),zs=outer.map(p=>p[1]);
    const small=Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs))*scale;
    const bevel=Math.max(.00009,Math.min(small*.042,kind==='scallion'?.00031:.00043));
    const depth=style?style.height*(height/.034):height;
    const geo=refineCut(new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2}),kind==='salmon'&&scale<1?.008:.022);
    geo.rotateX(-Math.PI/2);
    const uv=geo.getAttribute('uv'),v=geo.getAttribute('position');
    const original=(i)=>[v.getX(i)/scale+cx-offset[0]-origin[0],v.getZ(i)/scale+cz-offset[1]-origin[1]];
    function heightAt(x,z){
      let h;
      if(kind==='tomato')h=.42+.88*Math.sqrt(Math.max(0,1-(x*x+z*z)/(.097**2)));
      else if(kind==='chili')h=.23+.87*Math.max(0,1-(x+.07)/.15);
      else if(kind==='mushroom'){
        const d=Math.min(Math.hypot(x+.034,z+.009)/.042,Math.hypot(x-.035,z-.035)/.032);
        h=.34+.98*Math.sqrt(Math.max(0,1-d*d));
      }else if(kind==='salmon')h=.94+.11*Math.cos((x+.012)*21)+.10*Math.sin(z*29);else if(kind==='tofu')h=.99+.012*Math.sin(x*95)*Math.cos(z*110);else h=.70+.30*Math.cos((z+.01)*14);
      return h;
    }
    for(let i=0;i<uv.count;i++){
      const [x,z]=original(i);const y=v.getY(i);
      // Evaluate on the original food, never per fragment: adjoining cut faces still line up.
      const h=heightAt(x,z);
      v.setY(i,y*h);uv.setXY(i,.5+x/.207,.5-z/.207);
    }
    // The cut sides use lighter exposed flesh, while the original rim keeps its darker skin.
    const groups=geo.groups.map(g=>({...g}));geo.clearGroups();
    for(const g of groups){
      if(g.materialIndex===0&&kind!=='salmon'){geo.addGroup(g.start,g.count,0);continue;}
      let start=g.start, active=null;
      for(let i=g.start;i<g.start+g.count;i+=3){
        const radius=Math.min(...[i,i+1,i+2].map(j=>Math.hypot(...original(j))));
        const id=kind==='salmon'?(Math.max(v.getY(i),v.getY(i+1),v.getY(i+2))<=.0005?1:g.materialIndex===0?0:2):
          style?([i,i+1,i+2].every(j=>style.outside(...original(j)))?1:2):radius>.084?1:2;
        if(id===2){
          // Follow the knife face rather than switching between world X/Z on diagonal cuts.
          // The horizontal facet normal has the same winding for both triangles of a face.
          const ax=v.getX(i+1)-v.getX(i),ay=v.getY(i+1)-v.getY(i),az=v.getZ(i+1)-v.getZ(i);
          const bx=v.getX(i+2)-v.getX(i),by=v.getY(i+2)-v.getY(i),bz=v.getZ(i+2)-v.getZ(i);
          const nx=ay*bz-az*by,nz=ax*by-ay*bx,len=Math.hypot(nx,nz);
          const tx=len>1e-11?nz/len:1,tz=len>1e-11?-nx/len:0;
          for(let j=i;j<i+3;j++){const [x,z]=original(j);uv.setXY(j,.5+(x*tx+z*tz)/.21,Math.min(1,Math.max(0,v.getY(j)/(depth*1.24))));}
        }
        if(active===null)active=id;
        if(id!==active){geo.addGroup(start,i-start,active);start=i;active=id;}
      }
      if(active!==null)geo.addGroup(start,g.start+g.count-start,active);
    }
    geo.computeVertexNormals();
    // Smooth the natural top profile but leave the vertical knife face crisp.
    const normal=geo.attributes.normal,n=new T.Vector3(),step=.00065;
    for(const g of geo.groups.filter(g=>g.materialIndex===0))for(let i=g.start;i<g.start+g.count;i++)if(v.getY(i)>0){
      const [x,z]=original(i),k=depth/(2*step*scale);
      n.set(-(heightAt(x+step,z)-heightAt(x-step,z))*k,1,-(heightAt(x,z+step)-heightAt(x,z-step))*k).normalize();
      normal.setXYZ(i,n.x,n.y,n.z);
    }
    const mats=style?.mats||[flesh,skin,pulpSide];
    const local=scale<1?mats.map((m,i)=>{const copy=m.clone();copy.userData.contact=i===0?.28:i===1?.75:.53;return copy;}):mats;
    const fish=kind==='salmon'&&scale<1;
    if(fish)addSalmonFlake(geo,depth,original,scale);
    const mesh=add(parent,geo,local,cx,.003,cz);
    if(fish)mesh.userData.heatWrinkle='salmon';
    mesh.userData.portionKind=kind;mesh.userData.area=polygonArea(poly);mesh.userData.ownedFinish=scale<1;
    return mesh;
  }
  function portions(parent,entries,whole,bowl,flakes=[]){
    if(flakes.length)entries=entries.flatMap(e=>e.kind==='salmon'&&flakes.includes(e.id)?fishFlakeParts(e):[e]);
    if(whole){
      const tomato=add(parent,tomatoBody(.064),skin.clone(),.014,0,-.015);
      tomato.userData.ownedFinish=true;tomato.userData.portionKind='tomato';tomato.scale.y=.72;tomato.userData.floatPhase=0;tomato.userData.wholeTomato=true;
    }
    entries.forEach((entry,i)=>{
      const a=i*2.4+.42,r=(entries.length===1?.026:.033+.085*Math.sqrt(i/Math.max(1,entries.length-1)))*(bowl?.90:1);
      const platedFish=bowl&&entry.kind==='salmon';
      const o=piece(parent,entry,platedFish?.022:.016,platedFish?.78:.53);
      o.position.set(Math.cos(a)*r,bowl ? .003+(i%3)*.001 : 0,Math.sin(a)*r);
      o.rotation.y=a;o.userData.floatPhase=i*.63;o.userData.foodPiece=entry.id;if(entry.cookFrom)o.userData.cookFrom=entry.cookFrom;
    });
  }
  let knownOps=null,knownVeg=null,knownSpots=null,knownServed=null,knownFlakes=null;
  return {
    boardObjects,portions,
    update(state, board, pot, ground){
      if(knownOps===state.boardOps&&knownVeg===state.vegOps&&knownSpots===state.spots&&knownServed===state.served&&knownFlakes===state.fishFlakes)return false;
      knownOps=state.boardOps;knownVeg=state.vegOps;knownSpots=state.spots;knownServed=state.served;knownFlakes=state.fishFlakes;
      clear(boardGroup);clear(potGroup);clear(bowlGroup);clear(floorGroup);boardObjects.clear();
      for(const entry of board)boardObjects.set(entry.id,piece(boardGroup,entry,.034,1));
      for(const datum of ground){const item=piece(floorGroup,datum,.034,1);item.position.set(datum.floor[0],.005,datum.floor[1]);boardObjects.set(datum.id,item);}
      const whole=state.spots.tomato==='pot';
      portions(state.served?bowlGroup:potGroup,pot,whole,state.served,state.fishFlakes);
      return true;
    },
    dispose(retain=new Set()){
      if(!retain.has(texture))texture.dispose();flesh.dispose();skin.dispose();if(!retain.has(pulpSide.map))pulpSide.map.dispose();pulpSide.dispose();
      for(const v of Object.values(styles)){if(!retain.has(v.map))v.map.dispose();v.mats.forEach(m=>{if(m.map&&m.map!==v.map&&!retain.has(m.map))m.map.dispose();m.dispose();});}
    }
  };
}

const finishes={
  salmon:[0xffdbc8,.27,.93,.92],shrimp:[0xffdfc0,.16,.91,.89],tofu:[0xf7edda,.28,.97,.88],mushroom:[0x825c43,.43,.79,.67],
  tomato:[0xa8442e,.37,.89,.64],chili:[0xa94430,.26,.89,.79],scallion:[0x739557,.34,.90,.65],
  corn:[0xffc544,.53,1.02,.98],peas:[0x80aa52,.48,1.035,1.02],noodles:[0xe9cc8d,.44,1.05,.82]};
const lookCache=new WeakMap(),sear=new T.Color(0xb77b3e),eggCream=new T.Color(0xfffbec),setGold=new T.Color(0xe3bc53);
// Spatial browning is anchored to each mesh, not to the camera or frame counter.
function toastMaterial(m){
  const amount={value:0},fishCook={value:0},glazeFilm={value:0},glazeTone={value:0};
  amount.fishCook=fishCook;amount.glazeFilm=glazeFilm;amount.glazeTone=glazeTone;
  m.onBeforeCompile=shader=>{
    shader.uniforms.foodToast=amount;shader.uniforms.fishCook=fishCook;shader.uniforms.glazeFilm=glazeFilm;shader.uniforms.glazeTone=glazeTone;
    shader.vertexShader='varying vec3 foodLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfoodLocal=position;');
    shader.fragmentShader='varying vec3 foodLocal;uniform float foodToast;uniform float fishCook;uniform float glazeFilm;uniform float glazeTone;\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\nvec3 q=foodLocal*207.0;float grain=0.5+0.23*sin(q.x+1.7*sin(q.z))+0.15*cos(q.z*2.3+q.y)+0.11*sin(dot(q,vec3(3.13,1.71,2.67)));float toast=foodToast*smoothstep(0.47,0.83,grain+foodToast*.12);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.56,.37)*(.88+.12*grain),fishCook*.62);diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.38,.22),toast);float lower=1.-smoothstep(.002,.031,foodLocal.y+sin(q.z*.83+q.x*.36)*.004);float drip=glazeFilm*(.24+.76*lower)*smoothstep(.26,.78,grain);vec3 sauce=mix(vec3(.88,.67,.40),vec3(.37,.16,.073),glazeTone);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.54+sauce*.42,drip*.86);').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.25,drip*.84);');
  };
  m.customProgramCacheKey=()=> 'kitchen-toast-glaze-2';m.needsUpdate=true;return amount;
}
export function foodLook(root,kind,heat=[0,0],glaze=null){
  const spec=finishes[kind];if(!spec)return;
  let a=lookCache.get(root);if(!a){
    const mats=new Set(),joints=[];
    root.traverse(o=>{for(const m of [].concat(o.material||[]))if(m.color)mats.add(m);
      if(o.userData.heatWrinkle||o.userData.prawnFlesh||o.userData.prawnFan)joints.push(o);});
    a={scale:root.scale.clone(),mats:[...mats].map(m=>[m,m.color.clone(),m.roughness??.6,['tofu','tomato','mushroom','chili','salmon'].includes(kind)?toastMaterial(m):null]),joints,to:new T.Color(spec[0])};lookCache.set(root,a);
  }
  const done=Math.round(heat[0]*64)/64,brown=Math.round(heat[1]*64)/64;
  const coat=Math.round((glaze?.[0]||0)*48)/48, tone=Math.round((glaze?.[1]||0)*32)/32;
  if(a.d===done&&a.b===brown&&a.coat===coat&&a.tone===tone)return;
  a.coat=coat;a.tone=tone;
  a.d=done;a.b=brown;root.scale.copy(a.scale);root.scale.x*=1+(spec[2]-1)*done;root.scale.z*=1+(spec[2]-1)*done;root.scale.y*=1+(spec[3]-1)*done;
  for(const [m,base,r,toast] of a.mats){if(toast){toast.value=brown*(m.userData.contact??.7);toast.fishCook.value=m.userData.fishFlesh?done:0;toast.glazeFilm.value=coat;toast.glazeTone.value=tone;}m.color.copy(base).lerp(a.to,done*spec[1]).lerp(sear,brown*(m.userData.contact??.64));m.roughness=Math.max(.24,r-.15*done+.19*brown);}
  for(const o of a.joints){
    if(o.userData.heatWrinkle){o.morphTargetInfluences[0]=o.userData.heatWrinkle==='salmon'?T.MathUtils.smoothstep(done,.37,.98):done;continue;}
    const f=o.userData.prawnFlesh;
    if(f){o.morphTargetInfluences[0]=done;
      const colors=o.geometry.attributes.color;
      if(o.geometry.userData.cookBand!==done){for(let i=0;i<colors.array.length;i++)colors.array[i]=f.raw[i]+(f.set[i]-f.raw[i])*done;
        colors.needsUpdate=true;o.geometry.userData.cookBand=done;}
    }else{const angle=1.44+1.17*done,r=.025-.004*done;
      o.position.set(r*Math.cos(angle),.014,r*Math.sin(angle));o.rotation.y=-angle;}
  }
}
export function eggLook(egg,pair=[0,0],broken=true,wet=false){
  const [done,brown]=pair;
  const u=broken?T.MathUtils.smoothstep(done,.45,.84):0;
  const solid=egg.curds.children[0],changes=egg.curdsPalette;
  const toastAmount=Math.round(T.MathUtils.smoothstep(brown,.025,.73)*32)/32;
  if(changes&&!wet&&egg.lastToast!==toastAmount){
    const buffer=solid.geometry.attributes.color;
    for(let i=0;i<buffer.array.length;i++)buffer.array[i]=changes.base[i]+(changes.toast[i]-changes.base[i])*toastAmount;
    buffer.needsUpdate=true;egg.lastToast=toastAmount;
    solid.material.roughness=.46+.13*toastAmount;solid.material.clearcoat=.16-.08*toastAmount;
  }
  egg.raw.visible=u<.995;egg.cooked.visible=u>.035;egg.curds.visible=!wet;egg.ribbons.visible=wet;
  egg.raw.scale.setScalar(egg.size*(1-u*.84));egg.cooked.scale.setScalar(egg.size*(.24+.76*u));

  egg.white.opacity=.48+.51*Math.min(1,done*1.36);egg.white.color.setHex(0xe4dcca).lerp(eggCream,done).lerp(sear,brown*.26);
  egg.yolk.scale.y=.46-.18*done;egg.yolk.material.color.setHex(0xeea12b).lerp(setGold,done);
}
export function buildChefKnife(group){
  const bladeGrain=poreMap();
  const steel=new T.MeshPhysicalMaterial({color:0xc9c8cf,metalness:.54,roughness:.31,clearcoat:.29,
    bumpMap:bladeGrain,bumpScale:.00024});
  const edge=new T.MeshStandardMaterial({color:0xe8eef7,metalness:.36,roughness:.23});
  const walnut=new T.MeshStandardMaterial({color:0x513632,roughness:.53});
  const gripShade=new T.MeshStandardMaterial({color:0x75554a,roughness:.56});
  const pin=new T.MeshStandardMaterial({color:0xc9a576,metalness:.49,roughness:.31});
  function extrude(shape,depth,bevel,material){
    const geo=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:12});
    geo.translate(0,0,-depth/2);
    const uv=geo.attributes.uv,p=geo.attributes.position;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(p.getX(i)+.153)/.315,(p.getY(i)+.002)/.062);
    return add(group,geo,material);
  }
  // One closed blade shell. The grind is part of the volume, not a second overlay.
  const stations=[
    [-.017,.010,.058,.00360], [.036,.008,.056,.00342],
    [.085,.009,.054,.00315], [.109,.011,.053,.00272],
    [.127,.017,.051,.00220], [.142,.026,.048,.00151],
    [.150,.033,.044,.00088], [.156,.038,.041,.00034]
  ];
  const sections=stations.map(([x,heel,spine,w])=>{
    const y=heel+(spine-heel)*.23, t=Math.min(.00036,w*.38);
    return [[x,heel,-t],[x,y,-w*.86],[x,spine-.001,-w],[x,spine,-w*.73],
      [x,spine,w*.73],[x,spine-.001,w],[x,y,w*.86],[x,heel,t]];
  });
  const pos=[],uvs=[],bladeGeo=new T.BufferGeometry();
  function tri(a,b,c){for(const p of [a,b,c]){pos.push(...p);uvs.push((p[0]+.02)/.179,p[1]/.06);}}
  for(let k=0;k<8;k++){
    const start=pos.length/3,j=(k+1)%8;
    for(let i=0;i<sections.length-1;i++){
      const a=sections[i],b=sections[i+1];
      tri(a[k],b[k],a[j]);tri(a[j],b[k],b[j]);
    }
    bladeGeo.addGroup(start,pos.length/3-start,k===0||k>=6?1:0);
  }
  const capStart=pos.length/3;
  for(let k=1;k<7;k++){const a=sections[0],b=sections.at(-1);tri(a[0],a[k],a[k+1]);tri(b[0],b[k+1],b[k]);}
  bladeGeo.addGroup(capStart,pos.length/3-capStart,0);
  bladeGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  bladeGeo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  // Check winding once against the signed volume so the closed shell is lit from outside.
  let volume=0;for(let i=0;i<pos.length;i+=9){
    const [ax,ay,az,bx,by,bz,cx,cy,cz]=pos.slice(i,i+9);
    volume+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);
  }
  if(volume<0){
    const pp=bladeGeo.attributes.position,uu=bladeGeo.attributes.uv;
    for(let i=0;i<pp.count;i+=3){
      pp.setXYZ(i+1,pos[i*3+6],pos[i*3+7],pos[i*3+8]);pp.setXYZ(i+2,pos[i*3+3],pos[i*3+4],pos[i*3+5]);
      uu.setXY(i+1,uvs[i*2+4],uvs[i*2+5]);uu.setXY(i+2,uvs[i*2+2],uvs[i*2+3]);
    }
  }
  bladeGeo.computeVertexNormals();add(group,bladeGeo,[steel,edge]).name='chef-knife-solid-blade';
  const grip=new T.Shape();
  grip.moveTo(-.025,.025);grip.quadraticCurveTo(-.048,.016,-.066,.018);
  grip.lineTo(-.122,.019);grip.quadraticCurveTo(-.147,.021,-.150,.034);
  grip.quadraticCurveTo(-.146,.049,-.123,.052);
  grip.quadraticCurveTo(-.060,.056,-.025,.049);grip.closePath();
  extrude(grip,.018,.004,walnut);
  add(group,new T.BoxGeometry(.019,.027,.025),steel,-.025,.037,0);
  for(const x of [-.125,-.09,-.055]){
    const dot=add(group,new T.CylinderGeometry(.0031,.0031,.029,12),pin,x,.036,0);
    dot.rotation.x=Math.PI/2;
  }
  for(const side of [-1,1]){
    const line=add(group,new T.BoxGeometry(.072,.0009,.001),gripShade,-.092,.045,side*.011);
    line.rotation.z=-.021;
  }
}

function eggPores(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');ctx.fillStyle='#888';ctx.fillRect(0,0,128,128);
  for(let i=0;i<430;i++){
    const x=sample(i,7)*128,y=sample(i,8)*128,r=.25+sample(i,9)**3*1.3;
    ctx.fillStyle=i%4?'#6669':'#adadad7a';ctx.beginPath();ctx.ellipse(x,y,r,r*.62,i,0,Math.PI*2);ctx.fill();
  }
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;
}
// Egg whites are an uneven sheet. Cooked egg is torn flakes, never the noodle geometry.
export function buildEggContents(parent,scale=1){
  const white=new T.MeshPhysicalMaterial({color:0xf5eee0,transparent:true,opacity:.76,roughness:.38,depthWrite:false});
  const gold=new T.MeshPhysicalMaterial({color:0xde9c25,roughness:.3,clearcoat:.22});
  const raw=new T.Group(),cooked=new T.Group();parent.add(raw,cooked);raw.scale.setScalar(scale);cooked.scale.setScalar(scale);
  const shape=new T.Shape();
  for(let i=0;i<=48;i++){
    const a=i/48*Math.PI*2,r=.068*(1+.14*Math.cos(a*3+.4)+.08*Math.sin(a*5));
    shape[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a)*.76);
  }
  shape.closePath();
  const geo=new T.ShapeGeometry(shape,48);geo.rotateX(-Math.PI/2);
  add(raw,geo,white,0,.001,0);
  const yolk=add(raw,new T.SphereGeometry(.029,22,14),gold,.008,.005,-.006);yolk.scale.y=.45;
  const curds=new T.Group(),ribbons=new T.Group();cooked.add(curds,ribbons);ribbons.visible=false;
  const silk=new T.MeshStandardMaterial({color:0xffe4a4,side:T.DoubleSide,roughness:.48});
  for(let k=0;k<6;k++){
    const pos=[],idx=[],phase=k*2.4,rad=.026+k*.008;
    for(let j=0;j<=16;j++){
      const t=j/16,a=phase+t*2.30,w=.001+.007*Math.sin(t*Math.PI)**.7;
      for(const sign of [-1,1])pos.push((rad+sign*w)*Math.cos(a),.007+.006*Math.sin(a*2)+sign*w*.31,(rad+sign*w)*Math.sin(a));
      if(j<16){const b=j*2;idx.push(b,b+1,b+2,b+1,b+3,b+2);}
    }
    const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setIndex(idx);geom.computeVertexNormals();add(ribbons,geom,silk);
  }
  // Closed curds: soft folded tops and compressed, striated tear surfaces.
  const blob=new T.SphereGeometry(1,36,24),p=blob.attributes.position,idx=blob.index.array,tex=blob.attributes.uv;
  const pts=[],colors=[],toastColors=[],tri=[],uv=[];
  const golden=new T.Color(0xf4b83e),cream=new T.Color(0xffe9a3),whiteFold=new T.Color(0xfff0c4);
  const toast=new T.Color(0xb96822),c=new T.Color(),edge=new T.Color();
  for(let k=0;k<18;k++){
    const crumb=k>=11, phase=k*2.39996;
    const rad=crumb?.024+.076*sample(k,2):.079*Math.sqrt(k/11);
    const yaw=phase+.70, width=crumb?.005+.009*sample(k,8):.016+.016*sample(k,8);
    const length=crumb?.007+.009*sample(k,9):.024+.017*sample(k,9);
    const height=crumb?.0024+.004*sample(k,6):.006+.010*sample(k,6);
    const start=pts.length/3,lip=.39+.15*sample(k,4),bias=.15+.44*sample(k,5);
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),y=p.getY(j),z=p.getZ(j),a=Math.atan2(z,x),side=Math.sqrt(Math.max(0,1-y*y));
      const flute=1+side*(.12*Math.cos(a*3+k)+.08*Math.sin(a*5-k));
      const plane=lip+.074*Math.sin(z*6+k)+.056*y;
      const tear=T.MathUtils.smoothstep(x,plane-.070,plane+.15);
      const foldY=y+.31*z+.09*Math.cos(z*7+x*2+k);
      const ridge=Math.cos(foldY*(crumb?8.5:13.4)+k*.6);
      const notch=.035*Math.sin(z*20-y*9+k)+.095*ridge-.025*Math.cos(z*15);
      const cut=plane+(x-plane)*.16+notch;
      const u=T.MathUtils.lerp(x*flute,cut,tear*.94)*length,v=z*width*(flute+.12*x*tear);
      // Low shelves continue across the shoulder, with breaks rather than evenly spaced stripes.
      const sheet=x*(8.3+bias*4.4)+z*(2.8-bias*6.2)+1.16*Math.sin(z*5.3+k*.7)+k*.8;
      const sweep=Math.sin(sheet),band=T.MathUtils.smoothstep(sweep,-.48,.50);
      const patch=.42+.58*T.MathUtils.smoothstep(Math.sin(z*5.8-x*2+k),-.78,.82);
      const shoulder=T.MathUtils.smoothstep(y,-.18,.64)*patch;
      const fold=height*.31*side*Math.cos(x*6.1+z*2.5+k)+height*.13*side*Math.sin(z*6+k*3)+height*shoulder*(band-.48)*.37;
      const lift=height+(k%3)*.0016+(k<3?.003:0);
      const h=Math.max(.001,y*height+lift+fold+.0014*y*x);
      pts.push(Math.cos(phase)*rad+Math.cos(yaw)*u-Math.sin(yaw)*v,h,Math.sin(phase)*rad+Math.sin(yaw)*u+Math.cos(yaw)*v);
      const yolkMix=.37+.20*y+.17*Math.sin(a*2+k)*side;
      c.copy(golden).lerp(cream,Math.max(.035,Math.min(.92,yolkMix)));
      const stripe=T.MathUtils.smoothstep(ridge,.10,.87);
      const face=tear*(.06+.74*stripe)*(.58+.42*Math.sin(z*5.2+k)**2);
      const membrane=T.MathUtils.smoothstep(sweep,.28,.83)*shoulder*(1-tear)*(.26+bias*.20);
      c.lerp(whiteFold,Math.min(1,face+membrane));
      const mottle=Math.sin(x*12+z*17+k*.36)+.45*Math.cos(z*19-x*6+k);
      const contact=(.66-.36*y)*(.10+.90*T.MathUtils.smoothstep(mottle,.16,.87))*(1-.58*tear);
      edge.copy(c).lerp(toast,Math.min(.94,contact));
      colors.push(c.r,c.g,c.b);toastColors.push(edge.r,edge.g,edge.b);
      uv.push(tex.getX(j)+sample(k,11),tex.getY(j)+sample(k,12));
    }
    for(const i of idx)tri.push(start+i);
  }
  blob.dispose();
  const folds=new T.BufferGeometry();folds.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  folds.setAttribute('color',new T.Float32BufferAttribute(colors,3));folds.setIndex(tri);folds.computeVertexNormals();
  folds.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const scramble=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.47,clearcoat:.11,clearcoatRoughness:.53,bumpMap:eggPores(),bumpScale:.0008});
  const flakes=add(curds,folds,scramble);flakes.name='folded-egg-curds';
  return {raw,cooked,yolk,white,curds,ribbons,curdsPalette:{base:colors,toast:toastColors},size:scale};
}
export function buildEggShells(parent){
  const outside=new T.MeshStandardMaterial({map:skinTexture('egg'),roughness:.67,side:T.FrontSide});
  const inside=new T.MeshStandardMaterial({color:0xe0cbb6,roughness:.86,side:T.BackSide});
  function half(which){
    const g=new T.Group();parent.add(g);
    const geo=new T.SphereGeometry(1,26,15,0,Math.PI*2,0,Math.PI/2),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=Math.atan2(z,x);
      const jag=Math.pow(Math.max(0,1-y),6)*(.055*Math.sin(t*7+which)+.072*Math.sin(t*11));
      p.setXYZ(i,x*.040,(y+jag)*(.045+.004*which),z*.038);
    }
    geo.computeVertexNormals();
    add(g,geo,outside);
    const lining=add(g,geo.clone(),inside);lining.scale.setScalar(.96);
    return g;
  }
  return [half(-1),half(1)];
}

export function buildSoupSurface(pot,material,base=simmer.water){
  const bands=7,rays=36,radius=simmer.r+.006;
  const verts=[0,base,0],indices=[];
  for(let band=1;band<=bands;band++)for(let i=0;i<rays;i++){
    const angle=i/rays*Math.PI*2,r=radius*band/bands;
    verts.push(Math.cos(angle)*r,base,Math.sin(angle)*r);
  }
  const idx=(band,i)=>1+(band-1)*rays+i%rays;
  for(let i=0;i<rays;i++)indices.push(0,idx(1,i+1),idx(1,i));
  for(let band=1;band<bands;band++)for(let i=0;i<rays;i++){
    const a=idx(band,i),b=idx(band,i+1),c=idx(band+1,i),d=idx(band+1,i+1);
    indices.push(a,b,c,b,d,c);
  }
  const geometry=new T.BufferGeometry();
  const points=new T.Float32BufferAttribute(verts,3);
  geometry.setAttribute('position',points);geometry.setIndex(indices);geometry.computeVertexNormals();
  const surface=new T.Mesh(geometry,material);surface.receiveShadow=true;pot.add(surface);
  return {surface,apply(flow){
    for(let i=0;i<points.count;i++)points.setY(i,base+panWave(flow,points.getX(i),points.getZ(i),base));
    points.needsUpdate=true;geometry.computeVertexNormals();
  }};
}

const seasoningProfiles={
  oil:{color:0xdeaa32,opacity:.92,r:.0049,spread:.014},
  soy:{color:0x592c18,opacity:.97,r:.0035,spread:.012},
  vinegar:{color:0xe9be81,opacity:.72,r:.0031,spread:.015},
  salt:{color:0xfff0dc,r:0,spread:.042},
  pepper:{color:0x665044,r:0,spread:.039}
};

// Reused meshes: a narrow stream, free-falling grains/drops and short-lived impact rings.
export function buildSeasoningFlow(scene){
  const n=16,sides=8,vertices=new T.Float32BufferAttribute(new Float32Array((n+1)*sides*3),3);
  const geometry=new T.BufferGeometry(),indices=[];
  vertices.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',vertices);
  for(let j=0;j<n;j++)for(let i=0;i<sides;i++){
    const a=j*sides+i,b=j*sides+(i+1)%sides;
    indices.push(a,a+sides,b,b,a+sides,b+sides);
  }
  geometry.setIndex(indices);
  const stream=add(scene,geometry,new T.MeshPhysicalMaterial({roughness:.19,clearcoat:.76,
    transparent:true,depthWrite:false,side:T.DoubleSide}));
  stream.name='seasoning-stream';stream.castShadow=false;stream.visible=false;stream.frustumCulled=false;stream.renderOrder=4;
  const particles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({
    roughness:.49,emissive:0x29211c,emissiveIntensity:.32}),64);
  particles.count=0;particles.name='seasoning-drops';particles.frustumCulled=false;particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(particles);
  const rings=Array.from({length:5},(_,i)=>{
    const m=add(scene,new T.TorusGeometry(1,.038,5,24),new T.MeshBasicMaterial({color:0xf4ca83,
      transparent:true,depthWrite:false,opacity:0}),0,0,0);
    m.name='seasoning-ring-'+i;m.rotation.x=-Math.PI/2;m.castShadow=false;m.visible=false;m.renderOrder=5;
    return {mesh:m,born:-10,x:0,z:0,wet:false};
  });
  const pose=new T.Object3D(),ink=new T.Color(),drops=[];
  let flight=null,serial=0,ringIndex=0;
  function update(now,id,mouth,landing,started,until,wet){
    const sec=now*.001,profile=seasoningProfiles[id],active=!!profile&&now<until,gravity=9.81;
    if(profile&&mouth){
      const height=Math.max(.01,mouth.y-landing.y),travel=Math.sqrt(2*height/gravity);
      if(flight?.started!==started)flight={started,last:started*.001-.015};
      const elapsed=Math.max(0,(now-started)*.001),tail=Math.max(0,(now-until)*.001);
      const head=Math.min(travel,elapsed),back=Math.min(travel,tail);
      stream.visible=profile.r>0&&head-back>.007;
      if(stream.visible){
        stream.material.color.setHex(profile.color);stream.material.opacity=profile.opacity;
        for(let j=0;j<=n;j++){
          const u=j/n,t=back+(head-back)*u,k=t/travel;
          const radius=profile.r*(1-.43*k)*(.87+.13*Math.sin(u*13-sec*22))*(active?1:.79);
          const x=T.MathUtils.lerp(mouth.x,landing.x,k)+Math.sin(k*19-sec*16)*k*.0016;
          const y=mouth.y-.5*gravity*t*t,z=T.MathUtils.lerp(mouth.z,landing.z,k);
          for(let i=0;i<sides;i++){
            const a=i/sides*Math.PI*2;
            vertices.setXYZ(j*sides+i,x+radius*Math.cos(a),y,z+radius*Math.sin(a));
          }
        }
        vertices.needsUpdate=true;geometry.computeVertexNormals();
      }
      const step=profile.r?.061:.026;
      // Cap catch-up work after a stalled frame; an old emission never restarts on tab return.
      const stop=Math.min(sec,until*.001);
      flight.last=Math.max(flight.last,stop-.090);
      while(flight.last+step<=stop){
        const born=flight.last+=step,grain=!profile.r;
        for(let j=0;j<(grain?4:1);j++){
          const seed=++serial,a=sample(seed,1)*Math.PI*2,spread=profile.spread*Math.sqrt(sample(seed,2));
          const dx=Math.cos(a)*spread,dz=Math.sin(a)*spread;
          const scale=(grain?(id==='salt'?.0028:.0021):profile.r)*(.50+.65*sample(seed,3));
          drops.push({born,x:mouth.x,y:mouth.y,z:mouth.z,vx:(landing.x+dx-mouth.x)/travel,
            vz:(landing.z+dz-mouth.z)/travel,travel,scale,grain,seed,wet,id});
        }
      }
      if(drops.length>64)drops.splice(0,drops.length-64);
    }else{stream.visible=false;flight=null;}
    let count=0;
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i],t=sec-p.born;
      if(t>=p.travel){
        const x=p.x+p.vx*p.travel,z=p.z+p.vz*p.travel;
        if(!p.grain&&t-p.travel<.09){
          const ring=rings[ringIndex++%rings.length];
          Object.assign(ring,{born:p.born+p.travel,x,z,wet:p.wet});
          ring.mesh.material.color.setHex(p.wet?0xf5d5a7:seasoningProfiles[p.id].color);
        }
        // Dry grains briefly remain visible after landing before being absorbed.
        if(!p.grain||t>=p.travel+(p.wet?.08:.52)){drops.splice(i,1);continue;}
        pose.position.set(x,p.y-.5*gravity*p.travel*p.travel+.0018,z);
        pose.scale.setScalar(p.scale*(1-(t-p.travel)/(p.wet?.08:.52)));
      }else{
        pose.position.set(p.x+p.vx*t,p.y-.5*gravity*t*t,p.z+p.vz*t);
        pose.scale.set(p.scale,p.scale*(p.grain?1:1.55+t),p.scale);
      }
      pose.rotation.set(t*9+p.seed,t*5,p.seed*2.7);pose.updateMatrix();
      particles.setMatrixAt(count,pose.matrix);
      particles.setColorAt(count++,ink.setHex(seasoningProfiles[p.id].color).multiplyScalar(.78+sample(p.seed)*.32));
    }
    particles.count=count;particles.visible=count>0;particles.instanceMatrix.needsUpdate=true;
    if(particles.instanceColor)particles.instanceColor.needsUpdate=true;
    for(const {mesh,born,x,z,wet:isWet} of rings){
      const age=(sec-born)/(isWet?.34:.39);
      mesh.visible=age>=0&&age<1;
      if(mesh.visible){
        mesh.position.set(x,landing.y+.0032,z);
        mesh.scale.setScalar(.007+age*(isWet?.040:.024));mesh.material.opacity=(1-age)**2*(isWet?.57:.32);
      }
    }
  }
  return {update,clear(){
    flight=null;drops.length=0;particles.count=0;particles.visible=false;stream.visible=false;
    for(const ring of rings){ring.born=-10;ring.mesh.visible=false;}
  }};
}
