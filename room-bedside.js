import {
  PlaneGeometry, MeshBasicMaterial, LatheGeometry, Vector2, PointLight,
  Group, InstancedMesh, Object3D, CylinderGeometry
} from './vendor/three/three.module.min.js';

// One continuous upholstered surface. The crown follows the curved bed frame.
export function flutedPanel(room,x,z,fabric,addMesh) {
  const panel=new PlaneGeometry(2.16,.86,112,16);
  const {position,uv}=panel.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i),t=Math.abs(2*u-1);
    const crown=.868-.095*t*t-.047*t**8;
    const fullness=Math.pow(Math.abs(Math.sin(7*Math.PI*u)),.48);
    const hem=Math.min(1,v*12,(1-v)*12);
    position.setXYZ(i,(u-.5)*2.16,crown*v,.004+.057*fullness*hem);
  }
  panel.computeVertexNormals();
  return addMesh(room,panel,fabric,[x,.415,z-1.278]);
}

// Soft furniture occlusion remains visible even with the directional light off.
// The map is shared by both rooms and never requires a new shadow pass.
export function contactShadows({canvasTexture,addMesh}){
  const map=canvasTexture(128,128,(ctx,w,h)=>{
    const pixels=ctx.createImageData(w,h);
    for(let i=0;i<w*h;i++){
      const x=Math.abs((i%w+.5)/w-.5)*2,y=Math.abs((Math.floor(i/w)+.5)/h-.5)*2;
      const edge=Math.hypot(Math.max(0,x-.56),Math.max(0,y-.56));
      pixels.data[i*4+3]=Math.round(255*Math.max(0,1-edge/.44)**2);
    }
    ctx.putImageData(pixels,0,0);
  });
  const mat=new MeshBasicMaterial({map,transparent:true,opacity:.52,depthWrite:false,toneMapped:false});
  const plane=new PlaneGeometry();
  return (room,x,z,w,d)=>{
    const patch=addMesh(room,plane,mat,[x,.003,z],[-Math.PI/2,0,0],[w,d,1]);
    patch.castShadow=patch.receiveShadow=false;
    patch.raycast=()=>{};
  };
}

export function readingNook(room,x,z,accent,tools,shadow){
  const {addMesh,cylinder,material,grain}=tools;
  const stand=new Group();
  stand.position.set(x,0,z);
  stand.name=room.name+' reading light';
  room.add(stand);
  const walnut=material(0xa78068,{map:grain,roughness:.58});
  const oak=material(0xd2ae89,{map:grain,roughness:.49});
  const brass=material(0xcf9656,{metalness:.68,roughness:.32});
  const glaze=material(accent,{roughness:.29});
  const opal=material(0xffedd6,{roughness:.56,emissive:0xffb661,emissiveIntensity:1.45});
  const turned=(profile,mat,segments=40)=>addMesh(stand,
    new LatheGeometry(profile.map(p=>new Vector2(...p)),segments),mat);
  turned([[0,.005],[.27,.005],[.282,.032],[.266,.064],[.252,.073],[.252,.55],[.286,.58],[0,.58]],walnut);
  const flutes=new InstancedMesh(new CylinderGeometry(.016,.016,.48,8),oak,48);
  const axis=new Object3D();
  for(let i=0;i<flutes.count;i++){
    const a=2*Math.PI*i/flutes.count;
    axis.position.set(.253*Math.cos(a),.31,.253*Math.sin(a));
    axis.updateMatrix();flutes.setMatrixAt(i,axis.matrix);
  }
  flutes.receiveShadow=true;
  stand.add(flutes);
  turned([[.244,.548],[.275,.552],[.275,.566],[.252,.57]],brass);
  turned([[0,.57],[.31,.57],[.329,.58],[.332,.613],[.32,.627],[0,.627]],oak);
  turned([[0,.627],[.11,.627],[.123,.65],[.125,.703],[.112,.75],[.061,.81],[.046,.84],[0,.84]],glaze);
  cylinder(stand,.028,.035,.15,brass,[0,.895,0],20);
  const shade=turned([[0,.93],[.185,.93],[.218,.948],[.226,.973],[.219,1.019],
    [.2,1.062],[.165,1.101],[.122,1.129],[.071,1.144],[0,1.149]],opal);
  const rim=cylinder(stand,.222,.218,.012,brass,[0,.952,0],40);
  const knob=cylinder(stand,.025,.035,.023,brass,[0,1.154,0],20);
  // Keep the warm pool local to the bedside, away from the opposite room.
  const light=new PointLight(0xffba78,1.42,2.32,2);
  light.position.set(0,.982,0);
  stand.add(light);
  shadow(room,x,z,.93,.93);
  return {obstacle:[x-.41,x+.41,z-.41,z+.41],
    channel:{label:room.name+' 床头灯',light,material:opal,onIntensity:1.45,fixtures:[shade,rim,knob]}};
}
