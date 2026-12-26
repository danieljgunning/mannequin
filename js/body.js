// The body: two sculpted mannequins and their sliders (tools/form.py), blended and posed at
// the shoulders, then smoothed with one round of Catmull-Clark subdivision.
// Metres, facing +z, soles at y = 0, +x on the viewer's right.
import { vertexNormals } from './cloth/smooth.js';
import { K, Block } from './cloth/heap.js';

export const BODY_DEFAULT = {
  form: 0, height: 172, weight: 0, muscle: 0,
  shoulders: 0, bust: 0, ribs: 0, waist: 0, belly: 0, hips: 0, seat: 0,
  neck: 0, arms: 0, thighs: 0, calves: 0, legs: 0, torso: 0, reach: 0,
};

/** The mesh holds its arms out to the side, which is how sleeves are cut. This lets them hang. */
const HANG = -0.56;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Every slider has a "more" and a "less" shape on each build, sculpted at the ends of its range
// (tools/form.py), so a weight of 1 is as far as any body should go.
const SLIDERS = ['shoulders', 'ribs', 'waist', 'belly', 'hips', 'seat', 'bust', 'neck', 'arms', 'thighs', 'calves'];
// Flesh does not change in one place alone: each part takes some of its neighbours' change.
const SHARE = {
  shoulders: { arms: 0.1 }, ribs: { waist: 0.25, bust: 0.1 }, waist: { belly: 0.25, hips: 0.1 }, belly: { waist: 0.2 },
  hips: { waist: 0.1, seat: 0.25, thighs: 0.25 }, seat: { hips: 0.25, thighs: 0.15 }, neck: { arms: 0.1, shoulders: 0.1 },
  arms: { shoulders: 0.15 }, thighs: { hips: 0.3, seat: 0.1, calves: 0.15 }, calves: { thighs: 0.25 },
};
/** Rises like x, then eases off so that stacked sliders never add up past the limit. */
const ease = (x) => x / (1 + x ** 4) ** 0.25;

/** Slider values to amounts of each shape. */
export function shapeWeights(b) {
  const w = { male: b.form }, tall = (b.height - 172) / 33;
  const three = (v) => ({ min: Math.max(0, -v), average: 1 - Math.abs(v), max: Math.max(0, v) }), m = three(b.muscle), k = three(b.weight);
  // A slim body has less to lose and a full one less room to gain.
  const lean = Math.min(1, m.min * 0.3 + k.min * 0.7), full = Math.min(1, m.max * 0.4 + k.max * 0.6);
  const room = (v) => v * (v < 0 ? 1 - 0.55 * lean : 1 - 0.45 * full);
  const lengths = { legs: ease(b.legs + tall * 0.55), torso: ease(b.torso + tall * 0.1), reach: ease(b.reach + tall * 0.45) };
  for (const [g, a] of [['female', 1 - b.form], ['male', b.form]]) {
    for (const i in m) for (const j in k) if (i !== 'average' || j !== 'average') w[`${g}-${i}-${j}`] = a * m[i] * k[j];
    const both = (name, v) => { w[`${name}-incr-${g}`] = a * Math.max(0, v); w[`${name}-decr-${g}`] = a * Math.max(0, -v); };
    for (const name of SLIDERS) {
      let v = b[name];
      for (const from in SHARE[name]) v += b[from] * SHARE[name][from];
      both(name, room(ease(v)));
    }
    for (const name in lengths) both(name, lengths[name]);
  }
  return w;
}

/** A list from the body file. It is packed as tools/squeeze.py says: whole numbers, each as its difference from the one before,
 *  the low bytes of all of them and then the higher ones. `rows` of `cols` were laid down column by column. */
function unpack(b, at, rows, cols, size, out, step = 1) {
  const n = rows * cols; let v = 0;
  for (let i = 0; i < n; i++) {
    let z = b[at + i]; if (size > 1) z |= b[at + n + i] << 8; if (size > 2) z |= b[at + 2 * n + i] << 16;
    v += (z >>> 1) ^ -(z & 1); out[cols === 1 ? i : (i % rows) * cols + ((i / rows) | 0)] = v * step;
  }
  return out;
}

export class BodyModel {
  /** The two figures as they come are first in the file and what the sliders do after, so they can be drawn while that is on its way. `whole` is when it is here. */
  static async load(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('The body file could not be loaded.');
    const from = res.body.getReader(); let b = new Uint8Array(1 << 18), got = 0;
    const room = (n) => { if (n > b.length) { const more = new Uint8Array(n); more.set(b.subarray(0, got)); b = more; } };
    const upTo = async (n) => { while (got < n) { const { done, value } = await from.read(); if (done) throw new Error('The body file stopped short.'); room(got + value.length); b.set(value, got); got += value.length; } };
    await upTo(4); const at = 4 + new DataView(b.buffer).getUint32(0, true);
    await upTo(at); const head = JSON.parse(new TextDecoder().decode(b.subarray(4, at)));
    room(at + head.bytes); await upTo(at + head.first);
    const model = new BodyModel(head, b, at);
    model.whole = upTo(at + head.bytes).then(() => { model.learn(head.shapes.slice(1), b, at); });
    return model;
  }

  constructor(head, b, at) {
    const n = (this.coarseCount = head.vertices), total = n + head.joints.length, q = head.quads;
    this.jointNames = head.joints;
    this.base = unpack(b, at + head.base, total, 3, 3, new Float32Array(total * 3), 1e-6);
    this.quads = unpack(b, at + head.faces, q, 4, 3, new Uint16Array(q * 4));
    this.armBytes = unpack(b, at + head.arm, n, 2, 2, new Uint8Array(n * 2));
    // The bones a pose turns (js/pose.js), and the four each point follows most.
    this.bones = head.bones; this.follows = unpack(b, at + head.follows, n, 4, 2, new Uint8Array(n * 4)); this.share = unpack(b, at + head.share, n, 4, 2, new Uint8Array(n * 4));
    // The shade that settles in hollows.
    for (const g of ['female', 'male']) this[`shade-${g}`] = unpack(b, at + head[`shade-${g}`], head.fine, 1, 2, new Uint8Array(head.fine));
    // The crease under her seat, finer than the mesh could hold: how far below it each point is, and how clear it is there.
    const { count, ids, far, base, shapes } = head.crease, read = (o) => unpack(b, at + o, count, 2, 2, new Float32Array(count * 2)).map((v, i) => v * (i % 2 ? 1e-4 : 1e-5));
    this.shapes = []; this.learn(head.shapes.slice(0, 1), b, at); // him
    this.crease = { ids: unpack(b, at + ids, count, 1, 3, new Uint16Array(count)), far, base: read(base), shapes: Object.entries(shapes).map(([name, o]) => [name, read(o)]), coarse: new Float32Array(total * 3) };
    this.coarse = new Float32Array(total * 3);
    this.buildTopology();
    this.positions = new Float32Array(this.count * 3); // before posing
    this.posed = new Float32Array(this.count * 3);
    this.normals = new Float32Array(this.count * 3);
    this.fold = { curve: [0, 0, 0, 0], clear: 0 }; // the crease, for the skin to draw
    this.under = { curve: [0, 0, 0, 0], clear: 0, mid: 0.085 }; // and the fold under her bust, with how far out its middle is
    this.shown = new Float32Array(this.count * 3); // posed, then bent into the chosen pose: what is drawn
    this.shownNormals = new Float32Array(this.count * 3);
    this.joints = {};
    // Arm membership, smoothed the same way as the surface: + for left, - for right.
    const arm = new Float32Array(total * 3);
    for (let i = 0; i < this.coarseCount; i++) { arm[i * 3] = this.armBytes[i * 2] / 255; arm[i * 3 + 1] = this.armBytes[i * 2 + 1] / 255; }
    const fine = this.subdivide(arm, new Float32Array(this.count * 3));
    this.arm = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.arm[i] = clamp(fine[i * 3], 0, 1) - clamp(fine[i * 3 + 1], 0, 1);
    // The crotch is one point of the mesh, found while the legs stand apart. Looking for the lowest
    // skin on the centre line later finds the thighs instead, once they touch.
    const B = this.subdivide(this.base, this.positions), knee = this.base[(this.coarseCount + this.jointNames.indexOf('l-knee')) * 3 + 1];
    let low = 9;
    for (let i = 0; i < this.count; i++) if (Math.abs(B[i * 3]) < 0.002 && B[i * 3 + 1] > knee + 0.05 && B[i * 3 + 1] < low) { low = B[i * 3 + 1]; this.crotchAt = i; }
    low = 9;
    for (let i = 0; i < this.coarseCount; i++) { const y = this.base[i * 3 + 1]; if (Math.abs(this.base[i * 3]) < 0.002 && y > knee + 0.05 && y < low) { low = y; this.lapAt = i; } }
  }

  /** What each shape changes, in hundredths of a millimetre. */
  learn(shapes, b, at) { for (const { name, count: n, ids, move } of shapes) this.shapes.push({ name, scale: 1e-5, ids: unpack(b, at + ids, n, 1, 3, new Uint16Array(n)), delta: unpack(b, at + move, n, 3, 2, new Int16Array(n * 3)) }); }
  /** Whether they are all here that this body is made of. */
  knows(b) { return Object.entries(shapeWeights(b)).every(([name, w]) => !w || this.shapes.some((s) => s.name === name)); }

  /** Points of the refined mesh: old vertices, then edges, then faces. */
  buildTopology() {
    const { quads, coarseCount: V } = this, F = quads.length / 4;
    const edgeOf = new Map(), ends = [], sides = [];
    const faceEdges = new Uint32Array(F * 4);
    for (let f = 0; f < F; f++) for (let k = 0; k < 4; k++) {
      const a = quads[f * 4 + k], b = quads[f * 4 + ((k + 1) % 4)], key = a < b ? a * 65536 + b : b * 65536 + a;
      let e = edgeOf.get(key);
      if (e === undefined) { e = ends.length / 2; edgeOf.set(key, e); ends.push(a, b); sides.push(f, -1); } else sides[e * 2 + 1] = f;
      faceEdges[f * 4 + k] = e;
    }
    const E = ends.length / 2;
    this.ends = Uint32Array.from(ends); this.sides = Int32Array.from(sides);
    this.valence = new Float32Array(V); this.rim = new Uint8Array(V);
    for (let e = 0; e < E; e++) for (const v of [ends[e * 2], ends[e * 2 + 1]]) { this.valence[v]++; if (sides[e * 2 + 1] < 0) this.rim[v] = 1; }
    this.count = V + E + F;
    const idx = new Uint32Array(F * 24);
    let o = 0;
    for (let f = 0; f < F; f++) for (let k = 0; k < 4; k++) {
      const v = quads[f * 4 + k], e = V + faceEdges[f * 4 + k], p = V + faceEdges[f * 4 + ((k + 3) % 4)], c = V + E + f;
      idx.set([v, e, c, v, c, p], o); o += 6;
    }
    this.index = idx;
  }

  subdivide(P, out) {
    const { quads, ends, sides, valence, rim, coarseCount: V } = this, E = ends.length / 2, F = quads.length / 4;
    const e0 = V * 3, f0 = (V + E) * 3;
    out.fill(0, 0, e0);
    for (let f = 0; f < F; f++) for (let a = 0; a < 3; a++)
      out[f0 + f * 3 + a] = (P[quads[f * 4] * 3 + a] + P[quads[f * 4 + 1] * 3 + a] + P[quads[f * 4 + 2] * 3 + a] + P[quads[f * 4 + 3] * 3 + a]) / 4;
    for (let e = 0; e < E; e++) {
      const i = ends[e * 2], j = ends[e * 2 + 1], s = sides[e * 2], t = sides[e * 2 + 1];
      for (let a = 0; a < 3; a++) {
        const sum = P[i * 3 + a] + P[j * 3 + a];
        out[e0 + e * 3 + a] = t < 0 ? sum / 2 : (sum + out[f0 + s * 3 + a] + out[f0 + t * 3 + a]) / 4;
        out[i * 3 + a] += sum; out[j * 3 + a] += sum; // 2R, summed over edges
      }
    }
    const Q = (this.faceSum ||= new Float32Array(V * 3)).fill(0);
    for (let f = 0; f < F; f++) for (let k = 0; k < 4; k++) for (let a = 0; a < 3; a++) Q[quads[f * 4 + k] * 3 + a] += out[f0 + f * 3 + a];
    for (let v = 0; v < V; v++) {
      const n = valence[v];
      for (let a = 0; a < 3; a++) {
        const i = v * 3 + a;
        out[i] = rim[v] || !n ? P[i] : (Q[i] / n + out[i] / n + (n - 3) * P[i]) / n;
      }
    }
    return out;
  }

  shape(b) {
    const P = this.coarse, w = shapeWeights(b);
    P.set(this.base);
    for (const s of this.shapes) {
      const k = (w[s.name] || 0) * s.scale;
      if (Math.abs(k) < 1e-12) continue;
      const { ids, delta } = s;
      for (let i = 0; i < ids.length; i++) {
        const v = ids[i] * 3;
        P[v] += delta[i * 3] * k; P[v + 1] += delta[i * 3 + 1] * k; P[v + 2] += delta[i * 3 + 2] * k;
      }
    }
    this.findCrease(w);
    this.fitHead(P, b);
    let low = 1e9, top = -1e9;
    for (let i = 1; i < this.coarseCount * 3; i += 3) { if (P[i] < low) low = P[i]; if (P[i] > top) top = P[i]; }
    for (let i = 1; i < P.length; i += 3) P[i] -= low;
    this.top = top - low;
    this.jointNames.forEach((n, i) => { const o = (this.coarseCount + i) * 3; this.joints[n] = [P[o], P[o + 1], P[o + 2]]; });
    this.partLegs(P);
    this.subdivide(P, this.positions); this.shaped = (this.shaped || 0) + 1;
    this.drawCrease(); this.drawUnder(b.form);
    this.joints.crotch = [...this.positions.subarray(this.crotchAt * 3, this.crotchAt * 3 + 3)]; // goes with the joints to the tailor
    this.angle = this.clear(HANG);
    this.poseInto(this.positions, this.posed);
    vertexNormals(this.posed, this.index, this.normals);
    return this;
  }

  /** Where the crease under the seat runs on this build. */
  findCrease(w) {
    const { ids, far, base, shapes, coarse: C } = this.crease;
    for (let i = 0; i < C.length; i += 3) C[i] = far;
    for (let q = 0; q < ids.length; q++) { C[ids[q] * 3] = base[q * 2]; C[ids[q] * 3 + 1] = base[q * 2 + 1]; }
    for (const [name, d] of shapes) { const k = w[name] || 0; if (k) for (let q = 0; q < ids.length; q++) { C[ids[q] * 3] += d[q * 2] * k; C[ids[q] * 3 + 1] += d[q * 2 + 1] * k; } }
  }
  /** A smooth curve through it, by how far out from the middle: the mesh alone would leave it jagged. */
  drawCrease() {
    const { ids, coarse: C } = this.crease, P = this.positions, M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]); let clear = 0;
    for (const v of ids) {
      const d = C[v * 3], k = C[v * 3 + 1]; if (k < 0.02 || Math.abs(d) > 0.02) continue;
      const x = Math.abs(P[v * 3]) * 10, w = k * (1 - Math.abs(d) / 0.02), y = P[v * 3 + 1] + d, t = [1, x, x * x, x * x * x, y]; clear = Math.max(clear, k);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) M[r][c] += w * t[r] * t[c];
    }
    this.fold.clear = Math.min(1, clear); if (clear) this.fold.curve = this.hollow(this.through(M));
  }
  /** That runs along the bottom of the valley, on the thigh. The eye sees the crease higher, in the dark of the hollow, which is
   *  about half way from there to where the seat turns under most steeply. That is looked for up the skin, column by column. */
  hollow(low) {
    const P = this.positions, M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]), STEP = 0.0025, N = 25, S = 2, at = (x) => { const q = x * 10; return low[0] + q * (low[1] + q * (low[2] + q * low[3])); };
    this.behind ||= Uint32Array.from({ length: this.count }, (_, v) => v).filter((v) => Math.abs(this.arm[v]) < 0.2 && P[v * 3] > 0 && P[v * 3 + 2] < 0.01);
    const mid = at(0.08), near = this.behind.filter((v) => Math.abs(P[v * 3 + 1] - mid) < 0.09 && P[v * 3] < 0.17);
    for (let x = 0.025; x < 0.14; x += 0.01) {
      const from = at(x) - 0.010, sum = new Float64Array(N), share = new Float64Array(N);
      for (const v of near) {
        const a = (P[v * 3] - x) / 0.008; if (a > 2.5 || a < -2.5) continue; const h = (P[v * 3 + 1] - from) / STEP;
        for (let i = Math.max(0, Math.ceil(h - 6)); i <= Math.min(N - 1, h + 6); i++) { const w = Math.exp(-a * a - (((h - i) * STEP) / 0.006) ** 2); sum[i] += w * P[v * 3 + 2]; share[i] += w; }
      }
      // Every slope has a say, the steepest by far the most, so the crease slides and never jumps as the body changes.
      let all = 0, y = 0, best = 0; for (let i = S; i < N - S; i++) { if (share[i - S] < 1e-3 || share[i + S] < 1e-3) continue; const d = Math.max(0, sum[i - S] / share[i - S] - sum[i + S] / share[i + S]), w = d ** 6; best = Math.max(best, d); all += w; y += w * (from + STEP * i); }
      if (!all) continue; const q = x * 10, t = [1, q, q * q, q * q * q, y / all + (at(x) - y / all) * 0.45];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) M[r][c] += best * 100 * t[r] * t[c];
    }
    return M[0][0] ? this.through(M) : low;
  }
  /** The cubic that runs nearest to what was summed up in M. */
  through(M) {
    for (let r = 0; r < 4; r++) M[r][r] += 1e-6 + r * r * 2e-4; // as straight as it can be
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) if (q !== r) { const f = M[q][r] / M[r][r]; for (let c = r; c < 5; c++) M[q][c] -= f * M[r][c]; }
    return M.map((m, r) => m[4] / m[r]);
  }
  /** The fold under her bust. It belongs in the shadow, where the underside turns in most steeply, and not a centimetre lower
   *  where the skin levels off on the ribs. That is looked for on the skin itself, column by column, and only beneath the breast.
   *  How sharply the body bends in there says how clear the fold is. */
  drawUnder(form) {
    const P = this.positions, top = this.joints['l-shoulder'][1], fold = this.under; fold.clear = 0; if (form > 0.5) return;
    this.front ||= Uint32Array.from({ length: this.count }, (_, v) => v).filter((v) => Math.abs(this.arm[v]) < 0.2 && P[v * 3] > 0 && P[v * 3 + 2] > 0.02);
    const near = this.front.filter((v) => P[v * 3 + 1] < top - 0.07 && P[v * 3 + 1] > top - 0.26);
    const M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]), STEP = 0.0025, FROM = top - 0.225, N = 48, S = 4, T = 2, sharp = [], mid = (fold.mid = this.breast(near));
    for (let k = -4; k <= 4; k++) {
      const x = mid * (1 + k * 0.1);
      const sum = new Float64Array(N), share = new Float64Array(N);
      for (const v of near) {
        const a = (P[v * 3] - x) / 0.009; if (a > 2.5 || a < -2.5) continue; const at = (P[v * 3 + 1] - FROM) / STEP;
        for (let i = Math.max(0, Math.ceil(at - 6)); i <= Math.min(N - 1, at + 6); i++) { const w = Math.exp(-a * a - (((at - i) * STEP) / 0.006) ** 2); sum[i] += w * P[v * 3 + 2]; share[i] += w; }
      }
      const deep = (i) => (share[i] > 1e-3 ? sum[i] / share[i] : NaN), some = (v) => Math.max(0, v || 0); // nothing where there is no skin
      // Every slope has a say, the steepest by far the most, so the fold slides and never jumps as the body changes.
      let best = 0, all = 0, y = 0;
      for (let i = S; i < N - S; i++) { best = Math.max(best, some(deep(i - S) + deep(i + S) - 2 * deep(i))); const w = some(deep(i + T) - deep(i - T)) ** 6; all += w; y += w * (FROM + STEP * i); }
      if (k > -4 && k < 3) sharp.push(best); if (!all) continue;
      const q = x * 10, t = [1, q, q * q, q * q * q, y / all], w = 30 * (1 - (k / 6) ** 2); for (let r = 0; r < 4; r++) for (let e = 0; e < 5; e++) M[r][e] += w * t[r] * t[e];
    }
    fold.clear = clamp((sharp.reduce((a, b) => a + b, 0) / sharp.length - 0.003) / 0.012, 0, 1); if (fold.clear) fold.curve = this.through(M);
  }
  /** How far out the middle of a breast is, by where its side drops off. It comes out where the bikini has it (`breast()` there), but is
   *  needed whatever she wears. */
  breast(near) {
    const P = this.positions; let tip = near[0]; for (const v of near) if (P[v * 3 + 2] > P[tip * 3 + 2]) tip = v;
    const level = near.filter((v) => Math.abs(P[v * 3 + 1] - P[tip * 3 + 1]) < 0.015);
    const deep = (x) => { let sum = 0, all = 1e-9; for (const v of level) { const w = Math.exp(-(((P[v * 3] - x) / 0.004) ** 2) - ((P[v * 3 + 1] - P[tip * 3 + 1]) / 0.007) ** 2); sum += w * P[v * 3 + 2]; all += w; } return sum / all; };
    let edge = 0.09; while (edge < 0.17 && deep(edge - 0.005) - deep(edge + 0.005) < 0.012) edge += 0.001;
    return edge * 0.72;
  }

  /** Full thighs press together at the middle instead of passing through each other. */
  partLegs(P) {
    const B = this.base, top = P[this.lapAt * 3 + 1];
    for (let v = 0, i = 0; v < this.coarseCount; v++, i += 3) {
      const t = clamp((top - P[i + 1]) / 0.03, 0, 1);
      if (!t || Math.abs(B[i]) < 1e-4) continue;
      const s = Math.sign(B[i]), x = P[i] * s, h = clamp(0.5 + (0.5 * (0.004 - x)) / 0.008, 0, 1);
      P[i] += s * t * (h * (0.004 - x) + 0.008 * h * (1 - h));
    }
  }

  shade(form, out) { const F = this['shade-female'], M = this['shade-male']; for (let v = 0; v < this.count; v++) out[v] = (F[v] * (1 - form) + M[v] * form) / 255; return out; }

  /** Heads vary far less than height does, so a short figure needs a relatively larger one. */
  fitHead(P, b) {
    const at = (n) => (this.coarseCount + this.jointNames.indexOf(n)) * 3, k = -0.075 * (b.height - 172) / 33;
    const y0 = P[at('neck') + 1] + 0.02, y1 = P[at('head') + 1], cy = y1, cz = P[at('head') + 2];
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 1] < y0 || Math.abs(P[i]) > 0.14) continue;
      const s = 1 + k * step(y0, y1, P[i + 1]);
      P[i] *= s; P[i + 1] = cy + (P[i + 1] - cy) * s; P[i + 2] = cz + (P[i + 2] - cz) * s;
    }
  }

  /** Lift the arms just enough that hands and forearms never sink into the hips. */
  clear(angle) {
    const P = this.positions, { arm } = this, [sx, sy] = this.joints['l-shoulder'], CELL = 0.02, W = (this.wide ||= new Float32Array(70 * 40));
    const cell = (y, z) => { const i = Math.floor(y / CELL), k = Math.floor(z / CELL) + 20; return i < 0 || i > 69 || k < 0 || k > 39 ? -1 : i * 40 + k; };
    W.fill(0);
    for (let i = 0, v = 0; i < P.length; i += 3, v++) if (P[i] > 0 && arm[v] < 0.02) { const c = cell(P[i + 1], P[i + 2]); if (c >= 0 && P[i] > W[c]) W[c] = P[i]; }
    const reach = (this.reachList ||= Array.from(arm.keys()).filter((v) => arm[v] > 0.99 && v % 3 === 0));
    const hits = (t) => {
      const c = Math.cos(t), s = Math.sin(t);
      for (const v of reach) {
        const x = P[v * 3] - sx, y = P[v * 3 + 1] - sy;
        if (x * x + y * y < 0.045) continue; // near the shoulder, arm and side may touch
        const q = cell(sy + x * s + y * c, P[v * 3 + 2]);
        if (q >= 0 && W[q] && sx + x * c - y * s < W[q] + 0.026) return true;
      }
      return false;
    };
    if (!hits(angle)) return angle;
    let lo = angle, hi = angle;
    do { lo = hi; hi += 0.08; } while (hits(hi) && hi < 0.6);
    for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (hits(mid)) lo = mid; else hi = mid; }
    return hi;
  }

  poseInto(src, out) {
    const [sx, sy] = this.joints['l-shoulder'], { arm, angle } = this;
    for (let i = 0; i < this.count; i++) {
      const w = arm[i], o = i * 3;
      out[o + 2] = src[o + 2];
      if (w === 0) { out[o] = src[o]; out[o + 1] = src[o + 1]; continue; }
      const c = Math.cos(angle * w), s = Math.sin(angle * w), px = w > 0 ? sx : -sx, x = src[o] - px, y = src[o + 1] - sy;
      out[o] = px + x * c - y * s; out[o + 1] = sy + x * s + y * c;
    }
  }
}


/** Where the neck, the collarbones and the hollows by the arms are, 0 to 1 at each point: skin that is shaded as one smooth form. */
export function calmed(body, rest, joints) {
  const S = joints['l-shoulder'], neck = joints.neck[1], out = new Float32Array(body.count), ease = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let v = 0; v < body.count; v++) {
    const x = Math.abs(rest[v * 3]), y = rest[v * 3 + 1], z = rest[v * 3 + 2];
    const collar = ease(y, S[1] - 0.075, S[1] - 0.025) * (1 - ease(y, neck + 0.055, neck + 0.095)) * (1 - ease(x, S[0] + 0.01, S[0] + 0.06));
    const pit = Math.exp(-((((x - S[0] + 0.015) / 0.062) ** 2 + ((y - S[1] + 0.085) / 0.100) ** 2) ** 2));
    const between = z > S[2] ? 0.35 * Math.exp(-((x / 0.045) ** 4)) * ease(y, S[1] - 0.20, S[1] - 0.15) * (1 - ease(y, S[1] - 0.05, S[1])) : 0; // lightly, where the two sides of the bust meet
    out[v] = Math.max(collar, between, pit * (z > S[2] - 0.09 ? 1 : 0.6));
  }
  return out;
}
/** What has to be worked out over the whole skin for every picture while she moves, done by the fast sums (tools/cloth.py) in lists of their own. */
export class Skin {
  constructor(body) {
    const { index: I, count: n, calmed: k } = (this.body = body), near = new Map(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e]; if (k[a] < 0.02) continue; if (!near.has(a)) near.set(a, new Set()); near.get(a).add(I[t + (e + 1) % 3]).add(I[t + (e + 2) % 3]); }
    const start = [0], to = []; for (const s of near.values()) { for (const v of s) to.push(v * 16); start.push(to.length); }
    const m = new Block(n * 128 + I.length * 4 + to.length * 4 + near.size * 32 + 4000), list = (a) => { const o = m.i32(a.length); o.set(a); return o; };
    this.stood = m.points(n); this.at = m.points(n); this.faces = m.points(n); this.raw = m.points(n); this.out = m.f32(n * 3 + 1); this.next = m.points(near.size); this.creased = m.f32(n); this.much = m.f32(n); this.much.set(k);
    this.tris = list(I.map((v) => v * 16)); this.who = list(Array.from(near.keys(), (v) => v * 16)); this.start = list(start); this.to = list(to);
  }
  /** Even out which way the skin faces round the neck and armpits, so the light runs over it without a line. */
  calm() { const { faces, who, start, to, next, much } = this; K.calm(faces.at, who.at, who.length, start.at, to.at, next.at, much.at, this.rounds); }
  face(p) { K.facing(p.at, this.body.count, this.tris.at, this.tris.length / 3, this.faces.at); }
  give(a, to) { const { out, body: { count: n } } = this; K.pack(a.at, out.at, n); to.set(out.subarray(0, n * 3)); }
  take(a, to) { const { out, body: { count: n } } = this; out.set(a); K.unpack(out.at, to.at, n); }
  /** Which way every point of a skin faces. */
  normals(P, N) { this.take(P, this.at); this.face(this.at); this.give(this.faces, N); return N; }
  /** The standing body as it is shown, in a pose if there is one. That can fold the skin through itself at the neck and armpits, and there it is relaxed,
   *  found by how far it faces from the even skin round it. While she moves it is evened out less on a device that finds that hard. */
  show(poser, moving) {
    const t = performance.now(); this.rounds = moving && this.took > 2.2 ? 5 : 14; this.lay(poser); const took = (performance.now() - t) * (this.rounds < 14 ? 2 : 1); this.took = (this.took ?? 3) * 0.7 + took * 0.3;
  }
  lay(poser) {
    const { body, stood, at, faces, raw, who, start, to, next, much, creased } = this, n = body.count;
    if (!poser.on) { body.shown.set(body.posed); this.take(body.normals, faces); this.calm(); this.give(faces, body.shownNormals); return; }
    this.take(body.posed, stood); K.carried(n, poser.turns.at, stood.at, at.at); this.face(at); K.copy(faces.at, raw.at, n); this.calm();
    if (K.unfold(at.at, raw.at, faces.at, who.at, who.length, start.at, to.at, next.at, much.at, creased.at, this.rounds < 14 ? 12 : 24)) { this.face(at); this.calm(); }
    this.give(at, body.shown); this.give(faces, body.shownNormals);
  }
}
