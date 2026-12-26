// What is drawn of the clothes: smooth folds laid over the coarse net that is simulated, and the way every point faces.

/** One round of Loop subdivision: smooth folds from a coarse simulation. */
import { K, Block } from './heap.js';

export class Smoother {
  constructor(index, n) {
    const edges = new Map(), F = index.length / 3, tri = new Uint32Array(index.length);
    for (let i = 0; i < index.length; i++) {
      const t = i - (i % 3), a = index[i], b = index[t + ((i + 1) % 3)], c = index[t + ((i + 2) % 3)], key = a < b ? a * n + b : b * n + a;
      let e = edges.get(key);
      if (!e) edges.set(key, (e = [a, b, c, -1, edges.size])); else e[3] = c;
      tri[i] = n + e[4];
    }
    const list = [...edges.values()], rim = new Map(), sum = new Uint16Array(n);
    for (const [a, b, , d] of list) { sum[a]++; sum[b]++; if (d < 0) for (const [p, q] of [[a, b], [b, a]]) rim.set(p, [...(rim.get(p) || []), q]); }
    this.n = n; this.E = list.length; this.flat = this.count = n + list.length;
    this.e = new Int32Array(this.E * 4); list.forEach((e, i) => this.e.set(e.slice(0, 4), i * 4));
    this.val = sum; this.rim = Int32Array.from([...rim].filter(([, q]) => q.length === 2).flatMap(([p, q]) => [p, ...q]));
    this.beta = Float32Array.from(sum, (k, i) => (rim.has(i) ? 0 : k > 3 ? 3 / (8 * k) : 3 / 16));
    this.index = new Uint32Array(F * 12);
    for (let f = 0, o = 0; f < index.length; f += 3) for (const v of [index[f], tri[f], tri[f + 2], index[f + 1], tri[f + 1], tri[f], index[f + 2], tri[f + 2], tri[f + 1], tri[f], tri[f + 1], tri[f + 2]]) this.index[o++] = v;
    // A narrow lip turned under every open edge, so cloth has a thickness.
    const lip = new Map(), under = (v) => { if (!lip.has(v)) lip.set(v, this.flat + lip.size); return lip.get(v); }, turned = [], next = [];
    for (const [a, b, , d, k] of list) if (d < 0) for (const [p, q] of [[a, n + k], [n + k, b]]) { const P = under(p), Q = under(q); turned.push(q, p, P, q, P, Q); next[p] = q; }
    this.lip = Int32Array.from(lip.keys()); this.along = Int32Array.from(this.lip, (v) => next[v] ?? v);
    this.count += lip.size;
    const whole = new Uint32Array(this.index.length + turned.length); whole.set(this.index); whole.set(turned, this.index.length);
    this.skin = this.index; this.index = whole;
  }
  /** What is wanted of it for every picture is done by the fast sums (tools/cloth.py), in lists of its own. */
  ready(times) {
    const { n, E, e, count, flat, lip, along, rim, val, beta } = this, tris = this.skin.length, m = (this.block = new Block((n * 5 + count * 9) * 16 + E * 48 + tris * 4 + 4000)), by = (a, k) => { const o = m.i32(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] < 0 ? -1 : a[i] * k; return o; };
    const net = times ? this.links() : null, L = { q: m.points(n), s: m.points(n), p: m.points(count), nor: m.points(count), out: m.f32(count * 3 + 4), e: by(e, 16), rim: by(rim, 16), tris: by(this.skin, 16), share: m.f32(n * 2), lip: m.i32(lip.length * 2) };
    for (let i = 0; i < n; i++) { L.share[i * 2] = 1 - val[i] * beta[i]; L.share[i * 2 + 1] = beta[i]; } for (let i = 0; i < lip.length; i++) { L.lip[i * 2] = lip[i] * 16; L.lip[i * 2 + 1] = along[i] * 16; }
    if (net) { L.first = m.i32(n + 1); L.first.set(net.first); L.near = by(net.near, 16); L.pull = m.f32(n); L.pull.set(net.pull); }
    return (this.lists = L);
  }
  free() { this.block?.free(); }
  /** The smoothed cloth with its edges turned under, and the way every point of it faces, put into two lists of three numbers a point. */
  draw(x, times, thick, p, normals) {
    const { n, E, flat, count } = this, L = this.lists || this.ready(times); let from = x.at; if (times) { K.copy(from, L.q.at, n); from = L.q.at; K.ease(from, n, L.first.at, L.near.at, L.pull.at, L.s.at, times); }
    K.finer(from, L.p.at, n, L.e.at, E, L.share.at, L.rim.at, this.rim.length / 3); K.facing(L.p.at, flat, L.tris.at, this.skin.length / 3, L.nor.at); K.under_edge(L.p.at, L.nor.at, L.lip.at, this.lip.length, flat, thick);
    return { p: this.three(L.p, p, count), normals: this.three(L.nor, normals, count) };
  }
  /** A list of points as the page wants it, without the fourth numbers. */
  three(a, to, n = this.n) { const { out } = this.lists || this.ready(1); K.pack(a.at, out.at, n); to.set(out.subarray(0, n * 3)); return to; }
  run(p, out, size = 3) {
    const { n, E, e, beta, val, rim } = this;
    for (let i = 0; i < n; i++) for (let a = 0; a < size; a++) out[i * size + a] = p[i * size + a] * (1 - val[i] * beta[i]);
    for (let i = 0; i < E; i++) {
      const a = e[i * 4], b = e[i * 4 + 1], c = e[i * 4 + 2], d = e[i * 4 + 3], o = (n + i) * size;
      for (let k = 0; k < size; k++) {
        const A = p[a * size + k], B = p[b * size + k];
        out[a * size + k] += B * beta[a]; out[b * size + k] += A * beta[b];
        out[o + k] = d < 0 ? (A + B) / 2 : 0.375 * (A + B) + 0.125 * (p[c * size + k] + p[d * size + k]);
      }
    }
    for (let i = 0; i < rim.length; i += 3) for (let k = 0; k < size; k++) out[rim[i] * size + k] = 0.75 * p[rim[i] * size + k] + 0.125 * (p[rim[i + 1] * size + k] + p[rim[i + 2] * size + k]);
    for (let i = 0; i < this.lip.length; i++) for (let k = 0; k < size; k++) out[(this.flat + i) * size + k] = out[this.lip[i] * size + k];
    return out;
  }
  /** Which points each one is evened out with, for thick cloth, where sharp points where folds meet don't happen. Each round draws every point in towards those
   *  round it, then lets it out again by a little more: that takes away what is only a point or two across and leaves broad folds
   *  as deep as they were. Along an open edge a point goes by its neighbours on that edge, so a hem comes out as one smooth line. */
  links() {
    const { n, E, e } = this, open = new Uint8Array(n), first = new Uint32Array(n + 1), each = (f) => { for (let i = 0; i < E; i++) { const a = e[i * 4], b = e[i * 4 + 1], rim = e[i * 4 + 3] < 0; if (!open[a] || (open[a] === 2 && rim)) f(a, b); if (!open[b] || (open[b] === 2 && rim)) f(b, a); } };
    for (let i = 0; i < E; i++) if (e[i * 4 + 3] < 0) { open[e[i * 4]]++; open[e[i * 4 + 1]]++; }
    each((a) => first[a + 1]++); for (let i = 0; i < n; i++) first[i + 1] += first[i];
    const near = new Uint32Array(first[n]), at = first.slice(); each((a, b) => { near[at[a]++] = b; });
    return { pull: Float32Array.from({ length: n }, (_, i) => (first[i + 1] > first[i] ? 1 / (first[i + 1] - first[i]) : 0)), first, near };
  }
}

/** Which way each point faces: the average of the triangles round it, the bigger ones counting for more. */
export function vertexNormals(p, index, out) {
  out.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    out[a] += nx; out[a + 1] += ny; out[a + 2] += nz;
    out[b] += nx; out[b + 1] += ny; out[b + 2] += nz;
    out[c] += nx; out[c + 1] += ny; out[c + 2] += nz;
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.sqrt(out[i] * out[i] + out[i + 1] * out[i + 1] + out[i + 2] * out[i + 2]) || 1;
    out[i] /= l; out[i + 1] /= l; out[i + 2] /= l;
  }
  return out;
}
