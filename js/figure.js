// The mannequin on the turntable: skin, live measurements and the tape measure.
import * as THREE from 'three';
import { BODY_DEFAULT, Skin, calmed } from './body.js';
import { skinMaterial, tuckedDepth } from './skin.js';
import { Poser, stance } from './pose.js';

/** Room enough for her and all that she can wear, so that it needn't be measured for every picture. */
export const ROUND = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; h.pop(); } h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half(pts.reverse())];
}

export class Figure {
  constructor(stage, body) {
    this.stage = stage; this.body = body;
    this.group = new THREE.Group();
    stage.turntable.add(this.group);
    // Where each point is on his plain body, arms down, for drawing his muscles. The last number leaves the arms out.
    body.shape({ ...BODY_DEFAULT, form: 1 }); const his = Float32Array.from({ length: body.count * 4 }, (_, i) => (i % 4 < 3 ? body.posed[(i >> 2) * 3 + (i % 4)] : 1 - Math.abs(body.arm[i >> 2])));
    // The rest pose is what tattoos are stored against, so it never changes.
    body.shape(BODY_DEFAULT);
    this.rest = body.positions.slice();
    this.restNormals = body.normals.slice();
    this.restJoints = structuredClone(body.joints); body.calmed = calmed(body, this.rest, this.restJoints); this.skin = new Skin(body);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(body.shown, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(body.shownNormals, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(body.index, 1));
    g.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(body.count), 1));
    g.setAttribute('aTuck', new THREE.BufferAttribute(new Float32Array(body.count), 1));
    g.setAttribute('aHis', new THREE.BufferAttribute(his, 4));
    g.setAttribute('aStood', new THREE.BufferAttribute(body.posed, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, skinMaterial());
    this.mesh.customDepthMaterial = tuckedDepth();
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.scale = 1;
    this.followers = []; // what is fitted to the body and goes with it into a pose, besides the bikini
    this.poser = new Poser(body, { positions: this.rest, joints: this.restJoints }); this.name = 'stand';
    this.buildTape();
  }

  shape(b) {
    this.body.shape(b);
    const g = this.mesh.geometry;
    const pose = stance(this.name, b.form); if (this.poser.pose !== pose) { this.move = null; this.poser.strike(pose); this.poser.take(1); } else if (this.poser.on) this.poser.solve(); // he and she stand differently
    this.redraw();
    if (this.form !== b.form) { this.form = b.form; this.body.shade(b.form, g.attributes.aShade.array); g.attributes.aShade.needsUpdate = true; }
    const { fold, crease } = this.mesh.material.userData; fold.value.set(...this.body.fold.curve); crease.value = this.body.fold.clear;
    const { under, underCrease, underMid } = this.mesh.material.userData; under.value.set(...this.body.under.curve); underCrease.value = this.body.under.clear; underMid.value = this.body.under.mid;
    // His muscles: some on the plain build, all of it at the top of the slider, and softened by weight.
    const more = (v) => Math.max(0, v); this.mesh.material.userData.brawn.value = b.form > 0.5 ? (0.5 + (b.muscle > 0 ? 0.6 : 0.42) * b.muscle) * (1 - 0.6 * more(b.weight)) * (1 - 0.5 * more(b.belly)) : 0;
    this.scale = b.height / 100 / this.body.top;
    this.stage.bodyScale = b.height / 172;
    this.place();
    this.measure();
    if (this.showing) this.showTape(this.showing);
    this.onShape?.(); for (const f of this.followers) f.fit();
  }
  /** Stand another way. It moves there over a moment, or at once. */
  strike(name, instant = false) {
    const { poser } = this, pose = stance((this.name = name), this.form);
    if (poser.pose !== pose) { poser.strike(pose); this.move = { t0: performance.now() }; }
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.move = null; this.bend(1); }
    this.stage.invalidate();
  }
  bend(t) { this.poser.take(t); this.redraw(); if (this.showing) this.showTape(this.showing); }
  redraw() { this.stale = true; this.stage.invalidate(); }
  /** Called for each picture: put the standing body, with all that is on it, into the pose. `then` is done as soon as the skin is there, before the rest. */
  tick(then) {
    if (this.move) { const m = this.move, now = performance.now(); m.gone = (m.gone || 0) + Math.min(60, now - (m.last ?? m.t0)); m.last = now; const t = Math.min(1, m.gone / 800); // never far at once, however slow the device, or an arm would jump out of its sleeve
      if (t >= 1) this.move = null; this.bend(t * t * (3 - 2 * t)); }
    if (!this.stale) { then?.(); return; }
    this.stale = false;
    const { body, poser } = this, g = this.mesh.geometry;
    this.skin.show(poser, Boolean(this.move));
    g.attributes.position.needsUpdate = g.attributes.aStood.needsUpdate = g.attributes.normal.needsUpdate = true; g.boundingSphere = ROUND;
    then?.(); this.onBend?.(poser); for (const f of this.followers) f.bend(poser);
  }
  /** Where a spot by the standing body has gone, by the nearest skin. */
  gone(p) {
    if (!this.poser.on) return p;
    let v = this.near.get(p);
    if (v === undefined) { const P = this.body.posed; let best = 9; for (let i = 0; i < P.length; i += 3) { const d = (P[i] - p[0]) ** 2 + (P[i + 1] - p[1]) ** 2 + (P[i + 2] - p[2]) ** 2; if (d < best) { best = d; v = i / 3; } } this.near.set(p, v); }
    return this.poser.carry(this.poser.turns, v * 8, p, 0, [0, 0, 0]);
  }
  /** How far each point sits in from the skin, in metres, because something covers it. */
  setTuck(depth) { const a = this.mesh.geometry.getAttribute('aTuck'); a.array.set(depth); a.needsUpdate = true; this.onTuck?.(depth); this.stage.invalidate(); }
  place() { this.group.scale.setScalar(this.scale); this.group.position.y = Math.max(0, ...this.followers.map((f) => f.lift)) * this.scale; this.stage.invalidate(); }

  /** The tape pulled snug round the body where it crosses a plane. */
  loop(o, n, want) {
    const P = this.body.posed, { arm } = this.body;
    const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 0, 1], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], pts = [];
    for (let i = 0, v = 0; i < P.length; i += 3, v++) {
      const dx = P[i] - o[0], dy = P[i + 1] - o[1], dz = P[i + 2] - o[2], d = dx * n[0] + dy * n[1] + dz * n[2];
      if (d > 0.01 || d < -0.01 || !want(P[i], arm[v], dx * dx + dy * dy + dz * dz)) continue;
      pts.push([dx * u[0] + dy * u[1] + dz * u[2], dx * w[0] + dy * w[1] + dz * w[2]]);
    }
    if (pts.length < 6) return { length: 0, points: [] };
    const h = hull(pts);
    let length = 0;
    h.forEach((p, i) => { const q = h[(i + 1) % h.length]; length += Math.hypot(p[0] - q[0], p[1] - q[1]); });
    return { length, points: h.map(([a, b]) => [o[0] + a * u[0] + b * w[0], o[1] + a * u[1] + b * w[1], o[2] + a * u[2] + b * w[2]]), n };
  }

  /** Real sizes in centimetres, with the spot on the body each one belongs to. */
  measure() {
    this.near = new WeakMap(); // for finding where each of these goes in a pose
    const J = this.body.joints, cm = this.scale * 100, m = (this.sizes = {}), angle = this.body.angle;
    const torso = (x, a) => Math.abs(a) < 0.5, leg = (x, a) => x > 0 && a === 0;
    const ring = (key, y, want = torso) => { const l = this.loop([0, y, 0], [0, 1, 0], want); let left = [0, y, 0], right = left; for (const p of l.points) { if (p[0] < left[0]) left = p; if (p[0] > right[0]) right = p; } return (m[key] = { cm: l.length * cm, loop: l, left, right }); };
    const line = (key, a, b, at) => (m[key] = { cm: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * cm, line: [a, b], left: at, right: at });
    const widest = (key, from, to, want) => { let best = null; for (let k = 0; k <= 4; k++) { const r = ring(key, from + ((to - from) * k) / 4, want); if (!best || r.cm > best.cm) best = r; } return (m[key] = best); };
    const S = J['l-shoulder'], hip = J['l-upper-leg'], knee = J['l-knee'], ankle = J['l-ankle'], P = this.body.posed;
    const crotch = J.crotch[1];
    const waistY = J.pelvis[1] + (J['spine-1'][1] - J.pelvis[1]) * 0.5;
    line('shoulders', [-S[0] * 1.1, S[1] + 0.035, S[2] + 0.02], [S[0] * 1.1, S[1] + 0.035, S[2] + 0.02], [-S[0] * 1.1, S[1] + 0.035, S[2]]);
    widest('bust', S[1] - 0.1, S[1] - 0.19); ring('waist', waistY);
    ring('belly', waistY - 0.075); widest('hips', crotch + 0.03, crotch + 0.13); m.seat = { ...ring('seat', crotch + 0.055) };
    // The neck leans, and so does a tape round it: lower at the throat, under the chin.
    { const l = this.loop([0, J.neck[1] + 0.045, 0.02], [0, 0.93, 0.367], (x) => Math.abs(x) < 0.085); m.neck = { cm: l.length * cm, loop: l, left: l.points.reduce((p, q) => (q[0] < p[0] ? q : p), [0, J.neck[1], 0]), right: l.points.reduce((p, q) => (q[0] > p[0] ? q : p), [0, J.neck[1], 0]) }; }
    widest('thighs', crotch - 0.03, crotch - 0.06, leg);
    widest('calves', knee[1] - 0.07, knee[1] - 0.16, leg);
    const front = this.front(crotch);
    line('torso', [0, J.neck[1] - 0.03, front], [0, crotch, front], [m.waist.left[0] * 1.02, waistY + 0.075, 0]);
    line('legs', [hip[0] * 0.35, crotch, 0.06], [hip[0] * 0.35, 0, 0.06], [knee[0] + 0.05, knee[1] + 0.02, knee[2]]);
    const c = Math.cos(angle), s = Math.sin(angle), pose = ([x, y, z]) => [S[0] + (x - S[0]) * c - (y - S[1]) * s, S[1] + (x - S[0]) * s + (y - S[1]) * c, z];
    const E = pose(J['l-elbow']), H = pose(J['l-hand']), mid = S.map((v, i) => v + (E[i] - v) * 0.55), dir = E.map((v, i) => v - S[i]), l = Math.hypot(...dir);
    const a = this.loop(mid, dir.map((v) => v / l), (x, w, d) => w > 0.6 && d < 0.02);
    m.arms = { cm: a.length * cm, loop: a, left: mid, right: a.points.reduce((p, q) => (q[1] + q[0] > p[1] + p[0] ? q : p), mid) };
    line('reach', S, H, [H[0], H[1], H[2]]); m.reach.line = [S, E, H]; m.reach.cm = (l + Math.hypot(H[0] - E[0], H[1] - E[1], H[2] - E[2])) * cm;
    line('height', [-0.42, 0, 0], [-0.42, this.body.top, 0], [0, this.body.top, 0]); m.height.cm = this.body.top * cm;
    m.ankle = ankle;
  }
  front(y) { const P = this.body.posed; let z = 0; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.02 && P[i + 1] > y && P[i + 1] < 1.35 && P[i + 2] > z) z = P[i + 2]; return z + 0.02; }

  buildTape() {
    const c = document.createElement('canvas'); c.width = 160; c.height = 24;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 160, 24); g.fillStyle = '#111';
    for (let i = 0; i < 10; i++) g.fillRect(i * 16, 0, i ? 2 : 5, i % 5 ? 8 : 24);
    const map = new THREE.CanvasTexture(c); map.wrapS = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    this.tape = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false }));
    this.tape.frustumCulled = false; this.tape.visible = false; this.tape.renderOrder = 50;
    this.group.add(this.tape);
  }

  /** Wrap the tape where a measurement is taken; null puts it away. */
  showTape(key) {
    this.showing = key;
    const m = key && this.sizes[key];
    this.tape.visible = Boolean(m?.loop?.points.length || m?.line);
    this.stage.invalidate();
    if (!this.tape.visible) return;
    const pos = [], uv = [], idx = [], half = 0.006;
    let path, up;
    if (m.loop) {
      const n = m.loop.n, mid = m.loop.points.reduce((s, p) => s.map((v, i) => v + p[i] / m.loop.points.length), [0, 0, 0]);
      path = m.loop.points.map((p) => { const d = p.map((v, i) => v - mid[i]), l = Math.hypot(...d); return p.map((v, i) => v + (d[i] / l) * 0.009); }); path.push(path[0]); up = n;
    } else { path = m.line; const d = path[1].map((v, i) => v - path[0][i]); up = Math.abs(d[1]) > Math.abs(d[0]) ? [1, 0, 0] : [0, 1, 0]; }
    if (this.poser.on && key !== 'height') path = path.map((p) => this.gone(p));
    let run = 0;
    path.forEach((p, i) => {
      if (i) run += Math.hypot(...p.map((v, a) => v - path[i - 1][a]));
      for (const s of [1, -1]) { pos.push(...p.map((v, a) => v + up[a] * half * s)); uv.push((run * this.scale * 100) / 10, s > 0 ? 1 : 0); }
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    const g = this.tape.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  }
}
