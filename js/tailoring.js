// How each piece is made up: seams, topstitching, pockets, rivets, ribbing and wear, worked out for every
// pixel from where it lies on the pattern, over the woven cloth from fabric.js.
import * as THREE from 'three';
import { SINK, sinkBehindCloth, tuck } from './skin.js';
import { ACROSS, fabric } from './fabric.js';

// Shared tools. `w` is the size of a pixel on the cloth, so lines fade out instead of sparkling far away.
const TOOLS = `
  float gStitch, gSeam, gMetal, gWear, gPatch, gRib;
  float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float mist(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
  float line(float d, float half_, float w) { return clamp((half_ + .5 * w - abs(d)) / w, 0., 1.) * min(1., max(2. * half_ / w, .36)); }
  float bump(float d, float wide) { float t = clamp(abs(d) / wide, 0., 1.); return sqrt(1. - t * t); }
  float over(float d, float w) { return smoothstep(-.0005 - .5 * w, .0005 + .5 * w, d); } // 1 where d is above zero
  /** A row of stitches at distance d, running along t. Returns its height. */
  float sew(float d, float t, float w, float on) {
    float f = abs(fract(t / .0031) - .5), dash = mix(smoothstep(.47, .36, f), .82, smoothstep(.0005, .0014, w));
    gStitch = max(gStitch, line(d, .00034, w) * dash * on);
    return on * (.00034 * bump(d, .0005) * smoothstep(.5, .3, f) - .00022 * bump(d, .0016));
  }
  /** Two edges joined: a fine dark groove, with the cloth drawn up a little on either side. */
  float seam(float d, float t, float w, float on) {
    gSeam = max(gSeam, line(d, .0004, w) * on);
    float pull = exp(-abs(d) / .006) * on; gWear += pull * (mist(vec2(t * 190., 3.)) - .38);
    return on * (.00032 * pull * mist(vec2(t * 230., 1.)) - .0006 * bump(d, .0011));
  }
  float stud(vec2 p, float r, float w) { float d = length(p); gMetal = max(gMetal, 1. - smoothstep(r - .5 * w, r + .5 * w, d)); gSeam = max(gSeam, .8 * line(d - r - .0003, .0004, w)); return .0016 * bump(d, r) - .0004 * bump(d - r * .55, r * .16); }
`;

const TROUSER = `
  float loop(float d, float down, float w) { // a belt loop
    float on = step(-.002, down) * step(down, .049), in_ = over(.0052 - abs(d), w) * on;
    gSeam = max(gSeam, .8 * line(abs(d) - .0055, .0004, w) * on);
    return in_ * (.0021 + sew(abs(d) - .0033, down, w, in_)) + sew(down - .0032, d, w, in_) + sew(down - .0455, d, w, in_);
  }
`;

const CUT = {
  tee: `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float h = 0., down = i.z, sleeve = step(.5, i.y), low = sleeve > .5 ? i.w : r.y + uHem, turn = atan(r.x, r.z - .008) * .078, along = mix(l.x, atan(r.z, r.y - 1.38) * .055, sleeve);
    float collar = over(.019 - down, w);
    gRib = collar;
    h += collar * (.0010 * smoothstep(-.002, .004, down) + .00042 * sin(turn * 2513.) * (1. - smoothstep(.0006, .0016, w)));
    h += seam(down - .0195, turn, w, 1.) + sew(down - .0230, turn, w, 1.);
    // Twin needles at the hem and cuffs, over a turned edge.
    h += sew(low - .0200, along, w, 1.) + sew(low - .0255, along, w, 1.) + .0005 * over(.0270 - low, w) + .0005 * exp(-low / .02) * mist(vec2(along * 95., low * 30.));
    h += seam((i.y - .5) * .125, r.y, w, 1.);
    float top = (1. - sleeve) * step(uMarks.z + .04, r.y) * (1. - collar);
    h += seam(l.z, r.x, w, top) + sew(l.z + .0035, r.x, w, top);
    h += .6 * seam(l.y, r.y, w, (1. - sleeve) * step(r.y, uMarks.z - .02) * step(.06, abs(r.x)));
    gWear = 0.;
    return h;
  }`,
  jeans: TROUSER + `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float h = 0., x = abs(r.x), s = l.x, down = i.z, low = i.w, left = step(0., r.x);
    bool front = l.y > 0., high = r.y > uMarks.y - .012;
    float band = over(.0378 - down, w), body = 1. - band;
    h += .0010 * band + seam(down - .038, s, w, 1.) + sew(down - .0032, s, w, 1.) + sew(down - .0345, s, w, 1.);
    // Down the outside, and the double-sewn seam inside the leg.
    float outer = step(s, .06) * body, inner = step(.09, s) * (high ? 0. : 1.);
    h += seam(l.y, r.y, w, outer) + .0005 * bump(l.y, .006) * outer + sew(l.y + .0027, r.y, w, outer * step(down, .215));
    h += seam(l.y, r.y, w, inner) + sew(l.y + .0028, r.y, w, inner) + sew(l.y + .0088, r.y, w, inner);
    if (front) {
      float deep = min(.142, uMarks.w - uMarks.y - .062), c = deep - .037, j = down < c ? r.x : length(vec2(r.x, down - c)), fly = body * left * step(down, deep + .004);
      h += seam(r.x + .0012, r.y, w, high ? body : 0.) + .0008 * over(r.x + .0012, w) * (1. - smoothstep(0., .05, r.x)) * step(down, deep) * body;
      h += sew(j - .0365, down < c ? down : r.x, w, fly) + sew(j - .0430, down < c ? down : r.x, w, fly);
      float below_ = body * step(deep, down) * (high ? 1. : 0.); h += sew(r.x - .0028, r.y, w, below_) + sew(r.x - .0088, r.y, w, below_);
      // The curved pocket, the lining behind it, and the coin pocket inside.
      float q = length(vec2(s / .098, max(down - .038, 0.) / .072)), d = (q - 1.) * .08, in_ = body * step(s, .13) * step(down, .13);
      float bag = in_ * over(-d, w), t = atan(down - .038, s) * .085;
      h -= .0013 * bag; gSeam = max(gSeam, in_ * .9 * line(d + .0007, .0009, w) + bag * .22 * smoothstep(-.012, 0., d));
      h += sew(d - .0032, t, w, in_) + sew(d - .0094, t, w, in_);
      float coin = bag * (1. - left), cs = abs(s - .054) - .031, ct = down - .0665, cin = coin * over(ct, w) * over(-cs, w);
      h += .0009 * cin + sew(ct - .0026, s, w, cin) + sew(ct - .0082, s, w, cin) + sew(cs + .0026, down, w, cin); gSeam = max(gSeam, coin * .8 * line(max(-ct, cs), .0005, w));
      h += body * (stud(vec2(s - .1035, down - .0455), .0043, w) + stud(vec2(s - .0068, down - .1165), .0043, w));
      h += band * step(-.0015, 0.) * (stud(vec2(r.x - .001, down - .019), .0086, w));
      gSeam = max(gSeam, band * .8 * line(r.x + .0125, .0005, w)); h += band * .0007 * over(r.x + .0125, w) * smoothstep(.05, .02, r.x);
      h += loop(x - .43 * uMarks2.x, down, w);
    } else {
      float yoke = .045 + .036 * clamp(s / .24, 0., 1.), d = down - yoke;
      h += body * (seam(d, s, w, 1.) + sew(d + .0028, s, w, 1.) + sew(d + .0088, s, w, 1.));
      float mid = high ? step(.038, down) : 0.; h += seam(r.x, r.y, w, mid) + sew(r.x - .0028, r.y, w, mid) + sew(r.x - .0088, r.y, w, mid);
      // Patch pockets, a little wider at the top, ending in a shallow point.
      float hw = clamp(.28 * uPanel, .056, .078), px = .52 * l.w - s, py = down - .062 - .024 + px * .06;
      float d2 = max(max((abs(px) - hw + .075 * py) * .99, -py), py - .128 - .022 * (1. - abs(px) / hw)), pocket = over(-d2, w), pt = abs(px) > hw * .8 ? py : px;
      h += .0013 * pocket + sew(d2 + .0028, pt, w, pocket) + sew(d2 + .0088, pt, w, pocket) + sew(py - .0125, px, w, pocket); gSeam = max(gSeam, .85 * line(d2 - .0003, .0006, w)); gWear += .55 * exp(-abs(d2 + .002) / .0035);
      // A plain leather patch on the waistband.
      vec2 p = abs(vec2(r.x + .56 * uMarks2.x, down - .0185)) - vec2(.030, .0170); float d3 = max(p.x, p.y), tab = over(-d3, w);
      gPatch = tab; h += .0014 * tab + sew(d3 + .0022, p.x > p.y ? down : r.x, w, tab); gSeam = max(gSeam, .7 * line(d3 - .0003, .0005, w));
      h += loop(r.x, down, w) + loop(s - .052, down, w);
    }
    // The hem, chain-stitched so it ropes as it washes.
    float turn = .0135 - low, rope = mist(vec2(s * 120. + low * 90., 2.));
    h += .0011 * over(turn, w) + sew(low - .0108, s, w, 1.) + .0009 * rope * over(turn, w); gSeam = max(gSeam, .5 * line(turn, .0004, w)); gWear += over(turn, w) * (rope - .35) + .7 * smoothstep(.0022, 0., low);
    return h;
  }`,
  chino: TROUSER + `
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    float h = 0., x = abs(r.x), s = l.x, down = i.z, low = i.w, left = step(0., r.x);
    bool front = l.y > 0., high = r.y > uMarks.y - .012;
    float band = over(.0378 - down, w), body = 1. - band;
    h += .0010 * band + seam(down - .038, s, w, 1.);
    h += seam(l.y, r.y, w, (step(s, .06) * body) + step(.09, s) * (high ? 0. : 1.));
    if (front) {
      float deep = min(.142, uMarks.w - uMarks.y - .062), c = deep - .037, j = down < c ? r.x : length(vec2(r.x, down - c)), fly = body * left * step(down, deep + .004);
      h += seam(r.x + .0012, r.y, w, high ? body : 0.) + .0008 * over(r.x + .0012, w) * (1. - smoothstep(0., .05, r.x)) * step(down, deep) * body + sew(j - .036, down < c ? down : r.x, w, fly);
      // Slanted side pockets.
      float d = (s - .050 * (1. - (down - .038) / .165)) * .957, in_ = body * step(down, .205) * step(s, .10), bag = in_ * over(-d, w);
      h -= .0012 * bag; gSeam = max(gSeam, in_ * line(d + .0006, .0008, w) + bag * .22 * smoothstep(-.012, 0., d)); h += sew(d - .0060, down, w, in_) + sew(down - .198, s, w, in_ * step(0., d) * step(d, .008));
      vec2 b = vec2(r.x - .001, down - .019); float bd = length(b), button = band * (1. - smoothstep(.0078 - .5 * w, .0078 + .5 * w, bd)), hole = min(length(abs(b) - .0021), 1.);
      gPatch = button; h += button * (.0018 - .0008 * smoothstep(.0045, .006, bd)); gSeam = max(gSeam, max(button * (1. - smoothstep(.0007, .0009 + w, hole)), band * .8 * line(bd - .0083, .0005, w)));
      gSeam = max(gSeam, band * .8 * line(r.x + .0125, .0005, w)); h += band * .0007 * over(r.x + .0125, w) * smoothstep(.05, .02, r.x);
      h += loop(x - .43 * uMarks2.x, down, w);
    } else {
      h += seam(r.x, r.y, w, high ? step(.038, down) : 0.);
      // Darts running into neat welt pockets.
      float hw = clamp(.25 * uPanel, .05, .068), px = .52 * l.w - s, py = down - .104;
      h += seam(px, down, w, step(.038, down) * step(down, .099));
      float d = max(abs(px) - hw, abs(py) - .0055), welt = over(-d, w); h += .0011 * welt - .0008 * bump(py, .0012) * step(abs(px), hw); gSeam = max(gSeam, max(line(py, .0008, w) * step(abs(px), hw), .7 * line(d - .0003, .0004, w)));
      h += sew(abs(px) - hw + .0012, down, w, welt);
      float bd = length(vec2(px, py - .0155)), button = 1. - smoothstep(.0055 - .5 * w, .0055 + .5 * w, bd); gPatch = button; h += button * .0014; gSeam = max(gSeam, .7 * line(bd - .006, .0004, w));
      h += loop(r.x, down, w) + loop(s - .052, down, w);
    }
    h += sew(low - .030, s, w, 1.) + .0006 * over(.0315 - low, w);
    gWear = 0.;
    return h;
  }`,
};

const UV = {
  tee: `vec2 thread(vec3 r, vec4 i, vec4 l) { // down the body, or down the sleeve
    if (i.y > .5) { vec3 p = vec3(abs(r.x), r.yz); float t = dot(p - uArm, uDir); vec3 q = p - uArm - uDir * t; return vec2(atan(q.z, q.y) * .062, -t); }
    return vec2(l.x, r.y); }`,
  legs: 'vec2 thread(vec3 r, vec4 i, vec4 l) { return vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y); }',
};
const DYE = {
  tee: `
    if (uFinish > .5) { float t = vInfo.y > .5 ? -uv.y - .04 : uMarks.z + .025 - vRest.y; if (t > 0. && vInfo.z > .02) { float d = abs(fract(t / .0315) - .5) * .0315; base = mix(base, uSecond, smoothstep(.0050 + .5 * w, .0050 - .5 * w, d)); } }
    base *= 1. + .16 * (yarn.g - .5) * near + .02 * (slow - .5);
    base *= 1. - gRib * .10 * (1. - smoothstep(.0006, .0016, w)) * (.5 - .5 * sin(atan(vRest.x, vRest.z - .008) * .078 * 2513.));`,
  denim: `
    // Worn pale where jeans rub: thighs, knees, seat, and in creases fanning out from the lap.
    float up = vRest.y, face = vLay.z, fade = 0.;
    float thigh = smoothstep(-.45, 1.05, face) * smoothstep(uMarks.w - .12, uMarks.y - .10, up) * smoothstep(uMarks2.y - .20, uMarks2.y + .16, up);
    float seat = smoothstep(-.4, 1.05, -face) * smoothstep(uMarks.y - .16, uMarks.y + .03, up) * smoothstep(uMarks.w - .05, uMarks.y + .06, up);
    float calf = .3 * smoothstep(.2, 1., abs(face)) * smoothstep(uMarks2.y, uMarks2.y - .15, up) * smoothstep(.02, .14, up);
    fade = .24 + .76 * max(max(thigh, .62 * seat), calf);
    if (face > 0.) { // creases fanning from the lap
      vec2 o = vec2(vLay.w - vLay.x + .015, up - uMarks.y + .03); float a = atan(o.y, o.x) + .10 * (mist(o * 28.) - .5), k = 0.;
      k += bump(a - .10, .055) * .7 + bump(a - .33, .050) + bump(a - .56, .045) * .8 + bump(a - .80, .040) * .5;
      fade += .42 * k * k * smoothstep(.05, .10, length(o)) * smoothstep(.21, .12, length(o)) * (.35 + .9 * mist(o * 55.)) * uFade;
    }
    fade *= .70 + .6 * slow; fade += .14 * (streak - .5);
    fade = clamp(fade * uFade + clamp(gWear, -.35, 1.) * (.10 + .32 * uFade), 0., 1.);
    vec3 pale = mix(sqrt(base), vec3(.74, .80, .87), .5); pale = mix(base, pale, .72);
    vec3 warp = mix(base * .84, pale, fade * .78) * (1. + (.50 * (yarn.g - .5)) * near + .22 * (streak - .5)), weft = mix(vec3(.62, .66, .70), base, .30);
    base = mix(warp, weft, yarn.b * near * (.42 + .25 * fade) + (1. - near) * .10);`,
  chino: 'base *= 1. + .24 * (yarn.g - .5) * near + .07 * (slow - .5) - .05 * yarn.b * near;',
};

const SETUPS = {
  tee: { cloth: 'jersey', cut: 'tee', uv: 'tee', dye: 'tee', height: 0.00010, rough: 0.94, sheen: 0.35, spec: 0.18 },
  jeans: { cloth: 'denim', cut: 'jeans', uv: 'legs', dye: 'denim', height: 0.00011, rough: 0.9, sheen: 0.15, spec: 0.22 },
  chino: { cloth: 'twill', cut: 'chino', uv: 'legs', dye: 'chino', height: 0.00007, rough: 0.84, sheen: 0.25, spec: 0.25 },
};
/** Which way of making up a garment uses. Shorts can be cotton or denim. */
export const setupOf = (item) => (item.kind === 'shorts' ? (item.finish === 'denim' ? 'jeans' : 'chino') : item.kind);

const bend = (h, hx, hy) => `{ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * ((${hx} - ${h}) * a + (${hy} - ${h}) * b)); }`;

export function clothMaterial(piece, item) {
  const name = setupOf(item), S = SETUPS[name], { marks: k } = piece;
  const u = {
    uYarn: { value: fabric(S.cloth) }, uFinish: { value: 0 }, uFade: { value: 0 }, uSecond: { value: new THREE.Color('#fff') }, uThread: { value: new THREE.Color('#fff') },
    uArm: { value: new THREE.Vector3(...piece.armLine.from) }, uDir: { value: new THREE.Vector3(...piece.armLine.dir) },
    uMarks: { value: new THREE.Vector4(k.waist, k.crotch, k.armpit, k.rise) }, uMarks2: { value: new THREE.Vector2(k.wide, k.knee) }, uPanel: { value: k.panel }, uHem: { value: k.hem },
  };
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, envMapIntensity: 0.85, roughness: S.rough, sheen: S.sheen, sheenRoughness: 0.7, specularIntensity: S.spec });
  m.userData = { u, name };
  m.customProgramCacheKey = () => `cloth-${name}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    tuck(s); sinkBehindCloth(s, SINK.cloth);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec4 aInfo, aLay; varying vec3 vRest; varying vec4 vInfo, vLay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vLay = aLay; vInfo = aInfo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; varying vec4 vInfo, vLay; uniform sampler2D uYarn; uniform float uFinish, uFade; uniform vec3 uSecond, uThread, uArm, uDir; uniform vec4 uMarks; uniform vec2 uMarks2; uniform float uPanel, uHem;
      ${TOOLS}${CUT[S.cut]}
      ${UV[S.uv]}
      void clean() { gStitch = gSeam = gMetal = gWear = gPatch = gRib = 0.; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec4 lx = dFdx(vLay), ly = dFdy(vLay), ix = dFdx(vInfo), iy = dFdy(vInfo);
        float w = clamp(max(length(rx), length(ry)), .00004, .01), near = 1. - smoothstep(.0004, .0022, w);
        clean(); float hx = cut(vRest + rx, vInfo + ix, vLay + lx, w); clean(); float hy = cut(vRest + ry, vInfo + iy, vLay + ly, w); clean(); float hh = cut(vRest, vInfo, vLay, w);
        vec2 uv = thread(vRest, vInfo, vLay), gx = thread(vRest + rx, vInfo, vLay + lx) - uv, gy = thread(vRest + ry, vInfo, vLay + ly) - uv;
        if (dot(gx, gx) > 9. * w * w) gx = vec2(w, 0.); if (dot(gy, gy) > 9. * w * w) gy = vec2(0., w); // across a seam
        const float A = ${(1 / ACROSS[S.cloth]).toFixed(3)}; vec2 t = uv * A, tx = gx * A, ty = gy * A;
        vec4 yarn = textureGrad(uYarn, t, tx, ty); float slow = textureGrad(uYarn, t * .13, tx * .13, ty * .13).a, streak = textureGrad(uYarn, t * vec2(.71, .043), tx * vec2(.71, .043), ty * vec2(.71, .043)).a;
        float raised = ${S.height.toFixed(6)} * (1. - max(gMetal, gPatch)); hx += raised * textureGrad(uYarn, t + tx, tx, ty).r; hy += raised * textureGrad(uYarn, t + ty, tx, ty).r; hh += raised * yarn.r;
        // Cloth is never perfectly flat, even where it hangs smooth.
        { vec2 q = uv * vec2(34., 19.); hx += .0009 * mist(q + gx * vec2(34., 19.)); hy += .0009 * mist(q + gy * vec2(34., 19.)); hh += .0009 * mist(q); }
        vec3 base = diffuseColor.rgb;
        ${DYE[S.dye]}
        base *= 1. - .62 * clamp(gSeam, 0., 1.);
        base = mix(base, uThread * (.8 + .4 * mist(uv * 900.)), clamp(gStitch, 0., 1.));
        base = mix(base, ${S.cut === 'jeans' ? 'vec3(.33, .19, .095) * (.85 + .3 * slow)' : 'diffuseColor.rgb * .38'}, gPatch * (1. - clamp(gSeam + gStitch, 0., 1.)));
        base = mix(base, vec3(.72, .47, .31), gMetal);
        if (!gl_FrontFacing) base = ${S.dye === 'denim' ? 'mix(diffuseColor.rgb, vec3(.62, .66, .70), .5) * .62' : 'diffuseColor.rgb * .66'};
        diffuseColor.rgb = base;`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (gl_FrontFacing) { metalnessFactor = gMetal * .9; roughnessFactor = mix(mix(roughnessFactor, .55, gPatch), .34, gMetal); }')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (gl_FrontFacing) ${bend('hh', 'hx', 'hy')}`);
  };
  return m;
}

/** Colour of the thread: gold on blue denim, close to the cloth on anything else. */
function threadFor(name, color, out) {
  out.set(color); const hsl = out.getHSL({}, THREE.SRGBColorSpace);
  if (name === 'jeans' && hsl.h > 0.52 && hsl.h < 0.72 && hsl.s > 0.12) return out.set('#c08a45');
  return hsl.l < 0.25 ? out.setHSL(hsl.h, hsl.s, hsl.l + 0.09, THREE.SRGBColorSpace) : out.setHSL(hsl.h, hsl.s, hsl.l * 0.8, THREE.SRGBColorSpace);
}
export function dye(m, item) {
  const { u, name } = m.userData;
  m.color.set(item.color); m.sheenColor.copy(m.color).lerp(new THREE.Color('#fff'), 0.25).multiplyScalar(0.6);
  u.uSecond.value.set(item.second || '#1b2747'); threadFor(name, item.color, u.uThread.value);
  u.uFinish.value = item.finish === 'stripe' ? 1 : 0;
  u.uFade.value = { raw: 0.05, washed: 0.5, faded: 1, denim: 0.6 }[item.finish] ?? 0;
}

// --- Trainers --------------------------------------------------------------------

export function shoeMaterial({ long, wide, throat, eyes, eye, front }) {
  const u = { uLeather: { value: fabric('leather') }, uKnit: { value: fabric('jersey') }, uSole: { value: new THREE.Color('#e9e8e3') }, uLace: { value: new THREE.Color('#efeeea') }, uEyes: { value: eyes }, uSize: { value: new THREE.Vector4(long, wide, throat[0], throat[1]) }, uEye: { value: eye }, uFront: { value: front } };
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.5, specularIntensity: 0.5, envMapIntensity: 0.9 });
  m.userData = { u, name: 'shoes' };
  m.customProgramCacheKey = () => 'cloth-shoes';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    tuck(s); sinkBehindCloth(s, SINK.cloth);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest; attribute vec4 aInfo; varying vec3 vRest; varying vec4 vInfo; flat varying float vPart;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vInfo = aInfo; vPart = aInfo.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; varying vec4 vInfo; flat varying float vPart; uniform sampler2D uLeather, uKnit; uniform vec3 uSole, uLace; uniform vec4 uSize; uniform float uEyes[6], uEye, uFront;
      ${TOOLS}
      float gTongue, gTab, gHole;
      // r is across, up and along the shoe; i is which part, then distances along its surface.
      float cut(vec3 r, vec4 i, float w) {
        float h = 0., x = abs(r.x), s = r.z;
        if (vPart < .5) {
          float up = i.z, left = i.w, end = uSize.w;
          // The facings: a raised U round the laces, with the tongue lying in its opening.
          vec2 p = vec2(x, max(s - end, 0.)); float open = length(p) - .0108, face = length(p * vec2(1., 1.35)) - mix(.0215, .0290, smoothstep(uFront - .012, uFront + .022, s)); face = max(face, .036 - up);
          float fore = step(uFront - .010, s);
          face = fore > .5 ? face : 9.; open = fore > .5 ? open : 9.;
          h += .0009 * over(-face, w) - .0020 * over(-open, w); gTongue = over(-open, w);
          gSeam = max(gSeam, .75 * line(face - .0003, .0005, w)); gSeam = max(gSeam, .9 * line(open + .0008, .0012, w));
          h += sew(face + .0026, abs(p.y) > .001 ? r.x : s, w, 1.) + sew(open - .0026, abs(p.y) > .001 ? r.x : s, w, 1.);
          gHole = 0.; for (int k = 0; k < 6; k++) { float d = length(vec2(x - uEye, s - uEyes[k])); gHole = max(gHole, 1. - smoothstep(.0021 - .5 * w, .0021 + .5 * w, d)); h -= .0006 * bump(d - .0026, .0009); }
          // Where the quarter overlaps the toe, sweeping back to the sole.
          float q = (s - mix(uSize.x * .50, end + .012, smoothstep(.0, .078, up))) * .82, side = step(0., face) * step(uFront, s);
          h += .0008 * over(-q, w) * step(0., face); gSeam = max(gSeam, .75 * side * line(q - .0003, .0005, w)); h += sew(q + .0026, up, w, side) + sew(q + .0058, up, w, side);
          // The heel tab, and the seam under the padded collar.
          float tabd = max(x * 1.05 + .10 * (left) - .0235, left - .043); tabd = s < uSize.x * .22 ? tabd : 9.;
          gTab = over(-tabd, w); h += .0010 * gTab + sew(tabd + .0026, abs(left - .043) < .004 ? r.x : r.y, w, 1.); gSeam = max(gSeam, .75 * line(tabd - .0003, .0005, w));
          float ring = (1. - fore) * (1. - gTab); h += sew(left - .0175, i.y, w, ring) - .0007 * bump(left - .0175, .003) * ring;
          h += .0010 * mist(vec2(s * 85. + x * 20., x * 34.)) * smoothstep(.55, .66, s / uSize.x) * smoothstep(.84, .72, s / uSize.x); // it has been worn, a little
        } else if (vPart < 1.5) {
          float y = i.z; h += sew(y - .0008, i.y, w, 1.) - .0006 * bump(y - .0008, .0014) - .0007 * bump(y + .0152, .0008); gSeam = max(gSeam, .45 * line(y + .0152, .0005, w)); gStitch *= .6;
        } else if (vPart < 2.5) h += .00009 * sin(i.z * 7600. + abs(i.y) * 7600.) * (1. - smoothstep(.0003, .0009, w));
        else if (vPart < 3.5) h += sew(i.z * .04 - .0372 + .012 * i.y * i.y * i.y * i.y, i.y * .027, w, step(abs(i.y), .9)) + sew(abs(i.y) * .026 - .0235, i.z * .04, w, 1.);
        return h;
      }
      void clean() { gStitch = gSeam = gMetal = gWear = gTongue = gTab = gHole = 0.; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rx = dFdx(vRest), ry = dFdy(vRest); vec4 ix = dFdx(vInfo), iy = dFdy(vInfo); float w = clamp(max(length(rx), length(ry)), .00004, .01);
        clean(); float hx = cut(vRest + rx, vInfo + ix, w); clean(); float hy = cut(vRest + ry, vInfo + iy, w); clean(); float hh = cut(vRest, vInfo, w);
        vec2 uv = vPart < .5 ? vInfo.yz : vPart < 1.5 ? vInfo.yz : vec2(vInfo.y * (vPart > 2.5 && vPart < 3.5 ? .027 : 1.), vInfo.z * (vPart > 2.5 && vPart < 3.5 ? .04 : 1.)), gx = dFdx(uv), gy = dFdy(uv);
        if (dot(gx, gx) > 9. * w * w) gx = vec2(w, 0.); if (dot(gy, gy) > 9. * w * w) gy = vec2(0., w);
        vec3 leather = diffuseColor.rgb, base = leather; float rough = .5;
        if (vPart > 3.5) { vec4 k = textureGrad(uKnit, uv * 40., gx * 40., gy * 40.); base = mix(uSole, leather, .25) * (.62 + .3 * k.r); rough = .95; }
        else if (vPart > 1.5 && vPart < 2.5) { base = uLace * (.95 + .05 * sin(vInfo.z * 7600. + abs(vInfo.y) * 7600.) * (1. - smoothstep(.0003, .0009, w))); rough = .9; }
        else if (vPart > .5 && vPart < 1.5) { base = vInfo.z < -.0204 ? uSole * .5 : uSole; rough = .62; }
        else {
          const float A = 1. / ${ACROSS.leather}; vec2 t = uv * A, tx = gx * A, ty = gy * A; vec4 g = textureGrad(uLeather, t, tx, ty);
          hh += .00009 * g.r; hx += .00009 * textureGrad(uLeather, t + tx, tx, ty).r; hy += .00009 * textureGrad(uLeather, t + ty, tx, ty).r;
          base *= .93 + .12 * g.g; base *= 1. - .14 * gTongue; rough = .46 + .12 * (1. - g.r);
          if (vPart < .5) base = mix(base, base * .82, gTab);
          base = mix(base, vec3(.05), gHole);
        }
        base *= 1. - .55 * clamp(gSeam, 0., 1.); base = mix(base, base * .82 + .05, clamp(gStitch, 0., 1.));
        diffuseColor.rgb = base * (gl_FrontFacing || vPart > 3.5 ? 1. : .5);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bend('hh', 'hx', 'hy')}`);
  };
  return m;
}
