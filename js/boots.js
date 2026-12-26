// Her boots, after the owner's pictures: a big round toe on a thick lugged sole, a flared gaiter wrapped round the ankle with one
// end lapped over the other, a loose collar standing open above it, and a strap through a steel ring on the outside.
// They are solid pieces, not cloth, and are let out for a fuller calf. js/shoes.js puts them on her feet.
import * as THREE from 'three';
import { Kit, Pair, outline, widths, sole, material, sin, cos, abs, min, max, hypot, sqrt, atan2, exp, sign, PI, TAU, DEG, clamp, mix, step, add, sub, cross, unit } from './shoes.js';

const DEEP = 0.040; // how thick the sole is
const BELT = 0.110, TOP = 0.186, RIM = 0.258; // the heights of the strap, the top of the gaiter and the top of the collar
const LAP = 40 * DEG, SLIT = 24 * DEG; // where the gaiter's outer end lies and where the collar is open, going round from the front to the outside
const RING = { at: 101 * DEG, r: 0.0300, tube: 0.0050, off: 0.0082 };
const HEM = 0.0165; // how wide the raised border is

// --- The shape ----------------------------------------------------------------------

/** The outline of the sole, from the back of the heel round by the outside. */
const OUTLINE = outline([[0.001, -0.063], [0.032, -0.055], [0.047, -0.030], [0.050, 0.000], [0.053, 0.036], [0.058, 0.076], [0.064, 0.116], [0.063, 0.158], [0.049, 0.196], [0.018, 0.219], [-0.014, 0.218], [-0.041, 0.199], [-0.055, 0.162], [-0.056, 0.116], [-0.051, 0.074], [-0.049, 0.034], [-0.047, -0.002], [-0.043, -0.032], [-0.029, -0.055]]), WIDE = widths(OUTLINE);
/** The toe is turned up a little. */
const spring = (z) => 0.010 * clamp((z - 0.125) / 0.088) ** 2;

/** How far out the shaft goes in one direction, from how far it goes to the front, back, outside and inside. */
const oval = ([f, b, o, i], a) => { const s = sin(a), c = cos(a), p = 2.25; return ((abs(s) / (s > 0 ? o : i)) ** p + (abs(c) / (c > 0 ? f : b)) ** p) ** (-1 / p); };
const turnTo = (a) => atan2(sin(a), cos(a)); // to within half a turn
/** The lower edge of the gaiter: up over the instep, and down to the sole at the heel, with a point at the corner that laps over. */
const hem = (a) => mix(0.0062, 0.079, step(0.10, 0.98, cos(a))) - 0.012 * exp(-((turnTo(a - LAP - 0.10) / 0.34) ** 2));
const brim = (a) => TOP + 0.007 * exp(-((turnTo(a - LAP - 0.14) / 0.42) ** 2)) + 0.003 * sin(2 * a + 1);
const SKIRT = [0.103, 0.067, 0.0630, 0.0550]; // how far its hem comes to the front, back, outside and inside
/** The gaiter: drawn in by the strap, and flaring from there both ways. */
function gaiter(a, y, folds = 1) {
  const low = y < BELT, f = low ? (BELT - y) / (BELT - hem(a)) : (y - BELT) / (TOP - BELT), waist = oval([0.060, 0.050, 0.051, 0.047], a);
  let r = low ? mix(waist, oval(SKIRT, a), max(f, 0) ** 1.35) : mix(waist, oval([0.069, 0.064, 0.063, 0.055], a), max(f, 0) ** 1.25);
  // Soft folds where it is gathered in, and wider ones opening towards the hem.
  const near = exp(-abs(y - BELT) / 0.022), still = 1 - 0.9 * exp(-((turnTo(a - RING.at) / 0.72) ** 4)); // it lies flat behind the ring
  r += folds * still * (0.0010 * near * (sin(a * 13 + 1.1) + 0.7 * sin(a * 21 + 4)) + (low ? 0.0030 * f * sin(a * 5 + 2.4) : 0.0022 * f * sin(a * 4 + 0.6)));
  return r;
}
/** The collar: loose round the leg, falling open and outwards at the slit. */
const crown = (a) => RIM + 0.012 * exp(-abs(turnTo(a - SLIT)) / 0.5) + 0.004 * sin(2 * a + 2.2);
function collar(a, y) {
  const f = clamp((y - 0.150) / (RIM - 0.150), 0, 1.2), flop = exp(-abs(turnTo(a - SLIT)) / 0.42) * step(0.35, 1.1, f);
  return mix(oval([0.056, 0.050, 0.050, 0.045], a), oval([0.068, 0.066, 0.065, 0.056], a), f ** 1.3) + 0.017 * flop + 0.0024 * f * sin(a * 3 + 0.5) + 0.0012 * sin(a * 7 + y * 60) * f;
}
/** How far the lapped end stands off what it lies over. */
const lifted = (go) => 0.0062 * exp(-go / 0.85);
const round = (a, r, y) => [r * sin(a), y, r * cos(a)];
/** A place on the outside of the gaiter: `a` round and `y` up, `off` it. */
function on(a, y, off = 0, folds = 1) {
  const e = 1e-3, go = (((a - LAP) % TAU) + TAU) % TAU, at = (p, q) => round(p, gaiter(p, q, folds) + lifted(go) + 0.0023, q), p = at(a, y), n = unit(cross(sub(at(a + e, y), at(a - e, y)), sub(at(a, y + e), at(a, y - e))));
  return { p: add(p, n, off), n };
}

// --- Making them --------------------------------------------------------------------

// Closer together near an edge, for its rounded lip and the step where the border ends.
const EDGE = [0, 0.0003, 0.0009, 0.0018, 0.0030, 0.0060, 0.0105, HEM - 0.0012, HEM - 0.0004, HEM + 0.0004, HEM + 0.0012, HEM + 0.0030];
/** A sheet of thick leather wrapped from angle `a0` to `a1`, between two heights, with a raised border along its edges. */
function sheet(kit, { a0, a1, low, high, out, off = () => 0, thick = 0.0046, border = 0.0028, plain = 80, tall = 14, radius = 0.060, bare = () => 0, light }) {
  const long = (a1 - a0) * radius, U = [...EDGE.map((d) => [d / long, d]), ...Array.from({ length: plain - 1 }, (_, i) => { const u = mix(0.020 / long, 1 - 0.020 / long, (i + 1) / plain); return [u, min(u, 1 - u) * long]; }), ...[...EDGE].reverse().map((d) => [1 - d / long, d])];
  const V = [...EDGE.map((d) => [0, d]), ...Array.from({ length: tall - 1 }, (_, i) => [(i + 1) / tall, 0]), ...[...EDGE].reverse().map((d) => [1, d])], over = 0.020;
  const e = 1e-3, outer = [], inner = [];
  for (const [t, d] of V) {
    const A = [], B = [];
    for (const [u, du] of U) {
      const a = mix(a0, a1, u), lo = low(a), hi = high(a), y = t === 0 ? lo + d : t === 1 ? hi - d : mix(lo + over, hi - over, t), dv = min(y - lo, hi - y);
      const at = (p, q) => round(p, out(p, q, u) + off(u), q), p = at(a, y), n = unit(cross(sub(at(a + e, y), at(a - e, y)), sub(at(a, y + e), at(a, y - e))));
      const near = min(du, dv), lip = sqrt(1 - (1 - min(near / 0.0030, 1)) ** 2), band = border * (1 - step(HEM - 0.0012, HEM + 0.0012, near)) * (1 - bare(a, y)), lay = [u * long, y, du, dv];
      const i = kit.put(add(p, n, (thick / 2 + band) * lip), lay, light(a, y, u, false)); A.push(i);
      B.push(near < 1e-9 ? i : kit.put(add(p, n, -(thick / 2) * lip), [u * long, y, 2, 2], light(a, y, u, true)));
    }
    outer.push(A); inner.push(B);
  }
  kit.skin(outer); kit.skin(inner, { flip: true });
}

/** What is under the gaiter keeps inside it. */
function under(x, y, z) {
  const a = atan2(x, z), r = hypot(x, z), k = min(1, (gaiter(a, clamp(y, hem(a), TOP), 0) - 0.0075) / (r || 1)), t = step(hem(a) - 0.005, hem(a) + 0.003, y);
  return [x * mix(1, k, t), y, z * mix(1, k, t)];
}
/** The foot of the boot: a big round toe, running up under the gaiter. */
function vamp(kit) {
  const n = 64, m = 60, from = WIDE.heel + 0.0005, to = WIDE.toe - 0.0030, rows = []; let run = 0, last = null;
  for (let j = 0; j <= n; j++) {
    const q = j / n, z = mix(from, to, 1 - (1 - q) ** 2.2), [o, i] = WIDE(z), k = z > 0.098 ? max(0, 1 - ((z - 0.098) / (to - 0.098)) ** 2.9) ** (1 / 2.1) : 1;
    const high = (0.0705 + 0.0185 * step(0.112, 0.020, z)) * k, out = max(0, o - 0.0022) , in_ = min(0, i + 0.0022), p = 2 / 2.45, y0 = 0.0035 + spring(z);
    const mid = [0, y0 + high, z]; if (last) run += hypot(...sub(mid, last)); last = mid;
    const cut = (c) => { const a = PI * (c / m), x = cos(a), X = sign(x) * abs(x) ** p * (x > 0 ? out : -in_); return under(X, y0 + high * abs(sin(a)) ** p, z); }, far = [0]; for (let c = 1; c <= m; c++) { const [p1, p2] = [cut(c - 1), cut(c)]; far.push(far[c - 1] + hypot(p2[0] - p1[0], p2[1] - p1[1])); }
    rows.push(Array.from({ length: m + 1 }, (_, c) => {
      const [X, Y, Z] = cut(c), ang = atan2(X, Z), r = hypot(X, Z), edge = r - oval(SKIRT, ang);
      const under = mix(0.30, 1, step(-0.012, 0.017, edge)), foot = mix(0.55, 1, step(0, 0.010, Y - y0));
      return kit.put([X, Y, Z], [far[c] - far[m >> 1], run, 1, 1], min(under, foot));
    }));
  }
  kit.skin(rows, { flip: false });
}

function* make() {
  const hide = new Kit(), strap = new Kit(), rubber = new Kit(), steel = new Kit();
  sole(rubber, OUTLINE, { rows: [[-0.020, 0.0050, 0.5], [-0.004, 0.0052, 0.55], [0.0005, 0.0052, 0.8], [0.0030, 0.0042, 1], [0.0042, 0.0020, 1], [0.0040, -0.0008, 1], [0.0026, -0.0026, 0.8], [0.0004, -0.0036, 0.45], [0.0004, -0.0052, 0.45], [0.0022, -0.0064, 0.8], [0.0034, -0.0086, 1], [0.0036, -0.0150, 1], [0.0037, -0.0225, 1], [0.0037, -0.0245, 1], [0.0034, -0.0320, 0.95], [0.0024, -DEEP + 0.0016, 0.9], [0.0004, -DEEP, 0.7], [-0.0110, -DEEP, 0.4], [-0.0135, -DEEP + 0.0020, 0.35], [-0.0150, -DEEP + 0.0100, 0.3], [-0.0300, -DEEP + 0.0105, 0.3]], lugs: 25, cut: [13, 18], top: -0.0245, deep: -0.0075, arch: [-0.030, -0.018, 0.038, 0.054, 0.0070], spring }); vamp(hide);
  yield;
  // The gaiter. Its first end lies outside, its last goes on underneath, flat and tucked in.
  const beneath = (a) => step(LAP + TAU - 0.06, LAP + TAU + 0.05, a);
  const by = (a) => abs(turnTo(a - RING.at)) * 0.055, dark = (a, y) => {
    const belt = by(a) < RING.r - 0.004 ? 1 : 1 - 0.55 * exp(-max(0, abs(y - BELT) - 0.0105) / 0.0055), down = y < BELT - RING.r ? 1 - 0.5 * exp(-max(0, by(a) - 0.0105) / 0.005) : 1, hoop = 1 - 0.35 * exp(-(((hypot(by(a), y - BELT) - RING.r) / 0.0075) ** 2));
    return belt * down * hoop;
  };
  sheet(hide, { a0: LAP, a1: LAP + TAU + 0.45, low: hem, high: brim, out: gaiter, off: (u) => lifted(u * (TAU + 0.45)) - 0.0048 * beneath(LAP + u * (TAU + 0.45)), bare: beneath, plain: 120, tall: 22, light: (a, y, u, inside) => (inside ? 0.38 : dark(a, y) * (u > 0.9 ? mix(1, 0.45, exp(-max(0, (LAP + TAU) - a) / 0.09)) : 1)) });
  yield;
  // The collar, standing open at the front of the outside.
  const open = 0.10;
  sheet(hide, { a0: SLIT + open, a1: SLIT + TAU - open, low: () => 0.148, high: crown, out: (a, y, u) => collar(a, y), plain: 90, tall: 14, radius: 0.063, light: (a, y, u, inside) => (inside ? mix(0.22, 0.85, exp(-(crown(a) - y) / 0.030)) : mix(0.35, 1, step(-0.002, 0.016, y - brim(a)))) });

  yield;
  // The strap goes through the ring from the front and from behind, and a third drops from it round the sole.
  const R = RING.r, near = (a, y) => gaiter(a, y), round_ = (d) => d / near(RING.at, BELT);
  const ringed = (d, base) => { const t = abs(d - R) / (RING.tube + 0.0030); return base + (t < 1 ? (RING.off + RING.tube - base) * sqrt(1 - t * t) : 0); }; // up and over the bar of the ring
  const wideStrap = 0.0205, w = 0.0024, belt = [], first = RING.at + round_(R - 0.006), whole = TAU - 2 * round_(R - 0.006);
  for (let i = 0; i <= 190; i++) { const a = first + (whole * i) / 190; const d = min(i / 190, 1 - i / 190) * whole * near(a, BELT) + R - 0.006; belt.push(on(a, BELT, min(0.0012 + 0.0040 * exp(-(((d - R) / 0.014) ** 2)), 0.004) + 0.0028 * step(0.34, 0.0, abs(turnTo(a - LAP - 0.12))) + 0.0015, 0.12)); }
  strap.strip(belt, wideStrap, w);
  yield;
  // Each end is folded back over the ring and riveted.
  const fold = (way, reach) => { const path = []; for (let i = 0; i <= 44; i++) { const d = mix(R - 0.0115, R + reach, i / 44), up = ringed(d, d < R ? 0.0006 : 0.0064); path.push(way(d, up)); } return path; };
  const fore = (d, up) => on(RING.at - round_(d), BELT, up), aft = (d, up) => on(RING.at + round_(d), BELT, up), dropped = (d, up) => on(RING.at, BELT - d, up);
  strap.strip(fold(fore, 0.0255), wideStrap - 0.0012, 0.0026, { ends: 0.75 }); strap.strip(fold(aft, 0.0215), wideStrap - 0.0012, 0.0026, { ends: 0.75 });
  { const pts = fold(dropped, 0.012), z = on(RING.at, 0.05).p[2], o = WIDE(z)[0], tail = [[0.0668, 0.0085], [0.0632, -0.0040], [o + 0.0086, -0.0150], [o + 0.0080, -0.0250], [o + 0.0064, -DEEP + 0.0085], [o - 0.002, -DEEP + 0.0050], [o - 0.022, -DEEP + 0.0050]];
    for (const y of [0.052, 0.036, 0.0200]) pts.push(on(RING.at, y, 0.0040));
    const rough = [...pts.map((q) => q.p), ...tail.map(([x, y]) => [x, y, z])], c = new THREE.CatmullRomCurve3(rough.map((q) => new THREE.Vector3(...q)), false, 'centripetal').getSpacedPoints(120).map((v) => [v.x, v.y, v.z]);
    strap.strip(c.map((p, i) => { const T = unit(sub(c[min(120, i + 1)], c[max(0, i - 1)])); return { p, n: unit(cross([0, 0, -1], T).map((v) => -v)) }; }), wideStrap - 0.0005, 0.0028); }

  yield;
  // The ring itself, a stiff circle that only half follows the curve of the boot.
  const C = on(RING.at, BELT, RING.off), acrossTo = unit(cross([0, 1, 0], C.n)), flat = (a, b, off) => add(add(add(C.p, acrossTo, a), [0, 1, 0], b), C.n, off - RING.off), bent = (a, b, off) => on(RING.at + round_(a), BELT + b, off);
  const circle = (x, y, r, off, how, n = 72) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, a = x + cos(t) * r, b = y + sin(t) * r, p = flat(a, b, off), q = bent(a, b, off); return { p: p.map((v, k) => mix(v, q.p[k], how)), n: C.n.map((v, k) => mix(v, q.n[k], how)) }; });
  steel.hoop(circle(0, 0, R, RING.off, 0.35), RING.tube, { sides: 20 });
  for (const [way, d] of [[fore, R + 0.0165], [aft, R + 0.0135]]) { const q = way(d, 0.0064 + 0.0030), s = unit(cross(q.n, [0, 1, 0])), t = cross(q.n, s); steel.hoop(Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU; return { p: add(add(q.p, s, cos(a) * 0.0027), t, sin(a) * 0.0027), n: q.n }; }), 0.0011, { sides: 10 }); }

  yield;
  // The mark behind the ring: a triangle on its point, raised in the leather, and a small dark ring with three knobs on it.
  const tri = [[-0.0465, 0.0240], [0.0465, 0.0240], [0, -0.0470]];
  for (let i = 0; i < 3; i++) { const p = tri[i], q = tri[(i + 1) % 3]; hide.strip(Array.from({ length: 30 }, (_, k) => { const t = k / 29; return bent(-mix(p[0], q[0], t), mix(p[1], q[1], t), 0.0002); }), 0.0056, 0.0032, { ends: 0.5 }); }
  strap.hoop(circle(0, 0, 0.0150, 0.0012, 1, 54), 0.0023, { sides: 10, flat: 0.8 });
  for (const t of [90, 210, 330]) { const x = cos(t * DEG) * 0.0150, y = sin(t * DEG) * 0.0150; strap.hoop(circle(x, y, 0.0056, 0.0024, 1, 30), 0.0019, { sides: 10 }); const c = bent(x, y, 0.0036), rim = circle(x, y, 0.0050, 0.0026, 1, 30).map((q) => hide.put(q.p, [0, 0, 1, 1], 0.75)), m = hide.put(c.p, [0, 0, 1, 1], 0.95); rim.forEach((a, i) => hide.idx.push(m, a, rim[(i + 1) % rim.length])); }
  return { hide, strap, rubber, steel };
}

// --- What they are made of ------------------------------------------------------------

const MADE = {
  hide: () => material({ roughness: 0.74, specularIntensity: 0.42, sheen: 0.35, sheenRoughness: 0.6, sew: 0.0118, fold: 1, rub: 0.16 }),
  strap: () => material({ color: '#29282a', roughness: 0.48, specularIntensity: 0.55, sew: 0.0026, stitch: 0.0044, grain: 0.00004, rub: 0.5 }),
  rubber: () => material({ color: '#373738', roughness: 0.80, specularIntensity: 0.35, grain: 0.00009 }),
  steel: () => material({ color: '#cfcfcb', roughness: 0.27, metalness: 1, grain: 0.000012 }),
};

export class Boots extends Pair {
  constructor(figure) { super(figure, { name: 'boots', make, made: MADE, deep: DEEP, inside: (y) => collar(PI / 2, y) - 0.003 }); }
  /** The knobs and rings on the outside stand out over less than a centimetre, which is finer than the skin's points, so close jeans need more room there or they come through. */
  spare(P, N, out) { for (let v = 0; v < out.length; v++) if (out[v]) out[v] += 0.004 * step(0.35, 0.75, N[v * 3] * sign(P[v * 3])) * step(0.025, 0.045, P[v * 3 + 1] / this.k) * step(0.170, 0.140, P[v * 3 + 1] / this.k); }
}
