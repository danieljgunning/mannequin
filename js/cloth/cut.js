// The tailor. Measures the body into simple tubes, wraps a loose surface round
// them for each kind of garment, then cuts waist and hem. The result is
// the garment's rest shape: how big the cloth is before gravity gets hold of it.
import { RECIPES } from '../recipes.js';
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

/** The arm as a centre line with a radius, on the +x side. */
class Limb {
  constructor(points, from, to, bins = 26) {
    const d = to.map((v, i) => v - from[i]), len = Math.hypot(...d), u = d.map((v) => v / len);
    Object.assign(this, { from, u, len, n: bins });
    const along = (p) => (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1] + (p[2] - from[2]) * u[2], at = (t) => clamp(Math.round((t / len) * (bins - 1)), 0, bins - 1), mine = points.filter((p) => { const t = along(p); return t > -0.02 && t < len + 0.02; });
    const sums = Array.from({ length: bins }, () => [0, 0, 0, 0]); for (const p of mine) { const s = sums[at(along(p))]; for (let k = 0; k < 3; k++) s[k] += p[k]; s[3]++; }
    // Near the shoulder the skin is only half there, so trust the joint instead.
    this.c = sums.map((s, i) => { const t = (i / (bins - 1)) * len, line = from.map((v, k) => v + u[k] * t); return s[3] > 3 ? line.map((v, k) => mix(v, s[k] / s[3], Math.min(1, i / 6))) : line; });
    for (let k = 0; k < 3; k++) this.c = this.c.map((p, i) => (i && i < bins - 1 ? p.map((v, a) => (this.c[i - 1][a] + 2 * v + this.c[i + 1][a]) / 4) : p));
    this.r = new Float32Array(bins);
    for (const p of mine) { const i = at(along(p)), q = p.map((v, k) => v - this.c[i][k]), w = q[0] * u[0] + q[1] * u[1] + q[2] * u[2]; this.r[i] = Math.max(this.r[i], Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - w * w))); }
    for (let i = 0; i < 5; i++) this.r[i] = this.r[5];
    for (let k = 0; k < 3; k++) this.r = this.r.map((v, i) => (this.r[Math.max(0, i - 1)] + 2 * v + this.r[Math.min(bins - 1, i + 1)]) / 4);
  }
  /** 0 at the shoulder, 1 at the wrist, carrying on past it. */
  t(x, y, z) { const f = this.from, u = this.u; return ((Math.abs(x) - f[0]) * u[0] + (y - f[1]) * u[1] + (z - f[2]) * u[2]) / this.len; }
  /** From the middle of the arm to a point: how far along, and how far out. */
  out(x, y, z) {
    const t = clamp(this.t(x, y, z), 0, 1.15), l = Math.min(t, 0.9999) * (this.n - 1), i = Math.min(l | 0, this.n - 2), f = l - i, a = this.c[i], b = this.c[i + 1], ex = Math.max(0, t - 1) * this.len;
    return { t, r: mix(this.r[i], this.r[i + 1], f), dx: Math.abs(x) - mix(a[0], b[0], f) - ex * this.u[0], dy: y - mix(a[1], b[1], f) - ex * this.u[1], dz: z - mix(a[2], b[2], f) - ex * this.u[2] };
  }
  eval(x, y, z, ease) { const { t, r, dx, dy, dz } = this.out(x, y, z); return Math.sqrt(dx * dx + dy * dy + dz * dz) - r - (ease ? ease(t, Math.atan2(dz, dy)) : 0); }
}

/** Everything a tailor would note down about this body. */
export function measureBody({ positions: P, arm, joints: J, top, index }) {
  const torso = [], leg = [], sleeve = [], hip = J['l-upper-leg'], crotch = J.crotch[1];
  for (let i = 0, v = 0; i < P.length; i += 3, v++) {
    const p = [P[i], P[i + 1], P[i + 2]], a = arm[v];
    if (Math.abs(a) < mix(0.08, 0.55, step(J['l-shoulder'][1] - 0.07, J['l-shoulder'][1], p[1]))) torso.push(p); // not the inner arm
    if (a > 0.45) sleeve.push(p);
    if (p[0] > 0.002 && p[1] < hip[1] + 0.02 && p[1] > 0.1 && a === 0) leg.push(p); // to the ankle, not the foot
  }
  const b = { J, top, crotch, skin: { P, index, arm }, torso: new Tube(torso, 0, top), leg: new Tube(leg, 0, hip[1] + 0.02), arm: new Limb(sleeve, J['l-shoulder'], J['l-hand']) };
  // Waist: narrowest girth between hips and ribs.
  const girth = (i) => { let s = 0; for (let a = 0; a < b.torso.A; a++) s += b.torso.r[i * b.torso.A + a]; return s; };
  const lvl = (y) => Math.round(y / b.torso.dy);
  let best = 1e9;
  for (let i = lvl(J.pelvis[1] + 0.06); i < lvl(J['spine-1'][1] - 0.05); i++) if (girth(i) < best) { best = girth(i); b.waist = b.torso.y(i); }
  b.waist = mix(b.waist, mix(J.pelvis[1], J['spine-1'][1], 0.45), 0.35);
  b.hipLine = crotch + 0.07;
  // The base of the neck is where it has widened into the shoulders.
  const wide = (i) => b.torso.r[i * b.torso.A + b.torso.A / 4]; let n = lvl(J.head[1]); b.neckWide = wide(lvl(mix(J.neck[1], J.head[1], 0.5)));
  while (wide(n) < b.neckWide * 1.6 && n > 0) n--;
  b.neck = b.torso.y(n); b.shoulder = J['l-shoulder']; b.armpit = b.shoulder[1] - 0.085;
  return b;
}

// --- Cuts: negative inside the cloth we keep ---------------------------------
/** `arch` says how much higher it is cut at each depth from front to back, for legs that have to fall over a foot. */
const hem = (y0, arch) => Object.assign(arch ? (x, y, z) => (y0 + arch(z, x) - y) / Math.hypot(1, (arch(z + 0.005, x) - arch(z - 0.005, x)) * 100) : (x, y) => y0 - y, { hem: true });
const below = (y0) => (x, y) => y - y0;
// --- Patterns ----------------------------------------------------------------
// Each returns { field, cuts, hold, lay }. `length` and `fit` run from 0 to 1.

/** A seat and two legs, falling straight from the fullest part, with soft flutes opening towards the hem. `wide` gives the
 *  least a leg measures from its middle at each height, for legs cut with a shape of their own, and `slack`
 *  is how deep the rings of spare cloth are towards the hem and `up` how high they reach, for legs longer than he is. They slide down and bunch up on the feet. */
const legs = (b, { rise, ease, seat: loose, hang, flute, wide, near = 0.007, every = 0.072, slack = 0, up = 0, low: least = 0, arch = () => 0 }) => {
  const seat = b.torso.copy().reshape((r, y) => r + mix(0.003, near + loose, step(rise, b.hipLine, y))).lengths();
  const tube = b.leg.copy().reshape((r, y, a, above) => {
    const g = r + near + ease * step(b.hipLine + 0.03, b.crotch - 0.1, y);
    if (wide) return Math.max(g, mix(g, wide(y), step(b.crotch + 0.09, b.crotch - 0.03, y)));
    return y < b.crotch ? Math.max(g, mix(g, Math.min(above, 0.125), hang)) : g;
  }, 4).lengths();
  const folds = (x, y, z) => { const a = Math.atan2(z - 0.01, Math.abs(x) - 0.09); return flute * step(b.crotch + 0.05, b.crotch - 0.12, y) * (Math.sin(a * 5 + 0.6 + (x > 0 ? 0 : 0.9)) + 0.4 * Math.sin(a * 8 + 2)); };
  // Uneven rings, each a little tilted, so that they don't fold like a concertina.
  const rings = (x, y, z) => {
    if (!slack || y > up) return 0;
    const low = least + arch(z, x), a = Math.atan2(z - 0.01, Math.abs(x) - 0.09) + (x > 0 ? 0 : 2.1), t = (y - low) / every + 0.40 * Math.sin(a + 0.7) + 0.16 * Math.sin(2 * a + 2.2) + 0.25 * Math.sin((y - low) * 21);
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
 *  bunch up. `at` is how wide a leg is at the crotch, the knee and the floor, close and loose, `lift` how far shoes raise the feet off the floor, and `broad` how wide a hem has to be to go down over very chunky ones.
 *  `bow` rounds the leg out below the knee, like a barrel. Once the hem is down by the foot, the front is cut shorter than the back, as a tailor would, to end on top of the foot or shoe (`tops`). Without that the front crumples. */
const jeans = (b, o, { high, at, drop: by, seat, ease = [0.004, 0.014], flute = [0.001, 0.0045], deep = [0.008, 0.0250], tall = [0.15, 0.42], near, every, bow: round_ = [0, 0] }) => {
  const rise = mix(b.waist, b.crotch, high), knee = b.J['l-knee'][1], lift = o.lift || 0, bow = mix(...round_, o.fit), more = clamp((o.length - 0.7) / 0.3, 0, 1), low = mix(0.26, 0.020, clamp(o.length / 0.7, 0, 1)) - lift + 0.024 * more, slack = more && mix(...deep, more) * (1 - 0.35 * o.fit * o.fit), up = mix(...tall, more) - lift, w = at.map(([a, c], i) => mix(a, c, o.fit) + (o.tuck && i === 2 ? 0.018 : 0)).map((r, i) => (i === 2 && o.broad ? Math.max(r, o.broad * 0.75 + r * 0.25) : r));
  const wide = (y) => (y > knee ? mix(w[1], w[0], clamp((y - knee) / (b.crotch - knee), 0, 1)) : mix(w[2], w[1], clamp(y / knee, 0, 1))) + bow * step(0.01, knee * 0.55, y) * step(b.crotch - 0.04, knee * 0.70, y);
  const mid = b.leg.cz[Math.round(0.12 / b.leg.dy)], front = mid + w[2] * 0.88, top = o.tops ? o.tops[clamp(Math.round(front * 100) + 10, 0, 35)] : 0;
  const over = o.tuck ? Math.max(0, o.tuck - low) : clamp((top - low) * mix(0.80, 1.15, o.fit * o.fit), 0, 0.12) * step(0.14, 0.05, low + lift), side = b.leg.cx[Math.round(0.12 / b.leg.dy)], arch = over > 0.002 ? (z, x) => over * (o.tuck ? step(-0.004, 0.044, (z - mid) * Math.cos(o.turn) + (Math.abs(x) - side) * Math.sin(o.turn)) : step(mid - 0.045, front + 0.01, z)) : undefined; // or it ends inside the shoe, behind the tongue, and turns with the foot
  const drop = { ...b, crotch: b.crotch - mix(...by, o.fit) }, cut = legs(drop, { rise, ease: mix(...ease, o.fit), seat: mix(...seat, o.fit), hang: 1, flute: mix(...flute, o.fit), wide, near, every, slack, up, low, arch });
  return { ...cut, rise, low, crotch: drop.crotch, cuts: [below(rise), hem(low, arch)], hold: 'top', even: true, firm: 0.026, feet: 0.11, close: slack ? up : 0, marks: { floor: o.tuck ? low : -9 } };
};

/** How far a place is from the skin itself, and not from the outlines above, which are drawn straight across every hollow. It goes by which way
 *  the skin near it faces, evened out over `soft`. Arms are left out, from where `limb` of a point is arm. */
function skinOf({ P, index, arm }, soft = 0.011, limb = 0.25) {
  const n = P.length / 3, N = new Float32Array(n * 3), C = 0.03, cells = new Map(), key = (i, j, k) => (i + 64) * 65536 + (j + 8) * 256 + k + 64, at = (v) => Math.floor(v / C);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
  }
  for (let v = 0; v < n; v++) { if (Math.abs(arm[v]) > limb) continue; const o = v * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; const k = key(at(P[o]), at(P[o + 1]), at(P[o + 2])); if (cells.has(k)) cells.get(k).push(o); else cells.set(k, [o]); }
  return (x, y, z) => {
    const i = at(x), j = at(y), k = at(z); let sum = 0, all = 0, best = 1e9, side = 0;
    for (let r = 1; r < 3 && best > 1e8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const o of cells.get(key(i + a, j + b, k + c)) || []) {
      const dx = x - P[o], dy = y - P[o + 1], dz = z - P[o + 2], d = dx * dx + dy * dy + dz * dz, out = dx * N[o] + dy * N[o + 1] + dz * N[o + 2]; if (d < best) { best = d; side = out; }
      const w = Math.exp(-d / (soft * soft)); sum += w * out; all += w;
    }
    return best > 1e8 ? null : all > 1e-5 ? sum / all : Math.sign(side) * Math.sqrt(best);
  };
}

/** Denim shorts that fit like a second skin: laid on the skin itself, in under the seat as well, and only drawn a little way across between its two
 *  sides. Low on the hips, a little higher behind. The leg is cut from a narrow piece between the legs up to the side, over the seat behind. */
const cutoffs = (b, o, { high, low, side, ease }) => {
  const rise = mix(b.waist, b.crotch, high), back = rise + 0.012, inner = b.crotch - mix(...low, o.length), up = mix(...side, o.length), off = mix(...ease, o.fit), made = legs(b, { rise, ease: off, seat: 0, hang: 0, flute: 0, near: 0.0025 }), skin = (b.near ||= skinOf(b.skin));
  let out = 0.12; while (out < 0.30 && made.field(out, b.crotch, 0) < 0) out += 0.004; // how far out her hips come, so that it is cut alike on every build
  const field = (x, y, z) => {
    const about = made.field(x, y, z); if (about > 0.05) return about; const near = skin(x, y, z); if (near === null) return about;
    const front = step(0, 0.04, z), across = b.torso.eval(x, y, z) + mix(0.013 + 3 * Math.max(0, Math.abs(x) - 0.035) + 0.2 * step(b.crotch + 0.045, b.crotch + 0.005, y), 0.002 + 0.2 * step(b.crotch + 0.016, b.crotch - 0.028, y), front); // over the hollow behind, but not as far as straight, and flat across in front, as denim is
    const between = smax(smax(b.torso.eval(x, y, z) + 0.016, Math.abs(x) - 0.026, 0.012), b.crotch - 0.004 - y, 0.012); // one piece from front to back between the legs
    return smax(smin(smin(near - off, across, 0.016), between, 0.014), 0.0075 + clamp((b.crotch - 0.016 - y) * 0.2, 0, 0.006) - Math.abs(x) - 0.2 * step(b.crotch - 0.016, b.crotch - 0.002, y), 0.006);
  };
  const slant = (x, from, bend) => { const t = clamp((x - from) / (out - from), 0, 1); return Math.max(0, Math.hypot(1 - (1 - t) ** bend, 0.08) - 0.08) / 0.923; };
  const arch = (x, z) => up * mix(slant(x, 0.014, 3), slant(x, 0.018, 1.5), step(-0.05, 0.04, z)) + 0.004 * step(-0.03, 0.06, z);
  const top = (x, y, z) => y - rise - 0.012 * step(0.03, -0.03, z), end = Object.assign((x, y, z) => { const a = arch(Math.abs(x), z); return (inner + a - y) / Math.hypot(1, (arch(Math.abs(x) + 0.004, z) - a) / 0.004); }, { hem: true });
  return { ...made, field, rise: back, crotch: b.crotch, cuts: [top, end], hold: 'skin', even: true, firm: 0.030, close: 0, marks: { back, out } };
};

/** A hoodie with a zip, but for its hood, which hoodie.js makes. It is cut boxy, with dropped shoulders and full sleeves, and drawn in at the hem and
 *  cuffs by ribbed bands. `ends` is how low it comes at both ends of Length, `ease` how loose the body is and `arm` the sleeves, close and loose,
 *  `hang` how straight it falls from the chest, `grip` how close the bottom band is, `drop` how far down the arm the sleeves are set in, and `dip` how low the neck is in front. */
const HEM = 0.042, CUFF = 0.038, DIP = 0.050;
const hoodie = (b, o, { ends, ease, arm, hang, grip, drop, dip = DIP, shirt }) => {
  const e = mix(...ease, o.fit), full = mix(...arm, o.fit), low = mix(...ends, o.length), top = b.neck + 0.004, tip = b.shoulder[0] + drop, A = b.arm, last = shirt && o.rolled ? 0.60 : 1 + (shirt ? 0.004 : 0.012) / A.len, deep_ = shirt ? (o.rolled ? 0.050 : 0.064) : CUFF;
  const body = b.torso.copy().reshape((r, y, a, above) => {
    const g = r + 0.007 + e * step(b.shoulder[1] + 0.05, b.armpit - 0.02, y), free = y < b.armpit ? Math.max(g, mix(g, above, hang)) : g;
    return mix(free, Math.min(free, r + grip), step(low + HEM + 0.016, low + HEM - 0.010, y));
  }).lengths();
  // Spare length goes into the sleeves as shallow rings, which slide down and gather above the cuff.
  const cuff = last - deep_ / A.len, sleeve = shirt && o.rolled ? (t, a) => mix(0.009 + full * step(-0.05, 0.25, t), 0.013, step(0.30, last - 0.06, t)) : (t, a) => { const in_ = step(cuff - 0.05, cuff, t), up = step(0.30, 0.72, t) * (1 - in_); return mix(0.009 + full * step(-0.05, 0.25, t), shirt ? 0.0100 : 0.0075, in_) + up * 0.0100 * Math.sin((t * A.len / 0.060 + 0.35 * Math.sin(a + 1)) * Math.PI * 2); };
  const field = (x, y, z) => smin(body.eval(x, y, z), A.eval(x, y, z, sleeve), 0.035);
  // The neck is open in front down to the top of the zip.
  const ridge = b.shoulder[2] - 0.012, across = b.neckWide + (shirt ? 0.018 : 0.016), neck = (x, y, z) => {
    const depth = mix(0.014, dip, step(ridge - (shirt ? 0.03 : 0.02), ridge + (shirt ? 0.085 : 0.03), z)), v = Math.max(0, top - y) / depth, bend = mix(2, 1.25, step(ridge, ridge + 0.05, z)); // nearly a V in front, for a collar
    return y > top && !shirt ? Math.max(0.02, 0.02 + y - top) /* a shirt is closer at the neck, so its shoulders may be higher than that */ : -((shirt ? ((Math.abs(x) / across) ** bend + v ** bend) ** (1 / bend) : Math.hypot(Math.abs(x) / across, v)) - 1) * Math.min(across, depth) * 0.8;
  };
  // A shirt has tails: it ends higher at the sides.
  let out = 0.1; if (shirt) while (out < 0.4 && body.eval(out, low + 0.06, ridge) < 0) out += 0.004;
  const tail = shirt ? (x) => 0.062 * step(0.48, 1.0, Math.abs(x) / out) : () => 0;
  const end = Object.assign((x, y, z) => { const t = A.t(x, y, z); return t > 0.5 && Math.abs(x) > tip && A.eval(x, y, z) < 0.10 ? (t - last) * A.len : -0.2; }, { cuff: (x, y, z) => (A.t(x, y, z) - last) * A.len });
  const lower = Object.assign((x, y, z) => (Math.abs(x) > tip && A.t(x, y, z) > 0.3 && A.eval(x, y, z) < 0.10 ? -0.2 : low + tail(x) - y), { hem: true });
  // An open shirt is parted down the front, wider towards the hem, and each half keeps all of its cloth.
  const gap = (y) => (shirt && o.open ? mix(0.017, 0.078, clamp((top - dip - y) / (top - dip - low), 0, 1) ** 0.75) : 0), parted = (x, y, z) => (z > 0.02 ? (gap(y) - Math.abs(x)) * 0.95 : -0.2);
  // Lengths round the body go from the middle, front or back, and are below zero on the right. Up by the shoulders, where the sleeves come in, they are measured along the cloth itself.
  const H = 0.0125, W = 0.01, NX = 46, y0 = b.armpit - 0.06, NY = Math.ceil((top + 0.02 - y0) / H) + 1, maps = [1, -1].map((face) => {
    const arc = new Float32Array(NX * NY), far = new Float32Array(NX * NY);
    for (let j = 0; j < NY; j++) { let was = 0; for (let i = 0, sum = 0; i < NX; i++) {
      const x = i * W, y = y0 + j * H; let z = 0.32, f = 1; while (z > -0.08 && (f = field(x, y, z * face)) > 0.0008) z -= Math.max(0.0008, f * 0.6);
      const met = z > -0.08; if (i) sum += met && was > -0.08 ? Math.min(0.03, Math.hypot(W, z - was)) : W; arc[j * NX + i] = sum; far[j * NX + i] = met ? z : -1; was = z;
    } }
    return { arc, far };
  });
  const flat = (x, y, z, { arc, far }, face) => { const i = clamp(x / W, 0, NX - 1.001), j = clamp((y - y0) / H, 0, NY - 1.001), p = i | 0, q = j | 0, f = i - p, g = j - q, at = (m) => mix(mix(m[q * NX + p], m[q * NX + p + 1], f), mix(m[(q + 1) * NX + p], m[(q + 1) * NX + p + 1], f), g); return at(arc); };
  // And for a shirt, how far down the cloth itself each place in front is from the bottom of the neckline.
  const run = shirt && new Float32Array(NX * NY); if (run) for (let i = 0; i < NX; i++) { const { far } = maps[0], j0 = Math.floor((top - dip - y0) / H); let sum = 0; for (let j = j0; j < NY; j++) { run[j * NX + i] = sum; const a = far[j * NX + i], c = far[Math.min(NY - 1, j + 1) * NX + i]; sum -= a > -0.08 && c > -0.08 ? Math.min(0.03, Math.hypot(H, a - c)) : H; } sum = 0; for (let j = j0; j >= 0; j--) { run[j * NX + i] = sum; const a = far[j * NX + i], c = far[Math.max(0, j - 1) * NX + i]; sum += a > -0.08 && c > -0.08 ? Math.min(0.03, Math.hypot(H, a - c)) : H; } }
  const down = (x, y) => flat(x, y, 0, { arc: run }) + Math.max(0, y0 - y);
  const part = (x, y, z) => clamp(0.5 + 8 * Math.min(Math.abs(x) - tip, body.eval(x, y, z) - A.eval(x, y, z, sleeve) + 0.012), 0, 1);
  const lay = (x, y, z) => {
    const p = body.lay(Math.abs(x), shirt ? Math.max(y, b.crotch + 0.05) : y, z) /* lower down there are only legs to measure */, fore = mix(p.fore, z - ridge, step(b.armpit - 0.02, b.armpit + 0.03, y)), round_ = Math.max(0, p.half - p.arc), t = step(b.armpit - 0.045, b.armpit - 0.010, y), up = t > 0 ? flat(Math.abs(x), y, z, maps[fore > -0.012 * step(b.shoulder[1] - 0.10, b.shoulder[1] - 0.06, y) ? 0 : 1]) /* they change over under the seam */ : 0;
    return [(x < 0 ? -1 : 1) * (mix(round_, up, t) - gap(y) * step(0, 0.05, fore)), fore, part(x, y, z), shirt ? down(Math.abs(x), y) : p.half];
  };
  let chest = 0.2; for (let x = 0.1; x < 0.4; x += 0.004) { if (part(x, b.armpit + 0.03, maps[0].far[Math.round((b.armpit + 0.03 - y0) / H) * NX + Math.round(x / W)]) >= 0.5) break; chest = flat(x, b.armpit + 0.03, 0, maps[0]); }
  const around = (x, y, z) => { const { dx, dy, dz } = A.out(x, y, z); return [dy * A.u[0] - dx * A.u[1], dz]; }; // across the arm: up, and to the front
  return { field, lay, part, round: around, rise: top, cuts: [neck, end, lower, ...(shirt && o.open ? [parted] : [])], hold: 'neck', even: true, close: 0, firm: shirt ? 0.012 : 0.05, wide: 0.90, marks: { zip: top - dip, low, band: HEM, cuff: deep_, chest, ...(shirt && { open: Boolean(o.open), rolled: Boolean(o.rolled), gaps: [gap(top - dip - 0.02), gap(low + 0.1)] }), arm: { from: A.from, u: A.u, len: A.len }, last, hoodie: true, neck: [0, b.neck, ridge] } };
};

/** A tank top that fits like a second skin: laid on the skin itself, and only drawn a little way across where jersey would be, between the two sides of
 *  the bust, down the hollow of the back and over the seat. A deep round neck in front, narrow straps, and cut in further behind the arms. */
const tank = (b, o) => {
  const bust = fullest(b), scoop = bust + 0.058, off = mix(0.0022, 0.0085, o.fit), low = mix(b.waist + 0.015, b.crotch + 0.030, o.length), skin = (b.snug ||= skinOf(b.skin, 0.011, 0.62)), { lay: flat, tube } = round(b, (r) => r), top = b.shoulder[1] + 0.05, ridge = b.shoulder[2] - 0.012, under = b.armpit - 0.028;
  const field = (x, y, z) => {
    const hull_ = b.torso.eval(x, y, z); if (hull_ > 0.05) return hull_; const near = skin(x, y, z); if (near === null) return hull_;
    const front = step(-0.01, 0.03, z - ridge), high = 0.3 * step(bust + 0.075, bust + 0.130, y), deep = mix(0.006 + 0.3 * step(b.armpit - 0.06, b.armpit, y), mix(0.004, mix(0.016, 0.004, o.fit), step(bust - 0.10, bust - 0.03, y)) + high, front);
    return smin(near - off, hull_ + deep, 0.014);
  };
  // Cut away inside these: 1 at the edge, and less further in.
  const open = (F) => (x, y, z) => { const f = F(x, y, z), h = 0.002, g = Math.hypot(F(x + h, y, z) - f, F(x, y + h, z) - f, F(x, y, z + h) - f) / h; return clamp(-f / Math.max(g, 3), -0.09, 0.05); };
  const face = (z) => step(ridge - 0.022, ridge + 0.022, z), strap = 0.060, out = 0.103;
  const neck = open((x, y, z) => { const d = top - mix(top - 0.075, scoop, face(z)); return Math.max(0, Math.hypot(Math.abs(x) / strap) ** 2.5 + (Math.max(0, top - y) / d) ** 2.5) ** 0.4 - 1; });
  const arm = open((x, y, z) => { const v = clamp((top - y) / (top - under), 0, 1.5), in_ = mix(0.017, 0.002, face(z)) * step(0.05, 0.45, v) * step(1.02, 0.60, v), wide = 0.085, q = Math.max(0, out + wide - in_ - Math.abs(x)) / wide; return (q ** 2.3 + v ** 2.3) ** (1 / 2.3) - 1; });
  const cut = (x, y, z) => Math.max(neck(x, y, z), arm(x, y, z));
  // How far down the cloth itself each place is, below the neckline, as the drawing isn't squeezed where she curves.
  const { A, L, r, cz, dy } = tube, run = new Float32Array(L * A); for (let i = L - 2; i >= 0; i--) for (let a = 0; a < A; a++) run[i * A + a] = run[(i + 1) * A + a] + Math.hypot(dy, r[(i + 1) * A + a] - r[i * A + a] + (cz[i + 1] - cz[i]) * Math.cos((a / A) * Math.PI * 2));
  const down = (x, y, z) => { const l = clamp((y - tube.y0) / dy, 0, L - 1.001), i = l | 0, f = l - i, t = ((Math.atan2(x, z - mix(cz[i], cz[i + 1], f)) / (Math.PI * 2)) * A + A) % A, a = Math.floor(t) % A, c = (a + 1) % A, g = t - Math.floor(t), j = Math.round((scoop - tube.y0) / dy), at = (k) => mix(run[k * A + a], run[k * A + c], g) - mix(run[j * A + a], run[j * A + c], g); return mix(at(i), at(i + 1), f); };
  const lay = (x, y, z) => { const p = flat(x, y, z); return [p[0], z - mix(tube.cz[Math.round(clamp((y - tube.y0) / dy, 0, L - 1))], ridge, step(b.armpit - 0.02, b.armpit + 0.03, y)), down(x, y, z), p[3]]; };
  return { field, lay, rise: top, cuts: [cut, hem(low)], hold: 'skin', snug: b.armpit + 0.03, even: true, firm: 0.02, close: 0, marks: { half: flat(0.001, bust, 1)[3] } };
};

/** A long silk dress, cut on the bias: close over the bust, waist and hips, and from the fullest part of the seat it falls free, a little wider all the way
 *  down. A V neck between two thin straps (slip.js), and a low back. Past the floor, more length is more cloth lying on it, most of it behind her. */
const slip = (b, o) => {
  const bust = fullest(b), dy = b.torso.dy, floor = -(o.lift || 0), ease = mix(0.0020, 0.0140, o.fit), lean = mix(1.10, 0.25, o.fit) * dy, flare = mix(0.030, 0.150, o.fit) * dy, from = b.hipLine + 0.02;
  const low = floor + mix(0.36, 0.006, clamp(o.length / 0.55, 0, 1)), more = clamp((o.length - 0.55) / 0.45, 0, 1), POOL = 0.12, toes = o.tops ? o.tops.reduce((l, h, i) => (h > 0.004 ? i : l), 0) / 100 - 0.10 : 0, at = Math.round(0.03 / dy), shod = clamp(toes - b.torso.cz[at] - b.torso.r[at * b.torso.A], 0, 0.06); // how much further forward her shoes come than her toes
  const { tube, lay } = round(b, (r, y, a, above) => { const g = r + ease + (shod + 0.012) * step(0.20, 0.09, y); return y > b.waist ? (y < bust ? Math.max(g, above - lean) : g) : y < from ? Math.max(g, above + flare) : g; });
  // Where it reaches the floor it turns outwards and lies there.
  const out = (y, a) => { const u = clamp(1 - (y - low) / POOL, 0, 1); return more * (0.13 + 0.065 * (1 - Math.cos(a)) * more) * (1 + 0.10 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 2)) * u ** 2.6; };
  const lift = (y, a) => (more ? (0.010 + 0.016 * more) * (0.55 + 0.45 * Math.sin(7 * a + 0.4) * Math.sin(2 * a + 1.3)) * step(low + 0.15, low + 0.02, y) : 0); // and in ripples, having more cloth round it than lies flat
  const deep = mix(0.008, 0.026, o.fit), turn = (x, y, z) => Math.atan2(x, z - tube.cz[Math.round(clamp((y - tube.y0) / dy, 0, tube.L - 1))]), field = (x, y_, z) => {
    const a = turn(x, y_, z), y = y_ - lift(y_, a), pool = out(y, a), slope = more && y < low + POOL ? (pool - out(y + 0.002, a)) / 0.002 : 0;
    return (tube.eval(x, y, z) - pool - deep * step(b.crotch + 0.02, 0.22, y) * (Math.sin(6 * a + 0.7) + 0.6 * Math.sin(9 * a + 2) - 0.4)) / Math.hypot(1, slope);
  };
  // The neckline, by how far round she is: the V in front, up to where the straps are, then down under the arms and lower behind.
  const vee = bust + 0.012, strap = 0.088, peak = vee + 0.080, side = b.armpit - 0.038, back = mix(b.waist, bust, 0.42);
  const edge = (x, z) => { const X = Math.abs(x), a = Math.atan2(X, z - b.shoulder[2] - 0.012) / Math.PI; return z > b.shoulder[2] - 0.012 && X < strap ? mix(vee, peak, (Math.hypot(X, 0.011) - 0.011) / (Math.hypot(strap, 0.011) - 0.011)) : a < 0.5 ? mix(peak, side, 1 - (1 - clamp((X - strap) / 0.050, 0, 1)) ** 2) : mix(side, back, step(0.50, 0.93, a)); };
  const top = (x, y, z) => { const h = 0.003, e = edge(x, z); return (y - e) / Math.hypot(1, Math.min(2, Math.hypot(edge(x + h, z) - e, edge(x, z + h) - e) / h)); };
  const along = Array.from({ length: 61 }, () => 0); for (let i = 1; i < 61; i++) along[i] = along[i - 1] + Math.hypot(0.002, out(low + (i - 1) * 0.002, 1.8) - out(low + i * 0.002, 1.8)); // lengths up the cloth from the hem, which is nearly flat at first
  const end = Object.assign((x, y, z) => { y -= lift(y, turn(x, y, z)); const k = (y - low) / 0.002; if (k < 0) return low - y; const i = Math.min(59, k | 0); return -(k > 60 ? along[60] + y - low - 0.12 : mix(along[i], along[i + 1], k - i)); }, { hem: true });
  const pin = (y, edge_) => mix(0.05, 0.25, step(0.030, 0.004, edge_)) * step(b.hipLine + 0.035, b.waist, y);
  return { field, lay, rise: peak, cuts: [top, end], hold: 'slip', pin, snug: b.armpit + 0.03, even: true, size: (y) => mix(0.0205, 0.0135, step(b.crotch - 0.05, b.waist, y)), firm: 0.012, feet: 0.11, open: true, close: 0, long: 0.74, wide: 0.62, marks: { slip: true, vee, strap, peak, back, side, ridge: b.shoulder[2] } };
};

const PATTERNS = {
  tank, slip,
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
  ...Object.fromEntries(Object.entries(RECIPES).map(([id, r]) => [id, (b, o) => (r.cut.short ? cutoffs : jeans)(b, o, r.cut)])),
  // His is boxy and comes down over his waistband. Hers is cropped: it ends about her waist, and follows her in towards it.
  // Like it in the body, but a shirt: it falls straight, with tails, and its cuffs, collar and buttons are in shirt.js.
  shirt: (b, o) => hoodie(b, o, { ends: [b.crotch + 0.075, b.crotch - 0.100], ease: [0.012, 0.050], arm: [0.002, 0.022], hang: 0.9, grip: 0.3, drop: 0.012, dip: 0.066, shirt: true }),
  hoodie: (b, o) => hoodie(b, o, { ends: [b.waist - 0.035, b.crotch - 0.02], ease: [0.012, 0.050], arm: [0.012, 0.044], hang: 0.97, grip: 0.014, drop: 0.030 }),
  // The airbrushed one is a pullover, a little longer and closed in front.
  sprayed: (b, o) => hoodie(b, o, { ends: [b.waist - 0.055, b.crotch - 0.035], ease: [0.014, 0.052], arm: [0.014, 0.046], hang: 0.97, grip: 0.016, drop: 0.030, dip: 0.032 }),
  crop: (b, o) => hoodie(b, o, { ends: [fullest(b) - 0.135, b.waist - 0.03], ease: [0.006, 0.048], arm: [0.014, 0.034], hang: 0.80, grip: 0.010, drop: 0.022 }),
};

// Metres between points of cloth.
const SPACING = { shorts: 0.0135, tube: 0.0115, tank: 0.0105, slip: 0.0160, skirt: 0.0155, shirt: 0.0180, hoodie: 0.0190, sprayed: 0.0190, crop: 0.0175, ...Object.fromEntries(Object.entries(RECIPES).map(([id, r]) => [id, r.spacing])) };

const keeper = (p) => (x, y, z) => { let m = -1; for (const c of p.cuts) m = Math.max(m, c(x, y, z)); return m; };
const cuffsOf = (p) => p.cuts.find((c) => c.cuff)?.cuff;
/** How far inside the garment a point of the body is, whatever else is on top. */
function inside(p) {
  const keep = keeper(p), cuffs = cuffsOf(p);
  return p.part ? (x, y, z, arm) => (arm > 0.6 ? -cuffs(x, y, z) : -keep(x, y, z)) : (x, y, z, arm) => (arm > 0.3 ? -1 : p.feet > y ? Math.min(-keep(x, y, z), -p.field(x, y, z)) : -keep(x, y, z)); // toes stick out in front of a hem
}
export const covering = (b, kind, opts) => inside(PATTERNS[kind](b, opts));

/** Cut a garment for this body. Returns the mesh in the body's unposed space. */
export function cutGarment(b, kind, opts) {
  const p = PATTERNS[kind](b, opts), keep = keeper(p);
  // Skip the parts that are going to be cut away, and calm steep slopes for the mesher.
  // The mesher first asks about the middle of a block of cells: that may lie past a cut while a corner of it does not.
  let block = 0;
  const field = { prepare: (x, y, z, R) => { block = R * 1.2; }, eval: (x, y, z) => { const f = p.field(x, y, z) * 0.4, far = 0.05 + block; block = 0; return keep(x, y, z) > far ? Math.max(f, 0.3) : f; } };
  const s = SPACING[kind], X = p.wide || 0.42, Z = p.long || 0.42, Y = p.rise + 0.08;
  // Mirror the grid about the centre line so both sides are cut alike.
  const half = Array.from(axis(s / 2, X, s)), xs = Float64Array.from([...half.map((v) => -v).reverse(), ...half]), ys = axis(-0.03 - (opts.lift || 0), Y, p.close ? (y) => (y < p.close ? s * 0.62 : s) : s), zs = axis(-Z, Z, s);
  const raw = polygonize(field, xs, ys, zs);
  let m = largest(trim(raw, keep, s), 1);
  if (p.even) {
    const put = (P, o) => { // back on to the surface, a little at a time where it curves sharply
      const x = P[o], y = P[o + 1], z = P[o + 2], h = 0.0012, f = p.field(x, y, z), a = (p.field(x + h, y, z) - f) / h, b = (p.field(x, y + h, z) - f) / h, c = (p.field(x, y, z + h) - f) / h, g = a * a + b * b + c * c;
      if (g > 0.05) { const t = clamp(f / g, -0.003, 0.003); P[o] -= a * t; P[o + 1] -= b * t; P[o + 2] -= c * t; }
    };
    m = even(m, p.size || ((y) => s * mix(p.close ? 0.86 : 1, 1, step(p.close, p.close + 0.12, y))), put);
  }
  relax(m, p.even ? 4 : 7);
  const n = m.position.length / 3;
  m.edge = new Float32Array(n); m.pin = new Float32Array(n); m.lay = new Float32Array(n * 4);
  // Distances from the waistband and from the hem, for finishing details.
  m.head = new Float32Array(n).fill(9); m.tail = new Float32Array(n).fill(9);
  const hems = p.cuts.find((c) => c.hem), cuffs = cuffsOf(p); if (p.part) { m.part = new Float32Array(n); m.round = new Float32Array(n * 2); }
  for (let i = 0; i < n; i++) {
    const x = m.position[i * 3], y = m.position[i * 3 + 1], z = m.position[i * 3 + 2];
    m.edge[i] = -keep(x, y, z);
    m.lay.set(p.lay(x, y, z), i * 4);
    m.head[i] = -p.cuts[0](x, y, z); m.tail[i] = -hems(x, y, z);
    if (p.part && (m.part[i] = p.part(x, y, z)) > 0.5) { m.tail[i] = -cuffs(x, y, z); m.head[i] = 9; }
    if (p.round) m.round.set(p.round(x, y, z), i * 2);
    if (p.hold === 'neck') m.pin[i] = m.head[i] < 0.020 ? 0.25 : m.part[i] > 0.5 && m.tail[i] < 0.036 ? 0.14 : 0; // held round the neck, and the cuffs keep to the wrists
    if (p.hold === 'all') m.pin[i] = mix(0.04, 0.25, step(0.030, 0.004, m.edge[i])); // it grips all over, and most along its edges
    if (p.hold === 'slip') m.pin[i] = p.pin(y, -p.cuts[0](x, y, z)); // held down to the hips, and free below them
    if (p.hold === 'skin') m.pin[i] = mix(0.10, 0.25, step(0.030, 0.004, m.edge[i])); // it goes wherever the skin does
    if (p.hold === 'top') m.pin[i] = m.edge[i] < 0.034 && y > b.hipLine ? 0.25 : 0;
  }
  m.sleeves = Boolean(p.part); m.snug = p.snug || 0; // straps lie close from this height up
  m.hem = 9; for (let i = 0; i < n; i++) if (!(m.part?.[i] > 0.4)) m.hem = Math.min(m.hem, m.position[i * 3 + 1]);
  m.firm = p.firm || 0; m.feet = Boolean(p.feet); m.open = Boolean(p.open); // one tube round both legs
  m.marks = { waist: b.waist, crotch: p.crotch ?? b.crotch, rise: p.rise, ...p.marks };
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
