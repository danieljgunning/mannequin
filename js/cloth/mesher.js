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
