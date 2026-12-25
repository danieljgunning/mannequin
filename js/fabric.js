// Cloth close up. Each fabric is woven, knitted or grained once, thread by thread, into a small picture
// that repeats without a join. Red is how high the surface stands, green how dark the dye took, blue where
// the pale cross thread shows, and alpha is slow unevenness for use at larger sizes.
import * as THREE from 'three';

const N = 512, fr = (v) => v - Math.floor(v), clamp = (v) => Math.min(1, Math.max(0, v));
const rnd = (a, b = 0) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const soft = (t) => t * t * (3 - 2 * t);
/** Smooth noise that repeats after `nx` by `ny` cells. */
function noise(u, v, nx, ny, seed = 0) {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), f = soft(x - i), g = soft(y - j), at = (a, b) => rnd(((a % nx) + nx) % nx + seed, ((b % ny) + ny) % ny + seed * 1.7);
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
const uneven = (u, v) => 0.5 * noise(u, v, 5, 5, 3) + 0.3 * noise(u, v, 13, 13, 8) + 0.2 * noise(u, v, 31, 31, 5);

/** A twill: each long thread passes over `over` cross threads and under one, one step along each time. */
const twill = (ends, picks, over, slub) => (u, v) => {
  const cycle = over + 1, x = u * ends, y = v * picks, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const k = (((j - i) % cycle) + cycle) % cycle, thick = 1 + slub * (noise(u, v, ends, 6, 11) - 0.5);
  if (k === over && Math.abs(fx - 0.5) < 0.62) { // a cross thread showing between the long ones
    const c = 1 - (2 * fy - 1) ** 2; return [0.12 + 0.42 * c * (1 - 0.4 * (2 * fx - 1) ** 2), 0.5 + 0.35 * (rnd(j, 5) - 0.5), clamp(0.35 + c), uneven(u, v)];
  }
  const run = (k + fy) / over, crown = Math.sqrt(clamp(1 - (2 * fx - 1) ** 2 / thick)), ply = 0.05 * Math.sin((fy + fx * 0.8 + j) * 6.283 * 2);
  return [clamp((0.35 + 0.6 * Math.sin(Math.PI * clamp(run))) * crown + ply), clamp(0.5 + 0.55 * (rnd(i, 2) - 0.5) + slub * 0.5 * (noise(u, v, ends, 5, 4) - 0.5) + 0.2 * (crown - 0.6)), 0, uneven(u, v)];
};
/** Plain knitting seen from the right side: columns of small Vs. */
const knit = (wales, rows) => (u, v) => {
  const x = u * wales, i = Math.floor(x), side = Math.abs(fr(x) - 0.5) * 2, leg = 1 - (2 * side - 1) ** 2, y = v * rows + side * 0.62, j = Math.floor(y), f = fr(y);
  return [clamp((0.25 + 0.75 * leg) * (0.45 + 0.55 * Math.sin(Math.PI * f))), clamp(0.5 + 0.10 * (rnd(j % rows, 7) - 0.5) + 0.08 * (rnd(i, 1) - 0.5) + 0.25 * (leg - 0.6)), 0, uneven(u, v)];
};
/** Leather: rounded pebbles with fine creases between them. */
const grain = (cells) => {
  const px = [], py = []; for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { px.push(rnd(i, j + 40)); py.push(rnd(i + 90, j)); }
  return (u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = ((j + q + cells) % cells) * cells + ((i + p + cells) % cells), d = Math.hypot(i + p + px[c] - x, j + q + py[c] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const gap = clamp((b - a) * 2.6); return [soft(gap) * 0.8 + 0.2 * noise(u, v, 60, 60, 2), 0.35 + 0.3 * gap, 0, uneven(u, v)];
  };
};

const KINDS = { denim: twill(60, 48, 3, 0.9), twill: twill(96, 72, 2, 0.15), jersey: knit(32, 40), leather: grain(38) };
/** How many metres of cloth one picture covers. */
export const ACROSS = { denim: 0.025, twill: 0.03, jersey: 0.024, leather: 0.036 };
const made = {};
export function fabric(kind) {
  if (made[kind]) return made[kind];
  const data = new Uint8Array(N * N * 4), draw = KINDS[kind];
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++) for (const v of draw((x + 0.5) / N, (y + 0.5) / N)) data[o++] = v * 255;
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (made[kind] = t);
}
