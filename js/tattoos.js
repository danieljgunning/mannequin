// Tattoos. A design is laid on the skin by walking outwards from one point and
// unrolling the surface as it goes, so artwork wraps round an arm the way a
// stencil would instead of being projected flat. Each tattoo shares the body's
// own vertices, so it stretches with the skin when the sliders move.
import * as THREE from 'three';
import { flashArt, textArt, imageArt, ART } from './flash.js';
import { sinkBehindCloth, tuck } from './skin.js';

const V = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const flat = (v, n) => { const d = dot(v, n); return [v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d]; };

/** Whether there is ink at or close to a spot of the artwork (0 to 1 across, and up). */
function where(canvas) {
  const n = 40, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, n, n);
  const a = g.getImageData(0, 0, n, n).data;
  return (x, y) => { const i = Math.floor(x * n), j = Math.floor((1 - y) * n); for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, n - 1); q++) for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, n - 1); p++) if (a[(q * n + p) * 4 + 3] > 12) return true; return false; };
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) {
    let i = this.k.length;
    this.k.push(k); this.v.push(v);
    while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; }
    this.k[i] = k; this.v[i] = v;
  }
  pop() {
    const out = this.v[0], k = this.k.pop(), v = this.v.pop(), n = this.k.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; }
      this.k[i] = k; this.v[i] = v;
    }
    return out;
  }
  get size() { return this.k.length; }
}

export class Tattoos {
  constructor(man) {
    this.man = man;
    this.items = new Map();
    this.group = new THREE.Group();
    man.group.add(this.group);
    const n = man.rest.length / 3;
    this.dist = new Float64Array(n);
    this.uv = new Float64Array(n * 2);
    this.frame = new Float64Array(n * 3);
    this.stamp = new Int32Array(n);
    this.done = new Int32Array(n);
    this.pass = 0;
    this.buildFrame();
  }

  neighbours() {
    if (this.adj) return this.adj;
    const idx = this.man.mesh.geometry.index.array, n = this.man.rest.length / 3;
    const start = new Uint32Array(n + 1);
    for (const v of idx) start[v + 1] += 2;
    for (let i = 0; i < n; i++) start[i + 1] += start[i];
    const fill = start.slice(), list = new Uint32Array(idx.length * 2), tri = new Uint32Array(idx.length * 2);
    for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = idx[i + k];
      for (const b of [idx[i + ((k + 1) % 3)], idx[i + ((k + 2) % 3)]]) { tri[fill[a]] = i; list[fill[a]++] = b; }
    }
    return (this.adj = { start, list, tri });
  }

  /** Across and up on the skin at a point, seen from outside. */
  axes(v) {
    const n = V(this.man.restNormals, v);
    let up = flat([0, 1, 0], n);
    if (Math.hypot(...up) < 0.25) up = flat([0, 0, n[1] > 0 ? -1 : 1], n); // tops of shoulders and feet
    up = unit(up);
    return [cross(up, n), up];
  }

  /** Unroll the skin around `seed` out to `radius`; returns the vertices reached. */
  unroll(seed, at, radius) {
    const P = this.man.rest, N = this.man.restNormals, { start, list } = this.neighbours();
    const { dist, uv, frame, stamp, done } = this, pass = ++this.pass, heap = new Heap();
    const [right, up] = this.axes(seed), off = V(P, seed).map((v, k) => v - at[k]);
    dist[seed] = 0; stamp[seed] = pass;
    uv[seed * 2] = dot(off, right); uv[seed * 2 + 1] = dot(off, up);
    frame.set(right, seed * 3);
    heap.push(0, seed);
    const reached = [];

    while (heap.size) {
      const v = heap.pop();
      if (done[v] === pass) continue;
      const pv = V(P, v), nv = V(N, v);
      if (v !== seed) {
        // Average what every settled neighbour thinks this point's position is.
        let u0 = 0, u1 = 0, w = 0, f = [0, 0, 0];
        for (let i = start[v]; i < start[v + 1]; i++) {
          const q = list[i];
          if (done[q] !== pass) continue;
          const nq = V(N, q), tx = V(frame, q), ty = cross(nq, tx);
          const e = [pv[0] - P[q * 3], pv[1] - P[q * 3 + 1], pv[2] - P[q * 3 + 2]], l = Math.hypot(...e) || 1e-9;
          const t = flat(e, nq), tl = Math.hypot(...t) || 1e-9, k = 1 / l;
          u0 += k * (uv[q * 2] + (dot(t, tx) * l) / tl); u1 += k * (uv[q * 2 + 1] + (dot(t, ty) * l) / tl);
          w += k; f = [f[0] + tx[0] * k, f[1] + tx[1] * k, f[2] + tx[2] * k];
        }
        uv[v * 2] = u0 / w; uv[v * 2 + 1] = u1 / w;
        frame.set(unit(flat(f, nv)), v * 3);
      }
      done[v] = pass;
      reached.push(v);
      for (let i = start[v]; i < start[v + 1]; i++) {
        const q = list[i];
        if (done[q] === pass) continue;
        const d = dist[v] + Math.hypot(P[q * 3] - pv[0], P[q * 3 + 1] - pv[1], P[q * 3 + 2] - pv[2]);
        if (d > radius) continue;
        if (stamp[q] !== pass || d < dist[q]) { dist[q] = d; stamp[q] = pass; heap.push(d, q); }
      }
    }
    return reached;
  }

  nearest(p) {
    const P = this.man.rest;
    let best = 0, bd = 1e9;
    for (let i = 0; i < P.length; i += 3) {
      const d = (P[i] - p[0]) ** 2 + (P[i + 1] - p[1]) ** 2 + (P[i + 2] - p[2]) ** 2;
      if (d < bd) { bd = d; best = i / 3; }
    }
    return best;
  }

  async art(source) {
    if (source.type === 'text') return textArt(source.text, source.font);
    if (source.type === 'image') return imageArt(source.data, source.stencil);
    return flashArt(source.id);
  }

  /** Create or refresh the mesh for one tattoo. */
  async sync(t) {
    let it = this.items.get(t.id);
    if (!it) {
      const g = new THREE.BufferGeometry(), body = this.man.mesh.geometry;
      g.setAttribute('position', body.getAttribute('position'));
      g.setAttribute('normal', body.getAttribute('normal'));
      g.setAttribute('aTuck', body.getAttribute('aTuck'));
      const n = this.man.rest.length / 3;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      const map = new THREE.CanvasTexture(document.createElement('canvas'));
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      const m = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      m.onBeforeCompile = (s) => {
        tuck(s); sinkBehindCloth(s);
        // Outside the artwork there is no ink. Line art takes the ink colour; photographs keep their own greys.
        s.uniforms.uInk = m.userData.ink;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uInk;')
          .replace('#include <map_fragment>', `vec4 ink = texture2D(map, vMapUv);
          vec2 b = step(vec2(0.), vMapUv) * step(vMapUv, vec2(1.));
          diffuseColor.rgb = mix(ink.rgb, diffuseColor.rgb, uInk);
          diffuseColor.a *= ink.a * b.x * b.y;`);
      };
      m.userData.ink = { value: 1 };
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true; mesh.frustumCulled = false;
      this.group.add(mesh);
      it = { mesh, artKey: '', layKey: '' };
      this.items.set(t.id, it);
    }
    it.data = t;
    this.lay(t, it);
    const m = it.mesh.material;
    m.color.set(t.ink); m.opacity = t.opacity;
    m.userData.ink.value = t.source.type === 'image' && !t.source.stencil ? 0 : 1;
    const key = JSON.stringify(t.source);
    if (key !== it.artKey) {
      it.artKey = key;
      const canvas = await this.art(t.source);
      if (it.artKey !== key || !this.items.has(t.id)) return;
      it.ink = where(canvas);
      m.map.dispose(); m.map.image = canvas; m.map.needsUpdate = true;
    }
    this.man.stage.invalidate();
  }

  lay(t, it) {
    const key = [t.at, t.size, t.rot, t.flip].join();
    if (key === it.layKey) return;
    it.layKey = key;
    // Sizes are real centimetres on the body as it stands now.
    const half = t.size / 200 / this.man.scale;
    const seed = this.nearest(t.at);
    this.unroll(seed, t.at, half * 1.5 + 0.012);
    const { uv, done, pass } = this, P = this.man.rest, out = it.mesh.geometry.getAttribute('uv');
    const c = Math.cos(t.rot), s = Math.sin(t.rot), k = 0.5 / half, idx = this.man.mesh.geometry.index.array;
    const { start, tri } = this.neighbours(), used = new Set(), list = [];
    const place = (v) => {
      const a = uv[v * 2], b = uv[v * 2 + 1];
      let x = (a * c + b * s) * k; const y = (-a * s + b * c) * k;
      if (t.flip) x = -x;
      out.array[v * 2] = x + 0.5; out.array[v * 2 + 1] = y + 0.5;
    };
    const ok = (a, b) => Math.hypot(uv[a * 2] - uv[b * 2], uv[a * 2 + 1] - uv[b * 2 + 1]) < 1.9 * Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) + 0.002;
    const reached = [];
    for (let v = 0; v < done.length; v++) if (done[v] === pass) { reached.push(v); place(v); }
    for (const v of reached) for (let i = start[v]; i < start[v + 1]; i++) {
      const q = tri[i];
      if (used.has(q)) continue;
      used.add(q);
      const [a, b, d] = [idx[q], idx[q + 1], idx[q + 2]];
      if (done[a] !== pass || done[b] !== pass || done[d] !== pass) continue;
      // Where a design meets itself round the back of a limb, stop.
      if (ok(a, b) && ok(b, d) && ok(d, a)) list.push(a, b, d);
    }
    out.needsUpdate = true;
    it.mesh.geometry.setIndex(list);
    it.tris = list;
    if (this.selected === t.id) this.select(t.id);
  }

  remove(id) {
    const it = this.items.get(id);
    if (!it) return;
    this.group.remove(it.mesh);
    // These belong to the body, so detach before disposing.
    for (const k of ['position', 'normal', 'aTuck']) it.mesh.geometry.deleteAttribute(k);
    it.mesh.geometry.dispose(); it.mesh.material.map.dispose(); it.mesh.material.dispose();
    this.items.delete(id);
    if (this.selected === id) this.select(null);
    this.man.stage.invalidate();
  }

  order(list) {
    list.forEach((t, i) => { const it = this.items.get(t.id); if (it) it.mesh.renderOrder = 3 + i; });
  }

  buildFrame() {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.strokeStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'square';
    for (const [x, y, a, b] of [[8, 8, 1, 1], [504, 8, -1, 1], [8, 504, 1, -1], [504, 504, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 64, y); g.lineTo(x, y); g.lineTo(x, y + b * 64); g.stroke(); }
    g.lineWidth = 3; g.setLineDash([10, 14]); g.strokeRect(8, 8, 496, 496);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    this.outline = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.outline.material.onBeforeCompile = (q) => {
      tuck(q); sinkBehindCloth(q);
      q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (any(lessThan(vMapUv, vec2(0.))) || any(greaterThan(vMapUv, vec2(1.)))) discard;');
    };
    this.outline.renderOrder = 60; this.outline.visible = false; this.outline.frustumCulled = false;
    this.group.add(this.outline);
  }

  select(id) {
    this.selected = id;
    const it = this.items.get(id);
    if (it) this.outline.geometry = it.mesh.geometry;
    this.outline.visible = Boolean(it) && this.editing;
    this.man.stage.invalidate();
  }

  setEditing(v) { this.editing = v; this.select(this.selected ?? null); }

  /** Which tattoo is at this spot on the body, topmost first. Large ones overlap, so one with ink just there comes before one without. */
  hit(face, bary, list) {
    let near = null;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = this.items.get(list[i].id);
      if (!it?.tris) continue;
      const u = it.mesh.geometry.getAttribute('uv').array;
      const t = it.tris;
      for (let q = 0; q < t.length; q += 3) {
        if (!(t[q] === face[0] && t[q + 1] === face[1] && t[q + 2] === face[2]) &&
            !(t[q] === face[1] && t[q + 1] === face[2] && t[q + 2] === face[0]) &&
            !(t[q] === face[2] && t[q + 1] === face[0] && t[q + 2] === face[1])) continue;
        const at = (k) => u[face[0] * 2 + k] * bary[0] + u[face[1] * 2 + k] * bary[1] + u[face[2] * 2 + k] * bary[2];
        const x = at(0), y = at(1);
        if (x > 0 && x < 1 && y > 0 && y < 1) { if (!it.ink || it.ink(x, y)) return list[i]; near ||= list[i]; }
        break;
      }
    }
    return near;
  }
}
export { ART };
