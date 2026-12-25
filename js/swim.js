// Swimwear: a triangle bikini tied at the hips, a strapless one set with crystals, or tailored swim shorts
// on a masculine build. The fabric shares the body's own points and is carried out from them, stretched over the hollows, so it fits exactly and
// follows every slider. Straps, cord and metal are separate pieces laid along the body. None of it is
// simulated.
import * as THREE from 'three';
import { sinkBehindCloth, tuck } from './skin.js';

const THICK = 0.0022, PEAK = 0.60, RISE = 0.080; // where the strap joins the cup: its angle round the body, and height above the fullest point
const INSEAM = 0.1;

// The cut, on the rest body. `cutIn` is how far a spot lies inside the garment, in metres; below zero
// is bare. `relief` is the height of the fabric there: bindings, gathers, seams and weave. Both are
// worked out for every pixel, so they stay crisp however coarse the mesh is.
const CUT = `
  uniform vec4 uBust, uHip; uniform vec3 uShoulder; uniform float uUpper, uUnder, uStyle;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float wave(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }
  float folds(float x) { return .65 * wave(x) + .35 * wave(x * 2.3 + 7.); }
  float bump(float x, float wide) { float t = clamp(abs(x) / wide, 0., 1.); return sqrt(1. - t * t); }
  float around(vec3 r, float mid) { return atan(abs(r.x), r.z - mid); }
  /** How far inside a cup: a triangle with softly curved sides. */
  float cup(float a, float y) {
    float t = clamp((y - uBust.z) / (uBust.y + ${RISE} - uBust.z), 0., 1.);
    float inner = mix(.095, ${PEAK} - .020, pow(t, 1.12)), outer = mix(1.36, ${PEAK} + .020, pow(t, .86));
    return min(min((a - inner) * .095, (outer - a) * .088), min(y - uBust.z, uBust.y + ${RISE} - y));
  }
  float legline(float x, float back) {
    float t = clamp((x - .021) / (uHip.z - .021), 0., 1.), rise = uHip.y - .0125 - uHip.x;
    return uHip.x - .010 + rise * mix(pow(t, .60) * (1. - exp(-t * 7.)), t * t * (.80 + .20 * t), back);
  }
  float waistline(float a) { return uHip.y + .004 - .044 * (1. - smoothstep(0., 1.45, a)) - .012 * smoothstep(1.7, 3.1, a); }
  float hem(float a) { return uHip.x - mix(${INSEAM.toFixed(3)}, .022, uUnder) + .017 * (1. - uUnder) * max(0., 1. - abs(a - 1.6) / .06); }
  // The strapless one: a sweetheart top, and briefs that fall in a deep V from high, narrow sides.
  // 'Line' below repeats these four for setting the stones. Change both together.
  float heart(float a) {
    return uBust.y + .017 + .032 * sin(1.5708 * min(sqrt(a * a + .0064) / .64, 1.)) - .066 * smoothstep(.50, 2.15, a);
  }
  float beneath(float a) { return uBust.z + .010 * (1. - smoothstep(0., .6, a)); }
  float vee(float a) {
    float t = 1.5708 * min(sqrt(a * a + .0012) / 1.5, 1.);
    return mix(uHip.y - .063, uHip.y + .047 * (1. - uUnder), .65 * sin(t) + .35 * (1. - cos(t))) - .052 * smoothstep(1.5, 3.0, a);
  }
  float high(float x, float z) {
    float a = atan(x, z), low = uHip.x - .010, up = uHip.y + .047 * (1. - uUnder) - .034 - low, t = clamp((x - .022) / .128, 0., 1.);
    float cut = low + up * mix(pow(t, .72) * (1. - exp(-t * 9.)), t * t * (.80 + .20 * t), smoothstep(1.3, 1.95, a));
    return mix(cut, vee(a) - .032, smoothstep(.088, .125, x) * (1. - smoothstep(1.65, 2.35, a)));
  }
  float cutIn(vec3 r, float arm, float his) {
    float x = abs(r.x), y = r.y, a = around(r, uHip.w), d;
    if (his > .5) d = min(uHip.y + .012 - y, y - hem(a));
    else if (uStyle > .5) {
      if (uUpper > .5 && y > uBust.z - .03) {
        a = around(r, uShoulder.z); float top = heart(a), s = (heart(a + .03) - top) / .0042;
        d = min((top - y) / sqrt(1. + s * s), y - beneath(a));
      } else {
        float z = r.z - uHip.w, top = vee(a), s = (vee(a + .03) - top) / .0042, leg = high(x, z), l = (high(x + .004, z) - leg) / .004;
        d = min((top - y) / sqrt(1. + s * s), (y - leg) / sqrt(1. + l * l));
      }
    }
    else {
      float back = smoothstep(1.2, 1.95, a), leg = legline(x, back), slope = (legline(x + .004, back) - leg) / .004;
      d = min(waistline(a) - y, (y - leg) / sqrt(1. + slope * slope));
      if (uUpper > .5 && y > uBust.z - .03) d = cup(around(r, uShoulder.z), y);
    }
    return min(d, (.55 - arm) * .1);
  }
  float relief(vec3 r, float arm, float his, float fine) {
    float x = abs(r.x), y = r.y, d = cutIn(r, arm, his), h = 0.;
    if (his > .5) {
      float a = around(r, uHip.w), down = uHip.y + .012 - y, low = y - hem(a), leg = atan(r.z - uHip.w, x - .09);
      // The gathered waistband, then soft folds falling from it and flutes at the hem.
      float band = smoothstep(.0345, .0325, down);
      h += band * (.0011 + .0008 * folds(a * 34.) * smoothstep(0., .006, down) * smoothstep(.033, .027, down));
      h += (1. - band) * .0042 * folds(a * 15. + 3.) * exp(-max(down - .033, 0.) / .022);
      h += (1. - band) * .0085 * folds(leg * 2.6 + y * 9. + (r.x > 0. ? 0. : 31.)) * smoothstep(uHip.x + .05, uHip.x - .06, y);
      h -= .0007 * bump(down - .0335, .0011) + .0004 * bump(low - .019, .0009);
      h -= .0007 * bump((a - 1.6) * .16, .0011) * (1. - band);
      if (r.z < uHip.w && r.x < 0.) { // a flapped pocket behind
        vec2 q = abs(vec2(x - .082, down - .066)) - vec2(.034, .011); float f = max(q.x, q.y);
        h += .0009 * smoothstep(.0012, -.0012, f);
      }
      h += fine * .00005 * sin(r.x * 4200. + r.z * 4200.) * sin(y * 5200.);
    } else {
      // A narrow bound edge, standing a little proud, with the seam sunk beside it.
      h += d < .0050 ? .0010 * bump(d - .0025, .0026) : -.0006 * bump(d - .0058, .0009);
      if (uStyle > .5) {
        if (y > uBust.z - .02) {
          // A seam at each side, and the cloth drawn up a little along it.
          float s = (around(r, uShoulder.z) - 1.36) * .15;
          h += .0013 * folds(y * 300. + s * 20.) * exp(-abs(s) / .016) * smoothstep(.003, .009, d) - .0007 * bump(s, .0011);
        } else {
          // The sides are gathered lengthways and drawn through a loop where they meet the front.
          float a = around(r, uHip.w), s = (a - .92) * .13;
          h += .0015 * folds((vee(a) - y) * 330. + a * 1.5) * smoothstep(-.001, .003, s) * (1. - smoothstep(1.9, 2.3, a)) * smoothstep(.003, .007, d);
          h += .0017 * bump(s, .0046) - .0006 * bump(abs(s) - .0054, .0009);
          h -= .0006 * bump(r.x, .0011) * step(r.z, uHip.w) * smoothstep(uHip.x + .03, uHip.x + .05, y);
        }
      } else if (y > uBust.z - .02) { // smooth satin above has no weave: one so fine only shimmers
        // Gathered along the cord beneath, easing out over the cup.
        float a = around(r, uShoulder.z), up = y - uBust.z;
        h += .0030 * folds(a * 21. + (r.x > 0. ? 0. : 40.)) * exp(-up / .020) * smoothstep(.003, .010, d);
      } else {
        // Drawn in where it is tied at the hip.
        float s = abs(around(r, uHip.w) - 1.57) * .15;
        h += .0016 * folds(y * 420. + s * 22.) * exp(-s / .020);
        h -= .0006 * bump(r.x, .0011) * step(r.z, uHip.w) * smoothstep(uHip.x + .03, uHip.x + .05, y);
      }
      if (uStyle < .5) h += fine * .00020 * sin(around(r, .03) * 420.) * smoothstep(.004, .007, d); // a fine rib
    }
    return h;
  }`;

/** Where things are on the rest body, for the cut to be drawn from. */
function marks(P, arm, J) {
  const S = J['l-shoulder'], hip = J['l-upper-leg'], crotch = J.crotch[1];
  let bust = [0, 0, -9], wide = 0;
  for (let i = 0; i < P.length; i += 3) {
    const x = Math.abs(P[i]), y = P[i + 1], z = P[i + 2];
    if (Math.abs(arm[i / 3]) < 0.2 && y < S[1] - 0.05 && y > S[1] - 0.2 && z > bust[2]) bust = [x, y, z];
  }
  const waist = crotch + 0.143;
  for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - waist + 0.05) < 0.01 && !arm[i / 3]) wide = Math.max(wide, Math.abs(P[i]));
  return { uBust: new THREE.Vector4(bust[0], bust[1], bust[1] - 0.066, 0), uHip: new THREE.Vector4(crotch, waist, wide, hip[2]), uShoulder: new THREE.Vector3(S[0], S[1], (S[2] + hip[2]) / 2 + 0.012) };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SIDES = 10;
const mix = (a, b, t) => a + (b - a) * t;

/** The strapless cut again, off the graphics card, to know where stones may go. */
const Line = ({ uBust: B, uHip: H }) => {
  const heart = (a) => B.y + 0.017 + 0.032 * Math.sin(1.5708 * Math.min(Math.sqrt(a * a + 0.0064) / 0.64, 1)) - 0.066 * ramp(0.5, 2.15, a);
  const beneath = (a) => B.z + 0.010 * (1 - ramp(0, 0.6, a));
  const vee = (a) => { const t = 1.5708 * Math.min(Math.sqrt(a * a + 0.0012) / 1.5, 1); return mix(H.y - 0.063, H.y + 0.047, 0.65 * Math.sin(t) + 0.35 * (1 - Math.cos(t))) - 0.052 * ramp(1.5, 3, a); };
  const high = (x, z) => {
    const a = Math.atan2(x, z), low = H.x - 0.010, up = H.y + 0.047 - 0.034 - low, t = clamp((x - 0.022) / 0.128, 0, 1);
    return mix(low + up * mix(t ** 0.72 * (1 - Math.exp(-t * 9)), t * t * (0.8 + 0.2 * t), ramp(1.3, 1.95, a)), vee(a) - 0.032, ramp(0.088, 0.125, x) * (1 - ramp(1.65, 2.35, a)));
  };
  return { heart, beneath, vee, high };
};

/** Flat-backed crystals set on the fabric: close together along the upper edges, thinning out below. */
class Crystals {
  constructor(swim, spots) {
    // A cut stone: a table on top and two rings of facets.
    const N = 8, P = [], ring = (r, h, o) => Array.from({ length: N }, (_, i) => { const a = ((i + o) / N) * Math.PI * 2; return [Math.cos(a) * r, h, Math.sin(a) * r]; });
    const low = ring(1, 0, 0), top = ring(0.52, 0.62, 0.5);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; P.push(...low[i], ...top[i], ...low[j], ...top[i], ...top[j], ...low[j]); if (i && j) P.push(...top[0], ...top[j], ...top[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g.computeVertexNormals();
    g.setAttribute('aTuck', new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1));
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.16, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.05 });
    m.onBeforeCompile = (s) => { tuck(s); sinkBehindCloth(s, '(6. * uTucked * aTuck)'); };
    this.swim = swim; this.spots = spots;
    this.mesh = new THREE.InstancedMesh(g, m, spots.length);
    this.mesh.renderOrder = 41; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  fit() {
    const { body } = this.swim.figure, P = body.posed, N = body.normals, L = this.swim.lift, M = this.mesh.instanceMatrix.array;
    this.spots.forEach((s, o) => {
      let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0;
      for (let k = 0; k < 3; k++) { const i = s.i[k], w = s.w[k], h = THICK + L[i] - 0.0001; a += N[i * 3] * w; b += N[i * 3 + 1] * w; c += N[i * 3 + 2] * w; x += (P[i * 3] + N[i * 3] * h) * w; y += (P[i * 3 + 1] + N[i * 3 + 1] * h) * w; z += (P[i * 3 + 2] + N[i * 3 + 2] * h) * w; }
      const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
      // Any direction across the fabric will do, turned at random so that the stones do not all flash at once.
      let p = c, q = 0, r = -a; const n = Math.hypot(p, r) || 1; p /= n; r /= n;
      const u = b * r - c * q, v = c * p - a * r, w = a * q - b * p, C = Math.cos(s.turn), S = Math.sin(s.turn), z0 = s.size;
      const d = p * C + u * S, e = q * C + v * S, f = r * C + w * S, m = o * 16;
      M[m] = d * z0; M[m + 1] = e * z0; M[m + 2] = f * z0; M[m + 4] = a * z0; M[m + 5] = b * z0; M[m + 6] = c * z0;
      M[m + 8] = (e * c - f * b) * z0; M[m + 9] = (f * a - d * c) * z0; M[m + 10] = (d * b - e * a) * z0; M[m + 12] = x; M[m + 13] = y; M[m + 14] = z; M[m + 15] = 1;
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Most stones take a little of the colour beneath them; a few are quite clear. */
  dye(color) {
    const c = new THREE.Color(), clear = new THREE.Color('#f7f8fb'), base = new THREE.Color(color);
    this.spots.forEach((s, i) => this.mesh.setColorAt(i, c.copy(base).lerp(clear, s.clear)));
    this.mesh.instanceColor.needsUpdate = true;
    // Mirror-bright stones look like dark specks on pale cloth, so there they are more like glass.
    const pale = ramp(0.25, 0.8, base.r * 0.3 + base.g * 0.59 + base.b * 0.11);
    Object.assign(this.mesh.material, { metalness: mix(0.75, 0.12, pale), envMapIntensity: mix(1.2, 2.2, pale) });
  }
  cover(depth) { const t = this.mesh.geometry.attributes.aTuck; this.spots.forEach((s, o) => { t.array[o] = s.i.reduce((d, i, k) => d + depth[i] * s.w[k], 0); }); t.needsUpdate = true; }
}

/** Narrow pieces laid along the body: straps, cord, metal. Each is a line of places on the skin, with
 *  a height above it, drawn as a rounded strip. */
class Trim {
  constructor(swim, runs, material) {
    this.swim = swim; this.runs = runs;
    let n = 0; const idx = [];
    for (const r of runs) {
      r.at = n;
      for (let i = 0; i < r.spots.length - 1; i++) for (let k = 0; k < SIDES; k++) {
        const a = n + i * SIDES + k, b = n + i * SIDES + (k + 1) % SIDES;
        idx.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
      }
      n += r.spots.length * SIDES;
    }
    const g = (this.geometry = new THREE.BufferGeometry());
    for (const [k, w] of [['position', 3], ['normal', 3], ['aTuck', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * w), w));
    g.setIndex(idx);
    material.onBeforeCompile = (s) => { tuck(s); sinkBehindCloth(s, '(6. * uTucked * aTuck)'); };
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.renderOrder = 41; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  fit() {
    const { body } = this.swim.figure, P = body.posed, N = body.normals, L = this.swim.lift, pos = this.geometry.attributes.position, nor = this.geometry.attributes.normal;
    const v = () => new THREE.Vector3();
    for (const r of this.runs) {
      const base = [], up = [], line = [];
      for (const s of r.spots) {
        const p = v(), n = v();
        s.i.forEach((i, k) => { const w = s.w[k]; n.x += N[i * 3] * w; n.y += N[i * 3 + 1] * w; n.z += N[i * 3 + 2] * w; });
        n.normalize();
        s.i.forEach((i, k) => { const w = s.w[k]; p.x += P[i * 3] * w; p.y += P[i * 3 + 1] * w; p.z += P[i * 3 + 2] * w; p.addScaledVector(n, L[i] * w); });
        base.push(p); up.push(n); line.push(p.clone().addScaledVector(n, s.lift));
      }
      // Pulled tight, a strap bridges the hollows instead of following them.
      const last = line.length - 1;
      for (let t = 0; t < (r.taut || 0); t++) for (let i = 1; i < last; i++) {
        line[i].lerp(v().addVectors(line[i - 1], line[i + 1]).multiplyScalar(0.5), 0.9);
        const h = v().subVectors(line[i], base[i]).dot(up[i]);
        if (h < r.spots[i].lift) line[i].addScaledVector(up[i], r.spots[i].lift - h);
      }
      for (let i = 0; i <= last; i++) {
        const along = v().subVectors(line[Math.min(last, i + 1)], line[Math.max(0, i - 1)]).normalize();
        const across = v().crossVectors(along, up[i]).normalize(), out = v().crossVectors(across, along);
        const end = r.round && (i === 0 || i === last) ? 0.05 : 1;
        for (let k = 0; k < SIDES; k++) {
          const a = (k / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = (q) => Math.sign(q) * Math.pow(Math.abs(q), r.wide > r.deep * 1.5 ? 0.6 : 1);
          const o = r.at + i * SIDES + k, q = line[i].clone().addScaledVector(across, sq(c) * r.wide * end).addScaledVector(out, s * r.deep * end);
          pos.setXYZ(o, q.x, q.y, q.z);
          q.set(0, 0, 0).addScaledVector(across, c / r.wide).addScaledVector(out, s / r.deep).normalize();
          nor.setXYZ(o, q.x, q.y, q.z);
        }
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  cover(depth) {
    const t = this.geometry.attributes.aTuck;
    for (const r of this.runs) r.spots.forEach((s, i) => { let d = 0; s.i.forEach((q, k) => { d += depth[q] * s.w[k]; }); for (let k = 0; k < SIDES; k++) t.array[r.at + i * SIDES + k] = d; });
    t.needsUpdate = true;
  }
}

export class Swim {
  constructor(figure) {
    this.figure = figure; this.his = this.under = false; this.style = 0;
    const { body, rest, mesh } = figure, g = new THREE.BufferGeometry(), src = mesh.geometry.attributes, I = body.index;
    const at = (this.at = marks(rest, body.arm, figure.restJoints)), u = (this.uniforms = { uHis: { value: 0 }, uUpper: { value: 1 }, uUnder: { value: 0 }, uStyle: { value: 0 }, uEdge: { value: new THREE.Color() } });
    for (const k in at) u[k] = { value: at[k] };
    this.lift = new Float32Array(body.count);
    for (const k of ['position', 'aTuck', 'aShade']) g.setAttribute(k, src[k]); // the very same points as the skin
    g.setAttribute('aSkin', src.normal);
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(body.count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLift', new THREE.BufferAttribute(this.lift, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
    g.setAttribute('aArm', new THREE.BufferAttribute(body.arm.map(Math.abs), 1));
    // Only the trunk: nothing here reaches the head, the arms or below the thigh.
    const lo = at.uHip.x - INSEAM - 0.03, hi = at.uShoulder.y + 0.1, near = [];
    for (let t = 0; t < I.length; t += 3) { const y = rest[I[t] * 3 + 1]; if (y > lo && y < hi && Math.abs(body.arm[I[t]]) < 0.7) near.push(I[t], I[t + 1], I[t + 2]); }
    g.setIndex(near);
    this.net(near);
    const m = new THREE.MeshPhysicalMaterial({ roughness: 0.66, sheen: 0.5, sheenRoughness: 0.45, specularIntensity: 0.35, side: THREE.DoubleSide });
    m.transparent = true; // only for the soft edge: it still writes depth, and goes over any tattoo
    m.forceSinglePass = true;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      tuck(s); sinkBehindCloth(s, '(6. * uTucked * aTuck)');
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aRest, aSkin; attribute float aArm, aShade, aLift; varying vec4 vRest; varying float vOpen;`)
        .replace('#include <begin_vertex>', `vRest = vec4(aRest, aArm); vOpen = aShade;\n#include <begin_vertex>
          transformed += aSkin * (${THICK} + aLift * (1. - clamp(aTuck * uTucked * 400., 0., 1.)));`); // lies flat under clothes
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uHis; uniform vec3 uEdge; varying vec4 vRest; varying float vOpen;${CUT}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float inside = cutIn(vRest.xyz, vRest.w, uHis), pixel = min(fwidth(vRest.x) + fwidth(vRest.y) + 1e-5, .002), cloth = clamp(inside / pixel + .5, 0., 1.);
          { if (inside < -.006 || (inside < -pixel && !gl_FrontFacing)) discard;
            float bound = uHis > .5 ? max(1. - smoothstep(.0185 - pixel, .0185 + pixel, vRest.y - hem(around(vRest.xyz, uHip.w))), 1. - smoothstep(.0009, .0009 + pixel, abs(around(vRest.xyz, uHip.w) - 1.6) * .16 - .0045)) : 1. - smoothstep(.0050 - .5 * pixel, .0050 + .5 * pixel, inside);
            diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, bound);
            float shadow = .34 * pow(clamp(1. + inside / .006, 0., 1.), 2.); // the edge's own shadow on the skin
            shadow *= smoothstep(.25, .6, abs(normalize(vNormal).z)); // or it shows against the backdrop, edge on
            diffuseColor.a = mix(shadow, 1., cloth);
            if (diffuseColor.a < .01) discard;
            diffuseColor.rgb *= cloth / max(diffuseColor.a, .001) * mix(.94, 1., vOpen) * (gl_FrontFacing ? 1. : .7); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 r = vRest.xyz, dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
            float fine = 1. - smoothstep(.0003, .0009, pixel);
            float h = relief(r, vRest.w, uHis, fine), hx = relief(r + dFdx(r), vRest.w, uHis, fine) - h, hy = relief(r + dFdy(r), vRest.w, uHis, fine) - h;
            vec3 a = cross(dy, normal), b = cross(normal, dx); float det = dot(dx, a) * faceDirection;
            normal = normalize(abs(det) * normal - sign(det) * (hx * a + hy * b)); }`)
        .replace('#include <opaque_fragment>', 'outgoingLight *= smoothstep(0., .6, cloth);\nfloat edge = diffuseColor.a;\n#include <opaque_fragment>\ngl_FragColor.a = edge;');
    };
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.renderOrder = 40; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    figure.group.add(this.mesh);
    this.pieces();
    figure.onShape = () => this.fit();
    figure.onTuck = (d) => { for (const t of this.trims) t.cover(d); };
    this.fit();
    this.wear(null);
  }

  /** Which points lie next to which, for stretching the fabric. */
  net(near) {
    const { body, rest } = this.figure, links = new Map();
    for (let t = 0; t < near.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = near[t + k]; if (!links.has(a)) links.set(a, new Set());
      links.get(a).add(near[t + (k + 1) % 3]).add(near[t + (k + 2) % 3]);
    }
    this.points = Uint32Array.from(links.keys()); this.near = near;
    const start = [0], to = [];
    for (const v of this.points) { to.push(...links.get(v)); start.push(to.length); }
    this.start = Uint32Array.from(start); this.to = Uint32Array.from(to);
    // How far each point may be lifted off the skin, for her and for him, and how loose his shorts hang.
    const { uBust: B, uHip: H, uShoulder: S } = this.at, n = this.points.length;
    this.room = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; this.ease = new Float32Array(n);
    this.calm = [];
    this.points.forEach((v, i) => {
      const x = Math.abs(rest[v * 3]), y = rest[v * 3 + 1], z = rest[v * 3 + 2];
      if (Math.abs(body.arm[v]) > 0.05) return;
      if (x < 0.075 && y > H.x - 0.03 && y < H.x + 0.075) this.calm.push(i);
      const low = (z < H.w ? ramp(H.x + 0.004, H.x + 0.035, y) : ramp(H.x - 0.012, H.x + 0.01, y)) * ramp(H.y - 0.008, H.y - 0.055, y);
      const mid = z > S.z ? ramp(B.z - 0.012, B.z + 0.012, y) * ramp(B.y + 0.02, B.y - 0.012, y) * ramp(0.075, 0.05, x) : 0;
      this.room[0][i] = Math.max((z < H.w ? 0.03 : 0.014) * low, 0.011 * mid);
      // A strapless top is pulled straight across from one side to the other.
      const across = z > S.z ? ramp(B.z - 0.012, B.z + 0.012, y) * ramp(B.y + 0.045, B.y + 0.02, y) * ramp(0.085, 0.05, x) : 0;
      this.room[2][i] = Math.max((z < H.w ? 0.03 : 0.014) * low, 0.017 * across);
      this.room[1][i] = 0.03 * ramp(H.x - INSEAM - 0.02, H.x - 0.02, y) * ramp(H.y - 0.008, H.y - 0.065, y);
      const down = ramp(H.y - 0.02, H.x - 0.05, y), above = ramp(H.x - 0.01, H.x + 0.06, y), outer = above + (1 - above) * ramp(0.02, 0.085, x), leg = Math.atan2(z - H.w, x - 0.09);
      this.ease[i] = down * outer * (0.007 + 0.002 * Math.sin(leg * 5 + 1) * ramp(H.x, H.x - 0.08, y)) + 0.002 * ramp(H.y - 0.01, H.y - 0.04, y);
    });
  }

  /** Stretch the fabric over the body as it is now. */
  fit() {
    const { body } = this.figure, P = body.posed, N = body.normals, { points, start, to, lift, near } = this, his = this.his ? 1 : 0, room = this.room[his || (this.style ? 2 : 0)];
    const Q = (this.place ||= new Float32Array(body.count * 3)), n = points.length;
    lift.fill(0);
    for (const v of points) { Q[v * 3] = P[v * 3]; Q[v * 3 + 1] = P[v * 3 + 1]; Q[v * 3 + 2] = P[v * 3 + 2]; }
    for (let t = 0; t < 60; t++) for (let i = 0; i < n; i++) {
      if (room[i] < 1e-4) continue;
      const v = points[i] * 3, a = start[i], b = start[i + 1]; let x = 0, y = 0, z = 0;
      for (let k = a; k < b; k++) { const o = to[k] * 3; x += Q[o]; y += Q[o + 1]; z += Q[o + 2]; }
      const w = b - a, h = clamp((x / w - P[v]) * N[v] + (y / w - P[v + 1]) * N[v + 1] + (z / w - P[v + 2]) * N[v + 2], 0, room[i]);
      lift[points[i]] = h; Q[v] = P[v] + N[v] * h; Q[v + 1] = P[v + 1] + N[v + 1] * h; Q[v + 2] = P[v + 2] + N[v + 2] * h;
    }
    if (his && !this.under) for (let i = 0; i < n; i++) { const v = points[i]; lift[v] += this.ease[i]; for (let a = 0; a < 3; a++) Q[v * 3 + a] = P[v * 3 + a] + N[v * 3 + a] * lift[v]; }
    const g = this.mesh.geometry.attributes, M = g.normal.array;
    M.fill(0);
    for (let i = 0; i < near.length; i += 3) {
      const a = near[i] * 3, b = near[i + 1] * 3, c = near[i + 2] * 3;
      const ux = Q[b] - Q[a], uy = Q[b + 1] - Q[a + 1], uz = Q[b + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const o of [a, b, c]) { M[o] += nx; M[o + 1] += ny; M[o + 2] += nz; }
    }
    for (const p of points) { const v = p * 3, l = Math.hypot(M[v], M[v + 1], M[v + 2]) || 1; M[v] /= l; M[v + 1] /= l; M[v + 2] /= l; }
    // Where the legs meet the light would catch every small pucker, so it is evened out there.
    for (let t = 0; t < 14; t++) for (const i of this.calm) {
      const v = points[i] * 3; let x = M[v], y = M[v + 1], z = M[v + 2];
      for (let k = start[i]; k < start[i + 1]; k++) { const o = to[k] * 3; x += M[o]; y += M[o + 1]; z += M[o + 2]; }
      const l = Math.hypot(x, y, z) || 1; M[v] = x / l; M[v + 1] = y / l; M[v + 2] = z / l;
    }
    g.normal.needsUpdate = g.aLift.needsUpdate = true;
    for (const t of this.trims) if (t.his === this.his && (t.his || t.style === this.style)) t.fit();
  }

  /** The place on the rest body that a straight line meets first. */
  meets(o, d) {
    const { rest } = this.figure, I = this.near; let best = null, far = 9;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const e = [rest[b] - rest[a], rest[b + 1] - rest[a + 1], rest[b + 2] - rest[a + 2]], f = [rest[c] - rest[a], rest[c + 1] - rest[a + 1], rest[c + 2] - rest[a + 2]];
      const px = d[1] * f[2] - d[2] * f[1], py = d[2] * f[0] - d[0] * f[2], pz = d[0] * f[1] - d[1] * f[0], det = e[0] * px + e[1] * py + e[2] * pz;
      if (Math.abs(det) < 1e-12) continue;
      const s0 = o[0] - rest[a], s1 = o[1] - rest[a + 1], s2 = o[2] - rest[a + 2], u = (s0 * px + s1 * py + s2 * pz) / det;
      if (u < -1e-6 || u > 1.000001) continue;
      const qx = s1 * e[2] - s2 * e[1], qy = s2 * e[0] - s0 * e[2], qz = s0 * e[1] - s1 * e[0], v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < -1e-6 || u + v > 1.000001) continue;
      const k = (f[0] * qx + f[1] * qy + f[2] * qz) / det;
      if (k > 0 && k < far) { far = k; best = { i: [I[t], I[t + 1], I[t + 2]], w: [1 - u - v, u, v], p: [o[0] + d[0] * k, o[1] + d[1] * k, o[2] + d[2] * k] }; }
    }
    return best;
  }

  pieces() {
    const { uBust: B, uHip: H, uShoulder: S } = this.at, straps = [], buckles = [], cord = [], tips = [], ties = [], band = [];
    for (const s of [1, -1]) {
      // From the point of the cup, over the shoulder, to the band behind.
      const front = this.meets([0, B.y + RISE - 0.004, S.z], [s * Math.sin(PEAK), 0, Math.cos(PEAK)]).p, foot = B.z + 0.004, core = [B.y + 0.03, S.z], spots = [];
      const from = Math.atan2(front[1] - core[0], front[2] - core[1]), till = Math.PI + 1;
      for (let i = 0; i <= 90; i++) {
        const t = i / 90, a = from + (till - from) * t, x = s * (Math.abs(front[0]) + (0.070 - Math.abs(front[0])) * ramp(0, 0.45, t) - 0.016 * ramp(0.5, 1, t));
        const hit = this.meets([x, core[0], core[1]], [0, Math.sin(a), Math.cos(a)]);
        if (!hit || (t > 0.5 && hit.p[1] < foot)) continue;
        spots.push({ ...hit, lift: i < 2 ? 0.0012 : 0.0017 });
      }
      straps.push({ spots, wide: 0.0029, deep: 0.0013, taut: 60 });
      const nth = (f) => Math.round(f * (spots.length - 1));
      for (const [f, wide, w] of [[0.74, 0.0044, 1]]) buckles.push({ spots: spots.slice(nth(f), nth(f) + 1 + w).map((q) => ({ ...q, lift: 0.0021 })), wide, deep: 0.0017 });
      // Tied at each hip: two loops and two tails.
      const side = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([z, y, l]) => new THREE.Vector3(z, H.y - 0.007 + y, l))).getPoints(n).map((p) => ({ ...this.meets([s * 0.5, p.y, H.w + p.x], [-s, 0, 0]), lift: p.z + THICK }));
      for (const q of [1, -1]) {
        ties.push({ spots: side([[0, 0, 0.0035], [0.010 * q, 0.005, 0.006], [0.024 * q, 0.005, 0.0055], [0.031 * q, -0.005, 0.004], [0.023 * q, -0.013, 0.0035], [0.009 * q, -0.007, 0.0045], [0, 0, 0.004]], 32), wide: 0.0019, deep: 0.0013 });
        ties.push({ spots: side([[0, 0, 0.0035], [0.005 * q, -0.018, 0.0035], [0.011 * q, -0.042, 0.0025], [0.010 * q, q > 0 ? -0.074 : -0.064, 0.0022]], 24), wide: 0.0019, deep: 0.0012, round: true });
      }
      ties.push({ spots: side([[-0.005, 0.0005, 0.0055], [0.005, -0.0005, 0.0055]], 6), wide: 0.0036, deep: 0.0026, round: true });
      // His drawcord: out of an eyelet, into a bow, and a tail that hangs.
      const lay = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, y, l]) => new THREE.Vector3(s * x, H.y - 0.004 + y, l))).getPoints(n).map((p) => ({ ...this.meets([p.x, p.y, 0.4], [0, 0, -1]), lift: p.z + THICK }));
      cord.push({ spots: lay([[0.019, 0.001, 0], [0.012, -0.002, 0.003], [0.001, -0.006, 0.004]], 8), wide: 0.0017, deep: 0.0015 });
      cord.push({ spots: lay([[0.001, -0.006, 0.004], [0.016, -0.005, 0.007], [0.031, -0.015, 0.006], [0.034, -0.028, 0.004], [0.023, -0.031, 0.004], [0.010, -0.019, 0.005], [0.001, -0.007, 0.005]], 34), wide: 0.0017, deep: 0.0015 });
      const tail = lay([[0.001, -0.006, 0.004], [0.006, -0.022, 0.0035], [0.012, -0.045, 0.003], [s > 0 ? 0.010 : 0.015, s > 0 ? -0.072 : -0.064, 0.003]], 24);
      cord.push({ spots: tail, wide: 0.0017, deep: 0.0015 });
      tips.push({ spots: tail.slice(-5), wide: 0.0021, deep: 0.0019, round: true });
      tips.push({ spots: lay([[0.0165, 0.001, 0.0006], [0.0215, 0.001, 0.0006]], 6), wide: 0.0028, deep: 0.0008, round: true });
      if (s > 0) cord.push({ spots: lay([[-0.0045, -0.0055, 0.006], [0.0045, -0.0065, 0.006]], 6), wide: 0.0033, deep: 0.0026, round: true });
    }
    // The cord the cups are threaded on, right round and closed with a small clasp behind.
    const round = Array.from({ length: 97 }, (_, i) => { const a = Math.PI + (i / 96) * Math.PI * 2; return { ...this.meets([0, B.z + 0.002, S.z], [Math.sin(a), 0, Math.cos(a)]), lift: 0.0022 }; });
    band.push({ spots: round, wide: 0.0026, deep: 0.0017, taut: 6 });
    buckles.push({ spots: [94, 95, 96].map((i) => ({ ...round[i], lift: 0.0026 })).concat([1, 2].map((i) => ({ ...round[i], lift: 0.0026 }))), wide: 0.0044, deep: 0.002, round: true });
    const metal = () => new THREE.MeshStandardMaterial({ color: '#d4d4d4', metalness: 0.9, roughness: 0.28 });
    this.strap = new THREE.MeshPhysicalMaterial({ roughness: 0.66, sheen: 0.5, sheenRoughness: 0.45, specularIntensity: 0.35 });
    this.trims = [[straps, this.strap, false], [band, this.strap, false], [ties, this.strap.clone(), false, true], [buckles, metal(), false], [cord, new THREE.MeshStandardMaterial({ color: '#ededed', roughness: 0.85 }), true], [tips, metal(), true]]
      .map(([runs, m, his, low]) => { const t = new Trim(this, runs, m); t.his = his; t.low = low; this.figure.group.add(t.mesh); t.style = 0; return t; });
  }

  /** Set the stones, the first time they are wanted. Returns the ones above and the ones below. */
  stones() {
    const { rest, body } = this.figure, { uBust: B, uHip: H, uShoulder: S } = this.at, line = Line(this.at), I = this.near, groups = [[], []], taken = new Map(), CELL = 0.0155;
    let seed = 7; const any = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // Pick triangles by their size, so that stones fall evenly.
    const sum = new Float64Array(I.length / 3); let all = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], e = [0, 1, 2].map((k) => rest[b + k] - rest[a + k]), f = [0, 1, 2].map((k) => rest[c + k] - rest[a + k]), y = rest[a + 1];
      if (y > H.x + 0.02 && (y < H.y + 0.06 || y > B.z - 0.01) && y < B.y + 0.06) all += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
      sum[t / 3] = all;
    }
    for (let n = 0; n < 160000; n++) {
      const want = any() * all; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < want) lo = m + 1; else hi = m; }
      let u = any(), v = any(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const A = I[lo * 3], D = I[lo * 3 + 1], E = I[lo * 3 + 2], q0 = 1 - u - v, at = (k) => rest[A * 3 + k] * q0 + rest[D * 3 + k] * u + rest[E * 3 + k] * v;
      const x = at(0), y = at(1), z = at(2), arm = Math.abs(body.arm[A]) * q0 + Math.abs(body.arm[D]) * u + Math.abs(body.arm[E]) * v;
      const chance = any(), size = any(), turn = any() * 6.3, clear = any(), upper = y > B.z - 0.02, a = Math.atan2(Math.abs(x), z - (upper ? S.z : H.w));
      const top = upper ? line.heart(a) : line.vee(a), low = upper ? line.beneath(a) : line.high(Math.abs(x), z - H.w), down = top - y;
      if (down < 0.0075 || y - low < 0.0080 || arm > 0.45) continue;
      // How far down the piece, and so how far from its neighbours.
      const far = upper ? down / (top - low) : down / (a > 2 ? 0.035 : 0.062), gap = 0.0026 + 0.0125 * clamp(far, 0, 1) ** 1.25;
      if (far > 0.97 || chance < ramp(0.55, 1.05, far)) continue;
      const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL), key = (p, q, r) => (p + 500) * 1e6 + (q + 500) * 1e3 + r + 500; let free = true;
      for (let p = cx - 1; free && p <= cx + 1; p++) for (let q = cy - 1; free && q <= cy + 1; q++) for (let r = cz - 1; free && r <= cz + 1; r++) { const near = taken.get(key(p, q, r)); if (near) for (const o of near) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 + (o[2] - z) ** 2 < gap * gap) { free = false; break; } }
      if (!free) continue;
      const home = key(cx, cy, cz); if (!taken.has(home)) taken.set(home, []); taken.get(home).push([x, y, z]);
      groups[upper ? 0 : 1].push({ i: [A, D, E], w: [q0, u, v], turn, size: 0.0009 + 0.0006 * size * size, clear: clear > 0.62 ? 1 : 0.15 + 0.6 * clear });
    }
    groups.forEach((spots, k) => { const t = new Crystals(this, spots); t.his = false; t.low = k === 1; t.style = 1; t.stones = true; this.figure.group.add(t.mesh); this.trims.push(t); });
  }

  /** Put on in a colour, with its edges in another, or take off with null. The build decides which cut. The
   *  upper half is left off under a top, or its straps show at the neck. `under` other clothes his shorts
   *  are cut short and close, and her ties are left off, or they show. */
  wear(cloth, upper = true, under = false) {
    const his = this.figure.form > 0.5;
    this.uniforms.uUpper.value = upper ? 1 : 0;
    this.uniforms.uHis.value = his ? 1 : 0;
    this.mesh.visible = Boolean(cloth);
    const style = !his && cloth?.style === 'bandeau' ? 1 : 0, fresh = style && !this.trims.some((t) => t.stones);
    if (fresh) this.stones();
    this.uniforms.uStyle.value = style;
    Object.assign(this.mesh.material, style ? { roughness: 0.54, specularIntensity: 0.6 } : { roughness: 0.66, specularIntensity: 0.35 }); // smooth satin, or matt rib
    if (cloth) { this.mesh.material.color.set(cloth.color); this.uniforms.uEdge.value.set(cloth.edge); for (const t of this.trims) if (t.stones) { if (style && t.color !== cloth.color) t.dye(t.color = cloth.color); } else if (t.mesh.material.isMeshPhysicalMaterial) t.mesh.material.color.set(cloth.edge); }
    this.uniforms.uUnder.value = under ? 1 : 0;
    if (fresh || his !== this.his || under !== this.under || style !== this.style) { this.his = his; this.under = under; this.style = style; this.fit(); }
    for (const t of this.trims) t.mesh.visible = Boolean(cloth) && t.his === his && (his || t.style === style) && (his || t.low ? !under : upper);
    this.figure.stage.invalidate();
  }
}
