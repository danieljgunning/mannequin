// Her denim shorts, after the owner's photo: low on the hips, cut off high and rolled up into pale turn-ups, with thick saddle stitching, and on
// each back pocket a flap, a fleur in silver thread, studs and a crystal. The cloth is simulated like any other. The turn-ups, the studs and the
// crystals are real shapes that ride on it (`Cutoffs`), and the rest is drawn on it (`sewnShorts`). The fleur is ours, and the patch is plain.
import * as THREE from 'three';
import { dye } from './skin.js';
import { ACROSS, fabric } from './fabric.js';
import { Surface } from './cords.js';
import { RECIPES } from './recipes.js';
import { trousers, denim } from './sewing.js';
import { clamp, mix, step, sin, cos, abs, min, max, hypot, PI, TAU, unit, cross } from './shoes.js';

const BAND = 0.032, CUFF = [0.009, 0.017]; // how deep the waistband is, and the turn-ups, between the legs and at the sides
/** The back pockets: how far out their middle is, as a share of her hips, and how far below the top, how much they lean out, how wide they are to either side,
 *  how far up and down they reach, how low the point of the flap is, and where the crystal sits. */
const POCKET = { at: 0.41, down: 0.086, lean: 0.14, wide: 0.046, up: 0.036, low: 0.039, tip: 0.005, gem: -0.0065 }, DOT = 0.00036, SPAN = DOT * 244, SIZE = 512;
const f = (v) => v.toFixed(5);

// --- The fleur -----------------------------------------------------------------------

// Half of it, in dots of half a millimetre from the crystal, across and down. The other half is its mirror.
const PETALS = [ // closed shapes, each a line of places that a smooth curve goes through
  [[0, -14], [9, -26], [15, -42], [8, -54], [0, -66]], // the bud at the top
  [[8, -14], [20, -34], [38, -48], [52, -38], [48, -24], [36, -26], [28, -16], [14, -8]], // the scrolls beside it
  [[16, -4], [40, -12], [62, -26], [82, -20], [84, -4], [68, 2], [50, 2], [30, 6]], // the arms
  [[8, 14], [12, 36], [22, 60], [26, 76], [12, 80], [0, 98]], // and the foot
];
const FANS = Array.from({ length: 6 }, (_, i) => { const a = mix(0.02, 1.36, i / 5), l = mix(62, 54, abs(i - 2.5) / 2.5); return { a, l }; }), HEART = [20, 18]; // a shell of petals between the arm and the foot
/** The thread, and where the cloth beneath is filled in, each as a picture. */
let art = null;
function fleur() {
  if (art) return art; const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }), k = SIZE / (SPAN / DOT);
  g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.lineJoin = g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (const s of [1, -1]) {
    g.setTransform(k * s, 0, 0, k, SIZE / 2, SIZE / 2);
    const shape = (pts, open) => { const P = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(60); g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); if (!open) g.closePath(); };
    const both = (pts, open) => { shape(pts, open); g.fillStyle = '#009000'; g.fill(); g.strokeStyle = '#ff0000'; g.lineWidth = 3.2; g.stroke(); };
    for (const p of PETALS) both(p, p[0][0] === 0 || p[0][0] === 8 && p.length === 6);
    for (const { a, l } of FANS) { const u = [cos(a), sin(a)], v = [-u[1], u[0]], at = (t, w) => [HEART[0] + u[0] * l * t + v[0] * w, HEART[1] + u[1] * l * t + v[1] * w]; both([at(0, 0), at(0.45, 4), at(0.80, 7.5), at(1, 0), at(0.80, -7.5), at(0.45, -4), at(0, 0)]); }
    g.strokeStyle = '#ff0000'; g.lineWidth = 2.2; for (const e of [[[72, -8], [80, -36], [96, -38], [94, -26]], [[74, 1], [92, 12], [98, 28], [88, 34]]]) { shape(e, true); g.stroke(); } // tendrils
  }
  art = new THREE.CanvasTexture(c); art.flipY = false; art.minFilter = THREE.LinearMipmapLinearFilter; art.anisotropy = 8; return art;
}
/** Where the studs go, in the same dots: across, down, and what: 0 a stud, 1 a small crystal, 2 the big one, 3 a rivet. */
const GEMS = (() => {
  const out = [[0, 0, 2]], two = (x, y, k) => { out.push([x, y, k]); if (x) out.push([-x, y, k]); };
  for (const [x, y, k] of [[0, -28, 0], [0, -40, 1], [0, -51, 0], [22, -25, 0], [31, -36, 1], [42, -37, 0], [40, -5, 0], [52, -10, 1], [64, -13, 0], [75, -11, 1], [0, 26, 0], [0, 38, 1], [0, 50, 0], [10, 62, 1], [0, 66, 0], [0, 80, 1], [14, 70, 0]]) two(x, y, k);
  FANS.forEach(({ a, l }, i) => { for (const t of [0.42, 0.60, 0.78]) two(HEART[0] + cos(a) * l * t, HEART[1] + sin(a) * l * t, (i + Math.round(t * 5)) % 3 === 0 ? 1 : 0); });
  return out;
})();

// --- The sewing ------------------------------------------------------------------------

const MORE = `
    // Saddle stitching: two rows along the yoke, and round the flaps and the pockets behind.
    if (!front) {
      float y_ = below - mix(.008, .017, clamp(s / max(l.w, .05), 0., 1.)), at_ = seat * bare; h += .7 * seam(y_ + .0040, s, w, at_) + fat(y_, s, w, at_) + fat(y_ + .0082, s, w, at_);
      vec2 g = (vec2(abs(r.x), r.y) - uSpot) / .1, p = unrolled(g); float on = body * bare * step(max(abs(g.x), abs(g.y)), .92); vec2 q = vec2(p.x * ${f(cos(POCKET.lean))} - p.y * ${f(sin(POCKET.lean))}, p.x * ${f(sin(POCKET.lean))} + p.y * ${f(cos(POCKET.lean))}); float x = abs(q.x);
      float d = max(max(x - ${f(POCKET.wide)} + .05 * max(q.y, 0.), -${f(POCKET.up - 0.004)} - q.y), (q.y + x * .22 - ${f(POCKET.low)}) * .976), e = max(max(x - ${f(POCKET.wide + 0.003)}, -${f(POCKET.up)} - q.y), (q.y + x * .46 - ${f(POCKET.tip)}) * .908), in_ = over(-d, w) * on, flap = over(-e, w) * on, out_ = in_ * (1. - flap), t = x > ${f(POCKET.wide - 0.010)} ? q.y : q.x;
      h += in_ * .0016 + flap * .0018 + fat(d + .0042, t, w, out_) + top(d + .0088, t, w, out_) + fat(e + .0044, t, w, flap); gDip = max(gDip, on * .75 * max(exp(-max(d, 0.) / .0030) * over(d, w) * (1. - flap), exp(-max(e, 0.) / .0034) * over(e, w))); gWear += .22 * max(out_ * exp(-max(-d, 0.) / .0025), flap * exp(-max(-e, 0.) / .0025));
      // The fleur, in raised silver thread over cloth that is filled in with finer stitches.
      vec2 v_ = (q - vec2(0., ${f(POCKET.gem)})) / ${f(SPAN)} + .5; vec2 a = textureLod(uFleur, v_, max(0., log2(w / ${f(SPAN / SIZE)}))).rg * in_ * step(0., min(min(v_.x, v_.y), min(1. - v_.x, 1. - v_.y)));
      float clear = smoothstep(.0009, .0003, w), satin = .5 + .5 * sin((q.x * .8 + q.y) * 9000.); a.g *= 1.7; gLace = max(gLace, max(a.r * mix(.88, .72 + .28 * satin, clear), a.g * mix(.34, .20 + .40 * smoothstep(.35, .75, mist(q * vec2(1900., 700.))), clear))); h += a.r * (.0011 + .00010 * satin * clear) + a.g * .0004; gStitch *= 1. - a.r; gFat *= 1. - a.r;
      // A plain black patch on the band.
      vec2 c = vec2(-r.x - .045, down - .0165); float b_ = box(c, vec2(.0270, .0110)), hide = over(-b_, w) * bare; gHide = max(gHide, hide); gStitch *= 1. - hide; h += hide * (.0012 - .0005 * bump(b_ + .0030, .0010)); h += stud(abs(c) - vec2(.0238, .0078), .0013, w) * hide;
    }
    gFat *= 1. - gMetal; return h;
  }`;
const FAT = `uniform sampler2D uFleur; uniform vec3 uThread, uLace; uniform vec2 uSpot, uRoll[15]; float gFat, gLace;
  /** How far across and down from the middle of a pocket a place on the seat is, along the cloth. */
  vec2 unrolled(vec2 g) { vec2 s = vec2(0.); float a = 1.; int k = 0; for (int i = 0; i < 5; i++) { float b = a; for (int j = 0; j < 5 - i; j++) { s += uRoll[k] * b; k++; b *= g.y; } a *= g.x; } return s; }
  float fat(float d, float t, float w, float on) {
    float f = abs(fract(t / .0074) - .5), dash = mix(smoothstep(.44, .37, f), .74, smoothstep(.0012, .0032, w)); gFat = max(gFat, line(d, .00095, w) * dash * on * (.80 + .20 * mist(vec2(floor(t / .0074) * 3.7, 5.))));
    return on * smoothstep(.0030, .0010, w) * (.0011 * bump(d, .0013) * smoothstep(.47, .30, f) - .0006 * bump(d, .0034));
  }
  float cut(`;
const FIT = { band: BAND, loops: [0.072, 0.092], button: { down: 0.0160, size: 0.0080 }, patch: null, yoke: null, back: null, fly: { long: 0.074, wide: 0.029, curve: 0.036 }, pocket: { wide: 0.092, deep: 0.046, slant: false, coin: 0.021, rivets: true }, row: 0.050, turned: 0.008,
  creases: { pull: 0.0002, long: 0.0040, stack: 0.0012 }, worn: { rubbed: 0.26, creases: 0.06, pull: 0 } };
/** How they are sewn, for `MAKE` in tailoring.js. */
export const sewnShorts = {
  cut: trousers(FIT).replace('float cut(', FAT).replace('gStitch = gSeam = gWear', 'gFat = gLace = gStitch = gSeam = gWear').replace(/return h;\s*\}\s*$/, MORE),
  sizes: () => ({ uFleur: { value: fleur() }, uThread: { value: new THREE.Color() }, uLace: { value: new THREE.Color() }, uSpot: { value: new THREE.Vector2() }, uRoll: { value: Array.from({ length: 15 }, () => new THREE.Vector2()) } }),
  tone: `${denim({ thread: [0.40, 0.33, 0.25], metal: [0.62, 0.62, 0.62], leather: [0.012, 0.012, 0.013] })}
        base = mix(base, uThread * .92, .85 * clamp(gStitch, 0., 1.) * (1. - gMetal)); base = mix(base, uThread, .94 * clamp(gFat, 0., 1.)); base = mix(base, uLace, .92 * clamp(gLace, 0., 1.));`,
};

// --- What rides on them ------------------------------------------------------------------

const ROUND = 132, ROWS = [ // the turn-up, from inside the leg, under the fold and up the outside: how far up it, from the edge (0) to its top (1), and how far off the cloth
  [0.16, -0.0026], [0.02, -0.0024], [-0.060, -0.0008], [-0.085, 0.0010], [-0.060, 0.0024], [0.03, 0.0033], [0.20, 0.0036], [0.40, 0.0035], [0.60, 0.0034], [0.80, 0.0033], [0.95, 0.0031], [1.00, 0.0026], [1.01, 0.0016], [0.97, 0.0004]];
const LEVELS = 9, FROM = 0.14; // the lines it is laid along start a little above the edge, which is uneven, and it is drawn on down from there

export class Cutoffs {
  constructor({ marks, skin }, g, cloth) {
    this.cloth = cloth; this.worn = g; const rest = g.getAttribute('aRest').array, info = g.getAttribute('aInfo').array;
    this.turnUps(rest, info, skin, marks); this.jewels(rest, info, skin, marks);
    this.meshes = [this.cuffs, ...this.sets.map((s) => s.mesh)];
  }

  /** Lines round each leg, level by level up from its edge, as places on the cloth. */
  turnUps(rest, info, skin, { crotch }) {
    const n = rest.length / 3, high = Float32Array.from({ length: n }, (_, v) => info[v * 4 + 3] / mix(...CUFF, step(0.02, 0.11, abs(rest[v * 3])))), N = 2 * LEVELS * ROUND, exact = new Array(N); let missed = 0;
    for (const s of [0, 1]) {
      const way = s ? 1 : -1; let cx = 0, cz = 0, m = 0; for (let v = 0; v < n; v++) if (rest[v * 3] * way > 0 && high[v] < 1) { cx += rest[v * 3]; cz += rest[v * 3 + 2]; m++; } cx /= m; cz /= m;
      for (let t = 0; t < skin.length; t += 3) {
        const V = [skin[t], skin[t + 1], skin[t + 2]]; if (V.some((v) => rest[v * 3] * way <= 0) || min(...V.map((v) => high[v])) > 1.05) continue;
        for (let k = 0; k < LEVELS; k++) {
          const at = mix(FROM, 1, k / (LEVELS - 1)), hits = []; for (let e = 0; e < 3; e++) { const a = V[e], b = V[(e + 1) % 3], p = high[a] - at, q = high[b] - at; if (p < 0 !== q < 0) { const u = p / (p - q); hits.push({ a, b, u, w: Math.atan2(mix(rest[a * 3], rest[b * 3], u) - cx, mix(rest[a * 3 + 2], rest[b * 3 + 2], u) - cz) }); } } if (hits.length !== 2) continue;
          let [p, q] = hits, from = p.w, to = q.w; if (to - from > PI) to -= TAU; if (from - to > PI) to += TAU; if (from > to) { [p, q] = [q, p]; [from, to] = [to, from]; }
          for (let j = Math.ceil((from / TAU) * ROUND); j <= (to / TAU) * ROUND; j++) { const o = (s * LEVELS + k) * ROUND + (((j % ROUND) + ROUND) % ROUND), f_ = ((j / ROUND) * TAU - from) / (to - from || 1); exact[o] = [p, q, f_]; }
        }
      }
      // Any that were missed go by the one beside them.
      for (let k = 0; k < LEVELS; k++) for (let r = 0; r < 2; r++) for (let j = 0; j < ROUND; j++) { const o = (s * LEVELS + k) * ROUND + j, b = (s * LEVELS + k) * ROUND + ((j + ROUND - 1) % ROUND); if (!exact[o]) { if (!r) missed++; exact[o] = exact[b]; } }
    }
    // Four of the cloth's points for each place, and their shares.
    this.points = new Int32Array(N * 4); this.weights = new Float32Array(N * 4); this.missed = missed; exact.forEach((e, o) => { if (!e) return; const [p, q, t] = e; this.points.set([p.a, p.b, q.a, q.b], o * 4); this.weights.set([(1 - t) * (1 - p.u), (1 - t) * p.u, t * (1 - q.u), t * q.u], o * 4); });
    const R = ROWS.length, C = ROUND + 1, all = 2 * R * C, g = new THREE.BufferGeometry(), lie = new Float32Array(all * 3), idx = []; for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(all * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const P0 = this.places(rest, new Float32Array(rest.length)).P;
    for (const s of [0, 1]) { let run = 0; for (let j = 0; j < C; j++) { const o = ((s * LEVELS + 4) * ROUND + (j % ROUND)) * 3, b = ((s * LEVELS + 4) * ROUND + ((j + ROUND - 1) % ROUND)) * 3; if (j) run += hypot(P0[o] - P0[b], P0[o + 1] - P0[b + 1], P0[o + 2] - P0[b + 2]);
      for (let r = 0; r < R; r++) lie.set([run, ROWS[r][0] * CUFF[1], r < 4 ? 0.45 : 1], ((s * R + r) * C + j) * 3); }
      for (let r = 0; r + 1 < R; r++) for (let j = 0; j < ROUND; j++) { const a = (s * R + r) * C + j, b = a + 1, c = a + C, d = c + 1; idx.push(a, b, c, b, d, c); } }
    g.setAttribute('aLie', new THREE.BufferAttribute(lie, 3)); g.setIndex(idx); this.cuffs = new THREE.Mesh(g, wrongSide()); this.cuffs.castShadow = this.cuffs.receiveShadow = true; this.cuffs.frustumCulled = false;
  }
  /** Where those are now, and which way the cloth faces there. */
  places(P, N) {
    const { points, weights } = this, n = points.length / 4, p = (this.p ||= new Float32Array(n * 3)), q = (this.q ||= new Float32Array(n * 3)); p.fill(0); q.fill(0);
    for (let o = 0; o < n; o++) for (let k = 0; k < 4; k++) { const v = points[o * 4 + k] * 3, w = weights[o * 4 + k]; for (let c = 0; c < 3; c++) { p[o * 3 + c] += P[v + c] * w; q[o * 3 + c] += N[v + c] * w; } }
    return { P: p, N: q };
  }

  /** The seat is round, so a pocket drawn as it looks from straight behind is stretched wherever the cloth turns away. This measures how far each place round the
   *  pocket's middle is along the cloth, in a line from there, and gives the shader one smooth sum for it. Returns the way back, from the pocket to the pattern. */
  unroll(cloth, cx, cy) {
    const deep = (x, y) => cloth.meets([x, y, -0.6], [0, 0, 1])?.p[2], h = 0.012, z0 = deep(cx, cy), zx = (deep(cx + h, cy) - deep(cx - h, cy)) / (2 * h), zy = (deep(cx, cy + h) - deep(cx, cy - h)) / (2 * h), A = Array.from({ length: 15 }, () => new Float64Array(17));
    const terms = (X, Y) => { const t = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) t.push(X ** i * Y ** j); return t; }, ex = unit([1, 0, zx]), n = unit(cross([1, 0, zx], [0, 1, zy])), down = cross(ex, n);
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const dx = i * 0.0115, dy = j * 0.0115, far = hypot(dx, dy); let run = 0, was = z0; for (let k = 1; k <= 12 && was !== undefined; k++) { const z = deep(cx + (dx * k) / 12, cy + (dy * k) / 12); if (z !== undefined) run += hypot(far / 12, z - was); was = z; } if (was === undefined) continue;
      const d = [dx, dy, zx * dx + zy * dy], long = hypot(...d) || 1, u = (run / long) * (d[0] * ex[0] + d[1] * ex[1] + d[2] * ex[2]), v = (run / long) * (d[0] * down[0] + d[1] * down[1] + d[2] * down[2]), t = terms(dx / 0.1, dy / 0.1), w = 1 / (1 + (far / 0.06) ** 4);
      for (let a = 0; a < 15; a++) { for (let b = 0; b < 15; b++) A[a][b] += w * t[a] * t[b]; A[a][15] += w * t[a] * u; A[a][16] += w * t[a] * v; }
    }
    for (let a = 0; a < 15; a++) { A[a][a] += 1e-9; for (let b = 0; b < 15; b++) if (b !== a) { const m = A[b][a] / A[a][a]; for (let c = a; c < 17; c++) A[b][c] -= m * A[a][c]; } }
    const R = A.map((r, a) => [r[15] / r[a], r[16] / r[a]]), own = this.cloth.userData.own; own.uSpot.value.set(cx, cy); R.forEach((r, a) => own.uRoll.value[a].set(...r));
    const at = (x, y) => terms((x - cx) / 0.1, (y - cy) / 0.1).reduce((s, t, a) => [s[0] + t * R[a][0], s[1] + t * R[a][1]], [0, 0]);
    return (u, v) => { let x = cx + u, y = cy - v; for (let i = 0; i < 12; i++) { const p = at(x, y); x += (u - p[0]) * 0.8; y -= (v - p[1]) * 0.8; } return [x, y]; };
  }

  /** Studs, crystals and rivets, each held by one spot on the cloth. */
  jewels(rest, info, skin, { back, out }) {
    const cloth = new Surface(rest, skin), roll = this.unroll(cloth, POCKET.at * out, back - POCKET.down), spots = [[], [], [], []], hold = (x, y, kind) => { const at = cloth.meets([x, y, -0.6], [0, 0, 1]); if (at && at.i.every((v) => info[v * 4 + 3] > CUFF[1] + 0.003)) spots[kind].push(at); }, // but none under the turn-ups
      c = cos(POCKET.lean), s = sin(POCKET.lean);
    const sew = (u, v, kind) => { const [x, y] = roll(u * c + v * s, v * c - u * s); for (const side of [1, -1]) hold(x * side, y, kind); };
    for (const [x, y, kind] of GEMS) sew(x * DOT, POCKET.gem + y * DOT, kind);
    for (let i = -4; i <= 4; i++) sew(i * 0.0078, 0.0092 - POCKET.up, i % 2 ? 0 : 1); // along the top of the flap, between two rivets
    for (const i of [-1, 1]) sew(i * (POCKET.wide - 0.0045), 0.0083 - POCKET.up, 3); for (const d of [0.008, 0.018, 0.028]) hold(0, back - d, 0);
    const bright = { metalness: 1, roughness: 0.22, color: '#c9ccd2' }, glass = { metalness: 0.35, roughness: 0.10, color: '#eef2f8', emissive: '#3c4048', flatShading: true, clearcoat: 1, clearcoatRoughness: 0.05 };
    const dome = (r, h) => new THREE.SphereGeometry(r, 12, 5, 0, TAU, 0, PI / 2).scale(1, h / r, 1), cut = (r, h, n) => { const a = new THREE.CylinderGeometry(r * 0.52, r, h, n, 1).toNonIndexed(); a.translate(0, h / 2, 0); return a; };
    const kinds = [[dome(0.00165, 0.0012), bright], [cut(0.00150, 0.0013, 8), glass], [cut(0.0062, 0.0032, 12), glass], [dome(0.0048, 0.0018), { ...bright, roughness: 0.3 }]];
    this.sets = kinds.map(([shape, look], k) => { const mesh = new THREE.InstancedMesh(shape, new THREE.MeshPhysicalMaterial(look), spots[k].length); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = k > 1; mesh.receiveShadow = true; return { mesh, spots: spots[k] }; });
    // The big one is set in a ring.
    const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0070, 0.0014, 8, 28).rotateX(PI / 2), new THREE.MeshPhysicalMaterial({ ...bright, color: '#8f9095', roughness: 0.35 }), spots[2].length); ring.frustumCulled = false; ring.receiveShadow = true; this.sets.push({ mesh: ring, spots: spots[2] });
  }

  fit(P, N) {
    const under = this.worn.getAttribute('aTuck').array, flat = (v, w) => { let s = 0; for (let k = 0; k < w.length; k++) s += under[v[k]] * w[k]; return clamp(s / 0.0010); }; // 1 where something is worn over it, where all of this is pressed flat, or it comes through
    const { P: p, N: q } = this.places(P, N), { points, weights } = this, press = Float32Array.from({ length: points.length / 4 }, (_, o) => flat(points.subarray(o * 4, o * 4 + 4), weights.subarray(o * 4, o * 4 + 4))), R = ROWS.length, C = ROUND + 1, { position, normal } = this.cuffs.geometry.attributes, X = position.array, Y = normal.array;
    for (const s of [0, 1]) for (let j = 0; j < C; j++) for (let r = 0; r < R; r++) {
      const [up, off] = ROWS[r], l = ((up - FROM) / (1 - FROM)) * (LEVELS - 1), i = clamp(Math.floor(l), 0, LEVELS - 2), wide = l < 0 ? 3 : 1, t = (l - i) / wide, a = ((s * LEVELS + i) * ROUND + (j % ROUND)) * 3, b = a + ROUND * 3 * wide, o = ((s * R + r) * C + j) * 3; let x = mix(q[a], q[b], clamp(t)), y = mix(q[a + 1], q[b + 1], clamp(t)), z = mix(q[a + 2], q[b + 2], clamp(t)); const k = 1 / (hypot(x, y, z) || 1), out = off + (r > 4 && r < 11 ? 0.0007 * sin(j * 0.71 + s * 2 + 1.3 * sin(j * 0.23)) : 0), lie = mix(out, min(out, -0.004), max(press[a / 3], press[b / 3]));
      X[o] = mix(p[a], p[b], t) + x * k * lie; X[o + 1] = mix(p[a + 1], p[b + 1], t) + y * k * lie; X[o + 2] = mix(p[a + 2], p[b + 2], t) + z * k * lie;
    }
    // Evened out round the leg, so that the fold is smooth.
    for (let pass = 0; pass < 2; pass++) for (let row = 0; row < 2 * R; row++) { const o = row * C * 3, was = X.slice(o, o + C * 3); for (let j = 0; j < C; j++) { const a = ((j + ROUND - 1) % ROUND) * 3, b = ((j + 1) % ROUND) * 3; for (let c = 0; c < 3; c++) X[o + j * 3 + c] = was[j * 3 + c] * 0.5 + (was[a + c] + was[b + c]) * 0.25; } }
    for (const s of [0, 1]) for (let r = 0; r < R; r++) for (let j = 0; j < C; j++) {
      const at = (row, col) => ((s * R + clamp(row, 0, R - 1)) * C + ((col + ROUND) % ROUND)) * 3, a = at(r, j - 1), b = at(r, j + 1), c = at(r - 1, j), d = at(r + 1, j), o = ((s * R + r) * C + j) * 3, n = unit(cross([X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]], [X[d] - X[c], X[d + 1] - X[c + 1], X[d + 2] - X[c + 2]])); Y[o] = n[0]; Y[o + 1] = n[1]; Y[o + 2] = n[2];
    }
    position.needsUpdate = normal.needsUpdate = true;
    for (const { mesh, spots } of this.sets) {
      const M = mesh.instanceMatrix.array; spots.forEach(({ i, w }, k) => {
        const p = [0, 0, 0], n = [0, 0, 0]; for (let e = 0; e < 3; e++) for (let c = 0; c < 3; c++) { p[c] += P[i[e] * 3 + c] * w[e]; n[c] += N[i[e] * 3 + c] * w[e]; }
        const u = unit(n), x = unit(cross([0, 1, 0.01], u)), z = cross(x, u), up = mix(0.0006, -0.006, flat(i, w)); M.set([...x, 0, ...u, 0, ...z, 0, p[0] + u[0] * up, p[1] + u[1] * up, p[2] + u[2] * up, 1], k * 16);
      }); mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** What is worn over it has changed. */
  press(P, N) { this.fit(P, N); }

  paint({ color }) {
    const way = Object.values(RECIPES.cutoffs.item.ways).find((w) => w.color === color) || Object.values(RECIPES.cutoffs.item.ways)[0], own = this.cloth.userData.own;
    own.uThread.value.set(way.thread); own.uLace.value.set(way.lace); dye(this.cuffs.material, way.inside, 0.1); this.sets[1].mesh.material.color.set(way.gem); this.sets[2].mesh.material.color.set(way.gem);
  }
  tick() {}
  bin() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); } }
}

/** The wrong side of denim: mostly the undyed cross threads, with the blue only showing between them. */
function wrongSide() {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.92, sheen: 1, sheenRoughness: 0.8, specularIntensity: 0.14 }), yarn = { value: fabric('denim') };
  m.customProgramCacheKey = () => 'turn-up';
  m.onBeforeCompile = (s) => {
    s.uniforms.uYarn = yarn; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLie; varying vec3 vLie;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = aLie;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLie; uniform sampler2D uYarn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uv = vec2(vLie.x, vLie.y) * ${(1 / ACROSS.denim).toFixed(3)}; vec4 y_ = texture2D(uYarn, uv), slow = texture2D(uYarn, uv * .21 + .3); float up_ = vLie.y / ${f(CUFF[1])};
        diffuseColor.rgb *= (1. - .85 * (y_.g - .5)) * (1. - .20 * y_.b) * (1. + .22 * (slow.a - .5)) * vLie.z * mix(1., .72, smoothstep(.96, 1.0, up_)) * (1. + .16 * exp(-abs(up_ - .02) / .06));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection; vec2 ux = dFdx(uv), uy = dFdy(uv); float r0 = y_.r, r1 = texture2D(uYarn, uv + ux).r, r2 = texture2D(uYarn, uv + uy).r;
          normal = normalize(abs(det) * normal - sign(det) * .00026 * ((r1 - r0) * a + (r2 - r0) * b)); }`);
  };
  return m;
}
