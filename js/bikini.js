// Her bikini: two small triangles threaded on a cord, tied behind the neck and the back, and a brief held
// by a cord over each hip. Every piece is cut from the body's own
// surface and carried out from it, so it fits exactly and follows every slider. Nothing here is simulated.
import * as THREE from 'three';
import { ACROSS, fabric } from './fabric.js';
import { Surface, Trim, along, gloom } from './cords.js';
import { dye } from './skin.js';
import { vertexNormals } from './body.js';

const THICK = 0.0013, CORD = 0.0019, HEM = 0.0052;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const vec = (p) => new THREE.Vector3(...p);

/** Where things are on a body, for the pattern to be drawn from. */
function marks(P, arm, J) {
  const S = J['l-shoulder'], hip = J['l-upper-leg'], z = (S[2] + hip[2]) / 2 + 0.012;
  let bust = [0, 0, -9];
  for (let i = 0; i < P.length; i += 3) if (Math.abs(arm[i / 3]) < 0.2 && P[i + 1] < S[1] - 0.05 && P[i + 1] > S[1] - 0.2 && P[i + 2] > bust[2]) bust = [Math.abs(P[i]), P[i + 1], P[i + 2]];
  let wide = 0; for (let i = 0; i < P.length; i += 3) if (!arm[i / 3] && Math.abs(P[i + 1] - J.crotch[1] - 0.09) < 0.012) wide = Math.max(wide, Math.abs(P[i]));
  return { wide, unit: 1, bust: bust[1], under: bust[1] - 0.080, chest: z, crotch: J.crotch[1], hip: hip[2], shoulder: S[1], neck: J.neck };
}

// The pattern, on the rest body: how far inside a piece a spot lies, in metres. Below zero is bare.
const FRONT = { x: 0.084, y: 0.120 }, BACK = { x: 0.050, y: 0.158 }, HIP = 0.186; // the cord runs high over the hip, clear of the seat
/** A cup, laid round the breast: half its width at the cord, how far its point leans in to the neck, how tall it is over
 *  the curve from the cord to the point, how much lower it hangs in the middle, where it goes round underneath, how far
 *  round to the outer side of the breast it sits, and how far its cord is lifted off the underside.
 *  These are real sizes. The bikini never grows or shrinks: a fuller body shows more round it, and is pressed in by it. */
const CUP = { half: 0.052, lean: 0.018, tall: 0.168, dip: 0.010, out: 0.020, up: 0.008 };
/** How far to the side of the middle of the cup a spot lies, going round its curve. A breast faces a little outwards, and
 *  so does this. The skin falls away beneath and above, which is allowed for, or a cup would be pinched in at the cord and lose its
 *  point. */
const ROUND = 0.080, across = (m, x, y, z) => {
  const a = Math.abs(x) - m.mid[0], b = z - m.mid[1] + (y < m.bust ? m.fall * Math.min(1.2, (m.bust - y) / m.deep) ** 2 : m.back * Math.min(1.2, (y - m.bust) / m.high) ** 2);
  return ROUND * mix(1, m.curve, clamp(1 - (m.bust - y) / m.deep, 0, 1)) * Math.atan2(a * m.face[1] - b * m.face[0], ROUND + a * m.face[0] + b * m.face[1]) - CUP.out * m.unit;
};
const hem = (m, s) => m.under - CUP.dip * m.unit * Math.max(0, 1 - (s / (CUP.half * m.unit)) ** 2) ** 1.5;
const cup = (m) => Object.assign((x, y, z) => {
  const s = across(m, x, y, z), low = hem(m, s) - 0.0035, peak = m.bust + m.high, t = clamp((y - low - 0.007) / (peak - low - 0.007), 0, 1);
  // Square at the ends where the cord runs through, then both sides are hollowed a little on the way up.
  const wide = mix(CUP.half * m.unit, 0.0022, t ** 0.88), at = -CUP.lean * m.unit * t;
  return Math.min(wide - Math.abs(s - at), y - low, peak - y);
}, {
  thin: (x, y) => y > m.bust + m.high - 0.028, // where it is narrower than the skin's own triangles
  // Sunray pleats, opening like a fan from the point: which pleat a spot is in, and how wide they are there against the hem.
  fold: (x, y, z) => { const s = across(m, x, y, z), low = hem(m, s) - 0.0035, t = clamp((y - low - 0.007) / (m.bust + m.high - low - 0.007), 0, 1), wide = mix(1, 0.05, t ** 0.88); return [((s + CUP.lean * m.unit * t) / (CUP.half * m.unit * wide)) * PLEATS, wide]; },
});
const PLEATS = 5; // on each side of the middle of a cup
const brief = (m) => Object.assign((x, y, z) => {
  x = Math.abs(x) / m.unit; const h = (y - m.crotch) / m.unit, behind = ramp(m.hip + 0.03, m.hip - 0.035, z);
  const front = () => {
    const top = 0.080 + (FRONT.y - 0.080) * Math.min(1.2, x / FRONT.x) ** 1.35, wide = 0.0118 + (FRONT.x - 0.0118) * clamp((h + 0.004) / (FRONT.y - 0.005), 0, 1.1) ** 1.02;
    return Math.min(top - h, (wide - x) * 0.80, FRONT.x - 0.001 - x);
  };
  const back = () => {
    const top = BACK.y - 0.007 * (1 - Math.min(1, x / BACK.x)) ** 1.5, wide = 0.0072 + (BACK.x - 0.0072) * clamp((h - 0.018) / (BACK.y - 0.021), 0, 1.1) ** 2.9;
    return Math.min(top - h, (wide - x) * 0.85);
  };
  // Beneath, the front narrows into the back.
  if (h < 0.02) return Math.min(mix(front(), back(), behind), h + 0.011 - 0.7 * Math.max(0, x - 0.004)); // rounded off, so it stops short of full thighs
  return z > m.hip ? front() : back();
}, {
  // Draped from hip to hip: each fold runs beside the top edge, and they melt away on the way down.
  fold: (x, y, z) => {
    x = Math.abs(x) / m.unit; const h = (y - m.crotch) / m.unit, front = z > m.hip, top = front ? 0.080 + (FRONT.y - 0.080) * Math.min(1.2, x / FRONT.x) ** 1.35 : BACK.y - 0.007 * (1 - Math.min(1, x / BACK.x)) ** 1.5;
    return [(top - h) / (front ? 0.0082 : 0.0088) + 0.35, 0.9 * ramp(0.018, 0.060, h)];
  },
});

/** One cut piece: the body's triangles inside a pattern, made finer, trimmed exactly along the outline and
 *  given a rolled edge. Each point remembers its three skin points, so it can be laid on any body. */
class Piece {
  constructor(bikini, pattern, rise, material, kind) {
    const { figure, shape: rest, normals: RN } = bikini, { body } = figure, I = bikini.near;
    this.bikini = bikini; this.pattern = pattern;
    const spots = [], points = new Map(), mids = new Map(), cuts = new Map(), at0 = new Float32Array(body.count).fill(NaN), pair = (a, b) => a * 4194304 + b;
    const inside = (i) => (Number.isNaN(at0[i]) ? (at0[i] = pattern(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2])) : at0[i]);
    const place = (i, w) => [0, 1, 2].map((a) => rest[i[0] * 3 + a] * w[0] + rest[i[1] * 3 + a] * w[1] + rest[i[2] * 3 + a] * w[2]);
    const spot = (keys, key, i, w) => { if (!keys.has(key)) { const p = place(i, w); keys.set(key, spots.push({ i, w, p, f: pattern(...p) }) - 1); } return keys.get(key); };
    const between = (a, b, t, keys) => {
      const had = keys.get(pair(a, b)); if (had !== undefined) return had;
      const A = spots[a], B = spots[b], e = [], add = (i, w) => { if (w < 1e-7) return; for (const q of e) if (q[0] === i) { q[1] += w; return; } e.push([i, w]); };
      for (let k = 0; k < 3; k++) { add(A.i[k], A.w[k] * (1 - t)); add(B.i[k], B.w[k] * t); }
      e.sort((p, q) => q[1] - p[1]); if (e.length > 3) e.length = 3; while (e.length < 3) e.push([e[0][0], 0]);
      const sum = e[0][1] + e[1][1] + e[2][1]; return spot(keys, pair(a, b), [e[0][0], e[1][0], e[2][0]], [e[0][1] / sum, e[1][1] / sum, e[2][1] / sum]);
    };
    const tris = [], cut = (a, b) => { // where the outline crosses an edge
      const p = Math.min(a, b), q = Math.max(a, b), had = cuts.get(pair(p, q)); if (had !== undefined) return had; let lo = 0, hi = 1; const A = spots[p], B = spots[q], up = A.f < 0;
      for (let k = 0; k < 7; k++) { const t = (lo + hi) / 2, f = pattern(mix(A.p[0], B.p[0], t), mix(A.p[1], B.p[1], t), mix(A.p[2], B.p[2], t)); if (f < 0 === up) lo = t; else hi = t; }
      return between(p, q, (lo + hi) / 2, cuts);
    };
    const halve = (a, b) => between(Math.min(a, b), Math.max(a, b), 0.5, mids);
    for (let t = 0; t < I.length; t += 3) {
      if (Math.max(inside(I[t]), inside(I[t + 1]), inside(I[t + 2])) < (pattern.thin ? -0.030 : -0.012) || Math.abs(body.arm[I[t]]) > 0.5) continue;
      const v = [I[t], I[t + 1], I[t + 2]].map((i) => spot(points, i, [i, i, i], [1, 0, 0]));
      const [a, b, c] = v, d = halve(a, b), e = halve(b, c), f = halve(c, a); let bits = [[a, d, f], [d, b, e], [f, e, c], [d, e, f]];
      // Finer still at a narrow point, edge by edge so that neighbours always agree.
      if (pattern.thin) for (let k = 0; k < 2; k++) bits = bits.flatMap((T) => {
        const M = T.map((p, n) => { const q = T[(n + 1) % 3]; return pattern.thin(...spots[p].p) && pattern.thin(...spots[q].p) ? halve(p, q) : -1; }), many = M.filter((q) => q >= 0).length;
        if (!many) return [T]; if (many === 3) return [[T[0], M[0], M[2]], [M[0], T[1], M[1]], [M[2], M[1], T[2]], M];
        const o = many === 1 ? M.findIndex((q) => q >= 0) : (M.indexOf(-1) + 1) % 3, [p, q, r] = [T[o], T[(o + 1) % 3], T[(o + 2) % 3]], x = M[o], y = M[(o + 1) % 3];
        return many === 1 ? [[p, x, r], [x, q, r]] : [[x, q, y], [p, x, y], [p, y, r]];
      });
      for (const T of bits) {
        const poly = [];
        for (let k = 0; k < 3; k++) { const p = T[k], q = T[(k + 1) % 3], P = spots[p].f >= 0, Q = spots[q].f >= 0; if (P) poly.push(p); if (P !== Q) poly.push(cut(p, q)); }
        for (let k = 1; k < poly.length - 1; k++) if (poly[0] !== poly[k] && poly[k] !== poly[k + 1] && poly[0] !== poly[k + 1]) tris.push(poly[0], poly[k], poly[k + 1]);
      }
    }
    // Only the points in use, then the outline as directed edges.
    const map = new Map(), used = (this.spots = []), idx = tris.map((s) => { if (!map.has(s)) map.set(s, used.push(spots[s]) - 1); return map.get(s); }), n = (this.n = used.length), seen = new Set(), next = new Map(), prev = new Map();
    for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) seen.add(idx[t + k] * n + idx[t + (k + 1) % 3]);
    for (const e of seen) { const a = Math.floor(e / n), b = e % n; if (!seen.has(b * n + a)) { next.set(a, b); prev.set(b, a); } }
    this.skin = Uint32Array.from(idx);
    this.rim = [...next.keys()].map((v) => ({ v, a: prev.get(v) ?? v, b: next.get(v) }));
    // True distance to the outline over the cloth, for the hem and the shading.
    const E = new Float64Array(this.rim.length * 7);
    this.rim.forEach(({ v, b }, i) => { const p = used[v].p, q = used[b].p, x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2]; E.set([p[0], p[1], p[2], x, y, z, 1 / (x * x + y * y + z * z || 1e-12)], i * 7); });
    const far = ([x, y, z]) => {
      let best = 0.0025; // five centimetres is as far as it matters
      for (let i = 0; i < E.length; i += 7) { const b = y - E[i + 1], off = Math.abs(b) - 0.012; if (off > 0 && off * off > best) continue; const a = x - E[i], c = z - E[i + 2], t = clamp((a * E[i + 3] + b * E[i + 4] + c * E[i + 5]) * E[i + 6], 0, 1), u = a - E[i + 3] * t, v = b - E[i + 4] * t, w = c - E[i + 5] * t, d = u * u + v * v + w * w; if (d < best) best = d; }
      return Math.sqrt(best);
    };
    const onRim = new Set(next.keys());
    // The edge: out over the fold, then in underneath it.
    const RINGS = (this.rings = [[0.78, 0.00055], [0.38, 0.0007], [-0.25, 0.0002]]), R = this.rim.length, N = (this.count = n + R * RINGS.length), at = new Map(this.rim.map((r, i) => [r.v, i])), side = [];
    this.on = this.rim.map((r) => at.get(r.b)); this.back = this.rim.map((r) => at.get(r.a) ?? at.get(r.v));
    const ring = (v, k) => (k < 0 ? v : n + k * R + at.get(v));
    for (const { v, b } of this.rim) for (let k = 0; k < RINGS.length; k++) side.push(ring(v, k - 1), ring(v, k), ring(b, k - 1), ring(b, k - 1), ring(v, k), ring(b, k));
    const g = (this.geometry = new THREE.BufferGeometry()), R3 = new Float32Array(N * 3), RN3 = new Float32Array(N * 3), D = new Float32Array(N), F2 = new Float32Array(N * 2);
    const put = (o, s, d) => { R3.set(s.p, o * 3); const q = [0, 0, 0]; s.i.forEach((i, k) => { for (let a = 0; a < 3; a++) q[a] += RN[i * 3 + a] * s.w[k]; }); RN3.set(q, o * 3); D[o] = d; F2.set((s.fold ||= pattern.fold(...s.p)), o * 2); };
    used.forEach((s, i) => { s.d = onRim.has(i) ? 0 : s.f > 0.018 ? s.f : far(s.p); // well inside, near enough will do
      s.h = THICK + (rise ? rise(...s.p, s.f) : 0); put(i, s, s.d); });
    this.rim.forEach(({ v }, i) => RINGS.forEach((_, k) => put(n + k * R + i, used[v], -0.0004 * (k + 1))));
    for (const [k, a, w] of [['aRest', R3, 3], ['aRestNormal', RN3, 3], ['aIn', D, 1], ['aFold', F2, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, w));
    for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(Uint32Array.from([...idx, ...side]), 1));
    this.mesh = new THREE.Mesh(g, material); this.kind = kind;
    this.mesh.renderOrder = 40; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    // A soft shadow on the skin just outside the edge.
    const S = this.rim.length, wide = [-0.0012, 0.0009, 0.0032, 0.0070], dark = [0.55, 0.5, 0.16, 0], sg = new THREE.BufferGeometry(), sc = new Float32Array(S * 4 * 4), si = [];
    this.shade = { wide, place: new Float32Array(S * 4 * 3) };
    this.rim.forEach(({ v, b }, i) => { for (let k = 0; k < 4; k++) { sc[(k * S + i) * 4 + 3] = dark[k]; if (k < 3) { const j = at.get(b); si.push(k * S + i, (k + 1) * S + i, k * S + j, k * S + j, (k + 1) * S + i, (k + 1) * S + j); } } });
    sg.setAttribute('position', new THREE.BufferAttribute(this.shade.place, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 4)); sg.setIndex(si);
    this.shadow = new THREE.Mesh(sg, bikini.gloom); this.shadow.renderOrder = 38; this.shadow.frustumCulled = false;
  }
  /** The place on the skin that each point of the cloth, and of its shadow, belongs to. */
  owners() { const rim = this.rim.map(({ v }) => this.spots[v]); return { cloth: [...this.spots, ...this.rings.flatMap(() => rim)], shade: this.shade.wide.flatMap(() => rim) }; }
  fit(P, N, L) {
    const g = this.geometry.attributes, pos = g.position.array, nor = g.normal.array, { n, skin, rim, rings } = this, R = rim.length;
    const base = (this.base ||= new Float32Array(n * 3)), up = (this.up ||= new Float32Array(n * 3)), lift = (this.lifted ||= new Float32Array(n));
    this.spots.forEach((s, o) => {
      let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0, l = 0;
      for (let k = 0; k < 3; k++) { const i = s.i[k], w = s.w[k]; x += P[i * 3] * w; y += P[i * 3 + 1] * w; z += P[i * 3 + 2] * w; a += N[i * 3] * w; b += N[i * 3 + 1] * w; c += N[i * 3 + 2] * w; l += L[i] * w; }
      const u = Math.hypot(a, b, c) || 1, h = s.h + l; o *= 3; a /= u; b /= u; c /= u; lift[o / 3] = l;
      base[o] = x; base[o + 1] = y; base[o + 2] = z; up[o] = a; up[o + 1] = b; up[o + 2] = c; pos[o] = x + a * h; pos[o + 1] = y + b * h; pos[o + 2] = z + c * h;
      if (pos[o] * s.p[0] < 0) pos[o] = 0; // in a tight hollow the two halves meet, and never pass through each other
    });
    nor.fill(0);
    for (let t = 0; t < skin.length; t += 3) {
      const a = skin[t] * 3, b = skin[t + 1] * 3, c = skin[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const o of [a, b, c]) { nor[o] += x; nor[o + 1] += y; nor[o + 2] += z; }
    }
    // The trimmed triangles are uneven, so the light is evened out between neighbours.
    const soft = (this.soft ||= new Float32Array(n * 3));
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
      if (k === 2) break;
      soft.set(nor.subarray(0, n * 3));
      for (let t = 0; t < skin.length; t += 3) for (let e = 0; e < 3; e++) { const a = skin[t + e] * 3, b = skin[t + (e + 1) % 3] * 3; for (let q = 0; q < 3; q++) { soft[a + q] += nor[b + q] * 0.5; soft[b + q] += nor[a + q] * 0.5; } }
      nor.set(soft);
    }
    const S = this.shade, out = [];
    rim.forEach(({ v, a, b }) => { const o = v * 3, tx = base[b * 3] - base[a * 3], ty = base[b * 3 + 1] - base[a * 3 + 1], tz = base[b * 3 + 2] - base[a * 3 + 2], x = ty * up[o + 2] - tz * up[o + 1], y = tz * up[o] - tx * up[o + 2], z = tx * up[o + 1] - ty * up[o], l = Math.hypot(x, y, z) || 1; out.push([x / l, y / l, z / l]); });
    // Trimming leaves some very short edges, whose direction alone means little.
    for (let t = 0; t < 3; t++) { const was = out.map((w) => w.slice()); rim.forEach((_, i) => { const p = was[this.back[i]], q = was[this.on[i]], w = out[i]; for (let e = 0; e < 3; e++) w[e] = w[e] + p[e] + q[e]; const l = Math.hypot(...w) || 1; for (let e = 0; e < 3; e++) w[e] /= l; }); }
    rim.forEach(({ v }, i) => {
      const o = v * 3, h = this.spots[v].h, w = out[i];
      rings.forEach(([t, far], k) => { const q = (n + k * R + i) * 3, lean = [0.75, 0.05, -0.7][k], m = Math.sqrt(1 - lean * lean); for (let e = 0; e < 3; e++) { pos[q + e] = base[o + e] + up[o + e] * (lift[v] + h * t) + w[e] * far; nor[q + e] = up[o + e] * lean + w[e] * m; } });
      const fade = 1 - ramp(0.002, 0.012, lift[v]);
      S.wide.forEach((far, k) => { const q = (k * R + i) * 3; for (let e = 0; e < 3; e++) S.place[q + e] = base[o + e] + up[o + e] * 0.0004 + w[e] * far * fade; });
    });
    this.geometry.boundingSphere = null; // for finding what the pointer is over
    g.position.needsUpdate = g.normal.needsUpdate = this.shadow.geometry.attributes.position.needsUpdate = true;
  }
}

/** Liquid satin with a shimmer in it: pleated on the cups, draped on the brief, and bound with a smooth polished edge. */
function swimFabric() {
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.42, sheen: 0.3, sheenRoughness: 0.35, side: THREE.DoubleSide });
  const u = { uKnit: { value: fabric('swim') }, uAt: { value: new THREE.Vector4() }, uUnit: { value: 1 }, uCup: { value: new THREE.Vector4() }, uFall: { value: new THREE.Vector3() }, uWide: { value: 1 }, uSlack: { value: 1 }, uShot: { value: new THREE.Color() } };
  mat.userData = { at: u.uAt, unit: u.uUnit, cup: u.uCup, fall: u.uFall, wide: u.uWide, slack: u.uSlack, shot: u.uShot };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest, aRestNormal; attribute float aIn; attribute vec2 aFold; varying vec3 vRest, vFace; varying float vIn; varying vec2 vFold;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest; vFace = aRestNormal; vIn = aIn; vFold = aFold;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uKnit; uniform vec4 uAt; uniform vec4 uCup; uniform vec3 uFall; uniform float uUnit, uWide, uSlack; uniform vec3 uShot; varying vec3 vRest, vFace; varying float vIn; varying vec2 vFold;
      #define BOUND .0034
      float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
      float wave(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }
      float folds(float x) { return .65 * wave(x) + .35 * wave(x * 2.3 + 7.); }
      float bump(float x, float wide) { float t = clamp(abs(x) / wide, 0., 1.); return sqrt(1. - t * t); }
      // The knit, laid on from the front, the side or beneath, whichever faces the skin best.
      vec4 knit(vec3 r, vec3 dx, vec3 dy) {
        const float A = ${(1 / ACROSS.swim).toFixed(2)}; vec3 k = pow(abs(normalize(vFace)), vec3(6.)); k /= k.x + k.y + k.z; r *= A; dx *= A; dy *= A;
        return textureGrad(uKnit, r.xy, dx.xy, dy.xy) * k.z + textureGrad(uKnit, r.zy, dx.zy, dy.zy) * k.x + textureGrad(uKnit, r.xz, dx.xz, dy.xz) * k.y;
      }
      // Only right below the fullest part, which is all that is asked of it here.
      float across(vec3 r) {
        vec2 p = vec2(abs(r.x) - uCup.x, r.z - uCup.y + uFall.z * pow(min(1.2, max(0., uFall.x - r.y) / uFall.y), 2.));
        return ${ROUND.toFixed(3)} * atan(p.x * uCup.w - p.y * uCup.z, ${ROUND.toFixed(3)} + dot(p, uCup.zw)) - ${CUP.out.toFixed(4)} * uUnit;
      }
      /** How far a spot on a cup is above the cord. The brief is all well above. */
      float above(vec3 r) {
        if (r.y < uAt.x - .03) return 1.;
        float q = across(r) / uWide;
        return r.y - uAt.x + ${CUP.dip.toFixed(4)} * uUnit * pow(max(0., 1. - q * q), 1.5);
      }
      /** One fold after another: a long rise and a short drop, facing away from the middle. */
      float pleat(float x) { x = fract(abs(x)); return smoothstep(0., .74, x) * (1. - smoothstep(.78, 1., x)); }
      /** How high the cloth stands, in metres. */
      float relief(vec3 r, float d, vec2 f) {
        float side = r.x > 0. || r.y < uAt.x - .03 ? 0. : 40., run = dot(r, vec3(1., 1.3, .8)), h = 0., up = above(r), clear = smoothstep(.0065, .0085, up);
        // The hem is doubled over, drawn in a little where it is stitched down. The channel for the cord has its own line.
        float open = smoothstep(BOUND, BOUND + .0022, d);
        h += .00075 * clear * bump(d - BOUND * .5, BOUND * .56);
        if (r.y > uAt.x - .03) {
          // Gathered along the cord, easing out over the cup.
          float a = across(r) * 7.;
          h += .0009 * uSlack * folds(a * 30. + side) * exp(-max(up, 0.) / .010) * smoothstep(-.0045, .0015, up);
          h += (.0013 + .0005 * uSlack) * f.y * pleat(f.x) * open * smoothstep(.007, .013, up);
          h -= .0005 * bump(up - .0075, .0013);
        } else {
          // Drawn towards the cord at the hip, and to the point at the back.
          vec2 q = vec2(${FRONT.x} * uUnit - abs(r.x), uAt.z + ${FRONT.y} * uUnit - .004 - r.y); float l = length(q) * (r.z > uAt.w ? 1. : 1.4);
          h += .0009 * folds(atan(q.y, q.x) * 7. + side) * smoothstep(.002, .010, l) * exp(-l / .020);
          h += .0011 * f.y * pleat(f.x) * open * exp(-f.x * .13);
        }
        return h;
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 rx = dFdx(vRest), ry = dFdy(vRest); float w = clamp(max(length(rx), length(ry)), .00002, .01), near = 1. - smoothstep(.00012, .0006, w);
        vec4 yarn = knit(vRest, rx, ry);
        float bound = smoothstep(.0065, .0085, above(vRest)) * (1. - smoothstep(BOUND - w * .5, BOUND + .0003 + w * .5, vIn)), blur = length(vec2(dFdx(vFold.x), dFdy(vFold.x))), fine = 1. - smoothstep(.10, .42, blur); // folds too small to draw melt into a sheen
        diffuseColor.rgb *= 1. + .16 * (yarn.g - .5) * near;
        // Deeper in the folds, where less light finds its way.
        float deep = (1. - pleat(vFold.x)) * fine * vFold.y * smoothstep(BOUND, BOUND + .003, vIn) * (vRest.y > uAt.x - .03 ? smoothstep(.007, .013, above(vRest)) : exp(-vFold.x * .13));
        diffuseColor.rgb *= 1. - (vRest.y > uAt.x - .03 ? .42 : .26) * deep;
        if (!gl_FrontFacing) diffuseColor.rgb *= .6;`)
      // Light fades out as the cloth turns from it, before the edge of the shadow can cut the sheen short.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'directLight.color *= smoothstep(.02, .42, dot(nonPerturbedNormal, directLight.direction));\n\t\tRE_Direct( directLight'))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gl_FrontFacing) { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a), ix = dFdx(vIn), iy = dFdy(vIn); vec2 F = vec2(vFold.x, vFold.y * fine), fx = vec2(dFdx(vFold.x), 0.), fy = vec2(dFdy(vFold.x), 0.);
          float h = relief(vRest, vIn, F) + .00003 * near * yarn.r, hx = relief(vRest + rx, vIn + ix, F + fx) + .00003 * near * knit(vRest + rx, rx, ry).r - h, hy = relief(vRest + ry, vIn + iy, F + fy) + .00003 * near * knit(vRest + ry, rx, ry).r - h;
          normal = normalize(abs(det) * normal - sign(det) * (hx * a + hy * b)); }
        // Tiny bright threads, each lying its own way, so they catch the light one after another as she turns.
        vec3 cell = floor(vRest / .0007); float pick = hash(dot(cell, vec3(1., 57.3, 113.7)) * .013), seen = (1. - smoothstep(.0003, .0011, w)) * (1. - bound);
        normal = normalize(normal + seen * .16 * (vec3(pick, hash(pick * 91.7), hash(pick * 37.1)) - .5));
        // Shot with a second colour, which comes up where the cloth turns away.
        diffuseColor.rgb = mix(diffuseColor.rgb, uShot, .45 * pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6));
        roughnessFactor = mix(roughnessFactor + .06 * (1. - seen) + .16 * smoothstep(.04, .30, blur), .20, bound);`);
  };
  return mat;
}

/** Twisted satin rope, with smooth beads. */
function ropeSatin() {
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.30, metalness: 0.42, sheen: 0.3, sheenRoughness: 0.35, transparent: true });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTwist; varying vec4 vTwist;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTwist = aTwist;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vTwist; float strand(vec4 t) { return sqrt(abs(sin(atan(t.y, t.x) * 1.5 + t.z * 620.))) * (1. - t.w); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fine = 1. - smoothstep(.5, 1.6, fwidth(vTwist.z) * 620.); diffuseColor.rgb *= mix(1., .45 + .6 * strand(vTwist), fine * (1. - vTwist.w));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a), h = strand(vTwist);
        normal = normalize(abs(det) * normal - sign(det) * .00055 * fine * ((strand(vTwist + dFdx(vTwist)) - h) * a + (strand(vTwist + dFdy(vTwist)) - h) * b));`);
  };
  return mat;
}

export class Bikini {
  constructor(figure) {
    this.figure = figure; this.on = false; this.parts = [];
    const { body, rest } = figure, I = body.index, m = marks(rest, body.arm, figure.restJoints), near = [], all = [];
    this.first = m; this.lift = new Float32Array(body.count);
    for (let t = 0; t < I.length; t += 3) { const y = rest[I[t] * 3 + 1]; if (y < m.crotch - 0.06 || y > m.shoulder + 0.16 || Math.abs(body.arm[I[t]]) > 0.5) continue; all.push(I[t], I[t + 1], I[t + 2]); if (y < m.bust + 0.18) near.push(I[t], I[t + 1], I[t + 2]); }
    this.near = near; this.trunk = all;
    this.net(near);
    this.gloom = gloom();
    this.cloth = swimFabric(); this.cloth.transparent = true; // solid, but drawn after the tattoos it lies over
    this.string = ropeSatin();
    // The bikini keeps its size, so whenever the body changes it is laid on afresh.
    figure.onShape = () => {
      this.stale = true; this.pressed = false; clearTimeout(this.timer); this.timer = 0; if (!this.on) return;
      // That takes a few frames' worth of time, so in between it is only stretched to fit, by too little to see.
      if (performance.now() - this.last > this.took * 1.1) { this.cut(); return; }
      this.press(); this.fit(); this.timer = setTimeout(() => { this.timer = 0; if (this.on && this.stale) { this.settle(); this.cut(); figure.stage.invalidate(); } }, 120);
    };
    figure.onBend = (poser) => this.bend(poser);
    this.last = -1e9; this.took = 0; this.give = new Float32Array(body.count); this.held = new Float32Array(body.count);
    this.stale = true;
  }

  /** Cut every piece for the body as it is now. */
  cut() {
    const start = performance.now(), { figure } = this, { body } = figure, P = (this.shape = body.positions.slice()), m = (this.at = marks(P, body.arm, body.joints)), wear = this.cloth.userData;
    this.normals = body.normals.slice(); this.stale = false;
    m.unit = 1 / figure.scale; // the figure is scaled to its height, and the bikini is not
    this.skin = new Surface(P, this.trunk); this.breast(m); m.under = this.beneath(m); this.stretch(m);
    wear.at.value.set(m.under, m.chest, m.crotch, m.hip); wear.unit.value = m.unit; wear.wide.value = CUP.half * m.unit; wear.slack.value = 1 + 0.5 * m.loose - 0.45 * m.tight.cup;
    wear.cup.value.set(...m.mid, ...m.face); wear.fall.value.set(m.bust, m.deep, m.fall);
    for (const p of this.parts) for (const q of [p.shadow, p.mesh]) { figure.group.remove(q); q.geometry.dispose(); }
    // Where a cup is threaded on the cord it goes over it.
    const over = (d) => (d < 1 ? CORD * 1.75 * Math.sqrt(1 - d * d) : 0), peak = m.bust + m.high;
    // A cup with room to spare stands off a little in the middle.
    const tunnel = (x, y, z, f) => { const s = across(m, x, y, z); return m.loose * 0.0024 * ramp(0.002, 0.022, f) + Math.max(over(Math.abs(y - hem(m, s)) / 0.0058), over(Math.abs(s + CUP.lean * m.unit) / 0.0046) * ramp(peak - 0.020, peak - 0.008, y)); };
    this.parts = [new Piece(this, cup(m), tunnel, this.cloth), new Piece(this, brief(m), null, this.cloth), ...this.cords()];
    for (const p of this.parts) figure.group.add(p.shadow, p.mesh);
    this.squeeze(); this.press(); this.fit();
    this.last = performance.now(); this.took = this.last - start;
  }

  /** The middle of a breast, and which way it faces. The middle is two thirds of the way out to where its side drops off, and it
   *  faces the way the skin round there falls away towards the arm. */
  breast(m) {
    const depth = (x) => this.skin.meets([x, m.bust, m.chest], [0, 0, 1])?.p[2] ?? 0; let up = 0, all = 0, edge = 0.09;
    while (edge < 0.17 && depth(edge - 0.005) - depth(edge + 0.005) < 0.012) edge += 0.001;
    const x = edge * 0.67;
    for (let d = -0.032; d < 0.033; d += 0.004) { up -= d * depth(x + d); all += d * d; }
    const turn = clamp(Math.atan(up / all), 0.2, 0.6);
    m.mid = [x, depth(x)]; m.face = [Math.sin(turn), Math.cos(turn)];
  }

  /** How high the cord sits: under the curve of the bust, half way in to the crease, and lower on a full one, or too much
   *  would show beneath. The crease is where the underside levels off again. A narrow waist goes on sloping in below it, so
   *  that is judged against the steepest part and not against a level. */
  beneath(m) {
    const depth = (d) => this.skin.meets([m.mid[0], m.bust - d, m.chest], [0, 0, 1])?.p[2] ?? 0, fall = (d) => depth(d - 0.005) - depth(d + 0.005);
    let foot = 0.05, steep = 0; for (let d = 0.03; d < 0.13; d += 0.0025) { const f = fall(d); if (f > steep) { steep = f; foot = d; } }
    const top = steep; while (foot < 0.15 && fall(foot) > top * 0.55) foot += 0.0025;
    const crease = depth(foot), out = depth(0) - crease, want = crease + Math.min(out * 0.5, clamp(0.032 - (out - 0.06) * 0.6, 0.025, 0.032));
    let d = 0.03; while (d < foot && depth(d) > want) d += 0.001;
    d -= clamp(0.012 - (out - 0.058) * 0.5, 0.002, 0.012); d = Math.max(0.016, d - CUP.up * m.unit); m.deep = d; m.fall = m.mid[1] - depth(d);
    return m.bust - d + CUP.dip * m.unit;
  }

  /** How a cup of one size lies on this breast: how far up it comes, how round the breast is, and how tight everything is. */
  stretch(m) {
    const [mx, mz] = m.mid, [fx, fz] = m.face, span = (pts) => pts.reduce((l, p, i) => l + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) : 0), 0);
    const fan = (y, x, z, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return this.skin.meets([x, y, z], [Math.sin(a), 0, Math.cos(a)])?.p; }).filter(Boolean);
    const turn = Math.atan2(fx, fz); m.curve = clamp(span(fan(m.bust, mx - fx * ROUND, mz - fz * ROUND, turn - 0.5, turn + 0.5, 16)) / ROUND, 0.85, 1.6);
    let last = null, run = 0, y = m.under - CUP.dip * m.unit;
    for (; y < m.shoulder && run < CUP.tall * m.unit; y += 0.002) { const p = this.skin.meets([mx, y, m.chest], [0, 0, 1])?.p; if (p && last) run += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); if (p) last = p; }
    m.high = Math.max(0.025, y - m.bust); m.back = Math.max(0, mz - last[2]);
    // Against the body it was made for. Loose is the other way.
    const chest = span(fan(m.bust, 0, m.chest, 0, Math.PI, 48)) / m.unit / 0.444 - 1, hip = m.wide / m.unit / 0.169 - 1;
    m.tight = { cup: clamp(0.14 + chest * 5.5, 0, 1), rib: clamp(0.22 + chest * 4.0, 0, 1), hip: clamp(0.18 + hip * 4.2, 0, 1) }; m.loose = clamp(-chest * 9, 0, 1);
  }

  /** How far the skin gives and is held up at each point, in metres: pressed in beneath the cloth and the cords, and swelling just outside
   *  them, as far as there is flesh there to do it. */
  squeeze() {
    const { points, start, to, shape: P, at: m, give, held } = this, c = cup(m), b = brief(m), near = Array.from({ length: 220 }, () => []), LONG = 0.045;
    give.fill(0); held.fill(0);
    // The cups take the weight: what they hold is carried up a little towards the straps, more on a fuller build.
    const HOLD = mix(0.004, 0.010, m.tight.cup) * (1 - 0.7 * m.loose) * m.unit;
    const [ribs, ...rest] = this.parts[2].runs, lay = (run, pull) => run.spots.forEach((s, i) => { if (!i) return; const a = run.spots[i - 1].p, q = s.p; for (let l = Math.floor((Math.min(a[1], q[1]) - LONG) * 100); l <= (Math.max(a[1], q[1]) + LONG) * 100; l++) near[clamp(l, 0, 219)].push([a, q, pull]); });
    lay(ribs, 0.0075 * m.tight.rib); rest.forEach((run, i) => lay(run, i % 2 ? 0.0095 * m.tight.hip : 0.0040 * m.tight.cup));
    const bell = (d, w) => Math.exp(-((d / w) ** 2)), CUPS = 0.0055 * m.tight.cup, BRIEF = 0.0085 * m.tight.hip;
    for (const v of points) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], ax = Math.abs(x); let dent = 0, swell = 0;
      const press = (d, deep, soft, give, even = 0.6) => { // d is how far inside the edge, and `even` how much of the pull the middle takes
        if (d > 0) { dent = Math.max(dent, deep * (even + (1 - even) * bell(d, 0.018))); return; }
        dent = Math.max(dent, deep * bell(d, 0.0125)); swell = Math.max(swell, deep * give * (1 - bell(d, 0.020)) * Math.exp(d / soft));
      };
      if (z > m.chest) held[v] = HOLD * ramp(m.under, m.under + 0.045, y) * ramp(m.bust + 0.100, m.bust, y) * ramp(0.004, 0.030, ax) * ramp(0.085, 0.040, Math.abs(across(m, x, y, z) + CUP.out * m.unit));
      const inCup = z > m.chest ? c(x, y, z) : -1, h = (y - m.crotch) / m.unit, inBrief = h < 0.19 ? b(x, y, z) : -1;
      if (inCup > -0.09) press(inCup, CUPS, 0.042, 0.8 * ramp(m.under - 0.010, m.under + 0.025, y) * ramp(0.004, 0.030, ax), 0.9); // a cup holds with all of itself, so its edge doesn't dig in
      if (inBrief > -0.06 && h > 0.02) press(inBrief, BRIEF * ramp(0.03, 0.085, h), 0.026, 0.8);
      let far = LONG * LONG, pull = 0;
      for (const [a, q, k] of near[clamp(Math.floor(y * 100), 0, 219)]) {
        const ex = q[0] - a[0], ey = q[1] - a[1], ez = q[2] - a[2], t = clamp(((x - a[0]) * ex + (y - a[1]) * ey + (z - a[2]) * ez) / (ex * ex + ey * ey + ez * ez || 1e-12), 0, 1), d = (x - a[0] - ex * t) ** 2 + (y - a[1] - ey * t) ** 2 + (z - a[2] - ez * t) ** 2;
        if (d < far) { far = d; pull = k; }
      }
      const under = z > m.chest && Math.abs(y - m.under) < 0.08 ? ramp(CUP.half * m.unit, CUP.half * m.unit + 0.020, Math.abs(across(m, x, Math.max(y, m.under), z))) : 1, out = under * ramp(0.004, 0.016, -Math.max(inCup, inBrief)); // the hem hides what the cord in it does
      if (pull) { const d = Math.sqrt(far), bone = z > m.chest && y > m.crotch + 0.2 ? mix(0.3, 1, ramp(0.015, 0.05, ax)) : 1; dent = Math.max(dent, pull * bone * out * bell(d, 0.0090)); swell = Math.max(swell, pull * bone * out * 0.7 * (1 - bell(d, 0.013)) * Math.exp(-d / 0.024)); }
      give[v] = swell * ramp(0, 0.006, -Math.max(inCup, inBrief)) - dent;
    }
    // The skin's own points are coarse for this, so neighbours even each other out.
    const was = (this.was ||= new Float32Array(give.length));
    for (let k = 0; k < 4; k++) { was.set(give); for (let i = 0; i < points.length; i++) { let sum = 0; for (let e = start[i]; e < start[i + 1]; e++) sum += was[to[e]]; give[points[i]] = was[points[i]] * 0.5 + (sum / (start[i + 1] - start[i])) * 0.5; } }
  }

  /** Give the body that shape. It has to be done afresh each time the body changes, on skin that has not been pressed. */
  press() {
    const { body } = this.figure, { posed: P, normals: N } = body, { give, held } = this;
    for (const v of this.points) { const d = give[v]; if (d) for (let a = v * 3; a < v * 3 + 3; a++) P[a] += N[a] * d; P[v * 3 + 1] += held[v]; }
    vertexNormals(P, body.index, N); this.pressed = true; this.redraw();
  }
  /** The body as it is with nothing on. */
  settle() {
    const { body } = this.figure; if (!this.pressed) return;
    body.poseInto(body.positions, body.posed); vertexNormals(body.posed, body.index, body.normals); this.pressed = false; this.redraw();
  }
  redraw() { this.figure.redraw(); }

  /** Take every piece into the pose with the skin beneath it. Each keeps its place on the standing body to go from. */
  bend(poser) {
    if (!this.on || (!poser.on && !this.bent)) return;
    this.bent = poser.on;
    for (const p of this.parts) {
      const { position, normal } = p.geometry.attributes, shade = p.shadow.geometry.attributes.position, who = (p.who ||= p.owners());
      const was = (p.flat ||= { p: position.array.slice(), n: normal.array.slice(), s: shade.array.slice() });
      if (poser.on) { poser.laid(who.cloth, was.p, was.n, position.array, normal.array); poser.laid(who.shade, was.s, null, shade.array); p.ease?.(this.figure.body.shown, this.figure.body.shownNormals); } else { position.array.set(was.p); normal.array.set(was.n); shade.array.set(was.s); }
      position.needsUpdate = normal.needsUpdate = shade.needsUpdate = true; p.geometry.boundingSphere = null;
    }
  }

  /** What the pointer can meet: the cloth itself, when it is on. */
  pieces() { return this.on ? this.parts.slice(0, 2).map((p) => p.mesh) : []; }

  /** Which points lie next to which, and how far the cloth may bridge a hollow at each. */
  net(near) {
    const { rest } = this.figure, links = new Map(), m = this.first;
    for (let t = 0; t < near.length; t += 3) for (let k = 0; k < 3; k++) { const a = near[t + k]; if (!links.has(a)) links.set(a, new Set()); links.get(a).add(near[t + (k + 1) % 3]).add(near[t + (k + 2) % 3]); }
    this.points = Uint32Array.from(links.keys());
    const start = [0], to = []; for (const v of this.points) { to.push(...links.get(v)); start.push(to.length); }
    this.start = Uint32Array.from(start); this.to = Uint32Array.from(to);
    this.room = Float32Array.from(this.points, (v) => {
      const x = Math.abs(rest[v * 3]), h = rest[v * 3 + 1] - m.crotch, z = rest[v * 3 + 2];
      if (h > 0.2) return 0;
      return z > m.hip ? 0.012 * ramp(-0.004, 0.02, h) * ramp(0.135, 0.10, h) * ramp(0.10, 0.07, x) : 0.016 * ramp(0.045, 0.095, h) * ramp(0.180, 0.160, h) * ramp(0.075, 0.045, x);
    });
  }

  fit() {
    const { body } = this.figure, P = body.posed, N = body.normals, { points, start, to, lift, room } = this, Q = (this.place ||= new Float32Array(body.count * 3)), n = points.length;
    lift.fill(0);
    for (const v of points) for (let a = 0; a < 3; a++) Q[v * 3 + a] = P[v * 3 + a];
    for (let t = 0; t < 60; t++) for (let i = 0; i < n; i++) {
      if (room[i] < 1e-4) continue;
      const v = points[i] * 3, a = start[i], b = start[i + 1]; let x = 0, y = 0, z = 0;
      for (let k = a; k < b; k++) { const o = to[k] * 3; x += Q[o]; y += Q[o + 1]; z += Q[o + 2]; }
      const w = b - a, h = clamp((x / w - P[v]) * N[v] + (y / w - P[v + 1]) * N[v + 1] + (z / w - P[v + 2]) * N[v + 2], 0, room[i]);
      lift[points[i]] = h; Q[v] = P[v] + N[v] * h; Q[v + 1] = P[v + 1] + N[v + 1] * h; Q[v + 2] = P[v + 2] + N[v + 2] * h;
    }
    for (const p of this.parts) { p.fit(P, N, lift); p.flat = null; }
    this.figure.redraw();
  }

  /** The shortest way over the body from one place to another, passing by a third, or held at it. */
  over(A, M, B, n, lift, hold = false) {
    const mid = vec(A).add(vec(B)).multiplyScalar(0.5), e = vec(A).sub(mid).normalize(), f = vec(M).sub(mid); f.addScaledVector(e, -f.dot(e)).normalize();
    // Looking out from well inside the body, in the plane through all three.
    const C = mid.addScaledVector(f, -0.03), far = 1.12 * Math.max(...[A, M, B].map((p) => vec(p).distanceTo(C))), turn = (p) => { const q = vec(p).sub(C); return Math.atan2(q.dot(f), q.dot(e)); }, from = turn(A), to = turn(B);
    const way = Array.from({ length: n + 1 }, (_, i) => { const t = mix(from, to < from ? to + Math.PI * 2 : to, i / n), d = e.clone().multiplyScalar(Math.cos(t)).addScaledVector(f, Math.sin(t)), hit = this.skin.meets(C.toArray(), d.toArray(), far, true); return hit && { ...hit, lift }; }).filter(Boolean);
    // Then drawn tight. It rests on the skin only where that stands in its way, and runs straight across the hollows.
    const N = this.normals, line = way.map((s) => vec(s.p)), last = line.length - 1;
    let pin = 0; if (hold) { line.forEach((p, i) => { if (p.distanceTo(vec(M)) < line[pin].distanceTo(vec(M))) pin = i; }); }
    for (let k = 0; k < 4; k++) {
      // Long strides first, or a long cord would keep a bend that pulling should take out.
      for (const by of [16, 8, 4, 2, 1]) for (let t = 0; t < 14; t++) for (let i = 1; i < last; i++) { if (i === pin) continue; const j = i < pin ? Math.min(by, i, pin - i) : Math.min(by, i - pin, last - i); const q = line[i], e = line[i - j], f = line[i + j]; q.x += ((e.x + f.x) / 2 - q.x) * 0.9; q.y += ((e.y + f.y) / 2 - q.y) * 0.9; q.z += ((e.z + f.z) / 2 - q.z) * 0.9; }
      for (let i = 1; i < last; i++) {
        const u = new THREE.Vector3(); way[i].i.forEach((v, q) => u.add(new THREE.Vector3(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]).multiplyScalar(way[i].w[q]))); u.normalize();
        const hit = this.skin.meets(line[i].clone().addScaledVector(u, 0.03).toArray(), u.clone().negate().toArray(), 0.10); if (!hit) continue;
        way[i] = { ...hit, lift, held: Boolean(pin) && i === pin }; if (line[i].clone().sub(vec(hit.p)).dot(u) < 0) line[i].copy(vec(hit.p));
      }
    }
    return way;
  }

  cords() {
    const m = this.at, inside = cup(m), cord = [], loose = [], LOW = CORD * 0.75;
    // Round the ribs, and tied in a bow behind.
    cord.push({ spots: Array.from({ length: 121 }, (_, i) => { const a = Math.PI + (i / 120) * Math.PI * 2; const out = (y) => this.skin.meets([0, y, m.chest], [Math.sin(a), 0, Math.cos(a)]);
      let q = out(m.under); for (let k = 0; k < 3; k++) q = out(hem(m, across(m, ...q.p))); return { ...q, lift: LOW, held: inside(...q.p) > 0.0008 }; }), wide: CORD, deep: CORD * 0.85, taut: 30, level: true, closed: true });
    const behind = (y0, pts, n) => along(pts, n, (x, y) => this.skin.meets([x, y0 + y, -0.5], [0, 0, 1]));
    const bow = (y0, k) => {
      for (const s of [1, -1]) {
        loose.push({ spots: behind(y0, [[0, 0, 0.004], [0.012 * k * s, 0.004 * k, 0.008], [0.031 * k * s, -0.006 * k, 0.008], [0.040 * k * s, -0.021 * k, 0.006], [0.030 * k * s, -0.027 * k, 0.005], [0.013 * k * s, -0.012 * k, 0.006], [0, 0, 0.005]], 36), wide: CORD * 0.95, deep: CORD * 0.8, bare: true });
        const end = behind(y0, [[0, 0, 0.005], [0.006 * k * s, -0.020 * k, 0.005], [0.011 * k * s, -0.055 * k, 0.004], [(s > 0 ? 0.013 : 0.009) * k * s, (s > 0 ? -0.105 : -0.092) * k, 0.004]], 100), tip = end.at(-1).p[1], L = 0.0058;
        for (const q of end) { const e = (q.p[1] - tip) / L - 1; if (e < 1) q.fat = Math.max(e > 0 ? 1 : 0.1, 2.1 * Math.sqrt(1 - e * e)); } // a bead on each
        loose.push({ spots: end, wide: CORD * 0.95, deep: CORD * 0.8, round: true, hang: -1, sink: 0.00014 });
      }
      loose.push({ spots: behind(y0, [[-0.0050, 0.0006, 0.0055], [0.0050, -0.0006, 0.0055]], 8), wide: 0.0036, deep: 0.0030, round: true, bare: true });
    };
    bow(m.under, 1);
    // From the point of each cup, up beside the neck, to a smaller bow at the nape.
    const nape = this.skin.meets([0, m.neck[1] + 0.012, m.neck[2]], [0, 0, -1]).p; bow(nape[1], 0.62);
    for (const s of [1, -1]) {
      // Just inside the point, wherever that has come on the skin.
      let a = m.mid[0] - 0.05, b = m.mid[0] + 0.03; const out = (x) => this.skin.meets([s * x, m.bust + m.high - 0.003, m.chest], [0, 0, 1]).p;
      for (let k = 0; k < 12; k++) { const x = (a + b) / 2; if (across(m, ...out(x)) < -CUP.lean * m.unit) a = x; else b = x; }
      const top = out((a + b) / 2);
      const side = this.skin.meets([0, m.neck[1] + 0.02, m.neck[2]], [s, 0, 0]).p;
      cord.push({ spots: this.over(top, side, nape, 70, LOW, true), wide: CORD, deep: CORD * 0.85, taut: 80 });
      // Over the hip, from the corner of the front to the corner of the back.
      const seek = (x, y, z) => this.skin.meets([s * x, m.crotch + y, z], [0, 0, -Math.sign(z)]).p;
      const F = seek(FRONT.x * m.unit - 0.006, FRONT.y * m.unit - 0.0045, 0.5), B = seek(BACK.x * m.unit - 0.006, BACK.y * m.unit - 0.0035, -0.5), H = this.skin.meets([0, m.crotch + HIP * m.unit, m.hip], [s, 0, 0]).p;
      cord.push({ spots: this.over(F, H, B, 54, LOW), wide: CORD, deep: CORD * 0.85, taut: 30 });
      // A second strand lies lower. It is only for show: the first does the holding, so this one doesn't press.
      const low = this.skin.meets([0, m.crotch + (HIP - 0.026) * m.unit, m.hip], [s, 0, 0]).p;
      loose.push({ spots: this.over(F, low, B, 54, LOW), wide: CORD * 0.85, deep: CORD * 0.72, taut: 30 });
    }
    return [new Trim(cord, this.string, this.gloom), new Trim(loose, this.string, this.gloom)];
  }

  /** Put on in a colour, or take off with null. */
  wear(color) {
    this.on = Boolean(color);
    if (!this.on) this.settle(); else if (!this.pressed || (this.stale && !this.timer)) { // or it is about to be cut anyway
      this.settle(); this.cut();
    }
    for (const p of this.parts) p.mesh.visible = p.shadow.visible = this.on;
    if (color) {
      for (const m of [this.cloth, this.string]) dye(m, color, 0.08);
      // The second colour is a lighter neighbour of the first.
      const hsl = {}; this.cloth.color.getHSL(hsl); this.cloth.userData.shot.value.setHSL((hsl.h + 0.055) % 1, hsl.s, Math.min(0.85, hsl.l * 1.55 + 0.03));
    }
    this.figure.stage.invalidate();
  }
}
