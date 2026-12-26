// Her zip trainers, after four of the owner's photos: grained black leather, five zips up each side whose pullers hold the laces,
// another zip along the top of the tongue, a purple-lined tab at the heel, and a deep sole that rises and falls in waves. The block
// at the heel is left plain, with no maker's name.
// Everything seen from the side was traced from one photo, so shapes are given as they lie there: the toe at 60, the heel at 811
// and the floor at 1124. js/shoes.js puts them on her feet.
import * as THREE from 'three';
import { Kit, Pair, outline, widths, material, sin, cos, abs, min, max, hypot, sqrt, exp, PI, TAU, sign, clamp, mix, step, add, sub, cross, unit } from './shoes.js';

const DEEP = 0.0420, SIZE = 0.00036; // how thick the sole is under her foot, and what one step across the photo is in metres
const Z = (px) => (772 - px) * SIZE - 0.051, Y = (py) => (1124 - py) * SIZE - DEEP;
/** A value that changes smoothly along the shoe, from its size at a few places. Worked out once, as it is asked for a great many times. */
export const along = (list, soft = 0.0025) => { const at = (z) => { let i = 0; while (i < list.length - 2 && z > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, clamp((z - a) / (b - a))); }; const a = list[0][0] - 5 * soft, n = 2400, d = (list.at(-1)[0] + 5 * soft - a) / n, table = Float64Array.from({ length: n + 1 }, (_, i) => { let sum = 0; for (let k = -4; k <= 4; k++) sum += at(a + i * d + k * soft); return sum / 9; }); return (z) => { const f = clamp((z - a) / d, 0, n - 0.001), i = f | 0; return table[i] + (table[i + 1] - table[i]) * (f - i); }; };
const traced = (list, soft) => along(list.map(([x, y]) => [Z(x), Y(y)]).sort((a, b) => a[0] - b[0]), soft);

const OUTLINE = outline([[0.000, -0.0510], [0.024, -0.0445], [0.0360, -0.024], [0.0425, 0.008], [0.0475, 0.040], [0.0505, 0.072], [0.0520, 0.104], [0.0515, 0.132], [0.0465, 0.160], [0.029, 0.1815], [-0.002, 0.1900], [-0.031, 0.1805], [-0.0485, 0.154], [-0.0510, 0.120], [-0.0508, 0.078], [-0.0485, 0.040], [-0.0445, 0.004], [-0.0370, -0.024], [-0.024, -0.0445]]);
const { long } = OUTLINE, WIDE = widths(OUTLINE), middle = (z) => { const [a, b] = WIDE(clamp(z, WIDE.heel + 0.002, WIDE.toe - 0.012)); return (a + b) / 2; };
const LEAN = along([[0.080, -0.0065], [0.100, -0.0055], [0.122, -0.0030], [0.148, 0]]), spine = (z) => middle(z) + LEAN(z); // the top of her foot lies nearer the inside


// --- The upper --------------------------------------------------------------------------

const SEAT = traced([[102, 966], [109, 968], [138, 976], [168, 980], [197, 987], [226, 998], [256, 1009], [282, 1013], [309, 1010], [338, 998], [368, 989], [400, 986], [440, 991], [479, 999], [499, 999], [520, 993], [552, 980], [585, 970], [611, 965], [655, 962], [773, 962]]); // where it goes into the sole
const EDGE = traced([[774, 796], [735, 796], [717, 798], [699, 805], [685, 821], [655, 836], [626, 839], [596, 833], [567, 816], [552, 808], [530, 793], [508, 783], [490, 783], [464, 796], [440, 809], [418, 819], [397, 828], [368, 840], [332, 856], [306, 867], [285, 875], [262, 885], [218, 900], [190, 905], [153, 911]]); // round the collar, then down beside the laces to where the sides meet
const COLLAR = traced([[800, 851], [755, 851], [743, 847], [714, 861], [685, 874], [655, 881], [626, 883], [596, 880], [582, 873], [560, 862]]); // the lower edge of its padding
const INNER = along([[-0.051, 0.0115], [-0.040, 0.0085], [-0.020, 0.0035], [0.000, 0.0018], [0.040, 0.0030]]), OUTSIDE = along([[-0.051, 0.0115], [-0.040, 0.0115], [-0.020, 0.0115], [0.010, 0.0105], [0.040, 0.0080]]); // how far in that is, on the inside of her foot and the outside
const GAP = along([[0.030, 0.0390], [0.050, 0.0375], [0.070, 0.0330], [0.090, 0.0275], [0.110, 0.0220], [0.122, 0.0172], [0.130, 0.0128], [0.137, 0.0055], [0.141, 0]], 0.0012); // half the opening for the laces: a wide V, as in the photo from above
const ROUND = along([[-0.05, 38], [0.03, 36], [0.07, 55], [0.12, 78], [0.146, 90], [0.21, 90]]); // how far over the side has turned at its top, in degrees
/** The side of the shoe, `s` along the outline and `v` up from the sole. At the front the two sides meet along the middle. */
function wall(s, v) {
  const p = OUTLINE.at(s), t = step(0.018, 0.048, p.z), back = max(0, p.z - 0.136), zq = p.z - 0.0340 * (back / 0.054) ** 1.5, side = p.x - middle(p.z) >= 0 ? 1 : -1, r = mix(INNER(p.z), OUTSIDE(p.z), step(-0.014, 0.014, p.x));
  const qx = mix(p.x - p.nx * r, spine(zq) + side * GAP(p.z), t), qz = mix(p.z - p.nz * r, zq, t), qy = EDGE(back ? zq : p.z), y0 = SEAT(p.z) - 0.0035, T = (ROUND(p.z) * PI) / 180, a = v * T, boxy = mix(1, 0.72, step(0.110, 0.180, p.z));
  const h = (1 - cos(a)) / (1 - cos(T)), u = (sin(a) / sin(T)) ** boxy, y = mix(y0, qy, u), low = COLLAR(p.z), pad = 0.0030 * sin(PI * clamp((y - low) / (qy - low + 0.002))) ** 0.8 * step(Z(552), Z(585), p.z);
  const full = 0.0036 * sin(PI * min(1, v * 1.5)) * step(0.010, 0.040, p.z) * step(0.175, 0.130, p.z) + pad;
  return [mix(p.x, qx, h) + p.nx * full, y, mix(p.z, qz, h) + p.nz * full];
}
const facing = (s, v) => { const e = 0.0008, w = 0.01, n = unit(cross(sub(wall(s + e, v), wall(s - e, v)), sub(wall(s, min(1, v + w)), wall(s, max(0, v - w))))), o = OUTLINE.at(s); return n[0] * o.nx + n[2] * o.nz + n[1] * 0.8 < 0 ? n.map((q) => -q) : n; };
/** Where a place in the photo is on the shoe, on the outside (1) or the inside (-1): the point, and the way the leather faces. */
const spots = [1, -1].map((side) => { const list = []; for (let k = 0; k <= 600; k++) { const s = (side * k * long) / 1200; list.push([OUTLINE.at(s).z, s]); } return list; });
function place(side, px, py) {
  const list = spots[side > 0 ? 0 : 1], z = Z(px), y = Y(py); let look = z, s = 0, v = 0;
  for (let k = 0; k < 5; k++) { let i = 0; while (i < 598 && list[i + 1][0] < look) i++; const [a, b] = [list[i], list[i + 1]]; s = mix(a[1], b[1], clamp((look - a[0]) / (b[0] - a[0] || 1))); let lo = 0, hi = 1; for (let q = 0; q < 14; q++) { v = (lo + hi) / 2; if (wall(s, v)[1] < y) lo = v; else hi = v; } look += z - wall(s, v)[2]; }
  return { p: wall(s, v), n: facing(s, v), s, v };
}
// The guard round the toe, from in front of the laces to under the arch: the height of its top edge. At its front that turns up, and so crosses the toe.
const GUARD = traced([[540, 1100], [528, 1015], [521, 995], [511, 976], [496, 949], [479, 927], [458, 916], [440, 913], [403, 916], [373, 919], [300, 923], [241, 927], [203, 928], [182, 927], [160, 922], [150, 917], [144, 909], [140, 890], [138, 860]], 0.0012);
// Each zip: where its slider is, and where its teeth run down to.
const ZIPS = [[[301, 899], [312, 928]], [[350, 883], [375, 928]], [[396, 861], [431, 922]], [[441, 838], [552, 987]], [[487, 813], [607, 972]]];

// The tongue, up the middle from where the sides meet, then clear of the shoe.
const TONGUE = new THREE.CatmullRomCurve3([[0.151, 0.0340], [0.1394, 0.0395], [0.1258, 0.0475], [0.1122, 0.0555], [0.0986, 0.0630], [0.0877, 0.0690], [0.0752, 0.0795], [0.0688, 0.0900], [0.0652, 0.1020], [0.0638, 0.1145]].map(([z, y]) => new THREE.Vector3(0, y, z)));
const BROAD = along([[0, 0.015], [0.2, 0.0250], [0.45, 0.0320], [0.75, 0.0365], [1, 0.0370]], 0.01);
// It is one smooth sheet: `low` is how far up it, and `w` how far across (1 is the edge where it is broadest). It curls round in the direction it faces away from, less and less towards the top, which is nearly flat.
const sheet = (low, w) => { const p = TONGUE.getPoint(low), q = TONGUE.getTangent(low), drop = 0.0160 * abs(w) ** 2.3 * (1 - 0.6 * step(0.7, 0.98, low)); return [spine(p.z) + w * BROAD(low), p.y - drop * abs(q.z), p.z - drop * abs(q.y) * 0.8]; };
// Its outline is laid on that, with the top corners rounded off, so the curl never folds over at the rim.
const spot = (t, x) => [max(0, t * (1 - 0.035 * abs(x) ** 6 * step(0.6, 1, t))), x * (0.78 + 0.22 * sqrt(1 - (1 - clamp((1 - t) / 0.10)) ** 2.2))];
const tongue = (t, x) => sheet(...spot(t, x));
const outward = (l, w) => { const n = unit(cross(sub(sheet(min(1, l + 0.01), w), sheet(max(0, l - 0.01), w)), sub(sheet(l, w + 0.02), sheet(l, w - 0.02)))); return n[1] + n[2] < 0 ? n.map((v) => -v) : n; }; // up and forwards, as it stands nearly upright at the top
const upright = (t, x) => outward(...spot(t, x));
// It is a thick cushion: how far its front and its back stand off that sheet. Both are flat where it goes in under the laces, and plump above.
const plump = (t, x) => { const d = min(1 - abs(x), (1 - t) * 5), fat = sqrt(1 - (1 - clamp(d / 0.30)) ** 2), lip = 0.0024 * step(0.5, 0.7, t); return [lip + fat * mix(0.0012, 0.0066, step(0.58, 0.84, t)), lip + fat * 0.0030 * step(0.55, 0.8, t)]; };


// --- The sole ---------------------------------------------------------------------------

const ROLL = traced([[80, 978], [109, 986], [168, 1001], [197, 1008], [226, 1018], [256, 1028], [282, 1031], [306, 1028], [332, 1020], [368, 1008], [403, 1005], [440, 1010], [479, 1018], [499, 1020], [523, 1014], [552, 1000], [585, 988], [626, 981], [685, 981], [785, 982]]); // under the thick rolled edge
const TREAD = traced([[70, 1026], [109, 1039], [138, 1049], [168, 1062], [197, 1074], [221, 1082], [241, 1085], [262, 1080], [285, 1070], [309, 1063], [338, 1060], [368, 1064], [397, 1073], [430, 1079], [441, 1079], [461, 1071], [479, 1058], [499, 1046], [508, 1045], [523, 1048], [546, 1058], [573, 1068], [596, 1072], [626, 1066], [655, 1049], [685, 1040], [743, 1036], [800, 1032]], 0.0016); // where the grey rubber starts
const LOW = traced([[58, 1068], [68, 1074], [100, 1085], [135, 1098], [165, 1109], [197, 1118], [240, 1123], [344, 1124], [458, 1124], [460, 1122], [464, 1104], [473, 1096], [493, 1086], [514, 1083], [538, 1087], [561, 1098], [568, 1105], [572, 1122], [574, 1124], [690, 1124], [740, 1119], [775, 1111], [797, 1098], [811, 1084]], 0.0007); // and where it ends
const HOLLOW = [ // let into the side between those waves
  [[320, 1044], [345, 1033], [375, 1022], [410, 1019], [445, 1025], [476, 1039], [458, 1052], [430, 1061], [400, 1061], [360, 1051]],
  [[538, 1036], [562, 1019], [595, 1003], [640, 996], [700, 996], [752, 1011], [700, 1013], [665, 1022], [632, 1041], [604, 1053], [575, 1051]],
  [[40, 996], [86, 1000], [128, 1011], [158, 1022], [184, 1040], [160, 1038], [128, 1029], [86, 1014], [40, 1008]],
];
const PLATE = [[[20, 982], [86, 987], [125, 995], [165, 1005], [212, 1024], [250, 1048], [245, 1068], [205, 1068], [150, 1046], [86, 1024], [20, 1010]]]; // a panel laid over the toe
/** How far inside one of some shapes a place is, in steps of the photo. */
export const within = (shapes, x, y) => { let most = -99; for (const P of shapes) { let best = 1e9, inside = false; for (let q = 0; q < P.length; q++) { const a = P[q], b = P[(q + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey)); const dx = x - a[0] - ex * t, dy = y - a[1] - ey * t; best = min(best, dx * dx + dy * dy); if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / ey) * ex) inside = !inside; } best = sqrt(best); most = max(most, inside ? best : -best); } return most; };
const round = (P) => { for (let k = 0; k < 2; k++) P = P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[mix(a[0], b[0], 0.25), mix(a[1], b[1], 0.25)], [mix(a[0], b[0], 0.75), mix(a[1], b[1], 0.75)]]; }); return P; };


// --- Metal ------------------------------------------------------------------------------

const oval = (a, b, n = 20, square = 1) => Array.from({ length: n }, (_, i) => { const q = (i / n) * TAU, c = cos(q), s = sin(q); return [a * sign(c) * abs(c) ** square, b * sign(s) * abs(s) ** square]; });
/** A small flat piece with its edges taken off, `poly` drawn on `u` and `v` about `o`, standing up along `n`. `hole` cuts one of as many corners out of it. */
function slab(kit, o, u, v, n, poly, thick, { bevel = 0.00025, hole = null } = {}) {
  const w = cross(u, v); if (w[0] * n[0] + w[1] * n[1] + w[2] * n[2] < 0) { poly = [...poly].reverse(); hole &&= [...hole].reverse(); } // or it faces inwards, and lies in its own shadow
  const at = ([a, b], h) => add(add(add(o, u, a), v, b), n, h), put = (p) => kit.put(p, [p[0] + p[2], p[1], 0, 1]);
  const mid = poly.reduce((m, p) => [m[0] + p[0] / poly.length, m[1] + p[1] / poly.length], [0, 0]), draw = (P, k) => P.map(([a, b]) => { const r = hypot(a - mid[0], b - mid[1]) || 1; return [a - ((a - mid[0]) / r) * k, b - ((b - mid[1]) / r) * k]; });
  const row = (P, h) => P.map((p) => put(at(p, h))), small = draw(poly, bevel), join = (a, b) => kit.skin([a, b], { loop: true });
  join(row(poly, 0), row(poly, thick - bevel)); join(row(poly, thick - bevel), row(small, thick));
  if (hole) { join(row(small, thick), row(hole, thick)); join(row(hole, thick), row(hole, 0)); join(row(hole, 0), row(poly, 0)); } else for (const h of [thick, 0]) { const c = put(at(mid, h)), r = row(h ? small : poly, h); r.forEach((a, i) => { const b = r[(i + 1) % r.length]; kit.idx.push(c, ...(h ? [a, b] : [b, a])); }); }
}
const block = (kit, o, u, v, n, a, b, h, bevel = 0.0002) => slab(kit, o, u, v, n, [[-a, -b], [a, -b], [a, b], [-a, b]], h, { bevel });
/** The teeth of a zip along a path of { p, n }: two rows that lock together. */
export function teeth(kit, path, { pitch = 0.0019, reach = 0.0023 } = {}) {
  const run = [0]; for (let i = 1; i < path.length; i++) run.push(run[i - 1] + hypot(...sub(path[i].p, path[i - 1].p)));
  const at = (d) => { let i = 0; while (i < path.length - 2 && run[i + 1] < d) i++; const t = clamp((d - run[i]) / (run[i + 1] - run[i] || 1)), a = path[i], b = path[i + 1]; return { p: a.p.map((v, k) => mix(v, b.p[k], t)), n: unit(a.n.map((v, k) => mix(v, b.n[k], t))), t: unit(sub(b.p, a.p)) }; };
  for (let k = 0, d = pitch / 2; d < run.at(-1); k++, d += pitch / 2) { const { p, n, t } = at(d), w = k % 2 ? 1 : -1, across = unit(cross(n, t)); block(kit, add(p, across, w * reach * 0.42), across, t, unit(cross(t, across)).map((v, i, a) => (a[0] * n[0] + a[1] * n[1] + a[2] * n[2] < 0 ? -v : v)), reach / 2, 0.00042, 0.0011, 0.00018); }
}
/** The slider: a plate with broad shoulders and a bridge over it, for the puller to hang from. `t` is the way it pulls. */
export function slider(kit, { p, n }, t, k = 1) {
  const a = unit(cross(n, t)), m = (list) => list.map(([x, y]) => [x * k, y * k]);
  slab(kit, p, a, t, n, m([[-0.0024, -0.0050], [0.0024, -0.0050], [0.0032, -0.0030], [0.0033, -0.0006], [0.0044, 0.0006], [0.0046, 0.0030], [0.0036, 0.0046], [0.0014, 0.0044], [-0.0014, 0.0044], [-0.0036, 0.0046], [-0.0046, 0.0030], [-0.0044, 0.0006], [-0.0033, -0.0006], [-0.0032, -0.0030]]), 0.0024 * k, { bevel: 0.0005 * k });
  slab(kit, add(add(p, n, 0.0022 * k), t, -0.0026 * k), a, t, n, m(oval(0.0019, 0.0013, 16, 0.5)), 0.0008 * k);
  slab(kit, add(add(p, n, 0.0023 * k), t, 0.0010 * k), a, t, n, m(oval(0.0011, 0.0031, 16, 0.5)), 0.0021 * k, { bevel: 0.0005 * k });
}
/** The puller, from `a` to `b`, with a slot at the far end for the lace. */
export function puller(kit, a, b, n, k = 1) {
  const t = unit(sub(b, a)), u = unit(cross(n, t)), up = unit(cross(t, u)), l = hypot(...sub(b, a)), w = 0.0033 * k, end = 0.0062 * k, ring = (x, y0, y1) => [[-x, y0], [0, y0], [x, y0], [x, (y0 + y1) / 2], [x, y1], [0, y1], [-x, y1], [-x, (y0 + y1) / 2]];
  slab(kit, a, u, t, up, ring(w, l - end, l), 0.0011 * k, { bevel: 0.0001, hole: ring(w - 0.0011 * k, l - end + 0.0008 * k, l - 0.0012 * k) }); block(kit, add(a, t, (l - end + 0.0045 * k) / 2), u, t, up, w, (l - end - 0.0045 * k) / 2, 0.0011 * k);
  for (const s of [-1, 1]) block(kit, add(add(a, t, 0.0022 * k), u, s * (w - 0.0007 * k)), u, t, up, 0.0007 * k, 0.0026 * k, 0.0011 * k); // two arms, either side of the bridge
}


// --- Making it ------------------------------------------------------------------------------

function make() {
  const hide = new Kit(), purple = new Kit(), foam = new Kit(), tread = new Kit(), steel = new Kit(), lace = new Kit(), smooth = new Kit();
  const N = 640, M = 40, at = (i) => ((i % N) / N) * long, P = Array.from({ length: N }, (_, i) => OUTLINE.at(at(i))), fold = (i) => min(at(i), long - at(i)); // measured from the back of the heel both ways, so no seam shows there
  // The sides, all in one piece, turned in along the top. `lay` is along, up, and where it is in the photo, for the slots and seams.
  const high = Array(N).fill(0), rows = [], V = (j) => 1 - (1 - min(1, j / M)) ** 1.15;
  for (let j = 0; j <= M + 3; j++) rows.push(P.map((o, i) => {
    let p = wall(at(i), V(j)); if (j && j <= M) high[i] += hypot(...sub(p, wall(at(i), V(j - 1))));
    const turn = max(0, j - M); if (turn && GAP(p[2]) > 0.0004) { const front = step(0.02, 0.045, o.z), in_ = [-sign(p[0] - spine(p[2])) * front - o.nx * (1 - front), 0, -o.nz * (1 - front)]; p = add(add(p, in_, [0.0008, 0.0016, 0.0018][turn - 1] * step(0, 0.004, GAP(p[2]))), [0, 1, 0], [0.0002, -0.0008, -0.0040][turn - 1] * step(0, 0.004, GAP(p[2]))); }
    return hide.put(p, [fold(i), high[i], p[2], p[1]], mix(0.6, 1, step(0, 0.12, j / M)) * (turn > 1 ? 0.55 : 1));
  }));
  // Over the front the grain is laid from above, or it draws together where the two sides meet.
  { const ref = [1, -1].map((side) => { let best = 0; for (let i = 0; i < N; i++) if ((P[i].x > middle(P[i].z)) === side > 0 && abs(P[i].z - 0.105) < abs(P[best].z - 0.105)) best = i; const p = wall(at(best), 1); return [fold(best) - 0.105, high[best] + abs(p[0] - spine(p[2]))]; });
    for (const row of rows) for (const k of row) { const [x, , z] = hide.pos.slice(k * 3, k * 3 + 3), b = step(0.095, 0.115, z), [c, h] = ref[x > spine(z) ? 0 : 1]; if (b) { hide.lay[k * 4] = mix(hide.lay[k * 4], z + c, b); hide.lay[k * 4 + 1] = mix(hide.lay[k * 4 + 1], h - abs(x - spine(z)), b); } } }
  hide.skin(rows, { loop: true, flip: true });
  // How high the shoe is above each place, for whatever lies over it.
  const G = 0.0015, top = new Map(), key = (x, z) => Math.round(x / G) * 1000 + Math.round(z / G), mark = (p) => { const k = key(p[0], p[2]); if (!(top.get(k) >= p[1])) top.set(k, p[1]); };
  for (let i = 0; i < N; i++) if (P[i].z > 0.03) for (let j = 40; j <= 100; j++) mark(wall(at(i), j / 100));
  const over = (x, z, map = top) => { let y = 0, sum = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const h = map.get(key(x + a * G, z + b * G)); if (h === undefined) continue; const w = exp(-(a * a + b * b) / 3); y += h * w; sum += w; } return sum ? y / sum : 0; };
  const shell = new Map(top); // just the two sides, before the tongue

  // The lining of the collar, thick and soft, over the edge and down inside.
  const rim = []; for (let i = 0; i < N; i++) if (P[i].z < 0.040) rim.push(i); const first = rim.findIndex((v, k) => k && v - rim[k - 1] > 1), order = first < 0 ? rim : [...rim.slice(first), ...rim.slice(0, first)];
  smooth.skin(Array.from({ length: 17 }, (_, j) => order.map((i) => {
    const a = (j / 8) * PI, o = P[i], thick = 0.0042 * step(0.041, 0.020, o.z) + 0.0008, e = wall(at(i), 1), v = clamp((j - 8) / 8), q = wall(at(i), 1 - v * 0.9);
    return smooth.put(j <= 8 ? add(add(e, [-o.nx, 0, -o.nz], (1 - cos(a)) * 0.75 * thick), [0, 1, 0], sin(a) * thick * 0.75 - 0.0004) : [q[0] - o.nx * thick * 1.5, q[1] - 0.0004, q[2] - o.nz * thick * 1.5], [at(i), j * 0.003, 1, 1], mix(1, 0.30, v));
  })));

  // The guard round the toe: its own piece of leather, laid over the sides, with a rolled and stitched edge.
  const edge = P.map((_, i) => { const under = (v) => { const p = wall(at(i), v); return p[1] < GUARD(p[2]); }; if (!under(0.02)) return 0; let v = 0.02; while (v < 1 && under(v)) v += 0.02; let a = v - 0.02, b = v; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (under(m)) a = m; else b = m; } return a; });
  const run = []; for (let i = 0; i < N; i++) if (edge[i] > 0) run.push(i);
  const DOWN = 22, drop = run.map(() => 0), was = []; hide.skin(Array.from({ length: DOWN + 4 }, (_, j) => run.map((i, k) => {
    const v = edge[i] * (1 - max(0, j - 3) / DOWN) ** 1.25, p = wall(at(i), v), n = facing(at(i), v), lift = j < 4 ? [-0.0004, 0.0008, 0.0014, 0.0016][j] : 0.0016, down = facing(at(i), v), o = OUTLINE.at(at(i)), T = unit(sub(wall(at(i) + 0.001, edge[i]), wall(at(i) - 0.001, edge[i]))), away = unit(cross(n, T)), slide = j < 3 ? [0.0004, 0.0004, 0.0001][j] : 0;
    const q = add(add(p, n, lift), away[1] < 0 ? away.map((c) => -c) : away, slide); if (j) drop[k] += hypot(...sub(q, was[k])); was[k] = q; return hide.put(q, [at(i), drop[k], drop[k], 0.5], j ? 1 : 0.6);
  })));

  // The tongue: grained leather outside, padded, with a leaf behind it and a zip along the top between the two.
  const TT = 76, C = 30, face = [], lining = [];
  for (let j = 0; j <= TT; j++) { const t = j / TT, a = [], b = []; for (let i = 0; i <= C; i++) {
    const x = sin((((i / C) * 2 - 1) * PI) / 2), p = tongue(t, x), past = abs(p[0] - spine(p[2])) - GAP(p[2]), cover = p[2] > 0.054 ? over(p[0], p[2], shell) : 0; if (cover) p[1] = mix(p[1], min(p[1], cover - 0.0026 - 0.9 * max(0, past)), step(-0.0015, 0.0010, past) * step(0.054, 0.062, p[2]) * (1 - step(0.64, 0.76, t))); // it goes in under the sides
    const up = upright(t, x), [front, back] = plump(t, x), f = add(p, up, mix(front, min(front, 0.0012), p[2] > 0.054 ? step(-0.004, 0.001, past) * (1 - step(0.64, 0.76, t)) : 0)); mark(f);
    a.push(hide.put(f, [x * 0.025, t * 0.14, 0.5, 0.5], mix(0.62, 1, step(0.45, 0.80, t)) * mix(0.8, 1, 1 - abs(x))));
    b.push(smooth.put(add(p, up, -back - 0.0002), [x * 0.025, t * 0.14, 1, 1], 0.7));
  } face.push(a); lining.push(b); }
  hide.skin(face); smooth.skin(lining, { flip: true });
  /** A piece laid over what is there and sewn all round, `tall` by twice `wide`. `on` gives the place and the way it faces, across and along it. */
  const patch = (on, tall, wide, lift = 0.0014) => { const K = 28, e = (k) => (k < 2 ? k * 0.012 : k > K - 2 ? 1 - (K - k) * 0.012 : mix(0.03, 0.97, (k - 2) / (K - 4))), done = [];
    hide.skin(Array.from({ length: K + 1 }, (_, j) => Array.from({ length: K + 1 }, (_, i) => {
      const b = e(j), h = wide(b), a = (e(i) * 2 - 1) * h, { p, n } = on(a, b), rim_ = min(i, j, K - i, K - j), q = add(p, n, rim_ > 1 ? lift : rim_ ? lift * 0.8 : -0.0006); done.push(q); return hide.put(q, [a, b * tall, min(h - abs(a), min(b, 1 - b) * tall), 0.35], rim_ ? 1 : 0.6);
    }))); done.forEach(mark); };
  // Its edge, from the photo of it worn: the zip is let into the thickness, facing outwards all the way round, up one side, along the top and down the other. Behind it is a groove, then a smooth roll against her leg.
  const blur = (list, k) => { for (; k; k--) list = list.map((o, i) => { const a = list[max(0, i - 1)], b = list[min(list.length - 1, i + 1)]; return !i || i === list.length - 1 ? o : { p: o.p.map((v, q) => (a.p[q] + 2 * v + b.p[q]) / 4), f: o.f.map((v, q) => (a.f[q] + 2 * v + b.f[q]) / 4) }; }); return list; }, core = tongue(0.8, 0);
  const brim = (low) => { const n = Math.round((1 - low) * 122); return blur([...Array.from({ length: n }, (_, i) => [mix(low, 1, i / n), -0.98]), ...Array.from({ length: 41 }, (_, i) => [1, mix(-0.98, 0.98, i / 40)]), ...Array.from({ length: n }, (_, i) => [mix(1, low, (i + 1) / n), 0.98])].map(([t, x]) => ({ p: tongue(t, x), f: upright(t, x) })), 5)
    .map((o, i, all) => { const T = unit(sub(all[min(all.length - 1, i + 1)].p, all[max(0, i - 1)].p)), f = unit(o.f), u = unit(cross(T, f)), away = sub(o.p, core), side = [o.p[0] - core[0], 0, 0], out = u[0] * (away[0] + side[0]) + u[1] * max(0, away[1]) + u[2] * away[2] < 0 ? u.map((v) => -v) : u; return { p: o.p, f, out }; }); };
  const tube = (kit, line, out, front, r) => { const path = line.map((o) => add(add(o.p, o.out, out), o.f, front)); kit.skin(path.map((p, i) => { const { f, out: u } = line[i], k = i === 0 || i === path.length - 1 ? 0.35 : 1; return Array.from({ length: 13 }, (_, j) => { const a = (j / 12) * TAU; return kit.put(add(add(p, u, cos(a) * r * k), f, sin(a) * r * k), [i * 0.002, a * r, 0.5, 0.5], 1); }); })); };
  const rail = brim(0.885), whole = brim(0.70);
  tube(hide, whole, -0.0022, 0, 0.0026); tube(smooth, rail, -0.0010, 0, 0.0022); tube(hide, whole, -0.0012, -0.0058, 0.0029);
  const topZip = rail.map((o) => { const n = unit(add(o.out, o.f, 0.30)); return { p: add(add(o.p, o.out, -0.0010), n, 0.0024), n }; });
  teeth(steel, topZip, { pitch: 0.0018, reach: 0.0024 });
  { const { p, n } = topZip[0], t = unit(sub(topZip[0].p, topZip[3].p)), s = add(p, n, 0.0006); slider(steel, { p: s, n }, t, 0.8); const hang = unit(add(add(t, [-0.55, 0, 0]), n, 0.15)); puller(steel, add(add(s, n, 0.0028), t, 0.0002), add(add(s, n, 0.0034), hang, 0.0150), n, 0.85); }

  // The zips up the sides, and what the laces go through at the top of each.
  const eyes = [[], []];
  for (const side of [1, -1]) for (const [from, to] of ZIPS) {
    const n_ = 26, path = Array.from({ length: n_ + 1 }, (_, i) => { const q = place(side, mix(from[0], to[0], i / n_), mix(from[1], to[1], i / n_)); return { p: add(q.p, q.n, 0.0003), n: q.n, v: q.v, s: q.s }; }).filter((q, i, all) => !i || all[i - 1].v > 0.01);
    teeth(steel, path);
    const a = path[0], t = unit(sub(a.p, path[2].p)), rise = place(side, from[0] - (to[0] - from[0]) * 0.02, from[1] - 1), up = unit(cross(cross(a.n, t), a.n)), dir = up[0] * t[0] + up[1] * t[1] + up[2] * t[2] < 0 ? up.map((v) => -v) : up;
    const seat = add(rise.p, a.n, 0.0004); slider(steel, { p: seat, n: a.n }, dir);
    // The laces pull it taut across the edge of the leather, towards the middle.
    const z1 = seat[2] + dir[2] * 0.012, lip = [spine(z1) + side * (GAP(z1) - 0.0010), over(spine(z1) + side * (GAP(z1) + 0.0015), z1, shell) + 0.0026, z1], start = add(add(seat, a.n, 0.0030), dir, 0.0006), tip = [...lip]; for (let k = 0; k < 40 && [0.3, 0.45, 0.6, 0.75, 0.9, 1].some((q) => { const p = start.map((c, i) => mix(c, tip[i], q)); return p[1] < over(p[0], p[2], shell) + 0.0016; }); k++) tip[1] += 0.0004; const aim = unit(sub(tip, start)), end = add(start, aim, 0.0180), nn = unit(add(a.n, [0, 1, 0], 0.5));
    puller(steel, start, end, nn); eyes[side > 0 ? 0 : 1].push({ p: add(end, aim, -0.0034), aim, n: nn });
  }

  // A tab at the front of the laces, wider at its foot, that the first of them runs through.
  { const flat = (x, z) => { let y = 0; for (let a = -2; a <= 2; a++) for (let b = -3; b <= 3; b++) y += over(x + a * 0.0019, z + b * 0.0017) / 35; return y; };
    patch((a, b) => { const z = mix(0.1535, 0.1265, b), x = spine(z) + a, d = 0.002; return { p: [x, flat(x, z), z], n: unit([flat(x - d, z) - flat(x + d, z), 2 * d, flat(x, z - d) - flat(x, z + d)]) }; }, 0.027, (b) => mix(0.0140, 0.0075, step(0, 0.85, b)) * (0.84 + 0.16 * sqrt(1 - (1 - clamp(b / 0.12)) ** 2)), 0.0018); }

  // The laces: round cord from puller to puller, crossing over the tongue.
  const cord = (list, r = 0.0020) => { const c = new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.ceil(c.getLength() / 0.0012), pts = c.getSpacedPoints(n).map((v) => v.toArray()); let run_ = 0;
    lace.skin(pts.map((p, i) => { const t = unit(sub(pts[min(n, i + 1)], pts[max(0, i - 1)])), s = unit(cross([0, 0.86, 0.5], t)), u = unit(cross(t, s)); if (i) run_ += hypot(...sub(p, pts[i - 1])); const k = i === 0 || i === n ? 0.3 : 1; return Array.from({ length: 11 }, (_, j) => { const a = (j / 10) * TAU; return lace.put(add(add(p, s, cos(a) * r * k), u, sin(a) * r * k), [run_, a * r, 1, 1], mix(0.5, 1, step(-0.9, 0.3, sin(a)))); }); })); };
  // Each lies along the tongue, a cord's thickness off it whichever way it faces, and only leaves it to reach the pullers. Laid by height alone they stand up in the air where the tongue is upright.
  const net = []; for (let i = 0; i <= 90; i++) for (let j = -24; j <= 24; j++) { const l = mix(0.1, 1, i / 90), w = j / 24; net.push([l, w, sheet(l, w)]); }
  const near = (p) => { let best = 1, at; for (const [l, w, q] of net) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < best) { best = d; at = [l, w]; } } return at; };
  // The top pullers sit back beside the cushion, so a lace going to one runs right round its edge first (`round`), or it would cut through the padding.
  const [O, I] = eyes, across = (a, b, up) => { const A = add(a.p, a.n, 0.0006), B = add(b.p, b.n, 0.0006), K = 24, end = (p) => { const [l, w] = near(p), q = add(sheet(l, w), outward(l, w), 0.0024 + plump(l, w)[0]), round = hypot(...sub(p, q)) > 0.0055; return { l, w: round ? Math.sign(w) * 1.05 : w, round, off: round ? [0, 0, 0] : sub(p, q) }; }, e = end(A), g = end(B);
    const lie = (t) => { const l = mix(e.l, g.l, t), w = mix(e.w, g.w, t); return add(add(add(sheet(l, w), outward(l, w), 0.0024 + plump(l, w)[0] + up * sin(PI * t) ** 2), e.off, (1 - t) ** 4), g.off, t ** 4); };
    cord([add(add(a.p, a.n, -0.0022), a.aim, -0.0004), ...(e.round ? [A] : []), ...Array.from({ length: K / 2 + 1 }, (_, i) => lie((i * 2) / K)), ...(g.round ? [B] : []), add(add(b.p, b.n, -0.0022), b.aim, -0.0004)]); };
  for (let i = 0; i < 4; i++) { across(O[i], I[i + 1], 0.0003); across(I[i], O[i + 1], 0.0030); }
  { const a = O[0].p, b = I[0].p, z = mix(a[2], b[2], 0.5) + 0.006; cord([add(a, O[0].n, -0.002), add(a, O[0].aim, 0.002), ...[0.3, 0.5, 0.7].map((t) => { const x = mix(a[0], b[0], t); return [x, over(x, z) + (t === 0.5 ? -0.0030 : 0.0016), z]; }), add(b, I[0].aim, 0.002), add(b, I[0].n, -0.002)]); }
  for (const [e, s] of [[O[4], 1], [I[4], -1]]) { const rim_ = (z, in_, up) => { const list = spots[s > 0 ? 0 : 1]; let i = 0; while (i < 599 && list[i + 1][0] < z) i++; const p = wall(list[i][1], 1); return [p[0] - s * in_, p[1] + up, p[2]]; }; cord([add(e.p, e.n, -0.002), add(add(e.p, e.aim, 0.002), e.n, 0.0012), rim_(0.050, 0.0040, 0.0050), rim_(0.042, 0.0022, 0.0024), rim_(0.034, 0.0022, 0.0012), rim_(0.027, 0.0036, -0.0010), rim_(0.021, 0.0010, -0.0075)]); } // the ends are tucked away into the lining

  // The tab at the heel, padded, black behind and purple in front.
  const leaf = [Z(752), Y(853)], tip = [Z(762), Y(737)], TA = 26;
  for (const [kit, way, fatness] of [[hide, -1, 0.0052], [purple, 1, 0.0058]]) kit.skin(Array.from({ length: TA + 1 }, (_, j) => Array.from({ length: 21 }, (_, i) => {
    const b = 1 - (1 - j / TA) ** 1.4, a = sin((((i / 20) * 2 - 1) * PI) / 2), wide = mix(0.0105, 0.0150, step(0, 0.55, b)) * sqrt(1 - clamp((b - 0.62) / 0.385) ** 2.6), puff = sqrt(max(0, 1 - a * a)) * step(0, 0.25, b) ** 0.5 * sqrt(max(0, 1 - max(0, (b - 0.45) / 0.55) ** 2)), z = mix(leaf[0], tip[0], b) - 0.0030 * sin(PI * b), rim_ = way > 0 ? step(1, 0.80, abs(a)) * step(0.985, 0.86, b) : 1;
    return kit.put([a * wide, mix(leaf[1], tip[1], b), z + way * fatness * puff * (way > 0 ? mix(0.35, 1, rim_) : 1) + 0.0045 * (1 - a * a) * 0], [a * wide, b * 0.04, (1 - abs(a)) * wide, way > 0 ? 1 : 0.5], 1);
  })), { flip: way > 0 });
  { const round_ = Array.from({ length: 41 }, (_, i) => { const q = (i / 40) * PI, b = 0.10 + 0.90 * sin(q) ** 0.75, w = mix(0.0105, 0.0150, step(0, 0.55, b)) * sqrt(max(0, 1 - clamp((b - 0.62) / 0.385) ** 2.6)); return { p: [-sign(cos(q)) * w * min(1, abs(cos(q)) * 6), mix(leaf[1], tip[1], b), mix(leaf[0], tip[0], b) - 0.0030 * sin(PI * b) + 0.0004], n: [0, 0.1, 1] }; }); hide.strip(round_, 0.0030, 0.0014); } // bound round the edge

  underneath(foam, tread, hide);
  return { hide, foam, tread, steel, lace, smooth, purple };
}

/** The sole: a rolled edge, the sculpted side in waves, and grey rubber in lugs. */
function underneath(foam, tread) {
  // Gaps between the lugs: along the sides as in the photo, then evenly round the toe and the heel.
  const S = (side, z) => { const list = spots[side > 0 ? 0 : 1]; let i = 0; while (i < 599 && list[i + 1][0] < z) i++; return ((list[i][1] % long) + long) % long; }, cuts = [];
  for (const side of [1, -1]) for (const px of [145, 193, 249, 303, 357, 412, 622, 695, 748]) cuts.push(S(side, Z(px)));
  const a0 = S(1, Z(145)), a1 = S(-1, Z(145)), h1 = S(1, Z(748)), h0 = S(-1, Z(748)) - long; for (let k = 1; k < 6; k++) cuts.push(mix(a0, a1, k / 6)); for (let k = 1; k < 5; k++) cuts.push(((mix(h0, h1, k / 5) % long) + long) % long);
  const HALF = 0.0021, list = Array.from({ length: 620 }, (_, i) => (i / 620) * long); for (const c of cuts) for (const d of [-HALF - 0.0007, -HALF, HALF, HALF + 0.0007]) list.push((((c + d) % long) + long) % long); list.sort((a, b) => a - b);
  const near = (s) => { let best = 9; for (const c of cuts) { let d = abs(s - c); d = min(d, long - d); best = min(best, d); } return best; }, Q = list.map((s) => ({ s, gap: near(s), ...OUTLINE.at(s) })), hollow = HOLLOW.map(round), plate = PLATE.map(round);
  // How far it stands out from the leather, from the rolled edge (0) down past the grey rubber (1) to the floor (2).
  const out = (o, f) => mix(0.0046, 0.0062, min(1, f)) + 0.0014 * max(0, f - 1) + step(0.150, 0.188, o.z) * 0.0044 * f + step(-0.030, -0.050, o.z) * (0.0008 + 0.0022 * f);
  const zz = (o, f) => o.z + o.nz * out(o, f), put = (kit, o, O, y, lay, light) => kit.put([o.x + o.nx * O, y, o.z + o.nz * O], lay, light), fold = (o) => min(o.s, long - o.s);
  // The roll, fat and round, with a deep line under it.
  const roll = []; for (let j = 0; j <= 14; j++) roll.push(Q.map((o) => { const y1 = SEAT(o.z) + 0.0002, y2 = ROLL(zz(o, 0)), a = -PI * 0.62 + (j / 14) * PI * 1.12, r = (y1 - y2) / 2, c = cos(a), O = out(o, 0) - 0.0030 + 0.0030 * sign(c) * abs(c) ** 0.8 - (j ? 0 : 0.006), y = (y1 + y2) / 2 - r * sin(a); return put(foam, o, O, y, [fold(o), y, 0, 1], j < 2 ? 0.45 : j > 12 ? 0.35 : 1); }));
  foam.skin(roll, { loop: true });
  // The side below that.
  const F = 44, body = []; for (let j = -1; j <= F; j++) body.push(Q.map((o) => {
    const f = max(0, j) / F, y = mix(ROLL(zz(o, 0)) - 0.0002, TREAD(zz(o, 1)) - 0.0004, f), z = zz(o, f), px = 772 - (z + 0.051) / SIZE, py = 1124 - (y + DEEP) / SIZE, into = within(hollow, px, py), on = within(plate, px, py);
    const deep = 0.0030 * step(-1.5, 5, into), edge_ = min(1, (f * F) / 3), O = out(o, f) - 0.0004 - 0.0014 * (1 - edge_) ** 2 - deep + 0.0007 * step(-1, 2, on) + 0.0013 * exp(-(((into + 4) / 4) ** 2)) * step(0.0, 0.12, f) * step(1, 0.88, f);
    return put(foam, o, j < 0 ? 0.0006 : O, j < 0 ? y + 0.0016 : y, [fold(o), y, into > 2 ? 0 : on > 1 ? 1 : 0, 1], (j < 1 ? 0.45 : 1) * mix(1, 0.88, step(-1, 4, into)));
  }));
  foam.skin(body, { loop: true });
  // The rubber. Each gap runs down from part of the way up, and gets deeper.
  const R = 16, wave = []; const floor = (o) => LOW(zz(o, 1.6));
  for (let j = -1; j <= R; j++) wave.push(Q.map((o) => {
    const f = max(0, j) / R, y1 = TREAD(zz(o, 1)), y2 = floor(o) + 0.0012, tall = y1 - y2, notch = step(HALF + 0.0005, HALF - 0.0001, o.gap) * step(0.006, 0.012, tall), up = step(0.35, 0.62, f), rib = 0.0010 * cos(clamp(o.gap / 0.010) * PI) * step(0.15, 0.6, f), y = mix(y1, y2, f), lip = 0.0012 * (1 - min(1, (f * R) / 1.6)) ** 2;
    return put(tread, o, j < 0 ? 0.0010 : out(o, 1 + f) + 0.0010 - lip - rib - notch * up * 0.0052, y + (j < 0 ? 0.0004 : 0), [fold(o), y, 0, 1], (j < 0 ? 0.4 : 1) * mix(1, 0.45, notch * up));
  }));
  const lug = (o) => step(HALF + 0.0005, HALF - 0.0001, o.gap);
  for (const [O, dy, light] of [[-0.0012, -0.0012, 0.8], [-0.0140, -0.0012, 0.45], [-0.0155, 0.0030, 0.3], [-0.0240, 0.0032, 0.3]]) wave.push(Q.map((o) => { const n = lug(o), y = floor(o) + 0.0012 + mix(dy, max(dy, 0.0034), n); return put(tread, o, out(o, 2) + 0.0010 + mix(O, min(O, -0.0062), n), y, [fold(o), y, 0, 1], mix(light, 0.3, n)); }));
  tread.skin(wave, { loop: true });
  { // Closed off underneath, from side to side.
    const row = wave.at(-1), right = [], left = []; Q.forEach((o, i) => (o.x > middle(o.z) ? right : left).push(i)); right.sort((a, b) => Q[a].z - Q[b].z);
    const get = (k) => tread.pos.slice(k * 3, k * 3 + 3), mate = (i) => left.reduce((b, k) => (abs(Q[k].z - Q[i].z) < abs(Q[b].z - Q[i].z) ? k : b), left[0]);
    tread.skin(right.filter((_, k) => k % 3 === 0).map((i) => { const a = get(row[i]), b = get(row[mate(i)]); return Array.from({ length: 13 }, (_, q) => { const p = a.map((v, k) => mix(v, b[k], q / 12)); return tread.put(p, [p[0], p[2], 0, 1], 0.32); }); }));
  }
  // The block at the back.
  const back = (y) => -0.051 - out({ z: -0.051 }, clamp((ROLL(-0.055) - y) / (ROLL(-0.055) - TREAD(-0.055)), 0, 1.3)), y0 = Y(1052), y1 = Y(990), v = unit([0, y1 - y0, back(y1) - back(y0)]), n = unit(cross([1, 0, 0], v)); block(foam, [0, (y0 + y1) / 2, (back(y0) + back(y1)) / 2 + 0.0012], [1, 0, 0], v, n[2] > 0 ? n.map((c) => -c) : n, 0.0150, (y1 - y0) / 2, 0.0034, 0.0007);
}


// --- What it is made of -----------------------------------------------------------------------

const f5 = (v) => v.toFixed(5), dot = ([x, y]) => `vec2(${f5(Z(x))}, ${f5(Y(y))})`;
const SEAM = [[755, 851], [743, 847], [714, 861], [685, 874], [655, 881], [626, 883], [596, 880], [580, 872], [566, 860], [558, 844], [555, 826], [556, 800]]; // round under the padding of the collar, and up in front of it
const HIDE = `
  float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
  float zips(vec2 p) { float d = 1.; ${ZIPS.map(([a, b]) => `d = min(d, seg(p, ${dot([a[0] - (b[0] - a[0]) * 6 / (b[1] - a[1]), a[1] - 6])}, ${dot(b)}));`).join(' ')} return d; }
  float seam(vec2 p) { float d = 1.; ${SEAM.slice(1).map((b, i) => `d = min(d, seg(p, ${dot(SEAM[i])}, ${dot(b)}));`).join(' ')} return d; }
  /** Pebbled leather: the edges of small uneven cells. */
  float pebble(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash2(i + g), hash2(i + g + 57.)), r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else b = min(b, d); } return smoothstep(.0, .5, sqrt(b) - sqrt(a)); }
  float relief(vec4 l, float w) {
    float near = 1. - smoothstep(.0003, .0011, w), cut = 1. - smoothstep(.0003, .0008, w), h = near * (.00005 * pebble(l.xy * 760. + 1.6 * mist(l.xy * 420.)) + .00006 * mist(l.xy * 1500.)) + .00020 * mist(l.xy * 230. + 3.) + .00038 * mist(l.xy * 110.) + .00050 * mist(l.xy * vec2(45., 70.) + 9.), dash = smoothstep(.43, .36, abs(fract(l.x / .0030) - .5));
    if (l.w < .3) { // the sides, which know where they are in the photo
      float d = zips(l.zw), c = seam(l.zw), k = l.w > ${f5(Y(975))} ? 1. : 0.; h -= .0013 * smoothstep(.0050, .0042, d) - .0005 * exp(-pow((d - .0060) / .0012, 2.));
      gLine = max(gLine, .7 * line(d - .0075, .00026, w) * smoothstep(.43, .36, abs(fract(l.w / .0024) - .5)));
      h -= cut * .0009 * exp(-pow(c / .0009, 2.)); gLine = max(gLine, .8 * line(c, .0004, w)); gLine = max(gLine, line(c - .0022, .00026, w) * dash);
      float e = abs(l.x - .0068), on = step(l.w, ${f5(Y(852))}) * step(l.z, 0.); h -= cut * .0007 * exp(-pow(e / .0008, 2.)) * on; gLine = max(gLine, .8 * on * line(e, .0004, w));
    } else { float d = min(l.z, l.w), t = l.x + l.y; dash = smoothstep(.43, .36, abs(fract((l.w > .4 ? l.x : t) / .0030) - .5)); float s = line(d - .0021, .00028, w) * dash; gLine = max(gLine, s); h -= .00035 * exp(-pow((d - .0021) / .0008, 2.)) * mix(.5, 1., dash); }
    return h;
  }`;
const MADE = {
  hide: () => material({ relief: HIDE, rub: 0, roughness: 0.38, specularIntensity: 0.75, envMapIntensity: 1.35, clip: 'if (vLay.w < .3) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), smoothstep(.0049, .0043, zips(vLay.zw)));' }), // the tape of each zip is black whatever the leather
  foam: () => material({ color: '#2b2b2c', roughness: 0.62, specularIntensity: 0.6, rub: 0,
    relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0009, w); return near * (l.z > .5 ? .00005 * smoothstep(.2, .5, abs(fract((l.x + l.y) * 420.) - .5)) : .00009 * mist(l.xy * 1100.) + .00004 * mist(l.xy * 2300.)); }' }),
  tread: () => material({ color: '#4d4d4d', roughness: 0.82, specularIntensity: 0.32, grain: 0.00010, rub: 0 }),
  steel: () => material({ color: '#e4e4e2', roughness: 0.27, metalness: 0.92, envMapIntensity: 1.5, grain: 0.000006, rub: 0, relief: 'float relief(vec4 l, float w) { return .00001 * mist(l.xy * 700.); }' }),
  lace: () => material({ color: '#1b1b1c', roughness: 0.9, specularIntensity: 0.25, rub: 0, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0006, w); return .00018 * near * sin((l.x + l.y) * 4600.) * sin((l.x - l.y) * 4600.); }' }),
  smooth: () => material({ color: '#19191a', roughness: 0.62, specularIntensity: 0.45, grain: 0.00005, rub: 0 }),
  purple: () => material({ color: '#3a3547', roughness: 0.5, specularIntensity: 0.5, grain: 0.00004, rub: 0 }),
};

export class Zips extends Pair { constructor(figure) { super(figure, { make, made: MADE, deep: DEEP, ball: 0.088 }); } }
