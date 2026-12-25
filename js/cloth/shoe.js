// A low leather trainer, built round the foot it is for: a shaped upper drawn from the sole up to a padded
// collar, a cupsole, a tongue and flat laces. It is not simulated, but cloth lands on it. The number of
// points never changes, so when the body does the same shoe is simply measured again.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How thick the sole is below the foot. The figure stands this much higher. */
export const SOLE = 0.021;
export const PART = { upper: 0, sole: 1, lace: 2, tongue: 3, lining: 4 };

// The outline of the sole: how far along the shoe, then how far out as a share of its width.
const OUTER = [[0.004, 0.09], [0.022, 0.2], [0.06, 0.295], [0.12, 0.35], [0.21, 0.375], [0.35, 0.405], [0.5, 0.475], [0.62, 0.522], [0.71, 0.52], [0.8, 0.468], [0.88, 0.366], [0.94, 0.246], [0.984, 0.118]];
const INNER = [[0.997, -0.04], [0.985, -0.175], [0.943, -0.3], [0.88, -0.385], [0.8, -0.436], [0.71, -0.448], [0.61, -0.425], [0.48, -0.365], [0.35, -0.34], [0.21, -0.355], [0.12, -0.34], [0.06, -0.29], [0.022, -0.2], [0.004, -0.09]];
const ROUND = 120, UP = 26; // points round the shoe, and from sole to collar

/** The few sizes a shoemaker takes, from the left foot standing flat. */
export function measureFoot(P, arm) {
  let z0 = 9, z1 = -9;
  const each = (fn) => { for (let i = 0, v = 0; i < P.length; i += 3, v++) if (P[i] > 0 && P[i + 1] < 0.16 && !arm[v]) fn(P[i], P[i + 1], P[i + 2]); };
  each((x, y, z) => { if (y < 0.05) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); } });
  const long = z1 - z0, span = (a, b, y0, y1) => { let lo = 9, hi = -9, top = 0, fore = -9; each((x, y, z) => { const s = (z - z0) / long; if (s < a || s > b || y < y0 || y > y1) return; lo = Math.min(lo, x); hi = Math.max(hi, x); top = Math.max(top, y); fore = Math.max(fore, z); }); return { lo, hi, top, fore }; };
  const ball = span(0.55, 0.85, 0, 0.05), heel = span(0.05, 0.2, 0, 0.04), instep = span(0.4, 0.46, 0, 0.12).top, ankle = span(-0.1, 0.5, 0.07, 0.085);
  const rise = clamp(instep / 0.071, 0.95, 1.3);
  return { z0, long, ball, heel, rise, ankle, front: span(-0.1, 0.6, 0.088 * rise - 0.008, 0.088 * rise + 0.004).fore };
}

/** A smooth line through points, with `n` places evenly spaced along it. */
function curve(pts, n, closed) {
  const m = pts.length, at = (i) => pts[closed ? (i + m) % m : clamp(i, 0, m - 1)], fine = [], segs = closed ? m : m - 1, dims = pts[0].length;
  for (let i = 0; i < segs; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    fine.push(Array.from({ length: dims }, (_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)));
  }
  fine.push(at(closed ? 0 : m - 1).slice());
  const far = [0]; for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + Math.hypot(...fine[i].map((v, q) => v - fine[i - 1][q])));
  const total = far[far.length - 1], out = []; let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (total * i) / (closed ? n : n - 1);
    while (j < far.length - 2 && far[j + 1] < d) j++;
    const t = clamp((d - far[j]) / (far[j + 1] - far[j] || 1), 0, 1);
    out.push(fine[j].map((v, q) => mix(v, fine[j + 1][q], t)));
  }
  out.total = total;
  return out;
}

export function buildShoes(foot) {
  const { z0, long, ball, heel, rise } = foot;
  const L = long + 0.018, W = ball.hi - ball.lo + 0.003, back = z0 - 0.007, axis = (ball.lo + ball.hi) / 4 + (heel.lo + heel.hi) / 4;
  // Everything is worked out as [along, across, up], in metres, for the left shoe.
  const P = [], I = [], info = [];
  const put = (p, part, a = 0, b = 0, c = 0) => { P.push(p[0], p[1], p[2]); info.push(part, a, b, c); return P.length / 3 - 1; };
  const sheet = (rows, cols, at, loop) => { // stitch a grid of points into triangles
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < (loop ? cols : cols - 1); c++) { const a = at + r * cols + c, b = at + r * cols + ((c + 1) % cols), d = a + cols, e = b + cols; I.push(a, b, d, b, e, d); }
  };

  const plan = curve([...OUTER, ...INNER].map(([s, w]) => [s * L, w * W]), ROUND, true);
  const out = plan.map((p, i) => { const a = plan[(i + ROUND - 1) % ROUND], b = plan[(i + 1) % ROUND], x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y); return [x / l * -1, y / l * -1]; });
  let toe = 0; plan.forEach((p, i) => { if (p[0] > plan[toe][0]) toe = i; });

  // The collar the foot goes in by.
  const front = foot.front + 0.0075 - back, behind = 0.0065, half = Math.max(0.031, (foot.ankle.hi - foot.ankle.lo) / 2 + 0.006), mid = (foot.ankle.hi + foot.ankle.lo) / 2 - axis;
  const collar = (h) => { // h runs from 0 at the heel, round the outside, to 1 at the front, and back
    const c = Math.cos(h * Math.PI), s = Math.sin(h * Math.PI), f = Math.abs(h);
    const y = mix(0.079, 0.0595, step(0.02, 0.42, f)) + (0.09 * rise - 0.0595) * step(0.5, 1, f) ** 1.25;
    return [mix(behind, front, (1 - c) / 2), mid + half * Math.sign(s) * Math.abs(s) ** 0.86, y];
  };
  const rings = [];
  const share = (i) => { const d = i <= toe ? i / toe : -(ROUND - i) / (ROUND - toe); return Math.sign(d) * (1 - (1 - Math.abs(d)) ** 1.85); };
  const paths = plan.map(([s, w], i) => {
    const a = [s, w, 0.002], d = collar(share(i)), dh = Math.hypot(s - d[0], w - d[1]), far = step(0.012, 0.09, dh), n = out[i], toBase = [(s - d[0]) / (dh || 1), (w - d[1]) / (dh || 1)];
    const b = [a[0] + n[0] * 0.0045, a[1] + n[1] * 0.0045, a[2] + mix(0.027, 0.040 * mix(1, rise, 0.5), far)];
    const c = [d[0] + toBase[0] * dh * 0.40 + n[0] * 0.005 * (1 - far), d[1] + toBase[1] * dh * 0.40 + n[1] * 0.005 * (1 - far), d[2] - mix(0.021, 0.036 * rise, far)];
    const line = []; for (let k = 0; k < 40; k++) { const t = k / 39, u = 1 - t; line.push([0, 1, 2].map((q) => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q])); }
    return curve(line, UP, false);
  });
  const start = 0;
  for (let k = 0; k < UP; k++) for (let i = 0; i < ROUND; i++) {
    const p = paths[i][k].slice(), up = (k / (UP - 1)) * paths[i].total, left = paths[i].total - up;
    const pad = 0.0022 * Math.sin(Math.PI * clamp(1 - left / 0.017, 0, 1)) * (1 - step(0.6, 0.95, Math.abs(share(i)))); // the padded collar
    p[0] += out[i][0] * pad; p[1] += out[i][1] * pad;
    put(p, PART.upper, (i * plan.total) / ROUND, up, left);
    (rings[k] ||= []).push(p);
  }
  sheet(UP, ROUND, start, true);
  // The sole: a wall standing just proud of the upper, with rounded edges.
  const wall = [[-0.004, 0.0062], [0.0008, 0.0068], [0.0024, 0.0056], [0.003, 0.0028], [0.0032, -0.004], [0.0032, -0.011], [0.0028, -0.016], [0.0016, -0.0194], [-0.0004, -SOLE], [-0.012, -SOLE]];
  const sole = P.length / 3; let down = 0;
  wall.forEach(([o, y], k) => {
    if (k) down += Math.hypot(o - wall[k - 1][0], y - wall[k - 1][1]);
    plan.forEach(([s, w], i) => { const spring = 0.0055 * step(0.8, 1.02, s / L) * step(0.004, -SOLE, y) + 0.0025 * step(0.06, 0, s / L) * step(0, -SOLE, y); put([s + out[i][0] * o, w + out[i][1] * o, y + spring], PART.sole, (i * plan.total) / ROUND, y, down); });
  });
  for (let r = 0; r < wall.length - 1; r++) for (let c = 0; c < ROUND; c++) { const a = sole + r * ROUND + c, b = sole + r * ROUND + ((c + 1) % ROUND); I.push(b, a, a + ROUND, b, a + ROUND, b + ROUND); }
  const under = put([L * 0.45, 0, -SOLE], PART.sole, 0, -SOLE, 1), last = sole + (wall.length - 1) * ROUND;
  for (let c = 0; c < ROUND; c++) I.push(last + ((c + 1) % ROUND), last + c, under);
  // The collar rolls over and runs down inside.
  const inside = P.length / 3, roll = [[0, 0], [0.0012, 0.0016], [0.0032, 0.0022], [0.0052, 0.0012], [0.0062, -0.002], [0.0064, -0.012], [0.006, -0.03]];
  for (const [inn, y] of roll) for (let i = 0; i < ROUND; i++) {
    const h = share(i), a = collar(h - 0.02), b = collar(h + 0.02), p = collar(h), x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1, n = [x / l, z / l];
    const dir = (p[0] - mix(behind, front, 0.5)) * n[0] + (p[1] - mid) * n[1] > 0 ? 1 : -1;
    put([p[0] - n[0] * dir * inn, p[1] - n[1] * dir * inn, p[2] + y], PART.lining, (i * plan.total) / ROUND, y, inn);
  }
  sheet(roll.length, ROUND, inside, true);

  // The top of the shoe as a height above the ground, for laying things on it.
  const near = [];
  for (let k = 6; k < UP - 1; k++) for (let i = toe - 34; i < toe + 34; i++) { const a = rings[k][i % ROUND], b = rings[k][(i + 1) % ROUND], c = rings[k + 1][i % ROUND], d = rings[k + 1][(i + 1) % ROUND]; near.push([a, b, c], [b, d, c]); }
  const on = (s, w) => {
    for (const [a, b, c] of near) {
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-12) continue;
      const u = ((b[1] - c[1]) * (s - c[0]) + (c[0] - b[0]) * (w - c[1])) / d, v = ((c[1] - a[1]) * (s - c[0]) + (a[0] - c[0]) * (w - c[1])) / d;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) return u * a[2] + v * b[2] + (1 - u - v) * c[2];
    }
    return null;
  };
  /** A flat ribbon along a line, `wide` by `deep`, lying the way `up` points. */
  const ribbon = (line, wide, deep, part, up, ends = 1) => {
    const at = P.length / 3, K = 10; let along = 0;
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], t = [0, 1, 2].map((q) => b[q] - a[q]), l = Math.hypot(...t) || 1; t.forEach((v, q) => { t[q] = v / l; });
      const u = up(p, i), side = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], sl = Math.hypot(...side) || 1; side.forEach((v, q) => { side[q] = v / sl; });
      const n = [side[1] * t[2] - side[2] * t[1], side[2] * t[0] - side[0] * t[2], side[0] * t[1] - side[1] * t[0]], w = typeof wide === 'function' ? wide(i / (line.length - 1)) : wide, end = i === 0 || i === line.length - 1 ? 1 - ends : 1;
      if (i) along += Math.hypot(...p.map((v, q) => v - line[i - 1][q]));
      for (let k = 0; k < K; k++) { const c = Math.cos((k / K) * Math.PI * 2), s = Math.sin((k / K) * Math.PI * 2), f = (v, e) => Math.sign(v) * Math.abs(v) ** e; put([0, 1, 2].map((q) => p[q] + side[q] * f(c, 0.7) * w * mix(0.5, 1, end) + n[q] * f(s, 0.8) * deep * mix(0.1, 1, end)), part, f(c, 0.7) * w, along, s); }
    });
    for (let r = 0; r < line.length - 1; r++) for (let k = 0; k < K; k++) { const a = at + r * K + k, b = at + r * K + ((k + 1) % K); I.push(a, b, a + K, b, b + K, a + K); }
  };
  // Facings run from the collar to here; six rows of lace cross between them.
  const throat = [front + 0.004, mix(front, L, 0.45)], rows = 6, eye = 0.0165, lay = (s, w, lift) => { const y = on(s, w); return y === null ? null : [s, w, y + lift]; };
  const skew = (s) => mid * (1 - step(front, L * 0.75, s)) + W * 0.02; // the laces keep to the middle of the instep
  const upward = () => [0.45, 0, 1];
  const eyes = [];
  for (let r = 0; r < rows; r++) {
    const s = mix(throat[0] + 0.006, throat[1] - 0.004, r / (rows - 1)), line = [];
    for (let k = 0; k <= 14; k++) { const t = (k / 14) * 2 - 1, p = lay(s, skew(s) + t * eye, 0.0019 * (1 - t ** 6) - 0.0012 * t ** 6); if (p) line.push(p); }
    ribbon(line, 0.0031, 0.0009, PART.lace, upward, 0); eyes.push(s);
  }
  { // a bow tied at the top
    const s = eyes[0], w = skew(s), bow = (pts, n) => curve(pts.map(([ds, dw, up]) => { const y = on(s + ds, w + dw) ?? on(s + 0.004, w + dw * 0.6) ?? 0.08; return [s + ds, w + dw, y + up]; }), n, false);
    for (const q of [1, -1]) {
      ribbon(bow([[0.001, 0, 0.005], [0.005, 0.014 * q, 0.0075], [0.013, 0.031 * q, 0.0065], [0.022, 0.036 * q, 0.004], [0.022, 0.026 * q, 0.0042], [0.011, 0.012 * q, 0.005], [0.002, 0, 0.0055]], 30), 0.0029, 0.0008, PART.lace, upward, 0);
      ribbon(bow([[0.002, 0, 0.0045], [0.012, 0.007 * q, 0.0044], [0.026, 0.016 * q, 0.0032], [0.041, 0.021 * q, 0.0024]], 18), 0.0027, 0.0008, PART.lace, upward, 1);
    }
    ribbon(bow([[-0.0025, -0.001, 0.0064], [0.001, 0, 0.0078], [0.005, 0.001, 0.006]], 7), 0.0046, 0.0022, PART.lace, upward, 0.7);
  }
  { // the tongue, standing up behind them
    const s = front, y = 0.09 * rise, at = P.length / 3, C = 21, tall = 0.026, R = 16;
    const face = (a, t, back) => {
      const w = a * mix(0.0205, 0.0245, step(0, 0.75, t)), bend = a * a * 0.0105, thin = 0.0024 * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 7)) * (0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - clamp((t - 0.82) / 0.18, 0, 1) ** 2.4)));
      return [s + 0.0035 - bend - t * tall * 0.22 + 0.004 * t * t + (back ? -thin : thin), mid + w, y - 0.013 + t * (tall + 0.013) - 0.0075 * step(0.55, 1, t) * Math.abs(a) ** 5];
    };
    for (let r = 0; r < R; r++) for (const flip of [0, 1]) for (let c = 0; c < C; c++) { const a = ((flip ? C - 1 - c : c) / (C - 1)) * 2 - 1; put(face(a, r / (R - 1), flip), PART.tongue, a, r / (R - 1), flip); }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < C * 2; c++) { const a = at + r * C * 2 + c, b = at + r * C * 2 + ((c + 1) % (C * 2)); I.push(b, a, a + C * 2, b, a + C * 2, b + C * 2); }
    const top = at + (R - 1) * C * 2; for (let c = 0; c < C - 1; c++) I.push(top + c + 1, top + c, top + C * 2 - 1 - c, top + C * 2 - 2 - c, top + c + 1, top + C * 2 - 1 - c);
  }

  // One made in the round, then its mirror image.
  const n = P.length / 3, position = new Float32Array(n * 6), marks = new Float32Array(n * 8), rest = new Float32Array(n * 6), order = [];
  // The outside of both shoes first, so that cloth can look at those alone.
  const outer = [], hidden = [], slot = new Int32Array(n);
  for (let i = 0; i < n; i++) { const [part, , , c] = info.slice(i * 4, i * 4 + 4); (part < PART.lace || (part === PART.lace && c > 0.2) || (part === PART.tongue && !c) ? outer : hidden).push(i); }
  const solid = outer.length; outer.forEach((v, i) => { slot[v] = i; }); hidden.forEach((v, i) => { slot[v] = i; });
  const loose = new Uint8Array(n); for (const v of hidden) loose[v] = 1;
  const to = (i, k) => (loose[i] ? 2 * solid + k * (n - solid) : k * solid) + slot[i];
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < n; i++) {
      const o = to(i, k), x = axis + P[i * 3 + 1];
      position.set([k ? -x : x, P[i * 3 + 2], back + P[i * 3]], o * 3);
      rest.set([P[i * 3 + 1] - skew(P[i * 3]), P[i * 3 + 2], P[i * 3]], o * 3);
      marks.set(info.slice(i * 4, i * 4 + 4), o * 4);
    }
    // [along, across, up] is left-handed next to the figure's own axes, so the left shoe is the one turned round.
    for (let i = 0; i < I.length; i += 3) order.push(to(I[i], k), to(I[i + (k ? 1 : 2)], k), to(I[i + (k ? 2 : 1)], k));
  }
  const top = (x, z) => { const s = z - back, h = Math.acos(clamp(1 - 2 * (s - behind) / (front - behind), -1, 1)) / Math.PI; return s > front ? 9 : collar(h)[2]; };
  return { position, index: Uint32Array.from(order), info: marks, local: rest, solid: solid * 2, long: L, wide: W, throat, eyes, eye, front, covers: (x, y, z) => (y < 0.16 ? top(x, z) - 0.004 - y : -1) };
}
