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

/** His muscles, as a height in metres over his plain body, seen square from the front or the back, and how far down in a groove
 *  a spot is. The mesh is too coarse for them, so only the light is bent. Everything runs out softly, and there is no navel. */
const TORSO = `
  float bell(float d, float w) { d /= w; return exp(-d * d); }
  float span(float a, float b, float s, float v) { return smoothstep(a - s, a + s, v) * (1. - smoothstep(b - s, b + s, v)); }
  // How near a line from a to b, fading out at its ends.
  float seam(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = dot(p - a, d) / dot(d, d); return bell(length(p - a - d * clamp(t, 0., 1.)), w) * smoothstep(-.05, .22, t) * (1. - smoothstep(.78, 1.05, t)); }
  vec2 chest(vec2 p) {
    float x = p.x, y = p.y, edge = 1.208 + 5. * pow(x > .08 ? x - .08 : .8 * (.08 - x), 2.) + 25. * pow(max(x - .14, 0.), 2.), rim = .082 - .14 * max(1.09 - y, 0.) - .10 * max(y - 1.14, 0.);
    float d = y - edge, wide = 1. - smoothstep(.150, .185, x), g = 0., h = 0.;
    h += .0060 * smoothstep(-.014, .024, d) * (1. - smoothstep(.02, .12, d)) * wide * smoothstep(.0, .022, x); // the plate of the chest
    g += .0034 * bell(x, .0125) * span(1.215, 1.330, .040, y); // the breastbone
    g += .0030 * bell(x, .0140) * span(1.045, 1.185, .055, y); // down the middle of the stomach
    g += .0038 * bell(x - rim, .0210) * span(.960, 1.140, .050, y); // and its outer edges
    float in_ = 1. - smoothstep(rim - .040, rim + .012, x), arch = y - .22 * x + 3.2 * x * x;
    g += in_ * smoothstep(-.012, .020, x) * (.0026 * bell(arch - 1.170, .0150) + .0038 * bell(arch - 1.117, .0165) + .0032 * bell(arch - 1.070, .0170));
    g += .0020 * seam(p, vec2(.026, 1.196), vec2(.124, 1.078), .015); // the edge of the ribs
    g += .0040 * seam(p, vec2(.142, .975), vec2(.050, .875), .016); // over the hip bone
    g += .0016 * seam(p, vec2(.120, 1.385), vec2(.170, 1.270), .016); // between chest and shoulder
    h += .0018 * seam(p, vec2(.015, 1.388), vec2(.150, 1.404), .009); // the collarbone
    h += .0009 * span(.112, .146, .016, x) * span(1.105, 1.180, .024, y) * sin((y - .55 * x) * 165.); // the ribs at the side
    return vec2(h - g, g / .0045);
  }
  vec2 spine(vec2 p) {
    float x = p.x, y = p.y, g = 0., h = 0.;
    g += (.0030 + .0030 * span(1.00, 1.16, .05, y)) * bell(x, .0140) * span(1.000, 1.340, .070, y);
    h += .0034 * bell(x - .034, .0190) * span(1.000, 1.165, .040, y); // the long muscles beside it
    g += .0024 * seam(p, vec2(.006, 1.150), vec2(.095, 1.300), .020); // the lower edge of the trapezius
    g += .0024 * seam(p, vec2(.052, 1.375), vec2(.078, 1.215), .021); // the shoulder blade
    g += .0028 * seam(p, vec2(.050, 1.222), vec2(.170, 1.290), .018);
    g += .0022 * seam(p, vec2(.030, 1.020), vec2(.135, 1.150), .016); // the lower edge of the broad back
    h += .0022 * bell(length((p - vec2(.105, 1.200)) / vec2(1., 1.5)), .036);
    return vec2(h - g, g / .0060);
  }`;

/** `aShade` is how open each point is to the light, worked out when the mesh was made, so
 *  hollows darken softly. */
export function skinMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: FINISH, roughness: 0.62, clearcoat: 0.08, clearcoatRoughness: 0.55, specularIntensity: 0.42 });
  const own = (m.userData = { fold: { value: new THREE.Vector4() }, crease: { value: 0 }, under: { value: new THREE.Vector4() }, underCrease: { value: 0 }, underMid: { value: 0.085 }, brawn: { value: 0 } });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFold = own.fold; s.uniforms.uCrease = own.crease; s.uniforms.uUnder = own.under; s.uniforms.uUnderCrease = own.underCrease; s.uniforms.uUnderMid = own.underMid; s.uniforms.uBrawn = own.brawn; s.uniforms.uThree = { value: 3 };
    tuck(s); sinkBehindCloth(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShade; varying float vShade; attribute vec3 aStood; varying vec3 vStood; attribute vec4 aHis; varying vec4 vHis;')
      .replace('#include <begin_vertex>', 'vShade = aShade; vStood = aStood; vHis = aHis;\n#include <begin_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vShade; varying vec3 vStood; uniform vec4 uFold; uniform float uCrease; uniform vec4 uUnder; uniform float uUnderCrease; uniform float uUnderMid; uniform float uBrawn; uniform int uThree; varying vec4 vHis; uniform mat3 normalMatrix;
        ${TORSO}`)
      // The crease under the seat. The skin above rolls in under itself and meets the thigh along a fine line, which the
      // mesh is too coarse for, so the light is bent here instead. The fold under the bust is the same, but
      // softer, as it lies in a shadow already, and short: it is gone a third of the way from the middle of the breast to either side.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float foldLine = 0., foldRoll = 0., foldNear = 0., cut = 0.;
        if (uBrawn > .001 && vHis.w > .02 && vHis.y > .86 && vHis.y < 1.46) {
          vec2 p = vec2(abs(vHis.x), vHis.y); float front = smoothstep(.025, .065, vHis.z), back = 1. - smoothstep(-.045, -.005, vHis.z), e = .0012, on = uBrawn * smoothstep(.02, .7, vHis.w);
          vec2 here = vec2(0.), slope = here;
          for (int k = 0; k < uThree; k++) { vec2 q = p + vec2(k == 0 ? e : 0., k == 1 ? e : 0.); here = front > 0. ? chest(q) : spine(q); if (k == 0) slope.x = here.x; if (k == 1) slope.y = here.x; } // a step across, a step up, and here
          slope = (slope - here.x) * vec2(sign(vHis.x), 1.) / e * on * max(front, back);
          vec3 tx = normalMatrix[0] - normal * dot(normalMatrix[0], normal), ty = normalMatrix[1] - normal * dot(normalMatrix[1], normal);
          normal = normalize(normal - tx * slope.x - ty * slope.y); cut = clamp(here.y * on * max(front, back), 0., 1.);
        }
        { float out_ = abs(vStood.x), x = out_ * 10., front = step(.02, vStood.z); vec4 line = mix(uFold, uUnder, front);
          float k = mix(uCrease * smoothstep(.006, .035, out_) * (1. - smoothstep(.092, .158, out_)), .45 * uUnderCrease * (1. - smoothstep(.06, .32, abs(out_ / uUnderMid - 1.))) * smoothstep(.025, .05, vStood.z), front);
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
          soft *= (1. - .36 * foldLine) * (1. - .12 * foldRoll) * (1. - .14 * cut); shine *= 1. - .7 * foldRoll;
          reflectedLight.indirectDiffuse *= soft; reflectedLight.directDiffuse *= mix(1., soft, .45) * (1. - .22 * foldLine) * (1. - .08 * cut);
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
