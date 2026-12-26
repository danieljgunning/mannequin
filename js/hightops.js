// His high-tops, after five of the owner's photos: smooth red leather with yellow arches laid over each side, a yellow cushioned collar in
// rolls, a broad tongue standing up out of it, flat yellow laces, a zip up the inside and a deep yellow sole in two bands.
// Everything seen from the side was traced from one photo, so shapes are given as they lie there: the toe at 150, the heel at 1140 and
// the floor at 1152. js/shoes.js puts them on his feet.
import * as THREE from 'three';
import { dye } from './skin.js';
import { along, within, teeth, slider, puller } from './zips.js';
import { vertexNormals } from './body.js';
import { Kit, Pair, outline, widths, material, sin, cos, abs, min, max, hypot, sqrt, exp, PI, TAU, sign, clamp, mix, step, add, sub, cross, unit } from './shoes.js';

const SIZE = 0.000258, DEEP = 107 * SIZE; // what one step across the photo is in metres, and how thick the sole is under his foot
const Z = (px) => (1133 - px) * SIZE - 0.051, Y = (py) => (1152 - py) * SIZE - DEEP, PX = (z) => 1133 - (z + 0.051) / SIZE, PY = (y) => 1152 - (y + DEEP) / SIZE;
const traced = (list, soft) => along(list.map(([x, y]) => [Z(x), Y(y)]).sort((a, b) => a[0] - b[0]), soft);

const OUTLINE = outline([[0.000, -0.0510], [0.024, -0.0445], [0.0365, -0.024], [0.0425, 0.008], [0.0475, 0.040], [0.0505, 0.072], [0.0520, 0.104], [0.0498, 0.133], [0.0425, 0.159], [0.0265, 0.1790], [-0.003, 0.1890], [-0.0300, 0.1805], [-0.0465, 0.156], [-0.0506, 0.122], [-0.0508, 0.078], [-0.0485, 0.040], [-0.0445, 0.004], [-0.0370, -0.024], [-0.024, -0.0445]]);
const { long } = OUTLINE, WIDE = widths(OUTLINE), middle = (z) => { const [a, b] = WIDE(clamp(z, WIDE.heel + 0.002, WIDE.toe - 0.012)); return (a + b) / 2; };
const LEAN = along([[0.040, -0.0010], [0.080, -0.0050], [0.105, -0.0050], [0.130, -0.0020], [0.150, 0]]), spine = (z) => middle(z) + LEAN(z); // the top of the foot lies nearer the inside


// --- The upper --------------------------------------------------------------------------

// The photo looks down a little, which lifts the far side of the toe, so the toe turns up about half as much as it seems to there.
const SEAT = traced([[196, 955], [215, 964], [250, 981], [300, 1001], [350, 1016], [420, 1032], [500, 1041], [570, 1041], [650, 1038], [720, 1034], [850, 1021], [1000, 1012], [1060, 1009], [1140, 1000]]); // where it goes into the sole
const EDGE = traced([[1140, 498], [1100, 500], [1000, 512], [920, 528], [870, 535], [800, 533], [756, 524], [738, 552], [716, 600], [690, 655], [645, 715], [592, 763], [542, 797], [512, 830], [498, 862], [480, 866], [430, 866], [370, 868], [320, 874], [280, 884], [240, 902]], 0.0012); // round the collar, down beside the laces, then along the top of the toe
const INNER = along([[-0.051, 0.0085], [-0.030, 0.0060], [0.000, 0.0052], [0.045, 0.0050]]), OUTSIDE = along([[-0.051, 0.0085], [-0.030, 0.0068], [0.000, 0.0058], [0.045, 0.0050]]); // how far in that is
const GAP = along([[0.040, 0.0455], [0.048, 0.0450], [0.056, 0.0425], [0.066, 0.0350], [0.087, 0.0210], [0.100, 0.0158], [0.1065, 0.0135], [0.1105, 0.0100], [0.1140, 0]], 0.0010); // half the opening for the laces
const ROUND = along([[-0.05, 34], [0.03, 34], [0.06, 44], [0.09, 70], [0.115, 88], [0.21, 90]]); // how far over the side has turned at its top, in degrees
const ZIP = [[984, 512], [946, 597], [901, 734], [842, 894], [786, 1034]]; // up the inside
const ROLLS = [494, 582, 638, 697, 762]; // the seams between the rolls of the collar, which all slope alike
const zipAt = (py) => { let i = 0; while (i < ZIP.length - 2 && py > ZIP[i + 1][1]) i++; const [a, b] = [ZIP[i], ZIP[i + 1]]; return mix(a[0], b[0], (py - a[1]) / (b[1] - a[1])); };
/** How fat the padding of the collar is at a place in the photo. */
const padded = (px, py, side) => { const c = py + 0.30 * (px - 1120), from = side > 0 ? 870 + (py - 535) * 0.457 : max(870 + (py - 535) * 0.457, zipAt(py) + 30); let i = 0; while (i < 4 && c > ROLLS[i + 1]) i++; if (i > 3 || c < ROLLS[0] - 40) return 0; return 0.0040 * sin(PI * clamp((c - ROLLS[i]) / (ROLLS[i + 1] - ROLLS[i]))) ** 0.6 * step(0, 34, px - from); };
/** The side of the shoe, `s` along the outline and `v` up from the sole. At the front the two sides meet along the middle. */
function wall(s, v, pad = true) {
  const p = OUTLINE.at(s), t = step(0.026, 0.050, p.z), back = max(0, p.z - 0.140), zq = p.z - 0.0300 * (back / 0.050) ** 1.5, side = p.x - middle(p.z) >= 0 ? 1 : -1, r = mix(INNER(p.z), OUTSIDE(p.z), step(-0.014, 0.014, p.x));
  const qx = mix(p.x - p.nx * r, spine(zq) + side * GAP(p.z), t), qz = mix(p.z - p.nz * r, zq, t), qy = EDGE(back ? zq : p.z), y0 = SEAT(p.z) - 0.0035, T = (ROUND(p.z) * PI) / 180, a = v * T, boxy = mix(1, 0.80, step(0.115, 0.180, p.z));
  const h = (1 - cos(a)) / (1 - cos(T)), u = (sin(a) / sin(T)) ** boxy, y = mix(y0, qy, u), x = mix(p.x, qx, h), z = mix(p.z, qz, h);
  const full = 0.0030 * sin(PI * min(1, v * 1.3)) * step(-0.02, 0.040, p.z) * step(0.175, 0.130, p.z) + (pad && p.z < 0.03 ? padded(PX(z), PY(y), side) * step(1, 0.985, v) : 0);
  return [x + p.nx * full, y, z + p.nz * full];
}
const facing = (s, v) => { const e = 0.0008, w = 0.01, n = unit(cross(sub(wall(s + e, v, false), wall(s - e, v, false)), sub(wall(s, min(1, v + w), false), wall(s, max(0, v - w), false)))), o = OUTLINE.at(s); return n[0] * o.nx + n[2] * o.nz + n[1] * 0.8 < 0 ? n.map((q) => -q) : n; };
const spots = [1, -1].map((side) => { const list = []; for (let k = 0; k <= 600; k++) { const s = (side * k * long) / 1200; list.push([OUTLINE.at(s).z, s]); } return list; });
const sAt = (side, z) => { const list = spots[side > 0 ? 0 : 1]; let i = 0; while (i < 598 && list[i + 1][0] < z) i++; const [a, b] = [list[i], list[i + 1]]; return mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0] || 1))); };
/** Where a place in the photo is on the shoe, on the outside (1) or the inside (-1): the point, and the way the leather faces. */
function place(side, px, py) {
  const z = Z(px), y = Y(py); let look = z, s = 0, v = 0;
  for (let k = 0; k < 5; k++) { s = sAt(side, look); let lo = 0, hi = 1; for (let q = 0; q < 14; q++) { v = (lo + hi) / 2; if (wall(s, v)[1] < y) lo = v; else hi = v; } look += z - wall(s, v)[2]; }
  return { p: wall(s, v), n: facing(s, v), s, v };
}

// The tongue, up the middle from under the leather, then standing against the shin.
const TONGUE = new THREE.CatmullRomCurve3([[0.1240, 0.0410], [0.1110, 0.0490], [0.0968, 0.0655], [0.0839, 0.0838], [0.0728, 0.1020], [0.0625, 0.1210], [0.0565, 0.1385], [0.0545, 0.1600], [0.0555, 0.1850], [0.0580, 0.2080], [0.0615, 0.2285]].map(([z, y]) => new THREE.Vector3(0, y, z))); TONGUE.arcLengthDivisions = 400;
const BROAD = along([[0, 0.025], [0.12, 0.0270], [0.24, 0.0300], [0.36, 0.0350], [0.46, 0.0385], [0.53, 0.0420], [0.62, 0.0520], [0.72, 0.0560], [0.80, 0.0535], [0.90, 0.0465], [1, 0.0400]], 0.012);
const sheet = (low, w) => { const p = TONGUE.getPointAt(clamp(low)), q = TONGUE.getTangentAt(clamp(low)), drop = mix(0.0135, 0.0230, step(0.35, 0.65, low)) * abs(w) ** 2.2 * (1 - 0.45 * step(0.8, 1, low)); return [spine(p.z) + w * BROAD(low), p.y - drop * abs(q.z), p.z - drop * abs(q.y) * 0.9]; };
const spot = (t, x) => [max(0, t * (1 - 0.020 * abs(x) ** 4 * step(0.7, 1, t))), x * (0.80 + 0.20 * sqrt(1 - (1 - clamp((1 - t) / 0.07)) ** 2.2))];
const tongue = (t, x) => sheet(...spot(t, x));
const outward = (l, w) => { const n = unit(cross(sub(sheet(min(1, l + 0.01), w), sheet(max(0, l - 0.01), w)), sub(sheet(l, w + 0.02), sheet(l, w - 0.02)))); return n[1] + n[2] < 0 ? n.map((v) => -v) : n; };
const plump = (t, x) => { const d = min(1 - abs(x), (1 - t) * 4), fat = sqrt(1 - (1 - clamp(d / 0.30)) ** 2); return [fat * mix(0.0012, 0.0036, step(0.50, 0.66, t)) - 0.0016 * exp(-(((t - 0.865) / 0.012) ** 2)) * fat, fat * 0.0030 * step(0.45, 0.6, t)]; };

/** Keep a point inside the sides of the shoe, wherever they stand beside it. */
const inside = (p, room) => { const deep = step(mix(-0.012, -0.004, step(0.050, 0.060, p[2])), mix(-0.002, 0.003, step(0.050, 0.060, p[2])), EDGE(p[2]) - p[1]); if (!deep || p[2] < 0.012 || p[2] > 0.098) return p; const side = p[0] > spine(p[2]) ? 1 : -1, x = place(side, PX(p[2]), PY(min(p[1], EDGE(p[2]) - 0.001))).p[0] - side * room; return side * (p[0] - x) > 0 ? [mix(p[0], x, deep), p[1], p[2]] : p; };

// What the laces go through, and where each leaves the edge of the leather.
const EYES = [[550, 857], [610, 829], [657, 803], [703, 763], [740, 712], [765, 658], [783, 597]], LIPS = [[516, 829], [560, 785], [606, 752], [650, 710], [689, 657], [714, 604], [735, 558]];


// --- What is drawn on the sides ----------------------------------------------------------------

/** A smooth line through some points. */
const flowing = (pts, n = 6) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints((pts.length - 1) * n).map((p) => [p.x, p.y]);
const ARCH = [ // on the outside, both arches in one piece
  [...flowing([[659, 1060], [662, 960], [673, 880], [700, 807], [735, 774], [772, 767], [815, 778], [850, 804], [869, 826]]), ...flowing([[871, 823], [890, 794], [920, 758], [960, 741], [1005, 743], [1040, 772], [1070, 832], [1090, 900], [1100, 965], [1103, 1060]]),
    ...flowing([[1063, 1060], [1060, 965], [1050, 902], [1031, 846], [1010, 801], [985, 777], [953, 779], [927, 812], [916, 875], [916, 945], [917, 1060]]), ...flowing([[860, 1060], [855, 962], [845, 890], [825, 832], [796, 803], [765, 800], [738, 826], [721, 888], [714, 962], [712, 1060]])],
];
const SPLIT = [ // on the inside the zip runs up between them
  [...flowing([[637, 1060], [641, 916], [660, 812], [693, 751], [755, 725], [812, 742], [850, 788]]), [884, 770], [884, 800], ...flowing([[827, 846], [801, 792], [760, 768], [713, 818], [689, 909], [686, 1060]])],
  [[770, 1060], [842, 894], [901, 734], ...flowing([[922, 758], [954, 742], [1006, 756], [1043, 810], [1066, 894], [1077, 1060]]), ...flowing([[1033, 1060], [1017, 894], [991, 812], [954, 784], [927, 812], [905, 909], [890, 1060]])],
];
const PANEL = [[870, 460], [872, 535], [966, 746], [1010, 770], [1060, 870], [1075, 1060], [1180, 1060], [1180, 460]], REAR = [[858, 460], [861, 498], [908, 612], [945, 640], [901, 734], [930, 790], [1010, 790], [1050, 870], [1060, 1060], [1180, 1060], [1180, 460]]; // the yellow behind, on each side
const QUARTER = [[496, 800], [505, 835], [508, 862], [519, 907], [541, 968], [574, 1060], [1300, 1060], [1300, 300], [700, 300]]; // all that lies over the toe
const SEWN = [[[852, 520], [848, 545], [838, 600], [816, 680], [792, 722], [762, 768]], [[844, 520], [840, 545], [830, 600], [808, 676], [785, 717], [755, 762]], [[518, 911], [670, 853]], [[516, 904], [668, 846]], [[519, 882], [547, 880], [553, 896]], Array.from({ length: 40 }, (_, i) => { const s = sAt(1, Z(mix(600, 868, i / 39))), top = wall(s, 1); let v = 1; while (v > 0.5 && hypot(...sub(wall(s, v), top)) < 0.0028) v -= 0.005; const [, y, z] = wall(s, v); return [PX(z), PY(y)]; })]; // rows of yellow stitches
const WIDTH = 400, HEIGHT = 246, AREA = [190, 470, 960, 590]; // the part of the photo the pictures cover
/** Pictures that say how far each place is from the edges above, in metres, the outside over the inside. */
function drawing() {
  const one = new Uint16Array(WIDTH * HEIGHT * 8), two = one.slice(), half = THREE.DataUtils.toHalfFloat;
  const near = (list, x, y) => { let best = 1e9, run = 0; for (const { P, at } of list) for (let i = 0; i + 1 < P.length; i++) { const a = P[i], ex = P[i + 1][0] - a[0], ey = P[i + 1][1] - a[1], l = ex * ex + ey * ey || 1, t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / l), d = (x - a[0] - ex * t) ** 2 + (y - a[1] - ey * t) ** 2; if (d < best) { best = d; run = at[i] + t * sqrt(l); } } return [sqrt(best), run]; };
  const lines = (list, shut) => list.map((P) => { if (shut) P = [...P, P[0]]; const at = [0]; for (let i = 1; i < P.length; i++) at.push(at[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, at }; });
  const sewn = lines(SEWN), zip = lines([ZIP]);
  for (let s = 0; s < 2; s++) { const arch = s ? SPLIT : ARCH, rims = lines(arch, true), panel = [s ? REAR : PANEL];
    for (let j = 0; j < HEIGHT; j++) for (let i = 0; i < WIDTH; i++) {
      const x = AREA[0] + ((i + 0.5) / WIDTH) * AREA[2], y = AREA[1] + ((j + 0.5) / HEIGHT) * AREA[3], o = ((s * HEIGHT + j) * WIDTH + i) * 4, [, along_] = near(rims, x, y), [d, run] = near(sewn, x, y);
      [within(arch, x, y), within(panel, x, y), within([QUARTER], x, y), 0].forEach((v, k) => { one[o + k] = half(v * SIZE); });
      [d, s ? near(zip, x, y)[0] : 900, along_, run].forEach((v, k) => { two[o + k] = half(v * SIZE); });
    } }
  return [one, two].map((data) => { const t = new THREE.DataTexture(data, WIDTH, HEIGHT * 2, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
}
let art;


// --- Making it ------------------------------------------------------------------------------

function make() {
  const hide = new Kit(), flap = new Kit(), foam = new Kit(), under = new Kit(), lining = new Kit(), bound = new Kit(), lace = new Kit(), steel = new Kit(); hide.across = [];
  const N = 640, M = 84, at = (i) => ((i % N) / N) * long, P = Array.from({ length: N }, (_, i) => OUTLINE.at(at(i))), fold = (i) => min(at(i), long - at(i));
  // The sides, all in one piece, turned in along the top. `lay` is along, up, and where it is in the photo, and `across` which side it is on.
  const high = Array(N).fill(0), rows = [];
  for (let j = 0; j <= M + 3; j++) rows.push(P.map((o, i) => {
    const v = min(1, j / M); let p = wall(at(i), v); if (j && j <= M) high[i] += hypot(...sub(p, wall(at(i), (j - 1) / M)));
    const turn = max(0, j - M), open = step(0, 0.004, GAP(o.z)); if (turn && open) { const front = step(0.026, 0.050, o.z), in_ = [-sign(p[0] - spine(p[2])) * front - o.nx * (1 - front), 0, -o.nz * (1 - front)]; p = add(add(p, in_, [0.0008, 0.0016, 0.0018][turn - 1] * open), [0, 1, 0], [0.0002, -0.0008, -0.0040][turn - 1] * open); }
    hide.across.push(p[0] - spine(p[2])); return hide.put(p, [fold(i), high[i], p[2], p[1]], mix(0.65, 1, step(0, 0.08, v)) * (turn > 1 ? 0.55 : 1));
  }));
  // Over the toe the grain is laid from above, or it draws together where the two sides meet.
  { const ref = [1, -1].map((side) => { const s = sAt(side, 0.118), p = wall(s, 1), i = Math.round(((((s % long) + long) % long) / long) * N) % N; return [fold(i) - 0.118, high[i] + abs(p[0] - spine(p[2]))]; });
    for (const row of rows) for (const k of row) { const [x, , z] = hide.pos.slice(k * 3, k * 3 + 3), b = step(0.108, 0.126, z), [c, h] = ref[x > spine(z) ? 0 : 1]; if (b) { hide.lay[k * 4] = mix(hide.lay[k * 4], z + c, b); hide.lay[k * 4 + 1] = mix(hide.lay[k * 4 + 1], h - abs(x - spine(z)), b); } } }
  hide.skin(rows, { loop: true, flip: true });
  // How high the shoe is above each place, for the tongue to keep under.
  const G = 0.0015, top = new Map(), key = (x, z) => Math.round(x / G) * 1000 + Math.round(z / G);
  for (let i = 0; i < N; i++) if (P[i].z > 0.03) for (let j = 40; j <= 100; j++) { const p = wall(at(i), j / 100), k = key(p[0], p[2]); if (!(top.get(k) >= p[1])) top.set(k, p[1]); }
  const over = (x, z) => { let y = 0, sum = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const h = top.get(key(x + a * G, z + b * G)); if (h === undefined) continue; const w = exp(-(a * a + b * b) / 3); y += h * w; sum += w; } return sum ? y / sum : 0; };

  // The lining, thick and soft over the edge of the collar and thin beside the laces, then down inside.
  const rim = []; for (let i = 0; i < N; i++) if (P[i].z < 0.108) rim.push(i); const first = rim.findIndex((v, k) => k && v - rim[k - 1] > 1), order = first < 0 ? rim : [...rim.slice(first), ...rim.slice(0, first)];
  lining.skin(Array.from({ length: 19 }, (_, j) => order.map((i) => {
    const a = (min(j, 8) / 8) * PI, o = P[i], f = step(0.026, 0.050, o.z), thick = mix(0.0046, 0.0016, step(0.020, 0.045, o.z)), e = wall(at(i), 1), v = clamp((j - 8) / 10), q = wall(at(i), 1 - v * mix(0.8, 0.30, f), false), in_ = [-sign(e[0] - spine(e[2])) * f - o.nx * (1 - f), 0, -o.nz * (1 - f)];
    return lining.put(j <= 8 ? add(add(e, in_, (1 - cos(a)) * 0.75 * thick), [0, 1, 0], sin(a) * thick * 0.75 - 0.0004) : add(q, add([-o.nx, 0, -o.nz], [0, -1, 0], f), thick * 1.5 * mix(1, 0.8, f)), [at(i), j * 0.003, 1, 1], mix(1, 0.35, v));
  })));

  // The tongue: red in front, padded, and yellow behind.
  lining.tongue = lining.shade.length; const TT = 90, C = 36, face = [], rear = [];
  for (let j = 0; j <= TT; j++) { const t = j / TT, a = [], b = []; for (let i = 0; i <= C; i++) {
    const x = sin((((i / C) * 2 - 1) * PI) / 2), p = inside(tongue(t, x), 0.0030), past = abs(p[0] - spine(p[2])) - GAP(p[2]), low = p[1] < 0.140 && p[2] > 0.034; if (low && past > -0.004) { const cover = over(p[0], p[2]); if (cover) p[1] = mix(p[1], min(p[1], cover - mix(0.0045, 0.0010, step(0.100, 0.109, p[2]))), step(-0.004, 0, past) * step(0.140, 0.128, p[1])); }
    const [l, w] = spot(t, x), up = outward(l, w), [front, back] = plump(t, x), hid = low ? step(-0.004, 0.001, past) : 0;
    a.push(flap.put(add(p, up, mix(front, min(front, 0.0006), hid)), [p[0] - spine(p[2]), t * 0.236, t, x], mix(0.6, 1, step(0.45, 0.70, t)) * mix(0.8, 1, 1 - abs(x) ** 4)));
    b.push(lining.put(add(p, up, -back - 0.0017), [x * 0.05, t * 0.23, 1, 1], 0.7));
  } face.push(a); rear.push(b); }
  flap.skin(face); lining.skin(rear, { flip: true });
  // Ribbed tape bound all round its edge.
  { const n = 70, low = 0.40, core = tongue(0.78, 0), line = [...Array.from({ length: n }, (_, i) => [mix(low, 1, i / n), -1]), ...Array.from({ length: 51 }, (_, i) => [1, i / 25 - 1]), ...Array.from({ length: n }, (_, i) => [mix(1, low, (i + 1) / n), 1])].map(([t, x]) => ({ p: inside(tongue(t, x), 0.0046), f: outward(...spot(t, x)) })); let run = 0;
    for (let r = 0; r < 4; r++) for (let i = 1; i + 1 < line.length; i++) line[i] = { p: line[i].p.map((v, k) => (line[i - 1].p[k] + 2 * v + line[i + 1].p[k]) / 4), f: line[i].f };
    bound.skin(line.map((o, i) => { const T = unit(sub(line[min(line.length - 1, i + 1)].p, line[max(0, i - 1)].p)), u0 = unit(cross(T, o.f)), away = sub(o.p, core), u = u0[0] * away[0] + u0[1] * away[1] + u0[2] * away[2] < 0 ? u0.map((v) => -v) : u0; if (i) run += hypot(...sub(o.p, line[i - 1].p)); return Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * TAU, c = cos(a), s = sin(a); return bound.put(add(add(o.p, u, -0.0026 + 0.0046 * sign(c) * abs(c) ** 0.7), o.f, 0.0036 * sign(s) * abs(s) ** 0.7), [run, a * 0.004, 1, 1], 1); }); })); }
  // The wide elastic loop over the top, sewn down in front and behind.
  { const on = (t, off) => { const l = clamp(t), p = sheet(l, 0); return { p: add(p, outward(l, 0), off), n: outward(l, 0) }; }, path = [];
    for (let i = 0; i <= 10; i++) { const t = mix(0.892, 0.985, i / 10); path.push(on(t, plump(t, 0)[0] + (i ? 0.0012 : 0.0002))); }
    const a = path.at(-1), b = on(0.985, -0.0052), rise = TONGUE.getTangentAt(1).toArray(); for (let i = 1; i < 10; i++) { const q = (i / 10) * PI, m = a.p.map((v, k) => (v + b.p[k]) / 2), r = a.p.map((v, k) => v - m[k]); path.push({ p: add(add(m, r, cos(q)), rise, 0.0078 * sin(q)), n: unit(add(unit(r).map((v) => v * cos(q)), rise, sin(q))) }); }
    for (let i = 0; i <= 10; i++) { const t = mix(0.985, 0.86, i / 10), o = on(t, -plump(t, 0)[1] - 0.0014 - 0.0022 * sin((i / 10) * PI)); path.push({ p: o.p, n: o.n.map((v) => -v) }); }
    bound.strip(path, 0.0400, 0.0013); for (let k = bound.lay.length / 4 - path.length * 11; k < bound.lay.length / 4; k++) bound.lay[k * 4 + 2] = 0; }
  // The little loop half way up that keeps it from slipping.
  { const f = (t) => { const p = sheet(t, 0), n = outward(t, 0); return { p: add(p, n, plump(t, 0)[0] + 0.0014 + 0.0030 * sin(clamp((t - 0.385) / 0.075) * PI)), n }; }; const o = flap.shade.length; flap.strip(Array.from({ length: 13 }, (_, i) => f(mix(0.385, 0.460, i / 12))), 0.0072, 0.0010); for (let k = o; k < flap.shade.length; k++) flap.lay.splice(k * 4 + 2, 2, 0, 0); }

  // The laces: flat cotton, up through the leather at each hole, over its edge and across the tongue, then in under the other side.
  const eyes = [1, -1].map((side) => EYES.map(([x, y]) => place(side, x, y))), lips = [1, -1].map((side) => LIPS.map(([x]) => { const s = sAt(side, Z(x)), p = wall(s, 1); return { p, n: facing(s, 0.97) }; }));
  const net = []; for (let i = 0; i <= 90; i++) for (let j = -24; j <= 24; j++) { const l = mix(0.03, 0.75, i / 90), w = j / 24; net.push([l, w, sheet(l, w)]); }
  const nearest = (p) => { let best = 1, at_; for (const [l, w, q] of net) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < best) { best = d; at_ = [l, w]; } } return at_; };
  const skim = (l, w, off) => { const n = outward(l, w); return { p: add(sheet(l, w), n, plump(l, w)[0] + 0.0010 + off), n }; };
  const flat = (list, wide = 0.0068) => { const c = new THREE.CatmullRomCurve3(list.map((o) => new THREE.Vector3(...o.p)), false, 'centripetal'), n = Math.ceil(c.getLength() / 0.0014); lace.strip(Array.from({ length: n + 1 }, (_, i) => { const u = i / n, t = c.getUtoTmapping(u), f = t * (list.length - 1), k = min(f | 0, list.length - 2); return { p: c.getPointAt(u).toArray(), n: unit(list[k].n.map((v, q) => mix(v, list[k + 1].n[q], f - k))) }; }), wide, 0.0016); };
  /** From a hole on one side to under the edge at another place on the other. */
  const strand = (side, i, to, up) => { const a = eyes[side][i], b = lips[side][i], c = lips[1 - side][to], [l0, w0] = nearest(add(b.p, b.n, 0.001)), [l1, w1] = nearest(c.p), S = side ? -1 : 1, list = [{ p: add(a.p, a.n, -0.0018), n: a.n }, { p: add(add(a.p, a.n, 0.0010), unit(sub(b.p, a.p)), 0.0022), n: a.n }, { p: add(b.p.map((v, k) => mix(v, a.p[k], 0.45)), a.n, 0.0016), n: a.n }, { p: add(b.p, b.n, 0.0018), n: b.n }];
    for (let k = 1; k <= 7; k++) { const t = k / 8; list.push(skim(mix(l0, l1, t), mix(w0 * 0.96, w1 * 0.96, t), 0.0004 + 0.0018 * (1 - t) ** 3 + up * sin(PI * t) ** 2)); }
    list.push({ p: add(c.p, [S, 0, 0], 0.0010).map((v, k) => v - c.n[k] * 0.0026), n: c.n }, { p: add(add(c.p, [-S, 0, 0], 0.004), c.n, -0.0032), n: c.n }); flat(list); };
  { const a = eyes[0][0], b = eyes[1][0], la = lips[0][0], lb = lips[1][0], [l0, w0] = nearest(la.p), [l1, w1] = nearest(lb.p); flat([{ p: add(a.p, a.n, -0.0018), n: a.n }, { p: add(a.p, a.n, 0.0014), n: a.n }, { p: add(la.p, la.n, 0.0018), n: la.n }, ...[0.25, 0.5, 0.75].map((t) => skim(mix(l0, l1, t), mix(w0, w1, t) * 0.9, 0.0004)), { p: add(lb.p, lb.n, 0.0018), n: lb.n }, { p: add(b.p, b.n, 0.0014), n: b.n }, { p: add(b.p, b.n, -0.0018), n: b.n }]); }
  for (let i = 0; i < 6; i++) { strand(0, i + (i ? 0 : 1), min(6, i + 1 + (i ? 0 : 1)), 0.0002); strand(1, i + (i ? 0 : 1), min(6, i + 1 + (i ? 0 : 1)), 0.0020); }
  strand(0, 6, 6, 0.0006); strand(1, 6, 6, 0.0024);

  // The zip up the inside, and its slider at the top with the puller hanging.
  { const n = 60, path = Array.from({ length: n + 1 }, (_, i) => { const y = mix(514, 1012, i / n), q = place(-1, zipAt(y), y); return { p: add(q.p, q.n, 0.0002), n: q.n }; }); teeth(steel, path, { pitch: 0.0023, reach: 0.0052 });
    const a = path[2], t = unit(sub(path[0].p, path[4].p)), s = { p: add(a.p, a.n, 0.0010), n: a.n }; slider(steel, s, t, 1.15); const hold = add(add(s.p, a.n, 0.0036), t, 0.0004), h = place(-1, zipAt(560) + 28, 612), end = add(h.p, h.n, 0.0030); puller(steel, hold, add(hold, unit(sub(end, hold)), 0.0225), a.n, 1.25); }

  underneath(foam, under);
  leaf = { from: lining.tongue, wide: C + 1, tall: TT + 1 };
  return { hide, flap, foam, under, lining, bound, lace, steel };
}

const LINE = traced([[140, 1008], [152, 1016], [180, 1032], [230, 1055], [300, 1080], [400, 1103], [500, 1111], [650, 1107], [800, 1095], [1000, 1083], [1145, 1072]]); // the groove between its two bands
const LOW = traced([[140, 1064], [152, 1072], [175, 1085], [200, 1098], [250, 1118], [300, 1133], [350, 1143], [400, 1149], [450, 1152], [1085, 1152], [1120, 1146], [1145, 1132]]); // and where it leaves the floor
/** The sole: a deep band that wraps up over the toe, a groove, and another under it. */
function underneath(foam, under) {
  const Q = Array.from({ length: 420 }, (_, i) => { const s = (i / 420) * long; return { s, ...OUTLINE.at(s) }; }), fold = (o) => min(o.s, long - o.s);
  const out = (o) => 0.0048 + 0.0044 * step(0.140, 0.186, o.z) - 0.0020 * step(-0.030, -0.050, o.z), put = (kit, o, O, y, lay, light) => kit.put([o.x + o.nx * O, y, o.z + o.nz * O], lay, light), zz = (o, more = 0) => o.z + o.nz * (out(o) + more), rows = [];
  // From inside the leather, over a soft lip and down, swelling a little, to the groove.
  for (const [O, dy, light] of [[-0.0045, -0.0010, 0.45], [-0.0012, 0.0002, 0.6]]) rows.push(Q.map((o) => put(foam, o, O, SEAT(o.z) + dy, [fold(o), -0.01, 1, 1], light)));
  const F = 26; for (let j = 0; j <= F; j++) rows.push(Q.map((o) => { const f = j / F, y1 = SEAT(o.z) + 0.0010, y2 = LINE(zz(o, 0.002)), r = 1 - (1 - min(1, f / 0.16)) ** 2, O = mix(out(o) * 0.42, out(o), sqrt(r)) + 0.0026 * f + 0.0010 * sin(PI * f) - 0.0022 * step(0.90, 1, f), y = mix(y1, y2, f); return put(foam, o, O, y, [fold(o), y1 - y, 0, o.z], (f > 0.93 ? 0.5 : 1) * mix(0.8, 1, r)); }));
  rows.push(Q.map((o) => put(foam, o, out(o) - 0.0018, LINE(zz(o, 0.002)) - 0.0006, [fold(o), 0.05, 1, 1], 0.3)));
  const G = 20; for (let j = 0; j <= G; j++) rows.push(Q.map((o) => { const f = j / G, y1 = LINE(zz(o, 0.002)) - 0.0010, y2 = LOW(zz(o, 0.002)) + 0.0010, O = out(o) + 0.0004 + 0.0032 * sin(PI * (0.14 + 0.72 * f)) ** 0.6 - 0.0014 * f - 0.0030 * step(0.80, 1, f); return put(foam, o, O, mix(y1, y2, f), [fold(o), 0.05, 1, 1], j < 1 ? 0.45 : mix(1, 0.75, f)); }));
  foam.skin(rows, { loop: true });
  const row = Q.map((o) => put(under, o, out(o) - 0.0002, LOW(zz(o, 0.002)) + 0.0012, [o.x, o.z, 1, 1], 0.6)), base = Q.map((o) => put(under, o, out(o) - 0.0020, LOW(zz(o, 0.002)), [o.x, o.z, 1, 1], 0.4)); under.skin([row, base], { loop: true });
  // Closed off from side to side.
  const right = [], left = []; Q.forEach((o, i) => (o.x > middle(o.z) ? right : left).push(i)); right.sort((a, b) => Q[a].z - Q[b].z); const get = (k) => under.pos.slice(k * 3, k * 3 + 3), mate = (i) => left.reduce((b, k) => (abs(Q[k].z - Q[i].z) < abs(Q[b].z - Q[i].z) ? k : b), left[0]);
  under.skin(right.filter((_, k) => k % 3 === 0).map((i) => { const a = get(base[i]), b = get(base[mate(i)]); return Array.from({ length: 9 }, (_, q) => { const p = a.map((v, k) => mix(v, b[k], q / 8)); return under.put(p, [p[0], p[2], 1, 1], 0.32); }); }));
}


// --- What it is made of -----------------------------------------------------------------------

const f5 = (v) => v.toFixed(5), dot = ([x, y]) => `vec2(${f5(Z(x))}, ${f5(Y(y))})`, YELLOW = '#fbcb06', GOLD = 'vec3(.965, .597, .002)', THREAD = 'vec3(.900, .660, .110)';
const SKIN = 'float skin(vec2 p, float w) { float near = 1. - smoothstep(.0003, .0011, w); return near * (.00003 * mist(p * 1700.) + .00004 * mist(p * 900.)) + .00016 * mist(p * 210. + 3.) + .00030 * mist(p * 85.); }';
const HIDE = `uniform sampler2D uOne, uTwo; varying float vAcross; float gGold, gSew, gDark, gPale, gHole;
  float on(float d, float w) { return clamp(d / max(w, .00012) + .5, 0., 1.); }
  float dash(float t) { return smoothstep(.43, .36, abs(fract(t / .0032) - .5)); }
  ${SKIN}
  float relief(vec4 l, float w) {
    vec2 q = clamp((vec2(${PX(0).toFixed(3)} - l.z / ${SIZE}, ${PY(0).toFixed(3)} - l.w / ${SIZE}) - vec2(${AREA[0]}., ${AREA[1]}.)) / vec2(${AREA[2]}., ${AREA[3]}.), .003, .997); q.y = (q.y + (vAcross > 0. ? 0. : 1.)) * .5; float ax = abs(vAcross);
    vec4 a = texture2D(uOne, q), b = texture2D(uTwo, q); float arch = a.r, panel = a.g, cut = 1. - smoothstep(.0004, .0012, w), h = skin(l.xy, w), A = on(arch, w), B = on(panel, w) * (1. - A);
    gGold = max(A, B); gSew = 0.; gDark = 0.; gHole = 0.;
    h += .0012 * smoothstep(-.0004, .0006, arch) + .0007 * smoothstep(-.0004, .0005, panel) * (1. - A) + .0010 * smoothstep(-.0004, .0006, a.b); // each lies on the one before
    gPale = max(line(arch + .0003, .0003, w) * (1. - B), line(panel + .0003, .0003, w) * (1. - A));
    // Stitches: inside the edge of the arches and of the piece over the toe, and in rows of their own.
    float s = line(arch - .0019, .00028, w) * dash(b.b); s = max(s, line(a.b - .0020, .00028, w) * dash(ax + l.w) * step(l.w, ${f5(Y(850))})); s = max(s, line(b.r, .00030, w) * dash(b.a) * (1. - gGold)); { float f = (l.z - .0865) / .0135; s = max(s, line(ax - mix(.0212, .0158, f) - .0030, .00030, w) * dash(l.z * 1.1) * step(.0868, l.z) * step(0., a.b)); } // beside the opening, where the drawing is too foreshortened
    s = max(s, line(panel - .0018, .00026, w) * dash(l.w) * (1. - A) * step(${f5(Y(745))}, l.w)); gSew = s;
    // The seams between the rolls.
    { float c = ${PY(0).toFixed(3)} - l.w / ${SIZE} + .30 * (${(PX(0) - 1120).toFixed(3)} - l.z / ${SIZE}), d = 1.; ${ROLLS.slice(1).map((r) => `d = min(d, abs(c - ${r}.) * ${f5(SIZE * 0.958)});`).join(' ')} a.a = d; }
    h -= .0016 * exp(-pow(a.a / .0016, 2.)) * B; gLine = max(gLine, .55 * exp(-pow(a.a / .0009, 2.)) * B); gSew = max(gSew, line(a.a, .00034, w) * dash(l.z) * B);
    // The tape of the zip, let in.
    float tape = on(.0064 - b.g, w); h -= .0016 * smoothstep(.0072, .0060, b.g); gDark = tape; gGold *= 1. - tape; gPale *= 1. - tape; gSew *= 1. - smoothstep(.0085, .0072, b.g); gSew = max(gSew, line(b.g - .0086, .00026, w) * dash(l.w));
    // The holes for the laces.
    float e = 1.; vec2 p = l.zw; ${EYES.map((o) => `e = min(e, length(p - ${dot(o)}));`).join(' ')} gHole = max(gHole, on(.0021 - e, w)); h -= .0010 * smoothstep(.0030, .0018, e);
    // A piece let in before the laces, and small holes over the toe.
    if (l.z > ${f5(Z(520))}) { vec2 r = vec2(ax - .0215, l.z - ${f5(Z(446))} + .0075 + .010 * ax); float d = length(max(r, 0.)) + min(max(r.x, r.y), 0.) - .0075; d = -d; float in_ = 1. - smoothstep(-.0003, .0003, a.b); h += .0010 * smoothstep(-.0004, .0006, d) * in_; gPale = max(gPale, line(d + .0003, .0003, w) * in_); gLine = max(gLine, .5 * line(d - .0020, .00026, w) * dash(l.z + vAcross) * in_);
      vec2 g = vec2(vAcross / .0100, (l.z - ${f5(Z(400))}) / .0088); float row = floor(g.y); g.x += .5 * mod(row, 2.); vec2 c = (fract(g) - .5) * vec2(.0100, .0088); float o = on(.00058 - length(c), w) * step(0., row) * step(row, 3.) * step(ax, .0290 - .0022 * row); gLine = max(gLine, .9 * o); h -= .0005 * o; }
    return h;
  }`;
const PAINT = `diffuseColor.rgb = mix(diffuseColor.rgb, ${GOLD}, gGold); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .58, .56), gPale * .6); diffuseColor.rgb = mix(diffuseColor.rgb, mix(${THREAD}, vec3(.62, .40, .01), gGold), gSew); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), max(gDark, gHole));`;
const FLAP = `float dash(float t) { return smoothstep(.43, .36, abs(fract(t / .0030) - .5)); }
  ${SKIN}
  float relief(vec4 l, float w) {
    float h = skin(l.xy, w); if (l.z <= 0.) return h;
    float seam = min(abs(l.y - .2040), 1.), low = abs(l.y - .1925), t = line(low, .00030, w) * dash(l.x); h -= .0008 * exp(-pow(low / .0011, 2.)); t = max(t, line(seam, .00028, w) * dash(l.x)); h -= .0006 * exp(-pow(seam / .0010, 2.));
    vec2 r = abs(vec2(l.x, l.y - .1720)) - vec2(.0140, .0155); float d = max(r.x, r.y); t = max(t, line(d + .0006, .00028, w) * dash(l.x + l.y)); h += .0014 * smoothstep(.0002, -.0080, r.x) * smoothstep(.0002, -.0080, r.y) - .0004 * exp(-pow(d / .0009, 2.)); // a padded square
    gLine = max(gLine, .8 * t); return h;
  }`;
/** The leather of the sides, which knows the drawing. */
const leather = () => {
  const mat = material({ relief: HIDE, rub: 0, roughness: 0.44, specularIntensity: 0.55 }), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s); const [a, b] = (art ||= drawing()); Object.assign(s.uniforms, { uOne: { value: a }, uTwo: { value: b } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcross; varying float vAcross;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = aAcross;');
    s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= 1. - .62', `${PAINT}\ndiffuseColor.rgb *= 1. - .62`);
  };
  return mat;
};
const MADE = {
  hide: leather,
  flap: () => material({ relief: FLAP, rub: 0, roughness: 0.44, specularIntensity: 0.55 }),
  foam: () => material({ color: YELLOW, roughness: 0.58, specularIntensity: 0.45, rub: 0, // a row of long stitches let in round the toe and the sides
    relief: `float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0009, w), h = near * .00003 * mist(l.xy * 1300.); if (l.z < .5) { float d = l.y - .0052, s = smoothstep(.46, .40, abs(fract(l.x / .0078) - .5)) * step(${f5(Z(830))}, l.w); h -= .0007 * exp(-pow(d / .0007, 2.)) * step(${f5(Z(830))}, l.w); gLine = max(gLine, .62 * line(d, .00040, w) * s); } return h; }` }),
  under: () => material({ color: '#8d780c', roughness: 0.85, specularIntensity: 0.3, grain: 0.00010, rub: 0 }),
  lining: () => material({ color: YELLOW, roughness: 0.62, specularIntensity: 0.4, grain: 0.00004, rub: 0 }),
  bound: () => material({ color: YELLOW, roughness: 0.80, specularIntensity: 0.25, rub: 0, // ribbed tape, and close-woven elastic
    relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0003, .0010, w), r = sin((l.z > .5 ? l.x * 3900. : l.y * 5200.)); gLine = max(gLine, .34 * near * (.5 - .5 * r) * (l.z > .5 ? 1. : .6)); return near * r * (l.z > .5 ? .00022 : .00008); }' }),
  lace: () => material({ color: '#ffe068', roughness: 0.92, specularIntensity: 0.2, rub: 0, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0008, w), r = sin((l.x + abs(l.y) * .9) * 4200.) * sin(l.y * 5200.); gLine = max(gLine, .05 * near * (.5 - .5 * r)); return .00007 * near * r; }' }),
  steel: () => material({ color: '#dcdcda', roughness: 0.28, metalness: 0.92, envMapIntensity: 1.5, grain: 0.000006, rub: 0, relief: 'float relief(vec4 l, float w) { return .00001 * mist(l.xy * 700.); }' }),
};

let leaf; // which points of the lining are the back of the tongue, in rows
/** Where a point of the tongue goes with denim behind it: pushed forward above the laces, and opened out flatter, so that its edges don't cut into the cloth. */
const pushed = (() => {
  const wide = Array.from({ length: 41 }, (_, i) => { const l = mix(0.45, 1, i / 40); return [TONGUE.getPointAt(l).y, BROAD(l)]; });
  return ([x, y, z]) => { const s = step(0.120, 0.150, y); if (!s) return z; let i = 0; while (i < 40 && wide[i][0] < y) i++; return z + 0.015 * step(0.118, 0.200, y) + s * 0.0135 * min(1.1, abs(x - spine(z)) / wide[i][1]) ** 2.2; };
})();

export class HighTops extends Pair {
  /** The colour chosen is the leather, on the sides and the tongue alike. The rest stays yellow. */
  constructor(figure) { super(figure, { make, made: MADE, deep: DEEP, ball: 0.088, inside: () => 0.040, tint: (m, c) => { dye(m, c, 0.3); dye(this.parts[1].mesh.material, c, 0.3); } }); this.tucked = false; }

  build() { super.build(); this.plain = this.parts.map(({ own, nor }) => ({ own, nor })); this.stand(); }
  /** With skinny jeans the tongue stands in front of the denim, and the rest of the leg falls over the shoe. */
  tuck(on) { if (on === this.tucked) return; this.tucked = on; if (this.parts.length) { this.stand(); this.fit(); this.figure.redraw(); } }
  stand() {
    this.parts.forEach((p, i) => {
      Object.assign(p, this.plain[i]); const from = p.name === 'lining' ? leaf.from : 0; if (!this.tucked || !/flap|bound|lining/.test(p.name)) return;
      const index = p.mesh.geometry.index.array; p.own = p.own.slice(); for (let k = from; k < p.n; k++) p.own[k * 3 + 2] = pushed(this.plain[i].own.subarray(k * 3, k * 3 + 3));
      p.nor = vertexNormals(p.own, index.subarray(0, index.length / 2), new Float32Array(p.n * 3));
    });
  }
  /** Then the cloth goes by the sides and the sole alone. */
  outside() { return this.parts.filter((p) => !this.tucked || /hide|foam/.test(p.name)).map((p) => p.stood); }
  /** Nor may they hold the denim off the front of the shin, where it goes down inside. */
  spare(P, N, out) { if (!this.tucked) return; const c = cos(this.turn), s = sin(this.turn); for (let v = 0; v < out.length; v++) if (out[v]) out[v] *= 1 - step(0.50, 0.85, N[v * 3 + 2] * c + N[v * 3] * s * sign(P[v * 3])) * step(0.085, 0.105, P[v * 3 + 1] / this.k); }
  /** The back of the tongue as it is now, which the denim has to stay behind: points, and the way out towards the leg. */
  gate() {
    if (!this.tucked) return null; const { mesh, n } = this.parts.find((p) => p.name === 'lining'), { position: { array: A }, normal: { array: B } } = mesh.geometry.attributes, p = [], q = [];
    for (let j = 40; j < leaf.tall; j += 3) for (let i = 0; i < leaf.wide; i += 3) for (const side of [0, n]) { const o = (leaf.from + j * leaf.wide + i + side) * 3; p.push(A[o], A[o + 1], A[o + 2]); q.push(B[o], B[o + 1], B[o + 2]); }
    return { p: Float32Array.from(p), n: Float32Array.from(q), cut: { tuck: 0.144 * this.k, turn: this.turn + 0.28 } };
  }
}
