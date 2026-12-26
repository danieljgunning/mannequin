// What his long shirt has besides its cloth: the collar, the buttons, and the cuffs when the sleeves are rolled up. The cloth is simulated. These are drawn
// shapes that ride on it, each point held by the cloth's own points beneath it.
import * as THREE from 'three';
import { Surface } from './cords.js';
import { dye } from './skin.js';
import { clothMaterial, tinted } from './tailoring.js';
import { clamp, mix, step, sin, cos, min, max, hypot, atan2, PI, TAU, add, sub, cross, unit } from './shoes.js';

/** A place on the cloth now, and which way it faces: three points and their shares. */
const now = (A, { i, w }) => [0, 1, 2].map((c) => A[i[0] * 3 + c] * w[0] + A[i[1] * 3 + c] * w[1] + A[i[2] * 3 + c] * w[2]);

/** The nearest place to a spot on some triangles. */
function nearest(P, tris, q) {
  let best = 1, at = null;
  for (const t of tris) {
    const a = t.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), e = sub(a[1], a[0]), f = sub(a[2], a[0]), d = sub(q, a[0]), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const ee = dot(e, e), ef = dot(e, f), ff = dot(f, f), de = dot(d, e), df = dot(d, f), k = ee * ff - ef * ef || 1e-12; let u = (ff * de - ef * df) / k, v = (ee * df - ef * de) / k;
    if (u < 0) { u = 0; v = clamp(df / ff); } if (v < 0) { v = 0; u = clamp(de / ee); } if (u + v > 1) { const s = clamp((dot(sub(q, a[1]), sub(a[2], a[1]))) / (ee - 2 * ef + ff)); u = 1 - s; v = s; }
    const p = add(add(a[0], e, u), f, v), l = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (l < best) { best = l; at = { i: t, w: [1 - u - v, u, v], p }; }
  }
  return at;
}

/** A sheet of points, `cols` round and `rows` across, with its lengths for the shader. */
class Sheet {
  constructor(cols, rows, closed, turned) {
    this.cols = cols; this.rows = rows; this.closed = closed; const n = cols * rows, g = (this.g = new THREE.BufferGeometry()), idx = [];
    for (const [k, s] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLay', 4], ['aInfo', 4], ['aTuck', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s));
    for (const k of ['position', 'normal']) g.getAttribute(k).setUsage(THREE.DynamicDrawUsage);
    for (let c = 0; c + 1 < cols; c++) for (let r = 0; r + 1 < rows; r++) { const a = c * rows + r, b = a + rows; turned ? idx.push(a, a + 1, b, b, a + 1, b + 1) : idx.push(a, b, a + 1, b, b + 1, a + 1); } this.flip = turned ? -1 : 1; // so that its right side is outwards
    g.setIndex(idx); this.X = g.getAttribute('position').array; this.mesh = new THREE.Mesh(g, clothMaterial({ id: 'shirtpiece', marks: { crotch: 0 } })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  put(c, r, p) { this.X.set(p, (c * this.rows + r) * 3); }
  /** How far along, how far up from its edge and from its end each point is. */
  lay(f) { const l = this.g.getAttribute('aLay').array, i = this.g.getAttribute('aInfo').array, a = this.g.getAttribute('aRest').array; for (let c = 0; c < this.cols; c++) for (let r = 0; r < this.rows; r++) { const o = c * this.rows + r, [x, y, kind, end] = f(c, r); l.set([x, y, kind, 0], o * 4); i.set([end, 0, 9, 9], o * 4); a.set([x, y, 0], o * 3); } }
  done() {
    const { flip } = this, { X, cols: C, rows: R } = this, N = this.g.getAttribute('normal').array, at = (c, r) => (c * R + r) * 3;
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) { const wrap = (k) => (this.closed ? (k + C - 1) % (C - 1) : clamp(k, 0, C - 1)), a = at(wrap(c - 1), r), b = at(wrap(c + 1), r), d = at(c, max(0, r - 1)), e = at(c, min(R - 1, r + 1)), n = unit(cross([X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]], [X[e] - X[d], X[e + 1] - X[d + 1], X[e + 2] - X[d + 2]])); N.set([n[0] * flip, n[1] * flip, n[2] * flip], at(c, r)); }
    this.g.getAttribute('position').needsUpdate = this.g.getAttribute('normal').needsUpdate = true;
  }
}

const ROUND_ = 97, STEPS = 14, EVERY = 0.0062, UP = 7, LEAF = 13; // the collar: places round the neck, and out over the cloth from there, and rows up the stand and down the leaf
/** The collar: a stand that goes up round the neck, and a leaf that folds over it and comes down on the shoulders, with two points in front. */
class Collar {
  constructor(rest, info, lay, skin, { open }) {
    this.open = open;
    // The neckline, as the edge of the cloth there, in order round from the front.
    const seen = new Map(), near = []; for (let t = 0; t < skin.length; t += 3) { const T = [skin[t], skin[t + 1], skin[t + 2]]; if (T.every((v) => lay[v * 4 + 2] < 0.9 && info[v * 4 + 2] < 0.13)) near.push(T); for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3], k = min(a, b) * 1e6 + max(a, b); seen.set(k, seen.has(k) ? null : [a, b]); } }
    const rim = new Set(); for (const e of seen.values()) if (e && e.every((v) => info[v * 4 + 2] < 0.004 && lay[v * 4 + 2] < 0.5)) e.forEach((v) => rim.add(v));
    const at = (v) => [rest[v * 3], rest[v * 3 + 1], rest[v * 3 + 2]], mid = [...rim].reduce((s, v) => s + rest[v * 3 + 2] / rim.size, 0), turn = (v) => (atan2(rest[v * 3], rest[v * 3 + 2] - mid) + TAU) % TAU, loop = [...rim].sort((a, b) => turn(a) - turn(b));
    const far = [0]; for (let k = 1; k < loop.length; k++) { const a = at(loop[k - 1]), b = at(loop[k]); far.push(far[k - 1] + hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } const long = (this.long = far[far.length - 1]);
    // From each place on it, a line out over the cloth, for the leaf to lie on.
    this.lines = Array.from({ length: ROUND_ }, (_, c) => {
      const d = mix(0.0008, long - 0.0008, c / (ROUND_ - 1)); let k = 1; while (k < loop.length - 1 && far[k] < d) k++; const f = clamp((d - far[k - 1]) / (far[k] - far[k - 1] || 1)), a = loop[k - 1], b = loop[k], base = { i: [a, b, b], w: [1 - f, f, 0] }, p0 = now(rest, base);
      let out = [0, 0, 0]; for (const T of near) for (const v of T) { const q = at(v), l = hypot(q[0] - p0[0], q[1] - p0[1], q[2] - p0[2]); if (l < 0.05 && info[v * 4 + 2] > 0.012 && info[v * 4 + 2] < 0.05) out = add(out, sub(q, p0)); } out = unit(out);
      const end = min(d, long - d), side = c < ROUND_ / 2 ? 1 : -1, along = unit(sub(at(loop[min(loop.length - 1, k + 1)]), at(loop[max(0, k - 2)]))); out = unit(add(out, along, side * (this.open ? 0.60 : 0.75) * step(0.085, 0, end))); // the points are cut slanting outwards
      const line = [base]; let p = p0; for (let s = 1; s < STEPS; s++) { const q = nearest(rest, near, add(p, out, EVERY)); if (!q) break; out = unit(add(sub(q.p, p), out, EVERY * 0.6)); p = q.p; line.push(q); } while (line.length < STEPS) line.push(line[line.length - 1]);
      return { line, end };
    });
    this.sheet = new Sheet(ROUND_, UP + LEAF + 2, false, true); this.sizes = this.lines.map(({ end }) => ({ high: mix(0.010, 0.043, step(0, 0.11, end)), leaf: mix(0.072, 0.062, clamp(end / 0.13)) }));
    this.sheet.lay((c, r) => { const { high, leaf } = this.sizes[c], e = this.lines[c].end; return [(c / (ROUND_ - 1)) * long, r < UP ? leaf + high - (r / (UP - 1)) * high : max(0, leaf * (1 - (r - UP + 1) / LEAF)), 0, r < UP + LEAF ? e : 9]; });
  }
  fit(P, N) {
    const rows = UP + LEAF, path = [], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], at = this.lines.map(({ line }) => line.map((q) => now(P, q))), to = this.lines.map(({ line }) => line.map((q) => unit(now(N, q))));
    // It stands square to the neckline as a whole, as his neck does. By the cloth beneath alone it would lean in at the sides, and his shoulders come through.
    let axis = [0, 0, 0]; const mid = at.reduce((s, p) => add(s, p[0], 1 / ROUND_), [0, 0, 0]); for (let c = 0; c < ROUND_; c++) axis = add(axis, cross(sub(at[c][0], mid), sub(at[(c + 1) % ROUND_][0], mid))); axis = unit(axis);
    let ups = this.lines.map(({ end }, c) => { const e = sub(at[c][0], at[c][2]), back = step(0.02, 0.11, end); return unit(add([0, 1, 2].map((a) => axis[a] * back), unit(add(e, to[c][0], hypot(...e) * 0.55)), 1 - back)); });
    for (let pass = 0; pass < 8; pass++) ups = ups.map((u, c) => unit([0, 1, 2].map((a) => u[a] * 2 + ups[max(0, c - 1)][a] + ups[min(ROUND_ - 1, c + 1)][a])));
    // The leaf falls straight from the fold to wherever on the cloth it is long enough to reach, and is held off whatever swells up beneath it.
    const spot = (c, d) => { const p = at[c], n = to[c], k = min(STEPS - 2, d | 0), f = clamp(d - k); return add([0, 1, 2].map((a) => mix(p[k][a], p[k + 1][a], f)), unit([0, 1, 2].map((a) => mix(n[k][a], n[k + 1][a], f))), 0.0055); };
    // The fold runs in one even line from the front to the back of his neck, however the neckline goes up and down over his shoulders.
    const tall = at.map((p) => dot(sub(p[0], mid), axis)), half = (ROUND_ - 1) / 2, front = (tall[0] + tall[ROUND_ - 1]) / 2 + this.sizes[0].high, rear = tall[half] + clamp(max(...tall) + 0.014 - tall[half], this.sizes[half].high, 0.056) /* no lower than at the sides */, highs = tall.map((h, c) => clamp(mix(front, rear, step(0, 1, 1 - Math.abs(c - half) / half)) - h, 0.012, 0.056));
    let far = this.sizes.map(({ leaf }, c) => { const top = add(at[c][0], ups[c], highs[c]); let d = 1; while (d < STEPS - 1 && hypot(...sub(spot(c, d), top)) < leaf) d += 0.1; return d; }), feet;
    for (let pass = 0; pass < 10; pass++) far = far.map((d, c) => (c && c < ROUND_ - 1 ? d * 0.5 + (far[c - 1] + far[c + 1]) * 0.25 : d)); feet = far.map((d, c) => spot(c, d));
    for (let pass = 0; pass < 10; pass++) feet = feet.map((q, c) => (c && c < ROUND_ - 1 ? [0, 1, 2].map((a) => q[a] * 0.5 + (feet[c - 1][a] + feet[c + 1][a]) * 0.25) : q)); // a cut edge has no steps in it
    for (let c = 0; c < ROUND_; c++) {
      const p = at[c], n = to[c], high = highs[c], up = ups[c], away = sub(p[0], mid), out = unit(add(away, up, -dot(away, up)));
      const row = []; for (let r = 0; r < UP; r++) { const t = r / (UP - 1); row.push(add(add(p[0], up, high * t - 0.003), out, 0.0012 * sin(t * PI))); }
      const top = add(row[UP - 1], up, 0.0012), foot = feet[c];
      for (let r = 0; r < LEAF; r++) {
        const t = (r + 1) / LEAF; let q = add([0, 1, 2].map((a) => mix(top[a], foot[a], t)), out, 0.0060 * min(1, t * 6) * (1 - t * t));
        for (let k = 0; k < STEPS; k++) { const v = sub(q, p[k]), h = dot(v, n[k]), l = hypot(...add(v, n[k], -h)); if (l < EVERY && h < 0.0055) q = add(q, n[k], (0.0055 - h) * step(EVERY, EVERY * 0.45, l)); }
        row.push(q);
      }
      for (let pass = 0; pass < 2; pass++) { const was = row.slice(); for (let r = UP; r < rows - 1; r++) row[r] = [0, 1, 2].map((a) => was[r][a] * 0.5 + (was[r - 1][a] + was[r + 1][a]) * 0.25); }
      path.push(row);
    }
    // Pressed cloth is smoother than what it lies on.
    for (let pass = 0; pass < 6; pass++) for (let r = 0; r < rows; r++) { const was = path.map((q) => q[r]); for (let c = 1; c < ROUND_ - 1; c++) path[c][r] = [0, 1, 2].map((a) => was[c][a] * 0.5 + (was[c - 1][a] + was[c + 1][a]) * 0.25); }
    path.forEach((row, c) => { row.forEach((p, r) => this.sheet.put(c, r, p)); const n = unit(now(N, this.lines[c].line[STEPS - 2])), last = row[rows - 1], in_ = unit(sub(row[rows - 2], last)); this.sheet.put(c, rows, add(last, n, -0.0022)); this.sheet.put(c, rows + 1, add(add(last, n, -0.0028), in_, 0.012)); });
    this.sheet.done();
  }
}

const TURNS = [[0.012, -0.0030], [0.002, -0.0022], [-0.0035, 0.0010], [-0.0045, 0.0052], [-0.0010, 0.0090], [0.006, 0.0104], [0.020, 0.0108], [0.032, 0.0104], [0.0385, 0.0096], [0.0402, 0.0076], [0.0408, 0.0060], [0.048, 0.0058], [0.0545, 0.0050], [0.0562, 0.0030], [0.0566, -0.0010]], AROUND = 73, HIGH = [0.003, 0.017, 0.031, 0.045, 0.058];
/** A sleeve rolled up: the last turn of it over the one before. How far up from its end each row is, and how far off the cloth. */
class Roll {
  constructor(cloth, { arm, last }, side) {
    const { from, u, len } = arm, v = unit(cross(u, [0, 0, 1])), z = cross(u, v); this.side = side;
    this.lines = Array.from({ length: AROUND }, (_, c) => { const a = ((c % (AROUND - 1)) / (AROUND - 1)) * TAU, d = add([v[0] * cos(a), v[1] * cos(a), v[2] * cos(a)], z, sin(a)), flip = (p) => [p[0] * side, p[1], p[2]]; let was = null; const got = HIGH.map((h) => (was = cloth.meets(flip(add(from, u, last * len - h)), flip(d), 0.16) || was)); return got.map((g) => g || got.find(Boolean)); });
    this.ok = this.lines.every((l) => l[0]); this.sheet = new Sheet(AROUND, TURNS.length, true, side > 0); this.sheet.lay((c, r) => [(c / (AROUND - 1)) * 0.36, max(0, TURNS[r][0]) + 0.0012, 1, 9]);
  }
  fit(P, N) {
    if (!this.ok) return; const R = TURNS.length, all = this.lines.map((l) => [l.map((q) => now(P, q)), l.map((q) => now(N, q))]), rows = [];
    for (let r = 0; r < R; r++) { const [h, off] = TURNS[r], t = ((h - HIGH[0]) / (HIGH[4] - HIGH[0])) * 4, k = clamp(Math.floor(t), 0, 3), f = t - k; rows.push(all.map(([p, n], c) => { const m = unit([0, 1, 2].map((a) => mix(n[k][a], n[k + 1][a], clamp(f)))); return add([0, 1, 2].map((a) => mix(p[k][a], p[k + 1][a], f)), m, off + (off > 0.002 ? 0.0009 * sin(c * 0.52 + this.side) * sin(c * 0.19 + r * 0.3) : 0)); })); }
    for (let pass = 0; pass < 4; pass++) for (const row of rows) { const was = row.slice(), n = AROUND - 1; for (let c = 0; c < n; c++) row[c] = [0, 1, 2].map((a) => was[c][a] * 0.5 + (was[(c + n - 1) % n][a] + was[(c + 1) % n][a]) * 0.25); row[n] = row[0]; }
    rows.forEach((row, r) => row.forEach((p, c) => this.sheet.put(c, r, p))); this.sheet.done();
  }
}

/** Buttons down the front, and one on each cuff: cream, dished, with four holes. */
class Buttons {
  constructor(cloth, { zip, low, open, gaps, rolled, arm, last }) {
    this.spots = []; const n = 7, hold = (o, d) => { const at = cloth.meets(o, d, 0.5); if (at) this.spots.push(at); };
    for (let k = 0; k < n; k++) { const y = mix(zip - 0.014, low + 0.115, k / (n - 1)); hold([open ? -(mix(gaps[0], gaps[1], (k / (n - 1)) ** 0.75) + 0.014) : 0, y, 0.45], [0, 0, -1]); }
    if (!rolled) for (const s of [1, -1]) { const p = add(arm.from, arm.u, last * arm.len - 0.030); hold([(p[0]) * s, p[1], p[2] - 0.2], [0, 0, 1]); }
    const line = [[0, 0.0012], [0.0030, 0.0012], [0.0036, 0.0021], [0.0046, 0.0025], [0.0053, 0.0019], [0.0055, 0.0008], [0.0052, 0]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), disc = new THREE.LatheGeometry(line, 28);
    this.disc = new THREE.InstancedMesh(disc, new THREE.MeshPhysicalMaterial({ color: '#e4dcc6', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }), this.spots.length); this.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.00062, 10).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#4a4238' }), this.spots.length * 4);
    for (const m of [this.disc, this.holes]) { m.frustumCulled = false; m.receiveShadow = true; } this.disc.castShadow = true;
  }
  fit(P, N) {
    this.spots.forEach((s, k) => {
      const n = unit(now(N, s)), p = add(now(P, s), n, 0.0016), x = unit(cross([0, 1, 0.01], n)), z = cross(x, n), put = (m, q, j) => m.instanceMatrix.array.set([...x, 0, ...n, 0, ...z, 0, ...q, 1], j * 16); put(this.disc, p, k);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b], e) => put(this.holes, add(add(add(p, x, a * 0.00115), z, b * 0.00115), n, 0.00128), k * 4 + e));
    }); this.disc.instanceMatrix.needsUpdate = this.holes.instanceMatrix.needsUpdate = true;
  }
}

export class Shirting {
  constructor({ marks, skin }, g) {
    const rest = g.getAttribute('aRest').array, info = g.getAttribute('aInfo').array, lay = g.getAttribute('aLay').array, cloth = new Surface(rest, skin);
    this.collar = new Collar(rest, info, lay, skin, marks); this.buttons = new Buttons(cloth, marks); this.rolls = marks.rolled ? [1, -1].map((s) => new Roll(cloth, marks, s)) : [];
    this.sheets = [this.collar.sheet, ...this.rolls.map((r) => r.sheet)]; this.meshes = [...this.sheets.map((s) => s.mesh), this.buttons.disc, this.buttons.holes];
  }
  fit(P, N) { this.collar.fit(P, N); this.buttons.fit(P, N); for (const r of this.rolls) r.fit(P, N); }
  paint({ color }) { for (const { mesh } of this.sheets) { dye(mesh.material, color); tinted(mesh.material, color); } }
  tick() {}
  bin() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); } }
}
