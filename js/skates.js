// His puffy skate shoes, after three of the owner's photos: a soft shoe inside a thick cage that rises into four scalloped loops a side, each
// with an open slot for a fat round lace, a ribbed toe, a panel along the bottom with two rows of stitches, and a deep moulded sole with clear
// windows let into it. All one colour in several tones. The patch at the heel is left plain, with no maker's name.
// Everything seen from the side was traced from one photo, so shapes are given as they lie there: the toe at 20, the heel at 995 and
// the floor at 615. js/shoes.js puts them on his feet.
import * as THREE from 'three';
import { dye } from './skin.js';
import { Heights, Kit, Outlines, Pair, picture, outline, widths, material, sin, cos, abs, min, max, hypot, sqrt, exp, PI, TAU, sign, clamp, mix, step, along, add, sub, cross, unit } from './shoes.js';
import { rows as strips } from './pace.js';

/** The colourways: the glossy leather, then the tones that go with it: the cage, the toe and lining, the sole, the darker part of it, the laces and the windows. */
export const SKATES = {
  'Hot pink': { color: '#fb6cb0', cage: '#e056a6', deep: '#ee3f8c', sole: '#f55fa5', mould: '#d9488a', lace: '#ef4b91', glass: '#e9dfe6' },
  Cobalt: { color: '#2f62d9', cage: '#2650b4', deep: '#1c41a8', sole: '#2b5bcb', mould: '#1c3f98', lace: '#3d74ec', glass: '#dfe6ee' },
  Blackout: { color: '#303032', cage: '#464649', deep: '#303032', sole: '#38383a', mould: '#303032', lace: '#545457', glass: '#9a9b9d' },
};

const SIZE = 0.000262, FLOOR = 615, DEEP = 111 * SIZE; // what one step across the photo is in metres, and how thick the sole is under his foot
const Z = (px) => (995 - px) * SIZE - 0.0570, Y = (py) => (FLOOR - py) * SIZE - DEEP, PX = (z) => 995 - (z + 0.0570) / SIZE, PY = (y) => FLOOR - (y + DEEP) / SIZE;
const level = (list) => list.map(([x, y]) => [x, y + (x - 400) * 0.022]); // the shoe lies a little tilted there
const traced = (list, soft) => along(level(list).map(([x, y]) => [Z(x), Y(y)]).sort((a, b) => a[0] - b[0]), soft);
/** A smooth line through some points. */
const flowing = (pts, n = 5) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints((pts.length - 1) * n).map((p) => [p.x, p.y]);
const shape = (pts, n) => flowing(level([...pts, pts[0]]), n).slice(0, -1); // closed, and rounded

const OUTLINE = outline([[0.000, -0.0510], [0.024, -0.0445], [0.0365, -0.024], [0.0425, 0.008], [0.0475, 0.040], [0.0510, 0.072], [0.0530, 0.104], [0.0518, 0.133], [0.0455, 0.159], [0.0290, 0.1790], [-0.002, 0.1885], [-0.0315, 0.1800], [-0.0485, 0.156], [-0.0520, 0.122], [-0.0512, 0.078], [-0.0485, 0.040], [-0.0445, 0.004], [-0.0370, -0.024], [-0.024, -0.0445]]);
const { long } = OUTLINE, WIDE = widths(OUTLINE), { middle } = WIDE;
const LEAN = along([[0.040, -0.0010], [0.080, -0.0050], [0.105, -0.0050], [0.130, -0.0020], [0.150, 0]]), spine = (z) => middle(z) + LEAN(z); // the top of the foot lies nearer the inside


// --- The upper --------------------------------------------------------------------------

// The photo looks down a little, which lifts the toe, so that turns up about half as much as it seems to there.
const SEAT = traced([[20, 432], [60, 452], [100, 466], [150, 477], [200, 484], [260, 490], [330, 496], [400, 497], [480, 487], [540, 479], [590, 465], [650, 459], [740, 461], [800, 446], [850, 435], [920, 430], [990, 430]]); // where it goes into the sole
const EDGE = traced([[985, 172], [962, 170], [948, 167], [934, 180], [918, 200], [895, 213], [872, 216], [850, 206], [822, 188], [800, 174], [778, 156], [760, 137], [730, 110], [700, 102], [550, 143], [435, 189], [288, 238], [246, 268], [215, 283], [170, 287], [130, 298], [95, 318], [60, 348], [30, 385]], 0.0012); // round the collar, over the tops of the loops, then along the toe
const TOPS = traced([[1010, 100], [780, 100], [779, 152], [760, 137], [730, 109], [698, 104], [670, 115], [657, 135], [652, 175], [647, 222], [640, 186], [614, 161], [586, 150], [550, 145], [531, 154], [518, 172], [509, 207], [503, 254], [486, 240], [467, 212], [446, 196], [420, 192], [398, 205], [386, 230], [379, 284], [373, 300], [360, 286], [342, 264], [318, 246], [290, 242], [265, 252], [252, 256], [246, 200], [10, 200]], 0.0003); // the scalloped edge of the cage
const INNER = along([[-0.051, 0.0085], [-0.030, 0.0060], [0.000, 0.0052], [0.045, 0.0050]]), OUTSIDE = along([[-0.051, 0.0085], [-0.030, 0.0068], [0.000, 0.0058], [0.045, 0.0050]]); // how far in the top edge is
const GAP = along([[0.030, 0.0440], [0.050, 0.0415], [0.066, 0.0355], [0.090, 0.0275], [0.110, 0.0225], [0.129, 0.0175], [0.138, 0.0150], [0.1435, 0.0120], [0.1470, 0.0075], [0.1490, 0]], 0.0006); // half the opening for the laces
const ROUND = along([[-0.05, 34], [0.02, 40], [0.05, 58], [0.09, 74], [0.120, 86], [0.150, 90], [0.21, 90]]); // how far over the side has turned at its top, in degrees
/** The shoe inside the cage, `s` along the outline and `v` up from the sole. At the front the two sides meet along the middle. */
function wall(s, v) {
  const p = OUTLINE.at(s), t = step(0.016, 0.044, p.z), back = max(0, p.z - 0.142), zq = p.z - 0.0300 * (back / 0.048) ** 1.5, side = p.x - middle(p.z) >= 0 ? 1 : -1, r = mix(INNER(p.z), OUTSIDE(p.z), step(-0.014, 0.014, p.x));
  const qx = mix(p.x - p.nx * r, spine(zq) + side * GAP(p.z), t), qz = mix(p.z - p.nz * r, zq, t), qy = EDGE(back ? zq : p.z), y0 = SEAT(p.z) - 0.0035, T = (ROUND(p.z) * PI) / 180, a = v * T, boxy = mix(1, 0.74, step(0.115, 0.180, p.z));
  const h = (1 - cos(a)) / (1 - cos(T)), u = (sin(a) / sin(T)) ** boxy, full = 0.0034 * sin(PI * min(1, v * 1.25)) * step(0.176, 0.135, p.z);
  return [mix(p.x, qx, h) + p.nx * full, mix(y0, qy, u), mix(p.z, qz, h) + p.nz * full];
}
const facing = (s, v) => { const e = 0.0008, w = 0.01, n = unit(cross(sub(wall(s + e, v), wall(s - e, v)), sub(wall(s, min(1, v + w)), wall(s, max(0, v - w))))), o = OUTLINE.at(s); return n[0] * o.nx + n[2] * o.nz + n[1] * 0.8 < 0 ? n.map((q) => -q) : n; };
const spots = [1, -1].map((side) => { const list = []; for (let k = 0; k <= 600; k++) { const s = (side * k * long) / 1200; list.push([OUTLINE.at(s).z, s]); } return list; });
const sAt = (side, z) => { const list = spots[side > 0 ? 0 : 1]; let a = 0, b = 600; while (b - a > 1) { const m = (a + b) >> 1; if (list[m][0] < z) a = m; else b = m; } const [p, q] = [list[a], list[b]]; return mix(p[1], q[1], clamp((z - p[0]) / (q[0] - p[0] || 1))); };
const vAt = (s, y) => { let lo = 0, hi = 1; for (let q = 0; q < 13; q++) { const v = (lo + hi) / 2; if (wall(s, v)[1] < y) lo = v; else hi = v; } return (lo + hi) / 2; };
/** Where a place in the photo (once level) is on the shoe, on the outside (1) or the inside (-1): the point, and the way it faces. */
function place(side, px, py) { const z = Z(px), y = Y(py); let look = z, s = 0, v = 0; for (let k = 0; k < 5; k++) { s = sAt(side, look); v = vAt(s, y); look += z - wall(s, v)[2]; } return { p: wall(s, v), n: facing(s, v), s, v }; }

// What lies on it, as in the photo.
const GUARD = [...flowing(level([[232, 492], [240, 455], [256, 433], [285, 423], [320, 422], [370, 429], [420, 423], [455, 417], [523, 424], [570, 414], [600, 405], [633, 402], [693, 405], [733, 400], [800, 386], [865, 370], [898, 369], [914, 386], [927, 408], [940, 440]])), [950, 640], [225, 640]]; // the glossy panel along the bottom
const MATTE = [...flowing(level([[211, 482], [216, 430], [229, 380], [246, 338], [256, 300], [270, 275], [290, 262], [312, 266], [333, 287], [349, 314], [366, 327], [384, 318], [392, 282], [396, 246], [406, 225], [420, 214], [440, 217], [458, 235], [471, 262], [486, 291], [504, 303], [516, 284], [518, 240], [524, 205], [534, 186], [550, 177], [575, 180], [591, 195], [607, 225], [622, 255], [640, 278], [662, 290], [673, 268], [671, 215], [666, 167], [677, 143], [700, 132], [720, 136], [741, 156], [762, 185], [790, 226], [820, 268], [850, 299], [890, 324], [922, 346], [937, 380], [946, 445]])), [950, 640], [205, 640]]; // the cage, inside the glossy border of the loops
const FRONT = [...flowing(level([[180, 520], [188, 473], [199, 413], [213, 367], [234, 328], [246, 300]])), [246, 0], [1300, 0], [1300, 700], [180, 700]]; // all that lies over the toe
const PORTS = [[[338, 408], [350, 387], [375, 376], [396, 379], [418, 402], [418, 420], [338, 420]], [[492, 410], [508, 387], [535, 376], [563, 380], [588, 402], [588, 420], [492, 420]], [[656, 396], [678, 369], [712, 359], [741, 364], [757, 382], [757, 405], [656, 405]]].map((p) => level(p)); // mesh showing through
const TOE = [[...flowing(level([[98, 288], [110, 306], [140, 327], [178, 345], [192, 348]])), ...flowing(level([[182, 334], [163, 314], [168, 301], [188, 295], [226, 289], [262, 285]])), [262, 150], [98, 150]]]; // the darker part on top of the toe
const SLOTS = [[[277, 303], [283, 292], [297, 291], [308, 308], [315, 340], [309, 353], [297, 353], [288, 335]], [[412, 262], [418, 250], [433, 247], [449, 265], [471, 314], [471, 330], [456, 338], [437, 334], [425, 308]], [[544, 216], [553, 205], [570, 207], [587, 227], [620, 299], [617, 316], [584, 327], [567, 317], [554, 265]], [[697, 176], [710, 167], [732, 184], [767, 233], [787, 283], [778, 303], [742, 316], [729, 309], [711, 240]]].map((p) => shape(p));
const TAB = [shape([[866, 205], [900, 190], [932, 200], [938, 238], [928, 264], [910, 274], [892, 268], [874, 246]])]; // the patch at the heel
const fields = () => ({ guard: new Outlines([GUARD]), matte: new Outlines([MATTE]), front: new Outlines([FRONT]), let_: new Outlines([...PORTS, ...TOE]), slots: new Outlines(SLOTS), tab: new Outlines(TAB) });
let F = null;
/** How far the cage stands off the shoe inside it at a place in the photo. */
function thick(px, py) {
  F ||= fields(); const { guard: G, matte: M, front: R, slots: S } = F, soft = step(345, 305, py), over = step(mix(-3, -20, soft), mix(5, 10, soft), R.at(px, py)); if (!over) return 0;
  const g = G.at(px, py), m = M.at(px, py), s = S.at(px, py), port = px > 300 ? F.let_.at(px, py) : -99, bare = step(-14, -26, g);
  return over * (0.0034 + 0.0010 * step(-1, 5, m) * bare + 0.0030 * exp(-(((g + 13) / 9.5) ** 2)) * step(-6, 10, m) + 0.0012 * step(0, 26, g) - 0.0012 * exp(-((g / 3) ** 2)) + 0.0014 * exp(-(((s + 6) / 5) ** 2)) - 0.0022 * step(-2, 6, port) * bare + 0.0009 * exp(-(((port + 7) / 5) ** 2)) * bare + 0.0022 * step(790, 900, px) * step(0, -40, m) * step(180, 260, py));
}
/** On the cage: a place in the photo, `off` above its surface. */
const upon = (side, px, py, off = 0) => { const q = place(side, px, py); return { p: add(q.p, q.n, thick(px, py) + off), n: q.n }; };

// The tongue, up the middle from under the leather, then standing off the shin: a fat cushion.
const TONGUE = new THREE.CatmullRomCurve3([[0.1520, 0.0440], [0.1400, 0.0535], [0.1250, 0.0635], [0.1090, 0.0730], [0.0930, 0.0835], [0.0800, 0.0950], [0.0705, 0.1080], [0.0650, 0.1220], [0.0625, 0.1370]].map(([z, y]) => new THREE.Vector3(0, y, z))); TONGUE.arcLengthDivisions = 400;
const BROAD = along([[0, 0.018], [0.2, 0.0265], [0.45, 0.0370], [0.65, 0.0465], [0.85, 0.0460], [1, 0.0410]], 0.012);
const sheet = (low, w) => { const p = TONGUE.getPointAt(clamp(low)), q = TONGUE.getTangentAt(clamp(low)), drop = mix(0.0130, 0.0340, step(0.40, 0.72, low)) * abs(w) ** 2.2 * (1 - 0.35 * step(0.8, 1, low)); return [spine(p.z) + w * BROAD(low), p.y - drop * abs(q.z), p.z - drop * abs(q.y) * 0.9]; };
const spot = (t, x) => [max(0, t * (1 - 0.040 * abs(x) ** 4 * step(0.6, 1, t))), x * (0.76 + 0.24 * sqrt(1 - (1 - clamp((1 - t) / 0.12)) ** 2.2))];
const tongue = (t, x) => sheet(...spot(t, x));
const outward = (l, w) => { const n = unit(cross(sub(sheet(min(1, l + 0.01), w), sheet(max(0, l - 0.01), w)), sub(sheet(l, w + 0.02), sheet(l, w - 0.02)))); return n[1] + n[2] < 0 ? n.map((v) => -v) : n; };
/** Keep a point of the tongue inside the soft shoe, wherever that stands beside it. */
const inside = (p, room) => { if (p[2] < 0.012 || p[2] > 0.125) return p; const e = EDGE(p[2]), deep = step(-0.003, 0.003, e - p[1]), side = p[0] > spine(p[2]) ? 1 : -1, x = place(side, PX(p[2]), PY(min(p[1], e - 0.001))).p[0] - side * room; return deep && side * (p[0] - x) > 0 ? [mix(p[0], x, deep), p[1], p[2]] : p; };
const plump = (t, x) => { const d = min(1 - abs(x), (1 - t) * 4), fat = sqrt(1 - (1 - clamp(d / 0.32)) ** 2); return [fat * mix(0.0014, 0.0060, step(0.55, 0.80, t)), fat * 0.0040 * step(0.55, 0.75, t)]; };


// --- What is drawn on it ----------------------------------------------------------------

const WIDTH = 480, HEIGHT = 240, AREA = [40, 90, 960, 420]; // the part of the photo the pictures cover
/** Pictures that say how far each place is from the edges above, in metres. */
function* drawing() {
  const one = new Uint16Array(WIDTH * HEIGHT * 4), two = one.slice(), half = THREE.DataUtils.toHalfFloat, f = fields();
  const row = (j) => { for (let i = 0; i < WIDTH; i++) {
    const x = AREA[0] + ((i + 0.5) / WIDTH) * AREA[2], y = AREA[1] + ((j + 0.5) / HEIGHT) * AREA[3], o = (j * WIDTH + i) * 4;
    one[o] = half(f.guard.at(x, y) * SIZE); two[o + 2] = half(f.guard.run * SIZE); one[o + 1] = half(f.matte.at(x, y) * SIZE); two[o + 3] = half(f.matte.run * SIZE); one[o + 2] = half(f.front.at(x, y) * SIZE); one[o + 3] = half(f.let_.at(x, y) * SIZE);
    two[o] = half(f.slots.at(x, y) * SIZE); two[o + 1] = half(f.tab.at(x, y) * SIZE);
  } };
  for (let j = 0; j < HEIGHT; j++, yield) row(j);
  return [one, two];
}
let art;


// --- Making it ------------------------------------------------------------------------------

function* make() {
  const hide = new Kit(), boot = new Kit(), rims = new Kit(), flap = new Kit(), lining = new Kit(), strap = new Kit(), lace = new Kit(), foam = new Kit(), under = new Kit(), glass = new Kit(); hide.across = []; foam.across = [];
  const N = 1100, M = 84, at = (i) => ((i % N) / N) * long, P = Array.from({ length: N }, (_, i) => OUTLINE.at(at(i))), fold = (i) => min(at(i), long - at(i));
  yield;
  // The cage and the toe, all in one piece, up to the scalloped edge, where it turns in. `lay` is along, up, and where it is in the photo, and `across` how far it is from that edge.
  const top_ = []; for (let i = 0; i < N; i++) { const s = at(i), z = P[i].z, y = TOPS(z); top_.push(z > 0.1398 || y >= wall(s, 1)[1] ? 1 : vAt(s, y)); if (i % 60 === 0) yield; }
  const spotsOf = [], rows = [];
  for (let j = 0; j <= M; j++, yield) spotsOf.push(P.map((_, i) => { const v = (1 - (1 - j / M) ** 1.15) * top_[i], p = wall(at(i), v), n = facing(at(i), v), up = thick(PX(p[2]), PY(p[1])); return { p, n, q: add(p, n, up), up }; }));
  const rim = spotsOf[M].map((o) => o.q);
  for (let j = 0; j <= M + 4; j++, yield) rows.push(P.map((o, i) => {
    const c = spotsOf[min(j, M)][i]; let q = c.q;
    if (j > M) { const a = ((j - M) / 4) * PI * 0.62, b = spotsOf[M - 3][i].q, up = unit(sub(c.q, b)); q = add(add(c.p, c.n, c.up * cos(a)), up, c.up * 0.42 * sin(a) * step(0, 0.003, GAP(o.z))); }
    let far = 0.02; if (c.up > 0.002) for (let k = -26; k <= 26; k += 1) { const e = rim[(i + k + N) % N], d = hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]); if (d < far) far = d; }
    hide.across.push(j > M ? 0 : far); return hide.put(q, [fold(i), c.p[1], c.p[2], c.p[1]], mix(0.65, 1, step(0, 0.10, j / M)) * (j > M ? mix(0.9, 0.45, (j - M) / 4) : 1));
  }));
  // Over the toe the grain is laid from above, or it draws together where the two sides meet.
  for (const row of rows) for (const k of row) { const x = hide.pos[k * 3], z = hide.pos[k * 3 + 2], b = step(0.120, 0.150, z); if (b) { hide.lay[k * 4] = mix(hide.lay[k * 4], z, b); hide.lay[k * 4 + 1] = mix(hide.lay[k * 4 + 1], x, b); } }
  hide.skin(rows, { loop: true, flip: true });
  yield;
  // The soft shoe that shows between the loops and through the slots.
  const inner = []; for (let i = 0; i < N; i += 2) if (P[i].z < 0.147) inner.push(i); const gap = inner.findIndex((v, k) => k && v - inner[k - 1] > 2), order = gap < 0 ? inner : [...inner.slice(gap), ...inner.slice(0, gap)];
  boot.skin(yield* strips(30, (j) => order.map((i) => { const v = mix(0.25, 1, j / 29), p = wall(at(i), v); return boot.put(p, [fold(i), p[1], 0, 1], mix(0.7, 1, step(0.3, 0.8, v))); })), { flip: true });
  yield;
  // Its lining, fat and soft over the edge of the collar and thin beside the laces, then down inside.
  lining.skin(yield* strips(21, (j) => order.map((i) => {
    const a = (min(j, 10) / 10) * PI, o = P[i], f = step(0.016, 0.044, o.z), fat = mix(0.0072, 0.0018, step(0.004, 0.040, o.z)) * mix(1, 0.15, step(0.122, 0.138, o.z)), e = add(wall(at(i), 1), facing(at(i), 1), 0.0030 * (1 - f)), v = clamp((j - 10) / 10), q = wall(at(i), 1 - v * mix(0.8, 0.30, f)), in_ = [-sign(e[0] - spine(e[2])) * f - o.nx * (1 - f), 0, -o.nz * (1 - f)];
    return lining.put(j <= 10 ? add(add(e, in_, (1 - cos(a)) * 0.75 * fat), [0, 1, 0], sin(a) * fat * 0.80 - 0.0004 - 0.0030 * step(0.122, 0.138, o.z)) : add(q, add([-o.nx, 0, -o.nz], [0, -1, 0], f), fat * 1.25), [at(i), j * 0.003, 1, 1], mix(1, 0.35, v));
  })));
  yield;
  // A raised lip round each slot.
  for (const side of [1, -1]) for (const S of SLOTS) { rims.hoop(S.map(([x, y]) => upon(side, x, y, 0.0002)), 0.0012, { sides: 10, flat: 0.8 }); yield; }

  // How high the soft shoe is above each place, for the tongue to keep under.
  const top = new Heights(); for (let i = 0; i < N; i += 1) { if (P[i].z > 0.02) for (let j = 40; j <= 100; j++) top.mark(wall(at(i), j / 100)); if (i % 60 === 0) yield; }
  const TT = 90, C = 40, face = [], rear = [];
  const cushion = (t, x) => { // a point of the tongue, and its front and back there
    const p = tongue(t, x), past = abs(p[0] - spine(p[2])) - GAP(p[2]), low = p[1] < 0.112 && p[2] > 0.028; if (low && past > -0.005) { const cover = top.over(p[0], p[2]); if (cover) p[1] = mix(p[1], min(p[1], cover - 0.0045), step(-0.005, 0, past) * step(0.112, 0.100, p[1])); }
    const [front, back] = plump(t, x), hid = low ? step(-0.005, 0.001, past) : 0; return { p: inside(p, 0.0040), up: outward(...spot(t, x)), front: mix(front, min(front, 0.0006), hid), back };
  };
  for (let j = 0; j <= TT; j++, yield) { const t = j / TT, a = [], b = []; for (let i = 0; i <= C; i++) {
    const x = sin((((i / C) * 2 - 1) * PI) / 2), { p, up, front, back } = cushion(t, x);
    a.push(flap.put(add(p, up, front), [p[0] - spine(p[2]), t * 0.150, t, x], mix(0.65, 1, step(0.45, 0.70, t)))); b.push(lining.put(add(p, up, -back - 0.0017), [x * 0.05, t * 0.15, 1, 1], 0.7));
  } face.push(a); rear.push(b); }
  flap.skin(face); lining.skin(rear, { flip: true });
  { const edge = (g) => [...g.map((r) => r[0]), ...g.at(-1).slice(1), ...g.slice(0, -1).reverse().map((r) => r.at(-1))], A = edge(face), B = edge(rear), get = (kit, k) => kit.pos.slice(k * 3, k * 3 + 3), mid = A.map((k, i) => { const p = get(flap, k), q = get(lining, B[i]); return p.map((v, c) => (v + q[c]) / 2); }), heart = tongue(0.6, 0);
    lining.skin([0, 1, 2, 3, 4, 5, 6].map((r) => A.map((k, i) => { const p = get(flap, k), q = get(lining, B[i]), a = (r / 6) * PI, away = unit(sub(mid[i], heart)), m = mid[i]; return lining.put(m.map((v, c) => v + (p[c] - m[c]) * cos(a) + away[c] * 0.0020 * sin(a)), [i * 0.002, r * 0.001, 1, 1], 0.9); }))); } // and closed round its edge
  yield;
  // The webbing loop at the top, from in front of the tongue over to its back.
  { const front = (t) => { const c = cushion(t, 0); return { p: add(c.p, c.up, c.front + 0.0008), n: c.up }; }, back = (t) => { const c = cushion(t, 0); return { p: add(c.p, c.up, -c.back - 0.0026), n: c.up.map((v) => -v) }; }, a = front(0.93), b = back(0.93), rise = TONGUE.getTangentAt(1).toArray(), path = [front(0.86), front(0.89), a];
    const m = a.p.map((v, k) => (v + b.p[k]) / 2), r = a.p.map((v, k) => v - m[k]), out = unit(r); for (let i = 1; i < 16; i++) { const q = (i / 16) * PI; path.push({ p: add(add(add(m, r, cos(q)), out, 0.0030 * sin(2 * q)), rise, 0.0230 * sin(q) ** 0.8), n: unit(add(out.map((v) => v * cos(q)), rise, sin(q))) }); }
    strap.strip([...path, b, back(0.89), back(0.84)], 0.0170, 0.0014); }
  yield;

  // The laces: a fat round cord, out through each slot, up over the edge of its loop and across to the next one on the other side.
  const net = []; for (let i = 0; i <= 80; i++) for (let j = -20; j <= 20; j++) { const l = mix(0.02, 0.95, i / 80), w = j / 20, c = cushion(l, w); net.push([l, w, add(c.p, c.up, c.front)]); }
  const nearest = (p) => { let best = 1, at_; for (const [l, w, q] of net) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < best) { best = d; at_ = [l, w]; } } return at_; };
  const THICK = 0.0031, FLAT = 0.0024, skim = (l, w, off) => { const c = cushion(clamp(l, 0.01, 0.99), w); return add(c.p, c.up, c.front + FLAT + off); };
  const cord = (list, tip = false) => { const c = new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.ceil(c.getLength() / 0.0012), pts = c.getSpacedPoints(n).map((p) => p.toArray()), l = c.getLength(); let side = null;
    lace.skin(pts.map((p, i) => { const T = unit(sub(pts[min(n, i + 1)], pts[max(0, i - 1)])), hint = side || cross([0, 0.8, 0.6], T), u = unit(add(hint, T, -(hint[0] * T[0] + hint[1] * T[1] + hint[2] * T[2]))), w = cross(T, u); side = u; const d = min(i, n - i) * l / n, k = tip && d < 0.0025 ? sqrt(max(0.02, 1 - (1 - d / 0.0025) ** 2)) : 1; return Array.from({ length: 14 }, (_, j) => { const a = (j / 14) * TAU; return lace.put(add(add(p, u, cos(a) * THICK * k), w, sin(a) * FLAT * 1.08 * k), [i * l / n, a * 0.0027, 1, 1], 1); }); }), { loop: true, flip: true }); };
  const EYES = [[293, 311], [430, 275], [566, 243], [722, 216]], HEADS = [[285, 246], [414, 196], [545, 150], [694, 108]];
  const eyes = [1, -1].map((side) => EYES.map(([x, y]) => { const [[a, b]] = level([[x, y]]), q = place(side, a, b); return { p: q.p, n: q.n, h: 0.0044 }; })), heads = [1, -1].map((side) => HEADS.map(([x]) => { const s = sAt(side, Z(x)), v = vAt(s, TOPS(Z(x))), p = wall(s, v), n = facing(s, v); return { p, n, h: 0.0034 }; }));
  const strand = (side, i, to, lift) => { const a = eyes[side][i], b = heads[side][i], c = heads[1 - side][to], S = side ? -1 : 1, [l0, w0] = nearest(b.p), [l1, w1] = nearest(c.p), dn = unit(sub(a.p, b.p));
    const list = [add(add(a.p, a.n, 0.0005), dn, 0.006), add(add(a.p, a.n, 0.0034), dn, 0.0012), add(a.p, a.n, a.h + FLAT + 0.0008).map((v, k) => v - dn[k] * 0.0040), add(b.p.map((v, k) => mix(v, a.p[k], 0.35)), a.n, b.h + FLAT + 0.0014), add(b.p, b.n, b.h + FLAT + 0.0008)];
    for (let k = 1; k <= 8; k++) { const t = k / 9; list.push(skim(mix(l0, l1, t), mix(w0, w1, t), 0.0010 * (1 - t) ** 2 + lift * sin(PI * t) ** 2)); }
    list.push(add(add(c.p, c.n, 0.0010), [S, 0, 0], 0.0005), add(add(c.p, c.n, -0.0005), [-S, 0, 0], 0.006)); cord(list); };
  { const [a, b] = eyes.map((e) => e[0]), [p, q] = heads.map((e) => e[0]), leg = (e, h) => { const dn = unit(sub(e.p, h.p)); return [add(add(e.p, e.n, 0.0005), dn, 0.006), add(add(e.p, e.n, 0.0034), dn, 0.0012), add(e.p, e.n, e.h + FLAT + 0.0008).map((v, k) => v - dn[k] * 0.0040), add(h.p, h.n, h.h + FLAT + 0.0008)]; }, [l0, w0] = nearest(p.p), [l1, w1] = nearest(q.p); cord([...leg(a, p), ...[0.2, 0.5, 0.8].map((t) => skim(mix(l0, l1, t), mix(w0, w1, t), 0.0004)), ...leg(b, q).reverse()]); }
  yield;
  for (let i = 0; i < 3; i++) { strand(0, i, i + 1, 0.0006); strand(1, i, i + 1, 0.0062); yield; }
  // Tied in a loose bow, low on the tongue, with its loops lying over the laces.
  { const K = 0.60, knot = skim(K, 0, 0.0050), f = outward(K, 0), rise = TONGUE.getTangentAt(K).toArray(), v = (x, up, out) => add(add([knot[0] + x, knot[1], knot[2]], rise, up), f, out);
    for (const S of [1, -1]) { const a = eyes[S > 0 ? 0 : 1][3], b = heads[S > 0 ? 0 : 1][3], dn = unit(sub(a.p, b.p)), [l0, w0] = nearest(b.p);
      cord([add(add(a.p, a.n, 0.0005), dn, 0.006), add(add(a.p, a.n, 0.0034), dn, 0.0012), add(a.p, a.n, a.h + FLAT + 0.0008).map((q, k) => q - dn[k] * 0.0040), add(b.p, b.n, b.h + FLAT + 0.0012), ...[0.25, 0.5, 0.75].map((t) => skim(mix(l0, K, t), w0 * (1 - t), 0.0008 + 0.0030 * t)), v(-S * 0.002, 0, 0)]);
      cord([v(0, 0, 0.0010), v(S * 0.009, 0.0025, 0.0048), v(S * 0.023, -0.001, 0.0060), v(S * 0.036, -0.012, 0.0028), v(S * 0.041, -0.026, 0.0012), v(S * 0.034, -0.032, 0.0036), v(S * 0.021, -0.019, 0.0060), v(S * 0.009, -0.005, 0.0040), v(0, 0, 0.0005)]);
      cord([v(0, 0, 0), v(S * 0.007, -0.010, 0.0030), v(S * 0.014, -0.028, 0.0050), v(S * 0.017, -0.046, 0.0055), v(S * 0.022, -0.062, 0.0030)], true); }
    cord([v(0.0005, 0.0060, -0.0030), v(0.0010, 0.0062, 0.0030), v(0, 0.0005, 0.0072), v(-0.0010, -0.0055, 0.0030), v(-0.0005, -0.0055, -0.0030)]); }
  yield;

  yield* underneath(foam, under, glass); const pics = yield* drawing();
  return { hide, boot, rims, flap, lining, strap, lace, foam, under, glass, also: { pics } };
}


// --- The sole ---------------------------------------------------------------------------

const LOW = traced([[10, 560], [22, 568], [45, 578], [85, 590], [130, 599], [200, 610], [300, 616], [400, 616], [560, 611], [580, 602], [600, 592], [647, 580], [683, 584], [720, 598], [767, 606], [900, 603], [950, 601], [975, 594], [995, 580]], 0.0010); // where it leaves the floor
const MOULD = [...flowing(level([[395, 500], [440, 530], [490, 570], [530, 583], [590, 586], [640, 573], [684, 577], [724, 591], [750, 576], [768, 547], [784, 536], [799, 545], [815, 562], [850, 568], [920, 564], [958, 547], [978, 520], [1010, 512]])), [1200, 512], [1200, 300], [395, 300]]; // the darker part, over the lighter one that meets the ground
const POD = [shape([[494, 548], [505, 526], [555, 504], [610, 495], [670, 493], [735, 503], [757, 526], [752, 556], [727, 583], [690, 570], [645, 563], [590, 577], [530, 574], [502, 562]]), shape([[806, 545], [822, 519], [860, 509], [930, 506], [966, 512], [972, 528], [950, 550], [915, 559], [850, 562], [818, 558]])];
const WINDOWS = [shape([[571, 554], [581, 543], [610, 530], [642, 526], [692, 530], [736, 535], [746, 544], [738, 556], [700, 553], [642, 550], [592, 562], [575, 563]]), shape([[823, 542], [831, 529], [862, 524], [930, 520], [951, 525], [956, 535], [945, 548], [920, 553], [852, 556], [830, 553]])], SLIT = shape([[204, 562], [222, 557], [262, 558], [306, 565], [332, 574], [328, 581], [298, 583], [250, 578], [216, 570]]);
const FLOWS = [...[0, 1, 2, 3].map((k) => [[30, 478 + 15 * k], [100, 505 + 14 * k], [190, 518 + 12 * k], [290, 517 + 12 * k], [370, 522 + 13 * k], [440, 553 + 9 * k], [482, 579 + 6 * k]].filter((_, i) => k < 2 || i > 2)), [[430, 512], [500, 500], [560, 489], [620, 482], [690, 482], [745, 488], [790, 474], [840, 455], [900, 446], [1020, 446]], [[757, 516], [800, 497], [850, 479], [900, 473], [1020, 474]], [[790, 526], [830, 503], [880, 491], [1020, 492]], [[762, 640], [770, 584], [784, 572], [796, 583], [804, 640]], [[960, 640], [972, 566], [985, 545], [994, 566], [998, 640]]].map((l) => flowing(level(l)));
/** The sole: all one wall, swelling out from the seam, with the grooves, the pods and the windows pressed into it. */
function* underneath(foam, under, glass) {
  const mould = new Outlines([MOULD]), pods = new Outlines(POD), panes = new Outlines(WINDOWS), slit = new Outlines([SLIT]), flows = new Outlines(FLOWS, true);
  const Q = Array.from({ length: 1000 }, (_, i) => { const s = (i / 1000) * long; return { s, ...OUTLINE.at(s) }; }), fold = (o) => min(o.s, long - o.s), out = (o) => 0.0062 + 0.0034 * step(0.140, 0.186, o.z) - 0.0006 * step(-0.030, -0.050, o.z), zz = (o) => o.z + o.nz * (out(o) + 0.002), rows = [], R = 60;
  const press = (px, py) => { pods.at(px, py); const pod = pods.at(px, py), w = panes.at(px, py), cut = slit.at(px, py), m = mould.at(px, py); flows.at(px, py); const g = flows.edge; return -0.0022 * step(-3, 9, pod) - 0.0042 * step(-1, 4, w) - 0.0050 * step(-1, 5, cut) - 0.0017 * exp(-((g / 3.6) ** 2)) * step(4, -8, pod) - 0.0008 * step(-2, 3, m); };
  const surface = (o, f) => { const y1 = SEAT(o.z) + 0.0012, y2 = LOW(zz(o)) + 0.0004, y = mix(y1, y2, f), r = 1 - (1 - min(1, f / 0.10)) ** 2, O = mix(out(o) * 0.45, out(o), sqrt(r)) + 0.0020 * sin(PI * f) + 0.0014 * f - 0.0034 * step(0.93, 1, f); return [O, y]; };
  const flat = (o, O, y) => [o.x + o.nx * O, y, o.z + o.nz * O], put = (kit, o, O, y, lay, light, m = 0) => { kit.across?.push(m); return kit.put(flat(o, O, y), lay, light); };
  yield;
  for (const [O, dy, light] of [[-0.0045, -0.0010, 0.45], [-0.0010, 0.0004, 0.6]]) rows.push(Q.map((o) => put(foam, o, O, SEAT(o.z) + dy, [fold(o), -0.01, 1, 1], light, mould.at(PX(zz(o)), PY(SEAT(o.z))) * SIZE)));
  for (let j = 0; j <= R; j++, yield) { const f = j / R; rows.push(Q.map((o) => {
    const [O, y] = surface(o, f), px = PX(zz(o)), py = PY(y), deep = press(px, py) * step(0, 0.05, f), tread = px > 372 && px < 572 && f > 0.90 ? step(0.55, 0.75, sin((px / 23) * TAU)) * step(0.90, 0.94, f) : 0; // small teeth along the ground
    return put(foam, o, O + deep - 0.0030 * tread, y, [fold(o), y, 1, 1], clamp(1 + deep * 95) * mix(1, 0.75, f) * (1 - 0.6 * tread), mould.at(px, py) * SIZE);
  })); }
  foam.skin(rows, { loop: true });
  // The clear windows, each a little pillow just inside its frame.
  for (const side of [1, -1]) for (const W of WINDOWS) { const c = W.reduce((m, p) => [m[0] + p[0] / W.length, m[1] + p[1] / W.length], [0, 0]), rings = [];
    for (let k = 0; k <= 6; k++) { const q = k / 6, scale = 1.03 * cos(q * PI * 0.5); rings.push(W.map(([x, y]) => { const px = mix(c[0], x, scale), py = mix(c[1], y, scale), s = sAt(side, Z(px)), o = { s, ...OUTLINE.at(s) }, y1 = SEAT(o.z) + 0.0012, y2 = LOW(zz(o)) + 0.0004, [O] = surface(o, clamp((Y(py) - y1) / (y2 - y1))); return glass.put(flat(o, O - 0.0052 + 0.0022 * sqrt(1 - scale * scale / 1.061), Y(py)), [px * SIZE, py * SIZE, 1, 1], mix(0.6, 1, q)); })); }
    glass.skin(rings, { loop: true, flip: side > 0 }); }
  yield;
  const row = Q.map((o) => put(under, o, surface(o, 1)[0] - 0.0004, LOW(zz(o)) + 0.0008, [o.x, o.z, 1, 1], 0.6)), base = Q.map((o) => put(under, o, out(o) - 0.0030, LOW(zz(o)), [o.x, o.z, 1, 1], 0.4)); under.skin([row, base], { loop: true });
  yield;
  // Closed off from side to side.
  const right = [], left = []; Q.forEach((o, i) => (o.x > middle(o.z) ? right : left).push(i)); right.sort((a, b) => Q[a].z - Q[b].z); const get = (k) => under.pos.slice(k * 3, k * 3 + 3), mate = (i) => left.reduce((b, k) => (abs(Q[k].z - Q[i].z) < abs(Q[b].z - Q[i].z) ? k : b), left[0]);
  under.skin(right.filter((_, k) => k % 5 === 0).map((i) => { const a = get(base[i]), b = get(base[mate(i)]); return Array.from({ length: 9 }, (_, q) => { const p = a.map((v, k) => mix(v, b[k], q / 8)); return under.put(p, [p[0], p[2], 1, 1], 0.32); }); }));
}


// --- What it is made of -----------------------------------------------------------------------

const f5 = (v) => v.toFixed(5), tone = { cage: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, mould: { value: new THREE.Color() } };
const WHERE = `vec2 where(vec4 l) { return clamp((vec2(${PX(0).toFixed(3)} - l.z / ${SIZE}, ${PY(0).toFixed(3)} - l.w / ${SIZE}) - vec2(${AREA[0]}., ${AREA[1]}.)) / vec2(${AREA[2]}., ${AREA[3]}.), .002, .998); }`;
const HIDE = `uniform sampler2D uOne, uTwo; uniform vec3 uCage, uDeep; varying float vAcross; float gCage, gDeep, gHole, gDull;
  ${WHERE}
  float on(float d, float w) { return clamp(d / max(w, .00012) + .5, 0., 1.); }
  float dash(float t) { return smoothstep(.40, .30, abs(fract(t / .0025) - .5)); }
  float relief(vec4 l, float w) {
    vec2 q = where(l); vec4 a = texture2D(uOne, q), b = texture2D(uTwo, q); float near = 1. - smoothstep(.0002, .0010, w), over = on(a.b, w), guard = on(a.r, w) * over, px = ${PX(0).toFixed(3)} - l.z / ${SIZE};
    float cage = on(a.g, w) * over * (1. - guard), tab = on(b.g, w) * over, let_ = on(a.a, w), port = let_ * step(300., px) * (1. - smoothstep(-.0062, -.0056, a.r)), top = let_ * step(px, 260.) * (1. - over), h = near * (.00003 * mist(l.xy * 1500.) + .00005 * mist(l.xy * 700.));
    // The toe: rubber ribs round the front, up to a line that climbs a little towards its tip.
    float rib = (1. - over) * on(${f5(Y(361))} + .10 * max(l.z - .150, 0.) - l.w, w), wave = sin((l.w - .16 * max(l.z - .165, 0.)) * ${f5(TAU / 0.0031)}); h += rib * .00055 * wave * smoothstep(.0016, .0004, w); h += .0010 * smoothstep(-.0004, .0008, a.a) * step(px, 260.) * (1. - over);
    gCage = max(cage, tab); gDeep = max(max(rib, top), port); gHole = 0.; gDull = max(max(cage, rib), max(tab, port)); gLine = max(gLine, rib * .35 * smoothstep(-.2, -1., wave));
    h += .0006 * smoothstep(-.0003, .0005, a.r) - .0005 * exp(-pow((a.g - .0004) / .0005, 2.)) * over * (1. - guard) - .0005 * exp(-pow(b.g / .0005, 2.)) * over; // where one lies on another
    // Two rows of stitches inside the edge of the loops, and along the top of the panel.
    float s = 0., free = (1. - cage) * (1. - guard) * over; for (int i = 0; i < 2; i++) { float o = float(i) * .0024; s = max(s, line(vAcross - .0022 - o, .00034, w) * dash(b.a + o * .5) * free * step(l.z, ${f5(Z(272))}) * step(${f5(Z(800))}, l.z)); s = max(s, line(a.r - .0020 - o, .00030, w) * dash(b.b + o * .5) * guard); s = max(s, line(a.b - .0018 - o, .00030, w) * dash(l.w + o * .5) * free * step(l.w, ${f5(Y(345))})); s = max(s, line(-a.g - .0024 - o, .00030, w) * dash(b.a + o * .5) * free * step(l.z, ${f5(Z(800))})); }
    s = max(s, line(b.r + .0046, .00026, w) * dash(b.a * .7 + l.w) * cage); // and one round each slot
    h -= .0005 * s; gLine = max(gLine, .55 * s);
    // Open mesh in the ports.
    vec2 g = vec2(l.z + l.w * .5, l.w) / vec2(.0026, .0022), c = fract(g) - .5; float hole = on(.0007 - length(c * vec2(.0026, .0022)), w) * port; h -= .0007 * hole; gHole = max(gHole, hole * near);
    return h;
  }`;
const PAINT = 'diffuseColor.rgb = mix(diffuseColor.rgb, uCage, gCage); diffuseColor.rgb = mix(diffuseColor.rgb, uDeep, gDeep); diffuseColor.rgb *= 1. - .75 * gHole;';
/** The cage and the toe, which know the drawing. */
const leather = () => {
  const mat = material({ relief: HIDE, rub: 0, roughness: 0.34, specularIntensity: 0.6, clip: 'if (texture2D(uTwo, where(vLay)).r > .0001) discard;' }), base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'skate-hide';
  mat.onBeforeCompile = (s) => {
    base(s); const [a, b] = art; Object.assign(s.uniforms, { uOne: { value: a }, uTwo: { value: b }, uCage: tone.cage, uDeep: tone.deep });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcross; varying float vAcross;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = aAcross;');
    s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= 1. - .62', `${PAINT}\ndiffuseColor.rgb *= 1. - .62`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .60, clamp(gDull, 0., 1.));');
  };
  return mat;
};
/** The sole, whose darker part is told apart by how far inside its edge a place is. */
const rubber = () => {
  const mat = material({ roughness: 0.55, specularIntensity: 0.45, rub: 0, relief: 'uniform vec3 uMould; varying float vAcross; float relief(vec4 l, float w) { return (1. - smoothstep(.0002, .0009, w)) * .00003 * mist(l.xy * 1300.); }' }), base = mat.onBeforeCompile; mat.customProgramCacheKey = () => 'skate-sole';
  mat.onBeforeCompile = (s) => {
    base(s); s.uniforms.uMould = tone.mould; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcross; varying float vAcross;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = aAcross;');
    s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= 1. - .62', 'diffuseColor.rgb = mix(diffuseColor.rgb, uMould, clamp(vAcross / max(fwidth(vAcross), .0002) + .5, 0., 1.));\ndiffuseColor.rgb *= 1. - .62');
  };
  return mat;
};
const plain = (o) => () => material({ rub: 0, ...o });
const MADE = {
  hide: leather,
  boot: plain({ roughness: 0.5, specularIntensity: 0.4, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0003, .0010, w), r = sin((l.y + l.x * .3) * 3600.); gLine = max(gLine, .30 * near * (.5 - .5 * r)); return near * r * .00016; }' }), // ribbed
  rims: plain({ roughness: 0.5, specularIntensity: 0.5, grain: 0.00001 }),
  flap: plain({ roughness: 0.34, specularIntensity: 0.6, relief: `float relief(vec4 l, float w) { // smooth, with a round ribbed badge let into it and a seam to either side
    float near = 1. - smoothstep(.0002, .0010, w), h = near * (.00003 * mist(l.xy * 1500.) + .00005 * mist(l.xy * 700.)), r = length((l.xy - vec2(0., .1130)) * vec2(1., .92)), in_ = smoothstep(.0002, -.0006, r - .0125), k = sin(l.y * 4200.);
    h += .0009 * exp(-pow((r - .0137) / .0012, 2.)) - .0010 * in_ + in_ * near * .00026 * k; gLine = max(gLine, in_ * mix(.35, .20 + .40 * (.5 - .5 * k), near));
    float s = abs(l.x) - .0190 - .06 * max(l.y - .090, 0.), d = smoothstep(.40, .30, abs(fract(l.y / .0025) - .5)); h -= .0007 * exp(-pow(s / .0009, 2.)); gLine = max(gLine, .5 * line(abs(s) - .0019, .00028, w) * d); return h; }` }),
  lining: plain({ roughness: 0.86, specularIntensity: 0.25, grain: 0.00005 }),
  strap: plain({ roughness: 0.7, specularIntensity: 0.3, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0003, .0011, w), m = step(.0022, l.z), r = sin(l.x * 2700.); gLine = max(gLine, .38 * near * m * (.5 - .5 * r)); return near * m * r * .00024; }' }),
  lace: plain({ roughness: 0.9, specularIntensity: 0.2, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0009, w), r = sin((l.x + l.y) * 3400.) * sin((l.x - l.y) * 3400.); gLine = max(gLine, .16 * near * (.5 - .5 * r)); return .00012 * near * r; }' }),
  foam: rubber,
  under: plain({ roughness: 0.8, specularIntensity: 0.3 }),
  glass: plain({ roughness: 0.10, specularIntensity: 0.9, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4, relief: 'float relief(vec4 l, float w) { return 0.; }' }),
};

export class Skates extends Pair {
  /** They come only in the colourways above, and everything but the windows is a tone of the one colour. */
  constructor(figure) { super(figure, { name: 'skates', make, use: ({ pics }) => { art = pics.map((d) => picture(d, WIDTH, HEIGHT)); }, made: MADE, deep: DEEP, ball: 0.088, inside: () => 0.040 }); this.broad = 0.086; }
  /** Room for the laces, which are finer than the skin that the denim is held off by. */
  spare(P, N, out) { const c = cos(this.turn), s = sin(this.turn); for (let v = 0; v < out.length; v++) if (out[v]) { const y = P[v * 3 + 1] / this.k; out[v] += 0.0055 * this.k * step(0.045, 0.065, y) * step(0.135, 0.105, y) * step(0.05, 0.40, N[v * 3 + 2] * c + N[v * 3] * s * sign(P[v * 3])); } }
  paint(color) {
    const way = Object.values(SKATES).find((w) => w.color === color) || SKATES['Hot pink'], swab = new THREE.MeshPhysicalMaterial(), set = (c, k) => { dye(swab, k, 0.3); c.value.copy(swab.color); };
    set(tone.cage, way.cage); set(tone.deep, way.deep); set(tone.mould, way.mould);
    const tint = { hide: way.color, flap: way.color, boot: way.deep, rims: way.deep, lining: way.deep, strap: way.deep, lace: way.lace, foam: way.sole, under: way.mould, glass: way.glass };
    for (const { name, mesh } of this.parts) dye(mesh.material, tint[name], 0.3);
  }
}
