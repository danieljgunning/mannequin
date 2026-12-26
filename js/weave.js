// Cloth close up. Each fabric is woven, knitted or grained once, thread by thread, into a small picture
// that repeats without a join. Red is how high the surface stands, green how dark the dye took, blue where
// the pale cross thread shows, and alpha is slow unevenness for use at larger sizes.
// This runs on a thread of its own (loom.js), as each takes a fifth of a second or more.
const fr = (v) => v - Math.floor(v), clamp = (v) => Math.min(1, Math.max(0, v));
const rnd = (a, b = 0) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const soft = (t) => t * t * (3 - 2 * t);
/** Smooth noise that repeats after `nx` by `ny` cells. */
function noise(u, v, nx, ny, seed = 0) {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), f = soft(x - i), g = soft(y - j), at = (a, b) => rnd(((a % nx) + nx) % nx + seed, ((b % ny) + ny) % ny + seed * 1.7);
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
/** Something slow, worked out on a coarse grid the first time and looked up from then on. */
const grid = (M, f) => { let t; return (u, v) => { t ||= Float32Array.from({ length: M * M }, (_, k) => f((k % M) / M, Math.floor(k / M) / M)); const x = u * M, y = v * M, i = Math.floor(x), j = Math.floor(y), p = x - i, q = y - j, a = i % M, b = (j % M) * M, c = (i + 1) % M, d = ((j + 1) % M) * M; return (t[a + b] * (1 - p) + t[c + b] * p) * (1 - q) + (t[a + d] * (1 - p) + t[c + d] * p) * q; }; };
const uneven = grid(128, (u, v) => 0.5 * noise(u, v, 5, 5, 3) + 0.3 * noise(u, v, 13, 13, 8) + 0.2 * noise(u, v, 31, 31, 5));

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
/** Denim: a twill whose yarn is spun unevenly, thicker here and thinner there. The dye takes unevenly along with it, which gives new jeans
 *  their fine streaks up and down. */
const slubby = (ends, picks) => {
  const L = 64, table = (n, seed, slow_) => Float32Array.from({ length: n * L }, (_, k) => { const i = Math.floor(k / L), t = (k % L) / L; return 0.34 * rnd(i, seed) + 0.38 * noise(t, 0, slow_, 1, seed + i * 3) + 0.28 * noise(t, 0.5, slow_ * 4, 1, seed + i * 5); });
  let long, cross; const at = (t, i, v) => { const x = v * L, a = Math.floor(x) % L, f = x - Math.floor(x); return t[i * L + a] * (1 - f) + t[i * L + ((a + 1) % L)] * f; };
  return (u, v) => {
    long ||= table(ends, 31, 5); cross ||= table(picks, 67, 6);
    const x = u * ends, y = v * picks, i = Math.floor(x) % ends, j = Math.floor(y) % picks, fx = fr(x), fy = fr(y), k = (((j - i) % 4) + 4) % 4, a = at(long, i, v), b = at(cross, j, u);
    if (k === 3) { const c = 1 - (2 * fy - 1) ** 2; return [0.10 + 0.40 * c, 0.5 + 0.5 * (b - 0.5), clamp(0.25 + 0.9 * c * (0.5 + b)), uneven(u, v)]; } // a cross thread showing between the long ones
    const crown = Math.sqrt(clamp(1 - ((2 * fx - 1) / (0.80 + 0.45 * a)) ** 2)), ply = 0.05 * Math.sin((fy + fx * 0.8 + j) * 6.283 * 2), bead = Math.sin(Math.PI * (k + fy) / 3);
    return [clamp((0.30 + 0.62 * bead) * crown * (0.72 + 0.56 * a) + ply), clamp(0.5 + 1.15 * (a - 0.5) + 0.2 * (crown - 0.6)), 0, uneven(u, v)];
  };
};
/** Crepe: threads twisted so hard that they draw up into a fine pebbled grain. */
const pebble = grid(256, (u, v) => noise(u, v, 74, 66, 2) * 0.6 + noise(u, v, 128, 128, 9) * 0.4), sway = grid(128, (u, v) => 1.6 * (noise(u, v, 64, 64, 4) - 0.5));
const crepe = (ends, picks) => (u, v) => {
  const p = pebble(u, v), x = u * ends + sway(u, v), y = v * picks + sway(v, u), over = (Math.floor(x) + Math.floor(y)) % 2, c = over ? 1 - (2 * fr(x) - 1) ** 2 : 1 - (2 * fr(y) - 1) ** 2;
  return [clamp(1.5 * (p - 0.5) + 0.32 + 0.34 * c), clamp(0.5 + 0.9 * (p - 0.5) + 0.12 * (c - 0.6)), 0, uneven(u, v)];
};
/** Plain knitting seen from the right side: columns of small Vs. */
const knit = (wales, rows) => (u, v) => {
  const x = u * wales, i = Math.floor(x), side = Math.abs(fr(x) - 0.5) * 2, leg = 1 - (2 * side - 1) ** 2, y = v * rows + side * 0.62, j = Math.floor(y), f = fr(y);
  return [clamp((0.25 + 0.75 * leg) * (0.45 + 0.55 * Math.sin(Math.PI * f))), clamp(0.5 + 0.10 * (rnd(j % rows, 7) - 0.5) + 0.08 * (rnd(i, 1) - 0.5) + 0.25 * (leg - 0.6)), 0, uneven(u, v)];
};
/** Old denim, woven from thick uneven yarn as on the skinny jeans. Green is how readily each spot rubs pale, which is the crowns of the long
 *  threads, on some far more than others, and the cross threads between them. Blue is the dark in the gaps, and alpha blotches a finger wide. */
const worn = (ends, picks) => {
  const L = 96, table = (n, seed, fine) => Float32Array.from({ length: n * L }, (_, k) => { const i = Math.floor(k / L), t = (k % L) / L; return clamp(0.12 * rnd(i, seed) + 0.52 * noise(t, 0, fine, 1, seed + i * 3) + 0.52 * noise(t, 0.5, fine * 2, 1, seed + i * 5) - 0.08); });
  let long, cross, blot; const M = 128, at = (t, i, v) => { const x = v * L, a = Math.floor(x) % L, f = x - Math.floor(x); return t[i * L + a] * (1 - f) + t[i * L + ((a + 1) % L)] * f; };
  return (u, v) => {
    long ||= table(ends, 21, 17); cross ||= table(picks, 57, 23); blot ||= Float32Array.from({ length: M * M }, (_, k) => { const a = (k % M) / M, b = Math.floor(k / M) / M; return 0.45 * noise(a, b, 9, 7, 3) + 0.33 * noise(a, b, 24, 15, 8) + 0.22 * noise(a, b, 52, 40, 5); });
    const x = u * ends, y = v * picks, i = Math.floor(x) % ends, j = Math.floor(y) % picks, fx = fr(x), fy = fr(y), k = (((j - i) % 4) + 4) % 4, a = at(long, i, v), b = at(cross, j, u), slow = blot[(Math.floor(v * M) % M) * M + (Math.floor(u * M) % M)];
    const wide = 0.72 + 0.55 * a, crown = Math.sqrt(clamp(1 - ((2 * fx - 1) / wide) ** 2)), weft = 1 - (2 * fy - 1) ** 2;
    if (k === 3) return [0.10 + 0.40 * weft, clamp(0.14 + 1.0 * b * (0.35 + 0.65 * weft)), clamp(0.75 - 0.7 * weft), slow]; // the cross thread shows
    const bead = Math.sin(Math.PI * (k + fy) / 3); return [clamp((0.30 + 0.70 * bead) * crown * (0.7 + 0.5 * a)), clamp(0.10 + 1.05 * a * crown * (0.35 + 0.65 * bead) + 0.42 * (b - 0.5)), clamp(1 - 1.6 * crown), slow];
  };
};
/** Silk satin: fine smooth threads that each pass over four others and under one, so that hardly anything but long threads side by side is seen. */
const satin = (ends, picks) => (u, v) => {
  const x = u * ends, y = v * picks, i = Math.floor(x), j = Math.floor(y), fx = fr(x), fy = fr(y), k = (((j - i * 2) % 5) + 5) % 5, crown = 1 - (2 * fx - 1) ** 2, yarn = 0.6 * rnd(i % ends, 3) + 0.4 * noise(u, v, ends, 5, 6);
  if (k === 4) return [0.22 + 0.25 * (1 - (2 * fy - 1) ** 2), 0.42, 0.5, uneven(u, v)];
  return [clamp((0.45 + 0.45 * Math.sin(Math.PI * (k + fy) / 4)) * (0.55 + 0.45 * crown) + 0.12 * (yarn - 0.5)), clamp(0.5 + 0.5 * (yarn - 0.5)), 0, uneven(u, v)];
};
const KINDS = { silk: satin(120, 120), worn: worn(184, 224), plain: twill(104, 88, 1, 0.3), swim: knit(56, 72), denim: slubby(208, 168), crepe: crepe(112, 104), fleece: knit(40, 50) };
const SIZE = { worn: 1024, denim: 1024 };
/** One of them, ready to be made into a texture. */
export function weave(kind) {
  const N = SIZE[kind] || 512, data = new Uint8Array(N * N * 4), draw = KINDS[kind];
  for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++) for (const v of draw((x + 0.5) / N, (y + 0.5) / N)) data[o++] = v * 255;
  return { data, width: N, height: N };
}
