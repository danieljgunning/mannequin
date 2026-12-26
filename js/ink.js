// The pen the tattoo designs are drawn with. Every mark is a limb: a curve that swells and runs out to a claw. Limbs are
// not painted but added to a map of how far each spot is from the ink, which lets them melt into one another where they
// meet, the way skin webs between fingers. The map is inked at the end, solid or as a broken outline with solid tips.
const { sin, cos, atan2, abs, min, max, hypot, PI, round, floor } = Math, TAU = PI * 2;
const N = 512, H = N / 2, FAR = 99, FIT = 0.94, // drawn a little under size, so that no claw is cut off at the edge
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const spot = (i, j) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5453; return v - floor(v); };
const mist = (x, y) => { const i = floor(x), j = floor(y); let f = x - i, g = y - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g); return (spot(i, j) * (1 - f) + spot(i + 1, j) * f) * (1 - g) + (spot(i, j + 1) * (1 - f) + spot(i + 1, j + 1) * f) * g; };

export class Ink {
  constructor(seed = 7, slim = 1) {
    this.slim = slim; // how much finer than drawn the limbs come out
    this.d = new Float32Array(N * N).fill(FAR); this.r = new Float32Array(N * N).fill(FAR); // how far from the ink, and how thick that limb is there
    this.new = new Float32Array(N * N).fill(FAR); this.newR = new Float32Array(N * N);
    this.any = dice(seed * 7919 + 13); this.turn = 0; for (let i = 0; i < 4; i++) this.any();
  }

  /** A limb that sets off from `p` in direction `a` and curls as it goes, by `curl` in all; a pair bends one way and then another. */
  grow(p, a, len, w, curl = 0, o = {}) {
    const [c, e] = Array.isArray(curl) ? curl : [curl, 0], n = max(6, round(len / 6)), pts = [p]; let [x, y] = p;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, h = a + (e ? (t < 0.5 ? c * t * 2 : c + e * (t * 2 - 1)) : c * t); x += (cos(h) * len) / n; y += (sin(h) * len) / n; pts.push([x, y]); }
    return this.limb(pts, w, o);
  }
  /** A limb along a smooth line through a few points. */
  path(pts, w, o = {}) {
    const out = [], n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const [a, b, c, d] = [pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, n - 1)]], steps = max(3, round(hypot(c[0] - b[0], c[1] - b[1]) / 6));
      for (let s = 0; s < steps + (i === n - 2); s++) { const t = s / steps; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); }
    }
    return this.limb(out, w, o);
  }
  /** `w` across at its thickest, `lean` of the way along, where it starts `root` as thick. `both` runs out at both ends and `waist`
   *  at neither. `web` is how widely it melts into what it meets, `barb` how many small thorns it has, and `big` their size. */
  limb(pts, w, { lean = 0.22, root = 0.7, both = false, waist = 0, web = 13, barb = -1, big = 1 } = {}) {
    w *= this.slim; const n = pts.length - 1, along = pts.map((_, i) => { const a = pts[max(i - 1, 0)], b = pts[min(i + 1, n)]; return atan2(b[1] - a[1], b[0] - a[0]); }), k = both ? 0 : root;
    const thick = pts.map((_, i) => { const t = i / n; return (w / 2) * (waist ? 1 - waist * sin(t * PI) : t < lean ? k + (1 - k) * sin(((t / lean) * PI) / 2) : max(0, (1 - t) / (1 - lean)) ** 1.12); });
    const c = { pts, along, thick, n }; this.lay(c, web);
    const long = pts.reduce((s, p, i) => (i ? s + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0), many = barb < 0 ? floor(long / 88) : barb;
    for (let i = 0; i < many; i++) this.barb(c, 0.1 + (0.56 * (i + this.any() * 0.9)) / many, this.any() < 0.5 ? 1 : -1, (5 + this.any() ** 2 * 15 + w * 0.15) * big);
    return c;
  }
  /** A small thorn on the edge of a limb. */
  barb(c, t, side, size) {
    const i = round(t * c.n), h = c.along[i], r = c.thick[i], out = h + (side * PI) / 2, [x, y] = c.pts[i], way = this.any() < 0.75 ? 1 : -1, b = min(3.4, 1.6 + r * 0.25), pts = [];
    for (let s = 0; s <= 4; s++) { const q = s / 4, u = r * 0.5 + (size + r * 0.5) * (q * 1.25 - q * q * 0.35), v = way * size * (q * q * 0.95 - 0.1); pts.push([x + cos(out) * u + cos(h) * v, y + sin(out) * u + sin(h) * v]); }
    this.lay({ pts, thick: [b * 1.7, b * 1.35, b * 0.95, b * 0.5, 0], n: 4 }, 7);
  }
  /** Claws leaving a limb, `side` 1 or -1, or 0 for turn about. Each curls back round to run the way the limb does. */
  claws(c, { n = 5, a = 0.12, b = 0.85, len = 60, w = 11, side = 0, sweep = 1, curl = 0.9, ...o } = {}) {
    return Array.from({ length: n }, (_, i) => {
      const t = n > 1 ? a + ((b - a) * i) / (n - 1) : a, k = round(t * c.n), s = side || (i % 2 ? 1 : -1), of = (v) => (typeof v === 'function' ? v(t, i) : v);
      return this.grow(c.pts[k], c.along[k] + s * of(sweep), of(len), of(w), -s * of(curl), { root: 0.9, ...o });
    });
  }
  /** A strand from one limb to another, thin in the middle. The gaps it leaves are half the look. */
  tie(c, t, e, u, w = 9, sag = 0, o = {}) {
    const p = c.pts[round(t * c.n)], q = e.pts[round(u * e.n)], dx = q[0] - p[0], dy = q[1] - p[1];
    return this.path([p, [p[0] + dx / 2 - dy * sag, p[1] + dy / 2 + dx * sag], q], w, { waist: 0.45, barb: 0, ...o });
  }
  /** A gap cut out of the ink, `long` by `wide`, running along `a`. */
  hole(x, y, long, wide, a = 0) {
    const { d } = this, ca = cos(a + this.turn), sa = sin(a + this.turn), [X, Y] = this.spun([x, y]), R = max(long, wide) + 12;
    for (let j = max(0, floor(Y + H - R)); j < min(N, Y + H + R); j++) for (let i = max(0, floor(X + H - R)); i < min(N, X + H + R); i++) {
      const px = i + 0.5 - H - X, py = j + 0.5 - H - Y, u = px * ca + py * sa, v = -px * sa + py * ca, pinch = max(0.05, 1 - (u / long) ** 2), e = max(abs(v) - wide * pinch, abs(u) - long * 0.98), o = j * N + i, k = max(5 - abs(d[o] + e), 0) / 5;
      d[o] = max(d[o], -e) + k * k * 1.25;
    }
  }
  at(c, t) { const k = round(t * c.n); return [c.pts[k], c.along[k]]; }
  /** The same thing `n` times round the middle. */
  round(n, fn) { for (let i = 0; i < n; i++) { this.turn = (i / n) * TAU; fn(i); } this.turn = 0; }
  spun([x, y]) { const c = cos(this.turn), s = sin(this.turn); return [(x * c - y * s) * FIT, (x * s + y * c) * FIT]; }

  lay({ pts, thick, n }, web) {
    const { d, r, new: e, newR } = this, seen = [], P = pts.map((p) => this.spun(p));
    for (let q = 0; q < n; q++) {
      const [ax, ay] = P[q], [bx, by] = P[q + 1], ra = thick[q] * FIT, rb = thick[q + 1] * FIT, ux = bx - ax, uy = by - ay, l = ux * ux + uy * uy || 1e-6, R = max(ra, rb) + web + 1;
      const x0 = max(0, floor(min(ax, bx) + H - R)), x1 = min(N - 1, max(ax, bx) + H + R), y0 = max(0, floor(min(ay, by) + H - R)), y1 = min(N - 1, max(ay, by) + H + R);
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const px = i + 0.5 - H - ax, py = j + 0.5 - H - ay, t = clamp((px * ux + py * uy) / l), R = ra + (rb - ra) * t, v = hypot(px - ux * t, py - uy * t) - R, o = j * N + i;
        if (v < e[o]) { if (e[o] === FAR) seen.push(o); e[o] = v; newR[o] = R; }
      }
    }
    for (const o of seen) { const a = d[o], b = e[o], k = max(web - abs(a - b), 0) / web; r[o] = a < 0 && b < 0 ? max(r[o], newR[o]) : b < a ? newR[o] : r[o]; d[o] = min(a, b) - k * k * web * 0.25 * clamp(newR[o] / 3, 0.15); e[o] = FAR; }
  }
  /** Make the left side match the right. */
  mirror() {
    const { d, r } = this;
    for (let j = 0; j < N; j++) for (let i = 0; i < H; i++) { const a = j * N + i, b = j * N + N - 1 - i, k = max(9 - abs(d[a] - d[b]), 0) / 9, m = min(d[a], d[b]) - k * k * 2.25, q = d[a] < d[b] ? r[a] : r[b]; d[a] = d[b] = m + k * k * 2.25 * (1 - clamp(q / 7)); r[a] = r[b] = q; }
  }

  /** How far each side of the ink is from the edge of the square, at the least. */
  spare() { let m = N; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (this.d[j * N + i] < 0) m = min(m, i, j, N - 1 - i, N - 1 - j); return m; }
  /** Ink it, `size` across. `rough` is how uneven the edge is; `line`, for a broken outline, how thick that is. */
  draw(size, { line = 0, rough = 1.1 } = {}) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size), out = img.data, { d, r } = this, s = N / size, sharp = 1 / s;
    for (let j = 0, o = 3; j < size; j++) for (let i = 0; i < size; i++, o += 4) {
      const x = clamp((i + 0.5) * s - 0.5, 0, N - 1.01), y = clamp((j + 0.5) * s - 0.5, 0, N - 1.01), X = x | 0, Y = y | 0, f = x - X, q = y - Y, k = Y * N + X;
      let v = (d[k] * (1 - f) + d[k + 1] * f) * (1 - q) + (d[k + N] * (1 - f) + d[k + N + 1] * f) * q; if (v > 4) continue;
      const thick = r[k + (f > 0.5) + (q > 0.5) * N], uneven = rough * clamp((thick - 1) / 4);
      v += uneven * ((mist(x / 15, y / 15) - 0.5) * 2.2 + (mist(x / 6 + 40, y / 6) - 0.5) * 1.3);
      let a = clamp(0.5 - v * sharp);
      if (line && a > 0) {
        // The line thickens as the limb thins, until it fills it: that is what makes the claws solid.
        const deep = line * (0.8 + 0.5 * mist(x / 24, y / 24 + 9)) + 6 * ease(3.8, 2, thick) * ease(4.8, 3.6, -v), gap = (abs(mist(x / 10 + 7, y / 10) - 0.5) - 0.045) * 55;
        a = min(a, clamp(0.5 + (v + deep) * sharp), max(clamp(0.5 + gap * sharp * 0.5), ease(3.6, 2.4, thick)));
      }
      out[o] = a * 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
}
