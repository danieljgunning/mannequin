// What is drawn of the clothes: smooth folds laid over the coarse net that is simulated, and the way every point faces.

/** One round of Loop subdivision: smooth folds from a coarse simulation. */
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
  /** Even out sharp points where folds meet, which thick cloth doesn't have. Each round draws every point in towards those
   *  round it, then lets it out again by a little more: that takes away what is only a point or two across and leaves broad folds
   *  as deep as they were. Along an open edge a point goes by its neighbours on that edge, so a hem comes out as one smooth line. */
  ease(p, times) {
    const { n, E, e } = this, { pull, first, near } = (this.net ||= (() => {
      const open = new Uint8Array(n), first = new Uint32Array(n + 1), each = (f) => { for (let i = 0; i < E; i++) { const a = e[i * 4], b = e[i * 4 + 1], rim = e[i * 4 + 3] < 0; if (!open[a] || (open[a] === 2 && rim)) f(a, b); if (!open[b] || (open[b] === 2 && rim)) f(b, a); } };
      for (let i = 0; i < E; i++) if (e[i * 4 + 3] < 0) { open[e[i * 4]]++; open[e[i * 4 + 1]]++; }
      each((a) => first[a + 1]++); for (let i = 0; i < n; i++) first[i + 1] += first[i];
      const near = new Uint32Array(first[n]), at = first.slice(); each((a, b) => { near[at[a]++] = b * 3; });
      return { pull: Float32Array.from({ length: n }, (_, i) => (first[i + 1] > first[i] ? 1 / (first[i + 1] - first[i]) : 0)), first, near };
    })()), q = p.slice(), s = (this.sums ||= new Float32Array(n * 3));
    for (let t = 0; t < times * 2; t++) {
      const by = t % 2 ? -0.53 : 0.5;
      for (let i = 0, o = 0; i < n; i++, o += 3) { let x = 0, y = 0, z = 0; for (let k = first[i]; k < first[i + 1]; k++) { const b = near[k]; x += q[b]; y += q[b + 1]; z += q[b + 2]; } const w = pull[i]; s[o] = x * w; s[o + 1] = y * w; s[o + 2] = z * w; }
      for (let i = 0, o = 0; i < n; i++, o += 3) if (pull[i]) { q[o] += by * (s[o] - q[o]); q[o + 1] += by * (s[o + 1] - q[o + 1]); q[o + 2] += by * (s[o + 2] - q[o + 2]); }
    }
    return q;
  }
  /** Turn the lips under by the thickness of the cloth and light them as a rolled edge. */
  turn(p, nor, thick) {
    for (let i = 0; i < this.lip.length; i++) {
      const v = this.lip[i] * 3, w = this.along[i] * 3, o = (this.flat + i) * 3, nx = nor[v], ny = nor[v + 1], nz = nor[v + 2];
      const tx = p[w] - p[v], ty = p[w + 1] - p[v + 1], tz = p[w + 2] - p[v + 2];
      let x = ty * nz - tz * ny, y = tz * nx - tx * nz, z = tx * ny - ty * nx; const l = Math.sqrt(x * x + y * y + z * z) || 1;
      p[o] = p[v] - nx * thick; p[o + 1] = p[v + 1] - ny * thick; p[o + 2] = p[v + 2] - nz * thick;
      nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l;
    }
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
