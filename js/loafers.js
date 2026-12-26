// Her penny loafers, after the owner's photos: glossy patent, a round toe with a raised seam round it, a strap over the front with a
// slot that shows the penny, a tongue standing up behind it, a low collar, and a thick lugged sole with a block heel.
// js/shoes.js puts them on her feet.
import * as THREE from 'three';
import { Kit, Pair, outline, widths, sole, material, sin, cos, abs, min, max, sqrt, exp, PI, TAU, clamp, mix, step, add, sub, cross, unit } from './shoes.js';

const DEEP = 0.0320; // how thick the sole is
const OUTLINE = outline([[0.000, -0.0485], [0.024, -0.043], [0.034, -0.022], [0.036, 0.008], [0.039, 0.040], [0.045, 0.072], [0.0505, 0.104], [0.0505, 0.136], [0.042, 0.168], [0.020, 0.193], [-0.012, 0.1975], [-0.038, 0.182], [-0.0505, 0.150], [-0.0505, 0.110], [-0.046, 0.072], [-0.041, 0.036], [-0.040, 0.004], [-0.036, -0.022], [-0.024, -0.043]]);
const WIDE = widths(OUTLINE);
const spring = (z) => 0.006 * clamp((z - 0.110) / 0.084) ** 2; // the toe is turned up a little
/** A value that changes smoothly along the shoe, from its size at a few places. */
const along = (list) => { const at = (z) => { let i = 0; while (i < list.length - 2 && z > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, clamp((z - a) / (b - a))); }; return (z) => { let sum = 0; for (let k = -4; k <= 4; k++) sum += at(z + k * 0.0032); return sum / 9; }; };
const BACK = 0.064; // where the opening ends and the front begins
// The top edge of the sides: how high it is, and how far in from the outline, outside and inside.
const HIGH = along([[-0.050, 0.0640], [-0.036, 0.0600], [-0.010, 0.0505], [0.030, 0.0455], [0.055, 0.0495], [0.072, 0.0500], [0.100, 0.0400], [0.140, 0.0312], [0.170, 0.0290], [0.194, 0.0285]]);
const OUT = along([[-0.050, 0.0035], [-0.010, 0.0045], [0.030, 0.0060], [0.060, 0.0085], [0.080, 0.0115], [0.110, 0.0135], [0.150, 0.0145], [0.194, 0.0150]]), IN = along([[-0.050, 0.0035], [-0.010, 0.0010], [0.040, 0.0020], [0.060, 0.0075], [0.080, 0.0115], [0.110, 0.0135], [0.150, 0.0145], [0.194, 0.0150]]);
/** The leather is gathered into the seam round the toe, one pucker to a stitch. */
const PUCKER = 0.0052, pucker = (s) => abs(sin(PI * s / PUCKER));
/** The side of the shoe, `s` along the outline and `v` up from the sole. */
function wall(s, v) {
  const p = OUTLINE.at(s), front = step(0.045, 0.095, p.z), h = HIGH(p.z), side = mix(IN(p.z), OUT(p.z), step(-0.012, 0.012, p.x)), t = v * PI / 2, base = -0.0025 + spring(p.z);
  const in_ = side * mix(v ** 1.6, 1 - max(0, cos(t)) ** 0.62, front) - 0.0016 * sin(v * PI) * (1 - front) - 0.0008 * pucker(s) * step(0.62, 0.92, v) * step(0.090, 0.110, p.z), y = base + (h - base) * mix(v, sin(t), front);
  return [p.x - p.nx * in_, y, p.z - p.nz * in_];
}
/** Where the top edge is on the outside and the inside, at each place along the shoe. */
const EDGE = (() => {
  const n = 1600, P = Array.from({ length: n }, (_, i) => wall((i / n) * OUTLINE.long, 1)); let toe = 0, heel = 0; P.forEach((p, i) => { if (p[2] > P[toe][2]) toe = i; if (p[2] < P[heel][2]) heel = i; });
  const side = (way) => { const list = []; for (let i = heel; ; i = (i + way + n) % n) { list.push(P[i]); if (i === toe) return list; } }, sides = [side(1), side(-1)];
  const find = (L, z) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m][2] < z) a = m; else b = m; } const t = clamp((z - L[a][2]) / (L[b][2] - L[a][2] || 1)); return L[a].map((v, k) => mix(v, L[b][k], t)); };
  return Object.assign((z) => sides.map((L) => find(L, z)), { toe: P[toe][2], tip: P[toe] });
})();
const TONGUE = 0.0505; // where the tongue ends
const SPINE = along([[0.040, 0.1040], [0.047, 0.0925], [0.054, 0.0820], [0.062, 0.0740], [0.075, 0.0645], [0.090, 0.0555], [0.110, 0.0465], [0.130, 0.0392], [0.150, 0.0338], [0.170, 0.0302], [0.200, 0.0280]]);
/** The top of the shoe between the seams, `x` from -1 to 1 across, running on into the tongue. */
function top(z, x) {
  const [o, i] = EDGE(max(z, BACK)), t = step(BACK + 0.012, BACK - 0.006, z), y = SPINE(z), end = clamp((z - TONGUE) / 0.0055), r = max(0, 1 - (1 - end) ** 2.8) ** 0.4;
  const right = mix(o[0], 0.0245 * r, t), left = mix(i[0], -0.0265 * r, t), low = x > 0 ? mix(o[1], y - 0.0085 * r, t) : mix(i[1], y - 0.0085 * r, t), k = clamp((EDGE.toe - z) / 0.03);
  return [mix(left, right, (x + 1) / 2), mix(low, max(y, low), sqrt(k) * (1 - abs(x) ** 2.7)), z];
}
const normal = (f, a, b, e = 1e-4) => unit(cross(sub(f(a + e, b), f(a - e, b)), sub(f(a, b + e), f(a, b - e))));

/** The strap over the front, pulled straight across from side to side. */
const STRAP = { from: 0.0660, to: 0.0985 };
const SLOT = [0.0175, 0.0022, 0.0020, 0.0042]; // half its length, how far it opens to the back and to the front, and the notch for the penny
function saddle(kit, copper) {
  const S = (() => { const n = 1600, out = { o: [], i: [] }; for (let q = 0; q < n; q++) { const s = (q / n) * OUTLINE.long, p = OUTLINE.at(s); if (p.z > 0.05 && p.z < 0.12) out[p.x > 0 ? 'o' : 'i'].push([p.z, s]); } return (z, side) => out[side].reduce((a, b) => (abs(b[0] - z) < abs(a[0] - z) ? b : a))[1]; })();
  const across = 100, ends = [0, 0.0003, 0.0009, 0.0018, 0.0030], U = [...ends.map((d) => [0, d]), ...Array.from({ length: across - 1 }, (_, i) => [(i + 1) / across, 0]), ...[...ends].reverse().map((d) => [1, d])], V = [...ends.map((d) => [0, d]), ...Array.from({ length: 9 }, (_, i) => [(i + 1) / 10, 0]), ...[...ends].reverse().map((d) => [1, d])];
  const wide = 0.0365, grid = V.map(([t, d]) => {
    const v = t === 0 ? d : t === 1 ? wide - d : mix(0.004, wide - 0.004, t), z = mix(STRAP.from, STRAP.to, v / wide), so = S(z, 'o'), si = S(z, 'i'), pts = [];
    for (let q = 0; q <= 26; q++) pts.push(wall(so, mix(0.34, 1, q / 26))); for (let q = 1; q < 40; q++) pts.push(top(z, 1 - q / 20)); for (let q = 0; q <= 26; q++) pts.push(wall(si, mix(1, 0.34, q / 26)));
    // Pulled straight over the seams: only the outermost points are touched.
    const hull = []; for (const p of pts) { while (hull.length > 1) { const [a, b] = hull.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) hull.pop(); else break; } hull.push([p[0], p[1]]); }
    const c = new THREE.CatmullRomCurve3(hull.map(([x, y]) => new THREE.Vector3(x, y, z)), false, 'centripetal'), long = c.getLength();
    return { long, v, row: U.map(([u, du]) => { const run = u === 0 ? du : u === 1 ? long - du : mix(0.004, long - 0.004, u); return { p: c.getPointAt(run / long).toArray(), x: run - long / 2, d: min(run, long - run) }; }) };
  });
  const outer = [], inner = [];
  grid.forEach(({ row, v }, j) => { const A = [], B = [];
    row.forEach(({ p, x, d }, i) => {
      const n = unit(cross(sub(row[max(0, i - 1)].p, row[min(row.length - 1, i + 1)].p), sub(grid[min(grid.length - 1, j + 1)].row[i].p, grid[max(0, j - 1)].row[i].p))), up = n[1] < 0 ? n.map((q) => -q) : n, dv = min(v, wide - v), lip = sqrt(1 - (1 - min(min(d, dv) / 0.0024, 1)) ** 2), rise = 0.0004 + 0.0016 * exp(-((x / 0.022) ** 4));
      const a = kit.put(add(p, up, rise + 0.0026 * lip), [x, v - wide / 2, dv, d], 1); A.push(a); B.push(min(d, dv) < 1e-9 ? a : kit.put(add(p, up, rise - 0.0002), [x, v - wide / 2, 2, 2], 0.3));
      if (abs(x) < 0.0009 && abs(v - wide * 0.55) < 0.0017 && !copper.done) copper.done = { p, n: up };
    }); outer.push(A); inner.push(B); });
  kit.skin(outer, { flip: true }); kit.skin(inner);
  const { p, n } = copper.done, c = add(p, n, 0.0011), t = unit(cross(n, [1, 0, 0])), b = cross(t, n), disc = (r, o) => Array.from({ length: 40 }, (_, i) => copper.put(add(add(add(c, b, cos((i / 40) * TAU) * r), t, sin((i / 40) * TAU) * r), n, o), [r * cos((i / 40) * TAU), r * sin((i / 40) * TAU), 1, 1], 0.95));
  copper.skin([disc(0.0088, -0.0006), disc(0.0088, 0.0004), disc(0.0080, 0.0005), disc(0.0076, 0.0001), disc(0.0001, 0.0001)], { loop: true });
}

function make() {
  const hide = new Kit(), strap = new Kit(), rubber = new Kit(), copper = new Kit(), { long } = OUTLINE;
  sole(rubber, OUTLINE, { rows: [[-0.0160, -0.0030, 0.35], [-0.0020, -0.0030, 0.4], [0.0020, -0.0030, 0.6], [0.0050, -0.0032, 1], [0.0066, -0.0046, 1], [0.0064, -0.0064, 0.9], [0.0052, -0.0074, 0.6], [0.0052, -0.0084, 0.6], [0.0062, -0.0096, 0.95], [0.0066, -0.0120, 1], [0.0068, -0.0165, 1], [0.0068, -0.0212, 1], [0.0068, -0.0226, 1], [0.0064, -0.0282, 0.95], [0.0052, -0.0306, 0.9], [0.0026, -DEEP, 0.7], [-0.0110, -DEEP, 0.4], [-0.0135, -DEEP + 0.0020, 0.35], [-0.0150, -DEEP + 0.0090, 0.3], [-0.0260, -DEEP + 0.0095, 0.3]], lugs: 27, cut: [12, 17], top: -0.0224, deep: -0.0040, arch: [-0.006, -0.001, 0.042, 0.060, 0.0135], spring });
  const N = 660, M = 26, at = (i) => (i / N) * long, open = (s) => step(0.070, 0.056, OUTLINE.at(s).z);
  // The sides, all in one piece.
  const n = (s, v) => normal((a, b) => wall(a, clamp(b)), s, clamp(v, 0.004, 0.996), 2e-3), skin = Array.from({ length: M + 1 }, (_, j) => Array.from({ length: N }, (_, i) => { const s = at(i), v = j / M, p = wall(s, v), strapped = step(0.060, 0.066, p[2]) * step(0.104, 0.098, p[2]) * step(0.30, 0.36, v); return hide.put(p, [s, v * 0.055, 1, 1], mix(0.6, 1, step(0, 0.16, v)) * (1 - 0.4 * strapped)); }));
  hide.skin(skin, { loop: true, flip: true });
  // The lining behind the opening.
  const back = []; for (let i = 0; i < N; i++) if (OUTLINE.at(at(i)).z < 0.074) back.push(i); const first = back.findIndex((v, k) => k && v - back[k - 1] > 1), order = first < 0 ? back : [...back.slice(first), ...back.slice(0, first)];
  hide.skin(Array.from({ length: 13 }, (_, j) => order.map((i) => { const s = at(i), v = j / 12, o = OUTLINE.at(s), p = wall(s, v); return hide.put([p[0] - o.nx * 0.0024, p[1], p[2] - o.nz * 0.0024], [s, v * 0.05, 2, 2], mix(0.3, 0.9, v)); })));
  // The top and the tongue, thick at its edge.
  const rows = 84, cross_ = 44, A = [], B = [];
  for (let j = 0; j <= rows; j++) {
    const q = j / rows, z = q < 0.6 ? mix(EDGE.toe - 0.0002, 0.076, (q / 0.6) ** 1.6) : mix(0.076, TONGUE, 1 - (1 - (q - 0.6) / 0.4) ** 1.7), a = [], b = [];
    for (let i = 0; i <= cross_; i++) {
      const x = sin(((i / cross_) * 2 - 1) * PI / 2), p = top(z, x), nn = normal(top, z, x, 1e-4), up = nn[1] < 0 ? nn.map((v) => -v) : nn, loose = step(BACK + 0.004, BACK - 0.004, z), half = 0.024, d = min((1 - abs(x)) * half, z - TONGUE), lip = sqrt(1 - (1 - clamp(d / 0.0022)) ** 2), strapped = step(0.060, 0.067, z) * step(0.1040, 0.0980, z);
      const k = hide.put(add(p, up, loose * 0.0014 * lip), [x * half, z, loose > 0.5 ? max(d, 0) : 1, 1], (1 - 0.45 * strapped) * mix(1, 0.8, loose)); a.push(k);
      b.push(loose * lip < 1e-4 ? k : hide.put(add(p, up, -loose * 0.0014 * lip), [x * half, z, 2, 2], 0.45));
    }
    A.push(a); B.push(b);
  }
  hide.skin(A); hide.skin(B.slice(B.findIndex((b, j) => b[cross_ >> 1] !== A[j][cross_ >> 1]) - 1), { flip: true }); // only the tongue has two sides
  // The raised seam round the toe, and the bound edge of the opening.
  const run = (keep, off) => { const list = []; for (let i = 0; i < N; i++) { const s = (i / N) * long, z = OUTLINE.at(s).z; if (keep(z)) list.push([i, s]); } const gap = list.findIndex(([i], k) => k && i - list[k - 1][0] > 1), sorted = gap < 0 ? list : [...list.slice(gap), ...list.slice(0, gap)]; return sorted.map(([, s]) => { const p = wall(s, 1), o = OUTLINE.at(s), f = step(0.050, 0.090, o.z); return { s, p: add(p, [0, 1, 0], off), n: unit([o.nx * mix(0.15, 0.42, f), 1, o.nz * mix(0.15, 0.42, f)]) }; }); };
  const seam = run((z) => z > 0.088, -0.0006); seam.forEach((q) => { q.p = add(q.p, q.n, 0.0011 * pucker(q.s)); });
  hide.strip(seam, 0.0060, 0.0030, { ends: 0.4, shade: (t) => mix(0.30, 1, pucker(seam[Math.round(t * (seam.length - 1))].s) ** 0.7) });
  // The stitched welt, all the way round between the leather and the sole.
  rubber.strip(Array.from({ length: 601 }, (_, i) => { const s = (i / 600) * long, o = OUTLINE.at(s); return { s, p: [o.x + o.nx * 0.0034, -0.0034 + spring(o.z) + 0.0005 * abs(sin(PI * s / 0.0037)), o.z + o.nz * 0.0034], n: [o.nx * 0.35, 0.94, o.nz * 0.35] }; }), 0.0052, 0.0020, { shade: (t) => mix(0.45, 1, abs(sin(PI * t * long / 0.0037)) ** 0.6) });
  hide.strip(run((z) => z < 0.074, -0.0010), 0.0042, 0.0022);
  // The seams at each side of the heel, and the one up the back.
  for (const [from, to, thick] of [[0.070, 0.058, 0.0009], [long - 0.070, long - 0.058, 0.0009], [0, 0, 0.0012]]) hide.strip(Array.from({ length: 24 }, (_, i) => { const v = mix(0.02, 0.985, i / 23), s = mix(from, to, v), o = OUTLINE.at(s); return { p: wall(s, v), n: [o.nx, 0, o.nz] }; }), 0.0050, thick);
  saddle(strap, copper);
  return { hide, strap, rubber, copper };
}

const patent = (m) => material({ roughness: 0.42, specularIntensity: 0.6, clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.35, grain: 0.000008, stitch: 0.0036, sew: 0.0022, rub: 0.1, ...m });
const MADE = {
  hide: () => patent({}),
  // The slot is cut out of the strap, wider at the middle, with a notch that shows the penny.
  strap: () => patent({ clip: `{ float X = abs(vLay.x) / ${SLOT[0].toFixed(5)}, round_ = 1. - X * X, Y = vLay.y + .0040 * X * X; if (X < 1. && Y < ${SLOT[2].toFixed(5)} * round_ + ${SLOT[3].toFixed(5)} * max(0., 1. - X * 2.6) && Y > -${SLOT[1].toFixed(5)} * round_) discard; }` }),
  rubber: () => material({ color: '#2b2b2c', roughness: 0.72, specularIntensity: 0.4, grain: 0.00006 }),
  copper: () => material({ color: '#c98a5e', roughness: 0.3, metalness: 1, grain: 0.00002 }),
};

export class Loafers extends Pair {
  constructor(figure) { super(figure, { make, made: MADE, deep: DEEP, ball: 0.088 }); }
  /** Patent is dyed deeper than cloth, as its shine is what shows its shape. */
  wear(color) { super.wear(color); if (this.on) for (const p of this.parts.slice(0, 2)) { const c = p.mesh.material.color.set(color); c.setRGB(...c.toArray().map((v) => max(v, 0.007))); } }
}
