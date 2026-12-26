// The flash on the wall: thirty designs after cybersigilism, all claws, barbs and webbed bone, drawn with the pen in ink.js.
// They sit about the middle of a 512 x 512 square, y down. The ones after a mirror() are drawn on the right first.
import { Ink } from './ink.js';

const { sin, cos, PI } = Math, UP = -PI / 2, DOWN = PI / 2;
const arc = (r, a, b, x = 0, y = 0, sq = 1) => Array.from({ length: 13 }, (_, i) => { const t = a + ((b - a) * i) / 12; return [x + cos(t) * r, y + sin(t) * r * sq]; });
/** A knot of bone with claws going out of it: `rays` are [direction, length, curl]. */
const knot = (g, x, y, rays, w = 14) => rays.map(([a, len, curl = 0, more = 1]) => g.grow([x, y], a, len, w * more, curl, { lean: 0.08, root: 1, web: 17 }));

const LINE = { line: 3, rough: 1.6, slim: 0.9 }, SOLID = { rough: 0.7, slim: 0.76 };

export const SIGILS = {
  // Tall ones, for a back or a limb.
  'c-spine': ['Spine', (g) => {
    g.path([[0, -254], [0, -100], [0, 90], [0, 254]], 21, { both: true, lean: 0.4, barb: 0 }); let last = null;
    for (let i = 0; i < 9; i++) {
      const y = -192 + i * 43, s = 0.52 + 0.48 * sin((PI * (i + 1.4)) / 10.5), c = g.grow([0, y], -0.62, 128 * s, 19 * s, 2.5, { lean: 0.15, root: 1, barb: 2 });
      g.grow([0, y + 17], 0.35, 50 * s, 10, 1.3, { barb: 0 }); if (last && i < 8) g.tie(last, 0.42, c, 0.3, 9, -0.12); last = c;
    }
    g.grow([0, 188], 0.95, 74, 13, 0.9, { barb: 1 }); g.grow([0, -196], -1.15, 62, 11, -0.7, { barb: 1 }); g.mirror();
  }, LINE, 3],
  'c-needle': ['Needle', (g) => {
    const c = g.path([[-34, 254], [-26, 130], [12, 20], [-6, -90], [34, -254]], 24, { both: true, lean: 0.45, barb: 5 });
    const [a, b, d, e] = [g.grow(g.at(c, 0.36)[0], -0.5, 150, 17, -1.5), g.grow(g.at(c, 0.42)[0], PI + 0.5, 142, 16, 1.7), g.grow(g.at(c, 0.60)[0], -2.6, 128, 14, 1.35), g.grow(g.at(c, 0.30)[0], 0.7, 122, 14, 1.2)];
    g.grow(g.at(a, 0.42)[0], 0.5, 62, 11, 1.4); g.grow(g.at(b, 0.4)[0], 2.6, 74, 11, -1.4); g.grow(g.at(c, 0.7)[0], -0.7, 84, 11, -1.2); g.grow(g.at(c, 0.2)[0], 2.5, 66, 10, -1.2);
    g.tie(b, 0.48, d, 0.36, 9, 0.2); g.tie(a, 0.26, c, 0.62, 9, 0.25); g.grow(g.at(e, 0.35)[0], 1.7, 58, 8, 0.8);
  }, SOLID, 5],
  'c-helix': ['Helix', (g) => {
    const wave = (k) => Array.from({ length: 21 }, (_, i) => [k * 52 * sin((i / 20) * PI * 3.5) * (0.45 + 0.55 * sin((i / 20) * PI)) - k * 26 * Math.abs(i / 10 - 1) ** 5, -248 + i * 24.8]), [a, b] = [1, -1].map((k) => g.path(wave(k), 19, { both: true, lean: 0.5, barb: 7 }));
    for (const t of [0.2, 0.25, 0.375, 0.43, 0.49, 0.64, 0.7, 0.76]) g.tie(a, t, b, t, 7);
    for (const [c, k] of [[a, 1], [b, -1]]) g.claws(c, { n: 4, a: 0.14, b: 0.86, len: (t, i) => 84 - i * 4, w: 13, side: 0, sweep: (t, i) => 1.1 * k * (i % 2 ? 1 : -1) * (i % 2 ? 1 : -1), curl: (t, i) => 1.7 * k, barb: 1 });
  }, LINE, 11],
  'c-vein': ['Vein', (g) => {
    knot(g, 34, -128, [[-1.35, 122, -0.35], [-2.5, 92, 0.7], [-0.45, 74, -0.8, 0.8], [0.55, 96, -0.35], [2.7, 78, 1.9, 0.8], [1.95, 84, -0.5]], 17);
    knot(g, -6, -16, [[-2.2, 98, 0.5], [-0.75, 74, -0.9, 0.8], [0.9, 92, 0.8], [2.75, 82, -1.0], [1.75, 90, 0.3], [-1.1, 96, -0.2]], 16);
    g.path([[34, -128], [6, -76], [-6, -16], [-24, 40], [-20, 88], [14, 158]], 15, { waist: 0.2, web: 17, barb: 3 });
    const a = knot(g, -20, 88, [[-2.35, 76, 1.2], [2.6, 86, -0.8], [0.15, 88, -1.4], [1.25, 98, 0.35], [-1.35, 90, 0.2]], 16), b = knot(g, 14, 158, [[1.35, 104, 0.35], [2.2, 98, -0.5], [0.55, 88, 1.0], [-0.55, 72, -0.9, 0.8]], 15);
    g.tie(a[1], 0.4, b[1], 0.35, 8, -0.2); for (const [x, y, l, w, h] of [[36, -130, 12, 5, 1.2], [24, -104, 9, 4, 0.5], [-6, -18, 11, 4.5, 1.5], [-20, 90, 11, 5, 1.1], [14, 156, 9, 4, 0.8]]) g.hole(x, y, l, w, h);
  }, LINE, 17],
  'c-lash': ['Lash', (g) => {
    const c = [[[-30, 252], [-84, 120], [-6, -20], [-96, -248]], [[4, 214], [-22, 96], [42, -40], [-12, -214]], [[26, 178], [40, 70], [86, -40], [62, -186]], [[44, 140], [98, 50], [132, -40], [138, -128]]].map((p, i) => g.path(p, 27 - i * 3, { lean: 0.4, root: 0, barb: 3 }));
    for (const [i, t, u, k] of [[0, 0.4, 0.34, 0.25], [0, 0.6, 0.6, -0.2], [1, 0.42, 0.34, 0.25], [1, 0.62, 0.62, -0.2], [2, 0.44, 0.4, 0.2]]) g.tie(c[i], t, c[i + 1], u, 12, k, { web: 20 });
    g.claws(c[0], { n: 3, a: 0.24, b: 0.62, len: 96, w: 15, side: -1, sweep: 0.9, curl: 1.4 }); g.claws(c[3], { n: 2, a: 0.34, b: 0.6, len: 80, w: 13, side: 1, sweep: 0.9, curl: 1.4 }); g.grow(g.at(c[1], 0.3)[0], 1.0, 98, 14, 0.9);
  }, SOLID, 23],
  'c-ribs': ['Ribs', (g) => {
    g.path([[0, -240], [0, 0], [0, 252]], 23, { both: true, lean: 0.35, barb: 0 }); const ribs = [];
    for (let i = 0; i < 6; i++) { const s = 0.66 + 0.34 * sin((PI * (i + 1)) / 7); ribs.push(g.grow([0, -166 + i * 50], -0.55, 212 * s, 20 * s, 2.75, { lean: 0.2, root: 1, barb: 3 })); }
    for (let i = 0; i < 5; i++) { g.tie(ribs[i], 0.52, ribs[i + 1], 0.42, 9, -0.15); if (i % 2) g.tie(ribs[i], 0.24, ribs[i + 1], 0.2, 8, 0.15); }
    g.grow([0, -176], -1.1, 86, 13, -0.8); g.grow([0, 148], 0.7, 96, 13, 1.3); g.mirror();
  }, LINE, 31],
  'c-bolt': ['Bolt', (g) => {
    const a = g.path([[58, -254], [40, -160], [-54, -44]], 26, { lean: 0.8, root: 0, barb: 3 }), b = g.path([[-70, -40], [0, -34], [66, 30]], 27, { waist: 0.25, barb: 2 }), c = g.path([[62, 24], [-18, 128], [-50, 254]], 26, { lean: 0.15, barb: 3 });
    g.grow([-58, -40], PI + 0.2, 98, 17, 1.5); g.grow([-52, -36], 2.3, 82, 14, -1.1); g.grow([64, 26], -0.2, 104, 17, -1.5); g.grow([62, 28], 0.9, 86, 14, 1.2);
    g.claws(a, { n: 2, a: 0.42, b: 0.7, len: 92, w: 13, side: -1, sweep: 2.3, curl: -1.2 }); g.claws(c, { n: 2, a: 0.3, b: 0.52, len: 88, w: 13, side: 1, sweep: 0.8, curl: 1.0 }); g.grow(g.at(a, 0.62)[0], -0.6, 84, 11, -1.1); g.grow(g.at(b, 0.5)[0], 1.9, 74, 11, -0.9);
  }, SOLID, 37],
  'c-root': ['Root', (g) => {
    const more = (p, a, l, w, deep) => {
      const c = g.grow(p, a, l, w, [(g.any() - 0.5) * 1.1, (g.any() - 0.5) * 1.6], { lean: 0.06, root: 1, web: 15 });
      if (deep) for (let i = 0; i < 4; i++) { const [q, h] = g.at(c, 0.16 + i * 0.18), s = i % 2 ? 1 : -1; more(q, h + s * (0.55 + g.any() * 0.35), l * (0.40 + g.any() * 0.12), w * 0.66, deep - 1); }
      return c;
    };
    more([4, -178], DOWN + 0.12, 385, 24, 2); knot(g, 4, -176, [[-1.4, 78, 0.4], [-2.4, 72, 0.9], [-0.5, 78, -1]], 15); g.hole(4, -170, 12, 5, DOWN);
  }, LINE, 41],
  'c-sceptre': ['Sceptre', (g) => {
    g.path([[0, -150], [0, 40], [0, 252]], 19, { lean: 0.2, barb: 0 }); const m = g.path(arc(84, DOWN - 0.02, -1.12, 0, -140), 27, { lean: 0.25, root: 0.4, barb: 2 }); g.path([[0, -90], [0, -150], [0, -246]], 17, { barb: 0 }); g.grow([0, -128], -0.35, 58, 11, -1.1, { barb: 0 });
    const a = g.grow([0, -36], 0.5, 128, 17, [-1.9, 0.4]), b = g.grow([0, 10], 0.1, 134, 17, 1.75), c = g.grow([0, 70], 0.1, 104, 15, 1.6); g.tie(m, 0.3, a, 0.5, 9, -0.2); g.tie(a, 0.36, b, 0.42, 9, 0.2); g.tie(b, 0.62, c, 0.45, 8, -0.2); g.grow([0, 122], 0.2, 76, 13, 1.5); g.grow([0, 168], 0.4, 50, 10, 1.2); g.mirror();
  }, SOLID, 43],
  'c-flame': ['Flame', (g) => {
    const f = [[[6, 250], [60, 130], [-10, 10], [46, -110], [4, -254]], [[-4, 246], [-84, 150], [-46, 40], [-112, -60], [-86, -176]], [[16, 246], [118, 160], [82, 60], [140, -30], [118, -130]], [[-10, 236], [-128, 190], [-116, 110], [-166, 40]], [[22, 236], [150, 214], [146, 140], [186, 70]]].map((p, i) => g.path(p, [30, 25, 24, 17, 17][i], { lean: 0.3, root: 0.4, web: 18, barb: 4 }));
    g.tie(f[0], 0.55, f[1], 0.52, 10, -0.2); g.tie(f[0], 0.42, f[2], 0.46, 10, 0.2); g.tie(f[0], 0.66, f[2], 0.66, 8, 0.25); g.claws(f[0], { n: 3, a: 0.5, b: 0.76, len: 70, w: 11, sweep: 0.8, curl: 1.2 }); g.claws(f[1], { n: 2, a: 0.45, b: 0.68, len: 58, w: 10, side: -1, sweep: 0.9, curl: 1.3 }); g.claws(f[2], { n: 2, a: 0.5, b: 0.7, len: 54, w: 10, side: 1, sweep: 0.9, curl: 1.3 });
  }, SOLID, 47],

  // Wide ones, for shoulders, chest and lower back.
  'c-wings': ['Wings', (g) => {
    g.path([[0, -70], [0, 30], [0, 168]], 26, { both: true, lean: 0.35, barb: 0 }); const c = g.path([[0, 34], [58, -34], [134, -84], [184, -96], [222, -172]], 27, { lean: 0.3, barb: 3 });
    const f = Array.from({ length: 6 }, (_, i) => { const [p] = g.at(c, 0.14 + i * 0.13); return g.grow(p, 1.95 - i * 0.24, 112 + 56 * sin((i / 5) * PI) - i * 7, 18 - i, [-0.5, 0.95], { lean: 0.12, root: 1, barb: 2 }); });
    for (let i = 0; i < 5; i++) g.tie(f[i], 0.36, f[i + 1], 0.30, 9, 0.22); g.claws(c, { n: 3, a: 0.32, b: 0.72, len: 66, w: 12, side: -1, sweep: 1.0, curl: 1.4 }); g.grow([0, -34], -1.0, 74, 11, -0.9); g.mirror();
  }, SOLID, 53],
  'c-horns': ['Horns', (g) => {
    const c = g.path([[0, 62], [70, 78], [146, 34], [160, -60], [128, -140], [186, -238]], 34, { lean: 0.3, root: 0.8, barb: 3 }), b = g.path([[0, 18], [52, 22], [92, -26], [72, -104], [104, -176]], 20, { barb: 2 });
    g.tie(c, 0.26, b, 0.32, 11, 0.2); g.tie(c, 0.48, b, 0.56, 10, -0.25); g.tie(c, 0.62, b, 0.72, 8, 0.2); g.claws(c, { n: 4, a: 0.2, b: 0.62, len: (t) => 118 - t * 60, w: 16, side: 1, sweep: 1.1, curl: 1.6 });
    g.path([[0, -40], [0, 70], [0, 244]], 24, { lean: 0.4, barb: 0 }); g.grow([0, 96], 0.8, 112, 15, 1.0); g.grow([0, 150], 0.9, 60, 10, 0.8); g.grow([0, 4], -1.1, 96, 12, [-0.9, 0.9]); g.mirror();
  }, SOLID, 59],
  'c-collar': ['Collar', (g) => {
    const c = g.path([[0, 6], [84, -4], [170, -60], [254, -160]], 24, { lean: 0.2, root: 1, barb: 4 }), b = g.path([[0, 58], [66, 44], [140, -6], [214, -70]], 16, { root: 1, barb: 3 });
    for (const t of [0.16, 0.32, 0.48, 0.64]) g.tie(c, t, b, t * 1.05, 9, t * 0.3 - 0.1); g.claws(b, { n: 5, a: 0.16, b: 0.82, len: (t) => 112 - t * 48, w: 15, side: 1, sweep: 1.35, curl: 0.9 }); g.claws(c, { n: 4, a: 0.2, b: 0.8, len: 48, w: 11, side: -1, sweep: 1, curl: 1.4, barb: 0 });
    g.path([[0, -92], [0, 40], [0, 212]], 25, { both: true, lean: 0.4, barb: 0 }); g.grow([0, 104], 0.75, 74, 12, 1.1); g.hole(0, 34, 15, 6, DOWN); g.mirror();
  }, LINE, 61],
  'c-crest': ['Crest', (g) => {
    g.path([[0, -122], [0, -10], [0, 158]], 32, { both: true, lean: 0.5, barb: 0 }); const a = g.path([[0, 22], [62, -26], [136, -10], [196, -56], [254, -48]], 27, { root: 1, barb: 3 }), b = g.path([[0, -22], [44, -78], [106, -74], [158, -136]], 18, { root: 1, barb: 2 }), d = g.path([[0, 50], [58, 62], [104, 34], [184, 74]], 20, { root: 1, barb: 3 });
    g.tie(a, 0.26, b, 0.3, 10, 0.2); g.tie(a, 0.46, b, 0.62, 9, -0.25); g.tie(a, 0.34, d, 0.42, 10, 0.2); g.tie(a, 0.54, d, 0.64, 8, -0.2);
    g.claws(d, { n: 3, a: 0.22, b: 0.62, len: 74, w: 13, side: 1, sweep: 1.1, curl: 1.2 }); g.grow(g.at(a, 0.62)[0], -0.95, 86, 11, 1.3); g.grow([0, 84], 0.9, 62, 11, 1.0); g.mirror();
  }, SOLID, 67],
  'c-bat': ['Night wing', (g) => {
    g.path([[0, -78], [0, 10], [0, 148]], 40, { both: true, lean: 0.4, barb: 0 }); g.grow([4, -48], -1.2, 58, 12, -0.5, { barb: 0 }); const w = [112, -112]; g.path([[0, -14], [56, -36], w], 24, { waist: 0.15, barb: 1 }); g.grow(w, -1.35, 82, 15, 0.7, { barb: 1 });
    const f = [[-0.15, 156], [0.42, 178], [0.92, 180], [1.45, 158]].map(([a, l], i) => g.grow(w, a, l, 15, 0.75 - i * 0.1, { root: 1, lean: 0.05, barb: 2 }));
    for (let i = 0; i < 3; i++) { g.tie(f[i], 0.68, f[i + 1], 0.68, 11, 0.3); g.tie(f[i], 0.36, f[i + 1], 0.42, 6, 0.2); } const e = g.path([[0, 40], [44, 34], g.at(f[3], 0.7)[0]], 12, { waist: 0.4, barb: 1 }); g.grow(g.at(e, 0.4)[0], 1.4, 60, 11, 0.6); g.mirror();
  }, SOLID, 71],
  'c-wire': ['Barbed line', (g) => {
    const [a, b] = [1, -1].map((k) => g.path(Array.from({ length: 17 }, (_, i) => [-254 + i * 31.75, k * 19 * sin((i / 16) * PI * 5) * sin((i / 16) * PI) ** 0.4]), 16, { both: true, lean: 0.5, barb: 6 }));
    for (let i = 0; i < 7; i++) { const x = -186 + i * 62, s = i % 2 ? 0.8 : 1.1, y = i % 2 ? 6 : -6; g.grow([x, y], -1.9 + (i % 3) * 0.35, 78 * s, 14, i % 2 ? 1.4 : -1.2, { barb: 1 }); g.grow([x + 14, -y], 1.2 + (i % 2) * 0.6, 74 * s, 13, i % 2 ? -1.2 : 1.4, { barb: 1 }); }
    for (const t of [0.13, 0.31, 0.5, 0.69, 0.87]) g.tie(a, t, b, t, 7);
  }, LINE, 73],
  'c-fangs': ['Fangs', (g) => {
    const u = g.path([[0, -84], [84, -120], [178, -98], [246, 40]], 32, { root: 0.9, barb: 3 }), l = g.path([[0, 166], [84, 168], [158, 122], [206, 40]], 25, { root: 0.9, barb: 2 });
    [[0.06, 84], [0.21, 196], [0.36, 112], [0.5, 92], [0.63, 72]].forEach(([t, n], i) => g.grow(g.at(u, t)[0], DOWN - 0.06, n, i === 1 ? 30 : 21, 0.28, { lean: 0.06, root: 1, web: 20, barb: i === 1 ? 2 : 0 })); [[0.1, 70], [0.26, 66], [0.43, 104], [0.6, 62]].forEach(([t, n]) => g.grow(g.at(l, t)[0], UP + 0.1, n, 18, -0.3, { lean: 0.06, root: 1, web: 18, barb: 0 }));
    g.claws(u, { n: 4, a: 0.14, b: 0.72, len: 78, w: 13, side: -1, sweep: 1, curl: 1.4 }); g.claws(l, { n: 3, a: 0.14, b: 0.6, len: 66, w: 12, side: 1, sweep: 1, curl: 1.3 }); g.path([[0, -70], [0, -140], [0, -226]], 18, { barb: 0 }); g.mirror();
  }, SOLID, 79],

  // Round ones.
  'c-halo': ['Halo', (g) => {
    g.path(arc(128, -2.9, 2.2), 25, { both: true, lean: 0.35, barb: 6 }); g.path(arc(112, 0.4, 5.2, 8, 6), 13, { both: true, lean: 0.5, barb: 2 }); g.path(arc(142, 1.3, 4.6, -5, -3), 4, { both: true, barb: 0 }); g.path(arc(98, -1.2, 1.7), 3.5, { both: true, barb: 0 });
    for (let i = 0; i < 11; i++) { const a = -2.7 + i * 0.52, s = [1.25, 0.7, 0.95][i % 3]; g.grow([cos(a) * 124, sin(a) * 124], a + 0.55, 108 * s, 16 * s, 1.0, { root: 1, barb: i % 3 ? 0 : 2 }); } for (let i = 0; i < 5; i++) { const a = 0.3 + i * 1.25; g.grow([cos(a) * 120, sin(a) * 120], a + 2.4, 54, 10, 1.1, { barb: 0 }); }
  }, SOLID, 83],
  'c-north': ['North star', (g) => {
    g.round(4, (i) => { const l = i % 2 ? 186 : 246; g.path([[0, 0], [0, -l * 0.4], [0, -l]], 34, { lean: 0.04, root: 1, web: 34, barb: 0 }); for (const s of [1, -1]) { const c = g.grow([0, -46], UP + s * 0.95, 128, 15, -s * 1.5, { barb: 1 }); g.grow(g.at(c, 0.4)[0], UP + s * 1.1, 58, 11, s * 1.2, { barb: 0 }); g.grow([0, -l * 0.52], UP + s * 0.9, 48, 9, -s * 1.1, { barb: 0 }); } });
    g.round(4, () => { g.path([[0, 0], [42, -42], [112, -112]], 20, { lean: 0.04, root: 1, web: 26, barb: 0 }); }); g.hole(0, 0, 17, 6, DOWN);
    g.path(arc(158, -1.3, -0.25), 9, { both: true, barb: 1 }); g.path(arc(158, 1.84, 2.9), 9, { both: true, barb: 1 });
  }, SOLID, 89],
  'c-shatter': ['Shatter', (g) => {
    const rays = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * PI * 2 + g.any() * 0.24; return g.grow([cos(a) * 16, sin(a) * 16], a, i % 3 ? 130 + g.any() * 60 : 214 + g.any() * 22, 15, (g.any() - 0.5) * 1.2, { lean: 0.05, root: 1, web: 15 }); });
    rays.forEach((c, i) => { const n = rays[(i + 1) % 13]; g.tie(c, 0.24, n, 0.26, 8, 0.14); if (i % 4 !== 2) g.tie(c, i % 3 ? 0.55 : 0.4, n, (i + 1) % 3 ? 0.55 : 0.4, 7, 0.18); if (i % 3 === 0) g.claws(c, { n: 2, a: 0.52, b: 0.66, len: 58, w: 10, sweep: 0.9, curl: 1.3, barb: 0 }); }); g.hole(0, 0, 13, 9, 0.6);
  }, LINE, 97],
  'c-orbit': ['Orbit', (g) => {
    g.path(arc(112, 0.5, 4.5), 34, { both: true, lean: 0.45, barb: 3 }); g.path(arc(104, -2.3, 1.2, 4, 2), 13, { both: true, lean: 0.4, barb: 1 }); for (const [r, a, b, x, y] of [[118, -2.6, 0.9, 3, -6], [100, 0.2, 3.9, 6, 5], [124, 2.9, 6.6, -2, 5]]) g.path(arc(r, a, b, x, y), 3.4, { both: true, barb: 0, web: 5 });
    const s = g.path([[-108, 26], [-66, 92], [22, 118], [104, 150], [166, 246]], 26, { lean: 0.3, root: 0.3, barb: 3 }), t = g.path([[-108, -20], [-104, -104], [-34, -150], [26, -180], [52, -248]], 24, { lean: 0.35, root: 0.3, barb: 3 });
    g.grow(g.at(s, 0.42)[0], -0.35, 176, 16, [0.7, -1.4]); g.grow(g.at(s, 0.3)[0], 2.2, 132, 15, -1.3); g.grow(g.at(s, 0.6)[0], 1.9, 92, 12, -0.9); g.grow([-110, 0], 2.9, 110, 16, [-0.6, 1.7]); g.grow(g.at(t, 0.3)[0], -2.6, 104, 14, 1.4); g.grow(g.at(t, 0.55)[0], -0.2, 120, 14, [0.5, -1.3]);
    g.grow([-96, -40], 0.1, 126, 15, [-0.5, 1.2]); g.grow([-88, 52], -0.2, 92, 13, -1.1);
  }, SOLID, 101],
  'c-saw': ['Sawblade', (g) => {
    g.round(7, () => { const c = g.grow([64, 0], -0.15, 210, 32, -1.75, { lean: 0.14, root: 1, web: 22, barb: 2 }); g.grow(g.at(c, 0.36)[0], 0.35, 76, 13, -1.5, { barb: 0 }); g.path(arc(66, 0, 0.92), 22, { waist: 0.3, barb: 0 }); g.grow([60, 14], PI + 0.5, 46, 12, -1.0, { barb: 0 }); });
  }, SOLID, 103],
  'c-eye': ['Eye', (g) => {
    const u = g.path([[0, -92], [106, -68], [182, 0], [254, 34]], 26, { root: 1, barb: 3 }), l = g.path([[0, 92], [92, 76], [160, 26], [214, 8]], 20, { root: 1, barb: 3 });
    g.claws(u, { n: 4, a: 0.1, b: 0.72, len: (t) => 116 - t * 40, w: 15, side: -1, sweep: 1.25, curl: 0.9 }); g.claws(l, { n: 3, a: 0.12, b: 0.6, len: 62, w: 12, side: 1, sweep: 1.2, curl: 0.9 }); g.path([[0, 80], [0, 150], [0, 246]], 22, { barb: 0 }); g.grow([0, -90], UP + 0.12, 120, 15, 0.2, { barb: 1 });
    g.path(arc(56, -PI / 2, PI / 2), 17, { waist: 0.2, barb: 2, big: 0.7 }); for (const a of [-0.95, 0, 0.95]) g.path([[cos(a) * 58, sin(a) * 58], [cos(a) * 82, sin(a) * 74], [cos(a) * 108, sin(a) * 88]], 8, { waist: 0.4, barb: 0 }); g.path([[0, -34], [0, 0], [0, 34]], 6.5, { both: true, lean: 0.5, barb: 0, web: 4 }); g.mirror();
  }, LINE, 107],
  'c-bloom': ['Bloom', (g) => {
    g.round(6, () => { for (const s of [1, -1]) { const c = g.path([[0, -30], [s * 54, -92], [s * 40, -170], [-s * 16, -248]], 21, { root: 1, lean: 0.3, barb: 2 }); g.grow(g.at(c, 0.38)[0], UP + s * 1.0, 84, 13, -s * 1.5, { barb: 0 }); g.grow(g.at(c, 0.3)[0], UP - s * 0.7, 52, 10, s * 0.9, { barb: 0 }); } g.path([[0, -44], [0, -100], [0, -168]], 14, { root: 1, barb: 2 }); }); g.hole(0, 0, 16, 11);
  }, LINE, 109],
  'c-vortex': ['Vortex', (g) => g.round(3, () => {
    const c = g.path(Array.from({ length: 14 }, (_, i) => { const r = 14 * 1.235 ** i, a = i * 0.4; return [cos(a) * r, sin(a) * r]; }), 32, { lean: 0.55, root: 0.3, barb: 3 }), b = g.path(Array.from({ length: 11 }, (_, i) => { const r = 15 * 1.25 ** i, a = 1.0 + i * 0.4; return [cos(a) * r, sin(a) * r]; }), 15, { lean: 0.6, root: 0.4, barb: 2 });
    g.claws(c, { n: 4, a: 0.42, b: 0.78, len: (t) => 30 + 96 * t, w: 17, side: -1, sweep: 0.9, curl: 1.5, barb: 0 }); g.claws(c, { n: 3, a: 0.52, b: 0.76, len: 66, w: 13, side: 1, sweep: 0.9, curl: 1.4, barb: 0 }); g.tie(c, 0.72, b, 0.7, 9, 0.2); g.tie(c, 0.84, b, 0.86, 9, 0.2);
  }), SOLID, 113],

  // Creatures, and a heart.
  'c-heart': ['Barbed heart', (g) => {
    const c = g.path([[0, 226], [98, 104], [160, -18], [122, -122], [46, -124], [0, -52]], 28, { waist: 0.1, barb: 4 }), d = g.path([[0, 156], [58, 66], [96, -10], [74, -66]], 13, { root: 1, barb: 3 }), v = g.path([[0, -60], [0, 40], [0, 210]], 17, { waist: 0.3, barb: 0 });
    for (const [a, b] of [[0.22, 0.2], [0.4, 0.5], [0.56, 0.72], [0.72, 0.95]]) g.tie(c, a, d, b, 9, 0.12); g.tie(v, 0.4, d, 0.55, 9, 0.2); g.tie(v, 0.66, d, 0.3, 8, 0.2); g.claws(c, { n: 5, a: 0.16, b: 0.68, len: 66, w: 13, side: 1, sweep: 1, curl: 1.3, barb: 0 });
    g.grow([26, -100], -1.3, 142, 19, -0.7); g.grow([64, -128], -1.1, 84, 14, 1.0); g.grow([0, 196], DOWN, 72, 34, 0, { root: 1, barb: 0 }); g.mirror();
  }, LINE, 127],
  'c-moth': ['Chrome moth', (g) => {
    g.path([[0, -92], [0, 20], [0, 190]], 36, { both: true, lean: 0.35, barb: 0 }); const a = g.path([[0, -30], [74, -104], [158, -132], [250, -204]], 27, { root: 1, barb: 3 }), b = g.path([[0, 0], [82, -26], [160, -34], [232, -92]], 22, { root: 1, barb: 3 }), c = g.path([[0, 26], [74, 34], [122, 84], [112, 196]], 26, { root: 1, barb: 3 }), d = g.path([[0, 56], [38, 82], [58, 130], [44, 190]], 15, { root: 1, barb: 1 });
    for (const [t, u] of [[0.4, 0.42], [0.62, 0.64], [0.8, 0.82]]) g.tie(a, t, b, u, 11, 0.2); g.tie(b, 0.5, c, 0.42, 11, 0.3); g.tie(c, 0.52, d, 0.5, 10, 0.2); g.claws(b, { n: 2, a: 0.5, b: 0.72, len: 72, w: 13, side: 1, sweep: 1, curl: 1.3 }); g.claws(c, { n: 2, a: 0.42, b: 0.62, len: 74, w: 13, side: -1, sweep: 1.1, curl: 1.4 }); g.claws(a, { n: 2, a: 0.42, b: 0.66, len: 62, w: 11, side: -1, sweep: 1, curl: 1.5 });
    g.grow([0, -70], -1.25, 122, 11, [-0.2, 1.5], { barb: 0 }); g.mirror();
  }, SOLID, 131],
  'c-scorpion': ['Scorpion', (g) => {
    g.path([[0, -78], [0, -10], [0, 92]], 54, { lean: 0.35, root: 0.55, barb: 0 }); const c = g.path([[0, -46], [62, -72], [98, -124]], 21, { waist: 0.25, barb: 2 }); g.grow(g.at(c, 1)[0], -0.75, 142, 30, -1.45, { lean: 0.25, barb: 2 }); g.grow(g.at(c, 0.95)[0], -1.9, 104, 18, 0.95, { barb: 1 });
    for (let i = 0; i < 4; i++) g.path([[0, -24 + i * 24], [62, -50 + i * 32], [108 - i * 5, -24 + i * 40], [160 - i * 17, 32 + i * 47]], 15, { root: 1, barb: 2 }); g.grow([4, -70], -1.2, 36, 9, -0.6, { barb: 0 }); for (let i = 0; i < 4; i++) g.hole(0, -34 + i * 26, 15 - i * 2, 2.6, 0); g.mirror();
    const t = g.path([[0, 84], [-8, 146], [-58, 196], [-124, 196], [-156, 150]], 27, { waist: 0.1, barb: 8 }); g.grow(g.at(t, 1)[0], -1.75, 104, 24, 1.9, { lean: 0.2, barb: 1 });
  }, SOLID, 137],
  'c-serpent': ['Serpent', (g) => {
    const c = g.path([[-84, 250], [26, 226], [74, 154], [-24, 84], [-76, 8], [14, -52], [66, -112], [6, -164]], 21, { lean: 0.8, root: 0, barb: 0 }), n = 17;
    for (const s of [1, -1]) g.claws(c, { n, a: 0.12, b: 0.9, len: (t) => 20 + 48 * sin(t * PI * 0.8), w: 10, side: s, sweep: 1.25, curl: 1.7, barb: 0, web: 8 });
    g.path([[12, -148], [-6, -196], [-54, -208], [-112, -178]], 38, { lean: 0.35, root: 0.7, barb: 0 }); g.path([[8, -146], [-28, -134], [-62, -124], [-102, -142]], 20, { root: 0.9, barb: 0 });
    g.grow([-74, -196], 1.75, 48, 11, 0.5, { root: 1, barb: 0, web: 9 }); g.grow([-48, -196], 1.7, 32, 9, 0.4, { root: 1, barb: 0, web: 9 }); g.grow([-66, -128], -1.9, 28, 8, 0.4, { root: 1, barb: 0, web: 9 });
    g.path([[0, -190], [40, -222], [104, -230]], 18, { root: 1, barb: 1 }); g.path([[14, -168], [58, -186], [100, -164]], 15, { root: 1, barb: 1 }); g.path([[-34, -210], [-18, -236], [20, -250]], 11, { root: 1, barb: 0 }); g.hole(-26, -192, 10, 4, 0.35);
  }, LINE, 139],
  'c-spider': ['Spider', (g) => {
    g.path([[0, 0], [0, 70], [0, 158]], 72, { lean: 0.4, root: 0.25, barb: 0 }); g.path([[0, -72], [0, -34], [0, 10]], 44, { both: true, lean: 0.5, barb: 0 }); g.path([[0, 140], [0, 190], [0, 244]], 13, { barb: 0 });
    const l = [[[0, -40], [62, -104], [82, -172], [44, -254]], [[0, -32], [94, -84], [152, -104], [206, -214]], [[0, -20], [102, -22], [160, 22], [214, 132]], [[0, -10], [76, 38], [112, 112], [92, 236]]].map((p) => g.path(p, 19, { root: 1, barb: 3 }));
    g.tie(l[0], 0.3, l[1], 0.26, 9, 0.25); g.tie(l[2], 0.3, l[3], 0.3, 9, -0.25); g.claws(l[1], { n: 1, a: 0.5, len: 52, w: 10, side: 1 }); g.claws(l[2], { n: 1, a: 0.48, len: 54, w: 10, side: -1 }); g.grow([4, -62], -1.1, 38, 11, -1.1, { barb: 0 }); g.hole(0, 62, 26, 5, DOWN); g.hole(13, 72, 16, 3, DOWN + 0.35); g.mirror();
  }, SOLID, 149],
};

/** A design, inked `size` across. It takes a moment, so needle.js does it in the background. */
export function sigil(id, size) { const [, draw, how, seed] = SIGILS[id], g = new Ink(seed, how.slim); draw(g); return g.draw(size, how); }
