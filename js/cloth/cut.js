// The tailor. Measures the body into simple tubes, wraps a loose surface round
// them for each kind of garment, then cuts waist and hem. The result is
// the garment's rest shape: how big the cloth is before gravity gets hold of it.
import { polygonize, axis, even } from './mesher.js';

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

/** Everything a tailor would note down about this body. */
export function measureBody({ positions: P, arm, joints: J, top }) {
  const torso = [], leg = [], hip = J['l-upper-leg'], crotch = J.crotch[1];
  for (let i = 0, v = 0; i < P.length; i += 3, v++) {
    const p = [P[i], P[i + 1], P[i + 2]], a = arm[v];
    if (Math.abs(a) < mix(0.08, 0.55, step(J['l-shoulder'][1] - 0.07, J['l-shoulder'][1], p[1]))) torso.push(p); // not the inner arm
    if (p[0] > 0.002 && p[1] < hip[1] + 0.02 && p[1] > 0.1 && a === 0) leg.push(p); // to the ankle, not the foot
  }
  const b = { J, top, crotch, torso: new Tube(torso, 0, top), leg: new Tube(leg, 0, hip[1] + 0.02) };
  // Waist: narrowest girth between hips and ribs.
  const girth = (i) => { let s = 0; for (let a = 0; a < b.torso.A; a++) s += b.torso.r[i * b.torso.A + a]; return s; };
  const lvl = (y) => Math.round(y / b.torso.dy);
  let best = 1e9;
  for (let i = lvl(J.pelvis[1] + 0.06); i < lvl(J['spine-1'][1] - 0.05); i++) if (girth(i) < best) { best = girth(i); b.waist = b.torso.y(i); }
  b.waist = mix(b.waist, mix(J.pelvis[1], J['spine-1'][1], 0.45), 0.35);
  b.hipLine = crotch + 0.07;
  return b;
}

// --- Cuts: negative inside the cloth we keep ---------------------------------
/** `arch` says how much higher it is cut at each depth from front to back, for legs that have to fall over a foot. */
const hem = (y0, arch) => Object.assign(arch ? (x, y, z) => (y0 + arch(z) - y) / Math.hypot(1, (arch(z + 0.005) - arch(z - 0.005)) * 100) : (x, y) => y0 - y, { hem: true });
const below = (y0) => (x, y) => y - y0;
// --- Patterns ----------------------------------------------------------------
// Each returns { field, cuts, hold, lay }. `length` and `fit` run from 0 to 1.

/** A seat and two legs, falling straight from the fullest part, with soft flutes opening towards the hem. `wide` gives the
 *  least a leg measures from its middle at each height, for legs cut with a shape of their own, and `slack`
 *  is how deep the rings of spare cloth are towards the hem and `up` how high they reach, for legs longer than he is. They slide down and bunch up on the feet. */
const legs = (b, { rise, ease, seat: loose, hang, flute, wide, slack = 0, up = 0, low: least = 0, arch = () => 0 }) => {
  const seat = b.torso.copy().reshape((r, y) => r + mix(0.003, 0.007 + loose, step(rise, b.hipLine, y))).lengths();
  const tube = b.leg.copy().reshape((r, y, a, above) => {
    const g = r + 0.007 + ease * step(b.hipLine + 0.03, b.crotch - 0.1, y);
    if (wide) return Math.max(g, mix(g, wide(y), step(b.crotch + 0.09, b.crotch - 0.03, y)));
    return y < b.crotch ? Math.max(g, mix(g, Math.min(above, 0.125), hang)) : g;
  }, 4).lengths();
  const folds = (x, y, z) => { const a = Math.atan2(z - 0.01, Math.abs(x) - 0.09); return flute * step(b.crotch + 0.05, b.crotch - 0.12, y) * (Math.sin(a * 5 + 0.6 + (x > 0 ? 0 : 0.9)) + 0.4 * Math.sin(a * 8 + 2)); };
  // Uneven rings, each a little tilted, so that they don't fold like a concertina.
  const rings = (x, y, z) => {
    if (!slack || y > up) return 0;
    const low = least + arch(z), a = Math.atan2(z - 0.01, Math.abs(x) - 0.09) + (x > 0 ? 0 : 2.1), t = (y - low) / 0.072 + 0.40 * Math.sin(a + 0.7) + 0.16 * Math.sin(2 * a + 2.2) + 0.25 * Math.sin((y - low) * 21);
    return slack * step(up, up * 0.6, y) * step(low + 0.018, low + 0.062, y) * Math.sin(t * Math.PI * 2);
  };
  const field = (x, y, z) => {
    const s = smax(seat.eval(x, y, z), b.crotch - 0.022 - y, 0.03);
    // A gap that opens below the crotch keeps the two legs apart.
    const gap = 0.007 + clamp((b.crotch - 0.03 - y) * 0.2, 0, 0.02), ring = rings(x, y, z);
    const l = smax(tube.eval(Math.abs(x), y, z) - folds(x, y, z) - ring, gap + (slack ? Math.max(0, slack - ring) * 0.45 : 0) - Math.abs(x), slack && y < up ? 0.008 + 0.022 * step(up, up * 0.6, y) : 0.008);
    return smin(s, smax(l, y - b.hipLine, 0.03), 0.028);
  };
  const lay = (x, y, z) => {
    const t = step(b.crotch + 0.035, b.crotch - 0.045, y), p = seat.lay(Math.abs(x), y, z), q = tube.lay(Math.abs(x), y, z, true);
    return [mix(p.arc, q.arc, t), mix(p.fore, q.fore, t), mix(p.face, q.face, t), mix(p.half, q.half, t)];
  };
  return { field, lay };
};

/** One tube round the body, as `shape` draws it: a level at a time from the top, never cutting in under itself faster than that allows.
 *  Lengths round it go from the middle, front or back, and are below zero on the right, so nothing breaks where the two halves meet. */
const round = (b, shape) => {
  const tube = b.torso.copy().reshape(shape).lengths();
  return { tube, field: (x, y, z) => tube.eval(x, y, z), lay: (x, y, z) => { const p = tube.lay(Math.abs(x), y, z); return [(x < 0 ? -1 : 1) * Math.max(0, p.half - p.arc), p.fore, p.face, p.half]; } };
};
/** How high the fullest part of the bust is. */
const fullest = (b) => { let best = -9, at = 0; for (let y = b.waist + 0.06; y < b.J['l-shoulder'][1] - 0.06; y += b.torso.dy) { const i = Math.round(y / b.torso.dy), z = b.torso.cz[i] + b.torso.r[i * b.torso.A]; if (z > best) { best = z; at = y; } } return at; };

/** Baggy jeans: low on the hips, dropped between the legs, and wide all the way down. Past the floor, more length is more cloth to
 *  bunch up. `at` is how wide a leg is at the crotch, the knee and the floor, close and loose, and `lift` how far shoes raise the feet off the floor.
 *  Once the hem is down by the foot, the front is cut shorter than the back, as a tailor would, to end on top of the foot or shoe (`tops`). Without that the front crumples. */
const jeans = (b, o, { high, at, drop: by, seat }) => {
  const rise = mix(b.waist, b.crotch, high), knee = b.J['l-knee'][1], lift = o.lift || 0, more = clamp((o.length - 0.7) / 0.3, 0, 1), low = mix(0.26, 0.020, clamp(o.length / 0.7, 0, 1)) - lift + 0.024 * more, slack = more && mix(0.008, 0.0250, more) * (1 - 0.35 * o.fit * o.fit), up = mix(0.15, 0.42, more) - lift, w = at.map(([a, c]) => mix(a, c, o.fit));
  const wide = (y) => (y > knee ? mix(w[1], w[0], clamp((y - knee) / (b.crotch - knee), 0, 1)) : mix(w[2], w[1], clamp(y / knee, 0, 1)));
  const mid = b.leg.cz[Math.round(0.12 / b.leg.dy)], front = mid + w[2] * 0.88, top = o.tops ? o.tops[clamp(Math.round(front * 100) + 10, 0, 35)] : 0;
  const over = clamp((top - low) * mix(0.80, 1.15, o.fit * o.fit), 0, 0.12) * step(0.14, 0.05, low + lift), arch = over > 0.002 ? (z) => over * step(mid - 0.045, front + 0.01, z) : undefined;
  const drop = { ...b, crotch: b.crotch - mix(...by, o.fit) }, cut = legs(drop, { rise, ease: mix(0.004, 0.014, o.fit), seat: mix(...seat, o.fit), hang: 1, flute: mix(0.001, 0.0045, o.fit), wide, slack, up, low, arch });
  return { ...cut, rise, low, crotch: drop.crotch, cuts: [below(rise), hem(low, arch)], hold: 'top', even: true, firm: 0.026, feet: 0.11, close: slack ? up : 0 };
};

const PATTERNS = {
  tube: (b, o) => {
    // Drawn straight across between the two sides of the bust, and falling from it a little way before it meets the ribs.
    const bust = fullest(b), rise = bust + 0.062, ease = mix(0.002, 0.014, o.fit), lean = mix(0.75, 0.10, o.fit) * b.torso.dy, end = mix(bust - 0.075, b.waist + 0.030, o.length);
    // Level in front, and lower under the arms and behind.
    const top = Object.assign((x, y, z) => y - rise + 0.042 * step(0.12, 0.03, z), { rise });
    return { ...round(b, (r, y, a, above) => (y < bust ? Math.max(r + ease, above - lean) : r + ease)), rise, cuts: [top, hem(end)], hold: 'all' };
  },
  skirt: (b, o) => {
    // Close over the waist and hips, then falling free and wider all the way down, in soft flutes.
    const rise = b.waist - 0.005, from = b.hipLine + 0.045, flare = mix(0.08, 0.50, o.fit) * b.torso.dy, end = mix(b.crotch - 0.055, b.J['l-knee'][1] + 0.02, o.length), deep = mix(0.003, 0.048, o.fit);
    const cut = round(b, (r, y, a, above) => { const g = r + mix(0.003, 0.008, step(rise, from, y)); return y < from ? Math.min(0.365, Math.max(g, above + flare)) : g; });
    const field = (x, y, z) => cut.field(x, y, z) - deep * clamp(Math.hypot(x, z) / 0.24, 0.45, 1) * step(from, b.crotch - 0.14, y) * Math.cos(Math.atan2(Math.abs(x), z - 0.01) * 8); // shallower in front and behind, where they lie closer together
    return { ...cut, field, rise, cuts: [below(rise), hem(end)], hold: 'top', open: true };
  },
  shorts: (b, o) => {
    const rise = mix(b.waist, b.crotch, 0.30); // on the hips, not up at the waist
    return {
      ...legs(b, { rise, ease: mix(0.003, 0.030, o.fit), seat: mix(0.002, 0.016, o.fit), hang: mix(0.6, 1, o.fit), flute: mix(0.0015, 0.0075, o.fit) }),
      rise, cuts: [below(rise), hem(mix(b.crotch - 0.045, b.J['l-knee'][1] + 0.02, o.length))], hold: 'top',
    };
  },
  jeans: (b, o) => jeans(b, o, { high: 0.24, at: [[0.090, 0.136], [0.076, 0.134], [0.070, 0.126]], drop: [0.004, 0.040], seat: [0.005, 0.024] }),
  denims: (b, o) => jeans(b, o, { high: 0.22, at: [[0.086, 0.128], [0.078, 0.134], [0.076, 0.134]], drop: [0.003, 0.028], seat: [0.004, 0.018] }), // hers
};

// Metres between points of cloth.
const SPACING = { shorts: 0.0135, tube: 0.0115, skirt: 0.0155, jeans: 0.0190, denims: 0.0185 };

/** Cut a garment for this body. Returns the mesh in the body's unposed space. */
export function cutGarment(b, kind, opts) {
  const p = PATTERNS[kind](b, opts), keep = (x, y, z) => { let m = -1; for (const c of p.cuts) m = Math.max(m, c(x, y, z)); return m; };
  // Skip the parts that are going to be cut away, and calm steep slopes for the mesher.
  // The mesher first asks about the middle of a block of cells: that may lie past a cut while a corner of it does not.
  let block = 0;
  const field = { prepare: (x, y, z, R) => { block = R * 1.2; }, eval: (x, y, z) => { const f = p.field(x, y, z) * 0.4, far = 0.05 + block; block = 0; return keep(x, y, z) > far ? Math.max(f, 0.3) : f; } };
  const s = SPACING[kind], X = 0.42, Z = 0.42, Y = p.rise + 0.08;
  // Mirror the grid about the centre line so both sides are cut alike.
  const half = Array.from(axis(s / 2, X, s)), xs = Float64Array.from([...half.map((v) => -v).reverse(), ...half]), ys = axis(-0.03 - (opts.lift || 0), Y, p.close ? (y) => (y < p.close ? s * 0.62 : s) : s), zs = axis(-Z, Z, s);
  const raw = polygonize(field, xs, ys, zs);
  let m = largest(trim(raw, keep, s), 1);
  if (p.even) {
    const put = (P, o) => { // back on to the surface, a little at a time where it curves sharply
      const x = P[o], y = P[o + 1], z = P[o + 2], h = 0.0012, f = p.field(x, y, z), a = (p.field(x + h, y, z) - f) / h, b = (p.field(x, y + h, z) - f) / h, c = (p.field(x, y, z + h) - f) / h, g = a * a + b * b + c * c;
      if (g > 0.05) { const t = clamp(f / g, -0.003, 0.003); P[o] -= a * t; P[o + 1] -= b * t; P[o + 2] -= c * t; }
    };
    m = even(m, (y) => s * mix(p.close ? 0.86 : 1, 1, step(p.close, p.close + 0.12, y)), put);
  }
  relax(m, p.even ? 4 : 7);
  const n = m.position.length / 3;
  m.edge = new Float32Array(n); m.pin = new Float32Array(n); m.lay = new Float32Array(n * 4);
  // Distances from the waistband and from the hem, for finishing details.
  m.head = new Float32Array(n).fill(9); m.tail = new Float32Array(n).fill(9);
  const hems = p.cuts.find((c) => c.hem);
  for (let i = 0; i < n; i++) {
    const x = m.position[i * 3], y = m.position[i * 3 + 1], z = m.position[i * 3 + 2];
    m.edge[i] = -keep(x, y, z);
    m.lay.set(p.lay(x, y, z), i * 4);
    m.head[i] = -p.cuts[0](x, y, z); m.tail[i] = -hems(x, y, z);
    if (p.hold === 'all') m.pin[i] = mix(0.04, 0.25, step(0.030, 0.004, m.edge[i])); // it grips all over, and most along its edges
    if (p.hold === 'top') m.pin[i] = m.edge[i] < 0.034 && y > b.hipLine ? 0.25 : 0;
  }
  // How far inside the garment a point of the body is, whatever else is on top.
  m.covers = (x, y, z, arm) => (arm > 0.3 ? -1 : p.feet > y ? Math.min(-keep(x, y, z), -p.field(x, y, z)) : -keep(x, y, z)); // toes stick out in front of a hem
  m.hem = 9; for (let i = 0; i < n; i++) m.hem = Math.min(m.hem, m.position[i * 3 + 1]);
  m.firm = p.firm || 0; m.feet = Boolean(p.feet); m.open = Boolean(p.open); // one tube round both legs
  m.marks = { waist: b.waist, crotch: p.crotch ?? b.crotch, rise: p.rise };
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
