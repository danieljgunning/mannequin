// The design on his long shirt: a plume of acanthus from one shoulder, and on the other side a crest with a lion, laurel and scrolls. Drawn once as one
// picture, in a background thread, in the numbers of the owner's photo, so to move something, move its points. The lettering there is a maker's, and is left out:
// a lily in a quatrefoil, which is ours, stands in its place.
import { AT, OVER } from './shirt-ways.js';

const { min, max, hypot, sin, cos, atan2, PI, abs } = Math, TAU = PI * 2, S = 4; // dots to one of the photo's
const mix = (a, b, t) => a + (b - a) * t, chance = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const places = (t) => t.trim().split(/\s+/).map((p) => p.split(',').map(Number));

/** A smooth line through some places, as many short steps. */
function smooth(at, every = 0.8) {
  const n = at.length, P = (i) => at[max(0, min(n - 1, i))], r = [];
  for (let i = 0; i < n - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), k = max(2, Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / every)); for (let j = 0; j < k; j++) { const t = j / k; r.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } }
  r.push(P(n - 1)); return r;
}
const across = (L, i) => { const a = L[max(0, i - 1)], b = L[min(L.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };

class Pen {
  constructor() { this.sheet = new OffscreenCanvas(OVER[0] * S, OVER[1] * S); const g = (this.g = this.sheet.getContext('2d', { willReadFrequently: true })); g.scale(S, S); g.translate(-AT[0], -AT[1]); g.lineCap = g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#fff'; }
  /** How strongly the next things are drawn. */
  at(a) { this.g.globalAlpha = a; return this; }
  shape(P, bare) { const { g } = this; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (bare) { g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; } else g.fill(); return this; }
  /** A limb that goes from one width to another, fuller on the way if it has a `belly`. */
  limb(at, a, b = 0.3, belly = 0, bare = false) { const L = Array.isArray(at) ? at : smooth(places(at)), n = L.length - 1, one = [], two = [], far = [0]; for (let i = 1; i <= n; i++) far.push(far[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); const loop = hypot(L[0][0] - L[n][0], L[0][1] - L[n][1]) < 0.2, end = (d, r) => { const q = loop ? 1 : min(1, d / max(r, 0.01)); return Math.sqrt(1 - (1 - q) ** 2); }; L.forEach((p, i) => { const t = i / n, w = ((mix(a, b, t) + belly * sin(PI * t)) / 2) * end(far[i] + 0.05, a * 0.6) * end(far[n] - far[i] + 0.05, b * 0.6), // rounded at both ends
      [x, y] = across(L, i); one.push([p[0] + x * w, p[1] + y * w]); two.unshift([p[0] - x * w, p[1] - y * w]); }); return this.shape([...one, ...two], bare); }
  dot(x, y, r, bare) { const { g } = this; g.beginPath(); g.arc(x, y, r, 0, TAU); if (bare) g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over'; return this; }
  /** Rolled up at its end, tighter and tighter. `way` is 1 or -1. */
  curl(x, y, r, from, way = 1, turns = 1.3, wide = 1.6) { const L = [], c = [x + cos(from) * r, y + sin(from) * r], q = [sin(from) * way, -cos(from) * way]; for (let i = 5; i > 0; i--) L.push([c[0] + q[0] * r * 0.3 * i + cos(from) * r * 0.03 * i * i, c[1] + q[1] * r * 0.3 * i + sin(from) * r * 0.03 * i * i]); for (let i = 0; i <= 40; i++) { const t = i / 40, a = from + way * t * turns * TAU, q = r * (1 - 0.82 * t); L.push([x + cos(a) * q, y + sin(a) * q]); } this.limb(L, wide * 0.3, wide * 0.7, wide * 0.7); return this.dot(...L[45], wide * 0.75); }
  /** A sheaf of fine strands that run side by side and close up at the end, over a soft shade, darkest along one side. */
  plume(at, a, b, n, seed = 1, dark = 1) {
    const L = smooth(places(at)), m = L.length - 1, side = (k, i) => { const t = i / m, w = (mix(a, b, t ** 0.8) + 0.12 * a * sin(PI * t)) * mix(0.22, 1, min(1, t / 0.2) ** 0.7), [x, y] = across(L, i); return [L[i][0] + x * w * k, L[i][1] + y * w * k]; };
    this.at(0.26 * dark).shape([...L.map((_, i) => side(-0.5, i)), ...L.map((_, i) => side(0.5, m - i))]);
    this.at(0.30 * dark).shape([...L.map((_, i) => side(0.12, i)), ...L.map((_, i) => side(0.5, m - i))]);
    for (let k = 0; k < n; k++) { const u = k / (n - 1) - 0.5, r = chance(seed * 31 + k), r2 = chance(seed * 17 + k * 3.1), from = Math.floor(m * 0.30 * r * (k % 3 ? 1 : 0)), to = m - Math.floor(m * 0.35 * r2 * (k % 2)); this.at((0.5 + 0.5 * r2) * dark).limb(L.slice(from, to + 1).map((_, i) => side(u * (1 - 0.05 * r), i + from)), 0.5, 0.35, 0.7 + 1.1 * r * r); }
    // Leaves that part from it on either side, each a few strands that turn over at the tip.
    if (a > 6) for (let k = 0, i = Math.floor(m * 0.30), way = seed % 2 ? 1 : -1; i < m * 0.92; k++, i += Math.floor(m * mix(0.16, 0.10, i / m)), way = -way) {
      const w = mix(a, b, (i / m) ** 0.8) / 2, [x, y] = across(L, i), tx = y, ty = -x, q = (3.5 + w * 0.85) * (0.8 + 0.5 * chance(seed * 5 + k)), [px, py] = side(way * 0.34, i), go = (u, v) => [px + tx * u * q + x * v * q * way, py + ty * u * q + y * v * q * way];
      const spine = [[-0.5, -0.2], [0.35, 0.12], [1.05, 0.55], [1.25, 1.05], [0.85, 1.25]].map(([u, v]) => go(u, v)); this.at(0.42 * dark).limb(smooth(spine), 0.6, 0.5, q * 0.42).at(0.95 * dark); for (const o of [-0.17, 0, 0.17]) this.limb(smooth(spine.map((p, e) => [p[0] + x * way * o * q * (1 - e / 4), p[1] + y * way * o * q * (1 - e / 4)])), 0.5, 0.9, 0.7); this.dot(...spine[4], 0.8);
    }
    return this.at(1);
  }
  /** Leaf tips turned over along one side of a line. */
  frill(at, n, size, way, dark = 1) { const L = smooth(places(at)); for (let k = 0; k < n; k++) { const i = Math.floor(((k + 0.5) / n) * (L.length - 1)), [x, y] = across(L, i), q = size * (0.7 + 0.6 * chance(k * 7 + n)), [px, py] = L[i], tx = -y * way, ty = x * way; this.at(dark).limb(smooth([[px, py], [px + (x * 0.7 + tx * 0.2) * q * way, py + (y * 0.7 + ty * 0.2) * q * way], [px + (x + tx * 0.8) * q * way, py + (y + ty * 0.8) * q * way], [px + (x * 0.7 + tx * 1.1) * q * way, py + (y * 0.7 + ty * 1.1) * q * way]]), size * 0.34, size * 0.12, size * 0.10); } return this.at(1); }
  leaf(x0, y0, x1, y1, fat = 0.36) { const l = hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l; return this.limb(smooth([[x0, y0], [mix(x0, x1, 0.5) + nx * l * 0.07, mix(y0, y1, 0.5) + ny * l * 0.07], [x1, y1]]), 0.5, 0.3, l * fat); }
}

/** The plume over his right shoulder. */
function plumes(p) {
  p.plume('186,176 196,196 212,220 238,240 268,249 296,247 313,234 320,218 316,207', 26, 5, 13, 1).curl(309, 214, 7, -0.6, -1, 1.1, 2.2);
  p.plume('194,176 212,189 230,195 243,200 251,212 254,226', 15, 4, 7, 2).curl(259, 226, 4.5, 3, -1, 1, 1.6);
  p.limb('240,203 247,214 245,226 239,233', 3, 1.5).plume('246,238 262,238 274,232', 5, 2, 4, 3).curl(279, 230, 4, 2.6, 1, 1.2, 2.4);
  p.limb('286,224 293,215 302,213 311,219', 1.5, 2.6).curl(288, 223, 3, 0, 1, 0.9, 1.6).curl(303, 229, 5.5, -1.2, 1, 1.3, 1.7).limb('268,243 285,244 298,238 303,228', 1, 3);
  p.plume('250,247 280,256 306,256 326,247', 9, 2, 6, 4).plume('258,256 284,262 300,271 309,277', 8, 2, 5, 5).limb('296,256 312,260 325,259', 1.4, 0.5).limb('300,250 314,247 320,250', 1.4, 0.5).limb('302,262 314,265 319,272', 1.4, 0.6).limb('316,274 320,279 324,275', 2, 1).dot(310, 276, 1.7);
  p.plume('200,196 218,232 240,256 260,274 276,296 283,320 278,340 264,358 244,372 222,378', 28, 7, 14, 6).frill('276,300 283,322 276,344 262,360', 5, 7, -1, 0.75);
  p.plume('186,206 184,236 177,260 163,276', 13, 2, 6, 7).plume('194,222 192,246 181,264 170,273', 10, 2, 5, 8);
  p.plume('202,226 206,250 212,270 206,286 193,296 177,299 163,303', 14, 4, 7, 9).frill('212,262 210,282 196,295 178,298', 5, 6, 1, 0.8).curl(186, 287, 6, 0.4, -1, 1.2, 1.8).limb('178,299 184,311 194,320', 3.4, 1.4).limb('186,304 191,309 189,314', 2, 0.8).limb('164,302 160,312 163,318', 4, 1.6).limb('160,310 158,324 152,333', 3, 2).curl(155, 331, 3.4, 0, 1, 1, 1.8).limb('163,316 170,318 173,325', 2.2, 1).dot(170, 325, 1.5).dot(195, 320, 1.6);
  p.plume('222,246 234,262 241,280', 8, 2, 4, 10).plume('252,266 262,288 259,308 246,318 232,320', 11, 3, 6, 11).limb('234,319 230,328 233,337', 2.6, 1).dot(233, 336, 1.6).curl(245, 313, 4, 1.6, -1, 1, 1.4).limb('238,280 231,288 233,297', 2, 1.2).curl(253, 296, 4, -1, 1, 1, 1.5);
  p.limb('268,312 262,321 268,326 262,333', 1.6, 2.4).dot(261, 331, 1.9).plume('274,270 288,282 300,297 311,298', 9, 2, 5, 12).dot(309, 298, 1.9).plume('288,284 297,303 294,320 297,336', 7, 1.6, 5, 13).limb('287,320 294,323 296,342', 1.6, 0.5).plume('282,332 280,350 275,366', 6, 2, 4, 14).limb('283,348 282,362 276,376', 1.4, 1).curl(276, 374, 3, 0, 1, 1, 1.6);
  p.plume('236,378 216,371 205,356 192,350 179,357', 11, 3, 6, 15).curl(174, 364, 4, -1.4, -1, 1, 2).limb('188,354 187,362 191,369', 2, 1.4).dot(190, 368, 1.6).limb('214,366 210,354 218,347 225,351', 2.6, 1.2).dot(224, 353, 1.6).limb('240,374 231,364 235,354 243,356', 3, 1.4).curl(238, 360, 3.4, 0, 1, 1, 1.4).curl(224, 365, 3.6, 1, -1, 1.1, 1.6).frill('258,363 240,374 222,378', 4, 6, 1, 0.8).limb('236,378 246,379 250,385', 3, 1).limb('212,374 203,378 199,386', 3.4, 1);
  p.plume('238,378 221,386 209,399 203,410', 9, 2.4, 5, 16).limb('219,386 220,398 215,406', 2.6, 1).limb('231,382 230,398 224,409', 3, 1).curl(223, 405, 3, 1, 1, 0.9, 1.4).limb('203,409 206,420 214,428 224,432', 2.4, 4).curl(226, 427, 5, 1.6, -1, 1.2, 2.6).limb('216,429 224,437 224,446 218,448', 3, 1.4).curl(219, 445, 2.6, 1.4, 1, 0.9, 1.4).limb('207,421 213,420', 2, 0.8);
}

const ARCH = '446,432 441,390 440,345 447,310 463,285 488,274 513,281 529,303 535,336 538,376 541,412';
/** What is printed in grey behind the lion: an arch with a ruff of leaves, and scrolls that are nearly gone. */
function arch(p) {
  const ring = ARCH;
  p.at(0.55).limb(ring, 9, 9).at(1).limb(ring, 1.6, 1.6); for (const [k, w, a] of [[-6, 1.4, 1], [6, 1.6, 1], [10, 1, 0.7], [-10, 3, 0.45]]) { const L = smooth(places(ring)); p.at(a).limb(L.map((q, i) => { const [x, y] = across(L, i); return [q[0] + x * k, q[1] + y * k]; }), w, w); }
  p.frill('432,330 437,303 452,280 478,264 500,264 524,277 540,300', 17, 9, -1, 0.85).frill('428,306 440,284 460,268 488,258 518,266 536,280', 13, 8, -1, 0.7).frill('470,258 487,252 503,258', 5, 9, -1, 0.9).frill('508,262 522,254 534,264', 5, 8, -1, 0.9);
  p.plume('534,276 552,304 558,350 552,398 546,430', 17, 6, 9, 21, 0.8).plume('538,278 556,276 566,284', 7, 2, 4, 22, 0.8).curl(556, 284, 5, 1, 1, 1.2, 1.5).curl(428, 300, 5, 0, -1, 1.2, 1.6).limb('446,306 434,310 424,302', 3, 1);
  p.at(0.6).curl(470, 306, 9, 2, 1, 1.5, 1.6).curl(500, 312, 9, 0, -1, 1.6, 1.5).at(1); for (let k = 0; k < 9; k++) p.at(0.45 + 0.3 * chance(k)).limb(smooth([[456 + k * 2, 312 + k * 1.5], [474 + k * 3, 298 + k * 3], [496 + k * 3, 300 + k * 4], [512 + k * 1.5, 314 + k * 4]]), 0.7, 0.4, 0.7);
  p.plume('446,424 422,420 402,428 392,442', 12, 3, 6, 23, 0.6).curl(398, 440, 7, -1, -1, 1.3, 1.3).limb('394,402 402,408 410,410', 2.4, 0.6).limb('386,372 396,378 400,388', 2.4, 0.7).limb('413,322 416,330 424,334', 3, 1).curl(417, 322, 4, 2, 1, 1, 1.5);
  p.plume('494,438 512,444 526,456 530,474', 14, 4, 7, 24, 0.5).plume('500,442 498,458 505,472', 9, 2, 5, 25, 0.5).at(0.6).curl(552, 490, 7, 2, -1, 1.4, 1.3).limb('532,498 545,500 557,502 559,520 558,540', 0.8, 0.5).curl(546, 508, 6, 0, 1, 1.3, 1.1).curl(552, 526, 5, 3, 1, 1.2, 1).at(1);
  p.plume('432,510 436,528 446,546 456,560', 9, 4, 5, 26, 0.6).plume('432,512 432,532 426,552', 6, 2, 4, 27, 0.5).at(0.55).curl(428, 556, 3.6, 0, 1, 1, 1).curl(478, 628, 6, 1, -1, 1.3, 1.4).curl(472, 648, 5, 4, 1, 1.2, 1.2).limb('476,634 490,632 500,625', 1.6, 0.6).limb('470,632 474,640 470,646', 1.4, 0.8).limb('520,556 532,562 540,576', 2.6, 0.7).limb('404,470 412,472 418,468', 2.4, 0.6).limb('404,446 403,456 398,458', 4, 0.8).limb('416,500 412,492 418,484', 2.4, 0.7).at(1);
  p.limb('408,456 424,457 440,461 466,462 494,456', 1.4, 1.4).limb('412,446 424,440 442,443 462,451 480,448 492,442', 1, 1); // the scroll of paper
  p.at(0.5).plume('444,560 468,570 492,566', 9, 3, 4, 28, 0.6).at(1);
}

/** Printed pale, high up by the collar: an eagle in a ring with its wing thrown back, and a border like carved stone round it, all of it behind the arch. */
function eagle(p) {
  const X = 486, Y = 237, ring = (r, w) => p.limb(Array.from({ length: 81 }, (_, i) => { const t = (i / 80) * TAU; return [X + cos(t) * r, Y + sin(t) * r * 0.86]; }), w, w), rim = (a, k) => [X + cos(a) * 47 * k, Y + sin(a) * 40 * k];
  ring(47, 2.6); p.at(0.75); ring(51.3, 0.8); p.at(1);
  // Each stone is drawn where it lies, turned to face out: a frame, and an eye, a scroll or a stepped key cut into it.
  const N = 17; for (let k = 0; k < N; k++) {
    const t = PI * 0.74 + (k / (N - 1)) * PI * 1.52, c = cos(t), s = sin(t), to = (u, v) => [X + c * (54.5 + v) - s * u, Y + (s * (54.5 + v) + c * u) * 0.88], line = (q, a, b = a) => p.limb(smooth(q.map(([u, v]) => to(u, v)), 0.5), a, b), cut = (q, a) => { const L = []; q.forEach(([u, v], i) => { if (i) for (let e = 1; e <= 6; e++) L.push(to(mix(q[i - 1][0], u, e / 6), mix(q[i - 1][1], v, e / 6))); else L.push(to(u, v)); }); p.limb(L, a, a); }, kind = [0, 2, 1][k % 3];
    p.at(0.95); if (kind === 1) line([[-7.4, 0], [-8, 8], [-6.4, 14.5], [0, 17.6], [6.4, 14.5], [8, 8], [7.4, 0], [0, -0.6], [-7.4, 0]], 1.3); else cut([[-7.6, 0], [-7.6, 12], [-4.4, 15.4], [4.4, 15.4], [7.6, 12], [7.6, 0], [-7.6, 0]], 1.3);
    if (kind === 0) line([[-4.6, 2.6], [-4.8, 9], [-1.4, 12.4], [3.2, 11.2], [4.6, 7.4], [2.6, 3.8], [-0.6, 4], [-1.8, 7], [0.6, 8.6]], 1.3, 1.1);
    else if (kind === 1) { line([[-4.8, 7.4], [-2.6, 11.2], [0, 12.4], [2.6, 11.2], [4.8, 7.4], [2.4, 4.6], [0, 3.8], [-2.4, 4.6], [-4.8, 7.4]], 1.1); p.dot(...to(0, 7.9), 2.1); }
    else { cut([[-4.4, 12.2], [-4.4, 3], [4.4, 3], [4.4, 12.2], [-1, 12.2], [-1, 7.2], [1.4, 7.2]], 1.2); }
    if (k) { const a = t - (PI * 1.52) / (N - 1) / 2; p.dot(X + cos(a) * 58, Y + sin(a) * 58 * 0.88, 1.1); }
  }
  // The long feathers of the wing, the shorter ones over them, and then the shoulder: each is cut clear of the one beneath.
  const feather = (x0, y0, x1, y1, w, bow = 0.10) => { const l = hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, L = smooth([[x0, y0], [mix(x0, x1, 0.55) - nx * l * bow, mix(y0, y1, 0.55) - ny * l * bow], [x1, y1]]); p.limb(L, w + 1.5, w * 0.7 + 1.5, w * 0.5, true).limb(L, w, w * 0.55, w * 0.5).limb(L.slice(Math.floor(L.length * 0.25), Math.floor(L.length * 0.92)), 0.5, 0.35, 0, true); };
  for (let k = 7; k >= 0; k--) { const a = -0.98 + k * 0.215, [x, y] = rim(a, 0.88 - 0.012 * k); feather(480 + k * 1.1, 222 + k * 1.7, x, y, 3.4); }
  for (let k = 5; k >= 0; k--) { const a = -0.92 + k * 0.27; feather(476 + k * 1.2, 220 + k * 1.7, 484 + cos(a) * 23, 229 + sin(a) * 20, 3.2, 0.12); }
  for (let k = 0; k < 5; k++) feather(486 + k * 1.4, 244 + k * 0.3, 487 + k * 7.6, 265 - k * k * 0.9, 3, -0.06); // the tail
  p.limb('470,214 474,221 480,231 485,240 490,250', 14.5, 5, 8, true).limb('470,214 474,221 480,231 485,240 490,250', 12.5, 3.4, 7.5); // the body
  p.shape(smooth(places('481,212 475,206 466,204.6 459,207 455,210.6 450,212 446.4,216 445.8,222.6 449.4,219 454,218.4 458,220 461,224 464,229 471,229 480,222 481,212'))); // the head
  p.limb('447.5,217.6 452,216.2 457.5,217.4', 0.5, 0.7, 0, true).dot(461.5, 211.4, 1.7, true).dot(461.7, 211.5, 0.8).limb('456.4,209.4 461,208.4 466,209.6', 0.5, 0.9, 0.3, true);
  for (let k = 0; k < 16; k++) { const u = k / 15, r = chance(k * 3), x = 468 + 19 * u + 7 * (r - 0.5), y = 217 + 25 * u; p.limb(smooth([[x - 3.4, y - 1], [x, y + 2.2], [x + 3.2, y - 0.6]]), 0.5, 0.4, 0.4, true); } // its down
  for (const [x, y] of [[478, 243], [486, 247]]) p.limb(smooth([[x, y], [x - 5, y + 6], [x - 8, y + 12]]), 4.4, 1.8).limb(smooth([[x - 8, y + 12], [x - 13, y + 11], [x - 15, y + 15]]), 1.8, 0.5).limb(smooth([[x - 8, y + 12], [x - 11, y + 15], [x - 11, y + 18]]), 1.8, 0.5).limb(smooth([[x - 8, y + 12], [x - 5, y + 14], [x - 5, y + 17]]), 1.6, 0.5); // its feet
  p.limb('452,259 462,261 474,262 484,267', 1.4, 2.6, 1).limb('456,226 453,233 458,238 455,246 460,250', 1.1, 0.7, 0.5); // the branch, and a ribbon from its beak
  { const L = smooth(places(ARCH)); p.shape([...L.map((q, i) => { const [x, y] = across(L, i), w = 9 + 5 * abs(sin(i * 0.16)); return [q[0] - x * w, q[1] - y * w]; })], true); }
  p.at(0.30).limb('408,451 424,449 442,453 466,457 494,450', 11, 9).at(1); // the paper
}

/** The black flock: a lion standing on its hind legs, and scrolls with a rose beneath. */
function flock(p) {
  p.shape(smooth(places(`470,331 474,327 480,326 482,320 486,324 492,322 495,326 501,324 499,334 505,337 501,343 507,349 501,353 505,359 499,362 502,369 497,373 499,381 502,389 505,397 511,401 509,407 516,411 514,417 520,421 512,425 510,431 503,435 501,441 495,438 490,440 487,434 482,433 488,428 495,427 500,423 495,415 489,409 485,407 484,413 491,417 488,423 480,424 476,431 468,428 463,433 458,428 452,428 454,421 461,419 470,417 472,409 474,400 470,391 466,381 461,372 454,366 447,361 446,354 439,358 440,351 432,352 435,347 427,347 434,343 429,337 438,339 438,332 444,335 445,341 451,347 457,352 459,350 456,342 451,337 445,333 453,331 451,322 458,324 460,331 463,321 467,327 465,335 465,342 470,347 474,346 469,342 471,340 477,339 480,337 471,336 468,334 470,331`), 0.6));
  p.limb('500,394 511,397 521,392 522,384 513,384 506,374', 3.4, 4.4, 2).limb('525,391 516,376 512,362 512,350 517,340 526,338', 6, 5, 2).limb('526,350 529,336 526,320', 5, 1.4, 3).limb('518,340 512,332 517,325', 5, 1.2, 2).limb('525,352 519,344 516,336', 3, 2).limb('508,378 503,372 505,366', 3, 0.6).limb('523,386 530,378 528,370', 3, 0.6).limb('508,326 512,330 508,334', 2, 1);
  p.dot(479, 331, 0.9, true).limb('484,338 492,341 497,337', 0.8, 0.4, 0.4, true).limb('482,346 490,352 494,362', 0.7, 0.4, 0.5, true).limb('468,356 476,366 480,380', 0.7, 0.4, 0.5, true);
  p.limb('492,330 497,338 495,346', 0.5, 0.4, 0.6, true).limb('488,344 494,352 492,362', 0.5, 0.4, 0.6, true).limb('478,350 484,360 483,372', 0.5, 0.4, 0.6, true).limb('458,350 466,358 470,370', 0.5, 0.4, 0.6, true).limb('478,398 488,396 496,404 498,414', 0.6, 0.4, 0.7, true); // its mane and haunch
  { const { g } = p; g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.55; g.lineWidth = 0.55; for (let k = 0; k < 44; k++) { const x = 430 + k * 2.7, r = chance(k * 5), a = 338 + 26 * r, b = 420 + 20 * chance(k); g.beginPath(); g.moveTo(x + a * 0.42 - 150, a); g.lineTo(x + b * 0.42 - 150, b); g.stroke(); } g.restore(); } // the slant of the stitches
  // The scrolls.
  p.limb('462,476 454,488 444,492 436,488', 1.6, 3).limb('436,488 432,476 438,466 448,465 454,472 451,481 443,481 441,475 445,472', 3.4, 2).limb('434,460 424,464 422,478', 5, 1.4, 6).limb('427,466 425,474', 1.6, 0.6, 0.8, true).limb('421,480 425,494 436,504 452,512 474,519', 1.6, 6, 2.4).limb('421,509 430,503 440,511 446,518', 1, 3, 3).limb('456,500 457,511 468,519', 0.8, 5, 6).limb('452,512 446,502 438,498', 4, 1);
  p.limb('460,461 466,468 474,476', 5, 0.6, 3).limb('464,474 470,483 478,487', 1.4, 0.6, 0.8).limb('462,488 461,503 470,515', 1.2, 3, 1.4).limb('466,502 469,494 475,494', 2, 0.8, 0.6).limb('480,478 484,483 481,487', 2, 1).dot(475, 494, 1.3);
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.2, l = 10 + 4 * chance(k * 9); p.limb([[480 + cos(a) * 3, 518 + sin(a) * 3], [480 + cos(a) * l * 0.6, 518 + sin(a) * l * 0.6], [480 + cos(a + 0.12) * l, 518 + sin(a + 0.12) * l]], 4, 1.2, 1.4); } p.dot(480, 518, 7).dot(480, 517.5, 2.6, true);
  p.limb('482,524 472,534 463,549', 8, 5, 5).limb('474,532 468,542 466,550', 1.2, 0.5, 0.6, true).limb('478,532 483,548 491,559 493,565', 1.4, 0.8, 2.2).limb('499,551 494,556 487,554', 1.4, 0.7, 0.8).limb('470,549 474,556', 2.6, 0.6).limb('454,550 460,556 466,558', 1.4, 0.6, 1).limb('457,554 454,565 444,573', 7, 0.6, 3);
  p.limb('457,566 459,582 466,597', 1.4, 2.6, 2.6).limb('463,578 468,589 477,595', 0.8, 0.6, 1.6).limb('473,574 482,578', 1.4, 1).limb('513,564 513,584 507,600 494,608 482,606', 1.6, 4, 4).limb('505,579 497,570 484,571 476,582 481,594 492,595 498,586 491,579 485,584 489,590', 2.4, 2, 1.2).limb('508,580 503,574 494,569', 4, 1, 1).limb('466,600 478,604 492,605', 5, 4, 3).limb('474,606 482,613 487,623', 6, 0.8, 2).limb('468,596 474,600', 3, 1);
  p.limb('486,612 500,613 512,622 519,636 515,650 515,657', 1.4, 1.6, 2.4).limb('516,646 506,651 496,646 494,636 500,628 509,631', 2.2, 2.4, 1).limb('506,617 508,626 515,632', 1, 0.8, 5).limb('496,622 501,629 499,638 507,638', 1.6, 1.2, 2.4).limb('513,652 507,646', 2.4, 0.8);
  // The rose and its leaf.
  p.limb('493,489 500,478 512,476 524,484', 3, 2, 5).limb('484,485 487,497 496,505', 4, 1.4, 4).limb('486,487 492,494 499,492', 2.6, 1, 1).limb('529,488 533,503 527,518 530,531', 1.6, 2, 3).limb('500,507 508,518 522,520 527,512', 1.4, 2.4, 2).limb('504,520 514,526 526,530', 1.4, 1.6, 1.6);
  for (const [r, a, n, w] of [[16, 0.6, 0.62, 1.8], [15, 3.7, 0.55, 1.6], [11.5, 2.0, 0.6, 1.5], [11, 5.1, 0.55, 1.5], [7.5, 0.2, 0.7, 1.4], [6.5, 3.4, 0.55, 1.3], [3.4, 1, 0.9, 1.4]]) p.limb(Array.from({ length: 24 }, (_, i) => { const t = a + (i / 23) * n * TAU, q = r * (1 - 0.12 * sin((i / 23) * PI)); return [512 + cos(t) * q, 500 + sin(t) * q * 1.05]; }), 0.8, 0.8, w);
  p.limb('499,548 508,539 522,532 532,535 524,546 511,552 499,548', 1.2, 1.2, 0.6).limb('501,547 514,541 528,536', 1, 0.5).limb('510,543 516,546', 0.7, 0.4).limb('504,556 499,564 503,572', 1.4, 0.6, 1).limb('508,553 514,558', 2, 0.7).dot(494, 545, 1.8).limb('492,528 498,534 497,542', 1.6, 0.8, 1.4);
}

const LAUREL = `426,414,408,409 418,404,401,396 412,392,399,384 409,380,398,370 408,369,401,356 412,356,406,342 416,346,415,332 424,338,429,327 432,334,439,323 440,329,452,328 417,347,430,350 416,358,431,355 415,369,429,362 415,379,428,371 419,390,428,382 424,400,429,390
  420,422,438,424 436,434,456,431 430,406,435,397 512,424,529,421 519,413,536,407 526,402,536,393 515,411,508,401 504,434,515,430 515,353,524,357 516,361,526,369 487,417,495,423 462,437,476,440 484,440,496,441`.trim().split(/\s+/).map((l) => l.split(',').map(Number));
/** Stitched in gold: the laurel, and the lily. Whatever is `round` them is the dark edge behind. */
function gold(p, round = 0) {
  if (!round) { for (const [a, b, c, d] of LAUREL) p.leaf(a, b, c, d, 0.34); p.at(0.55).limb('418,344 411,366 413,388 424,408 444,422 466,432', 1.1, 0.7).limb('498,436 516,428 530,408', 0.9, 0.7).at(1); }
  const X = 457, Y = 389, r = round, wire = (t, a, b = a, c = 0) => p.limb(t, a + r, b + r, c);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 - PI / 2, L = []; for (let i = 0; i <= 30; i++) { const t = a - 2.18 + (i / 30) * 4.36; L.push([X + cos(a) * 12.5 + cos(t) * 11.5, Y + sin(a) * 12.5 + sin(t) * 11.5]); } p.limb(L, 2.1 + r, 2.1 + r); const b = a + PI / 4; p.limb([[X + cos(b) * 13, Y + sin(b) * 13], [X + cos(b) * 20, Y + sin(b) * 20], [X + cos(b) * 26, Y + sin(b) * 26]], 1.4 + r, 0.5 + r, 3); p.dot(X + cos(b) * 27.5, Y + sin(b) * 27.5, 1.6 + r / 2); }
  wire('457,407 456,396 457,387 457,373', 2.6, 0.6, 5); // the lily
  for (const s of [1, -1]) { const q = (t) => places(t).map(([x, y]) => [X + s * x, Y + y]); p.limb(smooth(q('1.5,5 3,-3 9,-10 14,-6 13,0 9.5,0')), 1.6 + r, 1.8 + r, 2.4); p.limb(smooth(q('1,8 4,12 9,14 12,11')), 1.6 + r, 1.2 + r, 1); }
  wire('449,395 457,396.5 465,395', 2.6);
}

/** Red is what is printed in grey, green what is printed pale, blue the black flock, and alpha the gold thread. */
export function crest() {
  const ink = new Pen(), pale = new Pen(), black = new Pen(), bright = new Pen(); plumes(ink); arch(ink); eagle(pale); flock(black); gold(black, 2.6); gold(bright);
  const W = OVER[0] * S, H = OVER[1] * S, out = new Uint8Array(W * H * 4); [ink, pale, black, bright].forEach((p, k) => { const { data } = p.g.getImageData(0, 0, W, H); for (let o = 0; o < W * H; o++) out[o * 4 + k] = data[o * 4 + 3]; });
  return { data: out, width: W, height: H };
}
