// Cloth physics: particles joined by stretch, shear and bend links, solved with
// extended position based dynamics (many tiny steps, one pass each). The cloth
// lives in the turntable's frame, so spinning the figure adds the forces you
// would feel if you were standing on it.
import { boundaryOf } from './cut.js';

const DT = 1 / 60;

// Softness of each kind of link (0 is rigid), plus how it meets air and skin.
export const FABRICS = {
  cotton: { stretch: 9e-8, shear: 1.4e-6, bend: 2.6e-6, drag: 0.75, grip: 0.42, weight: 1 }, // light, plainly woven
  denim: { stretch: 6e-8, shear: 1.1e-6, bend: 1.4e-5, drag: 0.45, grip: 0.5, weight: 1 }, // thick, and holds a fold
  crepe: { stretch: 9e-8, shear: 2.4e-6, bend: 3.5e-7, drag: 0.8, grip: 0.36, weight: 1 }, // soft and full of drape
  fleece: { stretch: 1.2e-7, shear: 2.2e-6, bend: 5.5e-6, drag: 0.4, grip: 0.5, weight: 1 }, // thick sweatshirt cloth, in soft round folds
  rib: { stretch: 6e-7, shear: 3e-6, bend: 1.6e-6, drag: 0.3, grip: 0.6, weight: 0.6 }, // stretchy, and close to the skin
};

/** Buckets points on a grid so nearby ones can be found quickly. */
class Hash {
  constructor(cell, bits = 15) { this.cell = cell; this.mask = (1 << bits) - 1; this.start = new Int32Array(this.mask + 2); this.items = new Int32Array(0); }
  key(x, y, z) { return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & this.mask; }
  build(p) {
    const n = p.length / 3, c = this.cell, s = this.start.fill(0);
    if (this.items.length !== n) { this.items = new Int32Array(n); this.keys = new Int32Array(n); }
    for (let i = 0; i < n; i++) s[(this.keys[i] = this.key(Math.floor(p[i * 3] / c), Math.floor(p[i * 3 + 1] / c), Math.floor(p[i * 3 + 2] / c))) + 1]++;
    for (let i = 0; i <= this.mask; i++) s[i + 1] += s[i];
    for (let i = n - 1; i >= 0; i--) this.items[--s[this.keys[i] + 1]] = i;
    // The loop above leaves starts shifted by one slot; put them back.
    for (let i = 0; i <= this.mask; i++) s[i] = s[i + 1];
    s[this.mask + 1] = n;
    this.p = p;
  }
  nearest(x, y, z) {
    const c = this.cell, X = Math.floor(x / c), Y = Math.floor(y / c), Z = Math.floor(z / c), { p, start, items } = this;
    let best = -1, bd = c * c;
    for (let i = X - 1; i <= X + 1; i++) for (let j = Y - 1; j <= Y + 1; j++) for (let k = Z - 1; k <= Z + 1; k++) {
      const h = this.key(i, j, k);
      for (let q = start[h]; q < start[h + 1]; q++) {
        const v = items[q] * 3, d = (p[v] - x) ** 2 + (p[v + 1] - y) ** 2 + (p[v + 2] - z) ** 2;
        if (d < bd) { bd = d; best = items[q]; }
      }
    }
    return best;
  }
}

/** Something cloth has to stay behind: points and which way out of it is. */
export const gateOf = (g) => { if (g) { g.hash = new Hash(0.034, 12); g.hash.build(g.p); } return g || null; };

export class Collider {
  constructor(index, count) {
    const sets = new Uint32Array(count + 1);
    for (const v of index) sets[v + 1] += 1;
    for (let i = 0; i < count; i++) sets[i + 1] += sets[i];
    const fill = sets.slice(0, count), list = new Uint32Array(index.length);
    for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) list[fill[index[i + k]]++] = index[i + ((k + 1) % 3)];
    this.start = sets; this.list = list;
    this.hash = new Hash(0.034, 16);
  }
  move(p, n, arm, crotch = 0) {
    this.p = p; this.n = n; this.arm = arm; this.hash.build(p);
    // The same body without its arms, for cloth that hangs from the trunk.
    this.bare = p.slice(); for (let i = 0; i < arm.length; i++) if (Math.abs(arm[i]) > 0.5) this.bare[i * 3] = 99;
    (this.trunk ||= new Hash(0.034, 16)).build(this.bare);
    this.span(crotch);
  }
  /** What a skirt rests on between the legs: at each height, a straight line from the front of one to the front of the
   *  other, and the same behind. Eight numbers a level: x and z of the right front, left front, right back, left back. */
  span(crotch) {
    const p = this.bare, L = (this.levels = Math.ceil(Math.max(0, crotch - 0.01) / 0.02) + 1), W = (this.web = new Float32Array(L * 8));
    for (let l = 0; l < L; l++) for (let k = 0; k < 4; k++) W[l * 8 + k * 2 + 1] = k < 2 ? -9 : 9;
    for (let i = 0; i < p.length; i += 3) {
      const l = Math.round(p[i + 1] / 0.02); if (l >= L || p[i] > 9) continue;
      const side = p[i] > 0 ? 2 : 0, f = l * 8 + side, b = f + 4;
      if (p[i + 2] > W[f + 1]) { W[f] = p[i]; W[f + 1] = p[i + 2]; } if (p[i + 2] < W[b + 1]) { W[b] = p[i]; W[b + 1] = p[i + 2]; }
    }
    for (let t = 0; t < 3; t++) { const was = W.slice(); for (let i = 8; i < W.length - 8; i++) if (Math.abs(was[i - 8]) < 5 && Math.abs(was[i]) < 5 && Math.abs(was[i + 8]) < 5) W[i] = (was[i - 8] + 2 * was[i] + was[i + 8]) / 4; }
  }
  /** Walk downhill along the skin from the last known closest point. */
  climb(v, x, y, z, trunk) {
    const { start, list } = this, p = trunk ? this.bare : this.p;
    let d = (p[v * 3] - x) ** 2 + (p[v * 3 + 1] - y) ** 2 + (p[v * 3 + 2] - z) ** 2;
    for (let hop = 0; hop < 4; hop++) {
      let to = -1;
      for (let i = start[v]; i < start[v + 1]; i++) { const q = list[i] * 3, e = (p[q] - x) ** 2 + (p[q + 1] - y) ** 2 + (p[q + 2] - z) ** 2; if (e < d) { d = e; to = list[i]; } }
      if (to < 0) break;
      v = to;
    }
    return v;
  }
}

export class Garment {
  constructor(id, mesh, layer, body) {
    this.id = id; this.mesh = mesh; this.layer = layer;
    this.n = mesh.position.length / 3;
    this.rest = mesh.position.slice();
    this.bind(body); this.links();
    if (mesh.sleeves || body.bent) { this.refit(body, true); this.lengths(); } // now that neighbours are known, ease the arm into the body
    this.x = this.target.slice(); this.prev = this.x.slice();
    this.v = new Float32Array(this.n * 3); this.nor = new Float32Array(this.n * 3);
    this.near = new Int32Array(this.n).fill(-1); this.under = new Int32Array(this.n).fill(-1); this.over = new Int32Array(this.n).fill(-1);
    this.setFabric('cotton'); this.normals();
    this.energy = 1; this.calm = 0; this.frame = 0;
  }

  /** Tie each point of the pattern to the three nearest skin points. */
  bind(body) {
    const n = this.n, H = new Hash(0.06, 15);
    // Sleeveless pieces belong to the trunk and legs, however close the arms are.
    const P = this.mesh.sleeves ? body.positions : body.positions.map((v, i) => (Math.abs(body.arm[(i / 3) | 0]) > 0.25 ? 99 : v));
    H.build(P);
    // A sleeve belongs to its arm, however close the ribs are, or its cuff hangs crooked.
    const Q = this.mesh.sleeves ? body.positions.map((v, i) => (Math.abs(body.arm[(i / 3) | 0]) < 0.6 ? 99 : v)) : null, S = Q && new Hash(0.09, 14); S?.build(Q);
    this.tie = new Int32Array(n * 3); this.tieW = new Float32Array(n * 3); this.offset = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2];
      // A sparse full search is plenty for points hanging far from the body.
      let a = -1, bd = 1e9;
      if (S && this.mesh.part[i] > 0.75) a = S.nearest(x, y, z);
      if (a < 0) a = H.nearest(x, y, z);
      if (a < 0) for (let v = 0; v < P.length; v += 21) { const d = (P[v] - x) ** 2 + (P[v + 1] - y) ** 2 + (P[v + 2] - z) ** 2; if (d < bd) { bd = d; a = v / 3; } }
      this.tie[i * 3] = a;
      const { start, list } = body.collider;
      this.tie[i * 3 + 1] = start[a + 1] > start[a] ? list[start[a]] : a;
      this.tie[i * 3 + 2] = start[a + 1] > start[a] + 1 ? list[start[a] + 1] : a;
      this.tieW.set([0.5, 0.25, 0.25], i * 3);
    }
    for (let i = 0; i < n * 3; i++) this.offset[i] = 0;
    this.place(body, this.rest);
    for (let i = 0; i < n * 3; i++) this.offset[i] = this.rest[i] - this.follow[i];
    this.build = this.follow.slice();
    this.refit(body, true);
  }

  place(body, out) {
    const P = body.positions, n = this.n, f = (this.follow ||= new Float32Array(n * 3));
    this.armW ||= new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let w = 0;
      for (let a = 0; a < 3; a++) f[i * 3 + a] = 0;
      for (let k = 0; k < 3; k++) { const v = this.tie[i * 3 + k], t = this.tieW[i * 3 + k]; for (let a = 0; a < 3; a++) f[i * 3 + a] += P[v * 3 + a] * t; w += body.arm[v] * t; }
      this.armW[i] = this.mesh.sleeves ? w : 0;
    }
    return out;
  }

  /** The body changed: move the pattern with it and carry the cloth along. */
  refit(body, first = false) {
    const n = this.n, before = this.target?.slice();
    this.place(body);
    const move = this.follow.map((v, i) => v - this.build[i]);
    // Neighbouring points can be tied to different legs; blend that away.
    if (!first) this.smooth(move, 14);
    this.shape ||= new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.shape[i] = this.rest[i] + (first ? 0 : move[i]);
    if (this.mesh.sleeves && this.ea) this.smoothW(this.armW);
    this.hangs = Uint8Array.from(this.armW, (w) => (Math.abs(w) < 0.12 ? 1 : 0));
    this.target ||= new Float32Array(n * 3);
    body.pose(this.shape, this.armW, this.target);
    // In a pose the cloth goes where the skin beneath it has gone, though it is still cut for the standing body.
    if (body.bent && this.ea) { const go = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = this.tie[i * 3 + k] * 3, t = this.tieW[i * 3 + k]; for (let a = 0; a < 3; a++) go[i * 3 + a] += (body.posed[v + a] - body.stood[v + a]) * t; } this.smooth(go, 14); for (let i = 0; i < n * 3; i++) this.target[i] += go[i]; }
    // Sleeves are set in pointing part of the way down, as on a real shirt, or they stand out like wings.
    this.pattern = this.mesh.sleeves ? body.pose(this.shape, this.armW, new Float32Array(n * 3), 0.86) : this.shape;
    const turned = body.angle - (this.angle ?? body.angle); this.angle = body.angle;
    if (first) return;
    // Hanging folds turn with the arm they hang from, or a big change would drag them through it.
    for (let i = 0; i < n; i++) {
      const o = i * 3, t = turned * this.armW[i], c = Math.cos(t), s = Math.sin(t), dx = this.x[o] - before[o], dy = this.x[o + 1] - before[o + 1];
      this.x[o] = this.target[o] + dx * c - dy * s; this.x[o + 1] = this.target[o + 1] + dx * s + dy * c; this.x[o + 2] += this.target[o + 2] - before[o + 2];
    }
    this.prev.set(this.x);
    this.lengths();
    this.rested = null;
    this.wake();
  }

  smooth(f, times) {
    const { ea, eb, n } = this, s = new Float32Array(n * 3), c = new Float32Array(n);
    for (let k = 0; k < times; k++) {
      s.set(f); c.fill(1);
      for (let e = 0; e < ea.length; e++) { const a = ea[e], b = eb[e]; c[a]++; c[b]++; for (let q = 0; q < 3; q++) { s[a * 3 + q] += f[b * 3 + q]; s[b * 3 + q] += f[a * 3 + q]; } }
      for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) f[i * 3 + q] = s[i * 3 + q] / c[i];
    }
  }
  smoothW(w) {
    const { ea, eb, n } = this;
    for (let k = 0; k < 3; k++) { const s = w.slice(), c = new Float32Array(n).fill(1); for (let e = 0; e < ea.length; e++) { s[ea[e]] += w[eb[e]]; s[eb[e]] += w[ea[e]]; c[ea[e]]++; c[eb[e]]++; } for (let i = 0; i < n; i++) w[i] = s[i] / c[i]; }
  }

  links() {
    const { index } = this.mesh, n = this.n, edges = new Map();
    for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = index[i + e], b = index[i + ((e + 1) % 3)], c = index[i + ((e + 2) % 3)], key = a < b ? a * n + b : b * n + a, was = edges.get(key);
      if (was) was[3] = c; else edges.set(key, [Math.min(a, b), Math.max(a, b), c, -1]);
    }
    const P = this.rest, len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    const all = [...edges.values()];
    // Links near the top are solved first, so weight is passed down the cloth.
    all.sort((p, q) => P[q[0] * 3 + 1] - P[p[0] * 3 + 1]);
    this.ea = Int32Array.from(all, (e) => e[0]); this.eb = Int32Array.from(all, (e) => e[1]);
    this.el = new Float32Array(all.length);
    // The diagonal of each square carries shear; let it give a little more.
    this.diag = Uint8Array.from(all, (e) => (e[3] >= 0 && len(e[0], e[1]) > 1.15 * Math.max(Math.min(len(e[0], e[2]), len(e[1], e[2])), Math.min(len(e[0], e[3]), len(e[1], e[3]))) ? 1 : 0));
    // Bending: a weighted sum of four corners that is zero when two triangles lie flat.
    const pairs = all.filter((e, i) => e[3] >= 0 && e[2] !== e[3] && !this.diag[i]);
    this.bi = new Int32Array(pairs.length * 4); this.bk = new Float32Array(pairs.length * 4);
    const cot = (o, a, b) => { const u = [0, 1, 2].map((k) => P[a * 3 + k] - P[o * 3 + k]), w = [0, 1, 2].map((k) => P[b * 3 + k] - P[o * 3 + k]); const d = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], c = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]); return d / Math.max(c, 1e-10); };
    pairs.forEach(([a, b, c, d], i) => {
      const c1 = cot(a, b, c), c2 = cot(a, b, d), c3 = cot(b, a, c), c4 = cot(b, a, d), k = [c3 + c4, c1 + c2, -c1 - c3, -c2 - c4], l = Math.hypot(...k) || 1;
      this.bi.set([a, b, c, d], i * 4); this.bk.set(k.map((v) => v / l), i * 4);
    });
    // A hem is turned up and sewn down, so it is stiffer than the rest and doesn't curl.
    this.soft = Float32Array.from(pairs, (e) => { const { tail, firm } = this.mesh; return firm && (tail[e[0]] + tail[e[1]]) / 2 < firm ? 0.03 : 1; });
    this.pins = Int32Array.from([...this.mesh.pin.keys()].filter((i) => this.mesh.pin[i] > 0));
    this.rim = new Uint8Array(n); for (const i of boundaryOf(index, n).keys()) this.rim[i] = 1;
    this.lengths();
  }
  lengths() {
    const P = this.pattern, len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    for (let i = 0; i < this.ea.length; i++) this.el[i] = len(this.ea[i], this.eb[i]);
    this.tethers();
    this.curves();
  }

  /** The length of cloth between each point and where the garment is held, at the shoulders or waist.
   *  One pass over the links lets weight stretch long cloth, so nothing may hang further than this. */
  tethers() {
    const { n, ea, eb, el, pins } = this, count = new Int32Array(n + 1);
    this.anchor = new Int32Array(n).fill(-1); this.reach = new Float32Array(n).fill(1e9);
    if (!pins.length) return;
    for (let e = 0; e < ea.length; e++) { count[ea[e] + 1]++; count[eb[e] + 1]++; }
    for (let i = 0; i < n; i++) count[i + 1] += count[i];
    const at = count.slice(0, n), to = new Int32Array(ea.length * 2), far = new Float32Array(ea.length * 2);
    for (let e = 0; e < ea.length; e++) { const a = ea[e], b = eb[e]; to[at[a]] = b; far[at[a]++] = el[e]; to[at[b]] = a; far[at[b]++] = el[e]; }
    // Shortest way from any held point, spreading outwards until nothing gets shorter.
    let front = Array.from(pins); const queued = new Uint8Array(n);
    for (const i of front) { this.reach[i] = 0; this.anchor[i] = i; }
    while (front.length) {
      const next = [];
      for (const i of front) { queued[i] = 0; for (let q = count[i]; q < count[i + 1]; q++) { const j = to[q], d = this.reach[i] + far[q]; if (d < this.reach[j] - 1e-6) { this.reach[j] = d; this.anchor[j] = this.anchor[i]; if (!queued[j]) { queued[j] = 1; next.push(j); } } } }
      front = next;
    }
    for (const i of pins) this.anchor[i] = -1;
  }

  /** How curved each fold line is in the pattern, so a sleeve wants to stay round. */
  curves() {
    const { bi, bk, pattern: P } = this;
    this.br ||= new Float32Array(bi.length / 4);
    for (let e = 0; e < bi.length; e += 4) { let s = 0; for (let q = 0; q < 3; q++) { let c = 0; for (let k = 0; k < 4; k++) c += bk[e + k] * P[bi[e + k] * 3 + q]; s += c * c; } this.br[e / 4] = Math.sqrt(s); }
    if (this.x) this.normals();
  }

  setFabric(name) { this.fabric = FABRICS[name] || FABRICS.cotton; this.wake(); }
  wake() { this.calm = this.age = 0; this.asleep = false; }

  normals() {
    const p = this.x, idx = this.mesh.index, o = this.nor.fill(0);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      o[a] += x; o[a + 1] += y; o[a + 2] += z; o[b] += x; o[b + 1] += y; o[b + 2] += z; o[c] += x; o[c + 1] += y; o[c + 2] += z;
    }
    for (let i = 0; i < o.length; i += 3) { const l = Math.sqrt(o[i] * o[i] + o[i + 1] * o[i + 1] + o[i + 2] * o[i + 2]) || 1; o[i] /= l; o[i + 1] /= l; o[i + 2] /= l; }
  }

  /** Once a frame: which skin, inner cloth and folds of itself is each point near? */
  look(world) {
    const { x, near, n } = this, body = world.collider, f = this.frame++;
    for (let i = 0; i < n; i++) {
      const every = near[i] < 0 ? 4 : 16;
      if ((i + f) % every === 0 || f < 2) near[i] = (this.hangs[i] ? body.trunk : body.hash).nearest(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]);
    }
    const gate = this.mesh.feet && world.gate; if (gate) { this.gated ||= new Int32Array(n); for (let i = 0; i < n; i++) if (f < 2 || (i + f) % 4 === 0 || this.gateWas !== gate) this.gated[i] = gate.hash.nearest(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]); } this.gateWas = gate;
    const often = world.firm > 0 ? 2 : 4; // fast cloth is checked more often
    this.inner = world.below(this);
    if (this.inner.length !== this.layers) { this.layers = this.inner.length; this.under.fill(-1); this.seen = 0; }
    // Points that touched nothing last time are checked in turn, a few each frame.
    this.seen = (this.seen || 0) + 1;
    if (this.inner.length) for (let i = 0; i < n; i++) {
      if (this.seen > 1 && (i + f) % often) continue;
      this.under[i] = -1;
      for (let g = 0; g < this.inner.length; g++) { const h = this.inner[g].hash.nearest(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]); if (h >= 0) { this.under[i] = h; (this.underOf ||= new Uint8Array(n))[i] = g; } }
    }
    // And the other way about: which point of the layer above lies over this one?
    this.cap = world.above(this); if (this.cap !== this.lastCap) { this.lastCap = this.cap; this.over.fill(-1); this.capped = 0; }
    this.capped = (this.capped || 0) + 1;
    if (this.cap) for (let i = 0; i < n; i++) if (this.capped === 1 || (i + f) % often === 0) this.over[i] = this.cap.cover[this.tie[i * 3]] > 0.3 ? this.cap.hash.nearest(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]) : -1;
    this.normals();
    // Pairs of points on different folds that have come close.
    const H = (this.hash ||= new Hash(0.034, 14)), S = (this.selfHash ||= new Hash(0.0125, 14)), R = this.shape, pairs = (this.pairs = []);
    H.build(x);
    if (f % (world.heavy ? 4 : 2)) { this.pairs = this.lastPairs || []; return; }
    S.build(x);
    const c = S.cell;
    for (let i = 0; i < n; i++) {
      const X = Math.floor(x[i * 3] / c), Y = Math.floor(x[i * 3 + 1] / c), Z = Math.floor(x[i * 3 + 2] / c);
      for (let a = 0; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) {
        const h = S.key(X + a, Y + b, Z + d);
        for (let q = S.start[h]; q < S.start[h + 1]; q++) {
          const j = S.items[q];
          if (j <= i && a === 0) { if (j === i || b < 0 || (b === 0 && d <= 0)) continue; }
          const dx = x[i * 3] - x[j * 3], dy = x[i * 3 + 1] - x[j * 3 + 1], dz = x[i * 3 + 2] - x[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz > 0.000144) continue;
          const rx = R[i * 3] - R[j * 3], ry = R[i * 3 + 1] - R[j * 3 + 1], rz = R[i * 3 + 2] - R[j * 3 + 2];
          if (rx * rx + ry * ry + rz * rz > 0.0009) pairs.push(i, j);
        }
      }
    }
    this.lastPairs = pairs;
  }

  step(world) {
    if (this.asleep) return;
    this.moved = true;
    this.look(world);
    const { x, prev, v, n, nor, ea, eb, el, diag, bi, bk, br, soft, near, under, pins, anchor, reach, target, hangs, fabric: F } = this, pin = this.mesh.pin;
    const body = world.collider, bp = body.p, bn = body.n, SUB = world.heavy ? 8 : 10, dt = DT / SUB, dt2 = dt * dt;
    const aS = F.stretch / dt2, aH = F.shear / dt2, aB = F.bend / dt2, { spin: w, turn: aw, wind } = world;
    const thick = 0.005 + this.layer * 0.002, room = this.mesh.sleeves ? 0.012 : world.sleeves ? 0.018 : 0, hold = world.grab?.id === this.id ? world.grab : null, damp = 1 - (world.settling ? 4 : this.energy < 0.006 ? 4 + this.age / 90 : 0.8 + Math.max(0, this.age - 150) / 25) * dt, limit = 5 * dt;
    // While spinning and falling back after, layers push firmly and along the smoother outer cloth. At rest that
    // would make them tremble, so there they push gently, along the cloth beneath.
    const fast = world.firm > 0, ground = 0.004 + (world.floor || 0);
    let energy = 0; const gate = this.gateWas;
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        const o = i * 3, X = x[o], Z = x[o + 2];
        let vx = v[o], vy = v[o + 1], vz = v[o + 2];
        // Air pushes on cloth face on, hardly at all edge on.
        const rx = -w * Z + wind[0] - vx, ry = wind[1] - vy, rz = w * X + wind[2] - vz, nx = nor[o], ny = nor[o + 1], nz = nor[o + 2];
        const push = Math.max(-60, Math.min(60, (rx * nx + ry * ny + rz * nz) * F.drag * 2.2));
        vx = (vx + dt * (w * w * X - 2 * w * vz - aw * Z + push * nx)) * damp;
        vy = (vy + dt * (-9.81 * F.weight + push * ny)) * damp;
        vz = (vz + dt * (w * w * Z + 2 * w * vx + aw * X + push * nz)) * damp;
        prev[o] = X; prev[o + 1] = x[o + 1]; prev[o + 2] = Z;
        x[o] = X + vx * dt; x[o + 1] += vy * dt; x[o + 2] = Z + vz * dt;
      }
      const m = ea.length;
      for (let e = 0; e < m; e++) { // always top to bottom: alternating makes the cloth tremble
        const a = ea[e] * 3, b = eb[e] * 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        const c = l - el[e], k = c / l / (2 + (diag[e] ? aH : aS));
        x[a] -= dx * k; x[a + 1] -= dy * k; x[a + 2] -= dz * k; x[b] += dx * k; x[b + 1] += dy * k; x[b + 2] += dz * k;
      }
      for (let e = 0; e < bi.length; e += 4) { // every step: skipping any sets the cloth trembling
        const a = bi[e] * 3, b = bi[e + 1] * 3, c = bi[e + 2] * 3, d = bi[e + 3] * 3, ka = bk[e], kb = bk[e + 1], kc = bk[e + 2], kd = bk[e + 3], z = 1 / (1 + aB * soft[e >> 2]), r = br[e >> 2];
        // This sum always points out of the fold, so its length is how sharp the fold is.
        const cx = ka * x[a] + kb * x[b] + kc * x[c] + kd * x[d], cy = ka * x[a + 1] + kb * x[b + 1] + kc * x[c + 1] + kd * x[d + 1], cz = ka * x[a + 2] + kb * x[b + 2] + kc * x[c + 2] + kd * x[d + 2];
        const l = Math.sqrt(cx * cx + cy * cy + cz * cz);
        if (l < 1e-7) continue;
        const q = ((l - r) / l) * z, X = cx * q, Y = cy * q, Z = cz * q;
        x[a] -= ka * X; x[a + 1] -= ka * Y; x[a + 2] -= ka * Z; x[b] -= kb * X; x[b + 1] -= kb * Y; x[b + 2] -= kb * Z;
        x[c] -= kc * X; x[c + 1] -= kc * Y; x[c + 2] -= kc * Z; x[d] -= kd * X; x[d + 1] -= kd * Y; x[d + 2] -= kd * Z;
      }
      if (!world.loose) for (let i = 0; i < n; i++) {
        const a = anchor[i] * 3; if (a < 0) continue;
        const o = i * 3, dx = x[o] - x[a], dy = x[o + 1] - x[a + 1], dz = x[o + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz, r = reach[i];
        if (d2 <= r * r) continue;
        const k = 1 - r / Math.sqrt(d2);
        x[o] -= dx * k; x[o + 1] -= dy * k; x[o + 2] -= dz * k;
      }
      for (const i of pins) { const k = pin[i], o = i * 3; x[o] += (target[o] - x[o]) * k; x[o + 1] += (target[o + 1] - x[o + 1]) * k; x[o + 2] += (target[o + 2] - x[o + 2]) * k; }
      if (world.homing) { const k = world.homing, to = this.rested || target; for (let i = 0; i < n * 3; i++) x[i] += (to[i] - x[i]) * k; }
      if (hold) for (const [i, k, dx, dy, dz] of hold.points) { const o = i * 3; x[o] += clampTo(hold.at[0] + dx - x[o]) * k; x[o + 1] += clampTo(hold.at[1] + dy - x[o + 1]) * k; x[o + 2] += clampTo(hold.at[2] + dz - x[o + 2]) * k; }
      if (s % 4 === 0) {
        const pr = this.pairs;
        for (let q = 0; q < pr.length; q += 2) {
          const a = pr[q] * 3, b = pr[q + 1] * 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > 0.000081 || d2 < 1e-12) continue;
          const l = Math.sqrt(d2), k = ((0.009 - l) / l) * 0.25;
          x[a] += dx * k; x[a + 1] += dy * k; x[a + 2] += dz * k; x[b] -= dx * k; x[b + 1] -= dy * k; x[b + 2] -= dz * k;
        }
      }
      if (this.inner.length && s % 2 === 0) for (let i = 0; i < n; i++) {
        if (under[i] < 0) continue;
        const g = this.inner[this.underOf[i]], h = under[i] * 3, o = i * 3, gx = g.x, N = fast ? nor : g.nor, q = fast ? o : h, nx = N[q], ny = N[q + 1], nz = N[q + 2];
        const dx = x[o] - gx[h], dy = x[o + 1] - gx[h + 1], dz = x[o + 2] - gx[h + 2], d = dx * nx + dy * ny + dz * nz;
        if (d > 0.0068 || d < -0.03) continue;
        if (g.rim[under[i]] && dx * dx + dy * dy + dz * dz - d * d > 0.0001) continue; // past its hem
        const c = 0.0068 - d, a = c * 0.7, b = g.asleep ? 0 : c * 0.25;
        x[o] += nx * a; x[o + 1] += ny * a; x[o + 2] += nz * a;
        gx[h] -= nx * b; gx[h + 1] -= ny * b; gx[h + 2] -= nz * b;
      }
      if (this.cap && s % 2 === 0) for (let i = 0; i < n; i++) {
        const h = this.over[i] * 3, o = i * 3; if (h < 0 || (!fast && this.cap.rim[h / 3])) continue;
        const gx = this.cap.x, gn = this.cap.nor, dx = x[o] - gx[h], dy = x[o + 1] - gx[h + 1], dz = x[o + 2] - gx[h + 2], d = dx * gn[h] + dy * gn[h + 1] + dz * gn[h + 2];
        if (d < -0.004 || d > (fast ? 0.05 : 0.03)) continue;
        if (this.cap.rim[h / 3] && dx * dx + dy * dy + dz * dz - d * d > 0.0002) continue; // past its hem
        const c = (d + 0.004) * (fast ? 0.6 : 0.35); x[o] -= gn[h] * c; x[o + 1] -= gn[h + 1] * c; x[o + 2] -= gn[h + 2] * c;
      }
      // Hands and forearms stay outside skirts and hems, so nothing can hook over them.
      if (world.guard && s % 2 === 0) for (const g of world.guard) {
        const deep = g.deep + room, wide = g.wide + room, y0 = Math.min(g.a[1], g.b[1]) - 0.02, y1 = Math.max(g.a[1], g.b[1]) + 0.02;
        for (let o = 0, i = 0; i < n; i++, o += 3) {
          if (!hangs[i] || x[o + 1] < y0 || x[o + 1] > y1) continue;
          const side = x[o] < 0 ? -1 : 1, px = x[o] * side - g.a[0], py = x[o + 1] - g.a[1], t = (px * g.dx + py * g.dy) / g.len2;
          if (t < 0 || t > 1) continue;
          const z = (x[o + 2] - g.a[2] - (g.b[2] - g.a[2]) * t) / wide;
          if (z > 1 || z < -1) continue;
          const c = deep * Math.sqrt(1 - z * z) - ((px - g.dx * t) * g.nx + (py - g.dy * t) * g.ny);
          if (c <= 0) continue;
          const k = c > 0.004 ? 0.004 : c;
          x[o] += g.nx * k * side; x[o + 1] += g.ny * k;
        }
      }
      if (this.mesh.open && s % 2 === 0) {
        const W = body.web, top = body.levels - 1.001;
        for (let i = 0, o = 0; i < n; i++, o += 3) {
          const h = x[o + 1] / 0.02; if (h > top + 2 || h < 0) continue;
          const l = Math.min(h, top), a = (l | 0) * 8, f = l - (l | 0), at = (k) => W[a + k] + (W[a + k + 8] - W[a + k]) * f, X = x[o], Z = x[o + 2];
          const ax = at(0), bx = at(2), cx = at(4), dx = at(6); if (X < Math.min(ax, cx) || X > Math.max(bx, dx)) continue;
          const front = at(1) + (at(3) - at(1)) * Math.min(1, Math.max(0, (X - ax) / (bx - ax || 1))) + thick, back = at(5) + (at(7) - at(5)) * Math.min(1, Math.max(0, (X - cx) / (dx - cx || 1))) - thick, fade = 1 - Math.max(0, h - top) / 2;
          if (Z * 2 > front + back) { if (Z < front && X > ax && X < bx) x[o + 2] += Math.min(0.004, (front - Z) * 0.5) * fade; } else if (Z > back && X > cx && X < dx) x[o + 2] -= Math.min(0.004, (Z - back) * 0.5) * fade;
        }
      }
      const grip = F.grip, climb = s % 4 === 0, open = this.mesh.open;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        if (near[i] >= 0) {
          if (climb) near[i] = body.climb(near[i], x[o], x[o + 1], x[o + 2], hangs[i]);
          const q = near[i] * 3, nx = bn[q], ny = bn[q + 1], nz = bn[q + 2];
          const d = (x[o] - bp[q]) * nx + (x[o + 1] - bp[q + 1]) * ny + (x[o + 2] - bp[q + 2]) * nz;
          // A skirt hangs across the gap between the legs, so the inside of a thigh has no say in where it goes.
          if (d < thick && d > -0.06 && !(open && nx * (bp[q] < 0 ? -1 : 1) < -0.3)) {
            const pen = thick - d;
            x[o] += nx * pen; x[o + 1] += ny * pen; x[o + 2] += nz * pen;
            let tx = x[o] - prev[o], ty = x[o + 1] - prev[o + 1], tz = x[o + 2] - prev[o + 2];
            const tn = tx * nx + ty * ny + tz * nz; tx -= tn * nx; ty -= tn * ny; tz -= tn * nz;
            const t = Math.sqrt(tx * tx + ty * ty + tz * tz), k = t < 1e-9 ? 0 : Math.min(1, (grip * (pen + 1.5e-5)) / t);
            x[o] -= tx * k; x[o + 1] -= ty * k; x[o + 2] -= tz * k;
          }
        }
        if (gate && this.gated[i] >= 0) { // behind the tongue of a shoe
          const q = this.gated[i] * 3, P = gate.p, N = gate.n, dx = x[o] - P[q], dy = x[o + 1] - P[q + 1], dz = x[o + 2] - P[q + 2], d = dx * N[q] + dy * N[q + 1] + dz * N[q + 2];
          if (d < 0.0055 && dx * dx + dy * dy + dz * dz - d * d < 0.0002) { const c = Math.min(0.003, 0.0055 - d); x[o] += N[q] * c; x[o + 1] += N[q + 1] * c; x[o + 2] += N[q + 2] * c; }
        }
        if (x[o + 1] < ground) x[o + 1] = ground;
        for (let a = o; a < o + 3; a++) { let d = x[a] - prev[a]; if (d > limit) d = limit; else if (d < -limit) d = -limit; else if (d !== d) { x[a] = target[a]; d = 0; } v[a] = d / dt; if (d === limit || d === -limit) x[a] = prev[a] + d; }
      }
    }
    for (let i = 0; i < v.length; i++) energy += v[i] * v[i];
    this.energy = energy / n;
    // Let settled cloth rest, even if a fold somewhere is still fidgeting.
    const stirred = hold || world.gust || Math.abs(w) > 0.05;
    this.calm = this.energy < 0.0012 && !stirred ? this.calm + 1 : 0;
    this.age = stirred ? 0 : this.age + 1;
    this.asleep = this.calm > 40 || (this.age > 240 && this.energy < 0.05) || this.age > 400;
  }
}
const clampTo = (d) => (d > 0.02 ? 0.02 : d < -0.02 ? -0.02 : d);

export class World {
  constructor() { this.garments = new Map(); this.spin = 0; this.turn = 0; this.wind = [0, 0, 0]; this.gust = 0; this.time = 0; }
  list() { return [...this.garments.values()].sort((a, b) => a.layer - b.layer); }
  below(g) { return this.list().filter((q) => q.layer < g.layer && q.hash); }
  above(g) { return this.list().find((q) => q.layer > g.layer && q.hash && q.cover) || null; }
  forget() { for (const g of this.garments.values()) g.rested = null; }
  wakeAll() { for (const g of this.garments.values()) g.wake(); }
  still() { return !this.grab && !this.gust && Math.abs(this.spin) < 0.01 && this.list().every((g) => g.asleep); }
  step() {
    this.time += DT;
    this.firm = Math.abs(this.spin) > 1 || (this.grab && this.garments.size > 1) ? 150 : Math.max(0, (this.firm || 0) - 1);
    if (this.gust) {
      const t = this.time, s = this.gust * (1 + 0.45 * Math.sin(t * 1.7) + 0.3 * Math.sin(t * 4.1 + 1)), a = this.windAngle - (this.heading || 0) + 0.25 * Math.sin(t * 0.6);
      this.wind = [Math.sin(a) * s, 0.06 * s * Math.sin(t * 2.3), Math.cos(a) * s];
    } else this.wind = [0, 0, 0];
    const all = this.list();
    this.heavy = all.reduce((s, g) => s + (g.asleep ? 0 : g.n), 0) > 5500;
    // After spinning or wind, cloth is drawn back to the way it last hung, so that layers
    // always end up in the right order. If it had not settled yet, it is hung afresh.
    if (Math.abs(this.spin) > 0.3 || this.gust) { this.shaken = true; this.home = 0; } else if (this.grab) this.shaken = false;
    else if (this.shaken) this.home++;
    const known = all.every((g) => g.rested);
    this.homing = this.shaken && this.home > 15 && (known || this.home < 75) ? Math.min(0.06, (this.home - 15) * 0.0015) : 0;
    this.top = Math.max(...all.map((g) => g.layer));
    this.sleeves = all.some((g) => g.mesh.sleeves);
    for (const g of all) g.step(this);
    if (all.every((g) => g.asleep) && !this.gust && !this.grab) { this.shaken = false; for (const g of all) g.rested = g.x.slice(); }
  }
}
