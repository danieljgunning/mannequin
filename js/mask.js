// The ski mask, after the owner's photo: black knit cut as two flat sides, sewn together over the crown and under the chin with the
// raw edges outwards, white overlocking round every edge, and a growth of white blades airbrushed across each side.
// It is a net laid once over the head: each point keeps the place on the skin it was found from, so it fits either of them.
import * as THREE from 'three';
import { vertexNormals } from './cloth/smooth.js';
import { dye } from './skin.js';
import { digest, once } from './kept.js';
import { Extra, material, sin, cos, abs, min, max, hypot, exp, PI, TAU, clamp, mix, step, cross, unit } from './shoes.js';

const ROUND = 240, LOW = 72, HIGH = 60, W = ROUND + 1, N = W * (LOW + HIGH + 1); // points round, below the eyes, and from there to the crown
const EYES = 0.100, HEM = 0.170; // how far the eyes are below the top of the head, and the hem below them
const ARC = 0.0923, WIDE = 0.098; // the size of the head: half of one flat side over a quarter turn, and from the middle to the face
const THICK = 0.0034, PX = 0.0005; // how far off the skin it lies, and the size of one of the photo's dots
const SLOT = { half: 0.066, low: -0.027, high: 0.019, round: 0.0205 };
const STITCH = 0.0021, FIN = 0.0060;
const noise = (i) => { const v = sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const wander = (x) => { const i = Math.floor(x), f = x - i; return mix(noise(i), noise(i + 1), f * f * (3 - 2 * f)) * 2 - 1; };

// --- The design ----------------------------------------------------------------------

// Every blade is a line in the photo's own numbers, with how wide it gets and how far along that is. They run together into one growth,
// webbed where they meet, and the slivers are then cut out of it: it is those that lace it together, so they matter as much.
const BLADES = [
  // Up over the crown and round the back.
  [17, .5, 122, 292, 132, 250, 150, 220, 174, 199], [36, .36, 174, 199, 158, 250, 184, 308, 252, 346], [22, .35, 186, 236, 188, 284, 218, 322, 262, 346],
  [30, .6, 172, 134, 199, 162, 208, 214, 218, 262, 250, 312], [16, .5, 200, 166, 218, 180, 230, 198], [17, .5, 251, 114, 234, 156, 236, 206, 268, 244], [17, .5, 220, 216, 244, 238, 274, 222],
  [22, .55, 152, 302, 190, 338, 238, 364, 300, 378], [13, .6, 130, 388, 172, 367, 222, 371, 276, 384], [20, .6, 196, 408, 240, 388, 284, 368, 324, 356],
  [34, .55, 333, 184, 290, 226, 254, 262, 236, 300, 262, 346], [13, .6, 284, 256, 282, 238, 292, 218], [26, .5, 214, 250, 250, 262, 300, 246, 330, 254],
  // Round the corner of the eye.
  [30, .5, 220, 352, 262, 344, 308, 352, 350, 380], [28, .5, 234, 312, 280, 276, 330, 252, 388, 240, 440, 252], [20, .45, 428, 206, 376, 218, 330, 244, 290, 292],
  [24, .4, 386, 236, 436, 240, 462, 256, 478, 282], [26, .5, 420, 246, 446, 268, 470, 284], [40, .5, 372, 244, 352, 296, 358, 344, 384, 388], [34, .5, 446, 252, 402, 268, 384, 306, 392, 346, 408, 380],
  [26, .4, 472, 282, 430, 290, 398, 316, 370, 352], [26, .45, 256, 286, 272, 322, 306, 362], [22, .4, 280, 270, 296, 310, 340, 318], [28, .5, 290, 288, 336, 292, 362, 340], [22, .5, 304, 326, 334, 340, 366, 380],
  // The long fangs behind the jaw.
  [20, .55, 222, 428, 256, 398, 300, 386, 362, 396], [30, .3, 298, 380, 324, 416, 308, 452, 276, 476], [36, .4, 386, 384, 344, 424, 312, 458, 282, 512], [22, .35, 340, 436, 340, 476, 362, 512], [30, .5, 318, 356, 336, 390, 352, 420],
  // Forwards along the jaw.
  [28, .45, 330, 376, 372, 396, 420, 384, 478, 382], [46, .45, 334, 436, 386, 426, 446, 402, 510, 388], [32, .45, 340, 464, 404, 456, 462, 436, 544, 456], [22, .5, 448, 432, 476, 412, 508, 422, 538, 452],
  [16, .5, 544, 388, 540, 416, 528, 450], [18, .5, 506, 396, 520, 420, 534, 454],
  [17, .35, 352, 471, 382, 480, 380, 510, 377, 550], [28, .35, 392, 446, 398, 496, 430, 552], [30, .35, 418, 448, 424, 516, 460, 580], [26, .35, 442, 442, 450, 502, 478, 560],
  [28, .45, 448, 442, 470, 484, 528, 504], [22, .45, 506, 440, 480, 460, 470, 490], [24, .5, 508, 446, 524, 490, 528, 546], [16, .5, 458, 516, 484, 508, 514, 514], [40, .42, 482, 482, 490, 544, 530, 620],
];
const SLIVERS = [
  [15, .5, 208, 186, 212, 222, 226, 248], [8, .5, 186, 262, 212, 308, 256, 336], [8, .5, 172, 212, 172, 258, 190, 300], [7, .5, 198, 318, 226, 344, 268, 362], [6, .5, 238, 194, 240, 214, 258, 236],
  [15, .45, 268, 258, 246, 274, 232, 296], [7, .5, 240, 300, 284, 270, 328, 250], [7, .45, 296, 288, 344, 262, 392, 247, 434, 254], [10, .6, 304, 286, 336, 272, 358, 272], [12, .6, 300, 292, 336, 294, 344, 316],
  [8, .5, 256, 292, 264, 314, 276, 334], [15, .45, 281, 288, 288, 316, 300, 344], [14, .5, 246, 352, 272, 348, 298, 358], [16, .5, 300, 348, 320, 354, 342, 360], [9, .5, 428, 256, 388, 274, 376, 312], [11, .5, 388, 302, 384, 318, 372, 332],
  [7, .5, 366, 258, 358, 302, 372, 354], [7, .5, 346, 346, 354, 372, 372, 390], [6, .5, 410, 300, 392, 320, 384, 346], [11, .5, 384, 344, 380, 356, 378, 372], [10, .5, 352, 238, 366, 224, 384, 220], [8, .5, 444, 256, 452, 268, 468, 276], [6, .5, 422, 262, 428, 270, 426, 282],
  [6, .5, 268, 392, 306, 380, 350, 402], [14, .5, 312, 392, 330, 412, 318, 440], [6, .5, 346, 432, 326, 452, 306, 482],
  [11, .45, 358, 428, 380, 410, 406, 401], [11, .6, 402, 418, 416, 408, 424, 400], [6, .5, 344, 438, 402, 438, 462, 416], [8, .5, 346, 472, 408, 458, 452, 440, 510, 444], [6, .5, 372, 394, 400, 392, 436, 386],
  [9, .5, 412, 450, 414, 494, 432, 546], [13, .5, 424, 462, 426, 480, 430, 498], [8, .5, 436, 512, 442, 536, 456, 562], [6, .5, 444, 454, 456, 500, 472, 540], [15, .4, 470, 446, 492, 446, 506, 452], [6, .5, 460, 470, 482, 490, 508, 500],
  [13, .55, 512, 462, 506, 482, 512, 502], [14, .5, 500, 516, 506, 546, 520, 584], [9, .5, 462, 424, 484, 426, 514, 440], [6, .5, 516, 412, 524, 426, 530, 442],
];
// Where the airbrush has drifted: middle, size, strength.
const DRIFT = [[156, 226, 56, .20], [262, 560, 52, .27], [200, 160, 46, .11], [440, 218, 44, .15], [350, 520, 56, .12], [180, 336, 52, .11]];
const SIDE = 1024, FROM = [70, 86], SPAN = 560; // the part of the photo the picture covers

/** The design for one side, as how much white there is at each place. */
function* design() {
  const c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d', { willReadFrequently: true }), k = SIDE / SPAN;
  g.lineJoin = 'miter'; g.miterLimit = 3;
  const n = SIDE * SIDE, draw = (list) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, SIDE, SIDE); g.setTransform(k, 0, 0, k, -FROM[0] * k, -FROM[1] * k); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.9;
    for (const [w, at, ...xy] of list) {
      const pts = []; for (let i = 0; i < xy.length; i += 2) pts.push(new THREE.Vector2(xy[i], xy[i + 1]));
      const line = new THREE.SplineCurve(pts).getSpacedPoints(40), L = [], R = [], e = Math.log(0.5) / Math.log(at);
      line.forEach((p, i) => { const a = line[max(0, i - 1)], b = line[min(40, i + 1)], l = hypot(b.x - a.x, b.y - a.y) || 1, half = (w / 2) * sin(PI * (i / 40) ** e) ** 1.35; L.push([p.x - ((b.y - a.y) / l) * half, p.y + ((b.x - a.x) / l) * half]); R.unshift([p.x + ((b.y - a.y) / l) * half, p.y - ((b.x - a.x) / l) * half]); });
      g.beginPath(); for (const p of [...L, ...R]) g.lineTo(...p); g.closePath(); g.fill(); g.stroke();
    }
    const px = g.getImageData(0, 0, SIDE, SIDE).data, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = px[i * 4] / 255; return a;
  };
  const blur = function* (from, r) {
    let a = from; for (let pass = 0; pass < 4; pass++, yield) { const b = new Float32Array(n), across = pass % 2, one = across ? SIDE : 1, line = across ? 1 : SIDE;
      for (let j = 0; j < SIDE; j++) { let sum = 0; const o = j * line; for (let i = -r; i < SIDE; i++) { if (i + r < SIDE) sum += a[o + (i + r) * one]; if (i - r > 0) sum -= a[o + (i - r - 1) * one]; if (i >= 0) b[o + i * one] = sum / (2 * r + 1); } } a = b; }
    return a;
  };
  // Webbed: where two blades meet at a narrow angle, the corner fills in.
  const flat = draw(BLADES), web = yield* blur(flat, 4), gaps = draw(SLIVERS); yield; for (let i = 0; i < n; i++) flat[i] = max(flat[i], step(0.54, 0.62, web[i])) * (1 - gaps[i]);
  // Sprayed, so the edges are soft, and whiter there than in the middle. Beyond them it fades away as a mist.
  const soft = yield* blur(flat, 2), wide = yield* blur(flat, 6), mist = yield* blur(flat, 24), out = new Uint8Array(n);
  const row = (y) => { for (let x = 0, i = y * SIDE; x < SIDE; x++, i++) {
    let far = 0; for (const [a, b, r, s] of DRIFT) { const d = ((x / k + FROM[0] - a) ** 2 + (y / k + FROM[1] - b) ** 2) / (r * r); if (d < 5) far += s * exp(-d); }
    const v = soft[i] * (0.58 + 1.05 * (1 - wide[i])) + (1 - soft[i]) * (0.14 * mist[i] + far * (1 - mist[i])); out[i] = clamp(v) * 255;
  } };
  for (let y = 0; y < SIDE; y++) { row(y); if (y % 32 === 0) yield; }
  return out;
}
function picture(d) {
  const t = new THREE.DataTexture(d, SIDE, SIDE, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
let art; // the same for hers and his

// --- The cloth -------------------------------------------------------------------------

/** A ribbed knit, soft and a little fluffy. `l.x` runs from the face to the back of the head and `l.y` up from the eyes. */
const KNIT = `
  float relief(vec4 l, float w) {
    float near = 1. - smoothstep(.0006, .0020, w), x = l.x / .00200 + .25 * mist(vec2(l.x * 60., l.y * 90.)), side = abs(fract(x) - .5) * 2., y = l.y / .00170 + side * .5, f = abs(fract(y) - .5) * 2.;
    float rib = 1. - side * side; gLine = max(gLine, (.62 * (1. - rib) + .22 * f) * near);
    return .00042 * near * rib * (.72 + .28 * (1. - f)) + .00016 * near * mist(vec2(l.x * 2600., l.y * 1900.)) + .0005 * mist(l.xy * 55.);
  }`;
const PAINT = `#include <roughnessmap_fragment>
  { vec2 q = (vec2(565., 335.) - vLay.xy / ${PX} - vec2(${FROM})) / ${SPAN.toFixed(1)}; float in_ = step(0., q.x) * step(0., q.y) * step(q.x, 1.) * step(q.y, 1.), p = texture2D(uArt, q).r * in_ * uFull;
    // It catches on the crowns of the knit and misses the hollows, more so where it is thin.
    float near = 1. - smoothstep(.0006, .0020, w), fleck = mist(vLay.xy * 1500.), low = clamp(gLine * 1.2 + .9 * (fleck - .30) * near, 0., 1.); p = clamp(p * mix(1., mix(1.35, .18, low), near), 0., 1.);
    diffuseColor.rgb = mix(diffuseColor.rgb, uInk, p); roughnessFactor = mix(roughnessFactor, .85, p); }`;
const knit = (inked) => {
  const ink = { value: new THREE.Color() }, m = material({ relief: KNIT, rub: 0, clip: inked ? 'if (vLay.w + .0005 * (mist(vLay.xy * 500.) - .5) < 0.) discard;' : '', roughness: 0.95, specularIntensity: 0.18, sheen: 0.28, sheenRoughness: 0.8 }); m.userData.ink = ink; m.userData.full = { value: 1 }; // black shows less than white does, so it goes on thicker
  if (inked) { const base = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `mask-${key}`; m.onBeforeCompile = (s) => { base(s); Object.assign(s.uniforms, { uArt: { value: art }, uInk: ink, uFull: m.userData.full }); s.fragmentShader = s.fragmentShader.replace('#include <common>', 'uniform sampler2D uArt; uniform vec3 uInk; uniform float uFull;\n#include <common>').replace('#include <roughnessmap_fragment>', PAINT); }; }
  return m;
};

/** How far a place is outside the slot for the eyes, `x` round from the middle of the face and `y` up. */
const outside = (x, y) => { const { half, low, high, round } = SLOT, mid = (low + high) / 2 - 0.05 * abs(x), dx = abs(x) - half + round, dy = abs(y - mid) - (high - low) / 2 + round; return hypot(max(dx, 0), max(dy, 0)) + min(max(dx, dy), 0) - round; };
const hem = (a) => HEM - 0.006 * sin(a) ** 2 + 0.0020 * wander(a * 5 + 20) + 0.0010 * wander(a * 17); // cut by hand

export class Mask extends Extra {
  /** Lay the net on the plain body, looking outwards from the middle of the head for the skin. */
  *build() {
    const { rest: P, body } = this.figure, I = body.index; let top = 0; for (let v = 0; v < body.count; v++) top = max(top, P[v * 3 + 1]);
    const eye = top - EYES, axis = (y) => mix(0.038, 0.014, step(eye - 0.05, eye - HEM, y)); this.eye = eye; this.axis = axis;
    const from = [], way = [], lay = (this.lay = new Float32Array(N * 4));
    for (let j = 0; j <= LOW + HIGH; j++) for (let i = 0; i < W; i++) {
      const a = (i / ROUND) * TAU - PI, e = max(0, (j - LOW) / HIGH) * PI / 2, y = min(0, (j / LOW - 1) * hem(a)); from.push([0, eye + y, axis(eye + y)]); way.push([cos(e) * sin(a), sin(e), cos(e) * cos(a)]);
      // Where it is on the flat side: a quarter of a ball above the eyes, unrolled from the ear, and straight down below them.
      let x = ARC * abs(a), up = y; if (j > LOW) { const t = Math.acos(min(1, abs(cos(e) * sin(a)))), f = Math.atan2(sin(e), cos(e) * cos(a)); x = ARC * (PI / 2 - t * cos(f)); up = ARC * t * sin(f); }
      lay.set([x, up, 0, outside(WIDE * a, y + WIDE * e)], (j * W + i) * 4);
    }
    const { who, share } = yield* once(`mask on ${digest(P)}`, ['mask.js', 'shoes.js'], function* () {
      // Each triangle of the skin is tried only against the lines that pass near it.
      const hit = new Int32Array(N).fill(-1), far = new Float32Array(N), share = new Float32Array(N * 3), at = (v) => { const y = P[v * 3 + 1], x = P[v * 3]; if (y < eye) { const z = P[v * 3 + 2] - axis(y), a = Math.atan2(x, z); return [a, LOW * (1 - (eye - y) / hem(a))]; } const z = P[v * 3 + 2] - axis(eye); return [Math.atan2(x, z), LOW + (Math.atan2(y - eye, hypot(x, z)) / (PI / 2)) * HIGH]; };
      for (let t = 0; t < I.length; t += 3) {
        if (t % 900 === 0) yield;
        const V = [I[t], I[t + 1], I[t + 2]]; if (V.some((v) => P[v * 3 + 1] < eye - HEM - 0.03 || abs(P[v * 3]) > 0.2)) continue;
        const q = V.map(at), polar = q.some((p) => p[1] > LOW + HIGH * 0.8); if (max(...q.map((p) => p[0])) - min(...q.map((p) => p[0])) > PI) for (const p of q) if (p[0] < 0) p[0] += TAU;
        const col = (a) => ((a + PI) / TAU) * ROUND, i0 = polar ? 0 : Math.floor(min(...q.map((p) => col(p[0])))) - 1, i1 = polar ? ROUND - 1 : Math.ceil(max(...q.map((p) => col(p[0])))) + 1, j0 = max(0, Math.floor(min(...q.map((p) => p[1]))) - 1 - (polar ? 3 : 0)), j1 = polar ? LOW + HIGH : min(LOW + HIGH, Math.ceil(max(...q.map((p) => p[1]))) + 1);
        const A = V.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), e1 = A[1].map((x, c) => x - A[0][c]), e2 = A[2].map((x, c) => x - A[0][c]);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const n = j * W + ((i % ROUND) + ROUND) % ROUND, d = way[n], o = from[n], h = cross(d, e2), det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (abs(det) < 1e-14) continue;
          const s = [o[0] - A[0][0], o[1] - A[0][1], o[2] - A[0][2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det; if (u < -1e-4 || u > 1.0001) continue; const r = cross(s, e1), v = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det; if (v < -1e-4 || u + v > 1.0001) continue;
          const l = (e2[0] * r[0] + e2[1] * r[1] + e2[2] * r[2]) / det; if (l > far[n]) { far[n] = l; hit[n] = t; share.set([1 - u - v, u, v], n * 3); }
        }
      }
      for (let n = 0; n < N; n++) { if (n % W === ROUND) { hit[n] = hit[n - ROUND]; share.copyWithin(n * 3, (n - ROUND) * 3, (n - ROUND) * 3 + 3); } else if (hit[n] < 0) { const near = n % W ? n - 1 : n + W; hit[n] = hit[near]; share.copyWithin(n * 3, near * 3, near * 3 + 3); } }
      const who = new Int32Array(N * 3); for (let n = 0; n < N * 3; n++) who[n] = I[hit[(n / 3) | 0] + (n % 3)];
      return { who, share };
    });
    this.who = who; this.share = share; art ||= picture(yield* once('mask design', ['mask.js', 'shoes.js'], design));
    this.first = this.skin(P); this.way = way;
    this.hung = this.drape(); yield;
    const idx = []; for (let j = 0; j < LOW + HIGH; j++) for (let i = 0; i < ROUND; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); } this.net = Uint32Array.from(idx);
    this.edges(); yield;
    const shades = new Float32Array(N).fill(1); for (let n = 0; n < N; n++) { const a = (n % W / ROUND) * TAU - PI, y = lay[n * 4 + 1]; shades[n] = 1 - 0.42 * step(-0.106, -0.128, y) * step(1.5, 0.5, abs(a)); }
    this.parts = [this.part(N, lay, shades, this.net, knit(true)), this.part(this.trim.n, this.trim.lay, null, this.trim.idx, knit(false)), this.part(this.thread.n, this.thread.lay, null, this.thread.idx, material({ grain: 0.00003, rub: 0, roughness: 0.8, specularIntensity: 0.3 }))];
  }
  part(n, lay, shade, idx, mat) {
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLay', new THREE.BufferAttribute(Float32Array.from(lay), 4)); g.setAttribute('aOpen', new THREE.BufferAttribute(shade || new Float32Array(n).fill(1), 1)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh); return { mesh, stood: new Float32Array(n * 3), faces: new Float32Array(n * 3) };
  }
  skin(P) { const { who, share } = this, S = new Float32Array(N * 3); for (let n = 0; n < N * 3; n += 3) for (let q = 0; q < 3; q++) { const v = who[n + q] * 3, s = share[n + q]; S[n] += P[v] * s; S[n + 1] += P[v + 1] * s; S[n + 2] += P[v + 2] * s; } return S; }

  /** The raw edges and the thread over them, as places along lines on the net. */
  edges() {
    const S = this.hung, row = (a, y) => (y < 0 ? LOW * (1 + y / hem(a)) : LOW + (y / WIDE / (PI / 2)) * HIGH), col = (a) => ((a + PI) / TAU) * ROUND, spot = ([i, j]) => { i = clamp(i, 0, ROUND - 1e-4); j = clamp(j, 0, LOW + HIGH - 1e-4); const a = i | 0, b = j | 0, u = i - a, v = j - b, n = b * W + a; return [[n, (1 - u) * (1 - v)], [n + 1, u * (1 - v)], [n + W, (1 - u) * v], [n + W + 1, u * v]]; };
    const line = (pts, closed, kind, seed) => { // even steps of 2 mm along it
      const fine = [], P = pts.map((p) => { const q = [0, 0, 0]; for (const [n, w] of spot(p)) for (let c = 0; c < 3; c++) q[c] += S[n * 3 + c] * w; return q; }), run = [0]; for (let i = 1; i < P.length; i++) run.push(run[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
      const long = run.at(-1), count = Math.round(long / 0.002); for (let q = 0, k = 0; q <= count; q++) { const d = (q / count) * long; while (k < run.length - 2 && run[k + 1] < d) k++; const u = (d - run[k]) / (run[k + 1] - run[k] || 1); fine.push(spot([mix(pts[k][0], pts[k + 1][0], u), mix(pts[k][1], pts[k + 1][1], u)])); }
      return { fine, long, count, closed, kind, seed };
    };
    // Round the slot: out from its middle in every direction until it ends.
    const slot = []; for (let q = 0; q <= 400; q++) { const t = (q / 400) * TAU, mid = (SLOT.low + SLOT.high) / 2; let a = 0, b = 0.12; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (outside(m * cos(t), mid + m * sin(t)) < 0) a = m; else b = m; } slot.push([col((a * cos(t)) / WIDE), row((a * cos(t)) / WIDE, mid + a * sin(t))]); }
    const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)), mid = ROUND / 2;
    const over = [...range(row(0, SLOT.high + 0.001), LOW + HIGH, 60).map((j) => [mid, j]), ...range(LOW + HIGH, 0, 140).map((j) => [0, j])], chin = range(row(0, SLOT.low - 0.001), 0, 60).map((j) => [mid, j]);
    this.lines = [line(slot, true, 'edge', 1), line(range(0, ROUND, ROUND * 2).map((i) => [i, 0]), true, 'hem', 2), line(over, false, 'fin', 3), line(chin, false, 'fin', 4)];
    const kit = () => ({ n: 0, lay: [], idx: [], tie: [] }), trim = (this.trim = kit()), thread = (this.thread = kit());
    // Rows of points across, joined up into strips. What goes where is worked out in `sew`.
    const strip = (k, rows, wide, tie, lay) => { const o = k.n; for (let r = 0; r < rows; r++) for (let c = 0; c < wide; c++) { k.tie.push(tie(r)); k.lay.push(...lay(r, c)); if (r + 1 < rows) { const a = o + r * wide + c, b = o + r * wide + ((c + 1) % wide), d = a + wide, e = b + wide; k.idx.push(a, d, b, b, d, e); } } k.n += rows * wide; };
    const main = (l, s) => l.fine[clamp(Math.round((s / l.long) * l.count), 0, l.count)].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    for (const l of this.lines) {
      strip(trim, l.count + 1, 8, (r) => main(l, (r / l.count) * l.long), (r, c) => [c * 0.0011, (r / l.count) * l.long, 0, 1]);
      l.stitches = Math.round(l.long / STITCH); strip(thread, l.stitches * 9 + 1, 5, (r) => main(l, (r / 9 / l.stitches) * l.long), (r, c) => [c * 0.0004, r * 0.0006, 1, 1]);
    }
    // A few ends left hanging.
    this.ends = []; for (const [q, count] of [[0, 5], [1, 7], [3, 1]]) for (let i = 0; i < count; i++) { const l = this.lines[q], s = (i + 0.2 + 0.6 * noise(q * 9 + i)) / count * l.long; this.ends.push([l, s, noise(q * 31 + i * 7), noise(q * 17 + i * 3 + 1)]); strip(thread, 15, 5, () => main(l, s), (r, c) => [c * 0.0004, r * 0.001, 1, 1]); }
  }

  /** Lay the edges and the thread on the cloth as it is now. */
  sew(X, F) {
    const [, trim, thread] = this.parts; let a = 0, b = 0; const put = (part, o, p, n) => { part.stood.set(p, o * 3); part.faces.set(n, o * 3); };
    const tube = (path, r) => { for (let i = 0; i < path.length; i++) { const p = path[i], u = unit(path[min(path.length - 1, i + 1)].map((v, c) => v - path[max(0, i - 1)][c])), s = unit(cross(u, abs(u[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), t = cross(s, u); for (let c = 0; c < 5; c++) { const q = (c / 5) * TAU, n = s.map((v, k) => v * cos(q) + t[k] * sin(q)); put(thread, b++, p.map((v, k) => v + n[k] * r), n); } } };
    for (const l of this.lines) {
      const { fine, count, closed, kind, seed, long } = l, P = fine.map((s) => { const p = [0, 0, 0]; for (const [n, w] of s) for (let c = 0; c < 3; c++) p[c] += X[n * 3 + c] * w; return p; }), U = fine.map((s) => { const p = [0, 0, 0]; for (const [n, w] of s) for (let c = 0; c < 3; c++) p[c] += F[n * 3 + c] * w; return unit(p); });
      // For each step: a place on the edge, the way off it, and the way through the cloth.
      const T = P.map((_, i) => { const p = P[closed && i === 0 ? count - 1 : max(0, i - 1)], q = P[closed && i === count ? 1 : min(count, i + 1)]; return unit(q.map((v, c) => v - p[c])); });
      const out = [], thru = [], edge = [], fin = kind === 'fin';
      for (let i = 0; i <= count; i++) { const side = unit(cross(T[i], U[i])), rag = fin ? FIN + 0.0017 * wander(i * 0.17 + seed * 40) + 0.0008 * wander(i * 0.7) : 0.0009 * wander(i * 0.21 + seed * 7); if (fin) side[1] = side[2] = 0; const off = fin ? U[i] : kind === 'hem' ? side : side.map((v) => -v), t = fin ? unit(side) : U[i], lean = fin ? 0.0019 * wander(i * 0.12 + seed * 9) : 0; out.push(off); thru.push(t); edge.push(P[i].map((v, c) => v + off[c] * rag + t[c] * lean)); }
      // Under a cap the seam over the crown lies flat, and goes in under its edge.
      const { hat } = this.figure; if (hat && fin) for (let i = 0; i <= count; i++) { const k = 0.0125 * step(-0.012, -0.001, hat.above(P[i][1], P[i][2])); for (let c = 0; c < 3; c++) edge[i][c] -= out[i][c] * k; }
      l.off = out; l.edge = edge; l.thru = thru;
      for (let i = 0; i <= count; i++) for (let c = 0; c < 8; c++) { const q = (c / 8) * TAU, high = fin ? FIN * 0.60 : 0.0010, wide = fin ? 0.00115 + 0.0008 * (sin(q) < 0 ? 1 : 0) : 0.0012, cq = cos(q), sq = sin(q); put(trim, a++, edge[i].map((v, k) => v + thru[i][k] * cq * wide + out[i][k] * (sq - 1) * high), unit(thru[i].map((v, k) => v * cq + out[i][k] * sq * 0.5))); }
      const path = []; for (let s = 0; s <= l.stitches * 9; s++) {
        const k = Math.floor(s / 9), f = s / 9 - k, q = f * TAU, deep = (fin ? 0.0052 : 0.0046) * (1 + 0.55 * (noise(k + seed * 50) - 0.5)), wide = fin ? 0.0017 : 0.0015, g = clamp(((s / 9 + 0.22 * sin(q) + 0.62 * (noise(k * 3 + seed) - 0.5) * sin(PI * f)) / l.stitches) * count, 0, count - 1e-4), i = g | 0, u = g - i, d = 0.0006 - (deep / 2) * (1 - cos(q)), t = wide * sin(q);
        path.push([0, 1, 2].map((c) => mix(edge[i][c], edge[i + 1][c], u) + mix(out[i][c], out[i + 1][c], u) * d + mix(thru[i][c], thru[i + 1][c], u) * t)); }
      tube(path, 0.00030);
    }
    for (const [l, s, r, q] of this.ends) { const i = clamp(Math.round((s / l.long) * l.count), 0, l.count), p = l.edge[i], d = l.off[i], t = l.thru[i], n = min(l.count, i + 1), along = unit(l.edge[n].map((v, c) => v - l.edge[max(0, n - 2)][c])), long = 0.006 + 0.012 * r, curl = (q - 0.5) * 2;
      tube(Array.from({ length: 15 }, (_, k) => { const f = k / 14, x = long * f; return p.map((v, c) => v + d[c] * x * (1 - 0.5 * f) + along[c] * long * curl * (0.9 * f * f + 0.15 * sin(f * 9)) + t[c] * (0.0014 + 0.002 * sin(f * 5 + q * 6))) ; }), 0.00024); }
  }

  /** How the cloth lies on the standing body as it is now. */
  drape() {
    const { posed, normals } = this.figure.body, S = this.skin(posed), M = this.skin(normals), { first, axis, eye, way } = this, X = new Float32Array(N * 3), mid = (Q, c) => { let s = 0; for (let i = 0; i < ROUND; i++) s += Q[(LOW * W + i) * 3 + c] / ROUND; return s; }, dy = mid(S, 1) - mid(first, 1), dz = mid(S, 2) - mid(first, 2), cy = eye + dy;
    // Down from the face it hangs: it can go in under the chin only so fast, and so stands away from the neck there.
    for (let i = 0; i < W; i++) { let was = 0, high = 0; for (let j = LOW; j >= 0; j--) { const o = (j * W + i) * 3, z = axis(S[o + 1] - dy) + dz, x = S[o], q = S[o + 2] - z, [sx, , sz] = way[LOW * W + i], y = j === LOW ? S[o + 1] : min(S[o + 1], high - 0.0008); let r = hypot(x, q) + THICK; if (j < LOW) r = max(r, was - 0.62 * (high - y)); was = r; high = y; X[o] = sx * r; X[o + 1] = y; X[o + 2] = z + sz * r; } }
    const cz = axis(eye) + dz; for (let j = LOW + 1; j <= LOW + HIGH; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3, x = S[o], y = S[o + 1] - cy, z = S[o + 2] - cz, r = 1 + THICK / (hypot(x, y, z) || 1); X[o] = x * r; X[o + 1] = cy + y * r; X[o + 2] = cz + z * r; }
    const ease = (rounds) => { for (let q = 0; q < rounds; q++) { const Q = X.slice(); for (let j = 1; j < LOW + HIGH; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3, l = (j * W + (i ? i - 1 : ROUND - 1)) * 3, r = (j * W + (i < ROUND ? i + 1 : 1)) * 3; for (let c = 0; c < 3; c++) X[o + c] = Q[o + c] * 0.4 + (Q[l + c] + Q[r + c] + Q[o + W * 3 + c] + Q[o - W * 3 + c]) * 0.15; } } };
    const clear = () => { for (let o = 0; o < N * 3; o += 3) { const d = (X[o] - S[o]) * M[o] + (X[o + 1] - S[o + 1]) * M[o + 1] + (X[o + 2] - S[o + 2]) * M[o + 2]; if (d < THICK) for (let c = 0; c < 3; c++) X[o + c] += M[o + c] * (THICK - d); } };
    ease(10); clear(); ease(3); clear();
    // Slack that gathers in soft folds under the jaw and round the neck.
    for (let j = 0; j <= LOW; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 3, a = way[LOW * W + i], y = (j / LOW - 1) * HEM, t = Math.atan2(a[0], a[2]), deep = step(-0.075, -0.125, y) * step(-HEM, -HEM + 0.02, y), f = 0.0019 * deep * (sin(y * 215 + 2.6 * sin(t + 0.6) + 1.3 * cos(2 * t + 0.4)) * (0.5 + 0.5 * sin(3 * t + 1)) + 1); X[o] += a[0] * f; X[o + 2] += a[2] * f; }
    ease(1); return X;
  }

  fit() {
    if (!this.on) return;
    const X = this.drape(), [cloth] = this.parts, F = cloth.faces; vertexNormals(X, this.net, F);
    for (let j = 0; j <= LOW + HIGH; j++) { const a = j * W * 3, b = a + ROUND * 3, m = j === LOW + HIGH ? [0, 1, 0] : unit([0, 1, 2].map((c) => F[a + c] + F[b + c])); if (j === LOW + HIGH) for (let i = 0; i < W; i++) F.set(m, a + i * 3); else { F.set(m, a); F.set(m, b); } }
    cloth.stood.set(X); this.sew(X, F); this.figure.redraw();
  }

  hatted() { this.fit(); }

  bend(poser) {
    if (!this.on) return;
    if (poser.on) { const t = (this.turns ||= new Float32Array(N * 8)), { turns } = poser, { who, share } = this; t.fill(0); for (let n = 0; n < N; n++) for (let q = 0; q < 3; q++) { const v = who[n * 3 + q] * 8, s = share[n * 3 + q]; for (let c = 0; c < 8; c++) t[n * 8 + c] += turns[v + c] * s; }
      // The cloth hangs from the chin across to the neck, so between the two it goes over gradually from one to the other.
      const R = 9, one = new Float64Array(LOW + 1); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < W; i++) for (let c = 0; c < 8; c++) { for (let j = 0; j <= LOW; j++) one[j] = t[(j * W + i) * 8 + c]; let sum = 0; for (let q = -R; q <= R; q++) sum += one[clamp(q, 0, LOW)]; for (let j = 0; j < LOW; j++) { const far = LOW - j; t[(j * W + i) * 8 + c] = mix(one[j], sum / (2 * R + 1), min(1, far / R)); sum += one[min(LOW, j + R + 1)] - one[max(0, j - R)]; } }
    }
    this.parts.forEach(({ mesh, stood, faces }, k) => {
      const { position, normal } = mesh.geometry.attributes, tie = [null, this.trim.tie, this.thread.tie][k];
      if (!poser.on) { position.array.set(stood); normal.array.set(faces); } else for (let i = 0; i < stood.length / 3; i++) poser.carry(this.turns, (tie ? tie[i] : i) * 8, stood, i * 3, position.array, i * 3, faces, normal.array);
      position.needsUpdate = normal.needsUpdate = true;
    });
  }

  /** The colour is the cloth's. The design and the thread are white, or black on a pale cloth. */
  paint(color) {
    const [a, b, c] = this.parts.map((p) => p.mesh.material); dye(a, color, 0.2); dye(b, color, 0.2); const k = a.color, pale = 0.21 * k.r + 0.72 * k.g + 0.07 * k.b > 0.42; a.userData.ink.value.set(pale ? '#0c0c0e' : '#e9e9e6'); a.userData.full.value = pale ? 1.7 : 1; c.color.set(pale ? '#1d1d20' : '#efeeea');
  }
  pieces() { return this.on ? this.parts.map((p) => p.mesh) : []; }
}
