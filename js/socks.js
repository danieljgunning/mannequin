// Her socks, after the owner's photo: cream wool, knitted in a small open lace, slouched round the ankle, with a frill at the top.
// They are drawn from her own foot, in slices that fan round from the leg to the toes, so one smooth sock covers all of it.
import * as THREE from 'three';
import { vertexNormals } from './cloth/smooth.js';
import { dye } from './skin.js';
import { Extra, material, sin, cos, abs, min, max, hypot, atan2, exp, PI, TAU, clamp, mix, step } from './shoes.js';

const HIGH = 0.158, FRILL = 0.024; // how high they come before the frill, and how deep that is
const WALES = 84, WALE = 0.0028, COURSE = 0.0026; // stitches round, and about how wide and high one is
const ROUND = 224, WAVES = 16, THICK = 0.0026;
const ROWS = 118, FRILLS = 16;

/** Knitting: columns of small Vs with holes let in along crossing diagonals, and none in the band at the top or on the sole. */
const KNIT = `float relief(vec4 l, float w) {
    float near = 1. - smoothstep(.0007, .0022, w), x = l.x / ${WALE.toFixed(5)}, side = abs(fract(x) - .5) * 2., leg = 1. - (2. * side - 1.) * (2. * side - 1.), y = l.y / ${COURSE.toFixed(5)} + side * .62, f = fract(y);
    float h = .00058 * near * (.2 + .8 * leg) * (.4 + .6 * sin(3.14159 * f)) + .00020 * near * mist(vec2(x * 9., y * 7.)) + .0004 * mist(vec2(x * .7, y * .5));
    // Every hole takes two stitches each way.
    vec2 cell = vec2(floor(x / 2.), floor(l.y / ${(COURSE * 2).toFixed(5)})), in_ = vec2(fract(x / 2.) - .5, fract(l.y / ${(COURSE * 2).toFixed(5)}) - .5);
    float lace = l.z * max(step(mod(cell.x + cell.y, 6.), .5), step(mod(cell.x - cell.y, 6.), .5)), hole = lace * smoothstep(.40, .22, length(in_));
    gLine = max(gLine, hole * mix(.3, .8, near)); gLine = max(gLine, (.17 * (1. - leg) + .08 * (1. - sin(3.14159 * f))) * near);
    return h - .0008 * near * hole + .0003 * near * lace * smoothstep(.62, .42, length(in_));
  }`;

export class Socks extends Extra {
  *build() {
    const { body, rest } = this.figure, I = body.index, rows = ROWS + FRILLS + 1, n = rows * (ROUND + 1); this.n = n; this.tris = [];
    for (let t = 0; t < I.length; t += 3) if (rest[I[t] * 3] > 0 && rest[I[t] * 3 + 1] < 0.26) this.tris.push(I[t], I[t + 1], I[t + 2]);
    this.near = [...new Set(this.tris)];
    const joins = new Set(); for (let t = 0; t < this.tris.length; t += 3) for (let k = 0; k < 3; k++) { const a = this.tris[t + k], b = this.tris[t + (k + 1) % 3]; joins.add(min(a, b) * body.count + max(a, b)); }
    this.joins = Uint32Array.from([...joins].flatMap((j) => [Math.floor(j / body.count), j % body.count]));
    const g = new THREE.BufferGeometry(), idx = [], at = (j, i, s) => s * n + j * (ROUND + 1) + i;
    for (let s = 0; s < 2; s++) for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < ROUND; i++) { const a = at(j, i, s), b = at(j, i + 1, s), c = at(j + 1, i, s), d = at(j + 1, i + 1, s); if (s) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    this.index = Uint32Array.from(idx);
    for (const [k, size] of [['position', 3], ['normal', 3], ['aLay', 4], ['aOpen', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 2 * size), size).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(this.index, 1));
    this.mesh = new THREE.Mesh(g, material({ relief: KNIT, rub: 0, shy: 0.0016, roughness: 0.96, specularIntensity: 0.15, sheen: 0.9, sheenRoughness: 0.75 }));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.group.add(this.mesh);
    this.stood = new Float32Array(n * 6); this.faces = new Float32Array(n * 6);
    // Each point goes with the skin nearest to it. That stays much the same as her shape changes.
    yield; this.shape(); yield; this.who = yield* this.nearest(body.posed, this.stood);
  }

  /** The outline of her left foot or leg where a plane crosses it, as a loop of points going round from the back or the sole. */
  slice(o, dir, out, back = 0) {
    // The plane goes through `o`, along x and along `dir`, both square to `out`. With `back`, what is that far behind it counts too,
    // so that the wool stretches from toe to toe.
    const P = this.figure.body.posed, pts = [], T = this.joins, F = (this.far ||= new Float32Array(this.figure.body.count)); for (const v of this.near) F[v] = (P[v * 3 + 1] - o[0]) * out[0] + (P[v * 3 + 2] - o[1]) * out[1]; const along = (v) => (P[v * 3 + 1] - o[0]) * dir[0] + (P[v * 3 + 2] - o[1]) * dir[1];
    for (const by of back ? [0, back / 2, back] : [0]) for (let t = 0; t < T.length; t += 2) { const a = T[t], b = T[t + 1], p = F[a] + by, q = F[b] + by; if (p < 0 === q < 0) continue; const u = p / (p - q), e = along(a), f = along(b), d = mix(e, f, u); if (d > 0) pts.push([d, mix(P[a * 3], P[b * 3], u)]); }
    if (pts.length < 6) return null;
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    const hull = [...half(pts), ...half([...pts].reverse())], m = hull.length, mid = [0, 0]; for (const p of hull) { mid[0] += p[0] / m; mid[1] += p[1] / m; }
    // Even steps along it, from straight out behind the middle.
    let start = 0; hull.forEach((p, i) => { const q = hull[(i + 1) % m]; if (p[1] <= mid[1] !== q[1] <= mid[1] && mix(p[0], q[0], (mid[1] - p[1]) / (q[1] - p[1])) > mid[0]) start = i; });
    const a = hull[start], b = hull[(start + 1) % m], s = clamp((mid[1] - a[1]) / (b[1] - a[1] || 1)), way = [[mix(a[0], b[0], s), mid[1]], ...Array.from({ length: m }, (_, i) => hull[(start + 1 + i) % m])]; way.push(way[0]);
    const run = [0]; for (let i = 1; i < way.length; i++) run.push(run[i - 1] + hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    const loop = []; for (let i = 0, k = 0; i < ROUND; i++) { const d = (i / ROUND) * run.at(-1); while (run[k + 1] < d) k++; const u = (d - run[k]) / (run[k + 1] - run[k] || 1); loop.push([mix(way[k][1], way[k + 1][1], u), mix(way[k][0], way[k + 1][0], u)]); }
    // Rounded off, and let out by the thickness of the wool.
    const soft = loop.map((_, i) => { let x = 0, y = 0, w = 0; for (let d = -5; d <= 5; d++) { const e = exp(-((d / 3) ** 2)), p = loop[(i + d + ROUND) % ROUND]; x += p[0] * e; y += p[1] * e; w += e; } return [x / w, y / w]; });
    return soft.map((p, i) => { const q = soft[(i + 1) % ROUND], r = soft[(i + ROUND - 1) % ROUND], tx = q[0] - r[0], ty = q[1] - r[1], l = hypot(tx, ty) || 1, s2 = this.way * THICK, x = p[0] + (ty / l) * s2, d = p[1] - (tx / l) * s2; return [x, o[0] + dir[0] * d, o[1] + dir[1] * d]; });
  }

  fit() { if (this.on) { this.shape(); this.figure.place(); this.figure.redraw(); } }
  shape() {
    const P = this.figure.body.posed; let z0 = 9, z1 = -9; for (const v of this.near) if (P[v * 3 + 1] < 0.05) { z0 = min(z0, P[v * 3 + 2]); z1 = max(z1, P[v * 3 + 2]); }
    const k = (z1 - z0) / 0.221, hub = [0.108 * k, z0 + 0.106 * k], L = [], shape = (o, dir, out, back) => { const l = this.slice(o, dir, out, back); if (l) L.push(l); };
    // Which way round a loop goes decides which way is outwards.
    this.way = 1; { const l = this.slice([0.15 * k, hub[1]], [0, -1], [1, 0]); let area = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; area += p[0] * -q[2] + q[0] * p[2]; }); this.way = area > 0 ? 1 : -1; }
    for (let i = 0; i < 20; i++) { const t = i / 19, z = mix(z1 - 0.0012 * k, hub[1] + 0.004 * k, t); shape([hub[0], z], [-1, 0], [0, 1], 0.007 * k * step(hub[1] + 0.035 * k, hub[1] + 0.065 * k, z)); }
    for (let i = 0; i <= 18; i++) { const a = (i / 18) * PI / 2; shape(hub, [-cos(a), -sin(a)], [-sin(a), cos(a)]); }
    for (let i = 1; i <= 12; i++) shape([mix(hub[0], HIGH * k, i / 12), hub[1]], [0, -1], [1, 0]);
    // The toe is closed by drawing the first slice in to a point.
    { const f = L[0], mid = f.reduce((s, p) => s.map((v, i) => v + p[i] / ROUND), [0, 0, 0]); for (const [r, on] of [[0.90, 0.0010], [0.66, 0.0024], [0.34, 0.0032], [0, 0.0034]]) L.unshift(f.map((p) => [mix(mid[0], p[0], r), mix(mid[1], p[1], r), p[2] + on * k])); }
    // Even rows from toe to top, by how far apart the slices are at the sole and the back.
    const run = [0]; for (let i = 1; i < L.length; i++) { let d = 0; for (let q = 0; q < ROUND; q += 8) d += hypot(...L[i][q].map((v, c) => v - L[i - 1][q][c])) / (ROUND / 8); run.push(run[i - 1] + d); }
    const long = run.at(-1), R = []; for (let j = 0, i = 0; j <= ROWS; j++) { const d = (j / ROWS) * long; while (i < L.length - 2 && run[i + 1] < d) i++; const u = (d - run[i]) / (run[i + 1] - run[i]); R.push(L[i].map((p, q) => p.map((v, c) => mix(v, L[i + 1][q][c], u)))); }
    for (let i = 0; i < ROUND; i++) for (let c = 0; c < 3; c++) for (let t = 0; t < 5; t++) { let was = R[2][i][c]; for (let j = 3; j < ROWS; j++) { const v = R[j][i][c]; R[j][i][c] = (was + 2 * v + R[j + 1][i][c]) / 4; was = v; } }
    const { stood, faces, n } = this, W = ROUND + 1, lay = this.mesh.geometry.attributes.aLay.array, open = this.mesh.geometry.attributes.aOpen.array, put = (j, i, p, l, o) => { const e = j * W + i; for (let c = 0; c < 3; c++) { stood[e * 3 + c] = p[c]; stood[(e + n) * 3 + c] = c ? p[c] : -p[c]; } for (let c = 0; c < 4; c++) lay[e * 4 + c] = lay[(e + n) * 4 + c] = l[c]; open[e] = open[e + n] = o; };
    const outward = (r, i) => { const a = r[(i + 1) % ROUND], b = r[(i + ROUND - 1) % ROUND], x = a[0] - b[0], z = a[2] - b[2], l = hypot(x, z) || 1; return [(-z / l) * this.way, (x / l) * this.way]; }; // level, for the leg
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= ROUND; i++) {
      const p = R[j][i % ROUND].slice(), u = (i % ROUND) / ROUND * TAU, y = p[1] / k, slouch = step(0.074, 0.100, y) * step(HIGH + 0.001, HIGH - 0.012, y);
      // It has slid down a little, into soft folds that run part of the way round.
      const f = (y / 0.0150 + 0.55 * sin(u + 1) + 0.45 * sin(2 * u + 4 + y * 55)) * PI, deep = 0.25 + 0.75 * sin(2 * u + y * 95 + 2) ** 2, fold = abs(sin(f)) ** 0.8, [nx, nz] = slouch ? outward(R[j], i % ROUND) : [0, 0], by = slouch * k * (0.0006 + 0.0032 * fold * deep);
      p[0] += nx * by; p[2] += nz * by; p[1] -= slouch * k * 0.0018 * cos(f) * deep * Math.sign(sin(f));
      const lace = step(0.020, 0.034, y) * step(HIGH - 0.006, HIGH - 0.010, y);
      put(j, i, p, [(i / ROUND) * WALES * WALE, (j / ROWS) * long, lace, 1], mix(1, 0.50 + 0.5 * fold, slouch * deep));
    }
    for (let j = 1; j <= FRILLS; j++) for (let i = 0; i <= ROUND; i++) {
      const g = j / FRILLS, r = R[ROWS], p = r[i % ROUND].slice(), u = (i % ROUND) / ROUND * TAU, [nx, nz] = outward(r, i % ROUND), wave = sin(WAVES * u + 0.9 * sin(3 * u) + 0.5 * sin(5 * u + 1)), by = k * (-0.0012 * sin(g * PI) + 0.0062 * g ** 1.3 + 0.0056 * g ** 1.2 * wave);
      p[0] += nx * by; p[2] += nz * by; p[1] += k * (FRILL * g + 0.0040 * g * g * (1 + 0.8 * wave) - 0.0030 * step(0.8, 1, g));
      put(ROWS + j, i, p, [(i / ROUND) * WALES * WALE, long + FRILL * g, 0, 1], mix(0.80, 1, step(0, 0.4, g)) * mix(0.72, 1, 0.5 + 0.5 * wave));
    }
    vertexNormals(stood, this.index, faces);
    for (let j = 0; j <= ROWS + FRILLS; j++) for (let s = 0; s < 2; s++) { const a = (s * n + j * W) * 3, b = a + ROUND * 3, m = [0, 1, 2].map((c) => faces[a + c] + faces[b + c]), l = hypot(...m) || 1; m.forEach((v, c) => { faces[a + c] = faces[b + c] = v / l; }); }
    this.mesh.geometry.attributes.aLay.needsUpdate = this.mesh.geometry.attributes.aOpen.needsUpdate = true;
    this.k = k; this.lift = 0.0024 * k;
  }

  /** The three points of the skin nearest to each of these. They are sorted by height first, so that only those close by are looked at. */
  *nearest(P, S) {
    const near = this.near.sort((a, b) => P[a * 3 + 1] - P[b * 3 + 1]), m = near.length, Q = Float64Array.from({ length: m * 3 }, (_, i) => P[near[(i / 3) | 0] * 3 + (i % 3)]);
    const find = (e) => {
      const x = S[e * 3], y = S[e * 3 + 1], z = S[e * 3 + 2]; let lo = 0, hi = m; while (lo < hi) { const k = (lo + hi) >> 1; if (Q[k * 3 + 1] < y) lo = k + 1; else hi = k; }
      let a = 9, b = 9, c = 9, p = 0, q = 0, r = 0;
      const look = (k) => { const d = (Q[k * 3] - x) ** 2 + (Q[k * 3 + 1] - y) ** 2 + (Q[k * 3 + 2] - z) ** 2; if (d >= c) return; if (d < a) { c = b; r = q; b = a; q = p; a = d; p = k; } else if (d < b) { c = b; r = q; b = d; q = k; } else { c = d; r = k; } };
      for (let up = lo, down = lo - 1; ;) { const u = up < m ? (Q[up * 3 + 1] - y) ** 2 : 9, d = down >= 0 ? (Q[down * 3 + 1] - y) ** 2 : 9; if (min(u, d) >= c) break; if (u <= d) look(up++); else look(down--); }
      return [near[p], near[q], near[r]];
    }, all = []; for (let e = 0; e < this.n; e++) { all.push(find(e)); if (e % 100 === 0) yield; }
    return all;
  }

  bend(poser) {
    if (!this.on) return;
    const { stood, faces, n } = this, { position, normal } = this.mesh.geometry.attributes;
    if (!poser.on) { position.array.set(stood); normal.array.set(faces); } else {
      // Inside a shoe the wool goes with that, which is stiffer than her foot, or it is squeezed out through the sides.
      this.pairs ||= this.mirror(); const T = new Float32Array(8), S = new Float32Array(8), { turns } = poser, shoe = this.shoe?.on && this.shoe, rim = shoe && shoe.mouth();
      for (let e = 0; e < n * 2; e++) { const w = e < n ? this.who[e] : this.pairs[e - n]; for (let q = 0; q < 8; q++) T[q] = (turns[w[0] * 8 + q] + turns[w[1] * 8 + q] + turns[w[2] * 8 + q]) / 3;
        if (shoe) {
          const o = (e % n) * 3, y = stood[o + 1], a = (atan2(stood[o] - shoe.mid[0], stood[o + 2] - shoe.mid[1]) / TAU + 1) * 24, i = a | 0, h = mix(rim[i % 24], rim[(i + 1) % 24], a - i), c = step(h + 0.004, h - 0.012, y);
          if (c) { shoe.hold(poser, e < n ? 0 : 1, y, S); let same = 0; for (let q = 0; q < 4; q++) same += S[q] * T[q]; for (let q = 0; q < 8; q++) T[q] = mix(T[q], same < 0 ? -S[q] : S[q], c); }
        }
        poser.carry(T, 0, stood, e * 3, position.array, e * 3, faces, normal.array); }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
  /** The same skin points on her right foot. */
  mirror() {
    const { rest, body } = this.figure, right = new Map(), key = (x, y, z) => `${Math.round(x * 5e3)},${Math.round(y * 5e3)},${Math.round(z * 5e3)}`, list = []; for (let v = 0; v < body.count; v++) if (rest[v * 3] < 0 && rest[v * 3 + 1] < 0.3) { right.set(key(-rest[v * 3], rest[v * 3 + 1], rest[v * 3 + 2]), v); list.push(v); }
    const known = new Map(), other = (v) => { if (known.has(v)) return known.get(v); const x = -rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2]; let to = right.get(key(-x, y, z)); if (to === undefined) { let best = 9; for (const q of list) { const d = (rest[q * 3] - x) ** 2 + (rest[q * 3 + 1] - y) ** 2 + (rest[q * 3 + 2] - z) ** 2; if (d < best) { best = d; to = q; } } } known.set(v, to); return to; };
    return this.who.map((w) => w.map(other));
  }

  paint(color) { dye(this.mesh.material, color, 0.35); }
  pieces() { return this.on ? [this.mesh] : []; }
  outside() { return [this.stood]; }
}
