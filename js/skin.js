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
  const m = new THREE.MeshPhysicalMaterial({ color: FINISH, roughness: 0.62, clearcoat: 0.08, clearcoatRoughness: 0.55, specularIntensity: 0.42 });
  const own = (m.userData = { fold: { value: new THREE.Vector4() }, crease: { value: 0 }, under: { value: new THREE.Vector4() }, underCrease: { value: 0 } });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFold = own.fold; s.uniforms.uCrease = own.crease; s.uniforms.uUnder = own.under; s.uniforms.uUnderCrease = own.underCrease;
    tuck(s); sinkBehindCloth(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade; varying float vShade; attribute vec3 aStood; varying vec3 vStood;')
      .replace('#include <begin_vertex>', 'vShade = aShade; vStood = aStood;\n#include <begin_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vShade; varying vec3 vStood; uniform vec4 uFold; uniform float uCrease; uniform vec4 uUnder; uniform float uUnderCrease; uniform mat3 normalMatrix;`)
      // The crease under the seat. The skin above rolls in under itself and meets the thigh along a fine line, which the
      // mesh is too coarse for, so the light is bent here instead. The fold under the bust is the same, and softer.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float foldLine = 0., foldRoll = 0., foldNear = 0.;
        { float out_ = abs(vStood.x), x = out_ * 10., front = step(.02, vStood.z); vec4 line = mix(uFold, uUnder, front);
          float k = mix(uCrease * smoothstep(.006, .035, out_) * (1. - smoothstep(.092, .158, out_)), .7 * uUnderCrease * smoothstep(.025, .060, out_) * (1. - smoothstep(.100, .145, out_)) * smoothstep(.025, .05, vStood.z), front);
          float f = dot(line, vec4(1., x, x * x, x * x * x)) - vStood.y; // how far below the line this is
          k *= 1. - smoothstep(.03, .05, abs(f)); float wide = fwidth(f); foldNear = k;
          if (k > .004) {
            vec3 way = normalMatrix * vec3(sign(vStood.x) * 10. * (line.y + 2. * line.z * x + 3. * line.w * x * x), -1., 0.), down = way - normal * dot(way, normal);
            float steep = max(length(down), .35), m = f / steep, soft = max(wide / steep, .0007), below = smoothstep(-soft, soft, m);
            normal = normalize(normal + k * (down / steep) * mix(ROLL * exp(min(m, 0.) / .007), -RISE * exp(-max(m, 0.) / .0045), below));
            foldLine = k * exp(-pow(m / max(.0019, soft), 2.)); foldRoll = k * mix(exp(min(m, 0.) / .011), exp(-max(m, 0.) / .004), below);
          }
        }`.replace('ROLL', '.34').replace('RISE', '.14'))
      // The light runs out softly as the skin turns from it, before the coarse edge of the shadow can show as a line or a grain.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'directLight.color *= smoothstep(.0, .30, dot(nonPerturbedNormal, directLight.direction));\n\t\tRE_Direct( directLight'))
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\n clearcoatNormal = normal;\n#endif')
      .replace('#include <aomap_fragment>', `
        { float open = .32 + .68 * mix(clamp(vShade, 0., 1.), 1., .55 * foldNear), soft = open * sqrt(open), shine = soft * open;
          soft *= (1. - .36 * foldLine) * (1. - .12 * foldRoll); shine *= 1. - .7 * foldRoll;
          reflectedLight.indirectDiffuse *= soft; reflectedLight.directDiffuse *= mix(1., soft, .45) * (1. - .22 * foldLine);
          reflectedLight.indirectSpecular *= shine; reflectedLight.directSpecular *= mix(1., shine, .6);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= shine;
          #endif
        }`);
  };
  return m;
}

/** Colour a cloth. Even black cloth sends some light back, or its folds and weave could not be seen. */
export function dye(m, color, shine = 0.20) {
  const c = m.color.set(color), k = 0.030;
  c.setRGB(Math.max(c.r, k), Math.max(c.g, k), Math.max(c.b, k * 1.06));
  m.sheenColor.copy(c).lerp(new THREE.Color('#ffffff'), shine);
}
