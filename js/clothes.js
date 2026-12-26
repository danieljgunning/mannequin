// Clothes on the page side: what can be worn, how fabric looks, and the link to
// the background thread that cuts and moves the cloth.
import * as THREE from 'three';
import { vertexNormals } from './body.js';
import { dye, tuckedDepth } from './skin.js';
import { BAND, clothMaterial } from './tailoring.js';
import { Surface, Trim, along, gloom } from './cords.js';
import { Fittings } from './hoodie.js';
import { Shreds } from './shreds.js';

// What can be worn, and whose it is. The bikini is drawn by bikini.js; the rest is simulated cloth, where
// `layer` decides what sits on top of what. `first` is what each starts out in, `alone` can't be worn with
// anything else, and `free` goes with everything, even those. One piece for the `legs` takes the place of another, and `feet`
// is for what reaches down to them, and so has to hang over her shoes.
// `section` is the heading it hangs under, if not with the rest of the rail. One `shoe` takes the place of another.
export const CATALOG = {
  bikini: { name: 'Bikini', his: false, first: true, alone: true, color: '#0a7f55' },
  tube: { name: 'Boob tube', his: false, color: '#7db4dc', cloth: true, layer: 0, length: 0.35, fit: 0.20, thick: 0.0014, fabric: 'rib' },
  skirt: { name: 'Skirt', his: false, color: '#7db4dc', legs: true, cloth: true, layer: 0, length: 0.30, fit: 0.50, thick: 0.0012, fabric: 'crepe' },
  denims: { name: 'Baggy jeans', his: false, color: '#6d89a8', legs: true, feet: true, cloth: true, layer: 0, length: 0.80, fit: 0.55, thick: 0.0020, fabric: 'denim', ease: 6 }, // hers, made like his
  shreds: { name: 'Shredded jeans', his: false, color: '#1b1b1d', legs: true, feet: true, torn: true, cloth: true, layer: 0, length: 0.86, fit: 0.60, thick: 0.0020, fabric: 'denim', ease: 6 }, // the torn bands over them are in shreds.js
  boots: { name: 'Watchman boots', section: 'Footwear', shoe: true, his: false, free: true, color: '#5f5b5c' }, // solid, drawn by boots.js
  loafers: { name: 'Penny loafers', section: 'Footwear', shoe: true, his: false, free: true, color: '#141414' }, // by loafers.js
  runners: { name: 'Retro runners', section: 'Footwear', shoe: true, his: false, free: true, color: '#1d5a45' }, // by runners.js. The colour is for the trim
  zips: { name: 'Zip trainers', section: 'Footwear', shoe: true, his: false, free: true, color: '#141414' }, // by zips.js
  socks: { name: 'Frilled socks', section: 'Footwear', his: false, free: true, color: '#e9dfca' }, // by socks.js
  mask: { name: 'Ski mask', section: 'Headwear', his: false, free: true, head: true, color: '#141414' }, // by mask.js
  shorts: { name: 'Shorts', his: true, first: true, color: '#141414', cloth: true, layer: 0, length: 0.32, fit: 0.45, thick: 0.0013, fabric: 'cotton' },
  jeans: { name: 'Baggy jeans', his: true, alone: true, color: '#34475f', feet: true, cloth: true, layer: 0, length: 0.90, fit: 0.65, thick: 0.0020, fabric: 'denim', ease: 6 }, // worn instead of the shorts
  skinny: { name: 'Skinny jeans', his: true, alone: true, color: '#33465b', feet: true, cloth: true, layer: 0, length: 1.00, fit: 0.20, thick: 0.0018, fabric: 'denim', ease: 8 }, // the colour is the dye under all the wear in wash.js
  crop: { name: 'Cropped hoodie', his: false, free: true, hood: true, color: '#e4a3c2', cloth: true, layer: 1, length: 0.55, fit: 0.50, thick: 0.0032, fabric: 'fleece', ease: 4 },
  hoodie: { name: 'Hoodie', his: true, free: true, hood: true, color: '#e4a3c2', cloth: true, layer: 1, length: 0.45, fit: 0.60, thick: 0.0032, fabric: 'fleece', ease: 4 },
  hightops: { name: 'Arch high-tops', section: 'Footwear', shoe: true, his: true, free: true, color: '#c4101f' }, // by hightops.js. The colour is for the leather
  balaclava: { name: 'Ski mask', section: 'Headwear', his: true, free: true, head: true, color: '#141414' }, // the same, on him
};
const CLOTH = Object.keys(CATALOG).filter((k) => CATALOG[k].cloth);

/** One round of Loop subdivision: smooth folds from a coarse simulation. */
class Smoother {
  constructor(index, n) {
    const edges = new Map(), F = index.length / 3, tri = new Uint32Array(index.length);
    for (let i = 0; i < index.length; i++) {
      const t = i - (i % 3), a = index[i], b = index[t + ((i + 1) % 3)], c = index[t + ((i + 2) % 3)], key = a < b ? a * n + b : b * n + a;
      let e = edges.get(key);
      if (!e) edges.set(key, (e = [a, b, c, -1, edges.size])); else e[3] = c;
      tri[i] = n + e[4];
    }
    const list = [...edges.values()], rim = new Map(), sum = new Uint16Array(n);
    for (const [a, b, , d] of list) { sum[a]++; sum[b]++; if (d < 0) for (const [p, q] of [[a, b], [b, a]]) rim.set(p, [...(rim.get(p) || []), q]); }
    this.n = n; this.E = list.length; this.flat = this.count = n + list.length;
    this.e = new Int32Array(this.E * 4); list.forEach((e, i) => this.e.set(e.slice(0, 4), i * 4));
    this.val = sum; this.rim = Int32Array.from([...rim].filter(([, q]) => q.length === 2).flatMap(([p, q]) => [p, ...q]));
    this.beta = Float32Array.from(sum, (k, i) => (rim.has(i) ? 0 : k > 3 ? 3 / (8 * k) : 3 / 16));
    this.index = new Uint32Array(F * 12);
    for (let f = 0, o = 0; f < index.length; f += 3) for (const v of [index[f], tri[f], tri[f + 2], index[f + 1], tri[f + 1], tri[f], index[f + 2], tri[f + 2], tri[f + 1], tri[f], tri[f + 1], tri[f + 2]]) this.index[o++] = v;
    // A narrow lip turned under every open edge, so cloth has a thickness.
    const lip = new Map(), under = (v) => { if (!lip.has(v)) lip.set(v, this.flat + lip.size); return lip.get(v); }, turned = [], next = [];
    for (const [a, b, , d, k] of list) if (d < 0) for (const [p, q] of [[a, n + k], [n + k, b]]) { const P = under(p), Q = under(q); turned.push(q, p, P, q, P, Q); next[p] = q; }
    this.lip = Int32Array.from(lip.keys()); this.along = Int32Array.from(this.lip, (v) => next[v] ?? v);
    this.count += lip.size;
    const whole = new Uint32Array(this.index.length + turned.length); whole.set(this.index); whole.set(turned, this.index.length);
    this.skin = this.index; this.index = whole;
  }
  run(p, out, size = 3) {
    const { n, E, e, beta, val, rim } = this;
    for (let i = 0; i < n; i++) for (let a = 0; a < size; a++) out[i * size + a] = p[i * size + a] * (1 - val[i] * beta[i]);
    for (let i = 0; i < E; i++) {
      const a = e[i * 4], b = e[i * 4 + 1], c = e[i * 4 + 2], d = e[i * 4 + 3], o = (n + i) * size;
      for (let k = 0; k < size; k++) {
        const A = p[a * size + k], B = p[b * size + k];
        out[a * size + k] += B * beta[a]; out[b * size + k] += A * beta[b];
        out[o + k] = d < 0 ? (A + B) / 2 : 0.375 * (A + B) + 0.125 * (p[c * size + k] + p[d * size + k]);
      }
    }
    for (let i = 0; i < rim.length; i += 3) for (let k = 0; k < size; k++) out[rim[i] * size + k] = 0.75 * p[rim[i] * size + k] + 0.125 * (p[rim[i + 1] * size + k] + p[rim[i + 2] * size + k]);
    for (let i = 0; i < this.lip.length; i++) for (let k = 0; k < size; k++) out[(this.flat + i) * size + k] = out[this.lip[i] * size + k];
    return out;
  }
  /** Even out sharp points where folds meet, which thick cloth doesn't have. Each round draws every point in towards those
   *  round it, then lets it out again by a little more: that takes away what is only a point or two across and leaves broad folds
   *  as deep as they were. Along an open edge a point goes by its neighbours on that edge, so a hem comes out as one smooth line. */
  ease(p, times) {
    const { n, E, e } = this, { pull, from, to } = (this.net ||= (() => {
      const open = new Uint8Array(n), sum = new Uint8Array(n), from = [], to = [];
      for (let i = 0; i < E; i++) if (e[i * 4 + 3] < 0) { open[e[i * 4]]++; open[e[i * 4 + 1]]++; }
      for (let i = 0; i < E; i++) for (const [a, b] of [[e[i * 4], e[i * 4 + 1]], [e[i * 4 + 1], e[i * 4]]]) if (!open[a] || (open[a] === 2 && e[i * 4 + 3] < 0)) { from.push(b * 3); to.push(a * 3); sum[a]++; }
      return { pull: Float32Array.from(sum, (k) => (k ? 1 / k : 0)), from: Int32Array.from(from), to: Int32Array.from(to) };
    })()), q = Float32Array.from(p), s = (this.sums ||= new Float32Array(n * 3));
    for (let t = 0; t < times * 2; t++) {
      const by = t % 2 ? -0.53 : 0.5; s.fill(0);
      for (let i = 0; i < to.length; i++) { const a = to[i], b = from[i]; s[a] += q[b]; s[a + 1] += q[b + 1]; s[a + 2] += q[b + 2]; }
      for (let i = 0, o = 0; i < n; i++, o += 3) { const w = pull[i]; if (w) { q[o] += by * (s[o] * w - q[o]); q[o + 1] += by * (s[o + 1] * w - q[o + 1]); q[o + 2] += by * (s[o + 2] * w - q[o + 2]); } }
    }
    return q;
  }
  /** Turn the lips under by the thickness of the cloth and light them as a rolled edge. */
  turn(p, nor, thick) {
    for (let i = 0; i < this.lip.length; i++) {
      const v = this.lip[i] * 3, w = this.along[i] * 3, o = (this.flat + i) * 3, nx = nor[v], ny = nor[v + 1], nz = nor[v + 2];
      const tx = p[w] - p[v], ty = p[w + 1] - p[v + 1], tz = p[w + 2] - p[v + 2];
      let x = ty * nz - tz * ny, y = tz * nx - tx * nz, z = tx * ny - ty * nx; const l = Math.hypot(x, y, z) || 1;
      p[o] = p[v] - nx * thick; p[o + 1] = p[v + 1] - ny * thick; p[o + 2] = p[v + 2] - nz * thick;
      nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l;
    }
  }
}

/** The cord that draws the waistband in: out through two eyelets, tied in a bow, with its ends hanging. */
function drawcord({ marks }, g, skin) {
  const cloth = new Surface(g.getAttribute('aRest').array, skin), y = marks.rise - BAND * 0.54, seek = (x, up) => cloth.meets([x, y + up, 0.6], [0, 0, -1]), wide = 0.0021, deep = 0.0017, runs = [];
  for (const s of [1, -1]) {
    const lay = (pts, n) => along(pts.map(([x, up, l]) => [x * s, up, l]), n, seek);
    runs.push({ spots: lay([[0.021, 0.001, -0.001], [0.013, 0, 0.0030], [0.001, -0.004, 0.0040]], 9), wide, deep });
    runs.push({ spots: lay([[0.001, -0.004, 0.0040], [0.013, -0.001, 0.0075], [0.029, -0.010, 0.0070], [0.034, -0.024, 0.0045], [0.025, -0.029, 0.0040], [0.011, -0.017, 0.0055], [0.001, -0.005, 0.0050]], 34), wide, deep });
    runs.push({ spots: lay([[0.001, -0.004, 0.0040], [0.006, -0.022, 0.0040], [0.010, -0.050, 0.0032], [s > 0 ? 0.011 : 0.014, s > 0 ? -0.088 : -0.078, 0.0030]], 28), wide, deep, round: true, hang: 1 });
    runs.push({ spots: lay([[0.0185, 0.001, 0.0006], [0.0235, 0.001, 0.0006]], 6), wide: 0.0030, deep: 0.0009, round: true, bare: true });
  }
  runs.push({ spots: along([[-0.0050, -0.0035, 0.0055], [0.0050, -0.0045, 0.0055]], 7, seek), wide: 0.0038, deep: 0.0031, round: true, bare: true });
  const t = new Trim(runs, new THREE.MeshPhysicalMaterial({ roughness: 0.85, sheen: 1, sheenRoughness: 0.6, specularIntensity: 0.25 }), gloom());
  t.mesh.castShadow = true; return t;
}

export class Wardrobe {
  constructor(stage, figure) {
    const { body } = figure;
    this.stage = stage; this.body = body; this.figure = figure; this.worn = {}; this.ask = {}; this.cutting = {};
    this.group = new THREE.Group(); figure.group.add(this.group);
    this.worker = new Worker(new URL('./cloth/worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e) => this[e.data.type](e.data);
    this.worker.onerror = (e) => { console.error('Cloth worker:', e.message, e.filename, e.lineno); this.onfail?.(); };
    this.send({ type: 'init', index: body.index, arm: body.arm });
    this.busy = false; this.still = true; this.settle = 0; this.lag = 0; this.ms = 0;
  }
  send(m, t) { this.worker.postMessage(m, t); }

  /** Tell the cloth the body has a new shape or pose. */
  reshape(resized = false) { this.stale = true; this.still = false; if (resized) this.pads = null; }
  /** What is on her feet, for hems to fall over. Says whether that has changed. */
  over(shoes) {
    const key = shoes.map(([k, s]) => k + (s.tucked ? ' tucked' : '')).join(); if (key === (this.shoes ?? '')) return false;
    this.shoes = key; this.shod = shoes.map(([, s]) => s); this.lies = null; this.reshape(true); return true;
  }
  /** How far out from the skin of her feet and ankles that stands at each point. The cloth knows only the body, so it is given one with bigger feet. */
  pad() {
    const { posed: P, normals: N, index: I, count } = this.body, out = new Float32Array(count), EVERY = 21;
    // Which skin each spot on a shoe is nearest to stays much the same as her shape changes, so that is only looked for once.
    this.lies ||= (() => {
      const C = 0.03, cells = new Map(), key = (x, y, z) => (Math.floor(x / C) + 50) * 1e4 + (Math.floor(y / C) + 50) * 100 + Math.floor(z / C) + 50, low = (v) => P[v * 3 + 1] < 0.36, tris = [];
      for (let v = 0; v < count; v++) if (low(v)) { const k = key(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (cells.has(k)) cells.get(k).push(v); else cells.set(k, [v]); }
      for (let i = 0; i < I.length; i += 3) if (low(I[i])) tris.push(I[i], I[i + 1], I[i + 2]);
      const to = this.shod.map((s) => s.outside().map((S) => Int32Array.from({ length: Math.ceil(S.length / EVERY) }, (_, n) => {
        const x = S[n * EVERY], y = S[n * EVERY + 1], z = S[n * EVERY + 2]; let best = 0.0025, at = -1;
        for (let a = -C; a <= C; a += C) for (let b = -C; b <= C; b += C) for (let c = -C; c <= C; c += C) for (const v of cells.get(key(x + a, y + b, z + c)) || []) { const d = (P[v * 3] - x) ** 2 + (P[v * 3 + 1] - y) ** 2 + (P[v * 3 + 2] - z) ** 2; if (d < best) { best = d; at = v; } }
        return at;
      })));
      return { to, tris };
    })();
    const { to, tris } = this.lies;
    this.shod.forEach((s, i) => s.outside().forEach((S, j) => to[i][j].forEach((v, n) => { if (v >= 0) out[v] = Math.max(out[v], (S[n * EVERY] - P[v * 3]) * N[v * 3] + (S[n * EVERY + 1] - P[v * 3 + 1]) * N[v * 3 + 1] + (S[n * EVERY + 2] - P[v * 3 + 2]) * N[v * 3 + 2]); })));
    // Evened out, never to less than there is, or a gap between two points would let the shoe through.
    for (let t = 0; t < 3; t++) { const sum = new Float32Array(count), n = new Uint8Array(count); for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = tris[i + k], b = tris[i + ((k + 1) % 3)]; sum[a] += out[b]; n[a]++; } for (let v = 0; v < count; v++) if (n[v]) out[v] = Math.max(out[v], sum[v] / n[v]); }
    for (const s of this.shod) s.spare?.(P, N, out);
    return out.map((d) => (d > 0.001 ? d + 0.0035 : 0)); // and room for laces, which are finer than the cloth's own points
  }
  sendBody() {
    this.stale = false;
    this.figure.tick(); // so that what is shown is the body as it is now
    const { positions, posed, shown, shownNormals, joints, top, angle } = this.body, a = positions.slice(), b = shown.slice(), c = shownNormals.slice(), bent = this.figure.poser.on;
    let solid = null; if (this.low && this.shod?.length) { const d = (this.pads ||= this.pad()); solid = shown.slice(); for (let v = 0; v < d.length; v++) if (d[v]) for (let k = 0; k < 3; k++) solid[v * 3 + k] += shownNormals[v * 3 + k] * d[v]; }
    const gate = solid && this.gate();
    this.send({ type: 'body', gate, positions: a, posed: b, normals: c, joints, top, angle, bent, stood: bent ? posed.slice() : null, solid, floor: solid ? -this.deep() : 0 }, [a.buffer, b.buffer, c.buffer]);
    this.still = false;
  }

  /** What cloth has to go down behind: the tongue of his high-tops, with skinny jeans. */
  gate() { for (const s of this.shod || []) { const g = s.gate?.(); if (g) return g; } return null; }

  /** How far below her feet the floor is, with shoes on. */
  deep() { return Math.max(0, ...(this.shod || []).map((s) => s.lift)); }

  /** Make what is worn match the look. */
  apply(clothes = this.wanted) {
    if (!clothes) return;
    this.wanted = clothes; const low = CLOTH.some((k) => clothes[k] && CATALOG[k].feet); if (low !== Boolean(this.low)) { this.low = low; this.stale = true; }
    if (this.stale) this.sendBody();
    for (const slot of CLOTH) {
      const it = clothes[slot], def = CATALOG[slot];
      if (!it) { this.drop(slot); continue; }
      const key = JSON.stringify([it.length, it.fit, def.feet && this.shoes]);
      const fresh = this.ask[slot]?.key !== key;
      if (fresh) this.ask[slot] = { key };
      this.ask[slot].item = it;
      if (fresh) this.order(slot);
      if (this.worn[slot]) this.paint(slot);
    }
    this.stage.invalidate();
  }

  /** How high her foot is, with what is on it, at every centimetre from 10 behind the middle of her to 25 in front. */
  tops() {
    const { posed: P, normals: N, count } = this.body, d = this.shod?.length ? (this.pads ||= this.pad()) : null, out = new Float32Array(36);
    for (let v = 0; v < count; v++) { const y = P[v * 3 + 1]; if (y > 0.16) continue; const s = d ? d[v] : 0, i = Math.round((P[v * 3 + 2] + N[v * 3 + 2] * s) * 100) + 10; if (i >= 0 && i < 36) out[i] = Math.max(out[i], y + N[v * 3 + 1] * s); }
    return out;
  }

  /** Have it cut. Only one at a time, or a quick drag of a slider leaves a queue of them to wait for: the latest is asked for when the last is done. */
  order(slot) {
    if (this.cutting[slot]) return;
    const { key, item: it } = this.ask[slot], def = CATALOG[slot]; this.cutting[slot] = true;
    this.send({ type: 'dress', id: slot, key, kind: slot, opts: { length: it.length, fit: it.fit, lift: def.feet ? this.deep() : 0, ...(def.feet && this.gate()?.cut), tops: def.feet && this.tops() }, layer: def.layer, fabric: def.fabric });
    this.still = false; this.settle = Math.max(this.settle, 1);
  }

  drop(slot) {
    if (this.ask[slot]) { this.send({ type: 'undress', id: slot }); this.still = false; }
    delete this.ask[slot];
    const w = this.worn[slot];
    if (!w) return;
    this.bin(w); delete this.worn[slot];
    this.onworn?.();
  }

  bin({ mesh, cord, more }) {
    this.group.remove(mesh); more?.bin();
    for (const q of [mesh, cord?.mesh, cord?.shadow].filter(Boolean)) { q.geometry.dispose(); q.material.dispose(); }
  }

  cut(m) {
    delete this.cutting[m.id];
    if (!this.ask[m.id]) return; // changed their mind already
    if (this.ask[m.id].key !== m.key) this.order(m.id); // worn meanwhile, so that it follows the slider
    const old = this.worn[m.id], sm = new Smoother(m.index, m.rest.length / 3), g = new THREE.BufferGeometry(), N = sm.count;
    const info = new Float32Array(m.edge.length * 4); m.edge.forEach((v, i) => info.set([m.round ? m.round[i * 2] : v, m.round ? m.round[i * 2 + 1] : 0, m.head[i], m.tail[i]], i * 4));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRest', new THREE.BufferAttribute(sm.run(m.rest, new Float32Array(N * 3)), 3));
    g.setAttribute('aLay', new THREE.BufferAttribute(sm.run(m.lay, new Float32Array(N * 4), 4), 4));
    g.setAttribute('aInfo', new THREE.BufferAttribute(sm.run(info, new Float32Array(N * 4), 4), 4));
    g.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(N), 1));
    g.setIndex(new THREE.BufferAttribute(sm.index, 1));
    const mesh = new THREE.Mesh(g, clothMaterial(m));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.slot = m.id;
    mesh.customDepthMaterial = tuckedDepth(); mesh.customDepthMaterial.side = THREE.DoubleSide;
    if (old) this.bin(old);
    this.group.add(mesh);
    this.worn[m.id] = { mesh, smoother: sm, key: m.key, cord: m.id === 'shorts' ? drawcord(m, g, sm.skin) : null, more: CATALOG[m.id].hood ? new Fittings(this.figure, m, g, sm.skin) : CATALOG[m.id].torn ? new Shreds(m, g, sm.skin) : null };
    const { cord } = this.worn[m.id]; if (cord) mesh.add(cord.shadow, cord.mesh); const { more } = this.worn[m.id]; if (more) mesh.add(...more.meshes);
    this.move(m.id, m.x); this.paint(m.id);
    this.still = false;
    this.onworn?.();
  }

  tuck({ skin, cloth }) {
    this.figure.setTuck(skin);
    for (const id in cloth) {
      const w = this.worn[id];
      if (!w || w.smoother.n !== cloth[id].length) continue;
      const a = w.mesh.geometry.getAttribute('aTuck'); w.smoother.run(cloth[id], a.array, 1); a.needsUpdate = true;
    }
  }

  move(slot, x) {
    const w = this.worn[slot], p = w.mesh.geometry.getAttribute('position'), n = w.mesh.geometry.getAttribute('normal');
    w.x = x;
    const { ease } = CATALOG[slot]; w.smoother.run(ease ? w.smoother.ease(x, ease) : x, p.array); vertexNormals(p.array, w.smoother.skin, n.array); w.smoother.turn(p.array, n.array, CATALOG[slot].thick);
    p.needsUpdate = n.needsUpdate = true; w.mesh.geometry.boundingSphere = null;
    w.cord?.fit(p.array, n.array); w.more?.fit(p.array, n.array, x);
  }

  paint(slot) {
    const { item } = this.ask[slot], { mesh, cord, more } = this.worn[slot];
    dye(mesh.material, item.color); if (cord) dye(cord.mesh.material, item.color, 0.35); more?.paint(item);
    this.stage.invalidate();
  }

  frame({ cloth, still, ms, ran, settling }) {
    this.busy = false; this.still = still; this.ms = ran ? ms / ran : this.ms;
    for (const c of cloth) if (this.worn[c.id]?.key === c.key) this.move(c.id, c.x);
    if (cloth.length) this.stage.invalidate();
    if (settling) this.onsettled?.();
  }

  /** Called every animation frame. */
  tick(dt, spin) {
    for (const k in this.worn) this.worn[k].more?.tick();
    // The turntable can start and stop dead. Cloth feels that over a moment, not as a blow.
    const was = this.felt || 0, most = 20 * Math.min(dt, 0.05);
    this.felt = was + Math.max(-most, Math.min(most, Math.max(-8, Math.min(8, spin)) - was));
    const turn = (this.felt - was) / Math.max(dt, 0.004); spin = this.felt;
    if (this.stale && !this.busy) this.sendBody();
    this.lag = Math.min(this.lag + dt, 0.05);
    if (this.busy || (this.still && Math.abs(spin) < 0.01 && Math.abs(turn) < 0.05)) return;
    const steps = Math.floor(this.lag * 60 + 0.01);
    if (!steps) return;
    this.lag -= steps / 60;
    this.busy = true;
    this.send({ type: 'tick', steps, spin, turn, heading: this.stage.turntable.rotation.y, settling: false });
  }
  /** Skip ahead, for opening a saved look with its clothes already hanging. */
  advance(steps) { this.busy = true; this.send({ type: 'tick', steps, spin: 0, turn: 0, settling: true }); return new Promise((r) => { this.onsettled = () => { this.onsettled = null; r(); }; }); }

  air(gust, angle) { this.send({ type: 'air', gust, angle }); this.still = false; }
  grab(slot, at) { this.send({ type: 'grab', id: slot, at }); this.still = false; }
  drag(at) { this.send({ type: 'drag', at }); this.still = false; }
  release() { this.send({ type: 'release' }); this.still = false; }
}
