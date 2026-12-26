// What the hoodies have besides their cloth: the hood, the frayed appliqué over the chest, and the slider of the zip.
// The cloth itself is simulated. These are drawn shapes that ride on it, and the hood goes up and down.
import * as THREE from 'three';
import { vertexNormals } from './cloth/smooth.js';
import { dye } from './skin.js';
import { clothMaterial } from './tailoring.js';
import { gloom } from './cords.js';
import { Gems } from './gems.js';
import { clamp, mix, step, sin, cos, abs, min, max, hypot, sqrt, exp, PI, TAU, add, sub, cross, unit } from './shoes.js';

const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), f = s(x - i), g = s(y - j); return mix(mix(rnd(i, j), rnd(i + 1, j), f), mix(rnd(i, j + 1), rnd(i + 1, j + 1), f), g); };

// --- The appliqué ------------------------------------------------------------------------------

// Every raw edge of it, traced from the owner's photo in that photo's own numbers. The hoodie lies askew there: `TOP` is the top of the
// zip, `DOWN` the way the zip runs, `OVER` the way across the chest, and `LONG` and `WIDE` how far the hem and the armholes are.
const TOP = [652, 370], DOWN = [-0.641, 0.767], OVER = [0.874, 0.486], LONG = 873, WIDE = 400;
const RUNS = `
  236,232 262,235 285,237 310,240 336,246 360,242 374,234 / 374,232 400,244 430,256 450,272 462,292 474,300 478,312 / 440,316 455,316 470,320 482,332 486,346 484,356 /
  440,316 430,328 424,340 426,356 436,368 446,380 449,390 /
  449,390 420,372 395,364 370,364 350,370 332,384 315,402 300,424 288,444 280,458 275,466 278,474 288,478 300,470 312,458 326,442 330,425 335,412 345,402 /
  345,402 360,412 380,424 400,430 420,426 438,422 / 438,430 420,428 400,432 380,436 360,444 340,452 330,462 325,476 320,490 320,502 328,514 340,521 355,520 370,510 384,494 390,478 390,462 388,448 /
  352,336 345,352 338,366 330,373 315,371 300,364 290,352 286,338 284,328 289,316 282,306 273,299 278,284 292,273 310,266 335,263 360,265 382,273 395,284 394,298 390,312 387,324 380,334 365,342 352,338 /
  240,384 236,366 240,346 252,342 268,346 277,358 278,376 280,394 279,412 274,430 268,450 262,468 250,486 236,492 228,492 /
  224,476 228,490 222,510 216,520 212,530 220,538 232,538 244,530 248,522 260,522 270,530 274,538 /
  240,384 228,388 214,396 204,410 199,424 204,436 216,442 208,456 197,468 190,486 190,500 198,512 206,514 /
  206,514 196,520 182,532 175,546 178,558 186,566 180,578 170,592 168,606 176,618 186,628 190,644 198,664 208,681 /
  232,262 226,290 214,316 200,338 186,360 164,372 148,390 140,402 150,412 160,424 164,438 160,452 148,458 136,458 / 130,454 142,478 150,498 154,508 146,524 142,540 134,556 126,574 122,582 /
  122,582 140,590 156,606 170,626 180,646 186,664 192,684 202,695 / 196,588 200,598 210,608 215,626 214,642 220,656 224,672 228,684 / 230,680 232,664 244,644 256,632 /
  256,632 244,634 232,622 224,606 226,594 236,584 250,576 266,568 273,568 / 273,566 258,562 244,554 236,542 232,538 / 222,538 224,554 222,568 214,578 204,586 /
  274,538 276,524 284,514 298,510 312,514 324,526 330,540 328,556 318,566 305,574 296,570 / 296,562 292,580 292,600 286,616 278,634 270,652 262,672 250,690 234,702 216,714 204,716 192,704 184,700 /
  204,718 198,730 200,745 200,762 194,780 188,800 186,820 180,840 170,860 162,876 160,888 /
  274,700 256,714 242,736 232,756 224,776 216,792 204,800 204,812 212,820 200,828 192,840 180,856 172,872 162,888 / 274,698 272,684 280,676 290,666 304,660 316,664 320,676 316,690 318,696 /
  316,690 330,680 340,673 352,674 358,684 366,680 372,666 384,656 398,646 / 396,616 386,606 374,604 362,610 352,624 346,640 350,650 365,656 380,652 394,642 405,636 /
  400,536 380,532 366,544 352,552 344,566 342,580 328,590 318,606 314,622 320,636 330,642 336,634 340,618 350,602 362,582 376,562 388,548 398,536 /
  398,608 408,598 422,592 432,598 440,594 446,582 456,572 468,560 480,546 492,536 506,522 518,502 528,492 536,484 /
  425,518 432,502 444,486 460,472 472,466 486,466 497,476 498,490 490,504 480,518 468,524 466,540 460,554 448,568 434,578 420,578 406,568 401,554 406,544 418,532 428,526 /
  498,376 490,392 478,412 464,432 448,448 430,460 414,466 400,462 390,450 / 496,376 492,396 496,416 502,436 508,456 516,472 526,482 534,480 / 528,462 540,466 552,472 /
  576,478 590,484 606,496 626,502 650,510 676,520 700,530 724,540 748,544 768,552 786,558 /
  606,496 614,508 610,522 602,536 588,548 570,560 550,574 534,584 522,584 518,570 524,552 532,540 546,528 562,518 578,520 588,518 / 588,516 576,508 568,496 562,492 552,502 544,516 534,530 526,542 /
  602,540 606,552 624,554 640,560 652,566 662,558 676,552 692,546 708,542 730,546 750,550 786,558 / 606,556 592,566 582,580 582,590 592,598 604,602 /
  604,602 590,596 570,598 554,600 544,606 536,612 526,618 518,630 520,640 530,648 / 530,640 516,640 500,642 480,642 464,646 448,654 436,664 430,680 436,692 446,702 460,706 /
  460,704 446,712 432,724 420,738 412,754 414,770 422,784 436,792 450,792 462,784 472,778 /
  466,790 450,796 430,800 410,804 394,812 378,812 360,820 340,830 320,836 304,840 290,848 276,862 262,876 248,892 236,908 224,926 214,944 208,952 / 302,786 298,800 296,816 290,832 284,848 /
  302,784 310,796 322,794 336,784 352,778 360,764 374,754 388,742 400,726 410,710 412,694 402,688 388,692 / 484,590 494,580 504,566 514,552 / 500,602 486,600 474,606 462,618 /
  500,608 480,622 466,634 450,642 434,648 / 548,622 558,636 560,652 554,668 544,686 530,698 514,712 498,722 488,728 474,724 462,722 /
  488,730 498,748 496,766 488,784 482,800 472,814 458,822 444,828 428,826 420,834 428,842 446,838 464,842 482,846 490,834 504,826 518,834 532,842 /
  532,842 534,830 538,820 550,812 562,804 580,804 600,804 620,806 634,808 / 634,808 626,796 628,786 640,778 644,770 / 648,772 660,784 672,796 680,810 / 680,810 690,796 702,784 716,788 724,790 /
  710,776 706,764 714,750 728,744 742,744 752,754 754,768 756,784 / 756,782 762,764 766,744 772,724 782,716 794,724 802,740 804,760 800,784 794,806 786,828 774,846 762,860 752,870 738,870 /
  752,872 730,878 706,876 680,874 656,870 634,860 612,850 596,842 588,840 / 588,840 578,852 564,864 550,866 538,872 516,872 496,876 480,874 460,868 440,866 424,860 410,862 /
  480,878 498,886 514,902 528,914 536,926 / 536,926 540,912 552,902 568,892 584,894 600,902 616,914 632,926 642,928 / 642,918 656,910 676,912 696,916 708,922 /
  708,922 704,908 718,900 732,894 744,886 760,888 776,896 796,898 / 798,898 806,888 814,874 830,858 842,842 856,838 872,830 890,832 904,838 916,824 926,806 942,788 960,780 976,786 986,798 /
  556,626 566,630 590,630 612,630 626,622 640,612 646,602 /
  646,600 654,606 670,608 690,606 702,602 716,596 730,588 744,586 752,594 758,606 770,614 784,612 800,604 812,592 820,578 820,562 808,546 792,532 774,518 758,512 744,506 /
  800,538 822,546 844,554 866,550 / 866,550 876,566 880,582 892,600 908,614 924,624 928,640 924,648 / 618,642 604,656 590,672 580,686 574,698 /
  578,708 564,706 550,714 540,722 534,734 540,746 552,748 / 552,750 538,754 526,762 516,774 512,784 520,796 534,802 546,804 /
  618,642 632,646 644,658 644,666 636,678 628,692 620,702 608,702 600,692 594,694 600,708 600,724 598,740 590,752 576,762 562,770 556,768 558,782 552,794 546,804 /
  690,606 688,622 678,636 676,650 684,662 700,670 712,666 722,656 724,650 / 704,672 704,690 708,704 /
  706,704 696,694 680,698 666,706 650,716 636,732 628,746 632,756 642,762 656,754 670,742 682,732 692,738 704,736 718,726 732,712 746,694 752,676 754,656 748,638 736,624 722,616 706,614 690,616 /
  946,700 940,682 932,664 916,646 900,634 880,624 862,622 846,630 832,642 820,658 814,676 808,696 810,716 816,736 830,752 848,766 860,772 872,762 882,746 888,726 892,706 /
  894,712 900,730 916,740 936,742 952,734 960,716 970,694 978,672 982,650 976,632 964,620 952,610 950,598 956,590`;
/** A spot in the photo, as a share of the way out to the armhole and of the way down to the hem. */
const spot = ([x, y]) => { const a = x - TOP[0], b = y - TOP[1], det = OVER[0] * DOWN[1] - OVER[1] * DOWN[0], u = (a * DOWN[1] - b * DOWN[0]) / det, v = (OVER[0] * b - OVER[1] * a) / det; return [(u > 0 ? u * 0.90 : u) / WIDE, v / LONG]; };
const LINES = RUNS.trim().split('/').map((run) => run.trim().split(/\s+/).map((p) => spot(p.split(',').map(Number))));

const SIDES = 9, EVERY = 0.0019, ZIP = 0.0165, SEAM = 0.0105; // the last two: how far the middle of a cord stays from the middle of the zip, and from the seams
/** Cut edges rolled up into thick, frayed cords, each a line of places on the cloth. They are real shape, as they stand up from it and catch the light. */
class Frayed {
  constructor(g, skin, { zip, low, band, chest, arm }) {
    const rest = g.getAttribute('aRest').array, lay = g.getAttribute('aLay').array, find = this.places(rest, lay, skin, arm.from[1] - 0.10);
    // It ends just above the bottom band, and on a short one it is made smaller all over before it is squashed.
    const tall = min((zip - low - band - 0.010) / 0.845, (chest / WIDE) * 1.15 * LONG), wide = min(chest * 0.96, (tall / LONG / 0.62) * WIDE), THICK = (this.thick = 0.0014 + 0.0060 * wide);
    const rings = [], idx = [], hair = [], { room, fits } = this.panel(rest, lay, skin, LINES.flat().map(([u, v]) => [u * wide, zip - v * tall]));
    for (const line of LINES) {
      const pts = line.map(([u, v]) => new THREE.Vector3(u * wide, zip - v * tall, 0)), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = max(4, Math.round(c.getLength() / EVERY)), run = [];
      // Each side keeps to its own front panel, so a line that would cross the zip is parted there.
      let side = 0; const part = () => { if (run.length > 3) rings.push(run.splice(0)); run.length = 0; };
      for (const [i, p] of c.getSpacedPoints(n).entries()) {
        const s = p.x < 0 ? -1 : 1, x = fits(p.x, p.y), at = find(x + 0.0010 * (wave(i * 0.21, rings.length) - 0.5), p.y + 0.0010 * (wave(rings.length, i * 0.21) - 0.5));
        if (!at || s !== side) part(); side = s; if (at) run.push({ ...at, i, room: min(abs(x) - 0.007, room(p.y) - abs(x)) });
      }
      if (run.length > 3) rings.push(run);
    }
    this.spots = rings.flat(); const S = this.spots.length, N = S * SIDES; this.local = new Float32Array(N * 6); this.next = new Int32Array(S); this.last = new Int32Array(S);
    const lie = new Float32Array((N) * 4); let o = 0;
    const faint = new Float32Array(S).fill(1);
    rings.forEach((run, r) => run.forEach((s, i) => {
      const e = min(i, run.length - 1 - i), end = [0.06, 0.55, 0.88][e] ?? 1, tuft = e < 4 ? 1.12 : 1, fat = THICK * end * tuft * mix(0.84, 1.20, wave(i * 0.16, r * 7.3)); faint[o] = min(1, e / 3); this.last[o] = i ? o - 1 : o; this.next[o] = i < run.length - 1 ? o + 1 : o;
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * TAU, shag = 0.70 + 0.62 * rnd(o * 1.37, k * 3.1), c = cos(a) * fat * shag * 1.06, q = max(-0.25, sin(a)) * fat * shag * 0.98 + fat * 0.42, l = this.local, m = (o * SIDES + k) * 6;
        l[m] = c; l[m + 1] = q; l[m + 2] = (rnd(o, k) - 0.5) * EVERY * 1.1; l[m + 3] = cos(a) + (rnd(k, o) - 0.5) * 0.5; l[m + 4] = sin(a) + 0.12; l[m + 5] = (rnd(o + 5, k) - 0.5) * 0.9;
        lie.set([k / SIDES, i * EVERY, sin(a), rnd(o, 9)], (o * SIDES + k) * 4);
        if (i < run.length - 1) { const A = o * SIDES + k, B = o * SIDES + (k + 1) % SIDES; idx.push(A, B, A + SIDES, B, B + SIDES, A + SIDES); }
      }
      // Loose threads: short ones all along both sides, and here and there a long one.
      for (const side of [-1, 1]) if (rnd(o, side + 3) < 0.62) hair.push([o, side, mix(0.0022, 0.0052, rnd(o, side + 8) ** 2), (rnd(o, side + 4) - 0.5) * 1.5, 0.00016]);
      if (s.room > 0.026 && rnd(o, 77) < (e < 3 ? 0.10 : 0.006)) hair.push([o, rnd(o, 78) < 0.5 ? -1 : 1, mix(0.008, 0.015, rnd(o, 79)), (rnd(o, 80) - 0.5) * 2.2, 0.00020]);
      o++;
    }));
    this.hair = hair; this.N = N; const H = hair.length * 4, lies = new Float32Array((N + H) * 4); lies.set(lie);
    hair.forEach((_, i) => { const a = N + i * 4; for (let k = 0; k < 4; k++) lies.set([0.5, k / 3, 0.8, 2 + rnd(i)], (a + k) * 4); idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); });
    const G = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) G.setAttribute(k, new THREE.BufferAttribute(new Float32Array((N + H) * 3), 3).setUsage(THREE.DynamicDrawUsage));
    G.setAttribute('aLie', new THREE.BufferAttribute(lies, 4)); G.setIndex(idx);
    // The shade they throw on the cloth close by, which makes them stand out.
    const D = new THREE.BufferGeometry(), dark = new Float32Array(S * 20), si = []; for (let s = 0; s < S; s++) for (let k = 0; k < 5; k++) { dark.set([0.10, 0.02, 0.05, [0, 0.34, 0.52, 0.34, 0][k] * faint[s]], (s * 5 + k) * 4); if (k < 4 && this.next[s] !== s) { const a = s * 5 + k; si.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } }
    D.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * 15), 3).setUsage(THREE.DynamicDrawUsage)); D.setAttribute('color', new THREE.BufferAttribute(dark, 4)); D.setIndex(si);
    this.shade = new THREE.Mesh(D, gloom()); this.shade.renderOrder = 38; this.shade.frustumCulled = false;
    this.mesh = new THREE.Mesh(G, frayed()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  /** The front panel on either side of the zip: how far out it goes at each height, to the armhole or the side, and where a spot of the design
   *  goes to stay on it. Most of the design only moves over a little, and what would reach past the seam is drawn in along it. */
  panel(rest, lay, skin, spots) {
    const H = 0.012, y0 = 0.7, n = 90, far = new Float32Array(n).fill(9);
    const meet = (a, b, f) => { const p = f(a), q = f(b); if (p * q > 0 || p === q) return; const t = p / (p - q), i = Math.round((mix(rest[a * 3 + 1], rest[b * 3 + 1], t) - y0) / H); if (i >= 0 && i < n) far[i] = min(far[i], mix(abs(lay[a * 4]), abs(lay[b * 4]), t)); };
    for (let t = 0; t < skin.length; t += 3) for (let e = 0; e < 3; e++) { const a = skin[t + e], b = skin[t + (e + 1) % 3]; if (lay[a * 4 + 1] > 0 && lay[b * 4 + 1] > 0) meet(a, b, (v) => lay[v * 4 + 2] - 0.5); else if (lay[a * 4 + 2] < 0.5 && lay[b * 4 + 2] < 0.5) meet(a, b, (v) => lay[v * 4 + 1]); }
    for (let i = 1; i < n; i++) if (far[i] > 8) far[i] = far[i - 1]; for (let i = n - 2; i >= 0; i--) if (far[i] > 8) far[i] = far[i + 1];
    let even = far; for (let k = 0; k < 3; k++) even = even.map((v, i) => min(v, (even[max(0, i - 1)] + 2 * v + even[min(n - 1, i + 1)]) / 4));
    const room = (y) => { const f = clamp((y - y0) / H, 0, n - 1.001), i = f | 0; return mix(even[i], even[i + 1], f - i) - SEAM; };
    const size = [-1, 1].map((s) => 1.2 / max(1.2, ...spots.filter(([x]) => x * s > 0).map(([x, y]) => abs(x) / room(y))));
    return { room, fits: (x, y) => { const R = room(y), t = (abs(x) * size[x < 0 ? 0 : 1]) / R, in_ = t < 0.72 ? t : 0.72 + 0.28 * (1 - exp(-(t - 0.72) / 0.28)); return (x < 0 ? -1 : 1) * (ZIP + in_ * (R - ZIP)); } };
  }
  /** Finds the three points of the cloth's front round a place on the pattern. */
  places(rest, lay, skin, armpit) {
    const C = 0.012, cells = new Map(), key = (i, j) => (i + 60) * 500 + j;
    for (let t = 0; t < skin.length; t += 3) {
      const v = [skin[t], skin[t + 1], skin[t + 2]]; if (v.some((q) => lay[q * 4 + 1] < 0 || (lay[q * 4 + 2] > 0.55 && rest[q * 3 + 1] < armpit))) continue; // the front, and not the sleeve below the armpit
      const x = v.map((q) => lay[q * 4]), y = v.map((q) => rest[q * 3 + 1]); if (max(...x) - min(...x) > 0.05) continue;
      for (let i = Math.floor(min(...x) / C); i <= Math.floor(max(...x) / C); i++) for (let j = Math.floor(min(...y) / C); j <= Math.floor(max(...y) / C); j++) { const k = key(i, j); if (cells.has(k)) cells.get(k).push(t); else cells.set(k, [t]); }
    }
    return (x, y) => {
      for (const t of cells.get(key(Math.floor(x / C), Math.floor(y / C))) || []) {
        const v = [skin[t], skin[t + 1], skin[t + 2]], [ax, bx, cx] = v.map((q) => lay[q * 4]), [ay, by, cy] = v.map((q) => rest[q * 3 + 1]), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (abs(d) < 1e-12) continue;
        const p = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, q = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (p > -0.001 && q > -0.001 && p + q < 1.001) return { v, w: [p, q, 1 - p - q] };
      }
      return null;
    };
  }
  fit(P, N) {
    const { spots, local: L, next, last, hair } = this, S = spots.length, pos = this.mesh.geometry.attributes.position, nor = this.mesh.geometry.attributes.normal, p = pos.array, q = nor.array, dark = this.shade.geometry.attributes.position, d = dark.array, B = (this.base ||= new Float32Array(S * 3)), U = (this.up ||= new Float32Array(S * 3)), F = (this.frame ||= new Float32Array(S * 6)), THICK = this.thick;
    for (let s = 0; s < S; s++) { const { v, w } = spots[s]; for (let a = 0; a < 3; a++) { let x = 0, n = 0; for (let k = 0; k < 3; k++) { x += P[v[k] * 3 + a] * w[k]; n += N[v[k] * 3 + a] * w[k]; } B[s * 3 + a] = x; U[s * 3 + a] = n; } }
    for (let s = 0; s < S; s++) {
      const o = s * 3, a = last[s] * 3, b = next[s] * 3; let tx = B[b] - B[a], ty = B[b + 1] - B[a + 1], tz = B[b + 2] - B[a + 2], l = sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
      let ux = U[o], uy = U[o + 1], uz = U[o + 2]; l = ux * tx + uy * ty + uz * tz; ux -= tx * l; uy -= ty * l; uz -= tz * l; l = sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= l; uy /= l; uz /= l;
      const cx = uy * tz - uz * ty, cy = uz * tx - ux * tz, cz = ux * ty - uy * tx; U[o] = ux; U[o + 1] = uy; U[o + 2] = uz; const f = s * 6; F[f] = cx; F[f + 1] = cy; F[f + 2] = cz; F[f + 3] = tx; F[f + 4] = ty; F[f + 5] = tz;
      for (let k = 0; k < 5; k++) { const c = (k - 2) * THICK * 1.05, i = s * 15 + k * 3; d[i] = B[o] + cx * c + ux * 0.0006; d[i + 1] = B[o + 1] + cy * c + uy * 0.0006; d[i + 2] = B[o + 2] + cz * c + uz * 0.0006; }
      for (let k = 0; k < SIDES; k++) {
        const m = (s * SIDES + k) * 6, i = (s * SIDES + k) * 3, c = L[m], h = L[m + 1], t = L[m + 2], nc = L[m + 3], nh = L[m + 4], nt = L[m + 5];
        p[i] = B[o] + cx * c + ux * h + tx * t; p[i + 1] = B[o + 1] + cy * c + uy * h + ty * t; p[i + 2] = B[o + 2] + cz * c + uz * h + tz * t;
        const x = cx * nc + ux * nh + tx * nt, y = cy * nc + uy * nh + ty * nt, z = cz * nc + uz * nh + tz * nt, r = 1 / (sqrt(x * x + y * y + z * z) || 1); q[i] = x * r; q[i + 1] = y * r; q[i + 2] = z * r;
      }
    }
    for (let h = 0; h < hair.length; h++) {
      const [s, side, long, slant, wide] = hair[h], o = s * 3, f = s * 6, i = (this.N + h * 4) * 3;
      for (let a = 0; a < 3; a++) {
        const c = F[f + a] * side, t = F[f + 3 + a], u = U[o + a], root = B[o + a] + c * THICK * 0.85 + u * THICK * 0.55, tip = root + (c + t * slant) * long + u * (long < 0.006 ? 0.0006 : -0.0004);
        p[i + a] = root - t * wide; p[i + 3 + a] = root + t * wide; p[i + 6 + a] = tip - t * wide * 0.5; p[i + 9 + a] = tip + t * wide * 0.5; for (let k = 0; k < 4; k++) q[i + k * 3 + a] = u * 0.9 + c * 0.3;
      }
    }
    pos.needsUpdate = nor.needsUpdate = dark.needsUpdate = true;
  }
  paint(c) { dye(this.mesh.material, new THREE.Color(c), 0.4); }
}
/** Cotton threads, twisted and coming apart: paler on top, where they fluff out, and dark in between them. */
function frayed() {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.95, sheen: 1, sheenRoughness: 0.5, specularIntensity: 0.1, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'frayed';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLie; varying vec4 vLie;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = aLie;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLie;').replace('#include <color_fragment>', `#include <color_fragment>
      { float w = fwidth(vLie.y), far = smoothstep(.0003, .0011, w), t = vLie.y / .0011 + vLie.x * 5. + 1.5 * sin(vLie.y * 900. + vLie.w * 4.), ply = mix(.5 + .5 * sin(t * 6.283), .6, far), hair = step(1.5, vLie.w);
        float fluff = fract(sin(dot(floor(vec2(vLie.x * 14., vLie.y * 1600.)), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= mix(mix(.42, 1.12, smoothstep(-1., .55, vLie.z)) * mix(.74, 1.12, ply) * mix(.80, 1.14, vLie.w) * mix(mix(.82, 1.12, fluff), 1., far), 1.06, hair); }`);
  };
  return m;
}

// --- The hood ------------------------------------------------------------------------------

const A = 40, B = 48, LAYER = 0.0052, ROLL = 4, SEWN = 5, REST = 0.0125; // arches from the edge to the back of the neck, spaces across each, how thick it is, points round the rolled edge and down the strip that joins it on, and how far off the skin it rests, with room for the ski mask
/** Two curves joined at their ends: the way from p to q, setting off towards a and arriving from b. */
const curve = (p, a, b, q, t) => { const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1, 2].map((k) => p[k] * w[0] + a[k] * w[1] + b[k] * w[2] + q[k] * w[3]); };
const through = (list, t) => { const f = clamp(t) * (list.length - 1), i = min(f | 0, list.length - 2), g = f - i, P = (k) => list[clamp(k, 0, list.length - 1)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * g + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * g * g + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * g * g * g)); };

/** The hood is a row of arches from one side of the neck over to the other, the first round the face and the last at the back of the neck, where they run out.
 *  Both ways it can lie are worked out on the standing body, and it goes from one to the other. Up, it turns with her head, and down, it lies on her back. */
class Hood {
  constructor(figure, m) {
    this.figure = figure; this.body = figure.body; this.m = { marks: m.marks, ...m.net }; this.lift = 0; this.t = null;
    const n = (A + 1) * (B + 1), C = B + 1; this.n = n; this.up = new Float32Array(n * 3); this.down = new Float32Array(n * 3); this.mid = new Float32Array(n * 3); this.far = new Float32Array(n); this.now = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    const idx = []; for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * C + j, b = a + 1, c = a + C, d = c + 1; idx.push(a, b, c, b, d, c); }
    this.net = Uint32Array.from(idx);
    // The outside, the inside, and the roll that joins them along the edge.
    const all = [], out = n * 2; for (let i = 0; i < idx.length; i += 3) { all.push(idx[i], idx[i + 1], idx[i + 2]); all.push(n + idx[i], n + idx[i + 2], n + idx[i + 1]); }
    for (let r = 0; r < ROLL - 1; r++) for (let j = 0; j < B; j++) { const a = out + r * C + j, b = a + 1, c = a + C, d = c + 1; all.push(a, c, b, b, c, d); }
    // And a strip from its foot down under the neckline of the cloth, or skin shows between the two.
    const sewn = (this.sewn = out + ROLL * C); for (const s of [0, 1]) for (let i = 0; i < A; i++) for (let r = 0; r < SEWN - 1; r++) { const a = sewn + (s * (A + 1) + i) * SEWN + r, b = a + 1, c = a + SEWN, d = c + 1; all.push(a, b, c, b, d, c, a, c, b, b, c, d); }
    const N = (this.N = sewn + 2 * SEWN * (A + 1)), g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['aRest', 3], ['aLay', 4], ['aInfo', 4], ['aTuck', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * s), s)); g.setIndex(all);
    for (const k of ['position', 'normal']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
    this.mesh = new THREE.Mesh(g, clothMaterial({ id: m.id === 'sprayed' ? 'sprayedhood' : 'hood', marks: m.marks })); this.mesh.material.side = THREE.FrontSide; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.slot = m.id;
    this.ring();
    figure.followers.push(this);
  }
  /** The edge of the neckline, in order round the neck from the front, and the skin each part of it belongs to. */
  ring() {
    const { rest, head, index } = this.m, count = rest.length / 3, seen = new Map(), zc = (this.zc = this.m.marks.neck[2]);
    for (let i = 0; i < index.length; i += 3) for (let e = 0; e < 3; e++) { const a = index[i + e], b = index[i + ((e + 1) % 3)], k = a < b ? a * count + b : b * count + a; seen.set(k, (seen.get(k) || 0) + 1); }
    const rim = new Set(); for (const [k, c] of seen) if (c === 1) for (const v of [Math.floor(k / count), k % count]) if (head[v] < 0.02) rim.add(v);
    this.rim = [...rim].map((v) => ({ v, a: Math.atan2(rest[v * 3], rest[v * 3 + 2] - zc) })).sort((p, q) => p.a - q.a);
    // The way into the cloth from each point of the edge.
    this.into = new Map(); for (const k of seen.keys()) { const a = Math.floor(k / count), b = k % count; for (const [p, q] of [[a, b], [b, a]]) if (rim.has(p) && !rim.has(q)) { if (this.into.has(p)) this.into.get(p).push(q); else this.into.set(p, [q]); } }
    // Each arch starts from its own place round the neck.
    this.feet = Array.from({ length: A + 1 }, (_, i) => mix(0.035, PI, (i / A) ** 0.92)).map((a) => [this.between(-a), this.between(a)]);
    this.build = this.body.positions.slice();
  }
  between(a) { const R = this.rim, n = R.length; let i = R.findIndex((r) => r.a > a); if (i < 0) i = 0; const q = R[i], p = R[(i + n - 1) % n], gap = (q.a - p.a + TAU) % TAU || 1; return [p.v, q.v, clamp(((a - p.a + TAU) % TAU) / gap)]; }
  /** The cloth beside a foot of an arch: where its edge is, the way into it, and the way it faces. */
  beside(P, [a, b, t]) {
    const one = (v) => { const p = [0, 1, 2].map((k) => P[v * 3 + k]), list = this.into.get(v); if (!list) return [p, null]; const d = unit([0, 1, 2].map((k) => list.reduce((s, q) => s + P[q * 3 + k], 0) / list.length - p[k])); return [p, d]; }, [p, d] = one(a), [q, e] = one(b), way = unit([0, 1, 2].map((k) => mix((d || e)[k], (e || d)[k], t)));
    let n = unit(cross(way, sub(q, p))); if (n[1] < 0) n = n.map((v) => -v); return [p.map((v, k) => mix(v, q[k], t)), way, n];
  }
  /** Where a foot of an arch is, in some set of the cloth's points. */
  foot(P, [a, b, t]) { return [0, 1, 2].map((k) => mix(P[a * 3 + k], P[b * 3 + k], t)); }

  /** What it can lie on: the skin, and on a raised hood a cap as well. The spots on that come after `body.count`. */
  under() {
    const { body, figure: { hat } } = this, { posed, normals, count } = body; if (!hat) return { S: posed, N: normals, count };
    const { P, N } = hat.dome(), join = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; }; return { S: join(posed, P), N: join(normals, N), count: count + P.length / 3 };
  }
  /** A cap has been put on or taken off. */
  hatted() { this.hung = null; if (this.to !== undefined) this.fit(); }

  /** The body has a new shape: work out afresh how the hood lies on it, up and down. */
  fit() {
    const { body, up, down, mid, far } = this, P = body.posed, J = body.joints, C = B + 1, rest = this.m.rest;
    // The neckline moves with the skin it was cut round.
    this.tie ||= this.rim.map(({ v }) => { let best = 9, at = 0; for (let q = 0; q < body.count; q++) { if (abs(body.arm[q]) > 0.05) continue; const d = (this.build[q * 3] - rest[v * 3]) ** 2 + (this.build[q * 3 + 1] - rest[v * 3 + 1]) ** 2 + (this.build[q * 3 + 2] - rest[v * 3 + 2]) ** 2; if (d < best) { best = d; at = q; } } return at; });
    const S = (this.stood = new Float32Array(rest.length)); this.rim.forEach(({ v }, i) => { const q = this.tie[i] * 3; for (let k = 0; k < 3; k++) S[v * 3 + k] = rest[v * 3 + k] + body.positions[q + k] - this.build[q + k]; });
    this.at = this.feet.map((f) => f.map((q) => this.foot(S, q)));
    // The size of the head, and the line of the neck and back behind.
    const neck = J.neck[1]; let wide = 0, front = -9, back = 9, top = 0; for (let v = 0; v < body.count; v++) { const o = v * 3, y = P[o + 1]; if (y > top) top = y; if (y > neck + 0.10) { wide = max(wide, P[o]); back = min(back, P[o + 2]); } if (y > body.top - 0.10) front = max(front, P[o + 2]); }
    const over = (this.lies = this.under()), S1 = over.S; for (let o = body.count * 3; o < over.count * 3; o += 3) { wide = max(wide, S1[o]); if (S1[o + 1] > body.top - 0.05) front = max(front, S1[o + 2]); back = min(back, S1[o + 2]); top = max(top, S1[o + 1]); } // and of a cap on it
    const behind = (y) => { let z = 9; for (let v = 0; v < body.count; v++) { const o = v * 3; if (abs(P[o + 1] - y) < 0.012 && abs(P[o]) < 0.03 && P[o + 2] < z) z = P[o + 2]; } return z; };
    const nape = this.at[A][0], ny = nape[1], bz = [0, 0.05, 0.10, 0.15, 0.20].map((d) => behind(ny - d)), spine = (y) => { const f = clamp((ny - y) / 0.05, 0, 3.999), i = f | 0; return mix(bz[i], bz[i + 1], f - i); };
    const chin = neck + 0.055, W = wide;
    // Up: over the forehead, the crown, and down the back of the head to the nape.
    const overTop = [[0, top - 0.012, front + 0.034], [0, top + 0.018, front - 0.035], [0, top + 0.021, mix(front, back, 0.62)], [0, top - 0.024, back - 0.018], [0, top - 0.105, back - 0.024], [0, chin + 0.035, back - 0.020], [0, mix(ny, chin, 0.35), mix(nape[2], back, 0.4) - 0.018], nape];
    // Down: a loop of cloth that stands behind the neck, falls down the back, turns under and comes back up to the nape.
    const Y = (d) => ny - d, hang = [[0, Y(-0.012), spine(Y(0)) - 0.074], [0, Y(0.045), spine(Y(0.04)) - 0.092], [0, Y(0.125), spine(Y(0.12)) - 0.084], [0, Y(0.196), spine(Y(0.19)) - 0.056], [0, Y(0.206), spine(Y(0.2)) - 0.024], [0, Y(0.120), spine(Y(0.12)) - 0.016], [0, Y(0.045), spine(Y(0.045)) - 0.014], nape];
    for (let i = 0; i <= A; i++) {
      const a = i / A, U = through(overTop, a), D = through(hang, a), [l, r] = this.at[i], end = step(1, 0.80, a);
      for (let j = 0; j <= B; j++) {
        const b = (j / B) * 2 - 1, s = b < 0 ? -1 : 1, h = 1 - abs(b), F = s < 0 ? l : r, o = (i * C + j) * 3, put = (to, p) => { to[o] = p[0]; to[o + 1] = p[1]; to[o + 2] = p[2]; };
        if (i === A) { put(up, nape); put(down, nape); continue; }
        const t = h ** 0.92;
        // Up: out past the cheek, then over.
        const x1 = mix(W + 0.062, mix(abs(F[0]), 0.07, 0.6), a ** 1.6), y1 = mix(chin + 0.040, mix(F[1], U[1], 0.42), step(0, 0.6, a)), z1 = mix(mix(F[2], front, 0.55) - 0.030, mix(F[2], U[2], 0.75), step(0, 0.55, a));
        const p = curve(F, [s * x1, y1, z1], [s * (W + 0.050) * end * mix(1, 0.92, a), U[1] + 0.004 * end, U[2]], U, t); put(up, p);
        // Down: up beside the neck, round behind it, and into the bag.
        // The edge stands close beside the neck, what comes after it lies further and further out, and the part that comes back up inside is narrower again.
        const out = step(0, 0.30, a), in_ = step(0.46, 0.64, a), w2 = mix(mix(0.128, 0.158, out), 0.092, in_) * end;
        const c1 = [s * mix(mix(0.074, abs(F[0]) + 0.016, out), abs(F[0]) * 0.88, in_), F[1] + mix(mix(0.120, 0.050, out), 0.004, in_), F[2] - mix(mix(0.004, 0.045, out), 0.030, in_) * end], c2 = [s * w2, D[1] + mix(mix(0.066, 0.016, out), 0.004, in_), D[2] + mix(mix(0.040, 0.006, out), 0.002, in_) * end];
        put(down, curve(F, c1, c2, D, t));
      }
    }
    this.ease(down, 14); this.creases(); this.clear(up, (a) => 0.011, 2); this.clear(down, (a, h) => mix(mix(0.008, 0.041, step(0.05, 0.28, a)), 0.014, step(0.45, 0.68, a)) * step(0, 0.34, h) + 0.006 + 0.010 * step(0, 0.05, h) * step(0.18, 0.06, h), 5);
    this.nape = ny; this.chin = chin; this.measure(); this.cut = up.slice(); this.stiff = true; if (this.to) this.fall();
    this.half(); this.bone(spine);
    this.bend();
  }
  /** Half way it is lifted clear, back from the head. */
  half() {
    const { up, mid } = this, C = B + 1, nape = this.at[A][0], ny = nape[1];
    for (let v = 0; v < this.n; v++) { const o = v * 3, i = (v / C) | 0, j = v % C, h = 1 - abs((j / B) * 2 - 1), F = this.at[i][j * 2 < B ? 0 : 1], k = step(0, 0.35, h), c = cos(1.25), s = sin(1.25), dy = up[o + 1] - ny, dz = up[o + 2] - nape[2] + 0.03; const y = ny + 0.05 + dy * c + dz * s * 0.6, z = nape[2] - 0.05 - dy * s + dz * c; mid[o] = up[o]; mid[o + 1] = mix(F[1], y, k); mid[o + 2] = mix(F[2], z, k); }
  }
  /** The bones at the top of her head and between her shoulders, which it goes by in a pose. */
  bone(spine) {
    const { body, nape: ny } = this, P = body.posed;
    let hi = 0, lo = 0, near = 9; for (let v = 0; v < body.count; v++) { if (P[v * 3 + 1] > P[hi * 3 + 1]) hi = v; const d = P[v * 3] ** 2 + (P[v * 3 + 1] - ny + 0.09) ** 2 + (P[v * 3 + 2] - spine(ny - 0.09)) ** 2; if (d < near) { near = d; lo = v; } }
    this.bones = [lo, hi];
  }

  /** Raised, it is let go as cloth: its weight pulls it down on to the head, and what is to spare folds where it likes. `cut` is the hood
   *  as it was sewn, which gives the lengths, and once it has fallen a small change of body only needs it to settle a little. */
  fall() {
    const { body, n, cut, up: P } = this, C = B + 1, { S, N, count: all } = this.lies, cap = body.count * 3; this.stiff = false;
    if (!this.ties) { const T = [], K = [], tie = (i, j, a, b, k) => { if (i + a <= A && j + b >= 0 && j + b <= B) { T.push(i * C + j, (i + a) * C + j + b); K.push(k); } }; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { tie(i, j, 0, 1, 1); tie(i, j, 1, 0, 1); tie(i, j, 1, 1, 0.35); tie(i, j, 1, -1, 0.35); tie(i, j, 0, 3, i < 4 ? 0.35 : 0.10); tie(i, j, 3, 0, 0.22); } this.ties = Int32Array.from(T); this.hold = Float32Array.from(K); }
    const { ties, hold } = this, count = hold.length, long = new Float32Array(count); for (let e = 0; e < count; e++) { const a = ties[e * 2] * 3, b = ties[e * 2 + 1] * 3; long[e] = hypot(cut[a] - cut[b], cut[a + 1] - cut[b + 1], cut[a + 2] - cut[b + 2]); }
    const free = new Uint8Array(n); for (let v = 0; v < n; v++) free[v] = v < A * C && v % C > 0 && v % C < B ? 1 : 0;
    let far = 9; if (this.hung) { far = 0; for (let o = 0; o < n * 3; o++) far = max(far, abs(cut[o] - this.was[o])); } const again = far < 0.02, steps = again ? 12 : 280;
    if (again) for (let o = 0; o < n * 3; o++) P[o] = this.hung[o] + cut[o] - this.was[o]; else P.set(cut);
    // The skin round about, thinned out, in boxes to look it up by.
    const low = this.nape - 0.12, cell = 0.05, key = (x, y, z) => (Math.floor(x / cell) + 40) * 1e4 + (Math.floor(y / cell) + 20) * 100 + Math.floor(z / cell) + 40, grid = new Map(); for (let v = 0; v < all; v += v < body.count ? 3 : 1) if (S[v * 3 + 1] > low && abs(S[v * 3]) < 0.24) { const k = key(S[v * 3], S[v * 3 + 1], S[v * 3 + 2]); if (grid.has(k)) grid.get(k).push(v * 3); else grid.set(k, [v * 3]); }
    const close = new Int32Array(n).fill(-1), Q = P.slice(), h = cell / 2;
    for (let s = 0; s < steps; s++) {
      if (s % 10 === 0) for (let v = 0; v < n; v++) { if (!free[v]) continue; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let best = 9, at = -1; for (const a of [-h, h]) for (const b of [-h, h]) for (const c of [-h, h]) { const list = grid.get(key(x + a, y + b, z + c)); if (list) for (const q of list) { const d = (S[q] - x) ** 2 + (S[q + 1] - y) ** 2 + (S[q + 2] - z) ** 2; if (d < best) { best = d; at = q; } } } close[v] = at; }
      for (let v = 0; v < n; v++) if (free[v]) { const o = v * 3; for (let k = 0; k < 3; k++) { const was = P[o + k]; P[o + k] += (was - Q[o + k]) * 0.95 - (k === 1 ? 0.00010 : 0); Q[o + k] = was; } }
      for (let r = 0; r < 4; r++) for (let e = 0; e < count; e++) {
        const i = ties[e * 2], j = ties[e * 2 + 1], a = i * 3, b = j * 3, w = free[i] + free[j]; if (!w) continue; const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-6) continue;
        const f = ((l - long[e]) / l) * hold[e] / w; if (free[i]) { P[a] += x * f; P[a + 1] += y * f; P[a + 2] += z * f; } if (free[j]) { P[b] -= x * f; P[b + 1] -= y * f; P[b + 2] -= z * f; }
      }
      // It rests on the skin, and grips there.
      for (let v = 0; v < n; v++) { const q = close[v]; if (q < 0) continue; const o = v * 3, grip = N[q + 1] > 0.5 ? 0.97 : 0.6, d = (P[o] - S[q]) * N[q] + (P[o + 1] - S[q + 1]) * N[q + 1] + (P[o + 2] - S[q + 2]) * N[q + 2], room = (q < cap ? REST : 0.0055) * step(0, 0.03, min(v % C, B - (v % C)) * 0.006); if (d < room) for (let k = 0; k < 3; k++) { P[o + k] += N[q + k] * (room - d); Q[o + k] = mix(Q[o + k], P[o + k], grip); } }
    }
    this.hung = P.slice(); this.was = cut.slice(); this.ease(P, 6);
  }
  /** Soft folds, more where it is bunched up. */
  creases() {
    const C = B + 1;
    for (const [P, deep] of [[this.up, 0.0030], [this.down, 0.0075]]) {
      const n = vertexNormals(P, this.net, new Float32Array(this.n * 3));
      for (let i = 1; i < A; i++) for (let j = 1; j < B; j++) { const v = i * C + j, a = i / A, b = (j / B) * 2 - 1, h = 1 - abs(b), k = deep * step(0, 0.12, h) * step(0, 0.22, a) * step(1, 0.86, a) * (P === this.up ? mix(1.3, 0.25, step(0.2, 0.6, h)) : 1), f = (wave(a * 9 + b * 3.1 + 5, b * 5.2 + a * 4) - 0.5) * 2 + (wave(a * 15 - b * 6, b * 9 + 20) - 0.5) * 0.8; for (let q = 0; q < 3; q++) P[v * 3 + q] += n[v * 3 + q] * f * k; }
    }
  }
  /** Keep it off the skin by so much, and then even it out. */
  clear(P, room, rounds) {
    const { n } = this, { S, N, count } = P === this.up ? this.lies : { S: this.body.posed, N: this.body.normals, count: this.body.count }, C = B + 1, low = this.at[A][0][1] - 0.32, cell = 0.08, half = cell / 2, key = (x, y, z) => (Math.floor(x / cell) + 40) * 1e4 + (Math.floor(y / cell) + 20) * 100 + Math.floor(z / cell) + 40, grid = new Map();
    for (let v = 0; v < count; v++) if (S[v * 3 + 1] > low && abs(S[v * 3]) < 0.30) { const k = key(S[v * 3], S[v * 3 + 1], S[v * 3 + 2]); if (grid.has(k)) grid.get(k).push(v); else grid.set(k, [v]); }
    const close = new Int32Array(n); // the nearest skin to each, looked for every other time
    for (let r = 0; r < rounds; r++) {
      for (let v = 0; v < n; v++) {
        const o = v * 3, h = 1 - abs(((v % C) / B) * 2 - 1); if (!h || v >= A * C) continue; const x = P[o], y = P[o + 1], z = P[o + 2]; let best = 9, at = r & 1 ? close[v] : -1;
        if (!(r & 1)) for (const a of [-half, half]) for (const b of [-half, half]) for (const c of [-half, half]) for (const q of grid.get(key(x + a, y + b, z + c)) || []) { const d = (S[q * 3] - x) ** 2 + (S[q * 3 + 1] - y) ** 2 + (S[q * 3 + 2] - z) ** 2; if (d < best) { best = d; at = q * 3; } }
        close[v] = at; if (at < 0) continue; const d = (x - S[at]) * N[at] + (y - S[at + 1]) * N[at + 1] + (z - S[at + 2]) * N[at + 2], want = room(((v / C) | 0) / A, h) * step(0, 0.05, h); if (d < want) for (let k = 0; k < 3; k++) P[o + k] += N[at + k] * (want - d);
      }
      this.ease(P, 1);
    }
  }
  /** Even it out, so many times over. Its edge and its seam at the neck stay where they are, but for along the edge. */
  ease(P, rounds) {
    const C = B + 1; for (let r = 0; r < rounds; r++) { const Q = P.slice(); for (let i = 0; i < A; i++) for (let j = 1; j < B; j++) { const o = (i * C + j) * 3, e = i === 0; for (let k = 0; k < 3; k++) P[o + k] = Q[o + k] * 0.5 + (e ? (Q[o - 3 + k] + Q[o + 3 + k]) * 0.25 : (Q[o - 3 + k] + Q[o + 3 + k] + Q[o - C * 3 + k] + Q[o + C * 3 + k]) * 0.125); } }
  }
  /** Lengths over the cloth, for its seams, stitches and creases. */
  measure() {
    const { up: P, n } = this, C = B + 1, M = B / 2, g = this.mesh.geometry, lay = g.attributes.aLay.array, rest = g.attributes.aRest.array, len = (a, b) => hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), across = new Float32Array(n), edge = new Float32Array(n), foot = new Float32Array(n);
    for (let i = 0; i <= A; i++) for (const s of [-1, 1]) { for (let j = 1; j <= M; j++) { const v = i * C + M + s * j; across[v] = across[v - s] + s * len(v, v - s); } for (let j = M - 1; j >= 0; j--) { const v = i * C + M + s * j; foot[v] = foot[v + s] + len(v, v + s); } }
    for (let i = 1; i <= A; i++) for (let j = 0; j <= B; j++) { const v = i * C + j; edge[v] = edge[v - C] + len(v, v - C); }
    for (let i = 0; i <= A; i++) foot[i * C + M] = (foot[i * C + M - 1] + foot[i * C + M + 1]) / 2;
    this.far = foot; const set = (o, v, side) => { lay.set([across[v], edge[v], side, foot[v]], o * 4); for (let k = 0; k < 3; k++) rest[o * 3 + k] = P[v * 3 + k]; };
    for (let v = 0; v < n; v++) { set(v, v, 0); set(n + v, v, 1); } for (let r = 0; r < ROLL; r++) for (let j = 0; j <= B; j++) set(n * 2 + r * C + j, j, r / (ROLL - 1)); for (const s of [0, 1]) for (let i = 0; i <= A; i++) for (let r = 0; r < SEWN; r++) { const o = this.sewn + (s * (A + 1) + i) * SEWN + r, v = i * C + s * B; set(o, v, 0); const l = max(r - 2, 0) * 0.007; lay.set([across[v] + (s ? l : -l), max(edge[v], 0.06), 0, 0.03 + l], o * 4); } // clear of its hem and seams
    g.attributes.aLay.needsUpdate = g.attributes.aRest.needsUpdate = true;
  }

  /** Raise or lower it, over a moment. */
  set(up, instant) { const to = up ? 1 : 0; if (to && this.stiff) { this.fall(); this.half(); } if (this.t === null || instant) { this.t = this.to = to; this.bend(); return; } if (to !== this.to) { this.from = this.t; this.to = to; this.since = performance.now(); this.figure.stage.invalidate(); } }
  /** Called before each picture. */
  tick() { if (this.t === this.to || this.since === undefined) return; const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : clamp((performance.now() - this.since) / 850); this.t = k >= 1 ? this.to : mix(this.from, this.to, k * k * (3 - 2 * k)); this.bend(); this.figure.stage.invalidate(); }

  /** Lay it on the figure as it stands now, and join it to the cloth's neckline. */
  bend() {
    if (!this.bones || this.t === null) return;
    const { figure: { poser }, now: P, up, down, mid, n, far } = this, C = B + 1, t = this.t, d = (1 - t) ** 2, m = 2 * t * (1 - t), u = t * t, T = new Float32Array(8), [lo, hi] = this.bones, on = poser.on && poser.turns, p = [0, 0, 0], X = this.x, off = [];
    if (on) { let same = 0; for (let k = 0; k < 4; k++) same += poser.turns[lo * 8 + k] * poser.turns[hi * 8 + k]; this.sign = same < 0 ? -1 : 1; }
    const go = (Q, o, w) => { if (!on) return; for (let k = 0; k < 8; k++) T[k] = poser.turns[lo * 8 + k] * (1 - w) + poser.turns[hi * 8 + k] * w * this.sign; poser.carry(T, 0, Q, o, Q, o); };
    // How far the cloth's neckline is from where this puts it.
    for (let i = 0; i <= A; i++) for (const s of [0, 1]) { const q = this.at[i][s].slice(); go(q, 0, 0); const real = X ? this.foot(X, this.feet[i][s]) : q; off.push(sub(real, q)); }
    for (let v = 0; v < n; v++) {
      const o = v * 3, i = (v / C) | 0, j = v % C; for (let k = 0; k < 3; k++) P[o + k] = down[o + k] * d + mid[o + k] * m + up[o + k] * u;
      go(P, o, on ? u * step(this.nape + 0.01, this.chin + 0.07, up[o + 1]) * step(0, 0.10, far[v]) : 0);
      const b = j / B, e = exp(-far[v] / 0.045), a = off[i * 2], c = off[i * 2 + 1]; for (let k = 0; k < 3; k++) P[o + k] += mix(a[k], c[k], step(0.2, 0.8, b)) * e;
    }
    vertexNormals(P, this.net, this.nor); const N = this.nor, g = this.mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, x = pos.array, y = nor.array, s = n * 3;
    // Where the arches run together at the nape, and at either side, the way it faces is taken from beside there.
    for (let j = 0; j <= B; j++) { const a = (A * C + j) * 3, b = ((A - 1) * C + j) * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b + k]; }
    for (let o = 0; o < s; o++) { x[o] = P[o] + N[o] * LAYER * 0.5; y[o] = N[o]; x[s + o] = P[o] - N[o] * LAYER * 0.5; y[s + o] = -N[o]; }
    for (let j = 0; j <= B; j++) {
      const a = j * 3, b = (C + j) * 3; p[0] = P[a] - P[b]; p[1] = P[a + 1] - P[b + 1]; p[2] = P[a + 2] - P[b + 2]; const l = hypot(...p) || 1;
      for (let r = 0; r < ROLL; r++) { const q = (r / (ROLL - 1)) * PI, o = (n * 2 + r * C + j) * 3; for (let k = 0; k < 3; k++) { const f = N[a + k] * cos(q) + (p[k] / l) * sin(q); x[o + k] = P[a + k] + f * LAYER * 0.5; y[o + k] = f; } }
    }
    // The strip that joins it on goes from both its faces, whichever way it has folded, over the edge of the cloth and in under it.
    const Y = X || this.stood; for (const q of [0, 1]) for (let i = 0; i <= A; i++) { const o = (this.sewn + (q * (A + 1) + i) * SEWN) * 3, v = (i * C + q * B) * 3, [e, way, up] = this.beside(Y, this.feet[i][q]); for (let k = 0; k < 3; k++) { const h = N[v + k] * LAYER * 0.5; x[o + k] = P[v + k] - h; x[o + 3 + k] = P[v + k] + h; x[o + 6 + k] = P[v + k] + up[k] * 0.0035; x[o + 9 + k] = e[k] + way[k] * 0.006 + up[k] * 0.0006; x[o + 12 + k] = e[k] + way[k] * 0.015 - up[k] * 0.0015; for (let r = 0; r < SEWN; r++) y[o + r * 3 + k] = up[k]; } }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  drop() { const f = this.figure.followers, i = f.indexOf(this); if (i >= 0) f.splice(i, 1); }
}

// --- The slider ------------------------------------------------------------------------------

/** The slider at the top of the zip and its puller, hanging down over the teeth. Plain, with no maker's mark. */
class Slider {
  constructor(g, skin, { zip }) {
    const lay = g.getAttribute('aLay').array, rest = g.getAttribute('aRest').array; let best = 9;
    for (let v = 0; v < skin.length; v++) { const q = skin[v]; if (lay[q * 4 + 1] < 0) continue; const d = hypot(lay[q * 4], rest[q * 3 + 1] - zip + 0.004); if (d < best) { best = d; this.v = q; } }
    let low = 9; for (let v = 0; v < skin.length; v++) { const q = skin[v]; if (lay[q * 4 + 1] < 0) continue; const d = hypot(lay[q * 4], rest[q * 3 + 1] - zip + 0.040); if (d < low) { low = d; this.under = q; } }
    const shape = (pts, deep, z, y, r = 0.0005, hole) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); if (hole) s.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b)))); const e = new THREE.ExtrudeGeometry(s, { depth: deep, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 6 }); e.translate(0, y, z); return e; };
    const ring = (w, y0, y1, k = 0.0012) => [[-w + k, y0], [w - k, y0], [w, y0 + k], [w, y1 - k], [w - k, y1], [-w + k, y1], [-w, y1 - k], [-w, y0 + k]];
    const steel = new THREE.MeshPhysicalMaterial({ color: '#7d6d50', metalness: 0.95, roughness: 0.34 });
    this.mesh = new THREE.Group();
    for (const e of [shape([[-0.0036, -0.0070], [0.0036, -0.0070], [0.0046, -0.0040], [0.0056, 0.0010], [0.0056, 0.0050], [0.0030, 0.0068], [0, 0.0042], [-0.0030, 0.0068], [-0.0056, 0.0050], [-0.0056, 0.0010], [-0.0046, -0.0040]], 0.0024, 0.0004, 0), shape(ring(0.0016, -0.0042, 0.0032, 0.0006), 0.0024, 0.0030, 0), shape(ring(0.0040, -0.0275, 0.0012), 0.0008, 0.0050, 0, 0.0004, ring(0.0022, -0.0045, -0.0004, 0.0004).reverse()), shape(ring(0.0024, -0.0250, -0.0080, 0.0008), 0.0004, 0.0060, 0, 0.0003)]) { const q = new THREE.Mesh(e, steel); q.castShadow = q.receiveShadow = true; this.mesh.add(q); }
    this.mesh.matrixAutoUpdate = false;
  }
  fit(P, N) {
    const a = this.v * 3, b = this.under * 3, y = unit([P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]]), n = [N[a], N[a + 1], N[a + 2]], x = unit(cross(y, n)), z = unit(cross(x, y)), m = this.mesh.matrix;
    m.set(x[0], y[0], z[0], P[a] + z[0] * 0.001, x[1], y[1], z[1], P[a + 1] + z[1] * 0.001, x[2], y[2], z[2], P[a + 2] + z[2] * 0.001, 0, 0, 0, 1); this.mesh.matrixWorldNeedsUpdate = true;
  }
}

/** All of that for one hoodie, just cut. `x` is where the cloth's own points are, and `P` and `N` those of the finer cloth that is drawn. */
export class Fittings {
  constructor(figure, m, g) {
    this.hood = new Hood(figure, m); this.hood.fit();
    if (m.id === 'sprayed') { this.gems = new Gems(g, m.skin, m.marks); this.meshes = [...this.gems.meshes, this.hood.mesh]; return; } // a pullover, painted
    this.frayed = new Frayed(g, m.skin, m.marks); this.slider = new Slider(g, m.skin, m.marks); this.meshes = [this.frayed.shade, this.frayed.mesh, this.slider.mesh, this.hood.mesh];
  }
  fit(P, N, x) { this.gems?.fit(P, N); this.frayed?.fit(P, N); this.slider?.fit(P, N); this.hood.x = x; this.hood.bend(); }
  paint({ color, up }, instant) { this.frayed?.paint(color); dye(this.hood.mesh.material, color); this.hood.set(up, instant); }
  tick() { this.hood.tick(); }
  bin() { this.hood.drop(); for (const m of this.meshes) m.traverse((q) => { q.geometry?.dispose(); q.material?.dispose(); }); }
}
