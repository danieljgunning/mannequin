// What her silk dress has besides its cloth: two thin straps, from the points of the neckline over her shoulders to the low back.
import { dye } from './skin.js';
import * as THREE from 'three';
import { Surface, Trim, gloom } from './cords.js';

const N = 34, WIDE = 0.0026, DEEP = 0.0012;

export class Straps {
  constructor(figure, { marks, skin }, g) {
    const { body } = figure, rest = new Surface(g.getAttribute('aRest').array, skin), her = new Surface(body.posed, body.index), { strap, peak, ridge, back } = marks; this.body = body;
    const runs = [1, -1].map((s) => {
      // On the cloth at both ends, and on her skin between them, found from outside all the way round from front to back.
      const sewn = (face, x, from, to) => { for (let y = from; y > to; y -= 0.001) { const m = rest.meets([x * s, y, 0.6 * face], [0, 0, -face]); if (m && m.p[2] * face > -0.02) return [0.012, 0.0045].map((d) => ({ ...(rest.meets([x * s, m.p[1] - d, 0.6 * face], [0, 0, -face]) || m), lift: -0.0016, cloth: true, held: true })); } return []; };
      const front = sewn(1, strap - 0.003, peak + 0.01, peak - 0.04), rear = sewn(-1, 0.066, peak, back - 0.02), skin_ = [];
      const a0 = 0.06, last = rear[1]?.p || [0, peak - 0.1, -0.1], a1 = Math.PI + Math.atan2(peak - last[1], ridge - last[2]) - 0.03;
      for (let k = 0; k <= N; k++) {
        const a = a0 + (a1 - a0) * (k / N), t = k / N, x = s * (t < 0.45 ? strap + 0.004 * t / 0.45 : strap + 0.004 - (strap + 0.004 - 0.066) * ((t - 0.45) / 0.55)), d = [0, Math.sin(a), Math.cos(a)], m = her.meets([x, peak + d[1] * 0.4, ridge + d[2] * 0.4], [0, -d[1], -d[2]], 0.42);
        if (m) skin_.push({ ...m, lift: DEEP + 0.0006 });
      }
      return { spots: [...front, ...skin_, ...rear.reverse()], wide: WIDE, deep: DEEP, taut: 14, bare: true };
    });
    // Only the few points they lie on are looked at, whether of the cloth or of her.
    this.from = []; for (const r of runs) for (const q of r.spots) { this.from.push(...q.i.map((v) => (q.cloth ? v : -1 - v))); const n = this.from.length; q.i = [n - 3, n - 2, n - 1]; }
    this.P = new Float32Array(this.from.length * 3); this.N = new Float32Array(this.from.length * 3);
    this.trim = new Trim(runs, new THREE.MeshPhysicalMaterial({ roughness: 0.36, sheen: 0.35, sheenRoughness: 0.35 }), gloom()); this.trim.shadow.visible = false; this.trim.mesh.castShadow = true; this.meshes = [this.trim.shadow, this.trim.mesh];
  }
  fit(P, N) {
    const { shown, shownNormals, posed, normals } = this.body, S = shown || posed, T = shownNormals || normals;
    this.from.forEach((v, k) => { const [p, n, i] = v < 0 ? [S, T, -1 - v] : [P, N, v]; for (let a = 0; a < 3; a++) { this.P[k * 3 + a] = p[i * 3 + a]; this.N[k * 3 + a] = n[i * 3 + a]; } });
    this.trim.fit(this.P, this.N);
  }
  paint({ color }) { dye(this.trim.mesh.material, color); }
  /** Under a hoodie they aren't seen, but where they are pulled straight across a hollow they would come through. */
  hide(on) { this.trim.mesh.visible = !on; }
  tick() {}
  bin() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } }
}
