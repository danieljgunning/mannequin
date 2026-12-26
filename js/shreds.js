// The torn denim on her shredded jeans. In the owner's photo they are two layers: a smooth black jean, and over it one slashed across from side to
// side, whose bands curl up, sag and hang on by their ends. The jean itself is simulated cloth. The bands, their fringes and the loose threads are
// real shapes laid along it (`Shreds`), which move with it.
import * as THREE from 'three';
import { dye } from './skin.js';
import { ACROSS, fabric } from './fabric.js';
import { gloom } from './cords.js';
import { clamp, mix, step, sin, cos, abs, min, max, hypot, sqrt, PI, TAU } from './shoes.js';

const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), f = s(x - i), g = s(y - j); return mix(mix(rnd(i, j), rnd(i + 1, j), f), mix(rnd(i, j + 1), rnd(i + 1, j + 1), f), g); };

// Every band on the front, traced from the photo in the numbers of two close-ups of it, three times its size: `top` starts at 150, 70 in the photo and
// `low` at 150, 440. First comes how wide it looks, with `u` for one still joined to the cloth along its top edge, and then the line it follows.
// `L` is her left leg, on the right in the photo.
const BANDS = { L: { top: `
  9 722,206 760,200 798,206 / 9 720,219 760,221 800,215 / 9 726,232 765,230 800,235
  u14 775,325 830,300 920,300 975,345 1000,400 / 26 668,408 740,360 860,350 960,365 1000,410 / 22 668,408 760,430 860,408 960,430 1030,465 / u20 700,495 780,455 880,440 960,430 1010,440
  16 705,525 800,490 890,462 1025,470 / 14 705,525 790,520 890,485 1020,520 / 22 715,545 800,560 900,540 1030,545 / 24 780,590 870,570 990,572 1040,590 / 22 775,640 850,605 960,605 1055,625
  28 775,645 860,690 960,695 1055,712 / 38 650,795 740,730 860,715 970,735 1080,760 / 16 650,800 760,765 850,735 / 46 680,820 780,855 880,885 1000,880 1075,875 / 20 640,885 740,880 840,915
  16 645,905 740,900 830,915 / u22 825,960 880,918 970,920 1080,940 / 22 825,960 900,990 1000,995 1110,985 / 20 825,975 920,975 1020,965 / u24 655,1045 760,1030 860,1045 980,1080 1110,1090
  18 665,1090 740,1080 800,1040 / 28 665,1120 700,1180 790,1215 900,1225 1040,1200 1160,1140`, low: `
  36 670,60 780,105 900,120 1040,95 1150,60 / 22 720,110 840,170 960,165 1090,190 / 20 780,130 870,175 960,150 1100,130 / 36 680,165 800,165 900,205 1020,215 1130,210
  u24 650,215 750,285 850,345 960,350 1120,275 / 38 600,330 680,350 780,395 / 24 610,290 700,310 795,355 / 24 860,350 960,370 1060,370 1120,345 / 26 900,415 980,440 1080,480
  32 620,440 720,470 840,490 960,540 1110,540 / 22 690,535 800,555 920,575 1100,585 / 42 760,580 850,640 940,680 1100,660 / 22 840,690 940,700 1050,690 1120,650 / 24 700,725 800,760 900,810 1000,850 1140,830
  u20 640,715 760,740 880,745 980,770 1140,795 / 32 630,860 740,900 860,940 970,960 1080,900 / 28 625,910 740,930 850,960 / 36 870,940 960,960 1100,980 / u28 640,1010 740,975 840,985 940,1010 1050,1040
  34 640,1070 740,1030 860,1030 960,1060 1060,1090` }, R: { top: `
  u20 270,350 340,318 430,312 510,325 / 22 270,395 360,365 460,350 520,345 / 22 270,410 360,380 470,375 550,400 / 18 260,450 380,435 480,415 550,405 / 18 245,500 320,455 430,460 / 28 235,540 320,500 430,465
  u28 270,570 340,560 415,580 / 28 265,610 340,600 415,620 / 28 195,700 240,645 320,640 420,690 / 48 200,750 290,730 390,690 480,695 540,745 / 40 185,810 290,810 400,790 500,755 540,740
  16 185,770 290,790 340,750 / u22 420,825 510,820 610,835 / 36 405,855 500,860 600,865 / u22 140,905 200,880 265,920 / 24 130,985 200,975 265,960 / 26 135,1015 270,980 400,955 545,975
  24 130,1035 260,1040 400,1020 550,990 / 18 130,1065 260,1060 395,1070 / 26 135,1090 240,1110 395,1080 / u28 100,1210 250,1190 400,1190 600,1200`, low: `
  14 110,130 300,130 480,125 / 32 110,165 260,175 420,150 660,140 / 50 100,235 220,225 380,205 520,185 665,180 / 26 110,305 240,310 380,290 480,215 / 26 110,330 190,340 280,350
  36 200,420 320,400 470,325 / 36 240,455 340,450 470,370 / 32 250,490 340,500 430,450 480,430 / u24 110,500 180,515 240,530 / 38 110,545 250,555 380,500 / 32 230,570 340,600 460,550 580,470
  24 240,680 360,640 480,580 600,530 / 26 240,690 370,690 490,640 610,580 / 30 270,735 400,715 520,670 620,620 / 26 290,760 420,750 540,700 620,650 / 60 215,770 320,810 440,850 560,840
  u28 80,860 220,850 380,865 600,870 / 32 95,905 240,900 400,900 600,900 / 28 110,935 240,930 380,910 / 46 230,1040 330,985 440,960 560,990 / 42 180,1090 340,1030 460,1010 590,1060` } };
// The outside and inside of each leg there, at each height down the photo.
const EDGE = { L: [[90, 461], [200, 490], [300, 503], [400, 515], [480, 535], [560, 525], [680, 532], [750, 530], [810, 512]], R: [[90, 265], [200, 235], [300, 215], [400, 193], [480, 177], [560, 187], [680, 180], [750, 178], [810, 215]] }, MIDDLE = 356, TOP = 85, FORK = 257, END = 806, DOT = 0.00137;
const edge = (list, y) => { let i = 1; while (i < list.length - 1 && list[i][0] < y) i++; const [a, b] = [list[i - 1], list[i]]; return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]))); };

/** Each band as places on the pattern: `t`, how far round the leg, from 0 at the outside to 1 at the inside of the front (and to -1 behind), and `d`, how far down: 0 to 1 at the crotch, to 2 at the hem. */
const TRACED = Object.fromEntries(Object.entries(BANDS).map(([leg, parts]) => [leg, Object.entries(parts).flatMap(([part, text]) => text.trim().split(/\s*[/\n]\s*/).filter(Boolean).map((line) => {
  const [w, ...pts] = line.trim().split(/\s+/); return {
    flap: w[0] === 'u', wide: (parseFloat(w.replace('u', '')) / 3) * DOT, pts: pts.map((p) => { const [a, b] = p.split(',').map(Number), x = 150 + a / 3, y = (part === 'top' ? 70 : 440) + b / 3, out = edge(EDGE[leg], y);
      return { t: Math.acos(1 - 2 * clamp((x - out) / (MIDDLE - out), 0.02, 0.98)) / PI, d: y < FORK ? (y - TOP) / (FORK - TOP) : 1 + (y - FORK) / (END - FORK) }; }),
  };
}))]));

const RING = 9, THREAD = 3, STEP = 0.0068, FRINGE = 0.0095; // points round a band, with its fringe, and round a thread, how far apart they are along it, and how long the fringe is

export class Shreds {
  constructor({ marks, skin }, g) {
    const rest = g.getAttribute('aRest').array, lay = g.getAttribute('aLay').array, find = this.places(rest, lay, skin), { rise, crotch } = marks, runs = []; let seed = 1;
    for (const side of [1, 0]) for (const face of [1, -1]) {
      // The photo shows only the front. Behind she has the bands of the other leg, but fewer, and none over the seat.
      const list = TRACED[Boolean(side) === (face > 0) ? 'L' : 'R'], hem = this.hem(side, 0.55 * face) + 0.010, short = (crotch - hem) / 0.68;
      list.forEach((band, n) => {
        seed++; if (face < 0 && (band.pts[0].d < 1.14 || rnd(n, 3) < 0.25)) return; if (short < 0.8 && rnd(n, 8) > short * 1.1) return;
        const pts = band.pts.map(({ t, d }) => [t * face, d < 1 ? mix(rise, crotch, d) : mix(crotch, hem, d - 1)]).sort((a, b) => abs(a[0]) - abs(b[0]));
        // One that goes out to the side carries on round it.
        const [a, b] = pts; if (abs(a[0]) < 0.22 && band.wide > 0.006) { const go = 0.10 + 0.24 * rnd(seed, 2); pts.unshift([-face * go, a[1] + 0.012 * (rnd(seed, 4) - 0.5)], [-face * go * 0.45, a[1] + (a[1] - b[1]) * 0.15 - 0.002]); }
        this.band(runs, find, side, pts, band.wide * (1.0 + 0.35 * rnd(seed, 6)), band.flap, seed);
        // Narrow strands torn off beside it, which leave it and come back to it at the ends.
        if (band.wide > 0.0085 && rnd(seed, 14) < 0.62) for (let q = 0; q < (rnd(seed, 14) < 0.16 ? 2 : 1); q++) {
          const far = (rnd(seed, q + 15) < 0.5 ? -1 : 1) * mix(0.010, 0.024, rnd(seed, q + 17)), cut = rnd(seed, q + 19), some = pts.slice(cut < 0.3 && pts.length > 4 ? 1 : 0, cut > 0.7 && pts.length > 4 ? -1 : undefined);
          this.band(runs, find, side, some.map(([t, y], i) => [t, y + far * sin(PI * mix(0.06, 0.94, i / (some.length - 1))) + 0.004 * (rnd(seed + q, i) - 0.5)]), mix(0.0034, 0.0075, rnd(seed, q + 21)), false, seed + 0.31 * (q + 1));
        }
      });
      // The hem is torn all the way round, in two rows.
      for (const [from, to, up, wide] of [[0, 0.98, 0.004, 0.012], [0.05, 0.92, 0.016, 0.014]]) this.band(runs, find, side, Array.from({ length: 14 }, (_, i) => { const t = mix(from, to, i / 13) * face; return [t, this.hem(side, t) + up + 0.004 * rnd(seed, i)]; }), wide, true, ++seed);
    }
    this.weave(runs);
  }

  /** Finds the three points of the cloth round a place on the pattern, given as which leg, how far round it, and how high. Also keeps how low the hem is all the way round. */
  places(rest, lay, skin) {
    const cells = new Map(), C = 0.014, D = 0.05, key = (s, i, j) => (s * 100 + i + 40) * 1000 + j, n = rest.length / 3, T = new Float32Array(n), low = [0, 1].map(() => new Float32Array(41).fill(9));
    for (let v = 0; v < n; v++) { T[v] = (lay[v * 4 + 1] >= 0 ? 1 : -1) * min(1, lay[v * 4] / (lay[v * 4 + 3] || 1)); const b = low[rest[v * 3] > 0 ? 1 : 0], i = Math.round((T[v] + 1) * 20); b[i] = min(b[i], rest[v * 3 + 1]); }
    for (const b of low) { for (let i = 1; i < 41; i++) if (b[i] > 8) b[i] = b[i - 1]; for (let i = 39; i >= 0; i--) if (b[i] > 8) b[i] = b[i + 1]; }
    this.hem = (s, t) => { const f = clamp((t + 1) * 20, 0, 39.99), i = f | 0; return mix(low[s][i], low[s][i + 1], f - i); };
    for (let q = 0; q < skin.length; q += 3) {
      const v = [skin[q], skin[q + 1], skin[q + 2]], x = v.map((a) => T[a]), y = v.map((a) => rest[a * 3 + 1]); if (max(...x) - min(...x) > 0.6) continue; // across the inside seam
      const s = v.reduce((sum, a) => sum + rest[a * 3], 0) > 0 ? 1 : 0;
      for (let i = Math.floor(min(...x) / D); i <= Math.floor(max(...x) / D); i++) for (let j = Math.floor(min(...y) / C); j <= Math.floor(max(...y) / C); j++) { const k = key(s, i, j); if (cells.has(k)) cells.get(k).push(q); else cells.set(k, [q]); }
    }
    return (s, x, y) => {
      for (const q of cells.get(key(s, Math.floor(x / D), Math.floor(y / C))) || []) {
        const v = [skin[q], skin[q + 1], skin[q + 2]], [ax, bx, cx] = v.map((a) => T[a]), [ay, by, cy] = v.map((a) => rest[a * 3 + 1]), d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (abs(d) < 1e-12) continue;
        const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d; if (a > -0.002 && b > -0.002 && a + b < 1.002) { const w = [a, b, 1 - a - b]; return { v, w, half: v.reduce((sum, p, k) => sum + lay[p * 4 + 3] * w[k], 0) || 0.2 }; }
      }
      return null;
    };
  }

  /** One band of torn cloth along some places: how it curls, twists and stands off the leg all along, and the threads that hang from it. */
  band(runs, find, side, pts, wide, flap, seed) {
    const H = 0.22, c = new THREE.CatmullRomCurve3(pts.map(([t, y]) => new THREE.Vector3(t * H, y, 0)), false, 'centripetal'), n = max(4, Math.round(c.getLength() / STEP)), spots = [];
    for (const [i, p] of c.getSpacedPoints(n).entries()) { const t = p.x / H, y = p.y + 0.0070 * (wave(i * 0.13, seed) - 0.5) - (flap ? 0 : 0.016 * rnd(seed, 11) ** 2 * sin((PI * i) / n) * clamp(n / 30)), at = find(side, t, y); if (at) spots.push({ ...at, t, y }); else if (spots.length > 4) break; else spots.length = 0; }
    if (spots.length < 5) return;
    // Laid so that going across a band is always downwards.
    if (spots[0].t < spots[spots.length - 1].t === (side === 1)) spots.reverse();
    const last = spots.length - 1, loose = rnd(seed, 11), tall = flap ? 0 : mix(0.002, 0.013, loose * loose) * clamp(last / 24), under = 0.0012 + 0.0022 * (seed % 3), roll = mix(1.2, 5.2, rnd(seed, 12)), lean = rnd(seed, 13) - 0.5, rings = [];
    for (let i = 0; i <= last; i++) {
      const e = min(i, last - i), end = step(-1, 5, e), s = i / last, w = wide * mix(0.72, 1.28, wave(i * 0.11, seed + 50)) * mix(0.45, 1, end), curl = clamp(roll * mix(0.45, 1.5, wave(i * 0.09, seed + 90)), 0.5, 5.6), R = w / curl, half = curl / 2;
      const turn = flap ? mix(0.10, 0.75, wave(i * 0.13, seed + 20)) * end : (lean * 1.0 + 1.5 * (wave(i * 0.07, seed + 30) - 0.5)) * end, C = cos(turn), Z = sin(turn), ring = [];
      for (let k = 0; k < RING; k++) {
        const body = clamp((k - 4) / 3, -1, 1), a = body * half; const rough = min(1, w / 0.012); let x = R * sin(a) * (1 + 0.16 * (wave(i * 0.55, k * 3.1 + seed) - 0.5)), h = R * (cos(a) - cos(half)) + 0.0042 * rough * (wave(i * 0.42, k * 1.9 + seed * 2.3) - 0.5), nx = sin(a), nh = cos(a);
        if (k === 0 || k === RING - 1) { const o = k ? 1 : -1; let fx = o * (0.55 + 0.45 * max(0, cos(half))), fh = 0.35 * (rnd(i * 1.3, seed + k) - 0.2) - 0.25 * sin(min(half, PI)); const l = hypot(fx, fh) || 1, far = FRINGE * mix(0.45, 1.25, wave(i * 0.45, seed + k)) * min(1, 0.45 + w / 0.014); x += fx / l * far; h += fh / l * far; nx = o * 0.35; nh = 0.95; }
        ring.push([x * C - h * Z, x * Z + h * C, nx * C - nh * Z, nx * Z + nh * C]);
      }
      const floor = flap ? ring[1][1] : min(...ring.slice(1, -1).map((q) => q[1])), lift = (flap ? -0.0010 : under * end + tall * sin(PI * s) * mix(0.6, 1.3, wave(i * 0.1, seed + 70)) - 0.0016 * (1 - end)) - floor;
      for (const q of ring) q[1] = max(q[1] + lift, -0.0012); rings.push(ring);
    }
    runs.push({ spots, rings, wide, seed, lift: tall });
    // Loose threads. Most start where a band is torn off at the ends, wander, and drop.
    const many = wide < 0.005 ? 1 : 1 + Math.floor(rnd(seed, 40) * 3.8);
    for (let q = 0; q < many; q++) {
      const from = spots[rnd(seed, q + 41) < 0.55 ? (rnd(seed, q + 45) < 0.5 ? min(2, last) : max(last - 2, 0)) : Math.floor(rnd(seed, q + 49) * last)], path = [], long = mix(0.018, 0.115, rnd(seed, q + 53) ** 2.2), N = Math.max(5, Math.round(long / 0.0045)); let { t, y, half } = from, way = -PI / 2 + (rnd(seed, q + 57) - 0.5) * 3.6;
      const fat = mix(0.00032, 0.00085, rnd(seed, q + 61) ** 2.5), high = mix(0.004, 0.012, rnd(seed, q + 65)); const trail = [];
      for (let i = 0; i <= N; i++) { const at = find(side, t, y); if (!at) break; path.push({ ...at, t, y }); half = at.half; way += (wave(i * 0.33, seed * 3.1 + q * 17) - 0.5) * 1.5 + (-PI / 2 - way) * 0.09; t += (cos(way) * 0.0045) / half; y += sin(way) * 0.0045; const lift = 0.0014 + high * (0.35 + 0.65 * wave(i * 0.22, seed + q * 5)); trail.push(Array.from({ length: THREAD }, (_, k) => { const a = (k / THREAD) * TAU; return [cos(a) * fat, lift + sin(a) * fat, cos(a), sin(a)]; })); }
      if (path.length > 4) runs.push({ spots: path, rings: trail, thread: true, wide: fat, seed: seed + q * 0.37, lift: 0.004 });
    }
  }

  /** Put them all together as one shape, and the shade they throw on the cloth close by as another. */
  weave(runs) {
    const S = runs.reduce((n, r) => n + r.spots.length, 0), N = runs.reduce((n, r) => n + r.spots.length * r.rings[0].length, 0), lie = new Float32Array(N * 4), cut = new Float32Array(N * 2), idx = [], si = [], dark = [];
    this.runs = runs; this.count = S; this.local = new Float32Array(N * 4); this.from = new Int32Array(S + 1); this.who = new Int32Array(S * 3); this.share = new Float32Array(S * 3); this.dim = []; let o = 0, a = 0;
    for (const r of runs) {
      const K = r.rings[0].length; r.at = o;
      r.spots.forEach((s, i) => {
        const e = min(i, r.spots.length - 1 - i); this.who.set(s.v, o * 3); this.share.set(s.w, o * 3); this.from[o] = a;
        for (let k = 0; k < K; k++) {
          this.local.set(r.rings[i][k], (a + k) * 4); lie.set([r.thread ? 0 : (k === 0 ? -2 : k === K - 1 ? 2 : (k - 4) / 3), i * STEP, r.seed, min(1, e / 4)], (a + k) * 4); cut.set([r.wide, r.thread ? 1 : 0], (a + k) * 2);
          if (i < r.spots.length - 1 && (r.thread || k < K - 1)) { const p = a + k, q = r.thread ? a + (k + 1) % K : p + 1; idx.push(p, q, p + K, q, q + K, p + K); }
        }
        if (!r.thread) { const at = this.dim.length * 5; this.dim.push(o); for (let k = 0; k < 5; k++) { dark.push(0.002, 0.002, 0.003, [0, 0.50, 0.72, 0.50, 0][k] * step(-1, 3, e)); if (k < 4 && i < r.spots.length - 1) si.push(at + k, at + k + 1, at + k + 5, at + k + 1, at + k + 6, at + k + 5); } }
        o++; a += K;
      });
    }
    this.from[o] = a; this.width = new Float32Array(S); for (const r of runs) this.width.fill(r.wide, r.at, r.at + r.spots.length);
    const G = new THREE.BufferGeometry(), D = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) G.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    G.setAttribute('aLie', new THREE.BufferAttribute(lie, 4)); G.setAttribute('aCut', new THREE.BufferAttribute(cut, 2)); G.setIndex(idx);
    D.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dark.length / 4 * 3), 3).setUsage(THREE.DynamicDrawUsage)); D.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(dark), 4)); D.setIndex(si);
    this.mesh = new THREE.Mesh(G, torn()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.shade = new THREE.Mesh(D, gloom()); this.shade.renderOrder = 38; Object.assign(this.shade.material, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); /* or folds in the cloth come through it */ this.mesh.frustumCulled = this.shade.frustumCulled = false; this.meshes = [this.shade, this.mesh];
  }

  /** Lay them on the cloth as it is now. Pulled out straighter than the folds beneath, as they hang free of them, but never into them. */
  fit(P, N) {
    const { runs, count: S, who, share, local: L, from, dim, width } = this, B = (this.base ||= new Float32Array(S * 3)), U = (this.up ||= new Float32Array(S * 3)), A = (this.free ||= new Float32Array(S * 3)), F = (this.frame ||= new Float32Array(S * 6)), { position, normal } = this.mesh.geometry.attributes, p = position.array, q = normal.array, shade = this.shade.geometry.attributes.position, d = shade.array;
    for (let s = 0; s < S; s++) for (let a = 0; a < 3; a++) { let x = 0, n = 0; for (let k = 0; k < 3; k++) { const v = who[s * 3 + k] * 3 + a, w = share[s * 3 + k]; x += P[v] * w; n += N[v] * w; } B[s * 3 + a] = A[s * 3 + a] = x; U[s * 3 + a] = n; }
    for (const { at, spots, thread } of runs) {
      const a = at * 3, b = (at + spots.length - 1) * 3;
      for (let t = 0; t < (thread ? 2 : 7); t++) for (const X of [A, U]) { let x = X[a], y = X[a + 1], z = X[a + 2]; for (let i = a + 3; i < b; i += 3) { const u = X[i], v = X[i + 1], w = X[i + 2]; X[i] = (x + 2 * u + X[i + 3]) / 4; X[i + 1] = (y + 2 * v + X[i + 4]) / 4; X[i + 2] = (z + 2 * w + X[i + 5]) / 4; x = u; y = v; z = w; } }
      for (let i = a; i <= b; i += 3) {
        const l = 1 / (sqrt(U[i] ** 2 + U[i + 1] ** 2 + U[i + 2] ** 2) || 1), ux = (U[i] *= l), uy = (U[i + 1] *= l), uz = (U[i + 2] *= l), h = (B[i] - A[i]) * ux + (B[i + 1] - A[i + 1]) * uy + (B[i + 2] - A[i + 2]) * uz; if (h > 0) { A[i] += ux * h; A[i + 1] += uy * h; A[i + 2] += uz * h; }
      }
      for (let i = a; i <= b; i += 3) {
        const e = max(a, i - 3), f = min(b, i + 3); let tx = A[f] - A[e], ty = A[f + 1] - A[e + 1], tz = A[f + 2] - A[e + 2], l = 1 / (sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l;
        let ux = U[i], uy = U[i + 1], uz = U[i + 2]; l = ux * tx + uy * ty + uz * tz; ux -= tx * l; uy -= ty * l; uz -= tz * l; l = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= l; uy *= l; uz *= l;
        const cx = uy * tz - uz * ty, cy = uz * tx - ux * tz, cz = ux * ty - uy * tx, s = i / 3; F[s * 6] = cx; F[s * 6 + 1] = cy; F[s * 6 + 2] = cz; F[s * 6 + 3] = ux; F[s * 6 + 4] = uy; F[s * 6 + 5] = uz;
        for (let v = from[s]; v < from[s + 1]; v++) { const c = L[v * 4], h = L[v * 4 + 1], m = L[v * 4 + 2], n = L[v * 4 + 3], o = v * 3; p[o] = A[i] + cx * c + ux * h; p[o + 1] = A[i + 1] + cy * c + uy * h; p[o + 2] = A[i + 2] + cz * c + uz * h; q[o] = cx * m + ux * n; q[o + 1] = cy * m + uy * n; q[o + 2] = cz * m + uz * n; }
      }
    }
    for (let n = 0; n < dim.length; n++) { const s = dim[n], i = s * 3, f = s * 6, w = width[s] * 0.42 + 0.0032; for (let k = 0; k < 5; k++) { const c = (k - 2) * w + 0.0035, o = (n * 5 + k) * 3; for (let a = 0; a < 3; a++) d[o + a] = B[i + a] + F[f + a] * c + F[f + 3 + a] * 0.0018; } }
    position.needsUpdate = normal.needsUpdate = shade.needsUpdate = true;
  }
  /** Pale cloth is never so dark in the shade as black is. */
  paint({ color }) { dye(this.mesh.material, color, 0.08); const c = this.mesh.material.color; this.shade.material.opacity = mix(1, 0.32, step(0.03, 0.55, 0.3 * c.r + 0.6 * c.g + 0.1 * c.b)); }
  tick() {}
  bin() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } }
}

/** Torn denim: washed out to grey on its face, paler where it is worn, with a fringe of its own cross threads along both edges, and threads nearly white. */
function torn() {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.92, sheen: 1, sheenRoughness: 0.6, specularIntensity: 0.14, side: THREE.DoubleSide }), yarn = { value: fabric('worn') };
  m.customProgramCacheKey = () => 'torn';
  m.onBeforeCompile = (s) => {
    s.uniforms.uYarn = yarn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLie; attribute vec2 aCut; varying vec4 vLie; varying vec2 vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLie = aLie; vCut = aCut;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vLie; varying vec2 vCut; uniform sampler2D uYarn;
      float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec2 gAt;
      float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      /** Creases, running mostly along the band, where it has been rolled up and crushed. 1 on the crowns of them. */
      float crease(vec2 p) { float x = p.x * 38. + vLie.z * 7., y = p.y * 1.7 + vLie.z * 3. + 1.1 * (soft(vec2(p.x * 30., vLie.z)) - .5); return .62 * soft(vec2(x, y * 1.6)) + .38 * (1. - abs(2. * soft(vec2(x * 1.7 + 5., y * 2.3)) - 1.)); }
      float rise(vec2 p) { vec2 uv = vec2(p.y * vCut.x * .5, p.x) * YARN; return .0044 * min(1., vCut.x / .010) * crease(p) + .00040 * texture2D(uYarn, uv + vLie.z * .37).r; }`.replace('YARN', (1 / ACROSS.worn).toFixed(2)))
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 dyed = diffuseColor.rgb, grey = max(mix(vec3(.42, .45, .50), dyed, .15), dyed * .94), white = max(mix(vec3(.74, .76, .78), dyed, .10), dyed);
        float a = vLie.y, w = fwidth(a), id = vLie.z; gAt = vec2(a, vLie.x); float s = abs(vLie.x), side = sign(vLie.x);
        if (vCut.y > .5) diffuseColor.rgb = mix(dyed, white, mix(.40, .95, h1(vec2(id * 7.3, 2.)))) * (.86 + .22 * sin(a * 7000.) * smoothstep(.0006, .0002, w));
        else if (s > 1.) {
          // The fringe: threads side by side, each its own length, leaning this way and that. Too far off to tell apart, they are tufts.
          float f = s - 1., wig = f * .0050 * (soft(vec2(a * 230., id * 3. + side)) - .5) * 2. + f * f * .0030 * (soft(vec2(a * 900., id + side)) - .5); vec2 c = vec2((a + wig) / .00058, id * 11. + side), t = vec2(a / .0040, id * 5. + side); float far = smoothstep(.6, 1.7, fwidth(c.x));
          float n = h1(vec2(floor(c.x), c.y)), long_ = mix(.20 + .80 * n * n, .25 + .65 * soft(t), far) * (.40 + .85 * soft(vec2(a * 60., id + side * 3.))), across = abs(fract(c.x) - .5);
          if (f > long_ || (far < .6 && across > .40 - .20 * f / max(long_, .1))) discard;
          diffuseColor.rgb = mix(dyed, white, mix(.08 + .75 * pow(h1(vec2(floor(c.x), c.y + 7.)), 2.), .13 + .34 * soft(vec2(a * 520., id * 2. + side)), far) * (.70 + .45 * f)) * mix(1.25 - 1.1 * across, .95, far);
        } else {
          vec2 uv = vec2(vLie.x * vCut.x * .5, a) * ${(1 / ACROSS.worn).toFixed(2)}; vec4 y = texture2D(uYarn, uv + id * .37);
          float wear = soft(vec2(a * 42., id * 9. + vLie.x * 1.2)), rim = smoothstep(.62, 1., s), fold = crease(vec2(a, vLie.x)), fleck = h1(floor(vec2(a * 1100., vLie.x * 9.) + id)), old = pow(h1(vec2(id * 3.7, 4.)), 2.2), k = (.015 + (.10 + .34 * old) * wear + .30 * max(fold - .5, 0.) + .42 * rim * fleck * fleck) * (.25 + .75 * vLie.w); if (!gl_FrontFacing) k = k * .6 + .04;
          diffuseColor.rgb = mix(dyed, grey, clamp(k + (y.g - .4) * (.22 + 1.1 * k), 0., .9)) * (.72 + .75 * y.g) * (1. - .45 * y.b * smoothstep(.0014, .0004, w)) * mix(.45, 1.12, smoothstep(.15, .60, fold));
        } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (vCut.y < .5 && abs(vLie.x) < 1.) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), A = cross(dy, normal), B = cross(normal, dx); float det = dot(dx, A) * faceDirection, h = rise(gAt);
        normal = normalize(abs(det) * normal - sign(det) * ((rise(gAt + dFdx(gAt)) - h) * A + (rise(gAt + dFdy(gAt)) - h) * B)); }`);
  };
  return m;
}
