import {ShaderChunk,REVISION} from './vendor/three/three.module.min.js';

// All of our rooms keep a fixed set of lights: switches only change intensity.
// The stock chunk duplicates the physical BRDF for *every* lamp in both rooms.
// Keep sampler/shadow indexing static, but run unshadowed lights in short loops.
// These changes are local to this scene's materials, never to Three's shaders.
function roomLighting() {
  const original=ShaderChunk.lights_fragment_begin;
  if (REVISION!=='186') return null;
  const pattern=/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_(POINT|SPOT|RECT_AREA)_LIGHTS; i \+\+ \) \{([\s\S]*?)\}\s*#pragma unroll_loop_end/g;
  let count=0;
  const optimized=original.replace(pattern,(loop,type,body)=>{
    count++;
    if (type==='RECT_AREA') return `for (int i=0; i<min(NUM_RECT_AREA_LIGHTS, roomLightLimit); ++i) {${body}}`;
    const spot=type==='SPOT', prefix=spot?'spot':'point', cls=spot?'Spot':'Point';
    const shadows='NUM_'+type+'_LIGHT_SHADOWS';
    const shadowLoop=loop.replace('NUM_'+type+'_LIGHTS',shadows);
    const simpleLoop=`
      for (int i=${shadows}; i<min(NUM_${type}_LIGHTS, roomLightLimit); ++i) {
        get${cls}LightInfo( ${prefix}Lights[i], geometryPosition, directLight );
        if (directLight.visible) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }`;
    // Three sorts the shadowed lights first. Projected maps need constant
    // sampler indices too, so preserve the original path for any such scene.
    return spot ? `
      #if NUM_SPOT_LIGHT_MAPS > 0
        ${loop}
      #else
        ${shadowLoop}
        ${simpleLoop}
      #endif` : shadowLoop+simpleLoop;
  });
  return count===3 ? optimized : null;
}

const lighting=roomLighting();
const prepared=new WeakSet();
function prepare(material) {
  if (!material?.isMeshStandardMaterial || prepared.has(material)) return;
  const original=material.onBeforeCompile;
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|room-lights-1';
  material.onBeforeCompile=function(shader,renderer) {
    original.call(this,shader,renderer);
    // Keep the loop bound dynamic on ANGLE. A WebGL light consumes at least
    // one fragment uniform, so this runtime cap never omits a scene light.
    shader.uniforms.roomLightLimit={value:renderer.capabilities.maxFragmentUniforms};
    shader.fragmentShader='uniform int roomLightLimit;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',lighting);
  };
  prepared.add(material);
}
export function prepareRoomLighting(root) {
  if (!lighting) return;
  root.traverse(object=>{
    const m=object.material;
    if (Array.isArray(m)) m.forEach(prepare);
    else prepare(m);
  });
}
