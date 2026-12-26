// Cloth physics: particles joined by stretch, shear and bend links, solved with
// extended position based dynamics (many tiny steps, one pass each). The cloth
// lives in the turntable's frame, so spinning the figure adds the forces you
// would feel if you were standing on it.
// The sums themselves are in tools/cloth.py, made into cloth.wasm, and `K` is what calls them. They work on lists that lie in its own
// memory (heap.js), four numbers a point, so x, y and z of point i are at i * 4 here.
import { boundaryOf } from './cut.js';
import { K, Block } from './heap.js';

const DT = 1 / 60;

// Softness of each kind of link (0 is rigid), plus how it meets air and skin.
export const FABRICS = {
  cotton: { stretch: 9e-8, shear: 1.4e-6, bend: 2.6e-6, drag: 0.75, grip: 0.42, weight: 1 }, // light, plainly woven
  denim: { stretch: 6e-8, shear: 1.1e-6, bend: 1.4e-5, drag: 0.45, grip: 0.5, weight: 1 }, // thick, and holds a fold
  crepe: { stretch: 9e-8, shear: 2.4e-6, bend: 3.5e-7, drag: 0.8, grip: 0.36, weight: 1 }, // soft and full of drape
  silk: { stretch: 7e-8, shear: 3.5e-6, bend: 2.2e-7, drag: 0.8, grip: 0.22, weight: 1 }, // heavy satin on the bias: it slides over her, and falls in long soft folds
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

/** The same, for points in the fast memory. `at` is where they are, `n` how many. */
class Box {
  constructor(block, cell, bits, at, n) {
    const mask = (1 << bits) - 1, f = block.f32(8); this.at = f.at; f[0] = cell;
    block.i32(8, f.at).set([mask, block.i32(mask + 2).at, block.i32(n).at, at, n, block.i32(n).at], 1);
  }
  build() { K.box(this.at); }
}

/** Something cloth has to stay behind: points and which way out of it is. */
export const gateOf = (g) => {
  if (!g) return null;
  const n = g.p.length / 3, block = new Block(n * 48 + 40000), p = block.points(n, g.p), nor = block.points(n, g.n); g.block = block; g.P = p.at; g.N = nor.at; g.hash = new Box(block, 0.034, 12, p.at, n); g.hash.build(); return g;
};

export class Collider {
  constructor(index, count) {
    const block = new Block(count * 128 + index.length * 4 + 700000), sets = block.i32(count + 1), list = block.i32(index.length);
    for (const v of index) sets[v + 1] += 1;
    for (let i = 0; i < count; i++) sets[i + 1] += sets[i];
    const fill = sets.slice(0, count);
    for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) list[fill[index[i + k]]++] = index[i + ((k + 1) % 3)];
    this.start = sets; this.list = list; this.count = count; this.P = block.points(count); this.N = block.points(count);
    // The same body without its arms, for cloth that hangs from the trunk.
    this.B = block.points(count); this.W = block.points(count); /* where it was before */ this.hash = new Box(block, 0.034, 16, this.P.at, count); this.trunk = new Box(block, 0.034, 16, this.B.at, count); this.web = block.f32(80 * 8);
    this.loan = block.f32(count * 3 + 1); // for lists as they come, three numbers a point
  }
  put(list, to) { this.loan.set(list); K.unpack(this.loan.at, to.at, this.count); }
  /** A pose moves the skin a little at a time, and which is near is followed as it goes, so then the boxes are sorted in turn. */
  move(p, n, arm, crotch = 0, posed = false) {
    if (this.arm !== arm) { this.arm = arm; this.arms = Int32Array.from(arm.keys()).filter((i) => Math.abs(arm[i]) > 0.5); }
    if (posed) K.copy(this.P.at, this.W.at, this.count); this.put(p, this.P); this.put(n, this.N); this.turn_ = !this.turn_; if (!posed || this.turn_) this.hash.build();
    K.copy(this.P.at, this.B.at, this.count); for (const i of this.arms) this.B[i * 4] = 99;
    if (!posed || !this.turn_) this.trunk.build(); this.legs = crotch;
  }
  /** What a skirt rests on between the legs: at each height, a straight line from the front of one to the front of the
   *  other, and the same behind. Eight numbers a level: x and z of the right front, left front, right back, left back. */
  span() {
    const crotch = this.legs; if (crotch === null) return; this.legs = null; // only when a skirt asks for it
    const p = this.B, L = (this.levels = Math.min(80, Math.ceil(Math.max(0, crotch - 0.01) / 0.02) + 1)), W = this.web.subarray(0, L * 8);
    for (let l = 0; l < L; l++) for (let k = 0; k < 4; k++) W[l * 8 + k * 2 + 1] = k < 2 ? -9 : 9;
    for (let i = 0; i < p.length; i += 4) {
      const l = Math.round(p[i + 1] / 0.02); if (l >= L || p[i] > 9) continue;
      const side = p[i] > 0 ? 2 : 0, f = l * 8 + side, b = f + 4;
      if (p[i + 2] > W[f + 1]) { W[f] = p[i]; W[f + 1] = p[i + 2]; } if (p[i + 2] < W[b + 1]) { W[b] = p[i]; W[b + 1] = p[i + 2]; }
    }
    for (let t = 0; t < 3; t++) { const was = W.slice(); for (let i = 8; i < W.length - 8; i++) if (Math.abs(was[i - 8]) < 5 && Math.abs(was[i]) < 5 && Math.abs(was[i + 8]) < 5) W[i] = (was[i - 8] + 2 * was[i] + was[i + 8]) / 4; }
  }
}

export class Garment {
  constructor(id, mesh, layer, body) {
    this.id = id; this.mesh = mesh; this.layer = layer;
    this.n = mesh.position.length / 3;
    this.rest = mesh.position.slice();
    const n = this.n, tris = mesh.index.length, m = (this.block = new Block(n * 790 + tris * 48 + 400000));
    this.x = m.points(n); this.prev = m.points(n); this.v = m.points(n); this.nor = m.points(n); this.target = m.points(n); this.form = m.points(n); this.rest4 = m.points(n); this.go = m.points(n); this.sum = m.points(n);
    this.near = m.i32(n).fill(-1); this.under = m.i32(n).fill(-1); this.over = m.i32(n).fill(-1); this.gated = m.i32(n).fill(-1); this.ties = m.i32(n * 3); this.tieShare = m.f32(n * 3); this.hangs = m.u8(n); this.underOf = m.u8(n); this.may = m.u8(n); this.edge = m.u8(n);
    this.tris = m.i32(tris); for (let i = 0; i < tris; i++) this.tris[i] = mesh.index[i] * 16;
    this.hash = new Box(m, 0.034, 14, this.x.at, n); this.selfHash = new Box(m, 0.0125, 14, this.x.at, n); this.most = n * 8; this.pairs = m.i32(this.most * 2); this.paired = 0;
    this.bind(body); this.links();
    if (mesh.sleeves || body.bent) { this.refit(body, true); this.lengths(); } // now that neighbours are known, ease the arm into the body
    this.x.set(this.target); this.prev.set(this.x);
    this.setFabric('cotton'); this.normals();
    this.energy = 1; this.calm = 0; this.frame = 0;
  }
  /** Give back the memory it was in. */
  free() { this.block.free(); this.net?.free(); }

  /** Tie each point of the pattern to the three nearest skin points. */
  bind(body) {
    const n = this.n, H = new Hash(0.06, 15);
    // Sleeveless pieces belong to the trunk and legs, however close the arms are.
    const P = this.mesh.sleeves ? body.positions : body.positions.map((v, i) => { const k = (i / 3) | 0; return Math.abs(body.arm[k]) > (this.mesh.snug && body.positions[k * 3 + 1] > this.mesh.snug ? 0.62 : 0.25) ? 99 : v; }); // but for straps, which lie where the shoulder starts to be arm
    H.build(P);
    // A sleeve belongs to its arm, however close the ribs are, or its cuff hangs crooked.
    const Q = this.mesh.sleeves ? body.positions.map((v, i) => (Math.abs(body.arm[(i / 3) | 0]) < 0.6 ? 99 : v)) : null, S = Q && new Hash(0.09, 14); S?.build(Q);
    this.tie = new Int32Array(n * 3); this.tieW = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2];
      // A sparse full search is plenty for points hanging far from the body.
      let a = -1, bd = 1e9;
      if (S && this.mesh.part[i] > 0.75) a = S.nearest(x, y, z);
      if (a < 0) a = H.nearest(x, y, z);
      if (a < 0) for (let v = 0; v < P.length; v += 21) { const d = (P[v] - x) ** 2 + (P[v + 1] - y) ** 2 + (P[v + 2] - z) ** 2; if (d < bd) { bd = d; a = v / 3; } }
      this.tie[i * 3] = a;
      const { start, list } = body.collider; this.may[i] = 0;
      this.tie[i * 3 + 1] = start[a + 1] > start[a] ? list[start[a]] : a;
      this.tie[i * 3 + 2] = start[a + 1] > start[a] + 1 ? list[start[a] + 1] : a;
      this.tieW.set([0.5, 0.25, 0.25], i * 3);
    }
    this.place(body);
    this.build = this.follow.slice();
    this.refit(body, true);
  }

  place(body) {
    const P = body.positions, n = this.n, f = (this.follow ||= new Float32Array(n * 3));
    this.armW ||= new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let w = 0;
      for (let a = 0; a < 3; a++) f[i * 3 + a] = 0;
      for (let k = 0; k < 3; k++) { const v = this.tie[i * 3 + k], t = this.tieW[i * 3 + k]; for (let a = 0; a < 3; a++) f[i * 3 + a] += P[v * 3 + a] * t; w += body.arm[v] * t; }
      this.armW[i] = this.mesh.sleeves ? w : 0;
    }
  }

  /** The body changed: move the pattern with it and carry the cloth along. If it has only gone into another pose, the pattern is as it was. */
  refit(body, first = false, posed = false) {
    const n = this.n, T = this.target, before = first ? null : T.slice(); posed &&= Boolean(this.plain);
    if (!posed) {
      this.place(body);
      const move = this.follow.map((v, i) => v - this.build[i]);
      // Neighbouring points can be tied to different legs; blend that away.
      if (!first) this.smooth(move, 14);
      this.shape ||= new Float32Array(n * 3);
      for (let i = 0; i < n * 3; i++) this.shape[i] = this.rest[i] + (first ? 0 : move[i]);
      if (this.mesh.sleeves && this.ea) this.smoothW(this.armW);
      for (let i = 0; i < n; i++) this.hangs[i] = Math.abs(this.armW[i]) < 0.12 ? 1 : 0;
      this.plain = body.pose(this.shape, this.armW, new Float32Array(n * 3)); four(this.shape, this.form);
      // Sleeves are set in pointing part of the way down, as on a real shirt, or they stand out like wings.
      this.pattern = this.mesh.sleeves ? body.pose(this.shape, this.armW, new Float32Array(n * 3), 0.86) : this.shape;
    }
    four(this.plain, T);
    // In a pose the cloth goes where the skin beneath it has gone, though it is still cut for the standing body.
    if (body.bent && this.ea) {
      const go = this.go, { posed: P, stood: S } = body, { tie, tieW } = this;
      for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { let sum = 0; for (let k = i * 3; k < i * 3 + 3; k++) { const v = tie[k] * 3 + a; sum += (P[v] - S[v]) * tieW[k]; } go[i * 4 + a] = sum; }
      K.spread(go.at, this.links_.at, this.ea.length, n, this.share.at, this.sum.at, 14); for (let i = 0; i < n * 4; i++) T[i] += go[i];
    }
    const turned = body.angle - (this.angle ?? body.angle); this.angle = body.angle;
    if (first) return;
    // In a pose each bit of cloth is carried, and turned, by the skin it lies on, or sleeves would be dragged off the arm.
    if (posed) {
      const { ties, tieShare, go } = this, c = body.collider; for (let i = 0; i < n * 3; i++) { ties[i] = this.tie[i] * 16; tieShare[i] = this.tieW[i]; }
      K.go_with(n, ties.at, tieShare.at, c.W.at, c.P.at, this.x.at, go.at); K.spread(go.at, this.links_.at, this.ea.length, n, this.share.at, this.sum.at, 6); K.add(this.x.at, go.at, n);
      this.prev.set(this.x); this.rested = null; this.wake(); return;
    }
    // Hanging folds turn with the arm they hang from, or a big change would drag them through it.
    const { x, armW } = this;
    for (let i = 0; i < n; i++) {
      const o = i * 4, t = turned * armW[i], c = t ? Math.cos(t) : 1, s = t ? Math.sin(t) : 0, dx = x[o] - before[o], dy = x[o + 1] - before[o + 1];
      x[o] = T[o] + dx * c - dy * s; x[o + 1] = T[o + 1] + dx * s + dy * c; x[o + 2] += T[o + 2] - before[o + 2];
    }
    this.prev.set(x);
    this.lengths();
    this.rested = null;
    this.wake();
  }

  smooth(f, times) { const { go, n } = this; four(f, go); K.spread(go.at, this.links_.at, this.ea.length, n, this.share.at, this.sum.at, times); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) f[i * 3 + a] = go[i * 4 + a]; }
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
    for (const i of boundaryOf(index, n).keys()) this.edge[i] = 1;
    // The same again side by side, as the fast sums want them.
    const m = this.block, L = (this.links_ = m.i32(all.length * 4)), B = (this.folds = m.f32(pairs.length * 12)), Bi = m.i32(pairs.length * 12, B.at), P_ = (this.held = m.f32(this.pins.length * 2)), Pi = m.i32(this.pins.length * 2, P_.at), deg = new Float32Array(n).fill(1);
    this.span = m.f32(all.length * 4, L.at); this.tied = m.i32(n * 2); this.leash = m.f32(n * 2, this.tied.at); this.share = m.f32(n);
    all.forEach(([a, b], i) => { L[i * 4] = a * 16; L[i * 4 + 1] = b * 16; deg[a]++; deg[b]++; }); for (let i = 0; i < n; i++) this.share[i] = 1 / deg[i];
    pairs.forEach((_, i) => { for (let k = 0; k < 4; k++) { Bi[i * 12 + k] = this.bi[i * 4 + k] * 16; B[i * 12 + 4 + k] = this.bk[i * 4 + k]; } });
    this.pins.forEach((v, i) => { Pi[i * 2] = v * 16; });
    this.lengths();
  }
  lengths() {
    const P = this.pattern, len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    for (let i = 0; i < this.ea.length; i++) this.el[i] = len(this.ea[i], this.eb[i]);
    this.tethers();
    this.curves(); this.suits = null;
    for (let i = 0; i < this.el.length; i++) { this.span[i * 4 + 2] = this.el[i]; this.span[i * 4 + 3] = this.diag[i] ? 1 : 0; }
    for (let i = 0; i < this.n; i++) { this.tied[i * 2] = this.anchor[i] < 0 ? -1 : this.anchor[i] * 16; this.leash[i * 2 + 1] = this.reach[i]; }
    for (let i = 0; i < this.br.length; i++) { this.folds[i * 12 + 8] = this.soft[i]; this.folds[i * 12 + 9] = this.br[i]; }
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
  }

  setFabric(name) { this.fabric = FABRICS[name] || FABRICS.cotton; this.suits = null; this.wake(); }
  /** What is held, or drawn towards somewhere, is so as much in a few steps as in many. */
  suit(share) {
    if (this.suits === share) return; this.suits = share;
    const { held, pins, mesh: { pin } } = this;
    for (let i = 0; i < pins.length; i++) held[i * 2 + 1] = 1 - (1 - pin[pins[i]]) ** share;
  }
  wake() { this.calm = this.age = 0; this.asleep = false; }

  normals() { K.facing(this.x.at, this.n, this.tris.at, this.tris.length / 3, this.nor.at); }

  /** Once a frame: which skin, inner cloth and folds of itself is each point near? */
  look(world) {
    const { x, near, n } = this, body = world.collider, f = this.frame++, each = 31 - Math.clz32(world.frames); // several sixtieths at a time are looked round for once, so then more is looked at
    K.seek(n, x.at, near.at, this.hangs.at, f, body.hash.at, body.trunk.at, (world.lean ? 64 : 16) >> each);
    const gate = (this.mesh.feet && world.gate) || null; if (gate) K.seek_some(n, x.at, this.gated.at, f, 4 >> each, gate.hash.at, f < 2 || this.gateWas !== gate ? 1 : 0); this.gateWas = gate;
    const often = (world.firm > 0 ? 2 : 4) * (world.lean ? 4 : 1) >> each || 1; // fast cloth is checked more often
    this.inner = world.below(this);
    const worn = this.inner.map((g) => g.id).join(); if (worn !== this.layers) { this.layers = worn; this.under.fill(-1); this.seen = 0; }
    // Points that touched nothing last time are checked in turn, a few each frame.
    this.seen = (this.seen || 0) + 1; this.inner.forEach((g, k) => K.seek_under(n, x.at, this.under.at, this.underOf.at, f, often, g.hash.at, k, this.seen === 1 ? 1 : 0));
    // And the other way about: which point of the layer above lies over this one?
    this.cap = world.above(this); if (this.cap !== this.lastCap || this.capCover !== this.cap?.cover) { this.lastCap = this.cap; this.capCover = this.cap?.cover; this.over.fill(-1); this.capped = 0; if (this.cap) for (let i = 0; i < n; i++) this.may[i] = this.cap.cover[this.tie[i * 3]] > 0.3 ? 1 : 0; }
    this.capped = (this.capped || 0) + 1;
    if (this.cap) K.seek_over(n, x.at, this.over.at, this.may.at, f, often, this.cap.hash.at, this.capped === 1 ? 1 : 0);
    this.normals();
    this.hash.build(); this.hashed = true;
    // Pairs of points on different folds that have come close.
    if (f % ((world.lean ? 8 : world.heavy ? 4 : 2) >> each || 1)) return;
    this.selfHash.build(); this.paired = K.close(n, this.selfHash.at, x.at, this.form.at, this.pairs.at, this.most);
  }

  step(world) {
    if (this.asleep) return;
    this.moved = true;
    const began = performance.now(); this.look(world); world.looked += performance.now() - began;
    const { n, x, prev, v, nor, near, hangs, fabric: F, mesh: { pin } } = this, X = x.at, N = nor.at, m = this.ea.length;
    const body = world.collider, { parts: SUB, rare, whole, time: span } = world, dt = span / SUB, share = whole / SUB, { spin: w, turn: aw, wind } = world; this.suit(share);
    const along = 1 / (2 + F.stretch / dt ** 2), across = 1 / (2 + F.shear / dt ** 2), limp = F.bend / (dt * rare) ** 2; // how readily links and folds are put right depends on how small the steps are
    const thick = this.mesh.snug ? 0.003 : 0.005 + this.layer * 0.002, room = this.mesh.sleeves ? 0.012 : world.sleeves ? 0.018 : 0, hold = world.grab?.id === this.id ? world.grab : null, damp = Math.max(0, 1 - (world.settling ? 4 : this.energy < 0.006 ? 4 + this.age / 90 : 0.8 + Math.max(0, this.age - 150) / 25) * dt);
    // While spinning and falling back after, layers push firmly and along the smoother outer cloth. At rest that
    // would make them tremble, so there they push gently, along the cloth beneath.
    const fast = world.firm > 0 ? 1 : 0, ground = 0.004 + (world.floor || 0), often = rare > 1 ? 2 : 4, homing = world.homing && 1 - (1 - world.homing) ** share;
    const light = Math.min(1, SUB / world.frames / 7); // with very few steps its own weight would stretch it, sleeves most of all, and its length is seen to twice over
    let energy = 0; const gate = this.gateWas, quick = Math.abs(w) > 1 || world.grab; if (this.mesh.open) body.span(); if (homing && this.rested) this.rest4.set(this.rested);
    for (let s = 0; s < SUB; s++) {
      K.move(n, X, v.at, prev.at, N, dt, damp, F.drag * 2.2, 9.81 * F.weight * light, w, aw, ...wind);
      const full = (s + 1) % rare === 0 || s === SUB - 1, feel = full || (quick && s % 2 === 1), turn = Math.floor(s / rare); // what is dear is done every few steps when time is short, but skin is felt for at every second one where cloth moves fast
      for (let k = SUB / world.frames < 6 ? 2 : 1; k; k--) K.edges(this.links_.at, m, X, along, across - along);
      if (full) K.bends(this.folds.at, this.soft.length, X, prev.at, 1 - 1 / rare, limp); // skipping any sets cloth trembling that is nearly at rest
      if (!world.loose) K.tethers(n, X, this.tied.at);
      K.pins(this.held.at, this.pins.length, X, this.target.at);
      if (homing) K.home(n, X, this.rested ? this.rest4.at : this.target.at, homing);
      if (hold) for (const [i, k, ...d] of hold.points) for (let a = 0; a < 3; a++) x[i * 4 + a] += clampTo(hold.at[a] + d[a] - x[i * 4 + a]) * k;
      if (!feel) { K.speed(n, X, prev.at, v.at, 1 / dt); continue; }
      if (full && turn % often === 0) K.apart(this.pairs.at, this.paired, X);
      if (full && (rare > 1 || s % 2 === 0)) {
        this.inner.forEach((g, k) => K.over_it(n, X, N, this.under.at, this.underOf.at, k, g.x.at, g.nor.at, g.edge.at, fast, g.asleep ? 0 : 0.25));
        if (this.cap) K.under_it(n, X, this.over.at, this.cap.x.at, this.cap.nor.at, this.cap.edge.at, fast, fast ? 0.05 : 0.03, fast ? 0.6 : 0.35);
        if (world.guard) for (const g of world.guard) K.arm(n, X, hangs.at, ...g.a, g.dx, g.dy, g.b[2] - g.a[2], g.len2, g.nx, g.ny, g.deep + room, g.wide + room, Math.min(g.a[1], g.b[1]) - 0.02, Math.max(g.a[1], g.b[1]) + 0.02);
        if (this.mesh.open) K.web(n, X, body.web.at, body.levels - 1.001, thick);
      }
      energy = K.touch(n, X, prev.at, v.at, this.target.at, near.at, hangs.at, body.P.at, body.N.at, body.B.at, body.start.at, body.list.at, rare > 1 || s % often === 0 ? 1 : 0, this.mesh.open ? 1 : 0, thick, F.grip, ground, dt, gate ? this.gated.at : 0, gate ? gate.P : 0, gate ? gate.N : 0, rare);
    }
    this.energy = energy / n;
    // Let settled cloth rest, even if a fold somewhere is still fidgeting.
    const stirred = hold || world.gust || Math.abs(w) > 0.05, t = world.frames;
    this.calm = this.energy < 0.0012 && !stirred ? this.calm + t : 0;
    this.age = stirred ? 0 : this.age + t;
    this.asleep = this.calm > 40 || (this.age > 240 && this.energy < 0.05) || this.age > 400;
  }
}
const four = (a, out) => { for (let i = 0, o = 0; i < a.length; i += 3, o += 4) { out[o] = a[i]; out[o + 1] = a[i + 1]; out[o + 2] = a[i + 2]; } return out; };
const clampTo = (d) => (d > 0.02 ? 0.02 : d < -0.02 ? -0.02 : d);

export class World {
  constructor() { this.garments = new Map(); this.spin = 0; this.turn = 0; this.wind = [0, 0, 0]; this.gust = 0; this.clock = 0; }
  list() { return [...this.garments.values()].sort((a, b) => a.layer - b.layer); }
  below(g) { return this.list().filter((q) => q.layer < g.layer && q.hashed); }
  above(g) { return this.list().find((q) => q.layer > g.layer && q.hashed && q.cover) || null; }
  forget() { for (const g of this.garments.values()) g.rested = null; }
  /** Take a piece off, or its old cut. */
  remove(id) { this.garments.get(id)?.free(); this.garments.delete(id); }
  wakeAll() { for (const g of this.garments.values()) g.wake(); }
  still() { return !this.grab && !this.gust && Math.abs(this.spin) < 0.01 && this.list().every((g) => g.asleep); }
  /** How many small steps a sixtieth of a second is made of when there is all the time in the world. */
  get full() { return this.list().reduce((s, g) => s + (g.asleep ? 0 : g.n), 0) > 5500 ? 8 : 10; }
  /** Whether the last bit of settling is going on that decides how cloth will hang from now on, which should look the same on every device. */
  get careful() { return !this.gust && !this.grab && Math.abs(this.spin) < 0.05 && this.list().every((g) => g.asleep || (!g.rested && g.energy < 0.01)); }
  /** Go on by so many sixtieths of a second, in `parts` small steps, or as many as is best, with folds and what is near seen to at every `rare` one. */
  step(frames = 1, parts = 0, rare = 1) {
    this.rare = rare; this.looked = 0; // ms spent on seeing what is near
    this.whole = this.full; this.parts = parts || this.whole * frames; this.whole *= frames; this.lean = rare > 2 || this.parts < this.whole * 0.6; this.frames = frames; // on a slow device, nearby things are looked for less often too
    this.time = DT * frames; this.clock += this.time;
    this.firm = Math.abs(this.spin) > 1 || (this.grab && this.garments.size > 1) ? 150 : Math.max(0, (this.firm || 0) - frames);
    if (this.gust) {
      const t = this.clock, s = this.gust * (1 + 0.45 * Math.sin(t * 1.7) + 0.3 * Math.sin(t * 4.1 + 1)), a = this.windAngle - (this.heading || 0) + 0.25 * Math.sin(t * 0.6);
      this.wind = [Math.sin(a) * s, 0.06 * s * Math.sin(t * 2.3), Math.cos(a) * s];
    } else this.wind = [0, 0, 0];
    const all = this.list();
    this.heavy = this.full < 10;
    // After spinning or wind, cloth is drawn back to the way it last hung, so that layers
    // always end up in the right order. If it was still on the move, it is hung afresh.
    if (Math.abs(this.spin) > 0.3 || this.gust) { if (!this.shaken) for (const g of all) if (!g.rested && g.energy < 0.03) g.rested = g.x.slice(); this.shaken = true; this.home = 0; } else if (this.grab) this.shaken = false;
    else if (this.shaken) this.home += frames;
    const known = all.every((g) => g.rested);
    this.homing = this.shaken && this.home > 15 && (known || this.home < 75) ? Math.min(0.06, (this.home - 15) * 0.0015) : 0;
    this.top = Math.max(...all.map((g) => g.layer));
    this.sleeves = all.some((g) => g.mesh.sleeves);
    for (const g of all) g.step(this);
    if (all.every((g) => g.asleep) && !this.gust && !this.grab) { this.shaken = false; for (const g of all) g.rested = g.x.slice(); }
  }
}
