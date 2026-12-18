import * as T from './vendor/three/three.module.min.js';

// Refractor with a baffled dew shield, brass setting circles and splayed ash legs.
export function buildTelescope(parent){
  const frame=new T.Group();
  frame.position.set(.84,0,6.17);
  parent.add(frame);
  const finish=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const brass=finish(0xb99663,.48,.64),iron=finish(0x343241,.63,.46);
  const ivory=finish(0xeee4d3,.48,.12),ash=finish(0x936148,.71,.02);
  ivory.emissive.set(0x292438);brass.emissive.set(0x291b0f);
  const lens=finish(0x354765,.23,.24);
  const V=T.Vector3,up=new V(0,1,0);
  function rod(g,from,to,r,mat,tip=r){
    const a=new V(...from),b=new V(...to),axis=b.clone().sub(a);
    const m=new T.Mesh(new T.CylinderGeometry(tip,r,axis.length(),r>.05?32:12),mat);
    m.position.lerpVectors(a,b,.5);m.quaternion.setFromUnitVectors(up,axis.normalize());
    m.castShadow=m.receiveShadow=true;g.add(m);
  }
  for(let i=0;i<3;i++){
    const leg=new T.Group();leg.rotation.y=i*2*Math.PI/3+.23;frame.add(leg);
    const at=y=>[0,y,.535-y*.435];
    rod(leg,at(.035),at(1.03),.024,ash,.041);
    rod(leg,at(.006),at(.095),.027,iron);
    rod(leg,at(.48),at(.526),.036,brass);
    rod(leg,at(.96),at(1.044),.045,iron);
    rod(leg,at(.435),[0,.388,0],.01,iron);
  }
  rod(frame,[0,.379,0],[0,.394,0],.151,iron);
  const vertical=(a,b,r,mat)=>rod(frame,[0,a,0],[0,b,0],r,mat);
  vertical(1,1.056,.125,iron);vertical(1.056,1.079,.114,brass);
  vertical(1.079,1.19,.056,iron);
  const mount=new T.Group();mount.position.y=1.31;mount.rotation.y=.31;frame.add(mount);
  for(const s of [-1,1]){
    rod(mount,[0,-.155,0],[s*.124,-.09,0],.024,brass);
    rod(mount,[s*.124,-.09,0],[s*.124,0,0],.024,brass);
    rod(mount,[s*.089,0,0],[s*.155,0,0],.053,iron);
    rod(mount,[s*.155,0,0],[s*.17,0,0],.033,brass);
  }
  const tube=new T.Group();tube.rotation.x=-.36;mount.add(tube);
  const barrel=(a,b,r,m,t=r)=>rod(tube,[0,0,a],[0,0,b],r,m,t);
  barrel(-.33,.37,.088,ivory);
  for(const z of [-.326,-.125,.105,.32])barrel(z,z+.024,.095,brass);
  barrel(.35,.515,.108,iron,.116);barrel(.508,.531,.119,brass);
  barrel(.531,.537,.105,lens);
  barrel(-.405,-.33,.051,iron,.09);barrel(-.506,-.405,.032,brass);
  barrel(-.565,-.5,.046,iron);barrel(-.571,-.555,.04,lens);
  rod(tube,[0,.07,-.22],[0,.138,-.22],.015,iron);
  rod(tube,[0,.137,-.35],[0,.137,-.072],.022,brass);
  rod(tube,[0,.137,-.115],[0,.137,-.062],.029,iron);
  return frame;
}
