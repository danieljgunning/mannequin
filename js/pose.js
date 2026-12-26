// Ways to stand. Everything is cut, fitted and measured on the plain standing body, and the finished
// result is bent into the pose here, so a pose never changes the shape or the fit.
// The spine and head turn by set angles. Feet are given places to be and arms a way to hang, and the limbs
// are worked out from those, so that they still stand and clear the body on a longer, fuller or broader figure.

import { digest, once } from './kept.js';
import { slowly } from './pace.js';

/** Angles in degrees: turn is to her left, bow is forwards, tip is towards her right. Steps and shifts in metres. */
export const POSES = {
  // She stands as she was made. He stands easy: the weight mostly on his right leg, the other foot a little out and forward,
  // square shoulders, and his arms loose with a soft bend at the elbow.
  stand: {
    name: 'Standing', view: 'front',
    his: {
      hips: { turn: 4, bow: 0, tip: -2.5, shift: [-0.026, 0, 0] },
      spine: { turn: -3, bow: -2, tip: 4 },
      neck: { turn: 5, bow: 1, tip: -1 }, head: { turn: 6, bow: 1, tip: -1 },
      collar: { L: { turn: 0, tip: 0 }, R: { turn: 0, tip: 0 } },
      step: { L: { by: [0.050, 0, 0.050], turn: 20 }, R: { by: [-0.014, 0, -0.010], turn: 9 } },
      arms: {
        L: { way: [0.13, -0.97, 0.10], reach: 0.965, elbow: [0.55, 0, -0.85], curl: [10, 16, 20, 4] },
        R: { way: [-0.12, -0.97, 0.05], reach: 0.978, elbow: [-0.5, 0, -0.85], curl: [12, 18, 22, 4] },
      },
    },
  },
  shoulder: {
    name: 'Over the shoulder', view: 'shoulder',
    hips: { turn: -9, bow: 2, tip: -5, shift: [-0.034, 0, 0.004] }, // the weight on her right leg, and the other hip let down
    spine: { turn: -24, bow: -4, tip: 8 },
    neck: { turn: -34, bow: 3, tip: -3 }, head: { turn: -28, bow: 5, tip: -4 },
    collar: { L: { turn: -4, tip: -2 }, R: { turn: -4, tip: 2 } },
    step: { L: { by: [0.022, 0, 0.100], turn: 18 }, R: { by: [0.012, 0, 0], turn: 3 } },
    // Both arms hang loose. `way` is from shoulder to wrist, `reach` how nearly straight, `elbow` where that points, `curl` the fingers.
    arms: {
      L: { way: [0.10, -0.97, 0.16], reach: 0.972, elbow: [0.5, 0, -0.85], curl: [2, 5, 4, 0] },
      R: { way: [-0.12, -0.98, 0.06], reach: 0.962, elbow: [-0.45, 0, -0.9], curl: [4, 8, 6, 2] },
    },
  },
  // Hips pushed forward over long legs, the body leaning away behind them, hands on her hips and a cool look off to one side.
  lean: {
    name: 'Hands on hips', view: 'lean', hers: true,
    hips: { turn: 6, bow: -14, tip: 4, shift: [0.024, 0, 0.100] },
    spine: { turn: -10, bow: -21, tip: -8 },
    neck: { turn: -12, bow: 15, tip: 4 }, head: { turn: -14, bow: 13, tip: 3 },
    collar: { L: { turn: -4, tip: 7 }, R: { turn: 6, tip: -3 } },
    step: { L: { by: [0.050, 0, -0.010], turn: 24 }, R: { by: [-0.030, 0, 0.085], turn: 6 } },
    // A hand laid on the skin: the palm `at` one spot, `off` it by its own thickness, and the fingers pointing `to` another. Degrees round from her side
    // towards the front, and metres up from the hip joint. `elbow` is where that points.
    arms: {
      L: { hold: { at: [8, 0.065], to: [42, 0.010], off: 0.029 }, elbow: [0.75, 0.1, -0.75], curl: [-5, -2, -14, -20] },
      R: { hold: { at: [8, 0.065], to: [42, 0.010], off: 0.029 }, elbow: [-0.80, 0.1, -0.60], curl: [-5, -2, -14, -20] },
    },
  },
};

/** The way to stand that goes by this name, on her or on him. */
export const stance = (name, form) => { let p = POSES[name] || POSES.stand; if (form > 0.5 && p.hers) p = POSES.stand; return (form > 0.5 && p.his) || p; };

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Turns, as quaternions [x, y, z, w].
const NONE = [0, 0, 0, 1];
const about = (axis, angle) => { const s = Math.sin(angle / 2), a = unit(axis); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)]; };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const undo = (q) => [-q[0], -q[1], -q[2], q[3]];
const spin = (q, v) => { const t = cross(q, v).map((x) => x * 2); return add(add(v, t, q[3]), cross(q, t)); };
const swing = (a, b) => { a = unit(a); b = unit(b); const c = cross(a, b), l = len(c); return l < 1e-7 ? NONE : about(c, Math.atan2(l, dot(a, b))); };
/** How far a turn goes round an axis. */
const twist = (q, axis) => { const a = 2 * Math.atan2(dot(q, axis), q[3]); return Math.atan2(Math.sin(a), Math.cos(a)); };
/** Part of a turn. */
const part = (q, t) => { if (q[3] < 0) q = q.map((v) => -v); const l = Math.hypot(q[0], q[1], q[2]); return l < 1e-9 ? NONE : about(q, 2 * Math.atan2(l, q[3]) * t); };
const euler = ({ turn = 0, bow = 0, tip = 0 }, k = 1) => mul(about([0, 1, 0], turn * RAD * k), mul(about([1, 0, 0], bow * RAD * k), about([0, 0, 1], tip * RAD * k)));
/** The turn that takes one pair of directions to another, the first of each exactly. */
const align = (a, n, b, m) => { const q = swing(a, b), k = spin(q, n), f = unit(b), p = unit(add(k, f, -dot(k, f))), r = unit(add(m, f, -dot(m, f))); return mul(about(f, Math.atan2(dot(cross(p, r), f), dot(p, r))), q); };

const SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], NECK = ['neck01', 'neck02', 'neck03'];
// Where a hanging hand points, and its thumb, as tools/stance.py sets it.
const HAND = { long: unit([0, -0.975, 0.2]), thumb: [-0.30, 0.1, 0.95] }, HANG = -0.56;

export class Poser {
  /** `rest` is the plain body, which the bones are worked out on. */
  constructor(body, rest) {
    this.body = body; this.rest = rest; this.pose = POSES.stand; this.was = null; this.amount = 1; // how far it has gone from `was` to `pose`
    this.names = body.bones.map(([n]) => n); this.up = body.bones.map(([, p]) => p);
    this.at = Object.fromEntries(this.names.map((n, i) => [n, i]));
  }

  /** Each point's four strongest bones, for bending the skin. Worked out ahead if there is time, or else when first needed. */
  ready() { return (this.coming ||= slowly(once(`bones ${digest(this.rest.positions)}`, ['pose.js', 'body.js'], () => this.learning())).then((it) => { if (!this.which) this.know(it); })); }
  learn() { const work = this.learning(); let r; do r = work.next(); while (!r.done); this.know(r.value); }
  know({ which, share, seams }) { this.which = which; this.share = share; this.seams = seams; this.turns = new Float32Array(this.body.count * 8); }
  /** They are smoothed like the surface. */
  *learning() {
    const { body, rest } = this, B = this.names.length, V = body.coarseCount, n = body.count, all = new Float32Array(n * B), rough = new Float32Array(V * B);
    for (let i = 0; i < V * 4; i++) rough[(i >> 2) * B + body.follows[i]] += body.share[i] / 255;
    // Each bend is spread over a little more skin than the library does, or a turned neck and the armpits crease. Not the hands.
    const { ends } = body, hand = this.names.map((n) => /wrist|finger|thumb/.test(n)), first = new Uint32Array(V + 1), next = new Uint32Array(ends.length); // each point's neighbours, from `first` on
    for (const v of ends) first[v + 1]++; for (let v = 0; v < V; v++) first[v + 1] += first[v];
    { const at = first.slice(); for (let e = 0; e < ends.length; e += 2) { next[at[ends[e]]++] = ends[e + 1]; next[at[ends[e + 1]]++] = ends[e]; } }
    /** Take each of some points part of the way to the average of itself and its neighbours, over and over. */
    const relax = function* (rounds, some, far) { const was = new Float32Array(V * B), sum = new Float32Array(B); was.set(rough); for (let t = 0; t < rounds; t++, yield) {
      for (const v of some) { const o = v * B, k = 1 / (1 + first[v + 1] - first[v]), f = far[v]; for (let b = 0; b < B; b++) sum[b] = was[o + b]; for (let i = first[v]; i < first[v + 1]; i++) { const q = next[i] * B; for (let b = 0; b < B; b++) sum[b] += was[q + b]; } for (let b = 0; b < B; b++) rough[o + b] = was[o + b] + f * (sum[b] * k - was[o + b]); }
      for (const v of some) for (let b = v * B; b < v * B + B; b++) was[b] = rough[b];
    } };
    const every = Uint32Array.from({ length: V }, (_, v) => v); yield* relax(8, every.filter((v) => !hand.some((is, b) => is && rough[v * B + b] > 0.02)), new Float32Array(V).fill(1));
    // Wider still round the neck and shoulders, or turning the head draws lines in the skin.
    const { positions: P, joints: J } = rest, S = J['l-shoulder'], loose = Float32Array.from({ length: V }, (_, v) => clamp((P[v * 3 + 1] - S[1] + 0.14) / 0.05, 0, 1) * clamp((S[0] + 0.09 - Math.abs(P[v * 3])) / 0.06, 0, 1) * clamp((J.neck[1] + 0.09 - P[v * 3 + 1]) / 0.03, 0, 1));
    yield* relax(24, every.filter((v) => loose[v]), loose);
    const some = new Float32Array(V * 3), fine = new Float32Array(n * 3);
    for (let b = 0; b < B; b += 3, yield) {
      for (let v = 0; v < V; v++) for (let k = 0; k < 3; k++) some[v * 3 + k] = b + k < B ? rough[v * B + b + k] : 0;
      body.subdivide(some, fine);
      for (let v = 0; v < n; v++) for (let k = 0; k < 3 && b + k < B; k++) all[v * B + b + k] = fine[v * 3 + k];
    }
    const which = new Uint8Array(n * 4), share = new Float32Array(n * 4), strongest = (v) => {
      let sum = 0;
      for (let k = 0; k < 4; k++) { let best = 0, most = -1; for (let b = 0; b < B; b++) if (all[v * B + b] > most) { most = all[v * B + b]; best = b; } which[v * 4 + k] = best; share[v * 4 + k] = Math.max(0, most); sum += Math.max(0, most); all[v * B + best] = -1; }
      for (let k = 0; k < 4; k++) share[v * 4 + k] /= sum;
    };
    for (let v = 0; v < n; v++) { strongest(v); if (v % 2000 === 0) yield; }
    // A joint with no marker of its own sits in the middle of the skin that its two bones share.
    const seams = {};
    for (const b of [...SPINE, ...NECK, ...['L', 'R'].flatMap((s) => ['fingers1.', 'fingers2.', 'fingers3.', 'thumb1.', 'thumb2.'].map((f) => f + s))]) {
      const i = this.at[b], p = this.up[i], list = [];
      for (let v = 0; v < V; v++) { const w = rough[v * B + i] * rough[v * B + p]; if (w > 0.02) list.push([v, w]); }
      seams[b] = list;
    }
    return { which, share, seams };
  }

  /** Where every joint is on the standing body, arms hanging. */
  joints() {
    const { body, seams } = this, J = body.joints, P = body.posed, S = J['l-shoulder'], c = Math.cos(body.angle), s = Math.sin(body.angle), at = {};
    const hang = ([x, y, z]) => [S[0] + (x - S[0]) * c - (y - S[1]) * s, S[1] + (x - S[0]) * s + (y - S[1]) * c, z];
    for (const b in seams) { const q = [0, 0, 0]; let sum = 0; for (const [v, w] of seams[b]) { for (let k = 0; k < 3; k++) q[k] += P[v * 3 + k] * w; sum += w; } at[b] = q.map((v) => v / sum); }
    for (const b of [...SPINE, ...NECK]) at[b][0] = 0;
    at.root = J.pelvis; at.head = J.head;
    const left = { clavicle: J['l-clavicle'], upperarm01: S, upperarm02: S, lowerarm01: hang(J['l-elbow']), lowerarm02: hang(J['l-elbow']), wrist: hang(J['l-hand']), upperleg01: J['l-upper-leg'], lowerleg01: J['l-knee'], foot: J['l-ankle'] };
    for (const b in left) { const [x, y, z] = left[b]; at[`${b}.L`] = [x, y, z]; at[`${b}.R`] = [-x, y, z]; }
    return at;
  }

  /** Set off for another pose from wherever the body is now. */
  strike(pose) { this.was = this.on ? this.now(this.amount) : null; this.pose = pose; this.amount = 0; if (pose.hips || this.was) this.solve(); }
  /** Work the pose out for the body as it is now. */
  solve() {
    if (!this.which) this.learn();
    const { pose, body } = this, C = this.joints(); if (!pose.hips) { this.C = C; this.goal = null; this.take(this.amount); return; } // back to the plain body
    const Q = {}, to = {}; // each bone's turn, and where its joint ends up
    const go = (b, p) => add(to[b], spin(Q[b], sub(p, C[b]))), set = (b, q, where) => { Q[b] = q; to[b] = where; };
    const child = (b, q) => { const p = this.names[this.up[this.at[b]]]; set(b, mul(Q[p], q), go(p, C[b])); };

    // The hips tip over the leg that takes the weight, and come down until both feet can reach the floor.
    const rest = C['upperleg01.R'], hips = euler(pose.hips), base = add(add(rest, spin(hips, sub(C.root, rest))), pose.hips.shift);
    set('root', hips, base);
    const step = {}; for (const s of ['L', 'R']) step[s] = add(C[`foot.${s}`], pose.step[s].by);
    for (let k = 0; k < 6; k++) for (const s of ['L', 'R']) {
      const H = go('root', C[`upperleg01.${s}`]), long = 0.9994 * (len(sub(C[`lowerleg01.${s}`], C[`upperleg01.${s}`])) + len(sub(C[`foot.${s}`], C[`lowerleg01.${s}`]))), over = len(sub(H, step[s])) - long;
      if (over > 0) to.root = add(to.root, [0, -over * 1.02, 0]);
    }
    for (const s of ['L', 'R']) {
      const a = `upperleg01.${s}`, b = `lowerleg01.${s}`, f = `foot.${s}`, H = go('root', C[a]), toe = pose.step[s].turn * (s === 'L' ? 1 : -1) * RAD, K = this.bend(H, step[s], len(sub(C[b], C[a])), len(sub(C[f], C[b])), [Math.sin(toe), 0, 1]);
      set(a, swing(sub(C[b], C[a]), sub(K, H)), H); set(b, swing(sub(C[f], C[b]), sub(step[s], K)), K); set(f, about([0, 1, 0], toe), step[s]);
    }
    for (const b of SPINE) child(b, euler(pose.spine, 1 / SPINE.length));
    for (const b of NECK) child(b, euler(pose.neck, 1 / NECK.length));
    child('head', euler(pose.head));
    for (const s of ['L', 'R']) child(`clavicle.${s}`, euler(pose.collar[s]));

    // Everything but the arms is where it will be, so now it is known what they must keep clear of.
    for (const b of this.names) if (!Q[b]) child(b, NONE);
    this.settle(C, Q, to, 1);
    for (const s of ['L', 'R']) this.arm(s, C, Q, to, go, set, child);
    this.finish(C, Q, to);
  }

  /** The middle joint of a limb between two ends, bent towards `way`. */
  bend(a, c, l1, l2, way) {
    const line = sub(c, a), d = clamp(len(line), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9999), u = unit(line), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    return add(add(a, u, x), unit(add(way, u, -dot(way, u))), h);
  }

  /** How far out to one side the body comes, looked at from there. */
  side(k) {
    const { body, turns } = this, P = body.posed, W = 40, wide = new Float32Array(W * 100).fill(-1), q = [0, 0, 0];
    for (let v = 0; v < body.count; v += 2) { if (Math.abs(body.arm[v]) > 0.05 || P[v * 3 + 1] > 1.4) continue; this.carry(turns, v * 8, P, v * 3, q); const c = Math.floor(q[2] / 0.02) + 20, r = Math.floor(q[1] / 0.02); if (c >= 0 && c < W && r >= 0 && r < 100 && q[0] * k > wide[r * W + c]) wide[r * W + c] = q[0] * k; }
    return ([, y, z]) => { const c = Math.floor(z / 0.02) + 20, r = Math.floor(y / 0.02); let x = -1; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (c + i >= 0 && c + i < W && r + j >= 0 && r + j < 100) x = Math.max(x, wide[(r + j) * W + c + i]); return x; };
  }

  /** A spot on the skin of the hips, where the pose has taken it, and the way it faces. `round` in degrees from the side to the front, `up` from the hip joint. */
  spot(k, [round, up]) {
    const { body, turns } = this, P = body.posed, N = body.normals, hip = body.joints['l-upper-leg'], y = hip[1] + up, a = round * RAD, p = [0, 0, 0], n = [0, 0, 0], q = [0, 0, 0], m = [0, 0, 0]; let sum = 0;
    for (let v = 0; v < body.count; v++) {
      const o = v * 3, h = (P[o + 1] - y) / 0.008; if (h > 2.5 || h < -2.5 || P[o] * k < 0 || Math.abs(body.arm[v]) > 0.05) continue;
      const r = (Math.atan2(P[o + 2] - hip[2], P[o] * k) - a) / 0.06; if (r > 2.5 || r < -2.5) continue;
      const w = Math.exp(-h * h - r * r); this.carry(turns, v * 8, P, o, q, 0, N, m); sum += w; for (let i = 0; i < 3; i++) { p[i] += q[i] * w; n[i] += m[i] * w; }
    }
    return { p: p.map((v) => v / sum), n: unit(n) };
  }

  /** An arm hangs loose from the shoulder, only as far out as this body needs, or has its hand on her hip. */
  arm(s, C, Q, to, go, set, child) {
    const k = s === 'L' ? 1 : -1, loose = this.pose.arms[s], { hold } = loose, [u, e, w] = ['upperarm01', 'lowerarm01', 'wrist'].map((b) => `${b}.${s}`), side = hold ? null : this.side(k);
    const tilt = about([0, 0, 1], this.body.angle - HANG), flip = ([x, y, z]) => [x * k, y, z], long = spin(tilt, HAND.long), thumb = spin(tilt, HAND.thumb), H = { long: flip(long), palm: flip(unit(cross(long, thumb))) };
    const d0 = sub(C[e], C[u]), f0 = sub(C[w], C[e]), S = go(`clavicle.${s}`, C[u]), l1 = len(d0), l2 = len(f0);
    const limb = (out, on) => { const W = add(S, unit(add(loose.way, [out * k, 0, on])), (l1 + l2) * loose.reach), E = this.bend(S, W, l1, l2, loose.elbow); return { E, W, end: add(W, unit(sub(W, E)), 0.15) }; };
    // How far it sinks into the body. The top of the arm belongs against the ribs, so that isn't looked at.
    const sunk = ({ E, W, end }) => { let sum = 0; for (const [p, q, r, from] of [[S, E, 0.040, 5], [E, W, 0.038, 0], [W, end, 0.030, 0]]) { let deep = 0; for (let i = from; i <= 8; i++) { const o = between(p, q, i / 8), x = side(o); if (x > -0.5) deep = Math.max(deep, x + r - o[0] * k); } sum += deep; } return sum; };
    let best = null, hand = null;
    const look = (out, on) => { const a = limb(out, on), cost = Math.abs(out) + Math.abs(on) * 0.8 + sunk(a) * 20; if (!best || cost < best.cost) best = { ...a, cost, out, on }; };
    if (hold) {
      const a = this.spot(k, hold.at), b = this.spot(k, hold.to), way = sub(b.p, a.p), long = unit(add(way, a.n, -dot(way, a.n))), W = add(add(a.p, a.n, hold.off), long, -0.075); // flat on the skin under the palm
      best = { W, E: this.bend(S, W, l1, l2, loose.elbow) }; hand = { long, palm: a.n.map((v) => -v) };
    } else for (let on = -0.08; on < 0.17; on += 0.04) for (let out = -0.06; out < 0.5; out += 0.04) look(out, on);
    if (!hold) { const { out, on } = best; for (const j of [-0.04, 0, 0.04]) for (let i = -0.03; i < 0.035; i += 0.01) look(out + i, clamp(on + j, -0.08, 0.16)); } // roughly first, then closely round the best
    const { E, W } = best, n0 = cross(d0, f0), d1 = sub(E, S), f1 = sub(W, E), n1 = cross(d1, f1), collar = Q[`clavicle.${s}`];
    // The elbow only bends one way, so the upper arm turns to suit, half of it before the middle.
    const up = align(d0, n0, d1, n1), plain = mul(swing(spin(collar, d0), d1), collar), ud = unit(d1), roll = twist(mul(up, undo(plain)), ud);
    set(u, mul(about(ud, roll * 0.5), plain), S); set(`upperarm02.${s}`, up, S);
    // The hand goes on from the forearm, dropping a little, with its palm to the thigh.
    const fore = align(f0, n0, f1, n1), fd = unit(f1), palm = hand ? align(H.long, H.palm, hand.long, hand.palm) : align(H.long, H.palm, unit(add(fd, [0, -0.35, 0])), spin(part(collar, 0.5), H.palm)), over = twist(mul(palm, undo(fore)), fd);
    set(e, mul(about(fd, over * 0.25), fore), E); set(`lowerarm02.${s}`, mul(about(fd, over * 0.65), fore), E); set(w, palm, W);
    const axis = cross(H.long, H.palm);
    ['fingers1', 'fingers2', 'fingers3', 'thumb1'].forEach((b, i) => child(`${b}.${s}`, about(axis, loose.curl[i] * RAD))); child(`thumb2.${s}`, NONE);
  }

  /** Keep each bone's turn from its parent, so the pose can be taken part of the way. */
  finish(C, Q, to) {
    this.C = C; const local = this.names.map((b, i) => { const p = this.names[this.up[i]]; return p ? mul(undo(Q[p]), Q[b]) : Q[b]; }); const shift = sub(to.root, C.root);
    // Where a joint was moved off its parent, in the parent's own directions.
    const slip = this.names.map((b, i) => { const p = this.names[this.up[i]]; return p ? sub(spin(undo(Q[p]), sub(to[b], to[p])), sub(C[b], C[p])) : [0, 0, 0]; });
    this.goal = { local, shift, slip };
    this.take(this.amount);
  }
  /** Every turn, part of the way between two poses. Either may be the plain body, which has none. */
  now(t) {
    const { was, goal } = this, O = [0, 0, 0], a = (k, i) => was?.[k][i], b = (k, i) => goal?.[k][i];
    return { local: this.names.map((_, i) => { const p = a('local', i) || NONE, q = b('local', i) || NONE; return mul(p, part(mul(undo(p), q), t)); }), slip: this.names.map((_, i) => between(a('slip', i) || O, b('slip', i) || O, t)), shift: between(was?.shift || O, goal?.shift || O, t) };
  }
  take(t) {
    this.amount = t; if (t >= 1) this.was = null; if (!this.on) return;
    const { C, names, up } = this, { local, slip, shift } = this.now(t), Q = {}, to = {};
    names.forEach((b, i) => { const p = names[up[i]], q = local[i]; if (!p) { Q[b] = q; to[b] = add(C[b], shift); } else { Q[b] = mul(Q[p], q); to[b] = add(to[p], spin(Q[p], add(sub(C[b], C[p]), slip[i]))); } });
    this.settle(C, Q, to);
  }

  /** Blend the bones at every point. Turn and shift are blended together (dual quaternions), which keeps a twisted neck or arm full. */
  settle(C, Q, to) {
    const { names, which, share, turns } = this, D = new Float64Array(names.length * 8), n = share.length;
    names.forEach((b, i) => { let q = Q[b]; if (dot(q, Q.root) + q[3] * Q.root[3] < 0) q = q.map((v) => -v); const t = sub(to[b], spin(q, C[b])), d = mul([...t, 0], q); for (let k = 0; k < 4; k++) { D[i * 8 + k] = q[k]; D[i * 8 + 4 + k] = d[k] / 2; } });
    for (let i = 0; i < n; i += 4) {
      const o = i * 2;
      for (let k = 0; k < 8; k++) turns[o + k] = share[i] * D[which[i] * 8 + k] + share[i + 1] * D[which[i + 1] * 8 + k] + share[i + 2] * D[which[i + 2] * 8 + k] + share[i + 3] * D[which[i + 3] * 8 + k];
    }
  }

  /** Move one point by a blend, and turn a direction with it. */
  carry(T, o, P, p, out, r = 0, N = null, away = null) {
    let x = T[o], y = T[o + 1], z = T[o + 2], w = T[o + 3]; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    x *= l; y *= l; z *= l; w *= l; const a = T[o + 4] * l, b = T[o + 5] * l, c = T[o + 6] * l, d = T[o + 7] * l;
    const px = P[p], py = P[p + 1], pz = P[p + 2], tx = 2 * (y * pz - z * py), ty = 2 * (z * px - x * pz), tz = 2 * (x * py - y * px);
    if (N) { const nx = N[p], ny = N[p + 1], nz = N[p + 2], ux = 2 * (y * nz - z * ny), uy = 2 * (z * nx - x * nz), uz = 2 * (x * ny - y * nx); away[r] = nx + w * ux + y * uz - z * uy; away[r + 1] = ny + w * uy + z * ux - x * uz; away[r + 2] = nz + w * uz + x * uy - y * ux; }
    out[r] = px + w * tx + y * tz - z * ty + 2 * (w * a - d * x + y * c - z * b);
    out[r + 1] = py + w * ty + z * tx - x * tz + 2 * (w * b - d * y + z * a - x * c);
    out[r + 2] = pz + w * tz + x * ty - y * tx + 2 * (w * c - d * z + x * b - y * a);
    return out;
  }

  get on() { return Boolean(this.pose.hips ? this.was || this.amount > 0 : this.was); }
  /** The whole skin, moved. */
  whole(P, out) { for (let v = 0, n = this.body.count; v < n; v++) this.carry(this.turns, v * 8, P, v * 3, out, v * 3); }
  /** Points laid on the skin go the way of the three skin points each belongs to. `who` gives those for each point. */
  laid(who, P, N, out, away) {
    const T = new Float32Array(8), { turns } = this;
    for (let o = 0; o < who.length; o++) { const { i, w } = who[o]; for (let k = 0; k < 8; k++) T[k] = turns[i[0] * 8 + k] * w[0] + turns[i[1] * 8 + k] * w[1] + turns[i[2] * 8 + k] * w[2]; this.carry(T, 0, P, o * 3, out, o * 3, N, away); }
  }
}
