// The tailor. Measures the body into simple tubes, wraps a loose surface round
// them for each kind of garment, then cuts neck, hem and cuffs. The result is
// the garment's rest shape: how big the cloth is before gravity gets hold of it.
import { polygonize, axis } from './mesher.js';
import { buildShoes, measureFoot } from './shoe.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const h = [];
    for (const p of list) {
      while (h.length > 1) {
        const a = h[h.length - 2], b = h[h.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half(pts.reverse())];
}

/** A stack of convex outlines up the y axis, stored as radius by angle. */
class Tube {
  constructor(points, y0, y1, dy = 0.0125, angles = 64) {
    Object.assign(this, { y0, dy, A: angles, L: Math.max(2, Math.ceil((y1 - y0) / dy) + 1) });
    this.cx = new Float32Array(this.L); this.cz = new Float32Array(this.L);
    this.r = new Float32Array(this.L * angles);
    const bins = Array.from({ length: this.L }, () => []);
    for (const p of points) {
      const l = (p[1] - y0) / dy;
      for (let i = Math.max(0, Math.ceil(l - 0.9)); i <= Math.min(this.L - 1, Math.floor(l + 0.9)); i++) bins[i].push([p[0], p[2]]);
    }
    let last = null;
    const outlines = bins.map((b) => (last = b.length > 5 ? hull(b) : last));
    for (let i = this.L - 1; i >= 0; i--) outlines[i] ||= outlines[i + 1];
    outlines.forEach((h, i) => {
      let x0 = 9, x1 = -9, z0 = 9, z1 = -9;
      for (const [x, z] of h) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      this.cx[i] = (x0 + x1) / 2; this.cz[i] = (z0 + z1) / 2;
    });
    this.blur(this.cx, 1, 6); this.blur(this.cz, 1, 6);
    outlines.forEach((h, i) => {
      for (let a = 0; a < angles; a++) {
        const t = (a / angles) * Math.PI * 2, dx = Math.sin(t), dz = Math.cos(t);
        let best = 0.01;
        for (let e = 0; e < h.length; e++) {
          const p = h[e], q = h[(e + 1) % h.length];
          const px = p[0] - this.cx[i], pz = p[1] - this.cz[i], ex = q[0] - p[0], ez = q[1] - p[1];
          const det = dx * ez - dz * ex;
          if (Math.abs(det) < 1e-12) continue;
          const s = (px * ez - pz * ex) / det, u = (px * dz - pz * dx) / det;
          if (s > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, s);
        }
        this.r[i * angles + a] = best;
      }
    });
    this.blur(this.r, angles, 2);
  }
  blur(arr, stride, times) {
    for (let k = 0; k < times; k++) {
      const src = arr.slice();
      for (let i = 0; i < arr.length; i++) arr[i] = (src[Math.max(i % stride, i - stride)] + 2 * src[i] + src[Math.min(arr.length - stride + (i % stride), i + stride)]) / 4;
    }
    return this;
  }
  y(i) { return this.y0 + i * this.dy; }
  copy() { return Object.assign(Object.create(Tube.prototype), this, { r: this.r.slice(), cx: this.cx.slice(), cz: this.cz.slice() }); }
  /** Rewrite every radius: fn(radius, y, angle, radius just above it). Runs top to bottom. */
  reshape(fn, soften = 3) {
    for (let i = this.L - 1; i >= 0; i--) for (let a = 0; a < this.A; a++) {
      const o = i * this.A + a;
      this.r[o] = fn(this.r[o], this.y(i), (a / this.A) * Math.PI * 2, i < this.L - 1 ? this.r[o + this.A] : this.r[o]);
    }
    return this.blur(this.r, this.A, soften);
  }
  /** Lengths along the outline, measured level by level from the side: `half` to the front or back middle. */
  lengths() {
    const { A, L, r } = this, q = A / 4, d = (Math.PI * 2) / A; this.arc = new Float32Array(L * A);
    for (let i = 0; i < L; i++) for (const way of [-1, 1]) for (let k = 1, sum = 0; k <= A / 2; k++) { const a = r[i * A + ((q + way * (k - 1) + A) % A)], b = r[i * A + ((q + way * k + A) % A)]; sum += Math.hypot(a * Math.sin(d), b - a * Math.cos(d)); if (way < 0 || k < A / 2) this.arc[i * A + ((q + way * k + A) % A)] = sum; }
    return this;
  }
  /** Where a point lies on the outline: how far round from the side, that as a share of the way to the
   *  middle, how far in front of the side seam, and how squarely it faces front or back. */
  lay(x, y, z, leg) {
    const { A } = this, l = clamp((y - this.y0) / this.dy, 0, this.L - 1.001), i = l | 0, f = l - i, dx = x - mix(this.cx[i], this.cx[i + 1], f), dz = z - mix(this.cz[i], this.cz[i + 1], f);
    const t = Math.atan2(dx, dz) / (Math.PI * 2) * A, side = t < -A / 4 ? t + A : t, a = clamp(side, -A / 4 + 1e-3, 3 * A / 4 - 1e-3), at = (lv, v) => { const j = Math.floor(v), g = v - j; return mix(this.arc[lv * A + ((j + A) % A)], this.arc[lv * A + ((j + 1 + A) % A)], g); };
    const end = dz > 0 ? (leg ? -A / 4 : 0) : leg ? 3 * A / 4 - 1e-3 : A / 2;
    return { arc: mix(at(i, a), at(i + 1, a), f), fore: dz, face: dz / (Math.hypot(dx, dz) || 1), half: mix(at(i, end), at(i + 1, end), f) };
  }
  eval(x, y, z) {
    const l = clamp((y - this.y0) / this.dy, 0, this.L - 1.001), i = l | 0, f = l - i;
    const dx = x - mix(this.cx[i], this.cx[i + 1], f), dz = z - mix(this.cz[i], this.cz[i + 1], f);
    let a = (Math.atan2(dx, dz) / (Math.PI * 2)) * this.A;
    if (a < 0) a += this.A;
    const a0 = Math.floor(a) % this.A, a1 = (a0 + 1) % this.A, g = a - Math.floor(a), o = i * this.A, r = this.r;
    return Math.hypot(dx, dz) - mix(mix(r[o + a0], r[o + a1], g), mix(r[o + this.A + a0], r[o + this.A + a1], g), f);
  }
}

/** The arm as a centre line with a radius, on the +x side. */
class Limb {
  constructor(points, from, to, bins = 26) {
    const d = to.map((v, i) => v - from[i]), len = Math.hypot(...d), u = d.map((v) => v / len);
    Object.assign(this, { from, u, len, n: bins });
    const along = (p) => (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1] + (p[2] - from[2]) * u[2];
    const sums = Array.from({ length: bins }, () => [0, 0, 0, 0]);
    const at = (t) => clamp(Math.round((t / len) * (bins - 1)), 0, bins - 1);
    for (const p of points) { const t = along(p); if (t < -0.02 || t > len + 0.02) continue; const s = sums[at(t)]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    this.c = sums.map((s, i) => { const t = (i / (bins - 1)) * len; return s[3] > 3 ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : from.map((v, k) => v + u[k] * t); });
    // Near the shoulder the skin is only half there, so trust the joint instead.
    for (let i = 0; i < 6; i++) { const t = (i / (bins - 1)) * len, k = i / 6; this.c[i] = this.c[i].map((v, a) => mix(from[a] + u[a] * t, v, k)); }
    for (let k = 0; k < 3; k++) this.c = this.c.map((p, i) => (i && i < bins - 1 ? p.map((v, a) => (this.c[i - 1][a] + 2 * v + this.c[i + 1][a]) / 4) : p));
    this.r = new Float32Array(bins);
    for (const p of points) { const t = along(p); if (t < -0.02 || t > len + 0.02) continue; const i = at(t), c = this.c[i], q = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], w = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; this.r[i] = Math.max(this.r[i], Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - w * w))); }
    for (let i = 0; i < 5; i++) this.r[i] = this.r[5];
    for (let k = 0; k < 3; k++) this.r = this.r.map((v, i) => (this.r[Math.max(0, i - 1)] + 2 * v + this.r[Math.min(bins - 1, i + 1)]) / 4);
  }
  /** 0 at the shoulder, 1 at the wrist, carrying on past it. */
  t(x, y, z) { const f = this.from, u = this.u; return ((Math.abs(x) - f[0]) * u[0] + (y - f[1]) * u[1] + (z - f[2]) * u[2]) / this.len; }
  eval(x, y, z, ease) {
    const t = clamp(this.t(x, y, z), 0, 1.12), l = Math.min(t, 0.9999) * (this.n - 1), i = Math.min(l | 0, this.n - 2), f = l - i, a = this.c[i], b = this.c[i + 1], ex = Math.max(0, t - 1) * this.len;
    const dx = Math.abs(x) - mix(a[0], b[0], f) - ex * this.u[0], dy = y - mix(a[1], b[1], f) - ex * this.u[1], dz = z - mix(a[2], b[2], f) - ex * this.u[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - mix(this.r[i], this.r[i + 1], f) - ease(t);
  }
}

/** Everything a tailor would note down about this body. */
export function measureBody({ positions: P, arm, joints: J, top }) {
  const torso = [], leg = [], sleeve = [];
  const hip = J['l-upper-leg'], knee = J['l-knee'];
  const crotch = J.crotch[1];
  for (let i = 0, v = 0; i < P.length; i += 3, v++) {
    const p = [P[i], P[i + 1], P[i + 2]], a = arm[v];
    // Under the arm, a broad build's inner arm must not be taken for chest.
    if (Math.abs(a) < mix(0.08, 0.55, step(J['l-shoulder'][1] - 0.07, J['l-shoulder'][1], p[1]))) torso.push(p);
    if (a > 0.45) sleeve.push(p);
    if (p[0] > 0.002 && p[1] < hip[1] + 0.02 && p[1] > 0.1 && a === 0) leg.push(p); // legs are cut to the ankle, not the foot
  }
  const b = {
    J, top, crotch, torso: new Tube(torso, 0, top), leg: new Tube(leg, 0, hip[1] + 0.02), foot: measureFoot(P, arm),
    arm: new Limb(sleeve, J['l-shoulder'], J['l-hand']),
  };
  // Waist: narrowest girth between hips and ribs. Neck: where the shoulders begin.
  const girth = (i) => { let s = 0; for (let a = 0; a < b.torso.A; a++) s += b.torso.r[i * b.torso.A + a]; return s; };
  const lvl = (y) => Math.round(y / b.torso.dy);
  let best = 1e9;
  for (let i = lvl(J.pelvis[1] + 0.06); i < lvl(J['spine-1'][1] - 0.05); i++) if (girth(i) < best) { best = girth(i); b.waist = b.torso.y(i); }
  b.waist = mix(b.waist, mix(J.pelvis[1], J['spine-1'][1], 0.45), 0.35);
  const quarter = b.torso.A / 4, wide = (i) => b.torso.r[i * b.torso.A + quarter];
  let n = lvl(J.head[1]); const neckWidth = wide(lvl(mix(J.neck[1], J.head[1], 0.5)));
  while (wide(n) < neckWidth * 1.6 && n > 0) n--;
  b.neck = b.torso.y(n); b.neckWidth = neckWidth;
  b.shoulder = J['l-shoulder']; b.armpit = b.shoulder[1] - 0.085; b.bust = b.armpit - 0.05;
  b.hipLine = crotch + 0.07;
  b.wide = b.torso.r[lvl(b.hipLine) * b.torso.A + quarter];
  // Trousers sit at the waist on a figure that has one, and lower down on a straight one.
  const nip = wide(lvl(b.waist)) / b.wide; b.rise = b.waist - mix(0.012, 0.048, step(0.8, 0.92, nip));
  return b;
}

// --- Cuts: negative inside the cloth we keep ---------------------------------
const neckline = (b, { wide, front, back, vee }) => (x, y, z) => {
  const ridge = b.shoulder[2] - 0.012, depth = mix(back, front, step(ridge - 0.02, ridge + 0.02, z)), top = b.neck + 0.004;
  const u = Math.abs(x) / wide, v = Math.max(0, top - y) / depth;
  if (y > top) return Math.max(0.02, 0.02 + y - top);
  const d = vee && z > ridge ? u + v - 1 : Math.hypot(u, v) - 1;
  return -d * Math.min(wide, depth) * 0.8;
};
const hem = (y0) => Object.assign((x, y) => y0 - y, { hem: true });
const below = (y0) => (x, y) => y - y0;
const onSleeve = (b, x, y, z) => Math.abs(x) > b.shoulder[0] && b.arm.t(x, y, z) > 0.12 && b.arm.eval(x, y, z, () => 0) < 0.078;
/** Across the sleeve, shorter underneath: when the arm comes down, the cloth beneath it pushes the cuff out. */
const cuff = (b, t0, slant, ease) => {
  // Never cut before the arm is clear of the ribs, or the cloth there is lost too.
  const clear = ease + 0.024;
  for (let t = 0.15; t < 0.7; t += 0.01) {
    const i = Math.min(b.arm.n - 1, Math.round(t * (b.arm.n - 1))), c = b.arm.c[i], r = b.arm.r[i] + ease, u = b.arm.u;
    if (b.torso.eval(c[0] + u[1] * r, c[1] - u[0] * r, c[2]) < clear) t0 = Math.max(t0, t + (slant * 0.9) / b.arm.len);
  }
  const { from: f, u, len } = b.arm, along = (x, y, z) => { const t = b.arm.t(x, y, z), under = (Math.abs(x) - f[0] - u[0] * t * len) * u[1] - (y - f[1] - u[1] * t * len) * u[0]; return (t - t0) * len + slant * (under > 0 ? Math.min(1.1, under / 0.06) : Math.max(-0.3, under / 0.2)); };
  return Object.assign((x, y, z) => (onSleeve(b, x, y, z) ? Math.min(along(x, y, z), b.torso.eval(Math.abs(x), y, z) - ease - 0.012) : -0.2), { along });
};

// --- Patterns ----------------------------------------------------------------
// Each returns { field, cuts, hold, lay }. `length` and `fit` run from 0 to 1.

/** A boxy body: close at the shoulders, falling straight from the fullest part. */
const bodice = (b, { ease, hang }) => b.torso.copy().reshape((r, y, a, above) => {
  const g = r + ease * step(b.shoulder[1] + 0.05, b.armpit - 0.02, y) + 0.006;
  return y < b.armpit ? Math.max(g, mix(g, above, hang)) : g;
});
const sleeved = (b, body, ease, open) => (x, y, z) => smin(body.eval(x, y, z), b.arm.eval(x, y, z, (t) => ease * step(-0.05, 0.25, t) + 0.006 + open * t), 0.03);

/** A seat and two legs. `line` gives the least each leg may measure at a height, which is what makes a
 *  leg straight instead of a stocking. */
const legs = (b, { ease, seat: loose, line, hang }) => {
  const seat = b.torso.copy().reshape((r, y) => r + mix(0.003, 0.007 + loose, step(b.rise, b.hipLine, y))).lengths();
  const tube = b.leg.copy().reshape((r, y, a, above) => {
    const g = r + 0.007 + ease * step(b.hipLine + 0.03, b.crotch - 0.1, y);
    return y < b.crotch ? Math.max(g, line(y), mix(g, Math.min(above, 0.125), hang(y))) : g;
  }, 4).lengths();
  const field = (x, y, z) => {
    const s = smax(seat.eval(x, y, z), b.crotch - 0.022 - y, 0.03);
    // A gap that opens below the crotch keeps the two legs apart.
    const gap = 0.007 + clamp((b.crotch - 0.03 - y) * 0.2, 0, 0.02);
    const l = smax(tube.eval(Math.abs(x), y, z), gap - Math.abs(x), 0.008);
    return smin(s, smax(l, y - b.hipLine, 0.03), 0.028);
  };
  const lay = (x, y, z) => {
    const t = step(b.crotch + 0.035, b.crotch - 0.045, y), p = seat.lay(Math.abs(x), y, z), q = tube.lay(Math.abs(x), y, z, true);
    return [mix(p.arc, q.arc, t), mix(p.fore, q.fore, t), mix(p.face, q.face, t), mix(p.half, q.half, t)];
  };
  return { field, lay, panel: seat.lay(0, b.hipLine, -9).half };
};

const PATTERNS = {
  tee: (b, o) => {
    const body = bodice(b, { ease: mix(0.004, 0.042, o.fit), hang: mix(0.05, 0.96, o.fit ** 0.8) }).lengths(), seam = b.shoulder[2] - 0.004;
    return {
      field: sleeved(b, body, mix(0.004, 0.026, o.fit), mix(-0.006, 0.004, o.fit)),
      cuts: [neckline(b, { wide: b.neckWidth + 0.017, front: 0.052, back: 0.016 }), hem(mix(b.waist, b.crotch - 0.055, o.length)), cuff(b, mix(0.33, 0.48, o.fit), 0.034, mix(0.004, 0.042, o.fit))], hold: 'neck',
      // Measured from the middle, so the knit runs unbroken across the chest.
      lay: (x, y, z) => { const side = body.lay(Math.abs(x), y, z), mid = side.fore > 0 ? body.lay(0, y, 9).arc : body.lay(0, y, -9).arc, long = body.lay(0, y, 9).arc; return [Math.sign(x) * (1 - side.arc / mid) * long, side.fore, z - seam, long]; },
    };
  },
  jeans: (b, o) => {
    const knee = b.J['l-knee'][1], k = mix(0.066, 0.094, o.fit), h = mix(0.049, 0.104, o.fit);
    return {
      ...legs(b, { ease: mix(0, 0.022, o.fit), seat: mix(0, 0.016, o.fit), hang: (y) => mix(0, 0.75, o.fit) * step(knee - 0.05, b.crotch - 0.1, y) + mix(0, 0.3, o.fit), line: (y) => (y > knee ? mix(k, 0, step(knee, b.crotch, y)) : mix(h, k, clamp(y / knee, 0, 1))) }),
      cuts: [below(b.rise), hem(Math.max(mix(0.3, 0.012, o.length), mix(0.118, 0.02, step(0, 0.32, o.fit))))], hold: 'top', // a narrow leg stops above the shoe, or it crumples there
    };
  },
  shorts: (b, o) => ({
    ...legs(b, { ease: mix(0.004, 0.026, o.fit), seat: mix(0.002, 0.018, o.fit), hang: () => mix(0.6, 1, o.fit), line: () => 0 }),
    cuts: [below(b.rise), hem(mix(b.crotch - 0.055, b.J['l-knee'][1] + 0.02, o.length))], hold: 'top',
  }),
};

// Metres between points of cloth.
const SPACING = { tee: 0.0165, jeans: 0.0182, shorts: 0.016 };

const SLEEVED = ['tee'];

/** Shoes are made on a last rather than cut from cloth. */
function makeShoes(b) {
  const m = buildShoes(b.foot), n = m.position.length / 3, none = () => new Float32Array(n);
  return { ...m, fixed: true, sleeves: false, edge: none().fill(9), part: none(), head: none().fill(9), tail: none().fill(9), pin: none(), hem: 0, marks: marksOf(b) };
}
const marksOf = (b) => ({ waist: b.waist, crotch: b.crotch, armpit: b.armpit, wide: b.wide, neck: b.neck, rise: b.rise, knee: b.J['l-knee'][1] });

/** Cut a garment for this body. Returns the mesh in the body's unposed space. */
export function cutGarment(b, kind, opts) {
  if (kind === 'shoes') return makeShoes(b);
  const p = PATTERNS[kind](b, opts), keep = (x, y, z) => { let m = -1; for (const c of p.cuts) m = Math.max(m, c(x, y, z)); return m; };
  // Skip the parts that are going to be cut away, and calm steep slopes for the mesher.
  // The mesher first asks about the middle of a block of cells: that may lie past a cut while a corner of it does not.
  let block = 0;
  const field = { prepare: (x, y, z, R) => { block = R * 1.2; }, eval: (x, y, z) => { const f = p.field(x, y, z) * 0.4, far = 0.05 + block; block = 0; return keep(x, y, z) > far ? Math.max(f, 0.3) : f; } };
  const s = SPACING[kind], X = 0.92, Z = 0.6, Y = Math.min(b.top, b.neck + 0.06);
  // Mirror the grid about the centre line so both sides are cut alike.
  const half = Array.from(axis(s / 2, X, s)), xs = Float64Array.from([...half.map((v) => -v).reverse(), ...half]), ys = axis(-0.03, Y, s), zs = axis(-Z, Z, s);
  const raw = polygonize(field, xs, ys, zs);
  const m = largest(trim(raw, keep, s), 1);
  relax(m, 7);
  const n = m.position.length / 3;
  m.edge = new Float32Array(n); m.part = new Float32Array(n); m.pin = new Float32Array(n); m.lay = new Float32Array(n * 4);
  // Distances from the neck (or waistband) and from the hem or cuff, for finishing details.
  m.head = new Float32Array(n).fill(9); m.tail = new Float32Array(n).fill(9);
  const cuffs = p.cuts.find((c) => c.along), hems = p.cuts.find((c) => c.hem);
  for (let i = 0; i < n; i++) {
    const x = m.position[i * 3], y = m.position[i * 3 + 1], z = m.position[i * 3 + 2];
    m.edge[i] = -keep(x, y, z);
    m.lay.set(p.lay(x, y, z), i * 4);
    // Above a half is sleeve. It varies smoothly so the pattern changes along a clean armhole.
    m.part[i] = SLEEVED.includes(kind) ? clamp(0.5 + 8 * Math.min(Math.abs(x) - b.shoulder[0] - 0.005, b.torso.eval(x, y, z) - b.arm.eval(x, y, z, () => 0)), 0, 1) : 0;
    m.head[i] = -p.cuts[0](x, y, z); m.tail[i] = cuffs && m.part[i] > 0.05 ? -cuffs.along(x, y, z) : -hems(x, y, z); // to the cuff on a sleeve, to the hem elsewhere
    if (p.hold === 'top') m.pin[i] = m.edge[i] < 0.03 && y > b.hipLine ? 0.25 : 0;
    else if (p.hold === 'neck') m.pin[i] = -p.cuts[0](x, y, z) < 0.022 && y > b.armpit ? 0.008 : 0;
  }
  m.sleeves = SLEEVED.includes(kind);
  // How far inside the garment a point of the body is, whatever else is on top.
  const end = p.cuts.find((c) => c.along)?.along;
  // Toes are above a long hem, but not inside it.
  const inside = (x, y, z) => (p.hold === 'top' && y < 0.2 ? (0.012 - p.field(x, y, z)) * 3 : 9);
  m.covers = (x, y, z, arm) => (arm > 0.6 ? (end ? -end(x, y, z) : -1) : arm > 0.3 && !m.sleeves ? -1 : Math.min(-keep(x, y, z), inside(x, y, z)));
  m.hem = 9; for (let i = 0; i < n; i++) m.hem = Math.min(m.hem, m.position[i * 3 + 1]);
  m.fixed = false; m.marks = { ...marksOf(b), panel: p.panel || 0, hem: -hems(0, 0, 0) };
  m.armLine = { from: b.arm.from, dir: b.arm.u };
  return m;
}

/** Slice a mesh where keep() crosses zero. Corners close to the cut are moved
 *  onto it first, which avoids thin slivers that would upset the physics. */
function trim({ position: p, index }, keep) {
  const n = p.length / 3, k = new Float32Array(n);
  for (let i = 0; i < n; i++) k[i] = keep(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  const near = new Float32Array(n).fill(0.36), to = new Int32Array(n).fill(-1);
  for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) for (const [a, b] of [[index[i + e], index[i + ((e + 1) % 3)]], [index[i + ((e + 1) % 3)], index[i + e]]]) {
    if (k[a] < 0 === k[b] < 0) continue;
    const t = k[a] / (k[a] - k[b]);
    if (t < near[a]) { near[a] = t; to[a] = b; }
  }
  const q = p.slice();
  for (let i = 0; i < n; i++) if (to[i] >= 0) { for (let a = 0; a < 3; a++) q[i * 3 + a] = p[i * 3 + a] + (p[to[i] * 3 + a] - p[i * 3 + a]) * near[i]; }
  for (let i = 0; i < n; i++) if (to[i] >= 0) k[i] = 0;
  const pos = Array.from(q), out = [], cuts = new Map();
  const cut = (i, j) => {
    const key = i < j ? i * n + j : j * n + i;
    if (!cuts.has(key)) { const t = clamp(k[i] / (k[i] - k[j]), 0.1, 0.9); cuts.set(key, pos.length / 3); for (let a = 0; a < 3; a++) pos.push(q[i * 3 + a] + (q[j * 3 + a] - q[i * 3 + a]) * t); }
    return cuts.get(key);
  };
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]], s = t.map((v) => Math.sign(k[v]));
    if (!s.includes(-1)) continue;
    if (!s.includes(1)) { out.push(...t); continue; }
    const poly = [];
    for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3]; if (k[a] <= 0) poly.push(a); if (k[a] * k[b] < 0) poly.push(cut(a, b)); }
    for (let e = 1; e < poly.length - 1; e++) out.push(poly[0], poly[e], poly[e + 1]);
  }
  return { position: pos, index: out };
}

/** Drop loose scraps: keep the biggest connected pieces. */
function largest({ position, index }, pieces) {
  const n = position.length / 3, root = Int32Array.from({ length: n }, (_, i) => i);
  const find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; };
  for (let i = 0; i < index.length; i += 3) { const a = find(index[i]); root[find(index[i + 1])] = a; root[find(index[i + 2])] = a; }
  const size = new Map();
  for (const v of index) { const r = find(v); size.set(r, (size.get(r) || 0) + 1); }
  const keep = new Set([...size].sort((a, b) => b[1] - a[1]).slice(0, pieces).map((s) => s[0])), map = new Int32Array(n).fill(-1), P = [], I = [];
  for (const v of index) { if (!keep.has(find(v))) continue; if (map[v] < 0) { map[v] = P.length / 3; P.push(position[v * 3], position[v * 3 + 1], position[v * 3 + 2]); } I.push(map[v]); }
  return { position: Float32Array.from(P), index: Uint32Array.from(I) };
}

export function boundaryOf(index, n) {
  const seen = new Map();
  for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) { const a = index[i + e], b = index[i + ((e + 1) % 3)], key = a < b ? a * n + b : b * n + a; seen.set(key, (seen.get(key) || 0) + 1); }
  const next = new Map();
  for (const [key, c] of seen) if (c === 1) { const a = Math.floor(key / n), b = key % n; for (const [x, y] of [[a, b], [b, a]]) { if (!next.has(x)) next.set(x, []); next.get(x).push(y); } }
  return next;
}

/** Even out triangle sizes; edges only slide along themselves. */
function relax(m, times) {
  const n = m.position.length / 3, rim = boundaryOf(m.index, n), sets = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < m.index.length; i += 3) for (let e = 0; e < 3; e++) { const a = m.index[i + e], b = m.index[i + ((e + 1) % 3)]; sets[a].add(b); sets[b].add(a); }
  for (let k = 0; k < times; k++) {
    const p = m.position.slice();
    for (let i = 0; i < n; i++) {
      const list = rim.get(i) || sets[i];
      if (rim.has(i) && list.length !== 2) continue;
      const count = rim.has(i) ? 2 : sets[i].size;
      for (let a = 0; a < 3; a++) { let s = 0; for (const j of list) s += p[j * 3 + a]; m.position[i * 3 + a] = mix(p[i * 3 + a], s / count, 0.45); }
    }
  }
}
