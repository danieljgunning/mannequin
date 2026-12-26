// Turns a distance field into evenly sized triangles (surface nets).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Grid line positions from min to max, spacing given by stepAt(position). */
export function axis(min, max, stepAt) {
  const out = [min];
  while (out[out.length - 1] < max) {
    const v = out[out.length - 1];
    out.push(v + (typeof stepAt === 'number' ? stepAt : stepAt(v)));
  }
  return Float64Array.from(out);
}

const BLOCK = 8;

/**
 * field: { eval(x,y,z), prepare?(x,y,z,radius) }
 * Only blocks near the surface are sampled, and every vertex is then pulled
 * exactly onto the surface, so detail survives a fairly coarse grid.
 */
export function polygonize(field, xs, ys, zs) {
  const nx = xs.length, ny = ys.length, nz = zs.length;
  const sy = nx, sz = nx * ny;
  const val = new Float32Array(nx * ny * nz).fill(NaN);
  const cell = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const cells = [];
  const eps = 0.0012;

  for (let bz = 0; bz < nz - 1; bz += BLOCK)
    for (let by = 0; by < ny - 1; by += BLOCK)
      for (let bx = 0; bx < nx - 1; bx += BLOCK) {
        const ex = Math.min(bx + BLOCK, nx - 1), ey = Math.min(by + BLOCK, ny - 1), ez = Math.min(bz + BLOCK, nz - 1);
        const hx = (xs[ex] - xs[bx]) / 2, hy = (ys[ey] - ys[by]) / 2, hz = (zs[ez] - zs[bz]) / 2;
        const R = Math.hypot(hx, hy, hz);
        const cx = xs[bx] + hx, cy = ys[by] + hy, cz = zs[bz] + hz;
        field.prepare?.(cx, cy, cz, R);
        if (Math.abs(field.eval(cx, cy, cz)) > R * 1.45 + 0.004) continue;

        for (let k = bz; k <= ez; k++)
          for (let j = by; j <= ey; j++)
            for (let i = bx; i <= ex; i++) {
              const id = i + j * sy + k * sz;
              if (val[id] !== val[id]) val[id] = field.eval(xs[i], ys[j], zs[k]);
            }

        for (let k = bz; k < ez; k++)
          for (let j = by; j < ey; j++)
            for (let i = bx; i < ex; i++) {
              const id = i + j * sy + k * sz;
              let mask = 0;
              for (let c = 0; c < 8; c++)
                if (val[id + (c & 1) + ((c >> 1) & 1) * sy + (c >> 2) * sz] < 0) mask |= 1 << c;
              if (mask === 0 || mask === 255) continue;

              let px = 0, py = 0, pz = 0, n = 0;
              for (let c = 0; c < 8; c++)
                for (let a = 0; a < 3; a++) {
                  if (c & (1 << a)) continue;
                  const c2 = c | (1 << a);
                  if (((mask >> c) & 1) === ((mask >> c2) & 1)) continue;
                  const v0 = val[id + (c & 1) + ((c >> 1) & 1) * sy + (c >> 2) * sz];
                  const v1 = val[id + (c2 & 1) + ((c2 >> 1) & 1) * sy + (c2 >> 2) * sz];
                  const t = v0 / (v0 - v1);
                  px += (c & 1) + (a === 0 ? t : 0);
                  py += ((c >> 1) & 1) + (a === 1 ? t : 0);
                  pz += (c >> 2) + (a === 2 ? t : 0);
                  n++;
                }
              const wx = xs[i + 1] - xs[i], wy = ys[j + 1] - ys[j], wz = zs[k + 1] - zs[k];
              let x = xs[i] + (px / n) * wx, y = ys[j] + (py / n) * wy, z = zs[k] + (pz / n) * wz;

              const f = field.eval(x, y, z);
              const gx = (field.eval(x + eps, y, z) - f) / eps;
              const gy = (field.eval(x, y + eps, z) - f) / eps;
              const gz = (field.eval(x, y, z + eps) - f) / eps;
              const g2 = gx * gx + gy * gy + gz * gz;
              if (g2 > 0.05) {
                const lim = 0.5;
                x += clamp((-f * gx) / g2, -wx * lim, wx * lim);
                y += clamp((-f * gy) / g2, -wy * lim, wy * lim);
                z += clamp((-f * gz) / g2, -wz * lim, wz * lim);
              }
              cell[id] = pos.length / 3;
              cells.push(id);
              pos.push(x, y, z);
            }
      }

  const index = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, b, c, d);
    else index.push(a, b, c, b, d, c);
  };
  for (const id of cells) {
    const v = val[id] < 0;
    if (v !== val[id + 1] < 0) quad(cell[id - sy - sz], cell[id - sz], cell[id - sy], cell[id], !v);
    if (v !== val[id + sy] < 0) quad(cell[id - 1 - sz], cell[id - 1], cell[id - sz], cell[id], !v);
    if (v !== val[id + sz] < 0) quad(cell[id - 1 - sy], cell[id - sy], cell[id - 1], cell[id], !v);
  }
  return { position: Float32Array.from(pos), index: Uint32Array.from(index) };
}

/**
 * Lays the net afresh, so that all its triangles are much alike. What comes off the grid has edges from one millimetre to
 * thirty and points where three triangles meet beside points where twelve do, and cloth pinches into a spike at every one of them.
 * size(y): how long an edge should be at that height. onto(p, o): puts a point back on the surface.
 */
export function even({ position, index }, size, onto, rounds = 4) {
  const P = Array.from(position), T = Array.from(index), of = [], open = [];
  for (let v = 0; v < P.length / 3; v++) { of.push([]); open.push(0); }
  for (let i = 0; i < T.length; i++) of[T[i]].push((i / 3) | 0);
  const count = (a, b) => { let n = 0; for (const t of of[a]) if (T[t * 3] === b || T[t * 3 + 1] === b || T[t * 3 + 2] === b) n++; return n; };
  const shared = (a, b) => of[a].filter((t) => T[t * 3] === b || T[t * 3 + 1] === b || T[t * 3 + 2] === b);
  const third = (t, a, b) => T[t * 3] + T[t * 3 + 1] + T[t * 3 + 2] - a - b;
  const near = (v) => { const s = new Set(); for (const t of of[v]) for (let k = 0; k < 3; k++) if (T[t * 3 + k] !== v) s.add(T[t * 3 + k]); return s; };
  const long = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
  const at = (v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  const face = (p, q, r) => { const a = q[0] - p[0], b = q[1] - p[1], c = q[2] - p[2], d = r[0] - p[0], e = r[1] - p[1], f = r[2] - p[2], x = b * f - c * e, y = c * d - a * f, z = a * e - b * d, l = Math.hypot(x, y, z) || 1e-12; return [x / l, y / l, z / l, l]; };
  const alike = (m, n) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
  const swap = (t, a, b) => { for (let k = 0; k < 3; k++) if (T[t * 3 + k] === a) T[t * 3 + k] = b; };
  const drop = (v, t) => { const i = of[v].indexOf(t); if (i >= 0) of[v].splice(i, 1); };
  for (let i = 0; i < T.length; i += 3) for (let e = 0; e < 3; e++) { const a = T[i + e], b = T[i + ((e + 1) % 3)]; if (count(a, b) === 1) open[a] = open[b] = 1; }
  const edges = (act) => { for (let t = 0; t < T.length / 3; t++) for (let e = 0; e < 3; e++) { if (T[t * 3] < 0) break; if (act(T[t * 3 + e], T[t * 3 + ((e + 1) % 3)])) break; } };

  const split = (a, b) => {
    if (long(a, b) < 1.36 * size((P[a * 3 + 1] + P[b * 3 + 1]) / 2)) return false;
    const m = of.length, ts = shared(a, b);
    for (let k = 0; k < 3; k++) P.push((P[a * 3 + k] + P[b * 3 + k]) / 2);
    of.push([]); open.push(ts.length === 1 ? 1 : 0);
    for (const t of ts) { const c = third(t, a, b), u = T.length / 3; T.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); swap(t, b, m); swap(u, a, m); drop(b, t); of[b].push(u); of[c].push(u); of[m].push(t, u); }
    return true;
  };
  const merge = (a, b) => {
    const s = size((P[a * 3 + 1] + P[b * 3 + 1]) / 2); if (long(a, b) > 0.74 * s) return false;
    const ts = shared(a, b); if (open[a] && open[b] && ts.length !== 1) return false;
    const [k, r] = open[b] && !open[a] ? [b, a] : [a, b], p = open[a] === open[b] ? at(a).map((v, i) => (v + P[b * 3 + i]) / 2) : at(k), nk = near(k); let both = 0;
    for (const v of near(r)) if (nk.has(v)) both++; if (both !== ts.length) return false;
    for (const v of [k, r]) for (const t of of[v]) {
      if (ts.includes(t)) continue;
      const c = [0, 1, 2].map((i) => T[t * 3 + i]), was = face(at(c[0]), at(c[1]), at(c[2])), now = face(...c.map((i) => (i === v ? p : at(i))));
      if (alike(was, now) < 0.5 || now[3] < 0.1 * s * s) return false;
      for (const i of c) if (i !== v && Math.hypot(P[i * 3] - p[0], P[i * 3 + 1] - p[1], P[i * 3 + 2] - p[2]) > 1.36 * s) return false;
    }
    for (const t of ts) { for (let i = 0; i < 3; i++) drop(T[t * 3 + i], t); T[t * 3] = T[t * 3 + 1] = T[t * 3 + 2] = -1; }
    for (const t of of[r]) { swap(t, r, k); of[k].push(t); } of[r] = [];
    for (let i = 0; i < 3; i++) P[k * 3 + i] = p[i];
    return true;
  };
  const off = (v, by) => { const d = of[v].length + (open[v] ? 1 : 0) + by - (open[v] ? 4 : 6); return d * d; };
  const flip = (a, b) => {
    const ts = shared(a, b); if (ts.length !== 2) return false;
    let [t, u] = ts; for (let k = 0; k < 3; k++) if (T[u * 3 + k] === a && T[u * 3 + ((k + 1) % 3)] === b) { [t, u] = [u, t]; break; }
    const c = third(t, a, b), d = third(u, a, b);
    if (off(a, -1) + off(b, -1) + off(c, 1) + off(d, 1) >= off(a, 0) + off(b, 0) + off(c, 0) + off(d, 0) || count(c, d)) return false;
    const A = at(a), B = at(b), C = at(c), D = at(d), m = face(A, B, C), n = face(B, A, D), x = face(A, D, C), y = face(D, B, C);
    if (alike(m, n) < 0.6 || Math.min(alike(m, x), alike(m, y), alike(n, x), alike(n, y)) < 0.5 || Math.min(x[3], y[3]) < 0.25 * Math.min(m[3], n[3])) return false;
    swap(t, b, d); swap(u, a, c); drop(b, t); drop(a, u); of[d].push(t); of[c].push(u);
    return true;
  };
  const slide = () => {
    const Q = P.slice();
    for (let v = 0; v < of.length; v++) {
      if (!of[v].length) continue;
      let list = [...near(v)]; if (open[v]) { list = list.filter((w) => open[w] && count(v, w) === 1); if (list.length !== 2) continue; }
      const c = [0, 0, 0]; for (const w of list) for (let k = 0; k < 3; k++) c[k] += Q[w * 3 + k] / list.length - Q[v * 3 + k] / list.length;
      let n; if (open[v]) { const [p, q] = list, d = [0, 1, 2].map((k) => Q[q * 3 + k] - Q[p * 3 + k]), l = Math.hypot(...d) || 1; n = d.map((x) => x / l); const s = alike(c, n); for (let k = 0; k < 3; k++) P[v * 3 + k] = Q[v * 3 + k] + n[k] * s * 0.6; continue; }
      n = [0, 0, 0]; for (const t of of[v]) { const f = face(at(T[t * 3]), at(T[t * 3 + 1]), at(T[t * 3 + 2])); for (let k = 0; k < 3; k++) n[k] += f[k] * f[3]; }
      const l = Math.hypot(...n) || 1, s = alike(c, n) / l; for (let k = 0; k < 3; k++) P[v * 3 + k] = Q[v * 3 + k] + (c[k] - (n[k] / l) * s) * 0.6;
      onto(P, v * 3);
    }
  };
  for (let r = 0; r < rounds; r++) { edges(split); edges(merge); edges(flip); slide(); }
  edges(flip); slide();
  const keep = new Int32Array(of.length).fill(-1), pos = []; let n = 0;
  for (let v = 0; v < of.length; v++) if (of[v].length) { keep[v] = n++; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); }
  return { position: Float32Array.from(pos), index: Uint32Array.from(T.filter((v) => v >= 0), (v) => keep[v]) };
}
