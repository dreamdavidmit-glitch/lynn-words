import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.min.js';
import { buildSeason } from '../room-season-models.js';

const addMesh=(parent,geometry,mat,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1])=>{
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.position.fromArray(position);mesh.rotation.fromArray(rotation);mesh.scale.fromArray(scale);
  parent.add(mesh);
  return mesh;
};
const tools={
  material:(color,opts)=>new THREE.MeshStandardMaterial({color,...opts}),
  addMesh, glaze:new THREE.Texture(), canvasTexture:()=>new THREE.Texture(),
  box:(p,size,m,...args)=>addMesh(p,new THREE.BoxGeometry(...size),m,...args),
  sphere:(p,r,m,pos,scale)=>addMesh(p,new THREE.SphereGeometry(r),m,pos,undefined,scale),
  cylinder:(p,top,bottom,height,m,pos,n,rotation)=>addMesh(p,new THREE.CylinderGeometry(top,bottom,height,n),m,pos,rotation)
};
// Model tests do not need an image decoder or a WebGL context.
const load=THREE.TextureLoader.prototype.load;
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
try {
  for(const owner of ['lynn','david']){
    const root=new THREE.Group();
    const {channels,motion}=buildSeason(root,'christmas',tools,owner);
    const train=root.getObjectByName('alpine-express');
    assert.ok(train);
    assert.equal(channels.tree.halo.geometry.attributes.position.count,86);
    assert.ok(channels['window-garland'].fixtures.length);
    const village=root.getObjectByName('christmas-village');
    assert.ok(village);
    const garland=channels['window-garland'];
    const windows=village.children.filter(node=>node.material===garland.material);
    assert.ok(windows.every(node=>garland.fixtures.includes(node)));
    assert.equal(windows.reduce((sum,node)=>sum+node.count,0),30);
    village.updateMatrixWorld();
    const bounds=new THREE.Box3().setFromObject(village,true);
    assert.ok(bounds.min.y>-.1 && bounds.max.y<3.15);
    assert.ok(owner==='david'?bounds.min.x>0:bounds.max.x<0);
    let meshes=0;
    root.traverse(node=>{
      if(!node.isMesh)return;
      meshes++;
      node.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(node.geometry.boundingSphere.radius));
      if(node.isInstancedMesh)assert.ok(node.instanceMatrix.array.every(Number.isFinite));
    });
    assert.ok(meshes<105,'Batch repeated holiday details');
    const start=train.rotation.y;
    let frame=0;
    function tick(n){for(let i=0;i<n;i++)motion.update(++frame/30);}
    tick(210);
    assert.equal(train.rotation.y,start);
    tick(210);
    const running=train.rotation.y;
    assert.ok(running>start);
    channels.tree.material.emissiveIntensity=0;
    tick(120);
    assert.equal(train.rotation.y,running);
    channels.tree.material.emissiveIntensity=1;
    tick(600);
    assert.ok(Math.abs(Math.sin(train.rotation.y-start))<1e-6);
    console.log(owner,meshes,'Christmas meshes, station stop and light controls OK');
  }
} finally {
  THREE.TextureLoader.prototype.load=load;
}
