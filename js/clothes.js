// Clothes on the page side: what can be worn, how fabric looks, and the link to
// the background thread that cuts and moves the cloth.
import * as THREE from 'three';
import { Between } from './between.js';
import { dye, tuckedDepth } from './skin.js';
import { ROUND } from './figure.js';
import { BAND, clothMaterial, tinted } from './tailoring.js';
import { bleached, crested, sprayed } from './fabric.js';
import { Surface, Trim, along, gloom } from './cords.js';
import { Fittings } from './hoodie.js';
import { Shreds } from './shreds.js';
import { RECIPES } from './recipes.js';
import { SKATES } from './skates.js';
import { TANKS } from './tank.js';
import { SHIRTS } from './shirt-ways.js';
import { Shirting } from './shirt.js';
import { WAYS } from './cap.js';
import { Straps } from './slip.js';
import { Cutoffs } from './cutoffs.js';

// What can be worn, and whose it is. The bikini is drawn by bikini.js; the rest is simulated cloth, where
// `layer` decides what sits on top of what. `first` is what each starts out in, `alone` can't be worn with
// anything else, and `free` goes with everything, even those. One piece for the `legs` takes the place of another, and so does one `top`, and `feet`
// is for what reaches down to them, and so has to hang over her shoes.
// `ways` are the only colourways something comes in, if it can't be dyed any colour.
// What `opens` has buttons that undo and sleeves that roll up.
// `section` is the heading it hangs under, if not with the rest of the rail. One `shoe` takes the place of another.
export const CATALOG = {
  bikini: { name: 'Bikini', his: false, first: true, alone: true, color: '#0a7f55' },
  tank: { name: 'Tank top', his: false, top: true, color: TANKS.Plum.color, ways: TANKS, cloth: true, layer: 0.5, length: 0.60, fit: 0.10, thick: 0.0012, fabric: 'rib', ease: 3 }, // over a waistband, under a hoodie. The drawing on it is by bleach.js
  tube: { name: 'Boob tube', his: false, top: true, color: '#7db4dc', cloth: true, layer: 0, length: 0.35, fit: 0.20, thick: 0.0014, fabric: 'rib' },
  skirt: { name: 'Skirt', his: false, color: '#7db4dc', legs: true, cloth: true, layer: 0, length: 0.30, fit: 0.50, thick: 0.0012, fabric: 'crepe' },
  slip: { name: 'Silk dress', his: false, top: true, legs: true, color: '#141414', feet: true, cloth: true, layer: 0, length: 0.80, fit: 0.25, thick: 0.0009, fabric: 'silk', ease: 5 }, // its straps are by slip.js
  denims: RECIPES.denims.item,
  shreds: RECIPES.shreds.item,
  cutoffs: RECIPES.cutoffs.item,
  boots: { name: 'Watchman boots', section: 'Footwear', shoe: true, his: false, free: true, color: '#5f5b5c' }, // solid, drawn by boots.js
  loafers: { name: 'Penny loafers', section: 'Footwear', shoe: true, his: false, free: true, color: '#141414' }, // by loafers.js
  runners: { name: 'Retro runners', section: 'Footwear', shoe: true, his: false, free: true, color: '#1d5a45' }, // by runners.js. The colour is for the trim
  zips: { name: 'Zip trainers', section: 'Footwear', shoe: true, his: false, free: true, color: '#141414' }, // by zips.js
  socks: { name: 'Frilled socks', section: 'Footwear', his: false, free: true, color: '#e9dfca' }, // by socks.js
  mask: { name: 'Ski mask', section: 'Headwear', his: false, free: true, head: true, color: '#141414' }, // by mask.js
  cap: { name: 'Tie-dye cap', section: 'Headwear', his: false, free: true, head: true, color: WAYS.Ultraviolet.color, ways: WAYS }, // by cap.js
  shorts: { name: 'Shorts', his: true, first: true, color: '#141414', cloth: true, layer: 0, length: 0.32, fit: 0.45, thick: 0.0013, fabric: 'cotton' },
  jeans: RECIPES.jeans.item,
  skinny: RECIPES.skinny.item,
  shirt: { name: 'Crest shirt', his: true, free: true, opens: true, color: SHIRTS.Storm.color, ways: SHIRTS, cloth: true, layer: 1, length: 0.50, fit: 0.45, thick: 0.0013, fabric: 'cotton', ease: 4 }, // the design on it is by crest.js, and its collar, buttons and rolled sleeves by shirt.js
  sprayed: { name: 'Airbrushed hoodie', his: true, free: true, hood: true, color: '#474a55', cloth: true, layer: 1, length: 0.60, fit: 0.60, thick: 0.0032, fabric: 'fleece', ease: 4 }, // the colour is the cloth's. The paint on it is by spray.js
  crop: { name: 'Cropped hoodie', his: false, free: true, hood: true, color: '#e4a3c2', cloth: true, layer: 1, length: 0.55, fit: 0.50, thick: 0.0032, fabric: 'fleece', ease: 4 },
  hoodie: { name: 'Hoodie', his: true, free: true, hood: true, color: '#e4a3c2', cloth: true, layer: 1, length: 0.45, fit: 0.60, thick: 0.0032, fabric: 'fleece', ease: 4 },
  hightops: { name: 'Arch high-tops', section: 'Footwear', shoe: true, his: true, free: true, color: '#c4101f' }, // by hightops.js. The colour is for the leather
  skates: { name: 'Puffy skate shoes', section: 'Footwear', shoe: true, his: true, free: true, color: SKATES['Hot pink'].color, ways: SKATES }, // by skates.js
  balaclava: { name: 'Ski mask', section: 'Headwear', his: true, free: true, head: true, color: '#141414' }, // the same, on him
  dadcap: { name: 'Tie-dye cap', section: 'Headwear', his: true, free: true, head: true, color: WAYS.Ultraviolet.color, ways: WAYS }, // and so is this
};
for (const k in RECIPES) CATALOG[k] ||= RECIPES[k].item;
const CLOTH = Object.keys(CATALOG).filter((k) => CATALOG[k].cloth);

/** The cord that draws the waistband in: out through two eyelets, tied in a bow, with its ends hanging. */
function drawcord({ marks, skin }, g) {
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

/** The thread that cuts the cloth and moves it. */
export const clothWorker = () => new Worker(new URL('./cloth/worker.js', import.meta.url), { type: 'module' });

export class Wardrobe {
  constructor(stage, figure, worker) {
    const { body } = figure;
    this.stage = stage; this.body = body; this.figure = figure; this.worn = {}; this.ask = {}; this.cutting = {}; this.warmed = new Set(); this.leaving = []; // what has been taken off but is still seen, until what takes its place is there
    this.group = new THREE.Group(); figure.group.add(this.group); this.between = new Between(figure.group);
    this.worker = worker;
    this.worker.onmessage = (e) => this[e.data.type](e.data);
    this.worker.onerror = (e) => { console.error('Cloth worker:', e.message, e.filename, e.lineno); this.onfail?.(); };
    this.send({ type: 'init', index: body.index, arm: body.arm });
    this.busy = 0; this.still = true; this.lag = 0; this.done = [];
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
    const { posed: P, normals: N, index: I, count } = this.body, out = new Float32Array(count), some = (S) => 3 * Math.max(7, Math.round(S.length / 18000)); // a few thousand spots on each part are plenty
    if (!this.shod?.length) { for (let v = 0; v < count; v++) out[v] = 0.0035 * Math.min(1, Math.max(0, (0.065 - P[v * 3 + 1]) / 0.03)); return out; } // bare toes are smaller than the spaces between the cloth's points, and would come through
    // Which skin each spot on a shoe is nearest to stays much the same as her shape changes, so that is only looked for once.
    this.lies ||= (() => {
      // The skin sorted into boxes of 3 cm: the last point in each, and before each point another one in the same box.
      const C = 0.03, W = 40, last = new Int32Array(W ** 3).fill(-1), before = new Int32Array(count), box = (x, k) => Math.min(W - 2, Math.max(1, Math.floor(x / C) + (k === 1 ? 4 : 20))), low = (v) => P[v * 3 + 1] < 0.36, tris = [];
      for (let v = 0; v < count; v++) if (low(v)) { const k = (box(P[v * 3], 0) * W + box(P[v * 3 + 1], 1)) * W + box(P[v * 3 + 2], 2); before[v] = last[k]; last[k] = v; }
      for (let i = 0; i < I.length; i += 3) if (low(I[i])) tris.push(I[i], I[i + 1], I[i + 2]);
      // Its own box first, then the ones round it, leaving out any that are further off than what has been found.
      const near = [0, -1, 1], find = (x, y, z) => {
        const k = (box(x, 0) * W + box(y, 1)) * W + box(z, 2), fx = x / C - Math.floor(x / C), fy = y / C - Math.floor(y / C), fz = z / C - Math.floor(z / C); let best = 0.0025, at = -1;
        for (const a of near) { const da = a ? (a < 0 ? fx : 1 - fx) * C : 0; for (const b of near) { const db = b ? (b < 0 ? fy : 1 - fy) * C : 0; for (const c of near) {
          const dc = c ? (c < 0 ? fz : 1 - fz) * C : 0; if (da * da + db * db + dc * dc >= best) continue;
          for (let v = last[k + (a * W + b) * W + c]; v >= 0; v = before[v]) { const dx = P[v * 3] - x, dy = P[v * 3 + 1] - y, dz = P[v * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; at = v; } }
        } } }
        return at;
      };
      const to = this.shod.map((s) => s.outside().map((S) => { const by = some(S); return Int32Array.from({ length: Math.ceil(S.length / by) }, (_, n) => find(S[n * by], S[n * by + 1], S[n * by + 2])); }));
      return { to, tris };
    })();
    const { to, tris } = this.lies;
    this.shod.forEach((s, i) => s.outside().forEach((S, j) => { const by = some(S); to[i][j].forEach((v, n) => { const o = n * by, q = v * 3; if (v >= 0) out[v] = Math.max(out[v], (S[o] - P[q]) * N[q] + (S[o + 1] - P[q + 1]) * N[q + 1] + (S[o + 2] - P[q + 2]) * N[q + 2]); }); }));
    // Evened out, never to less than there is, or a gap between two points would let the shoe through.
    for (let t = 0; t < 3; t++) { const sum = new Float32Array(count), n = new Uint8Array(count); for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) { const a = tris[i + k], b = tris[i + ((k + 1) % 3)]; sum[a] += out[b]; n[a]++; } for (let v = 0; v < count; v++) if (n[v]) out[v] = Math.max(out[v], sum[v] / n[v]); }
    for (const s of this.shod) s.spare?.(P, N, out);
    return out.map((d) => (d > 0.001 ? d + 0.0035 : 0)); // and room for laces, which are finer than the cloth's own points
  }
  sendBody(fresh = false) {
    this.stale = false;
    if (!fresh) this.figure.tick(); // so that what is shown is the body as it is now
    const { positions, posed, shown, shownNormals, joints, top, angle, shaped } = this.body, a = shaped === this.told ? null : positions.slice(), b = shown.slice(), c = shownNormals.slice(), bent = this.figure.poser.on;
    let solid = null; if (this.low) { const d = (this.pads ||= this.pad()); solid = shown.slice(); for (let v = 0; v < d.length; v++) if (d[v]) for (let k = 0; k < 3; k++) solid[v * 3 + k] += shownNormals[v * 3 + k] * d[v]; }
    const gate = solid && this.gate();
    this.send({ type: 'body', gate, positions: a, posed: b, normals: c, joints, top, angle, bent, stood: bent ? posed.slice() : null, solid, floor: solid ? -this.deep() : 0 }, [a, b, c].filter(Boolean).map((l) => l.buffer));
    this.still = false; this.told = shaped; // if only the pose has changed, the rest needn't be measured again
  }

  /** What cloth has to go down behind: the tongue of his high-tops, with skinny jeans. */
  gate() { for (const s of this.shod || []) { const g = s.gate?.(); if (g) return g; } return null; }

  /** How wide a leg has to be to go down over the shoes, for those that are far broader than his foot. */
  broad() { return Math.max(0, ...(this.shod || []).map((s) => s.broad || 0)); }

  /** How far below her feet the floor is, with shoes on. */
  deep() { return Math.max(0, ...(this.shod || []).map((s) => s.lift)); }

  /** Make what is worn match the look. */
  apply(clothes = this.wanted) {
    if (!clothes) return;
    this.wanted = clothes; const low = CLOTH.some((k) => clothes[k] && CATALOG[k].feet); if (low !== Boolean(this.low)) { this.low = low; this.stale = true; }
    if (this.stale) this.sendBody();
    for (const slot of CLOTH) if (!clothes[slot]) this.drop(slot);
    for (const slot of CLOTH) {
      const it = clothes[slot], def = CATALOG[slot]; if (!it) continue;
      const key = JSON.stringify([it.length, it.fit, def.feet && this.shoes, ...(def.opens ? [it.open, it.rolled] : [])]);
      const fresh = this.ask[slot]?.key !== key;
      if (fresh) this.ask[slot] = { key };
      this.ask[slot].item = it;
      if (fresh) this.order(slot);
      if (this.worn[slot]) this.paint(slot);
    }
    const { cord } = this.worn.shorts || {}; if (cord) cord.mesh.visible = cord.shadow.visible = !this.hooded; // or its ends come through
    this.worn.slip?.more.hide(this.hooded);
    if (!this.coming() || this.leaving.some((w) => CLOTH.every((k) => !clothes[k] || CATALOG[k].his !== CATALOG[w.mesh.userData.slot].his))) this.clear(); // hers don't stay on him
    this.stage.invalidate();
  }
  /** Whether something asked for isn't there yet. */
  coming() { return CLOTH.some((k) => this.ask[k] && !this.worn[k]); }
  /** Whether there is a hoodie or a buttoned shirt over the rest. */
  get hooded() { return CLOTH.some((k) => this.ask[k] && (CATALOG[k].hood || (CATALOG[k].opens && !this.ask[k].item?.open))); }
  clear() { for (const w of this.leaving.splice(0)) this.bin(w); if (this.tucked) { this.figure.setTuck(this.tucked); this.tucked = null; } this.stage.invalidate(); }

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
    this.send({ type: 'dress', id: slot, key, kind: slot, opts: { length: it.length, fit: it.fit, ...(def.opens && { open: it.open, rolled: it.rolled }), lift: def.feet ? this.deep() : 0, ...(def.feet && this.broad() && { broad: this.broad() }), ...(def.feet && this.gate()?.cut), tops: def.feet && this.tops() }, layer: def.layer, fabric: def.fabric, ease: def.ease, thick: def.thick });
    this.still = false;
  }

  drop(slot) {
    if (this.ask[slot]) { this.send({ type: 'undress', id: slot }); this.still = false; }
    delete this.ask[slot];
    const w = this.worn[slot];
    if (!w) return;
    this.leaving.push(w); delete this.worn[slot];
    this.onworn?.();
  }

  /** Take it off and clear it away. If another cut of it is taking its place that waits until the new one has been drawn, or the
   *  graphics card would throw out what it has made up for the cloth and start again. */
  bin({ mesh, cord, more }, cut) {
    const clear = () => { more?.bin(); for (const q of [mesh, cord?.mesh, cord?.shadow].filter(Boolean)) { q.geometry.dispose(); q.material.dispose(); q.customDepthMaterial?.dispose(); } };
    this.group.remove(mesh); if (cut) this.stage.prepare(this.group).then(clear); else clear();
  }

  cut(m) {
    delete this.cutting[m.id];
    if (!this.ask[m.id]) return; // changed their mind already
    if (this.ask[m.id].key !== m.key) this.order(m.id); // worn meanwhile, so that it follows the slider
    const old = this.worn[m.id], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRest', new THREE.BufferAttribute(m.aRest, 3)); g.setAttribute('aLay', new THREE.BufferAttribute(m.aLay, 4)); g.setAttribute('aInfo', new THREE.BufferAttribute(m.aInfo, 4));
    g.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(m.p.length / 3), 1)); g.setIndex(new THREE.BufferAttribute(m.index, 1));
    const mesh = new THREE.Mesh(g, clothMaterial(m));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.slot = m.id;
    mesh.customDepthMaterial = tuckedDepth(); mesh.customDepthMaterial.side = THREE.DoubleSide;
    if (old) this.bin(old, true);
    this.group.add(mesh);
    this.worn[m.id] = { mesh, key: m.key, cord: m.id === 'shorts' ? drawcord(m, g) : null, more: CATALOG[m.id].hood ? new Fittings(this.figure, m, g) : CATALOG[m.id].opens ? new Shirting(m, g) : CATALOG[m.id].torn ? new Shreds(m, g) : CATALOG[m.id].studded ? new Cutoffs(m, g, mesh.material) : m.marks.slip ? new Straps(this.figure, m, g) : null };
    const { cord } = this.worn[m.id]; if (cord) mesh.add(cord.shadow, cord.mesh); const { more } = this.worn[m.id]; if (more) mesh.add(...more.meshes);
    if (cord) cord.mesh.visible = cord.shadow.visible = !this.hooded; if (m.id === 'slip') more.hide(this.hooded);
    this.move(m); this.paint(m.id);
    if (this.leaving.length && !this.coming()) this.stage.prepare(this.group).then(() => { if (!this.coming()) this.clear(); });
    this.still = false;
    this.onworn?.(); this.oncut?.();
  }

  tuck({ skin, cloth }) {
    if (this.leaving.length) this.tucked = skin; else this.figure.setTuck(skin);
    for (const id in cloth) {
      const w = this.worn[id];
      const a = w?.mesh.geometry.getAttribute('aTuck'); if (a?.array.length !== cloth[id].length) continue;
      a.array.set(cloth[id]); a.needsUpdate = true; const { position, normal } = w.mesh.geometry.attributes; w.more?.press?.(position.array, normal.array);
    }
  }

  /** Show it as the worker has worked it out. What was shown before goes back there to be filled again. */
  move({ id, x, p, normals }) {
    const { mesh, cord, more } = this.worn[id], { position, normal } = mesh.geometry.attributes;
    if (position.array !== p) { this.done.push(position.array, normal.array); position.array = p; normal.array = normals; }
    position.needsUpdate = normal.needsUpdate = true; mesh.geometry.boundingSphere = ROUND;
    cord?.fit(p, normals); more?.fit(p, normals, x);
  }

  paint(slot) {
    const { item } = this.ask[slot], { mesh, cord, more } = this.worn[slot];
    dye(mesh.material, item.color); tinted(mesh.material, item.color); if (cord) dye(cord.mesh.material, item.color, 0.35); more?.paint(item);
    this.stage.invalidate();
  }

  frame({ cloth, still, settling }) {
    this.busy = Math.max(0, this.busy - 1); this.sent = 0; this.still = still;
    for (const c of cloth) if (this.worn[c.id]?.key === c.key) this.move(c);
    if (cloth.length) { this.between.come(performance.now(), still); this.stage.invalidate(); }
    if (settling) this.onsettled();
  }

  /** Whether a body has gone to be dressed whose clothes aren't back yet. Showing it now would leave them behind. */
  late() { return !this.between.on && this.busy && this.sent && !this.sewing && performance.now() - this.sent < 1000; }
  /** Whether something is being cut, which takes a while, so that nothing else should wait for it. */
  get sewing() { return Object.keys(this.cutting).length > 0; }

  /** Called after every picture. */
  tick(dt, spin) {
    for (const k in this.worn) this.worn[k].more?.tick();
    // The turntable can start and stop dead. Cloth feels that over a moment, not as a blow.
    const was = this.felt || 0, most = 20 * Math.min(dt, 0.05);
    this.felt = was + Math.max(-most, Math.min(most, Math.max(-8, Math.min(8, spin)) - was));
    const turn = (this.felt - was) / Math.max(dt, 0.004); spin = this.felt;
    this.lag = Math.min(this.lag + dt, 0.07);
    // The body goes into a pose no faster than its clothes can follow.
    const { figure } = this, dressed = Object.keys(this.worn).length > 0, moving = this.stale || figure.move || figure.stale; if (dressed && !this.sewing && moving && (this.busy || this.lag * 60 < 0.99)) return;
    if (figure.move) this.reshape(); this.sent = 0; const go = () => this.go(spin, turn, moving, dressed);
    if (this.gate()) { figure.tick(); go(); } else figure.tick(go); // the clothes can be worked out while the page sees to the rest of her
  }
  go(spin, turn, moving, dressed) {
    if (this.stale && !this.busy) { this.sendBody(true); if (dressed) this.sent = performance.now(); }
    if (this.busy > (moving || this.sewing ? 0 : 1) || (this.still && Math.abs(spin) < 0.01 && Math.abs(turn) < 0.05)) return;
    const steps = Math.floor(this.lag * 60 + 0.01);
    if (!steps) return;
    this.lag -= steps / 60;
    this.busy++; // on a slow device one more is asked for while the last is on its way, so that it never has to wait for the next
    this.send({ type: 'tick', steps, spin, turn, heading: this.stage.turntable.rotation.y, settling: false, done: this.done }, this.done.map((a) => a.buffer)); this.done = [];
  }
  /** Once all that is asked for has been cut and has hung for a moment, for opening a look with its clothes already on. */
  async dressed() {
    while (this.coming()) await new Promise((r) => { this.oncut = r; });
    if (Object.keys(this.worn).length) await new Promise((r) => { this.onsettled = r; this.busy++; this.send({ type: 'tick', steps: 90, spin: 0, turn: 0, settling: true }); });
  }

  /** Have the graphics card get everything on the rail ready, one after another and out of sight, so that it can be put on at once. What is
   *  made for this is kept, or the card would throw it out again each time something is taken off. */
  async warm(his) {
    if (!this.stage.renderer.extensions.has('KHR_parallel_shader_compile')) return; // it would hold up the page
    if (his) { sprayed(); crested(); } else bleached(); // which take a while to paint
    for (const id of [...CLOTH.filter((k) => CATALOG[k].his === his), 'hood', ...(his ? ['sprayedhood'] : [])]) {
      if (this.warmed.has(id)) continue; this.warmed.add(id);
      const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3));
      const m = new THREE.Mesh(g, clothMaterial({ id })); if (id.endsWith('hood')) m.material.side = THREE.FrontSide; m.receiveShadow = true; await this.stage.prepare(m);
    }
  }

  air(gust, angle) { this.send({ type: 'air', gust, angle }); this.still = false; }
  grab(slot, at) { this.send({ type: 'grab', id: slot, at }); this.still = false; }
  drag(at) { this.send({ type: 'drag', at }); this.still = false; }
  release() { this.send({ type: 'release' }); this.still = false; }
}
