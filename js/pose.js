// Ways to stand. Everything is cut, fitted and measured on the plain standing body, and the finished
// result is bent into the pose here, so a pose never changes the shape or the fit.
// The spine and head turn by set angles. Hands and feet are given places to be, and the limbs worked out
// from those, so that they still meet on a longer, fuller or broader figure.

/** Angles in degrees: turn is to her left, bow is forwards, tip is towards her right. Steps and shifts in metres. */
export const POSES = {
  stand: { name: 'Standing', view: 'front' },
  shoulder: {
    name: 'Over the shoulder', view: 'shoulder',
    hips: { turn: 0, bow: 8, tip: -4, shift: [-0.018, 0, 0] }, // the weight on her right leg
    spine: { turn: -30, bow: -12, tip: 7 },
    neck: { turn: -38, bow: 2, tip: -2 }, head: { turn: -29, bow: 5, tip: -3 },
    collar: { L: { turn: -9, tip: 0 }, R: { turn: -5, tip: 0 } },
    step: { L: { by: [-0.012, 0, 0.075], turn: 8 }, R: { by: [0, 0, 0], turn: 0 } },
  },
};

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
  constructor(body) {
    this.body = body; this.pose = POSES.stand; this.amount = 0;
    this.names = body.bones.map(([n]) => n); this.up = body.bones.map(([, p]) => p);
    this.at = Object.fromEntries(this.names.map((n, i) => [n, i]));
  }

  /** Each point's four strongest bones, smoothed like the surface. Worked out when first needed. */
  learn() {
    const { body } = this, B = this.names.length, V = body.coarseCount, n = body.count, all = new Float32Array(n * B), rough = new Float32Array(V * B);
    for (let i = 0; i < V * 4; i++) rough[(i >> 2) * B + body.follows[i]] += body.share[i] / 255;
    // Each bend is spread over a little more skin than the library does, or a turned neck and the armpits crease. Not the hands.
    const { ends } = body, fixed = Uint8Array.from({ length: V }, (_, v) => { for (let b = 0; b < B; b++) if (/wrist|finger|thumb/.test(this.names[b]) && rough[v * B + b] > 0.02) return 1; return 0; });
    for (let t = 0; t < 8; t++) {
      const was = rough.slice(), n = new Float32Array(V).fill(1);
      for (let e = 0; e < ends.length; e += 2) { const p = ends[e], q = ends[e + 1]; n[p]++; n[q]++; for (let b = 0; b < B; b++) { rough[p * B + b] += was[q * B + b]; rough[q * B + b] += was[p * B + b]; } }
      for (let v = 0; v < V; v++) for (let b = 0; b < B; b++) rough[v * B + b] = fixed[v] ? was[v * B + b] : rough[v * B + b] / n[v];
    }
    // Wider still round the neck and shoulders, or turning the head draws lines in the skin.
    const S = body.joints['l-shoulder'], loose = Float32Array.from({ length: V }, (_, v) => clamp((body.positions[v * 3 + 1] - S[1] + 0.14) / 0.05, 0, 1) * clamp((S[0] + 0.09 - Math.abs(body.positions[v * 3])) / 0.06, 0, 1) * clamp((body.joints.neck[1] + 0.09 - body.positions[v * 3 + 1]) / 0.03, 0, 1));
    for (let t = 0; t < 24; t++) {
      const was = rough.slice(), sum = rough.slice(), n = new Float32Array(V).fill(1);
      for (let e = 0; e < ends.length; e += 2) { const p = ends[e], q = ends[e + 1]; if (!loose[p] && !loose[q]) continue; n[p]++; n[q]++; for (let b = 0; b < B; b++) { sum[p * B + b] += was[q * B + b]; sum[q * B + b] += was[p * B + b]; } }
      for (let v = 0; v < V; v++) if (loose[v]) for (let b = 0; b < B; b++) rough[v * B + b] = was[v * B + b] + loose[v] * (sum[v * B + b] / n[v] - was[v * B + b]);
    }
    const some = new Float32Array(V * 3), fine = new Float32Array(n * 3);
    for (let b = 0; b < B; b += 3) {
      for (let v = 0; v < V; v++) for (let k = 0; k < 3; k++) some[v * 3 + k] = b + k < B ? rough[v * B + b + k] : 0;
      body.subdivide(some, fine);
      for (let v = 0; v < n; v++) for (let k = 0; k < 3 && b + k < B; k++) all[v * B + b + k] = fine[v * 3 + k];
    }
    this.which = new Uint8Array(n * 4); this.share = new Float32Array(n * 4); this.turns = new Float32Array(n * 8);
    for (let v = 0; v < n; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) { let best = 0, most = -1; for (let b = 0; b < B; b++) if (all[v * B + b] > most) { most = all[v * B + b]; best = b; } this.which[v * 4 + k] = best; this.share[v * 4 + k] = Math.max(0, most); sum += Math.max(0, most); all[v * B + best] = -1; }
      for (let k = 0; k < 4; k++) this.share[v * 4 + k] /= sum;
    }
    // A joint with no marker of its own sits in the middle of the skin that its two bones share.
    this.seams = {};
    for (const b of [...SPINE, ...NECK, ...['L', 'R'].flatMap((s) => ['fingers1.', 'fingers2.', 'fingers3.', 'thumb1.', 'thumb2.'].map((f) => f + s))]) {
      const i = this.at[b], p = this.up[i], list = [];
      for (let v = 0; v < V; v++) { const w = rough[v * B + i] * rough[v * B + p]; if (w > 0.02) list.push([v, w]); }
      this.seams[b] = list;
    }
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

  /** Work the pose out for the body as it is now. */
  solve() {
    if (!this.which) this.learn();
    const { pose, body } = this, C = this.joints(), Q = {}, to = {}; // each bone's turn, and where its joint ends up
    const go = (b, p) => add(to[b], spin(Q[b], sub(p, C[b]))), set = (b, q, where) => { Q[b] = q; to[b] = where; };
    const child = (b, q) => { const p = this.names[this.up[this.at[b]]]; set(b, mul(Q[p], q), go(p, C[b])); };

    // The hips tip over the leg that takes the weight, and come down until both feet can reach the floor.
    const rest = C['upperleg01.R'], hips = euler(pose.hips), base = add(add(rest, spin(hips, sub(C.root, rest))), pose.hips.shift);
    set('root', hips, base);
    const step = {}; for (const s of ['L', 'R']) step[s] = add(C[`foot.${s}`], pose.step[s].by);
    for (let k = 0; k < 6; k++) for (const s of ['L', 'R']) {
      const H = go('root', C[`upperleg01.${s}`]), long = 0.9985 * (len(sub(C[`lowerleg01.${s}`], C[`upperleg01.${s}`])) + len(sub(C[`foot.${s}`], C[`lowerleg01.${s}`]))), over = len(sub(H, step[s])) - long;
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
    const front = this.front();
    this.arms(C, Q, to, go, set, child, front);
    this.finish(C, Q, to);
  }

  /** The middle joint of a limb between two ends, bent towards `way`. */
  bend(a, c, l1, l2, way) {
    const line = sub(c, a), d = clamp(len(line), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.9999), u = unit(line), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    return add(add(a, u, x), unit(add(way, u, -dot(way, u))), h);
  }

  /** How far forward the body comes, looked at from the front. */
  front() {
    const { body, turns } = this, P = body.posed, W = 48, wide = new Float32Array(W * 100).fill(-1), q = [0, 0, 0];
    for (let v = 0; v < body.count; v += 2) { if (Math.abs(body.arm[v]) > 0.05 || P[v * 3 + 1] > 1.4) continue; this.carry(turns, v * 8, P, v * 3, q); const c = Math.floor(q[0] / 0.02) + 24, r = Math.floor(q[1] / 0.02); if (c >= 0 && c < W && r >= 0 && r < 100 && q[2] > wide[r * W + c]) wide[r * W + c] = q[2]; }
    return ([x, y]) => { const c = Math.floor(x / 0.02) + 24, r = Math.floor(y / 0.02); let z = -1; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (c + i >= 0 && c + i < W && r + j >= 0 && r + j < 100) z = Math.max(z, wide[(r + j) * W + c + i]); return z; };
  }

  /** Her right arm hangs in front of the hip, and the left hand comes across to rest on its wrist. */
  arms(C, Q, to, go, set, child, front) {
    const extra = this.body.angle - HANG, tilt = about([0, 0, 1], extra), flip = ([x, y, z]) => [-x, y, z];
    const hand = {}; { const long = spin(tilt, HAND.long), thumb = spin(tilt, HAND.thumb); hand.L = { long, thumb, palm: unit(cross(long, thumb)) }; hand.R = { long: flip(long), thumb: flip(thumb), palm: flip(hand.L.palm) }; }
    const limb = (s, at, way, long, palm) => {
      const [u, e, w] = ['upperarm01', 'lowerarm01', 'wrist'].map((b) => `${b}.${s}`), S = go(`clavicle.${s}`, C[u]), l1 = len(sub(C[e], C[u])), l2 = len(sub(C[w], C[e]));
      const line = sub(at, S), most = (l1 + l2) * 0.985, short = Math.max(0, len(line) - most); if (short) at = add(S, unit(line), most);
      const E = this.bend(S, at, l1, l2, way);
      return { s, S, E, W: at, u, e, w, long, palm, short };
    };
    const place = (a) => {
      const { s, S, E, W, u, e, w } = a, d0 = sub(C[e], C[u]), f0 = sub(C[w], C[e]), n0 = cross(d0, f0), d1 = sub(E, S), f1 = sub(W, E), n1 = cross(d1, f1), H = hand[s];
      // The elbow only bends one way, so the upper arm turns to suit, half of it before the middle.
      const up = align(d0, n0, d1, n1), plain = mul(swing(spin(Q[`clavicle.${s}`], d0), d1), Q[`clavicle.${s}`]), ud = unit(d1), roll = twist(mul(up, undo(plain)), ud);
      set(u, mul(about(ud, roll * 0.5), plain), S); set(`upperarm02.${s}`, up, S);
      const fore = align(f0, n0, f1, n1), fd = unit(f1), palm = align(H.long, H.palm, a.long, a.palm), over = twist(mul(palm, undo(fore)), fd);
      set(e, mul(about(fd, over * 0.25), fore), E); set(`lowerarm02.${s}`, mul(about(fd, over * 0.65), fore), E); set(w, palm, W);
      const axis = cross(H.long, H.palm), curl = a.curl || [0, 0, 0, 0];
      ['fingers1', 'fingers2', 'fingers3'].forEach((b, i) => child(`${b}.${s}`, about(axis, curl[i] * RAD)));
      child(`thumb1.${s}`, about(axis, curl[3] * RAD)); child(`thumb2.${s}`, NONE);
    };
    const reach = (s) => len(sub(C[`lowerarm01.${s}`], C[`upperarm01.${s}`])) + len(sub(C[`wrist.${s}`], C[`lowerarm01.${s}`]));
    // One arm hangs down and forward from the shoulder. The other hand holds it: palm on the forearm just above the wrist,
    // thumb up, fingers round the outside.
    const SR = go('clavicle.R', C['upperarm01.R']), thick = this.girth(C), long = reach('R'), across = [-0.95, -0.16, 0.02];
    // Round a full tummy the elbow comes forward, and the hand holds higher up.
    const ELBOW = [[0.85, -0.5, 0.1], [0.8, -0.35, 0.55], [0.6, -0.2, 0.95], [0.75, 0.35, 0.75]], HOLD = [0.80, 0.62, 0.45];
    const both = (way, elbow, hold) => {
      const right = limb('R', add(SR, way, long), [-0.55, 0, -0.85], unit([-0.04, -0.97, 0.22]), unit([0.80, 0, -0.60]));
      const axis = unit(sub(right.W, right.E)), F = between(right.E, right.W, HOLD[hold]), along = unit(add(across, axis, -dot(across, axis) * 0.8)), p = unit(cross(axis, [-1, 0, 0])), palm = p[2] > 0 ? p.map((v) => -v) : p;
      return { right, left: limb('L', add(add(F, palm, -(thick + 0.016)), along, -0.082), ELBOW[elbow], along, palm) };
    };
    // How far the arms sink into the body, and how far short the holding hand falls.
    const wrong = ({ right, left }) => {
      let sum = 0;
      for (const [p, q, r] of [[right.E, right.W, 0.040], [right.W, add(right.W, right.long, 0.15), 0.024], [left.S, left.E, 0.046], [left.E, left.W, 0.044], [left.W, add(left.W, left.long, 0.08), 0.022]]) { let deep = 0; for (let i = 2; i <= 8; i++) { const o = between(p, q, i / 8), z = front(o); if (z > -0.5) deep = Math.max(deep, z + r - o[2]); } sum += deep; }
      return sum + left.short * 1.5;
    };
    // The nearest to the usual place that suits this body, on a coarse search and then a finer one.
    const usual = [-0.13, -0.86, 0.32]; let best = null;
    for (const [n, by] of [[3, 0.075], [2, 0.03], [1, 0.015]]) {
      const from = best, mid = best ? best.way : usual;
      for (let e = 0; e < ELBOW.length; e++) for (let h = 0; h < HOLD.length; h++) {
        if (from && (e !== from.e || h !== from.h)) continue;
        for (let a = -n; a <= n; a++) for (let b = from ? -n : -1; b <= n; b++) for (let c = from ? -n : -1; c <= n; c++) {
          const way = add(mid, [a * by, b * by, c * by]), l = len(way); if (l > 0.97 || l < 0.5) continue;
          const far = Math.hypot((way[0] - usual[0]) * 1.3, (way[1] - usual[1]) * 1.3, way[2] - usual[2]) + e * 0.03 + h * 0.05;
          if (best && far >= best.cost) continue;
          const cost = far + wrong(both(way, e, h)) * 20;
          if (!best || cost < best.cost) best = { cost, way, e, h };
        }
      }
    }
    const { right, left } = both(best.way, best.e, best.h);
    right.curl = [6, 8, 6, 0]; place(right); left.curl = [16, 26, 18, 10]; place(left);
    this.made = { right, left };
  }

  /** Half the thickness of the forearm near the wrist. */
  girth(C) {
    const P = this.body.posed, a = C['lowerarm01.L'], b = C['wrist.L'], line = sub(b, a), l2 = dot(line, line), i = this.at['lowerarm02.L']; let sum = 0, n = 0;
    for (let v = 0; v < this.body.coarseCount; v++) { if (this.which[v * 4] !== i) continue; const p = [P[v * 3] - a[0], P[v * 3 + 1] - a[1], P[v * 3 + 2] - a[2]], t = dot(p, line) / l2; if (t < 0.7 || t > 0.9) continue; sum += len(add(p, line, -t)); n++; }
    return n ? sum / n : 0.026;
  }

  /** Keep each bone's turn from its parent, so the pose can be taken part of the way. */
  finish(C, Q, to) {
    this.C = C; this.local = this.names.map((b, i) => { const p = this.names[this.up[i]]; return p ? mul(undo(Q[p]), Q[b]) : Q[b]; }); this.shift = sub(to.root, C.root);
    // Where a joint was moved off its parent, in the parent's own directions.
    this.slip = this.names.map((b, i) => { const p = this.names[this.up[i]]; return p ? sub(spin(undo(Q[p]), sub(to[b], to[p])), sub(C[b], C[p])) : [0, 0, 0]; });
    this.take(this.amount);
  }
  take(t) {
    this.amount = t; const { C, names, up } = this, Q = {}, to = {};
    names.forEach((b, i) => { const p = names[up[i]], q = part(this.local[i], t); if (!p) { Q[b] = q; to[b] = add(C[b], this.shift, t); } else { Q[b] = mul(Q[p], q); to[b] = add(to[p], spin(Q[p], add(sub(C[b], C[p]), this.slip[i], t))); } });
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

  get on() { return this.amount > 0; }
  /** The whole skin, moved. */
  whole(P, out) { for (let v = 0, n = this.body.count; v < n; v++) this.carry(this.turns, v * 8, P, v * 3, out, v * 3); }
  /** Points laid on the skin go the way of the three skin points each belongs to. `who` gives those for each point. */
  laid(who, P, N, out, away) {
    const T = new Float32Array(8), { turns } = this;
    for (let o = 0; o < who.length; o++) { const { i, w } = who[o]; for (let k = 0; k < 8; k++) T[k] = turns[i[0] * 8 + k] * w[0] + turns[i[1] * 8 + k] * w[1] + turns[i[2] * 8 + k] * w[2]; this.carry(T, 0, P, o * 3, out, o * 3, N, away); }
  }
}
