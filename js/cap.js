// The cap, after the owner's photo: six panels of tie-dyed cotton twill with a covered button on top, a long curved peak with six rows of
// stitching, and a growth of thorns printed over the front that runs down on to the peak. At the back is an opening, with a strap under it.
// It is one drawn shape, worked out from the head it sits on, so it fits either of them and goes wherever the head does.
import * as THREE from 'three';
import { vertexNormals } from './cloth/smooth.js';
import { Ink } from './ink.js';
import { digest, once } from './kept.js';
import { Extra, material, sin, cos, abs, min, max, hypot, sqrt, atan2, exp, sign, PI, TAU, clamp, mix, step, unit, cross, sub, add } from './shoes.js';

const BROW = 0.062, NAPE = 0.106; // how far below the top of the head the edge sits, in front and behind
const ROOM = 0.0068, TALL = 0.018; // how far off the skin it is, which leaves room for the ski mask, and how far the crown stands above the head
const ACROSS = 18, UP = 40, PEAK = 72, OUT = 18, WING = 1.12; // points across a panel, up it, across the peak and out along it, and how far round the peak is sewn on
const LONG = 0.070, THICK = 0.0034, GAP = { half: 0.036, high: 0.034, low: 0.018 }; // the peak, and the opening at the back

/** The three it comes in. `color` is what a look is saved with, and `dye` goes from the deepest of the dyes to the palest. */
export const WAYS = {
  'Ultraviolet': { color: '#c264b2', dye: ['#4f3a9c', '#c264b2', '#f0c0e6'], print: '#15181b', thread: '#3d2a8c' },
  'Acid': { color: '#a4cf2e', dye: ['#12564a', '#a4cf2e', '#eef7a6'], print: '#101512', thread: '#0f4a40' },
  'Ash': { color: '#5c6068', dye: ['#16171a', '#5c6068', '#c9cbd0'], print: '#eeece4', thread: '#d5d4ce' },
};
const wayOf = (color) => Object.values(WAYS).find((w) => w.color === color) || WAYS.Ultraviolet;

// --- The print -------------------------------------------------------------------------

// One side of it, in the photo's own numbers: the middle seam is at 370 and the edge of the crown at 665. The other side is its mirror.
// Each limb is how wide it gets, then the places it goes through, from its root to its tip.
const MIDDLE = 370, EDGE = 665, PER = 3750, HEAD = 0.0885, AT = [232, 408], FINE = 0.71, SIZE = 1024;
const LIMBS = [
  // The heart of it, and the long drip down on to the peak.
  [22, 176, 268, 172, 300, 190, 345, 212, 392], [20, 206, 384, 216, 440, 226, 500, 248, 570, 272, 632, 284, 690, 316, 731], [17, 292, 222, 284, 280, 258, 330, 224, 372, 196, 412], [17, 180, 292, 226, 262, 262, 230, 292, 214],
  // Horns at the top.
  [15, 288, 218, 296, 184, 316, 146, 325, 94], [13, 290, 220, 316, 196, 356, 172], [14, 256, 232, 240, 196, 246, 170, 238, 140], [14, 200, 268, 184, 226, 188, 180, 222, 130, 280, 98], [13, 186, 224, 160, 186, 162, 146, 178, 104], [12, 176, 206, 206, 184, 236, 180, 262, 158],
  // Out round the side.
  [14, 176, 280, 146, 246, 116, 236, 84, 232], [13, 128, 238, 104, 204, 122, 158, 158, 118], [12, 100, 226, 84, 250, 86, 286, 98, 314], [12, 150, 250, 146, 214, 128, 188, 96, 190], [11, 160, 262, 130, 270, 112, 256],
  // Down the outside.
  [16, 176, 298, 140, 334, 122, 380, 124, 424], [15, 206, 404, 168, 412, 138, 430, 104, 428], [16, 130, 426, 152, 466, 180, 494, 190, 540, 199, 582], [12, 176, 420, 164, 456, 176, 496, 166, 520], [11, 148, 452, 134, 470, 130, 490], [11, 188, 536, 182, 562, 164, 577],
  // The web in the middle.
  [14, 280, 286, 312, 306, 344, 300, 372, 284], [13, 330, 304, 352, 276, 348, 236], [12, 352, 288, 372, 306, 402, 322], [14, 326, 308, 326, 352, 350, 392, 364, 432, 360, 500, 330, 585], [12, 262, 324, 268, 368, 294, 408, 318, 432, 302, 470], [11, 246, 344, 238, 388, 256, 424, 282, 440],
  [12, 214, 398, 244, 382, 276, 392, 304, 374, 334, 358], [10, 358, 430, 378, 440, 396, 416], [12, 194, 330, 226, 330, 256, 312], [10, 222, 262, 220, 300, 236, 332],
  // Hooks.
  [15, 222, 470, 236, 512, 262, 542, 306, 555], [11, 226, 486, 246, 470, 252, 488], [10, 212, 428, 236, 428, 248, 440], [10, 356, 498, 344, 474, 326, 470],
];
/** How much print there is at each place, for one side. */
function* design() {
  const ink = new Ink(23), to = (x, y) => [(x - AT[0]) * FINE, (y - AT[1]) * FINE];
  for (const [w, ...xy] of LIMBS) { const pts = []; for (let i = 0; i < xy.length; i += 2) pts.push(to(xy[i], xy[i + 1])); ink.path(pts, w * FINE * 1.12, { web: 11, lean: 0.12, root: 0.85, big: 0.9 }); yield; }
  const px = ink.draw(SIZE, { rough: 0.5 }), d = (px.getContext ? px.getContext('2d').getImageData(0, 0, SIZE, SIZE) : px).data, out = new Uint8Array(SIZE * SIZE); for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3]; return out;
}
let art; // the same for hers and his

// --- The cloth --------------------------------------------------------------------------

// `l` is where a spot is on its own panel, across and up from the edge, how far it is from the panel's seam (or on the peak, from its outer
// edge), and how far from the opening. `vSheet` is where that is on the whole cap laid flat, across from the middle and up, and which part it is:
// 0 the crown, 1 the peak, 2 underneath it, 3 the band inside, 4 the buckle, 5 the tape round the opening. Last is how far round the head it is.
const TWILL = `
  void sew(float d, float t, float w, inout float h) {
    float near = 1. - smoothstep(.0006, .0020, w), dash = mix(smoothstep(.46, .34, abs(fract(t / .0034) - .5)), .75, 1. - near);
    gRub = max(gRub, line(d, .00042, w) * dash); h += near * (.00030 * dash * exp(-d * d / 2.5e-7) - .00050 * exp(-d * d / 2.2e-6));
  }
  float relief(vec4 l, float w) {
    float part = floor(vSheet.z + .5), near = 1. - smoothstep(.00025, .0011, w), h = 0.; if (part > 3.5) return part > 4.5 ? .0002 * near * mist(l.xy * 1800.) : 0.;
    float rib = abs(fract((l.x * .80 + l.y) / .00125 + .16 * mist(l.xy * 420.)) - .5) * 2., ply = abs(fract((l.x - l.y * .5) / .00090) - .5) * 2.;
    gLine = near * (.30 * smoothstep(.55, 1., rib) + .08 * ply); h += near * .00013 * (1. - rib * rib) * (.8 + .2 * ply) + .00035 * mist(l.xy * 60.) + .00012 * mist(l.xy * 210.);
    if (part < .5) {
      h -= .0010 * exp(-l.z * l.z / 1.1e-6); sew(l.z - .0042, l.y, w, h); sew(l.y - .0065, vSheet.x, w, h);
      if (l.w < .02) { sew(l.w - .0052, l.x + l.y, w, h); h -= .0006 * exp(-pow(l.w / .0016, 2.)); }
      float e = length(vec2(l.x, l.y - .112)); if (e < .008) { gRub = max(gRub, smoothstep(.0047 + w, .0047, e) * smoothstep(.0011, .0011 + w, e)); h += .0007 * exp(-pow((e - .0030) / .0012, 2.)) + near * .00012 * sin(atan(l.y - .112, l.x) * 34.) * step(.0012, e); gLine = max(gLine * step(.0047, e), 1.6 * smoothstep(.0013 + w, .0013, e)); }
    } else if (part < 2.5) { float k = clamp(floor((l.z - .0068) / .0072 + .5), 0., 5.); sew(l.z - .0068 - k * .0072, abs(l.x) + l.y, w, h); }
    return h;
  }`;
const PAINT = `#include <metalnessmap_fragment>
  { float part = floor(vSheet.z + .5); vec2 s = vSheet.xy;
    // Tied up and dipped: the dyes run into one another in long swirls, with hard edges here and streaks there.
    vec2 q = s * 36. + uSeed, a = vec2(mist(q * .55), mist(q * .55 + 31.)) - .5, b = q + 3.4 * a, c = b + 1.7 * (vec2(mist(b * 1.15 + 9.), mist(b * 1.15 + 47.)) - .5);
    float n = mist(vec2(c.x * 1.15 + c.y * .55, c.y * .62 - c.x * .2)), m = mist(c * vec2(.9, .6) + 80.), streak = mist(vec2(c.x * 7. + c.y * 3., c.y * 2.2)) - .5, bleed = mist(s * 700.) - .5;
    n += .13 * streak + .035 * bleed; m += .20 * streak + .04 * bleed;
    vec3 dyed = mix(uMid, uPale, smoothstep(.42, .74, m)); dyed = mix(dyed, mix(uDeep, uMid, .30), .55 * smoothstep(.38, .50, n)); dyed = mix(dyed, uDeep, .92 * smoothstep(.50, .61, n));
    // Printed on one side and again as its mirror, and a smaller growth round the side.
    float u = abs(s.x), r = min(u / ${HEAD}, 1.5); vec2 p = vec2(${MIDDLE}. - ${(HEAD * PER).toFixed(2)} * sin(r), ${EDGE}. - s.y * ${(PER * 1.09).toFixed(1)}), o = vec2(${AT[0]}. + (vSheet.w - 1.70) * u / max(vSheet.w, .1) * ${(PER * 1.12).toFixed(1)}, ${EDGE - 40}. - s.y * ${(PER * 1.12).toFixed(1)});
    vec2 P = ((p - vec2(${AT})) * ${FINE * 0.94} + 256.) / 512., O = ((o - vec2(${AT})) * ${FINE * 0.94} + 256.) / 512.;
    float ink = 0.; if (part < 1.5) { ink = texture2D(uArt, P).r * step(0., P.x) * step(P.x, 1.) * step(0., P.y) * step(P.y, 1.) * step(r, 1.45) * step(vSheet.w, 1.36); ink = max(ink, texture2D(uArt, O).r * step(0., O.x) * step(O.x, 1.) * step(0., O.y) * step(O.y, 1.) * step(abs(vSheet.w - 1.70), .74) * step(part, .5) * step(.012, vLay.w)); }
    float close = 1. - smoothstep(.0003, .0012, w); ink *= 1. - close * .10 * smoothstep(.62, .95, mist(s * 1500.)) - close * .25 * gLine;
    if (part > 4.5) dyed = uThread; else if (part > 2.5) dyed = mix(uDeep, uMid, .15);
    dyed = mix(dyed, uPrint, ink * .95); dyed = mix(dyed, uThread, gRub);
    diffuseColor.rgb *= dyed; roughnessFactor = mix(roughnessFactor, .62, ink);
    if (part > 3.5 && part < 4.5) { diffuseColor.rgb = vec3(.62, .60, .58); roughnessFactor = .32; metalnessFactor = .95; } }`;
function twill() {
  const m = material({ relief: TWILL, rub: 0, clip: 'if (vSheet.z < .5 && vLay.w < 0.) discard;', roughness: 0.92, specularIntensity: 0.22, sheen: 0.25, sheenRoughness: 0.8 }), base = m.onBeforeCompile, key = m.customProgramCacheKey(), c = () => ({ value: new THREE.Color() });
  const own = (m.userData.own = { uArt: { value: art }, uDeep: c(), uMid: c(), uPale: c(), uPrint: c(), uThread: c(), uSeed: { value: new THREE.Vector2(3.1, 11.7) } }); m.customProgramCacheKey = () => `cap-${key}`;
  m.onBeforeCompile = (s) => {
    base(s); Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 aSheet; varying vec4 vSheet;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheet = aSheet;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying vec4 vSheet; uniform sampler2D uArt; uniform vec3 uDeep, uMid, uPale, uPrint, uThread; uniform vec2 uSeed;\n#include <common>').replace('#include <metalnessmap_fragment>', PAINT);
  };
  return m;
}

// --- The shape --------------------------------------------------------------------------

export class Cap extends Extra {
  *build() {
    const P = this.figure.rest; let top = 0; for (let v = 1; v < P.length; v += 3) top = max(top, P[v]);
    this.head = []; this.crown = 0; for (let v = 0; v < P.length / 3; v++) { if (P[v * 3 + 1] > top - 0.15) this.head.push(v); if (P[v * 3 + 1] > P[this.crown * 3 + 1]) this.crown = v; }
    if (!art) { const d = yield* once('cap design', ['cap.js', 'ink.js'], design); art = new THREE.DataTexture(d, SIZE, SIZE, THREE.RedFormat); art.magFilter = THREE.LinearFilter; art.minFilter = THREE.LinearMipmapLinearFilter; art.generateMipmaps = true; art.anisotropy = 8; art.needsUpdate = true; } yield;
    const { pos, lay, sheet, shade, idx, same } = this.form(this.measure(), true), n = pos.length / 3, g = new THREE.BufferGeometry(); this.n = n; this.idx = Uint32Array.from(idx); this.same = same;
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLay', new THREE.Float32BufferAttribute(lay, 4)); g.setAttribute('aSheet', new THREE.Float32BufferAttribute(sheet, 4)); g.setAttribute('aOpen', new THREE.Float32BufferAttribute(shade, 1)); g.setIndex(new THREE.BufferAttribute(this.idx, 1));
    this.mesh = new THREE.Mesh(g, twill()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.group.add(this.mesh);
    this.stood = new Float32Array(n * 3); this.faces = new Float32Array(n * 3);
  }

  /** The size of the head where the cap sits: its edge lies in a plane, higher in front than behind, and `R` is how far out it is each way round. */
  measure() {
    const { posed: P, top } = this.figure.body, { head } = this; let zf = -9, zb = 9; for (const v of head) { const y = top - P[v * 3 + 1], z = P[v * 3 + 2]; if (abs(y - BROW) < 0.006) zf = max(zf, z); if (abs(y - NAPE) < 0.006) zb = min(zb, z); }
    const dy = NAPE - BROW, dz = zf - zb, l = hypot(dy, dz), f = [dy / l, dz / l], u = [dz / l, -dy / l], C = [top - (BROW + NAPE) / 2, (zf + zb) / 2], k = l / 0.187; // `f` is forwards along the edge and `u` up from it, each in y and z
    const S = 36, wide = new Float64Array(S + 1), spots = []; let high = 0;
    for (const v of head) { const x = P[v * 3], y = P[v * 3 + 1] - C[0], z = P[v * 3 + 2] - C[1], h = y * u[0] + z * u[1], w = y * f[0] + z * f[1], r = hypot(x, w), a = abs(atan2(x, w)); if (h < -0.006) continue; high = max(high, h); spots.push([a, h, r]); if (h < 0.012) { const i = Math.round((a / PI) * S); wide[i] = max(wide[i], r); } }
    for (let i = 0; i <= S; i++) if (!wide[i]) wide[i] = wide[max(0, i - 1)] || l / 2;
    // Evened out, then let out until it clears the skin all the way round.
    let R = wide.slice(); for (let q = 0; q < 14; q++) R = R.map((v, i) => (R[abs(i - 1)] + 2 * v + R[i < S ? i + 1 : S - 1]) / 4); const more = max(...wide.map((v, i) => v - R[i])); R = R.map((v) => v + more * 0.7 + ROOM);
    const M = { C, u, f, k, H: high + TALL, R: (a) => { const q = clamp(abs(a) / PI, 0, 1) * S, i = min(S - 1, q | 0); return mix(R[i], R[i + 1], step(0, 1, q - i) * 0.3 + (q - i) * 0.7); }, box: (a) => { const c = cos(a); return c > 0 ? mix(2.25, 2.55, c * c) : mix(2.25, 2.15, c * c); } };
    for (let q = 0; q < 24 && spots.some(([a, h, r]) => h > 0.02 && ((r + ROOM) / M.R(a)) ** M.box(a) + ((h + ROOM) / M.H) ** M.box(a) > 1); q++) M.H += 0.0015;
    return M;
  }

  /** Every point of it, and when it is first made, what each is part of and how they join up. */
  form(M, whole = false) {
    const { C, u, f, k, R, H, box } = M, pos = [], lay = [], sheet = [], shade = [], idx = [], same = [];
    const spot = (r, a, h) => { const w = r * cos(a); return [r * sin(a), C[0] + h * u[0] + w * f[0], C[1] + h * u[1] + w * f[1]]; }, flat = (x, w, h) => [x, C[0] + h * u[0] + w * f[0], C[1] + h * u[1] + w * f[1]];
    const put = (p, l, s, o = 1) => { pos.push(...p); if (whole) { lay.push(...l); sheet.push(...s, ...(s.length < 4 ? [0] : [])); shade.push(o); } return pos.length / 3 - 1; };
    const skin = (rows, loop = false, flip = false) => { if (whole) for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + (loop ? 0 : 1) < rows[j].length; i++) { const A = rows[j], B = rows[j + 1], q = (i + 1) % A.length, [a, b, c, d] = [A[i], A[q], B[i], B[q]]; idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); } };
    // The outline of the crown each way round: nearly upright from the edge, then over to the button. Each panel fills out a little between its seams.
    const side = (a) => { const r0 = R(a), n = 2 / box(a), out = []; let y = 0; for (let j = 0; j <= UP; j++) { const t = (j / UP) * PI / 2, r = r0 * max(cos(t), 0) ** n, h = H * sin(t) ** n; if (j) y += hypot(r - out[j - 1].r, h - out[j - 1].h); out.push({ r, h, y }); } return out; };
    const edge = [];
    for (let p = -3; p < 3; p++) {
      const cols = Array.from({ length: ACROSS + 1 }, (_, i) => { const a = ((p + i / ACROSS) * PI) / 3, S = side(a), full = sin((PI * i) / ACROSS); return { a, S, full }; }), mid = ((p + 0.5) * PI) / 3;
      const row = (fn) => cols.map(fn), off = (b, y) => max((hypot(b / GAP.half, (y - GAP.low) / GAP.high) - 1) * GAP.high, GAP.low - y);
      const rows = Array.from({ length: UP + 1 }, (_, j) => row(({ a, S, full }) => { const { r, h, y } = S[j], bulge = 0.0016 * full * sin((j / UP) * PI), X = a * r; return put(spot(r + bulge, a, h + bulge * 0.5), [(a - mid) * r, y, (PI / 6 - abs(a - mid)) * r, off((PI - abs(a)) * r, y)], [X, y, 0, abs(a)], 1); }));
      // Turned under at the edge, with the band inside.
      const under = [[0, 0, 1], [-0.0006, -0.0013, 0.9], [-0.0020, -0.0018, 0.7], [-0.0034, -0.0010, 0.5], [-0.0046, 0.0020, 0.35], [-0.0050, 0.0150, 0.2]].map(([d, h, o]) => row(({ a }) => put(spot(R(a) + d, a, h), [a * R(a), h, 1, 9], [a * R(a), h, 3], o)));
      skin(rows, false, false); skin(under, false, true); if (p > -3) for (let j = 0; j <= UP; j++) same.push([edge[p + 2][j], rows[j][0]]); edge.push(rows.map((r) => r.at(-1))); if (p === 2) for (let j = 0; j <= UP; j++) same.push([edge[5][j], this.first?.[j] ?? 0]); if (p === -3) this.first = rows.map((r) => r[0]);
    }
    // The button.
    { const rows = [[0.0092, -0.0022], [0.0090, 0.0006], [0.0078, 0.0028], [0.0054, 0.0042], [0.0026, 0.0048], [0, 0.0050]].map(([r, h]) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return put(spot(r * k, a, H + h), [r * sin(a), r * cos(a) + 0.03, 1, 9], [r * sin(a) + 0.02, 0.15 + r * cos(a), 0], h < 0 ? 0.6 : 1); })); skin(rows, true); }
    // The peak: sewn on round the front, longest in the middle, bent down at either side and tipping down a little as it goes out.
    const zs = R(WING) * cos(WING), xs = R(WING) * sin(WING), far = R(0) + LONG * k - zs, soft = 2 / 2.7, rim = (t) => { const q = t * PI / 2, s = abs(sin(q)), c = max(cos(q), 0); return [sign(t) * (xs * s ** soft + 0.0055 * k * sin(2 * abs(q))), zs + far * c ** soft]; };
    const outer = Array.from({ length: 33 }, (_, i) => i / 32 * 2 - 1).filter((t) => abs(t) > 0.5); this.wings = [];
    const line = Array.from({ length: 241 }, (_, i) => rim(i / 120 - 1)), gap = (x, w) => { let best = 9; for (let i = 0; i < 240; i++) { const [a, b] = line[i], [c, d] = line[i + 1], ex = c - a, ey = d - b, q = clamp(((x - a) * ex + (w - b) * ey) / (ex * ex + ey * ey || 1)); best = min(best, hypot(x - a - ex * q, w - b - ey * q)); } return best; };
    const plan = (t, v) => { const s = sign(t) * abs(t) ** 0.8, a = t * WING, r = R(a) - 0.0030, p = [r * sin(a), r * cos(a)], [x, w] = rim(s), X = mix(p[0], x, v), Z = mix(p[1], w, v), d = hypot(X - p[0], Z - p[1]); return { X, Z, d, a, h: -0.0012 - d * 0.36 - 1.5 * d * d - 3.6 * X * X * step(0, 0.055 * k, d) }; };
    const cols = Array.from({ length: PEAK + 1 }, (_, i) => (i / PEAK) * 2 - 1), sew = [], deck = (low) => Array.from({ length: OUT + 1 }, (_, j) => cols.map((t, i) => { const { X, Z, d, a, h } = plan(t, j / OUT); const g = whole ? (sew[j * (PEAK + 1) + i] ??= gap(X, Z)) : 0; return put(flat(X, Z, h - (low ? THICK : 0)), [X, -d, g, 9], [mix(a * R(a), X, j / OUT), -d, low ? 2 : 1], low ? mix(0.45, 0.85, j / OUT) : mix(0.72, 1, step(0, 0.018, d))); }));
    for (const t of outer) for (const v of [0.6, 1]) for (const dn of [0.012, 0, -0.014]) { const { X, Z, h } = plan(t, v); this.wings.push([flat(X, Z, h + dn), unit([sign(t), 0, 0.12])]); } // the sides of it, which a hood has to go round
    skin(deck(false), false, true); skin(deck(true)); // above and below, and round the edge
    skin([[0, 0], [0.0009, 0.0005], [0.0015, 0.0017], [0.0009, 0.0029], [0, THICK]].map(([o, dn]) => cols.map((t) => { const { X, Z, d, h } = plan(t, 1), q = unit([X, 0, max(Z - zs, 0) * 1.1]); return put(flat(X + q[0] * o, Z + q[2] * o, h - dn), [X, -d, 0, 9], [X, -d, 1], 0.95); })), false, true);
    // The tape round the opening, and the buckle on the strap.
    const back = (b, y) => { let a = PI; for (let q = 0; q < 3; q++) { const S = side(a); let j = 0; while (j < UP - 1 && S[j + 1].y < y) j++; const t = clamp((y - S[j].y) / (S[j + 1].y - S[j].y)), r = mix(S[j].r, S[j + 1].r, t); if (q === 2) return { r, h: mix(S[j].h, S[j + 1].h, t), a }; a = PI - b / r; } };
    const tube = (pts, r, kind, loop) => { const n = pts.length; skin(pts.map((p, i) => { const T = unit(sub(pts[loop ? (i + 1) % n : min(n - 1, i + 1)], pts[loop ? (i + n - 1) % n : max(0, i - 1)])), out = unit([p[0], 0, p[2] - C[1]]), s = unit(cross(T, out)), o = cross(s, T); return Array.from({ length: 8 }, (_, c) => { const q = (c / 8) * TAU; return put(add(add(p, s, cos(q) * r), o, sin(q) * r), [c * 0.001, i * 0.002, 1, 9], [0.02, 0.02, kind], sin(q) < -0.5 ? 0.5 : 1); }); }).concat(loop ? [[]] : []).filter((r) => r.length), true); if (loop && whole) { const m = pos.length / 3 - 8, a = m - (n - 1) * 8; for (let c = 0; c < 8; c++) { const d = (c + 1) % 8; idx.push(m + c, m + d, a + c, m + d, a + d, a + c); } } };
    const place = (b, y, o) => { const { r, h, a } = back(b, y); return spot(r + o, a, h); };
    tube(Array.from({ length: 41 }, (_, i) => { const q = (i / 40) * PI; return place(GAP.half * cos(q), GAP.low + GAP.high * sin(q), -0.0002); }), 0.0014, 5); tube(Array.from({ length: 25 }, (_, i) => place(GAP.half * (1 - i / 12), GAP.low, -0.0002)), 0.0012, 5);
    tube([[0.010, 0.0005], [0.010, 0.0095], [0.010, 0.0185], [0.0165, 0.0190], [0.023, 0.0185], [0.023, 0.0095], [0.023, 0.0005], [0.0165, 0]].map(([b, y]) => place(b, y, 0.0014)), 0.0011, 4, true);
    return { pos, lay, sheet, shade, idx, same };
  }

  fit() {
    if (!this.on) return;
    const M = (this.sits = this.measure()), { stood, faces: N } = this; stood.set(this.form(M).pos); vertexNormals(stood, this.idx, N);
    // Seams are only a soft dent, so the light goes over most of the way from one panel to the next.
    for (const [a, b] of this.same) for (let c = 0; c < 3; c++) { const x = N[a * 3 + c], y = N[b * 3 + c], m = (x + y) / 2; N[a * 3 + c] = mix(x, m, 0.8); N[b * 3 + c] = mix(y, m, 0.8); }
    this.figure.redraw();
  }
  /** How far above the edge of the cap a place is, for what goes in under it. */
  above(y, z) { const { C, u } = this.sits; return (y - C[0]) * u[0] + (z - C[1]) * u[1]; }
  /** The outside of the crown and the sides of the peak, for a hood to rest on: places and the way each faces. */
  dome() { const P = [], N = [], each = ACROSS + 1, panel = each * (UP + 1 + 6); for (let p = 0; p < 6; p++) for (let j = 0; j < UP; j += 2) for (let i = 0; i < ACROSS; i += 3) { const v = (p * panel + j * each + i) * 3; for (let c = 0; c < 3; c++) { P.push(this.stood[v + c]); N.push(this.faces[v + c]); } } for (const [p, n] of this.wings) { P.push(...p); N.push(...n); } return { P, N }; }

  wear(color) {
    const was = this.on; super.wear(color); if (this.on === was) return;
    const { figure } = this; if (this.on) figure.hat = this; else if (figure.hat === this) figure.hat = null; for (const f of figure.followers) f.hatted?.();
  }
  bend(poser) {
    if (!this.on) return;
    const { position, normal } = this.mesh.geometry.attributes, { stood, faces } = this;
    if (!poser.on) { position.array.set(stood); normal.array.set(faces); } else for (let i = 0; i < this.n; i++) poser.carry(poser.turns, this.crown * 8, stood, i * 3, position.array, i * 3, faces, normal.array);
    position.needsUpdate = normal.needsUpdate = true;
  }
  paint(color) { const { dye, print, thread } = wayOf(color), o = this.mesh.material.userData.own; ['uDeep', 'uMid', 'uPale'].forEach((k, i) => o[k].value.set(dye[i])); o.uPrint.value.set(print); o.uThread.value.set(thread); }
  pieces() { return this.on ? [this.mesh] : []; }
}
