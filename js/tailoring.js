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

// Five pockets, a yoke, a fly and flat-felled seams, all sewn in thick thread, and denim worn pale where it gets rubbed.
const JEANS = `
  float gWear, gHide, gMetal, gDip;
  /** Thick stitching, as on denim: long stitches that sink into the cloth between them. */
  float top(float d, float t, float w, float on) {
    float f = abs(fract(t / .0036) - .5), dash = mix(smoothstep(.46, .38, f), .80, smoothstep(.0006, .0018, w));
    gStitch = max(gStitch, line(d, .00050, w) * dash * on);
    return on * smoothstep(.0018, .0006, w) * (.00042 * bump(d, .0007) * smoothstep(.5, .32, f) - .00035 * bump(d, .0022));
  }
  /** A felled seam: folded over to one side, held by two rows, and puckered along its length. */
  float fell(float d, float t, float w, float on) {
    float lap = over(d, w) * over(.0105 - d, w); gSeam = max(gSeam, .8 * line(d, .0004, w) * on);
    gWear += on * .30 * (mist(vec2(t * 150., 4.)) - .35) * exp(-abs(d - .005) / .006);
    return on * (.0009 * lap + .0007 * lap * mist(vec2(t * 150., 4.))) + top(d - .0020, t, w, on) + top(d - .0085, t, w, on);
  }
  float stud(vec2 p, float r, float w) { float d = length(p), in_ = over(r - d, w); gMetal = max(gMetal, in_); return in_ * (.0011 * bump(d, r) - .0005 * bump(d, r * .38)); }
  float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  /** A bar tack: a short, thick bar of close stitches, where a seam ends or takes the strain. It lies along p.x. */
  float tack(vec2 p, float half_, float w, float on) {
    float in_ = over(-box(p, vec2(half_, .0009)), w) * on; gStitch = max(gStitch, in_ * mix(.80 + .20 * sin(p.x * 9000.), .9, smoothstep(.0002, .0006, w)));
    return in_ * .0007 * smoothstep(.0018, .0006, w);
  }
  float cut(vec3 r, vec4 i, vec4 l, float w) {
    gStitch = gSeam = gWear = gHide = gMetal = gDip = 0.;
    float s = l.x, down = i.z, low = i.w, h = 0.; bool front = l.y > 0., high = r.y > uCrotch - .012; const float B = .040;
    float band = over(B - down, w), body = 1. - band, below = max(down - B, 0.), which = (r.x > 0. ? 0. : 17.) + (front ? 0. : 31.), seat = high ? body : 0.;
    // The middle seam goes on down past the crotch to where the legs part, and run is how far along it, in under him.
    // Belt loops lie over everything else, so nothing under them is drawn.
    float loop = min(abs(abs(r.x) - (front ? .078 : .085)), front ? 1. : abs(r.x)), tab = over(.0055 - loop, w) * over(.046 - down, w) * over(down + .001, w), bare = 1. - tab;
    float mid = body * bare * over(r.y - uCrotch + .058, w), run = r.y + (front ? r.z : -r.z);
    // The band, folded and sewn along both edges, its loops, the button, and a leather patch behind.
    h += band * .0012 + seam(down - B, s, w, 1.) * .8 + top(down - .0030, s, w, bare) + top(down - B + .0030, s, w, bare);
    h += tab * .0016 + top(loop - .0036, down, w, tab) + tack(vec2(loop, down - .0445), .0050, w, tab) + tack(vec2(loop, down - .0022), .0050, w, tab); gDip = max(gDip, .5 * bump(loop - .0068, .0022) * over(.046 - down, w));
    if (front) h += stud(vec2(r.x - .001, down - .0195), .0085, w);
    else if (r.x < 0.) { vec2 p = vec2(s - .066, down - .021); float d = box(p, vec2(.029, .0165)), on = over(-d, w); gHide = on; h += on * .0011 + top(d + .0030, abs(p.x) > .0255 ? p.y : p.x, w, on); }
    if (front) {
      // The fly. His left side laps over the right, with a row along its edge. The double row curves in to land on that edge,
      // is held there by a bar tack, and from there down the two sides are felled together, right under the crotch.
      float x = r.x, end = .115; vec2 e_ = vec2(.036, .050), q_ = vec2(x, max(below - end + e_.y, 0.)) / e_; float k_ = length(q_), turn_ = atan(q_.y, max(q_.x, 1e-4));
      float d = q_.y > 0. ? (k_ - 1.) * k_ / max(length(q_ / e_), 1e-3) : x - e_.x, t = q_.y > 0. ? end - e_.y + turn_ * .043 : below, on = seat * over(x - .0024, w), felled = mid * over(below - end + .0015, w);
      h += top(d, t, w, on) + top(d + .0062, t, w, on) + tack(vec2(d + .0031, (turn_ - .80) * .043), .0048, w, on) + tack(vec2(x - .0056, below - end), .0052, w, mid);
      h += mid * .0012 * over(x, w) * exp(-max(x, 0.) / .012) * smoothstep(uCrotch - .050, uCrotch, r.y) + seam(x, run, w, mid) + top(x - .0024, run, w, mid) + top(x - .0088, run, w, felled); gDip = max(gDip, mid * .45 * exp(min(x, 0.) / .0016) * over(-x, w));
      gWear += felled * .30 * (mist(vec2(run * 150., 4.)) - .35) * exp(-abs(x - .005) / .006);
      // Scooped pockets, with the little coin pocket inside his right one, and a rivet at each end.
      vec2 e = vec2(.112, .078), q = vec2(s, below) / e; float k = length(q), g = (k - 1.) * k / max(length(q / e), 1e-3), along_ = atan(below / e.y, s / e.x) * .095, in_ = over(-g, w) * seat;
      h += seat * (.0016 * over(g, w) * exp(-max(g, 0.) / .015)) + top(g - .0030, along_, w, seat) + top(g - .0092, along_, w, seat); gDip = max(gDip, seat * .75 * exp(-max(-g, 0.) / .0035) * over(-g, w)); gWear += seat * .28 * exp(-max(g, 0.) / .0025) * over(g, w);
      if (r.x < 0.) { float c = below - .034; h += in_ * .0010 * over(c, w) + top(c - .0028, s, w, in_) + top(c - .0080, s, w, in_); gDip = max(gDip, in_ * .4 * bump(c, .0016)); }
      h += body * (stud(vec2(s - .104, below - .0065), .0042, w) + stud(vec2(s - .0150, below - .0690), .0042, w));
    } else {
      // A yoke, deepest in the middle, over two patch pockets that come to a point.
      float y = below - mix(.030, .066, clamp(s / max(l.w, .05), 0., 1.)); h += fell(y, s, w, seat);
      float m = abs(r.x) * (1. + 7. * r.x * r.x), patch_ = body * over(.30 - below, w); vec2 p = vec2(m - .092, below - .140); float half_ = .066 - .07 * (p.y + .07), d = max(max(abs(p.x) - half_, -.070 - p.y), (p.y + abs(p.x) * .42 - .088) * .92), in_ = over(-d, w) * patch_, t = abs(p.x) > half_ - .012 ? p.y : p.x;
      h += in_ * .0016 + top(d + .0028, t, w, in_) + top(d + .0088, t, w, in_) + top(p.y + .070 - .0140, p.x, w, in_); gDip = max(gDip, patch_ * .7 * exp(-max(d, 0.) / .0030) * over(d, w)); gWear += .24 * patch_ * exp(-max(-d, 0.) / .0025) * over(-d, w);
      h += fell(r.x, run, w, mid);
    }
    // Down the outside and inside of the leg, and a hem turned up twice, which twists as it is sewn.
    h += seam(l.y, r.y, w, step(s, .06) * body) + top(l.y + .0028, r.y, w, step(s, .06) * body * over(.150 - below, w)) + tack(vec2(below - .150, l.y + .0028), .0045, w, step(s, .06) * body) + fell(l.y, r.y, w, step(.09, s) * (high ? 0. : 1.));
    float turn = over(.0140 - low, w), rope = mist(vec2((s + low * 1.1) * 95. + which, low * 30.)); h += turn * (.0010 + .0011 * rope) + top(low - .0120, s, w, 1.); gSeam = max(gSeam, .6 * line(low - .0142, .0005, w)); gWear += turn * .34 * (rope - .30);
    // Creases: pulled across from between the legs, long ones down them, and shorter ones stacked behind the knee and above the feet.
    vec2 o = vec2(abs(r.x) - .012, r.y - uCrotch - .004); float away = length(o), knee = exp(-pow((r.y - uCrotch * .60) / .085, 2.)), foot = smoothstep(.26, .03, low) * smoothstep(.012, .035, low);
    float pull = mist(vec2(atan(o.y, o.x) * 5.2 + which, away * 8.)) * smoothstep(.01, .05, away) * exp(-away / .11), stack = mist(vec2(s * 9. + which, r.y * 46. + 2.2 * mist(vec2(s * 13. + which, r.y * 7.))));
    h += body * (.0060 * pull + .0110 * mist(vec2(s * 17. + which + 1.4 * mist(vec2(r.y * 9., which)), r.y * 4.)) * smoothstep(.03, .14, below) + .0100 * stack * (foot + (front ? .35 : .8) * knee));
    // Worn pale down the front of the thighs, over the seat and at the knees, and along the tops of the creases.
    float face_ = smoothstep(.35, .98, abs(l.z)), thigh = front ? smoothstep(uCrotch + .13 + .05 * mist(vec2(s * 20., 6.)), uCrotch - .15, r.y) * smoothstep(uCrotch * .12, uCrotch * .80, r.y) : .75 * exp(-pow((r.y - uCrotch - .045) / .070, 2.)) + .35 * smoothstep(uCrotch, uCrotch * .7, r.y) * smoothstep(.1, uCrotch * .5, r.y);
    gWear += body * (.46 * face_ * thigh * (.72 + .56 * mist(vec2(s * 30. + which, r.y * 9.))) + .20 * (pull * exp(-away / .10) * 1.1 + (stack - .5) * (foot + .6 * knee)));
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
  jeans: { cut: JEANS, yarn: 'denim', loose: .0010, uneven: .16, tint: .50, light: { roughness: 0.88, sheenRoughness: 0.8, specularIntensity: 0.18 }, thread: `vec2((r.x > 0. ? -1. : 1.) * (l.y > 0. ? 1. : -1.) * (l.x - .5 * l.w), r.y)`, tone: `
        // Only the long threads are dyed, and only on the outside, so the cross threads show white and rubbing brings the white out.
        vec3 white = mix(vec3(.80, .82, .82), diffuseColor.rgb, .25); base = mix(base, white, clamp(.16 * yarn.b + .42 * max(gWear, 0.) * (.75 + .5 * yarn.r), 0., .75)); base *= (1. + .5 * min(gWear, 0.)) * (1. - .55 * gDip);
        base = mix(base, vec3(.30, .135, .045) * (.85 + .3 * mist(vRest.xy * 900.)), gHide); base = mix(base, vec3(.50, .235, .055), .92 * clamp(gStitch, 0., 1.)); base = mix(base, vec3(.62, .40, .23), gMetal);` },
  skirt: { cut: SKIRT, yarn: 'plain', loose: .0007, uneven: .04, tint: .12, thread: ROUND, light: { roughness: 0.62, sheenRoughness: 0.45, specularIntensity: 0.45 } },
  tube: { cut: TUBE, yarn: 'swim', loose: .0002, uneven: .04, tint: .12, thread: ROUND, light: { roughness: 0.74, sheenRoughness: 0.5 } },
};

// Hers are made the same way. They hang closer at the top, so there is less pulling between the legs, which on paler denim shows as a star.
MAKE.denims = { ...MAKE.jeans, cut: JEANS.replace('.0060 * pull', '.0016 * pull').replace('(pull * exp(-away / .10) * 1.1', '(pull * exp(-away / .10) * .35') };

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
        base *= 1. - .55 * clamp(gSeam, 0., 1.); ${make.tone || 'base = mix(base, base * 1.35 + .008, .8 * clamp(gStitch, 0., 1.));'}
        diffuseColor.rgb = gl_FrontFacing ? base : diffuseColor.rgb * .6;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${make.yarn === 'denim' ? 'if (gl_FrontFacing) { metalnessFactor = .85 * gMetal; roughnessFactor = mix(mix(roughnessFactor, .55, gHide), .36, gMetal); }' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nif (gl_FrontFacing) ${bend}`);
  };
  return m;
}
