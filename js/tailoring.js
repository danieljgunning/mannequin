// How simulated clothes are made up: waistbands, seams, stitching, gathers, ribs and soft creases, worked out for every
// pixel from where it lies on the pattern, over the cloth from fabric.js. Each garment has a `cut` of its own.
import * as THREE from 'three';
import { SINK, sinkBehindCloth, tuck } from './skin.js';
import { ACROSS, fabric } from './fabric.js';

/** How deep the waistband is, in metres. */
export const BAND = 0.036;

// `w` is the size of a pixel on the cloth, so lines fade out instead of sparkling far away.
const TOOLS = `
  float gStitch, gSeam;
  float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float mist(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float line(float d, float half_, float w) { return clamp((half_ + .5 * w - abs(d)) / w, 0., 1.) * min(1., max(2. * half_ / w, .36)); }
  float bump(float d, float wide) { float t = clamp(abs(d) / wide, 0., 1.); return sqrt(1. - t * t); }
  float over(float d, float w) { return smoothstep(-.0005 - .5 * w, .0005 + .5 * w, d); } // 1 where d is above zero
  /** A row of stitches at distance d, running along t. Returns its height. */
  float sew(float d, float t, float w, float on) {
    float f = abs(fract(t / .0028) - .5), dash = mix(smoothstep(.47, .36, f), .82, smoothstep(.0005, .0014, w));
    gStitch = max(gStitch, line(d, .00030, w) * dash * on);
    return on * smoothstep(.0014, .0005, w) * (.00026 * bump(d, .0005) * smoothstep(.5, .3, f) - .00024 * bump(d, .0016));
  }
  /** Two edges joined: a fine groove, with the cloth drawn up a little on either side. */
  float seam(float d, float t, float w, float on) {
    gSeam = max(gSeam, line(d, .0004, w) * on);
    return on * smoothstep(.0018, .0006, w) * (.00050 * exp(-abs(d) / .007) * mist(vec2(t * 170., 1.)) - .0006 * bump(d, .0011));
  }
`;

const SHORTS = `
  // r is the place on the pattern, i how far from the edges, l how far round from the side seam.
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0., high = r.y > uCrotch - .012;
    float band = over(${BAND.toFixed(4)} - down, w), body = 1. - band, which = (r.x > 0. ? 0. : 17.) + (front ? 0. : 31.);
    // Elastic in the waistband, held by three rows of stitching, gathers the cloth above and below them.
    float rows = max(max(bump(down - .0105, .0030), bump(down - .0195, .0030)), bump(down - .0285, .0030)), g = mist(vec2(s * 190. + which, 3. + down * 26.));
    h += band * (.0006 + .0032 * g * (1. - .60 * rows) * smoothstep(0., .004, down));
    h += sew(down - .0105, s, w, 1.) + sew(down - .0195, s, w, 1.) + sew(down - .0285, s, w, 1.) + .5 * seam(down - ${BAND.toFixed(4)}, s, w, 1.);
    float below = max(down - ${BAND.toFixed(4)}, 0.);
    h += body * (.0036 * mist(vec2(s * 120. + which, 8. + below * 18.)) * exp(-below / .024) + .0095 * mist(vec2(s * 46. + which, 5. + below * 8.)) * exp(-below / .080)) * smoothstep(-.001, .011, below);
    // Creases: long soft ones down the leg, and shorter ones pulled across from between the legs.
    h += body * .0085 * mist(vec2(s * 24. + which + 1.3 * mist(vec2(r.y * 13., which)), r.y * 5.)) * smoothstep(.02, .12, below);
    vec2 o = vec2(abs(r.x) - .012, r.y - uCrotch - .004); float away = length(o);
    h += body * .0019 * mist(vec2(atan(o.y, o.x) * 4.6 + which, away * 9.)) * smoothstep(.006, .035, away) * exp(-away / .055);
    // Sides, middle, inside leg, and a hem turned up twice.
    h += seam(l.y, r.y, w, step(s, .06) * body) + sew(l.y + .0024, r.y, w, step(s, .06) * body);
    h += seam(r.x, r.y, w, high ? body : 0.) + sew(r.x - .0024, r.y, w, high ? body : 0.) + seam(l.y, r.y, w, step(.09, s) * (high ? 0. : 1.));
    float turn = over(.0225 - low, w);
    h += sew(low - .0205, s, w, 1.) + turn * (.0007 + .0006 * mist(vec2(s * 130. + which, low * 40.)));
    return h;
  }`;

// On these two, l.x runs from the middle of the front or back, and the side seams are at l.w.
const SKIRT = `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0.; float which = front ? 0. : 31., side = l.w - abs(s), below = max(down - .030, 0.), body = over(down - .030, w);
    // A flat, faced waistband, a dart to each side of the middle, and a seam at the sides and down the back.
    h += (1. - body) * .0007 + .8 * seam(down - .030, s, w, 1.);
    h += .8 * seam(abs(s) - .068 + below * .10, r.y, w, body * (1. - smoothstep(front ? .055 : .075, front ? .085 : .105, below)));
    h += .8 * seam(l.y, r.y, w, step(side, .06) * body) + .8 * seam(r.x, r.y, w, front ? 0. : body);
    // It falls in long soft folds that open towards the hem.
    h += body * .0050 * mist(vec2(s * 26. + which + .8 * mist(vec2(r.y * 9., which)), r.y * 2.5)) * smoothstep(.05, .20, below);
    float turn = over(.018 - low, w); h += turn * .0004 + .4 * seam(low - .018, s, w, .5);
    return h;
  }`;

const TUBE = `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float s = l.x, down = i.z, low = i.w, edge = min(down, low), h = 0.;
    // Fine ribs from top to bottom. There are as many at every height, so they spread where the knit is stretched most.
    float wide = max(l.w, .05) / 41.5, q = abs(fract(s / wide) - .5) * 2., clear = 1. - smoothstep(.14, .42, w / wide), rib = 1. - q * q * q;
    h += .00125 * rib * clear; gSeam = max(gSeam, .55 * smoothstep(.45, 1., q) * clear);
    // Both edges are turned in and held by two rows of stitching.
    float turn = over(.0135 - edge, w); h += .0006 * turn + sew(edge - .0110, s, w, 1.) + sew(edge - .0135, s, w, 1.);
    // Drawn in a little at the sides.
    h += .0016 * mist(vec2(r.y * 75., r.x > 0. ? 3. : 9.)) * exp(-(l.w - abs(s)) / .030);
    return h;
  }`;
const ROUND = 'vec2((l.y > 0. ? 1. : -1.) * l.x, r.y)';
/** How each garment is made up, of what cloth, how uneven that hangs, and how it takes the light. */
const MAKE = {
  shorts: { cut: SHORTS, yarn: 'plain', loose: .0008, uneven: .12, tint: .45, light: {}, thread: `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y)` },
  skirt: { cut: SKIRT, yarn: 'plain', loose: .0007, uneven: .04, tint: .12, thread: ROUND, light: { roughness: 0.62, sheenRoughness: 0.45, specularIntensity: 0.45 } },
  tube: { cut: TUBE, yarn: 'swim', loose: .0002, uneven: .04, tint: .12, thread: ROUND, light: { roughness: 0.74, sheenRoughness: 0.5 } },
};

const bend = `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * ((hx - hh) * a + (hy - hh) * b)); }`;

export function clothMaterial({ id, marks }) {
  const make = MAKE[id], u = { uYarn: { value: fabric(make.yarn) }, uCrotch: { value: marks.crotch } };
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.80, sheen: 1, sheenRoughness: 0.55, specularIntensity: 0.30, ...make.light });
  m.customProgramCacheKey = () => `cloth-${id}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    tuck(s); sinkBehindCloth(s, SINK.cloth);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec4 aInfo, aLay; varying vec3 vRest; varying vec4 vInfo, vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vLay = aLay; vInfo = aInfo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; varying vec4 vInfo, vLay; uniform sampler2D uYarn; uniform float uCrotch;
      ${TOOLS}${make.cut}
      vec2 thread(vec3 r, vec4 l) { return ${make.thread}; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec4 lx = dFdx(vLay), ly = dFdy(vLay), ix = dFdx(vInfo), iy = dFdy(vInfo);
        float w = clamp(max(length(rx), length(ry)), .00004, .01), near = 1. - smoothstep(.0003, .0016, w);
        float hx = cut(vRest + rx, vInfo + ix, vLay + lx, w), hy = cut(vRest + ry, vInfo + iy, vLay + ly, w); gStitch = gSeam = 0.; float hh = cut(vRest, vInfo, vLay, w);
        vec2 uv = thread(vRest, vLay), gx = thread(vRest + rx, vLay + lx) - uv, gy = thread(vRest + ry, vLay + ly) - uv;
        if (dot(gx, gx) > 9. * w * w) gx = vec2(w, 0.); if (dot(gy, gy) > 9. * w * w) gy = vec2(0., w); // across a seam
        const float A = ${(1 / ACROSS[make.yarn]).toFixed(3)}; vec2 t = uv * A, tx = gx * A, ty = gy * A;
        vec4 yarn = textureGrad(uYarn, t, tx, ty); float slow = textureGrad(uYarn, t * .13, tx * .13, ty * .13).a;
        hx += .00010 * textureGrad(uYarn, t + tx, tx, ty).r; hy += .00010 * textureGrad(uYarn, t + ty, tx, ty).r; hh += .00010 * yarn.r;
        // Cloth is never perfectly flat, even where it hangs smooth.
        { vec2 q = uv * vec2(34., 19.); hx += ${make.loose.toFixed(5)} * mist(q + gx * vec2(34., 19.)); hy += ${make.loose.toFixed(5)} * mist(q + gy * vec2(34., 19.)); hh += ${make.loose.toFixed(5)} * mist(q); }
        vec3 base = diffuseColor.rgb * (1. + ${make.tint.toFixed(3)} * (yarn.g - .5) * near + ${make.uneven.toFixed(3)} * (slow - .5) - .08 * yarn.b * near);
        base *= 1. - .55 * clamp(gSeam, 0., 1.); base = mix(base, base * 1.35 + .008, .8 * clamp(gStitch, 0., 1.));
        diffuseColor.rgb = gl_FrontFacing ? base : diffuseColor.rgb * .6;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (gl_FrontFacing) ${bend}`);
  };
  return m;
}
