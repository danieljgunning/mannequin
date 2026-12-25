// Cords, bows and rings laid over the skin or over cloth, and finding the places for them.
import * as THREE from 'three';

const SIDES = 10;
const v = () => new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TALL = 220, WIDE = 60, row = (y) => clamp(Math.floor(y * 100), 0, TALL - 1), column = (x) => clamp(Math.floor(x * 50) + WIDE / 2, 0, WIDE - 1);

/** A surface that can be asked where a line meets it. */
export class Surface {
  // The triangles are sorted into a grid, a centimetre high and two across, so a line need only be tried against those it could meet.
  constructor(P, I) {
    this.P = P; this.I = I; const n = I.length / 3, box = new Uint8Array(n * 4), start = (this.start = new Uint32Array(TALL * WIDE + 1));
    for (let t = 0; t < n; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      box[t * 4] = row(Math.min(P[a + 1], P[b + 1], P[c + 1])); box[t * 4 + 1] = row(Math.max(P[a + 1], P[b + 1], P[c + 1])); box[t * 4 + 2] = column(Math.min(P[a], P[b], P[c])); box[t * 4 + 3] = column(Math.max(P[a], P[b], P[c]));
    }
    const each = (f) => { for (let t = 0; t < n; t++) for (let l = box[t * 4]; l <= box[t * 4 + 1]; l++) for (let q = box[t * 4 + 2]; q <= box[t * 4 + 3]; q++) f(l * WIDE + q, t * 3); };
    each((c) => { start[c + 1]++; }); for (let c = 0; c < TALL * WIDE; c++) start[c + 1] += start[c];
    const at = start.slice(), list = (this.list = new Uint32Array(start[TALL * WIDE])); each((c, t) => { list[at[c]++] = t; });
  }
  /** The place a line meets first within `reach`, or the last one: the three points round it, and their shares. */
  meets(o, d, reach = 0.6, last = false) {
    const { P: rest, I } = this, { start, list } = this, end = o[1] + d[1] * reach, side = o[0] + d[0] * reach, from = row(Math.min(o[1], end)), to = row(Math.max(o[1], end)), left = column(Math.min(o[0], side)), right = column(Math.max(o[0], side)); let best = null, far = last ? 0 : reach;
    for (let l = from; l <= to; l++) for (let g = start[l * WIDE + left], stop = start[l * WIDE + right + 1]; g < stop; g++) { const t = list[g];
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const e0 = rest[b] - rest[a], e1 = rest[b + 1] - rest[a + 1], e2 = rest[b + 2] - rest[a + 2], f0 = rest[c] - rest[a], f1 = rest[c + 1] - rest[a + 1], f2 = rest[c + 2] - rest[a + 2];
      const px = d[1] * f2 - d[2] * f1, py = d[2] * f0 - d[0] * f2, pz = d[0] * f1 - d[1] * f0, det = e0 * px + e1 * py + e2 * pz;
      if (Math.abs(det) < 1e-12) continue;
      const s0 = o[0] - rest[a], s1 = o[1] - rest[a + 1], s2 = o[2] - rest[a + 2], u = (s0 * px + s1 * py + s2 * pz) / det;
      if (u < -1e-6 || u > 1.000001) continue;
      const qx = s1 * e2 - s2 * e1, qy = s2 * e0 - s0 * e2, qz = s0 * e1 - s1 * e0, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < -1e-6 || u + v > 1.000001) continue;
      const k = (f0 * qx + f1 * qy + f2 * qz) / det;
      if (last ? k > far && k < reach : k > 0 && k < far) { far = k; best = { i: [I[t], I[t + 1], I[t + 2]], w: [1 - u - v, u, v], p: [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k] }; }
    }
    return best;
  }
}

/** Narrow pieces laid along a surface: cords, bows, rings. Each is a line of places on it, with a height
 *  above, drawn as a rounded strip. `gloom` shades what lies beneath. */
export class Trim {
  constructor(runs, material, gloom) {
    this.runs = runs;
    let n = 0, m = 0; const idx = [], dark = [], si = [], twist = [], ACROSS5 = [0, 0.32, 0.5, 0.32, 0];
    for (const r of runs) {
      r.at = n; r.under = m;
      for (let i = 0; i < r.spots.length - 1; i++) for (let k = 0; k < SIDES; k++) { const a = n + i * SIDES + k, b = n + i * SIDES + (k + 1) % SIDES; idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
      n += r.spots.length * SIDES;
      // Round the cord and along it, for a pattern of twisted strands, and whether this is a bead.
      let run = 0; r.spots.forEach((s, i) => { const q = r.spots[i - 1]?.p; if (q) run += Math.hypot(s.p[0] - q[0], s.p[1] - q[1], s.p[2] - q[2]); for (let k = 0; k < SIDES; k++) { const a = (k / SIDES) * Math.PI * 2; twist.push(Math.cos(a), Math.sin(a), run, clamp(((s.fat ?? 1) - 1) * 4, 0, 1)); } });
      if (r.hang || r.bare) continue;
      for (let i = 0; i < r.spots.length; i++) for (let k = 0; k < 5; k++) { dark.push(0, 0, 0, ACROSS5[k]); if (k < 4 && i < r.spots.length - 1) { const a = m + i * 5 + k; si.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } }
      m += r.spots.length * 5;
    }
    const g = (this.geometry = new THREE.BufferGeometry()), sg = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTwist', new THREE.BufferAttribute(Float32Array.from(twist), 4)); g.setIndex(idx);
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(dark), 4)); sg.setIndex(si);
    this.mesh = new THREE.Mesh(g, material); this.mesh.renderOrder = 41; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.shadow = new THREE.Mesh(sg, gloom); this.shadow.renderOrder = 38; this.shadow.frustumCulled = false;
  }
  /** The place on the surface that each point, and each of its shadow, belongs to. */
  owners() { const cloth = [], shade = []; for (const r of this.runs) for (const s of r.spots) { for (let k = 0; k < SIDES; k++) cloth.push(s); if (!r.hang && !r.bare) for (let k = 0; k < 5; k++) shade.push(s); } return { cloth, shade }; }
  /** Lay it on the surface as it is now: its points, which way they face, and any lift the cloth has there. */
  fit(P, N, L) {
    for (const r of this.runs) {
      const base = [], up = [], line = [], last = r.spots.length - 1;
      for (const s of r.spots) {
        const p = v(), n = v();
        s.i.forEach((i, k) => { const w = s.w[k]; n.x += N[i * 3] * w; n.y += N[i * 3 + 1] * w; n.z += N[i * 3 + 2] * w; });
        n.normalize();
        s.i.forEach((i, k) => { const w = s.w[k]; p.x += P[i * 3] * w; p.y += P[i * 3 + 1] * w; p.z += P[i * 3 + 2] * w; if (L && !r.taut) p.addScaledVector(n, L[i] * w); });
        base.push(p); up.push(n); line.push(p.clone().addScaledVector(n, s.lift));
      }
      this.tighten(r, base, up, line);
      if (r.round) { line[0].lerp(line[1], 0.8); line[last].lerp(line[last - 1], 0.8); }
      // Loose ends drop straight down, and rest on what is beneath only where it stands further out. 1 is in front, -1 behind.
      if (r.hang) for (let i = 1; i <= last; i++) line[i].z = r.hang * Math.max(line[i].z * r.hang, line[i - 1].z * r.hang - (r.sink ?? 0.0004));
      this.draw(r, base, up, line);
    }
    this.fresh();
  }
  /** Once the body has bent, pull the free cords straight again: skin that twists carries them along unevenly. */
  ease(P, N) {
    const pos = this.geometry.attributes.position.array;
    for (const r of this.runs) {
      if (!r.taut || r.level) continue;
      const base = [], up = [], line = [];
      r.spots.forEach((s, i) => {
        const p = v(), n = v(), c = v();
        s.i.forEach((a, k) => { const w = s.w[k]; p.x += P[a * 3] * w; p.y += P[a * 3 + 1] * w; p.z += P[a * 3 + 2] * w; n.x += N[a * 3] * w; n.y += N[a * 3 + 1] * w; n.z += N[a * 3 + 2] * w; });
        for (let k = 0; k < SIDES; k++) { const o = (r.at + i * SIDES + k) * 3; c.x += pos[o] / SIDES; c.y += pos[o + 1] / SIDES; c.z += pos[o + 2] / SIDES; }
        base.push(p); up.push(n.normalize()); line.push(c);
      });
      this.tighten(r, base, up, line); this.draw(r, base, up, line);
    }
    this.fresh();
  }
  /** Pulled tight, a cord bridges the hollows instead of following them. */
  tighten(r, base, up, line) {
    const last = line.length - 1;
    for (let t = 0; t < (r.taut || 0); t++) for (let i = 1; i < last; i++) {
      if (r.spots[i].held) continue; // inside a hem, which it may not leave
      line[i].lerp(v().addVectors(line[i - 1], line[i + 1]).multiplyScalar(0.5), 0.9);
      // One threaded through cloth keeps its height, or it would slide down off a slope that faces the floor.
      const u = up[i], flat = r.level ? Math.max(0.2, u.x * u.x + u.z * u.z) : 1; if (r.level) line[i].y = base[i].y + u.y * r.spots[i].lift;
      const h = v().subVectors(line[i], base[i]).dot(u), more = (r.spots[i].lift - h) / flat;
      if (more > 0) { line[i].x += u.x * more; line[i].z += u.z * more; if (!r.level) line[i].y += u.y * more; }
    }
    for (let t = 0; t < (r.taut ? 4 : 0); t++) for (let i = 1; i < last; i++) if (!r.spots[i].held) line[i].lerp(v().addVectors(line[i - 1], line[i + 1]).multiplyScalar(0.5), 0.6);
  }
  /** The rounded strip along a line, and the shade beneath it. */
  draw(r, base, up, line) {
    const pos = this.geometry.attributes.position, nor = this.geometry.attributes.normal, sh = this.shadow.geometry.attributes.position, last = line.length - 1;
    for (let i = 0; i <= last; i++) {
      const along = v().subVectors(line[r.closed && i === last ? 1 : Math.min(last, i + 1)], line[r.closed && !i ? last - 1 : Math.max(0, i - 1)]).normalize();
      const across = v().crossVectors(along, up[i]).normalize(), out = v().crossVectors(across, along);
      const fat = (q) => r.spots[q].fat ?? 1, end = r.round && (i === 0 || i === last) ? 0.05 : fat(i), lo = Math.max(0, i - 1), hi = Math.min(last, i + 1), slope = ((fat(lo) - fat(hi)) * r.wide) / (line[lo].distanceTo(line[hi]) || 1); // a bead is `fat` times as thick, and rounds off
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), o = r.at + i * SIDES + k, q = line[i].clone().addScaledVector(across, c * r.wide * end).addScaledVector(out, s * r.deep * end);
        pos.setXYZ(o, q.x, q.y, q.z);
        q.set(0, 0, 0).addScaledVector(across, c / r.wide).addScaledVector(out, s / r.deep).normalize(); if (slope) q.addScaledVector(along, clamp(slope, -3, 3)).normalize();
        nor.setXYZ(o, q.x, q.y, q.z);
      }
      const off = v().subVectors(line[i], base[i]), high = off.dot(up[i]), gap = high + 4 * Math.sqrt(Math.max(0, off.lengthSq() - high * high)); // none where the cord has been pulled aside
      if (!r.hang && !r.bare) for (let k = 0; k < 5; k++) { const q = base[i].clone().addScaledVector(up[i], 0.0003).addScaledVector(across, (k - 2) * 0.0020 * clamp(1.6 - gap / 0.003, 0, 1)); sh.setXYZ(r.under + i * 5 + k, q.x, q.y, q.z); }
    }
  }
  fresh() { for (const a of [this.geometry.attributes.position, this.geometry.attributes.normal, this.shadow.geometry.attributes.position]) a.needsUpdate = true; }
}

/** A line through some points, each `[across, up, height above the surface]`, handed to `seek` to find its place. */
export const along = (pts, n, seek) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => ({ ...seek(p.x, p.y), lift: p.z })).filter((s) => s.i);
/** Soft shading beneath an edge or a cord, dark by how opaque each point is. */
export const gloom = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
