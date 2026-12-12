import * as T from './vendor/three/three.module.min.js';

// The finish is a powder coat, so light first meets a dielectric surface.
// Pack height, roughness and a small variation in pigment in one linear map.
export function terraceMetal(snowy) {
  const size=256, data=new Uint8Array(size*size*4);
  let seed=6312;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
  for(let i=0;i<data.length;i+=4) {
    const grain=rand();
    data[i]=202+grain*58;
    data[i+1]=206+grain*34+rand()*24;
    data[i+2]=data[i];data[i+3]=255;
  }
  const grit=new T.DataTexture(data,size,size);
  grit.wrapS=grit.wrapT=T.RepeatWrapping;
  grit.magFilter=T.LinearFilter;grit.minFilter=T.LinearMipmapLinearFilter;
  grit.generateMipmaps=true;grit.anisotropy=4;grit.needsUpdate=true;
  const finish=(color,roughness)=>new T.MeshPhysicalMaterial({
    color,map:grit,bumpMap:grit,bumpScale:.00055,roughnessMap:grit,
    roughness,metalness:.06,specularIntensity:.54
  });
  const shapes=new Map();
  function bar(parent,dimensions,mat,position,r=.004) {
    const key=dimensions.join(',')+':'+r;
    if(!shapes.has(key)) shapes.set(key,roundedSection(dimensions,r));
    const mesh=new T.Mesh(shapes.get(key),mat);
    mesh.position.set(...position);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  return {bar,rail:finish(snowy ? 0x86888c : 0x6a6866,.96),frame:finish(0x5c5957,.94),base:finish(0x706964,1)};
}

// Project the edge strips of a box onto a rounded core. Long flat faces need
// only two triangles. Metric UVs keep the same grain size on posts and rails.
function roundedSection(dimensions,r) {
  const half=dimensions.map(d=>d/2);
  const inner=half.map(h=>h-r);
  const pos=[],normal=[],uv=[],indices=[];
  const stops=[-1,0,0,1];
  const coord=(axis,i)=>Math.sign(i-1.5)*inner[axis]+stops[i]*r;
  for(let axis=0;axis<3;axis++) for(const sign of [-1,1]){
    const u=(axis+1)%3,v=(axis+2)%3;
    for(let j=0;j<4;j++) for(let i=0;i<4;i++) {
      const point=[0,0,0];
      point[axis]=half[axis]*sign;
      point[u]=coord(u,i);point[v]=coord(v,j);
      const core=point.map((p,k)=>T.MathUtils.clamp(p,-inner[k],inner[k]));
      const n=new T.Vector3(...point).sub(new T.Vector3(...core)).normalize();
      normal.push(n.x,n.y,n.z);
      const p=new T.Vector3(...core).addScaledVector(n,r);
      pos.push(p.x,p.y,p.z);
      uv.push(point[u]*2.5,point[v]*2.5);
      const k=pos.length/3-1;
      if(i&&j) {
        if(sign>0) indices.push(k-5,k-4,k,k-5,k,k-1);
        else indices.push(k-5,k,k-4,k-5,k-1,k);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  for(const [key,array,stride] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(array,stride));
  return geometry;
}

// A low wind-scoured crown with a varying overhang. The underside intersects
// the handrail, so there's no bright gap when seen from a seated position.
export function railSnow(parent,length,x,z,angle,mat) {
  const steps=Math.ceil(length/.048);
  const section=[[-1,0],[-.94,.42],[-.69,.81],[-.18,1],[.48,.92],[.89,.57],[1,0]];
  const pos=[],idx=[];
  for(let i=0;i<=steps;i++){
    const u=(i/steps-.5)*length;
    const t=u+x+z;
    const drift=.021+.004*Math.sin(4*t)+.003*Math.sin(9.2*t)+.0016*Math.sin(21*t);
    for(const [side,h] of section) {
      const w=.037+.0027*Math.sin(7*t+side)+.0014*Math.sin(28*t-side);
      const k=pos.length/3;
      pos.push(u,h*drift,side*w);
      if(i && side!==-1) {
        const a=k-section.length;
        idx.push(a-1,a,k,k,k-1,a-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,1.003,z);mesh.rotation.y=angle;
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
}
