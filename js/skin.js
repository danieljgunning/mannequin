// How the figure's surface looks: one plain satin finish, softly shaded, and nothing painted on.
import * as THREE from 'three';

/** One plain finish, like a satin-painted shop mannequin. */
const FINISH = '#b6b6b6';

/** Shared by skin, tattoos and cloth: whatever is covered tucks in under what covers it. */
export const tucked = { value: 1 };
export function tuck(shader) {
  shader.uniforms.uTucked = tucked;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTuck; uniform float uTucked;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed -= normal * aTuck * uTucked;');
}
export function tuckedDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = tuck;
  return m;
}

/** Nudge depth away from the viewer, so nothing covered can poke through what lies over it.
 *  Each garment adds up to 3 or 4 cm for all it covers. Skin always goes back further than
 *  the cloth on it, or it would show through an inner layer. */
export const SINK = { skin: '(.004 + 6. * uTucked * aTuck)', cloth: '(6. * uTucked * aTuck)' };
export function sinkBehindCloth(shader, by = SINK.skin) {
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 back = projectionMatrix * vec4(mvPosition.xyz * (1. + ${by} / length(mvPosition.xyz)), 1.); gl_Position.z = back.z / back.w * gl_Position.w; }`);
}

/** `aShade` is how open each point is to the light, worked out when the mesh was made, so
 *  hollows darken softly. */
export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: FINISH, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.42, specularIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    tuck(s); sinkBehindCloth(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade; varying float vShade;')
      .replace('#include <begin_vertex>', 'vShade = aShade;\n#include <begin_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;')
      .replace('#include <aomap_fragment>', `
        { float open = .32 + .68 * clamp(vShade, 0., 1.), soft = open * sqrt(open), shine = soft * open;
          reflectedLight.indirectDiffuse *= soft; reflectedLight.directDiffuse *= mix(1., soft, .45);
          reflectedLight.indirectSpecular *= shine; reflectedLight.directSpecular *= mix(1., shine, .6);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= shine;
          #endif
        }`);
  };
  return m;
}
