// What her shoes are made with: pieces drawn in code (`Kit`), soles, leather and rubber, and putting a pair on her feet (`Pair`).
// Each shoe is drawn once, for her left foot, in metres: the foot's own directions, with the ankle over the origin, +z to the toe,
// +x to the outside and the sole of her foot at y = 0. `fit()` puts the pair on her feet, and `bend()` takes them into the pose.
import * as THREE from 'three';
import { vertexNormals } from './cloth/smooth.js';
import { MIST, mistiness } from './fabric.js';
import { once } from './kept.js';
import { slowly } from './pace.js';
import { dye, sinkBehindCloth } from './skin.js';

export const { sin, cos, abs, min, max, hypot, sqrt, atan2, exp, PI, sign } = Math, TAU = PI * 2, DEG = PI / 180;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const [x, y, z] = a, l = sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };
/** A value that changes smoothly along the shoe, from its size at a few places. Worked out once, as it is asked for a great many times. */
export const along = (list, soft = 0.0025) => { const at = (z) => { let i = 0; while (i < list.length - 2 && z > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return mix(p, q, clamp((z - a) / (b - a))); }; const a = list[0][0] - 5 * soft, n = 2400, d = (list.at(-1)[0] + 5 * soft - a) / n, table = Float64Array.from({ length: n + 1 }, (_, i) => { let sum = 0; for (let k = -4; k <= 4; k++) sum += at(a + i * d + k * soft); return sum / 9; }); return (z) => { const f = clamp((z - a) / d, 0, n - 0.001), i = f | 0; return table[i] + (table[i + 1] - table[i]) * (f - i); }; };


// --- Making pieces ------------------------------------------------------------------

/** The outline of a sole through some points, from the back of the heel round by the outside. */
export function outline(pts) {
  const n = 720, c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); c.arcLengthDivisions = 1400; const long = c.getLength(), raw = c.getSpacedPoints(n).slice(0, n);
  // Evened out along its length, or the bends between those points show in the rubber.
  const even = raw.map((_, i) => { let x = 0, z = 0, sum = 0; for (let d = -30; d <= 30; d++) { const w = exp(-((d / 13) ** 2)), p = raw[(i + d + n) % n]; x += p.x * w; z += p.z * w; sum += w; } return [x / sum, z / sum]; });
  const way = even.map((_, k) => { const a = even[(k + n - 1) % n], b = even[(k + 1) % n]; return unit([b[0] - a[0], 0, b[1] - a[1]]); });
  const at = (s) => { const f = (((s / long) % 1) + 1) % 1 * n, i = Math.floor(f) % n, t = f - Math.floor(f), j = (i + 1) % n, p = even[i], q = even[j], u = way[i], v = way[j]; return { x: mix(p[0], q[0], t), z: mix(p[1], q[1], t), nx: mix(u[2], v[2], t), nz: -mix(u[0], v[0], t) }; }; // the last two point outwards
  return { long, at };
}
/** How far that goes to the outside and the inside at each place along it. */
export function widths(line) {
  const n = 2400, P = Array.from({ length: n }, (_, i) => line.at((i / n) * line.long)); let toe = 0, heel = 0; P.forEach((p, i) => { if (p.z > P[toe].z) toe = i; if (p.z < P[heel].z) heel = i; });
  const side = (way) => { const list = []; for (let i = heel; ; i = (i + way + n) % n) { list.push(P[i]); if (i === toe) return list; } }, sides = [side(1), side(-1)];
  const find = (L, z) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m].z < z) a = m; else b = m; } return mix(L[a].x, L[b].x, clamp((z - L[a].z) / (L[b].z - L[a].z || 1))); };
  // The middle between the two is asked for a great many times, so that is worked out once. Not right at the ends, where it is no longer clear.
  const from = P[heel].z + 0.002, to = P[toe].z - 0.012, N = 4800, half = Float64Array.from({ length: N + 1 }, (_, i) => { const z = mix(from, to, i / N); return (find(sides[0], z) + find(sides[1], z)) / 2; });
  const middle = (z) => { const f = clamp((z - from) / (to - from)) * N, i = min(N - 1, f | 0); return half[i] + (half[i + 1] - half[i]) * (f - i); };
  return Object.assign((z) => sides.map((L) => find(L, z)), { heel: P[heel].z, toe: P[toe].z, middle });
}

/** How high a shoe is above each place, in squares of 1.5 mm, for whatever lies over it. */
export class Heights {
  constructor(from) { this.at = from ? from.at.slice() : new Float64Array(200 * 240).fill(-1); }
  cell(x, z) { return (Math.round(x / 0.0015) + 100) * 240 + Math.round(z / 0.0015) + 60; }
  mark([x, y, z]) { const k = this.cell(x, z); if (this.at[k] < y) this.at[k] = y; }
  over(x, z) { const k = this.cell(x, z), { at } = this; let y = 0, sum = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const h = at[k + a * 240 + b]; if (h >= 0) { const w = NEAR[a * a + b * b]; y += h * w; sum += w; } } return sum ? y / sum : 0; }
}
/** Shapes, or open lines, traced from a photo, laid out to be measured from quickly. */
export class Outlines {
  constructor(list, open = false) {
    const S = []; this.open = open; this.run = this.edge = 0;
    this.ends = list.map((P) => { let run = 0; for (let i = 0; i < P.length - (open ? 1 : 0); i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], l = ex * ex + ey * ey; S.push(a[0], a[1], ex, ey, 1 / (l || 1), run, sqrt(l)); run += sqrt(l); } return S.length; });
    this.S = Float64Array.from(S);
  }
  /** How far inside one of them a place is, less than 0 when it is outside. `edge` is then how far it is to the nearest edge, and `run` how far along that. */
  at(x, y) {
    const { S, ends, open } = this; let most = -99, least = Infinity, i = 0;
    for (const end of ends) {
      let best = Infinity, inside = false;
      for (; i < end; i += 7) {
        const dx = x - S[i], dy = y - S[i + 1], ex = S[i + 2], ey = S[i + 3], q = (dx * ex + dy * ey) * S[i + 4], t = q < 0 ? 0 : q > 1 ? 1 : q, px = dx - ex * t, py = dy - ey * t, d = px * px + py * py;
        if (d < best) { best = d; if (d < least) { least = d; this.run = S[i + 5] + t * S[i + 6]; } }
        if (!open && dy < 0 !== ey > dy && dx < (dy / ey) * ex) inside = !inside;
      }
      const d = inside ? sqrt(best) : -sqrt(best); if (d > most) most = d;
    }
    this.edge = sqrt(least); return most;
  }
}
const NEAR = Array.from({ length: 9 }, (_, d) => exp(-d / 3));

/** One material's worth of surface. `lay` is, for each point, how far along and up it lies and how far it is from the side and
 *  the end edges, and `shade` how open to the light it is. */
export class Kit {
  constructor() { this.pos = []; this.lay = []; this.shade = []; this.idx = []; }
  put(p, lay = [0, 0, 1, 1], shade = 1) { this.pos.push(...p); this.lay.push(...lay); this.shade.push(shade); return this.shade.length - 1; }
  /** Join rows of points, each row running the same way. `loop` joins the ends of every row, `ring` the last row to the first. */
  skin(rows, { loop = false, ring = false, flip = false } = {}) {
    for (let j = 0; j + (ring ? 0 : 1) < rows.length; j++) {
      const A = rows[j], B = rows[(j + 1) % rows.length], n = A.length;
      for (let i = 0; i + (loop ? 0 : 1) < n; i++) {
        const a = A[i], b = A[(i + 1) % n], c = B[i], d = B[(i + 1) % n], tri = (p, q, r) => { if (p !== q && q !== r && p !== r) this.idx.push(p, flip ? r : q, flip ? q : r); };
        tri(a, b, c); tri(b, d, c);
      }
    }
  }
  /** A strip of leather along a path of { p, n }, with rounded shoulders. */
  strip(path, wide, thick, { ends = 0, shade = () => 1 } = {}) {
    const n = path.length, run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + hypot(...sub(path[i].p, path[i - 1].p)));
    const across = [[-1, -0.25], [-1, 0.55], [-0.90, 0.90], [-0.74, 1], [-0.35, 1.05], [0, 1.07], [0.35, 1.05], [0.74, 1], [0.90, 0.90], [1, 0.55], [1, -0.25]];
    this.skin(path.map(({ p, n: N }, i) => {
      const T = unit(sub(path[min(n - 1, i + 1)].p, path[max(0, i - 1)].p)), side = unit(cross(N, T)), up = unit(cross(T, side)), d = min(run[i], run[n - 1] - run[i]), r = ends * wide * 0.5, k = ends && d < r ? sqrt(max(0, 1 - (1 - d / r) ** 2)) : 1, h = ends ? min(1, 0.05 + d / 0.0014) : 1;
      return across.map(([a, t]) => this.put(add(add(p, side, a * wide * 0.5 * max(k, 0.08)), up, t * thick * h), [run[i], a * wide * 0.5, wide * 0.5 * (1 - abs(a)) * k, ends ? d : 1], shade(i / (n - 1), a)));
    }), { flip: false });
  }
  /** A round bar along a closed path of { p, n }. `flat` presses it down. */
  hoop(path, r, { sides = 14, flat = 1, shade = 1 } = {}) {
    const n = path.length;
    this.skin(path.map(({ p, n: N }, i) => {
      const T = unit(sub(path[(i + 1) % n].p, path[(i + n - 1) % n].p)), side = unit(cross(N, T)), up = unit(cross(T, side));
      return Array.from({ length: sides }, (_, j) => { const a = (j / sides) * TAU; const q = add(add(p, side, cos(a) * r), up, sin(a) * r * flat); return this.put(q, [q[2], q[1], 1, 1], shade * mix(0.55, 1, step(-0.9, 0.3, sin(a)))); });
    }), { loop: true, ring: true, flip: true });
  }
}

/** A lugged sole, with an insole on top. `rows` go from under the foot, out over the welt, down the wall and in underneath: how
 *  far out from the outline, how high, how light. The rows from `cut[0]` to `cut[1]` have gaps let into them up to `top`, `deep` in.
 *  `arch` raises the underside between heel and ball, and `spring` turns up the toe. */
export function sole(kit, { long, at }, { rows, lugs, cut: [c0, c1], top, deep, arch: [a0, a1, a2, a3, rise], spring }) {
  const gap = long / lugs, cols = [], half = 0.0026, soft = 0.0011;
  for (let i = 0; i < lugs; i++) { const c = (i + 0.5) * gap; for (const d of [-gap / 2, -gap * 0.36, -gap * 0.24, -half - soft, -half, 0, half, half + soft, gap * 0.24, gap * 0.36]) cols.push([c + d, abs(d) <= half ? 1 : 0]); }
  const down = rows.reduce((m, r) => min(m, r[1]), 0), first = rows[0][1];
  const grid = rows.map(([o, y, light], j) => cols.map(([s, cut]) => {
    const p = at(s), notch = cut && j >= c0 && j <= c1, arch = step(a0, a1, p.z) * (1 - step(a2, a3, p.z)), low = step(-0.012, down, y);
    const O = notch ? min(o, deep) : o, Y = (notch ? max(y, top) : y) + spring(p.z) * mix(1, 1.25, low) + rise * arch * low;
    return kit.put([p.x + p.nx * O, Y, p.z + p.nz * O], [s, y, 1, 1], notch ? 0.4 : light);
  }));
  kit.skin(grid, { loop: true, flip: true });
  // The middle, above and below.
  for (const [row, up] of [[grid[0], true], [grid.at(-1), false]]) { const c = kit.put([0.002, up ? first : down + 0.012, 0.075], [0, 0, 1, 1], 0.4); row.forEach((a, i) => { const b = row[(i + 1) % row.length]; kit.idx.push(...(up ? [c, a, b] : [c, b, a])); }); }
}


// --- What they are made of ------------------------------------------------------------

const LOOK = `
  varying vec4 vLay; varying float vOpen; float gLine, gRub;
  ${MIST}
  float line(float d, float half_, float w) { return clamp((half_ + .5 * w - abs(d)) / w, 0., 1.) * min(1., max(2. * half_ / w, .4)); }
  // Grain, a row of long stitches let in along the edges, and the crease where the border ends.
  float relief(vec4 l, float w) {
    float near = 1. - smoothstep(.0002, .0009, w), d = min(l.z, l.w), t = l.z < l.w ? l.y : l.x, h = 0.;
    h += GRAIN * near * (mist(l.xy * 900.) + .6 * mist(l.xy * 2100. + 7.)) + .00022 * mist(l.xy * 95.);
    float f = abs(fract(t / STITCH) - .5), dash = smoothstep(.43, .38, f), sewn = line(d - SEW, .00048, w) * dash;
    gLine = max(gLine, sewn); h -= .00045 * smoothstep(.0022, .0006, w) * clamp(1. - abs(d - SEW) / .0011, 0., 1.) * mix(.4, 1., dash);
    gLine = max(gLine, FOLD * line(d - RIM_IN, .0006, w)); gRub = max(gRub, exp(-d / .0016) + FOLD * .6 * exp(-abs(d - RIM_OUT) / .0011));
    return h;
  }`;
/** `relief` can give a surface of its own in place of leather, and `clip` cuts holes in it. */
export function material({ grain = 0.00006, stitch = 0.0072, sew = -1, fold = 0, rub = 0.2, hem = 0.0165, relief = '', clip = '', shy = 0, ...m }) {
  const mat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, ...m }), f = (v) => v.toFixed(6);
  const kind = [grain, stitch, sew, fold, rub, hem, relief, clip, shy].join(); mat.customProgramCacheKey = () => `boot-${kind}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mistiness());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLay; attribute float aOpen; varying vec4 vLay; varying float vOpen;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = aLay; vOpen = aOpen;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${(relief ? LOOK.replace(/float relief[^]*$/, relief) : LOOK).replaceAll('RIM_IN', f(hem + 0.0013)).replaceAll('RIM_OUT', f(hem - 0.0012)).replaceAll('GRAIN', f(grain)).replaceAll('STITCH', f(stitch)).replaceAll('SEW', f(sew)).replaceAll('FOLD', f(fold))}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${clip}
        vec4 lx = dFdx(vLay), ly = dFdy(vLay); float w = clamp(max(length(lx.xy), length(ly.xy)), .00003, .01); gLine = gRub = 0.;
        float hx = relief(vLay + lx, w), hy = relief(vLay + ly, w); gLine = gRub = 0.; float hh = relief(vLay, w);
        diffuseColor.rgb *= 1. - .62 * smoothstep(1.2, 1.9, vLay.z); // the lining
        diffuseColor.rgb *= (1. + .11 * (mist(vLay.xy * 38.) - .5) + .10 * (mist(vLay.xy * 160. + 3.) - .5)) * (1. - .60 * gLine) * (1. + ${f(rub)} * min(gRub, 1.));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * ((hx - hh) * a + (hy - hh) * b)); }`)
      .replace('#include <aomap_fragment>', `
        { float open = clamp(vOpen, 0., 1.); reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open * open; reflectedLight.directDiffuse *= mix(1., open, .75); reflectedLight.directSpecular *= open;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= open * open; clearcoatSpecularDirect *= open;
          #endif
        }`);
    if (shy) sinkBehindCloth(s, shy.toFixed(4)); // what is worn over it wins where they all but touch
  };
  return mat;
}

// --- On her feet ----------------------------------------------------------------------

/** A picture made of numbers and not colours. */
export const picture = (data, W, H) => { const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** Something for the feet or the head, which goes with the body and isn't simulated. It is drawn the first time it is wanted, a little at a
 *  time, and is `on` only once it is there to be seen. */
export class Extra {
  constructor(figure) { this.figure = figure; this.on = this.drawn = false; this.lift = 0; this.group = new THREE.Group(); this.group.visible = false; figure.group.add(this.group); figure.followers.push(this); }
  /** Have it drawn, and unless there is no time for that, made up by the graphics card. */
  ready(whole = true) {
    const { stage } = this.figure;
    return (this.coming ||= slowly(this.build()).then(() => whole && stage.prepare(this.group)).then(() => { this.drawn = true; this.figure.ondrawn?.(); }));
  }
  wear(color) {
    if (color && !this.drawn) { this.ready(); color = null; }
    const { figure } = this, was = this.on; this.on = this.group.visible = Boolean(color);
    if (this.on) this.paint(color);
    if (this.on !== was) { if (this.on) this.fit(); else { this.lift = 0; figure.place(); } }
    figure.stage.invalidate();
  }
}

/** A pair of something, drawn by `make` in the materials `made`. The first of those takes the colour. `also` in what it draws is
 *  handed to `use`. It is only drawn once: after that it is kept in the browser under its `name`. `deep` is the thickness of the
 *  sole, `inside` how much room there is for the leg at each height, and `ball` how wide the foot it was drawn for is, if it is to be
 *  let out for a broader one. */
export class Pair extends Extra {
  constructor(figure, { name, make, made, deep, use = null, inside = null, ball = 0, tint = (m, c) => dye(m, c, 0.3) }) { super(figure); Object.assign(this, { name, make, made, deep, use, inside, ball, tint }); this.parts = []; }

  *build() {
    const { use, name, make } = this, { kits, also } = yield* once(`${name} ${THREE.REVISION}`, [`${name}.js`, 'shoes.js', 'zips.js'], function* () {
      const { also, ...raw } = yield* make(), kits = {};
      for (const k in raw) {
        yield; const { pos, lay, shade, idx, across } = raw[k], n = shade.length, own = Float32Array.from(pos), index = new Uint32Array(idx.length * 2), twice = (a) => { const b = new Float32Array(a.length * 2); b.set(a); b.set(a, a.length); return b; };
        index.set(idx); for (let i = 0; i < idx.length; i += 3) { index[idx.length + i] = idx[i] + n; index[idx.length + i + 1] = idx[i + 2] + n; index[idx.length + i + 2] = idx[i + 1] + n; }
        kits[k] = { own, nor: vertexNormals(own, idx, new Float32Array(n * 3)), lay: twice(lay), shade: twice(shade), across: across && twice(across), index };
      }
      return { kits, also };
    });
    use?.(also);
    for (const name in kits) {
      const { own, nor, lay, shade, across, index } = kits[name], n = own.length / 3, g = new THREE.BufferGeometry(), live = () => new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', live()); g.setAttribute('normal', live()); g.setAttribute('aLay', new THREE.BufferAttribute(lay, 4)); g.setAttribute('aOpen', new THREE.BufferAttribute(shade, 1)); if (across) g.setAttribute('aAcross', new THREE.BufferAttribute(across, 1)); g.setIndex(new THREE.BufferAttribute(index, 1));
      const mesh = new THREE.Mesh(g, this.made[name]()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh);
      this.parts.push({ name, mesh, n, own, nor, stood: new Float32Array(n * 6), faces: new Float32Array(n * 6) });
    }
    // The skin of her left foot and lower leg, to measure for size.
    const P = this.figure.rest; this.foot = []; this.leg = []; for (let v = 0; v < P.length / 3; v++) if (P[v * 3] > 0 && P[v * 3 + 1] < 0.42) { this.leg.push(v); if (P[v * 3 + 1] < 0.05) this.foot.push(v); }
  }

  /** Put them on the standing body as it is now. */
  fit() {
    if (!this.on) return;
    const P = this.figure.body.posed, all = (list, k) => list.map((v) => P[v * 3 + k]), z0 = min(...all(this.foot, 2)), z1 = max(...all(this.foot, 2)), k = (z1 - z0) / 0.221;
    const middle = (from, to) => { let a = 9, b = -9; for (const v of this.foot) { const z = (P[v * 3 + 2] - z0) / k; if (z > from && z < to) { a = min(a, P[v * 3]); b = max(b, P[v * 3]); } } return (a + b) / 2; };
    const heel = middle(0, 0.05), ball = middle(0.13, 0.17), broad = this.ball ? this.width(z0, k) / this.ball : 1, turn = atan2(ball - heel, 0.125 * k), c = cos(turn), s = sin(turn), ox = heel + s * 0.018 * k, oz = z0 + 0.040 * k;
    // Where the middle of the leg is at each height, and how much room it needs.
    const H = 14, rise = 0.013, cx = [], cz = [], room = [];
    for (let i = 0; i < H; i++) {
      const y = (0.11 + i * rise) * k; let a = 9, b = -9, e = 9, f = -9;
      for (const v of this.leg) if (abs(P[v * 3 + 1] - y) < 0.009 * k) { const x = (P[v * 3] - ox) / k, z = (P[v * 3 + 2] - oz) / k, X = x * c - z * s, Z = x * s + z * c; a = min(a, X); b = max(b, X); e = min(e, Z); f = max(f, Z); }
      cx.push((a + b) / 2); cz.push((e + f) / 2); const inside = this.inside?.(0.11 + i * rise) ?? 9; room.push(max(0, max((b - a) / 2, (f - e) / 2 - 0.004) + 0.0065 - inside));
    }
    const ease = (list) => list.map((v, i) => (list[max(0, i - 1)] + v * 2 + list[min(H - 1, i + 1)]) / 4), X = ease(ease(cx)), Z = ease(ease(cz)), G = ease(room), look = (list, y) => { const f = clamp((y - 0.11) / rise, 0, H - 1.001), i = f | 0; return mix(list[i], list[i + 1], f - i); };
    for (const { n, own, nor, stood, faces } of this.parts) for (let i = 0; i < n; i++) {
      const o = i * 3, y = own[o + 1], up = step(0.09, 0.19, y), r = hypot(own[o], own[o + 2]) || 1, g = y > 0.08 ? 1 + (look(G, y) * step(0.08, 0.16, y)) / r : 1, x = own[o] * g * broad + look(X, y) * up, z = own[o + 2] * g + look(Z, y) * up;
      const px = ox + (x * c + z * s) * k, pz = oz + (-x * s + z * c) * k, nx = nor[o] * c + nor[o + 2] * s, nz = -nor[o] * s + nor[o + 2] * c, q = o + n * 3;
      stood[o] = px; stood[q] = -px; stood[o + 1] = stood[q + 1] = y * k; stood[o + 2] = stood[q + 2] = pz; faces[o] = nx; faces[q] = -nx; faces[o + 1] = faces[q + 1] = nor[o + 1]; faces[o + 2] = faces[q + 2] = nz;
    }
    this.k = k; this.turn = turn; this.lift = this.deep * k; this.mid = [ox + (X[0] * c + Z[0] * s) * k, oz + (-X[0] * s + Z[0] * c) * k]; this.rim = null; this.figure.place(); this.figure.redraw();
  }
  /** How high it comes up her leg each way round, from straight in front. */
  mouth() {
    if (this.rim) return this.rim; const R = (this.rim = new Float32Array(24)), [x, z] = this.mid;
    for (const { n, stood } of this.parts) for (let i = 0; i < n; i++) { const o = i * 3, a = stood[o] - x, b = stood[o + 2] - z; if (a * a + b * b > 0.0081) continue; const w = Math.round((atan2(a, b) / TAU + 1) * 24) % 24; if (stood[o + 1] > R[w]) R[w] = stood[o + 1]; }
    return R;
  }

  /** How wide her foot is across the ball, for its length. */
  width(z0, k) { const P = this.figure.body.posed; let a = 9, b = -9; for (const v of this.foot) { const z = (P[v * 3 + 2] - z0) / k; if (z > 0.13 && z < 0.17) { a = min(a, P[v * 3]); b = max(b, P[v * 3]); } } return (b - a) / k; }

  /** The foot of each goes with her foot, and its top with her shin: the turn at some height, on her left (0) or right (1). */
  hold(poser, s, y, T) {
    this.held ||= ['foot', 'lowerleg01'].map((b) => ['L', 'R'].map((s) => { const i = poser.at[`${b}.${s}`]; let best = 0, most = -1; for (let v = 0; v < poser.share.length; v++) if (poser.which[v] === i && poser.share[v] > most) { most = poser.share[v]; best = v >> 2; } return best; }));
    const a = this.held[0][s] * 8, b = this.held[1][s] * 8, t = step(0.05, 0.19, y / this.k); for (let q = 0; q < 8; q++) T[q] = mix(poser.turns[a + q], poser.turns[b + q], t);
  }
  bend(poser) {
    if (!this.on) return;
    const T = new Float32Array(8);
    for (const { n, mesh, stood, faces } of this.parts) {
      const { position, normal } = mesh.geometry.attributes;
      if (!poser.on) { position.array.set(stood); normal.array.set(faces); } else for (let i = 0; i < n * 2; i++) {
        this.hold(poser, i < n ? 0 : 1, stood[i * 3 + 1], T); poser.carry(T, 0, stood, i * 3, position.array, i * 3, faces, normal.array);
      }
      position.needsUpdate = normal.needsUpdate = true;
    }
  }

  paint(color) { this.tint(this.parts[0].mesh.material, color); }
  pieces() { return this.on ? this.parts.map((p) => p.mesh) : []; }
  /** Where its surface is on the standing body, for a trouser leg to hang over. */
  outside() { return this.parts.map((p) => p.stood); }
}
