// Her runners, after the owner's photos of a pair from around 2000: honeycomb mesh under smooth white overlays, silver bands, a
// padded collar, and a sculpted sole that is high at the heel and turns up at the toe. No letter on the side and no maker's name.
// Everything seen from the side was traced from one photo, so shapes are given as they lie there: 1000 across, downwards from 690.
// js/shoes.js puts them on her feet.
import * as THREE from 'three';
import { Kit, Pair, outline, widths, material, sin, cos, abs, min, max, hypot, sqrt, exp, PI, sign, clamp, mix, step, add, sub, cross, unit } from './shoes.js';

const DEEP = 0.0300, SIZE = 0.000272; // how thick the sole is under her foot, and what one step across the photo is in metres
const Z = (px) => (px - 17) * SIZE - 0.060, Y = (py) => (1168 - py) * SIZE - DEEP, PX = (z) => (z + 0.060) / SIZE + 17, PY = (y) => 1168 - (y + DEEP) / SIZE;
const spot = (z, y) => [PX(z) / 1000, (PY(y) - 690) / 500]; // where that is in the drawing below
/** A value that changes smoothly along the shoe, from its size at a few places. */
const along = (list, soft = 0.0025) => { const at = (z) => { let i = 0; while (i < list.length - 2 && z > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, clamp((z - a) / (b - a))); }; return (z) => { let sum = 0; for (let k = -4; k <= 4; k++) sum += at(z + k * soft); return sum / 9; }; };
const traced = (list, soft) => along(list.map(([x, y]) => [Z(x), Y(y)]), soft);

const OUTLINE = outline([[0.000, -0.0520], [0.024, -0.0455], [0.0345, -0.024], [0.0365, 0.008], [0.039, 0.040], [0.045, 0.072], [0.0505, 0.104], [0.0520, 0.136], [0.0465, 0.166], [0.028, 0.190], [-0.004, 0.2005], [-0.032, 0.189], [-0.0485, 0.158], [-0.0510, 0.120], [-0.046, 0.078], [-0.0405, 0.040], [-0.040, 0.004], [-0.0360, -0.024], [-0.024, -0.0455]]);
const WIDE = widths(OUTLINE), middle = (z) => { const [a, b] = WIDE(clamp(z, WIDE.heel + 0.002, WIDE.toe - 0.012)); return (a + b) / 2; };
// The top of her foot lies nearer the inside than the middle of the sole, so the tongue and the laces do too.
const LEAN = along([[0.080, -0.0100], [0.100, -0.0085], [0.122, -0.0040], [0.148, 0]]), spine = (z) => middle(z) + LEAN(z);


// --- The upper --------------------------------------------------------------------------

const SEAT = traced([[0, 996], [90, 1002], [130, 1018], [200, 1031], [330, 1036], [450, 1053], [560, 1066], [650, 1073], [760, 1073], [860, 1058], [960, 1038], [1000, 1034]]); // the top of the sole, where the upper goes in
// The top edge: round the collar, up to the first eyelet, and down beside the laces to where the two sides meet.
const EDGE = along([[-0.052, 0.0745], [-0.044, 0.0770], [-0.036, 0.0765], [-0.028, 0.0705], [-0.018, 0.0605], [-0.006, 0.0550], [0.010, 0.0548], [0.022, 0.0590], [0.034, 0.0675], [0.046, 0.0765], [0.056, 0.0765], [0.0714, 0.0705], [0.0877, 0.0630], [0.1122, 0.0530], [0.1258, 0.0475], [0.140, 0.0437], [0.153, 0.0408], [0.168, 0.0375]]);
// How far in the collar is, on the inside of her foot and the outside: her ankle isn't over the middle either.
const INNER = along([[-0.052, 0.0125], [-0.040, 0.0090], [-0.020, 0.0035], [0.000, 0.0018], [0.040, 0.0030]]), OUTSIDE = along([[-0.052, 0.0125], [-0.040, 0.0120], [-0.020, 0.0115], [0.010, 0.0105], [0.040, 0.0080]]);
const GAP = along([[0.030, 0.0260], [0.050, 0.0215], [0.070, 0.0170], [0.100, 0.0125], [0.122, 0.0085], [0.131, 0.0050], [0.137, 0]], 0.0012);
const ROUND = along([[-0.05, 38], [0.03, 34], [0.07, 55], [0.12, 78], [0.150, 90], [0.21, 90]]); // how far over the side has turned at its top, in degrees
/** The side of the shoe, `s` along the outline and `v` up from the sole. At the front the two sides meet along the middle. */
function wall(s, v) {
  const p = OUTLINE.at(s), t = step(0.018, 0.048, p.z), back = max(0, p.z - 0.140), zq = p.z - 0.0355 * (back / 0.0605) ** 1.5, side = p.x - middle(p.z) >= 0 ? 1 : -1, r = mix(INNER(p.z), OUTSIDE(p.z), step(-0.014, 0.014, p.x));
  const qx = mix(p.x - p.nx * r, spine(zq) + side * GAP(p.z), t), qz = mix(p.z - p.nz * r, zq, t), qy = EDGE(back ? zq : p.z), y0 = SEAT(p.z) - 0.0035, T = (ROUND(p.z) * PI) / 180, a = v * T, boxy = mix(1, 0.62, step(0.120, 0.190, p.z));
  const h = (1 - cos(a)) / (1 - cos(T)), u = (sin(a) / sin(T)) ** boxy, full = 0.0036 * sin(PI * min(1, v * 1.5)) * step(0.010, 0.040, p.z) * step(0.175, 0.130, p.z); // rounded out beside her foot, to leave room for a sock
  return [mix(p.x, qx, h) + p.nx * full, mix(y0, qy, u), mix(p.z, qz, h) + p.nz * full];
}
// The tongue, up the middle from where the sides meet, then clear of the shoe.
const TONGUE = new THREE.CatmullRomCurve3([[0.151, 0.0350], [0.1394, 0.0405], [0.1258, 0.0490], [0.1122, 0.0575], [0.0986, 0.0645], [0.0877, 0.0700], [0.0714, 0.0790], [0.0578, 0.0885], [0.0465, 0.0985]].map(([z, y]) => new THREE.Vector3(0, y, z)));
function tongue(t, x) {
  const p = TONGUE.getPoint(t), q = TONGUE.getTangent(t), end = clamp((1 - t) / 0.075), half = along([[0, 0.009], [0.25, 0.0165], [0.5, 0.0215], [0.75, 0.0245], [1, 0.0235]], 0.01)(t) * (0.58 + 0.42 * sqrt(1 - (1 - end) ** 2.4)), drop = 0.0155 * abs(x) ** 2.1;
  return [spine(p.z) + x * half, p.y - drop * abs(q.z), p.z - drop * abs(q.y) * 0.8]; // it curls round in the direction it faces away from
}


// --- The drawing of its side --------------------------------------------------------------

const SMOOTH = [ // the white overlays
  [[148, 800], [158, 824], [130, 838], [112, 850], [101, 872], [100, 895], [110, 922], [135, 955], [165, 990], [195, 1015], [240, 1036], [240, 1066], [92, 1066], [99, 1008], [85, 975], [75, 940], [66, 900], [66, 862], [78, 838], [100, 815], [122, 796]],
  [[425, 748], [385, 783], [370, 802], [364, 825], [345, 850], [310, 870], [283, 894], [272, 915], [275, 935], [290, 955], [318, 985], [333, 1005], [330, 1030], [318, 1066], [430, 1085], [560, 1100], [674, 1106], [660, 1074], [650, 1063], [600, 1052], [520, 1029], [440, 1005], [395, 985], [365, 960], [350, 935], [350, 910], [365, 888], [400, 868], [440, 853], [480, 840], [520, 828], [556, 814], [556, 780], [500, 745]],
  [[640, 918], [662, 893], [688, 866], [730, 868], [768, 896], [776, 916], [764, 934], [735, 945], [700, 955], [672, 968], [664, 985], [672, 1005], [700, 1035], [740, 1062], [792, 1083], [792, 1110], [670, 1110], [655, 1070], [630, 1035], [608, 1005], [603, 985], [606, 965], [620, 943]],
  [[962, 920], [945, 952], [900, 981], [850, 993], [812, 1000], [803, 1009], [810, 1023], [838, 1041], [870, 1055], [896, 1066], [896, 1096], [1060, 1096], [1060, 900], [985, 900]],
];
const SILVER = [
  [[430, 853], [480, 838], [520, 826], [556, 805], [600, 815], [655, 845], [684, 880], [650, 910], [640, 897], [610, 880], [560, 863], [500, 852]],
  [[96, 860], [130, 862], [200, 882], [276, 902], [290, 950], [335, 1000], [335, 1050], [284, 1050], [297, 1010], [288, 988], [255, 965], [200, 930], [150, 912], [100, 905]],
  [[56, 850], [70, 850], [70, 900], [80, 940], [90, 975], [103, 1020], [80, 1012], [65, 965], [53, 915]],
  [[755, 948], [770, 920], [792, 900], [806, 922], [850, 928], [900, 934], [950, 940], [928, 960], [890, 949], [830, 941]],
  [[672, 1000], [690, 1010], [720, 1028], [760, 1039], [806, 1020], [840, 1042], [884, 1060], [874, 1090], [780, 1092], [700, 1040]],
];
const ACCENT = [
  [[52, 915], [58, 928], [67, 960], [76, 985], [88, 1014], [79, 1014], [64, 978], [54, 945]], // up the back
  [[372, 880], [346, 908], [346, 938], [366, 966], [384, 975], [369, 946], [364, 926], [368, 904], [388, 872]], // and inside the curve of each window in the mesh
  [[684, 960], [660, 976], [662, 996], [690, 1026], [704, 1034], [684, 1003], [677, 988], [682, 972], [700, 954]],
  [[68, 1083], [76, 1073], [105, 1070], [150, 1077], [185, 1092], [203, 1104], [195, 1108], [150, 1109], [110, 1104], [80, 1095]], // the window in the heel of the sole
];
const SHANK = [[[314, 1093], [326, 1087], [370, 1085], [430, 1096], [470, 1116], [500, 1140], [500, 1230], [350, 1230], [345, 1160], [362, 1137], [345, 1114]]]; // the brace under the arch
const TOP = [[[760, 700], [768, 936], [800, 930], [840, 935], [895, 943], [950, 952], [1100, 960], [1100, 700]]]; // the top of the toe, inside the silver, where the mesh is laid from above and not round the side
const GROOVES = [
  [[93, 868], [101, 915], [130, 955], [168, 995], [205, 1026]], [[82, 880], [90, 928], [115, 972], [152, 1010]], [[372, 818], [430, 806], [500, 800]], [[362, 838], [430, 826], [520, 808]], [[640, 938], [680, 922], [745, 912]], [[618, 962], [648, 940], [700, 936], [752, 926]],
  // in the sole
  [[-20, 1040], [80, 1036], [150, 1050], [230, 1085], [300, 1112]], [[-20, 1100], [60, 1106], [130, 1124], [220, 1136], [290, 1130]], [[245, 1058], [330, 1062], [450, 1080], [560, 1092], [650, 1108], [760, 1106], [850, 1088], [935, 1062]], [[490, 1100], [545, 1120], [575, 1146]], [[655, 1112], [690, 1130], [712, 1150]], [[575, 1128], [660, 1132], [790, 1122]], [[820, 1096], [850, 1108], [876, 1122]], [[890, 1092], [950, 1070]],
];
const HOLES = [[90, 915], [103, 935], [121, 953], [357, 974], [376, 988], [401, 1001], [832, 1015], [868, 1005], [903, 994], [928, 1005], [895, 1015], [860, 1028]];

/** How far inside each of those every place is, in metres, and how far along the edge of an overlay, for its stitches. */
let art = null;
function drawing() {
  if (art) return art;
  const W = 640, H = 320, FAR = 16, size = W * H, soften = (P, open) => { for (let k = 0; k < 2; k++) { const Q = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (open && i === P.length - 1) return; Q.push([mix(a[0], b[0], 0.25), mix(a[1], b[1], 0.25)], [mix(a[0], b[0], 0.75), mix(a[1], b[1], 0.75)]); }); P = open ? [P[0], ...Q, P.at(-1)] : Q; } return P; };
  const lay = (shapes, out, k, open, run) => { for (let i = 0; i < size; i++) out[i * 4 + k] = -FAR;
    for (const shape of shapes) {
      const P = soften(shape, open), n = P.length, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), i0 = max(0, Math.floor(((min(...xs) - FAR) / 1000) * W)), i1 = min(W - 1, Math.ceil(((max(...xs) + FAR) / 1000) * W)), j0 = max(0, Math.floor(((min(...ys) - FAR - 690) / 500) * H)), j1 = min(H - 1, Math.ceil(((max(...ys) + FAR - 690) / 500) * H));
      const long = [0]; for (let q = 0; q < n; q++) { const a = P[q], b = P[(q + 1) % n]; long.push(long[q] + hypot(b[0] - a[0], b[1] - a[1])); }
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = ((i + 0.5) / W) * 1000, y = ((j + 0.5) / H) * 500 + 690; let best = 1e9, inside = false, at = 0;
        for (let q = 0; q < n - (open ? 1 : 0); q++) {
          const a = P[q], b = P[(q + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)), dx = x - a[0] - ex * t, dy = y - a[1] - ey * t, d = dx * dx + dy * dy;
          if (d < best) { best = d; at = mix(long[q], long[q + 1], t); } if (!open && a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / ey) * ex) inside = !inside;
        }
        const d = clamp(inside ? sqrt(best) : -sqrt(best), -FAR, FAR), o = (j * W + i) * 4; if (d > out[o + k]) { out[o + k] = d; if (run !== undefined) out[o + run] = at; }
      }
    } };
  const A = new Float32Array(size * 4), B = new Float32Array(size * 4);
  lay(SMOOTH, A, 0, false, 3); lay(SILVER, A, 1); lay(ACCENT, A, 2); lay(SHANK, B, 0); lay(GROOVES, B, 1, true); lay(HOLES.map(([x, y]) => [[x, y], [x + 0.01, y]]), B, 2, true); lay(TOP, B, 3);
  const pic = (a) => { const t = new THREE.DataTexture(Uint16Array.from(a, (v) => THREE.DataUtils.toHalfFloat(v * SIZE)), W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return (art = [pic(A), pic(B)]);
}


// --- Making it ------------------------------------------------------------------------------

function make() {
  const cloth = new Kit(), upper = new Kit(), foam = new Kit(), tread = new Kit(), lace = new Kit(), { long } = OUTLINE, N = 640, M = 40, at = (i) => ((i % N) / N) * long, P = Array.from({ length: N }, (_, i) => OUTLINE.at(at(i)));
  const PLAIN = [0.985, 0.74]; // a place in the drawing where there is nothing but smooth white
  // The sides, all in one piece, turned in along the top edge. `lay` is along, up, and where it is in the drawing.
  const high = Array(N).fill(0), rows = [], fold = (i) => min(at(i), long - at(i)); // measured from the back of the heel both ways, so no seam shows there
  for (let j = 0; j <= M + 2; j++) rows.push(P.map((o, i) => {
    let p = wall(at(i), min(1, j / M)); if (j) { const q = wall(at(i), min(1, j / M) - 1 / M); if (j <= M) high[i] += hypot(...sub(p, q)); }
    const turn = max(0, j - M); if (turn) p = add(p, [-sign(p[0] - spine(p[2])) * 0.0005 * turn, -0.0012 * turn, 0]);
    return upper.put(p, [fold(i), high[i], ...spot(p[2], p[1])], mix(0.55, 1, step(0, 0.14, j / M)) * (turn ? 0.6 : 1));
  }));
  upper.skin(rows, { loop: true, flip: true });
  // How high the shoe is above each place, for whatever lies over it.
  const G = 0.0015, top = new Map(), key = (x, z) => Math.round(x / G) * 1000 + Math.round(z / G), mark = (p) => { const k = key(p[0], p[2]); if (!(top.get(k) >= p[1])) top.set(k, p[1]); };
  for (let i = 0; i < N; i++) if (P[i].z > 0.03) for (let j = 40; j <= 100; j++) mark(wall(at(i), j / 100));
  const over = (x, z, map = top) => { let y = 0, sum = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const h = map.get(key(x + a * G, z + b * G)); if (h === undefined) continue; const w = exp(-(a * a + b * b) / 3); y += h * w; sum += w; } return sum ? y / sum : 0; };
  const shell = new Map(top); // just the two sides, before the tongue

  // The collar: soft and thick, lined in the colour.
  const rim = []; for (let i = 0; i < N; i++) if (P[i].z < 0.052) rim.push(i); const first = rim.findIndex((v, k) => k && v - rim[k - 1] > 1), order = first < 0 ? rim : [...rim.slice(first), ...rim.slice(0, first)];
  cloth.skin(Array.from({ length: 17 }, (_, j) => order.map((i) => {
    const a = (j / 8) * PI, o = P[i], thick = 0.0040 * step(0.053, 0.030, o.z) + 0.0008, e = wall(at(i), 1), inwards = min(1, j / 8), v = clamp((j - 8) / 8);
    // Over the edge and then down inside.
    const p = j <= 8 ? add(add(e, [-o.nx, 0, -o.nz], (1 - cos(a)) * 0.5 * thick * 1.5), [0, 1, 0], sin(a) * thick * 0.75 - 0.0004) : (() => { const q = wall(at(i), 1 - v * 0.9); return [q[0] - o.nx * thick * 1.5, q[1] - 0.0004, q[2] - o.nz * thick * 1.5]; })();
    return cloth.put(p, [at(i), j * 0.003, 1, 1], mix(1, 0.32, v) * mix(1, 0.92, inwards));
  })));

  // The tongue, padded, smooth outside and lined in the colour.
  const T = 70, C = 28, face = [], lining = [];
  for (let j = 0; j <= T; j++) { const t = j / T, a = [], b = []; for (let i = 0; i <= C; i++) {
    const x = sin(((i / C) * 2 - 1) * PI / 2), p = tongue(t, x), past = abs(p[0] - spine(p[2])) - GAP(p[2]), cover = p[2] > 0.054 ? over(p[0], p[2], shell) : 0; if (cover) p[1] = mix(p[1], min(p[1], cover - 0.0026 - 0.9 * max(0, past)), step(-0.0015, 0.0010, past) * step(0.054, 0.062, p[2])); // it goes in under the sides
    const n = unit(cross(sub(tongue(min(1, t + 0.01), x), tongue(max(0, t - 0.01), x)), sub(tongue(t, min(1, x + 0.02)), tongue(t, max(-1, x - 0.02))))), up = n[1] < 0 ? n.map((v) => -v) : n, d = min(1 - abs(x), (1 - t) * 5), fat = sqrt(1 - (1 - clamp(d / 0.22)) ** 2), f = add(p, up, 0.0010 * fat); mark(f);
    a.push(upper.put(f, [x * 0.02, t * 0.13, ...PLAIN], mix(0.62, 1, step(0.45, 0.80, t)) * mix(0.8, 1, 1 - abs(x))));
    b.push(cloth.put(add(p, up, -0.0050 * fat * step(0.55, 0.8, t) - 0.0002), [x * 0.02, t * 0.13, 1, 1], 0.7));
  } face.push(a); lining.push(b); }
  upper.skin(face); cloth.skin(lining, { flip: true });

  // The sole. Its underside, from the photo: rounded at the heel, hollow under the arch, and turned up at the toe.
  const LOW = traced([[0, 1122], [20, 1138], [60, 1156], [130, 1167], [330, 1167], [350, 1160], [385, 1142], [430, 1120], [460, 1126], [490, 1150], [540, 1166], [700, 1168], [780, 1163], [850, 1145], [900, 1116], [950, 1082], [985, 1048]], 0.0012), OUTER = 0.0042;
  const NOTCH = [185, 342, 552, 632, 718, 796, 868].map(Z), cut = (z) => max(...NOTCH.map((c, i) => step(0.0024, 0.0013, abs(z - c)) * (i % 2 ? 1 : 0.6)));
  // How far it stands out from the upper on its way down, at the heel, the middle and the toe.
  const out = (o, f) => { const heel = step(0.02, -0.045, o.z), toe = step(0.165, 0.198, o.z); return mix(0.0036, 0.0062, f) + heel * (0.0058 * step(0.25, 0.85, f) - 0.0012 * exp(-(((f - 0.24) / 0.12) ** 2))) - 0.0020 * exp(-(((f - 0.34) / 0.16) ** 2)) * (1 - toe) - toe * 0.0020 * f; };
  const F = 26, body = [], under = [];
  for (let j = 0; j <= F + 3; j++) body.push(P.map((o, i) => {
    const y1 = SEAT(o.z), y2 = LOW(o.z) + OUTER, f = clamp((j - 3) / F), a = j < 3 ? [[-0.0090, -0.0030], [-0.0002, -0.0026], [0.0016, -0.0004]][j] : null, O = a ? a[0] : out(o, f) - 0.0012 * (1 - min(1, f * F / 2)) ** 2, y = a ? y1 + a[1] : mix(y1 - 0.0002, y2, f);
    return foam.put([o.x + o.nx * O, y, o.z + o.nz * O], [fold(i), y, ...spot(o.z + o.nz * O, y)], a ? [0.4, 0.5, 0.75][j] : mix(1, 0.86, f));
  }));
  foam.skin(body, { loop: true, flip: true });
  // The rubber under it, in blocks, and the underside of the arch.
  const B = [[0, 0, 0.8], [0.0006, -0.0004, 1], [0.0007, -0.0022, 1], [0.0002, -0.0036, 0.9], [-0.0014, -0.0042, 0.7], [-0.0130, -0.0042, 0.45], [-0.0145, -0.0010, 0.3], [-0.0240, -0.0008, 0.3]];
  for (const [O, dy, light] of B) under.push(P.map((o, i) => { const c = cut(o.z) * step(0, -0.001, dy), Q = out(o, 1) + mix(O, min(O, -0.0045), c), y = LOW(o.z) + OUTER + mix(dy, max(dy, -0.0004), c); return tread.put([o.x + o.nx * Q, y, o.z + o.nz * Q], [at(i), y, 1, 1], mix(light, 0.35, c)); }));
  tread.skin(under, { loop: true, flip: true });
  { const row = under.at(-1), across = 12, half = N; // closed off underneath, from side to side
    const mate = (i) => { let best = 0, d = 9; for (let k = 0; k < half; k += 1) { if (sign(P[k].x - middle(P[k].z)) === sign(P[i].x - middle(P[i].z))) continue; const e = abs(P[k].z - P[i].z); if (e < d) { d = e; best = k; } } return best; };
    const right = []; for (let i = 0; i < N; i++) if (P[i].x > middle(P[i].z)) right.push(i); right.sort((a, b) => P[a].z - P[b].z);
    const get = (k) => tread.pos.slice(k * 3, k * 3 + 3); tread.skin(right.filter((_, k) => k % 3 === 0).map((i) => { const a = get(row[i]), b = get(row[mate(i)]); return Array.from({ length: across + 1 }, (_, q) => { const p = a.map((v, k) => mix(v, b[k], q / across)); return tread.put(p, [p[0], p[2], 1, 1], 0.32); }); })); }
  // It is carried up over the toe as a guard.
  const FROM = 0.183, tip = []; for (let i = 0; i < N; i++) if (P[i].z > FROM) tip.push(i);
  tread.skin(Array.from({ length: 15 }, (_, j) => tip.map((i) => {
    const o = P[i], reach = step(FROM + 0.001, 0.2000, o.z), y0 = LOW(o.z) + OUTER - 0.0006 - 0.0030 * reach, y1 = mix(y0 + 0.0004, Y(1000), reach ** 1.2), f = j / 14, y = mix(y0, y1, f), seat = SEAT(o.z), onto = step(seat, seat + 0.010, y); let v = 0; while (v < 0.7 && wall(at(i), v)[1] < y) v += 0.01;
    const w = wall(at(i), v), O = out(o, clamp((seat - y) / (seat - y0))), foot = [o.x + o.nx * O, y, o.z + o.nz * O], p = foot.map((q, k) => mix(q, w[k], onto)), lip = sqrt(1 - (1 - clamp(min(f, 1 - f) / 0.16)) ** 2) * reach ** 0.5;
    return tread.put(add([p[0], y, p[2]], [o.nx, 0.15, o.nz], mix(-0.0010, 0.0021, lip)), [at(i), y, 1, 1], 1);
  })), { flip: true });

  // The laces, from side to side over the tongue, crossing in the middle.
  const cord = (path, wide = 0.0052) => { const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = Math.ceil(c.getLength() / 0.0011), pts = c.getSpacedPoints(n).map((v) => v.toArray()); lace.strip(pts.map((p, i) => { const t = unit(sub(pts[min(n, i + 1)], pts[max(0, i - 1)])), up = [0, 0.86, 0.5], s = unit(cross(up, t)); return { p, n: unit(cross(t, s)) }; }), wide, 0.0021, { ends: 0.7, shade: (_, a) => mix(1, 0.72, abs(a) ** 3) }); };
  const eyes = [0.0655, 0.0815, 0.0975, 0.1130, 0.1275], hole = (z, side, more = 0.0050) => [spine(z) + side * (GAP(z) + more), z];
  const lay = (a, b, up) => cord(Array.from({ length: 13 }, (_, i) => { const t = i / 12, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t) + 0.0012 * sin(PI * t); return [x, max(over(x, z), over(mix(spine(z), x, 0.8), z) - 0.002) + (i % 12 ? 0.0004 + up * sin(PI * t) : -0.0010), z]; }));
  for (let i = 0; i + 1 < eyes.length; i++) { lay(hole(eyes[i + 1], -1), hole(eyes[i], 1), 0.0004); lay(hole(eyes[i + 1], 1), hole(eyes[i], -1), 0.0024); }
  lay(hole(eyes.at(-1) + 0.002, -1), hole(eyes.at(-1) + 0.002, 1), 0.0004);
  // Tied in a bow at the top.
  const kz = 0.0640, kx = spine(kz), ky = over(kx, kz) + 0.0024; lay(hole(eyes[0], -1), [kx, kz], 0.0006); lay(hole(eyes[0], 1), [kx, kz], 0.0006);
  for (const s of [-1, 1]) {
    const rest = (x, z, h = 0.0016) => { const X = kx + s * x; return [X, max(over(X, z) + h, ky - 0.62 * max(0, x - 0.012) - 0.004), z]; };
    cord([[kx, ky + 0.0010, kz], [kx + s * 0.010, ky + 0.0040, kz - 0.001], rest(0.022, kz - 0.001, 0.0040), rest(0.032, kz + 0.006, 0.0026), rest(0.029, kz + 0.014, 0.0022), rest(0.016, kz + 0.010, 0.0034), [kx, ky + 0.0008, kz + 0.002]], 0.0050);
    cord([[kx, ky + 0.0004, kz + 0.001], rest(0.009, kz + 0.012, 0.0036), rest(0.019, kz + 0.026, 0.0030), rest(0.026, kz + 0.037, 0.0022)], 0.0048);
  }
  cord([[kx - 0.0052, ky, kz + 0.001], [kx - 0.002, ky + 0.0036, kz + 0.0005], [kx + 0.002, ky + 0.0036, kz + 0.0005], [kx + 0.0052, ky, kz + 0.001]], 0.0068);

  // The loop at the back, to pull them on by.
  const loop = new THREE.CatmullRomCurve3([[62, 878], [60, 850], [61, 815], [67, 782], [76, 766], [83, 778], [86, 800], [90, 822]].map(([x, y]) => new THREE.Vector3(0, Y(y), Z(x))), false, 'centripetal').getSpacedPoints(48).map((v) => v.toArray());
  cloth.strip(loop.map((p, i) => { const t = unit(sub(loop[min(48, i + 1)], loop[max(0, i - 1)])); return { p, n: unit(cross([1, 0, 0], t)) }; }), 0.0075, 0.0009);
  upper.across = upper.shade.map((_, i) => upper.pos[i * 3]); // how far each point is from the middle, for the mesh on the toe
  return { cloth, upper, foam, tread, lace };
}


// --- What it is made of -----------------------------------------------------------------------

const HUE = { value: new THREE.Color() }; // the colour chosen, for the parts drawn on the side
/** A material that knows the drawing. `paint` gives the colour of each place, and `sheen` how rough and how metallic it is. */
const drawn = ({ paint, sheen, over, ...m }) => {
  const mat = material(m), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    base(s); const [a, b] = drawing(); Object.assign(s.uniforms, { uArt: { value: a }, uMore: { value: b }, uHue: HUE });
    if (over) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aAcross; varying float vAcross;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = aAcross;'); s.fragmentShader = s.fragmentShader.replace('float hx = relief(vLay + lx, w), hy = relief(vLay + ly, w);', 'gX = vAcross + dFdx(vAcross); float hx = relief(vLay + lx, w); gX = vAcross + dFdy(vAcross); float hy = relief(vLay + ly, w); gX = vAcross;'); }
    s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${sheen}`).replace('diffuseColor.rgb *= 1. - .62', `${paint}\ndiffuseColor.rgb *= 1. - .62`);
  };
  return mat;
};
const ON = 'float on(float d, float w) { return clamp(d / max(w, .00012) + .5, 0., 1.); }';
const UPPER = `uniform sampler2D uArt, uMore; uniform vec3 uHue; varying float vAcross; float gHole, gSew, gX, gWide;
  ${ON}
  /** The mesh: how far from the middle of the nearest hole, in rows set half a step apart. */
  float comb(vec2 p) { p /= vec2(.0036, .0033); vec2 r = vec2(1., 1.732), h = r * .5, a = mod(p, r) - h, b = mod(p - h, r) - h; return sqrt(min(dot(a, a), dot(b, b))); }
  float relief(vec4 l, float w) {
    vec4 a = texture2D(uArt, l.zw); vec4 m = texture2D(uMore, l.zw); float smooth_ = on(a.r, w), band = on(a.g, w) * (1. - smooth_), h = 0.;
    float fine = 1. - smoothstep(.0007, .0016, m.a > 0. ? gWide : w), hole = smoothstep(.42, .28, comb(m.a > 0. ? vec2(l.z * .272, gX) : l.xy)) * fine * (1. - smooth_) * (1. - band); gHole = max(gHole, mix(.30 * (1. - smooth_) * (1. - band), hole, fine));
    h += .0012 * smoothstep(-.0005, .0007, a.r) + .0005 * smoothstep(-.0004, .0004, a.g) * (1. - smooth_) - .0006 * hole; // each layer lies on the one before
    h -= .0009 * exp(-pow(m.g / .0011, 2.)) * smooth_ + .0011 * smoothstep(-.0010, -.0003, m.b) * smooth_;
    h += .00010 * (1. - smoothstep(.0002, .0006, w)) * band * sin(l.x * 5200.) * sin(l.y * 5200.);
    float dash = smoothstep(.43, .36, abs(fract((l.z > .93 ? l.x : a.a) / .0030) - .5)), sewn = line(a.r - .0021, .00026, w) * dash; gSew = max(gSew, sewn); h -= .0003 * sewn;
    gSew = max(gSew, smoothstep(-.0010, -.0005, m.b) * smooth_ * 1.6);
    return h;
  }`;
const MADE = {
  cloth: () => material({ roughness: 0.92, specularIntensity: 0.25, grain: 0.00010, rub: 0, sheen: 0.4, sheenRoughness: 0.6 }),
  upper: () => drawn({ over: true, relief: UPPER, rub: 0, roughness: 0.5, specularIntensity: 0.5, envMapIntensity: 1.1, color: '#ffffff',
    paint: `vec4 A = texture2D(uArt, vLay.zw); vec3 M = texture2D(uMore, vLay.zw).rgb; float pw = fwidth(A.r) + .00005, lea = on(A.r, pw), sil = on(max(A.g, min(A.r + .0011, .0011)), pw) * (1. - lea), acc = on(A.b, pw) * (1. - lea); sil *= 1. - acc;
      gHole = gSew = 0.; gX = vAcross; vec2 flat_ = vec2(vLay.z * .272, vAcross); gWide = max(length(dFdx(flat_)), length(dFdy(flat_))); relief(vLay, clamp(max(length(dFdx(vLay.xy)), length(dFdy(vLay.xy))), .00003, .01));
      vec3 tone = mix(vec3(.80, .79, .75), vec3(.37, .37, .365), gHole * (1. - acc)); tone = mix(tone, vec3(.50, .515, .53), sil); tone = mix(tone, uHue, acc); tone = mix(tone, vec3(.86, .86, .85), lea);
      tone *= 1. - .30 * exp(-abs(A.r + .0004) / .0005) * (1. - lea); tone *= 1. - .42 * min(gSew, 1.4); diffuseColor.rgb = tone;`,
    sheen: 'metalnessFactor = .55 * sil; roughnessFactor = mix(mix(.85, .36, sil), .40, lea);' }),
  foam: () => drawn({ rub: 0, roughness: 0.78, specularIntensity: 0.35, color: '#ffffff',
    relief: `uniform sampler2D uArt, uMore; uniform vec3 uHue; ${ON}
      float relief(vec4 l, float w) { float a = l.w > .7 ? texture2D(uArt, l.zw).b : -.004; vec3 m = texture2D(uMore, l.zw).rgb; return -.0016 * smoothstep(-.0006, .0010, a) + .0010 * smoothstep(-.0008, .0008, m.r) - .0015 * exp(-pow(m.g / .0017, 2.)) + .00005 * (1. - smoothstep(.0002, .0009, w)) * smoothstep(.0004, -.0004, a) * mist(l.xy * 1300.); }`,
    paint: `float A = vLay.w > .7 ? texture2D(uArt, vLay.zw).b : -.004; vec3 M = texture2D(uMore, vLay.zw).rgb; float pw = fwidth(A) + .00005, lens = on(A, pw), arch = on(M.r, fwidth(M.r) + .00005);
      vec3 tone = mix(vec3(.80, .765, .69), vec3(.46, .465, .47), arch); tone *= 1. - .22 * exp(-pow(M.g / .0012, 2.)); tone = mix(tone, uHue, lens); tone *= 1. - .45 * exp(-abs(A) / .0006); diffuseColor.rgb = tone;`,
    sheen: 'roughnessFactor = mix(.78, .22, lens);' }),
  tread: () => material({ color: '#1d1e20', roughness: 0.8, specularIntensity: 0.35, grain: 0.00008, rub: 0 }),
  lace: () => material({ color: '#efece4', roughness: 0.95, specularIntensity: 0.2, rub: 0, relief: 'float relief(vec4 l, float w) { float near = 1. - smoothstep(.0002, .0006, w); return .00016 * near * sin((l.x + abs(l.y)) * 5600.) * sin((l.x - abs(l.y)) * 5600.); }' }),
};

export class Runners extends Pair {
  constructor(figure) { super(figure, { make, made: MADE, deep: DEEP, ball: 0.088 }); }
  /** The colour goes on the lining, the loop and the parts picked out on the side. The rest stays white and silver. */
  wear(color) { super.wear(color); if (this.on) HUE.value.copy(this.parts[0].mesh.material.color); }
}
