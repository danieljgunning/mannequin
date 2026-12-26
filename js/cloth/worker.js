// Background thread: cuts garments and runs the cloth, so the page never waits.
import { measureBody, cutGarment } from './cut.js';
import { Collider, Garment, World, gateOf } from './solver.js';

const world = new World();
let body = null, tailor = null, angle = 0;

/** Skin and inner layers sit in a little wherever something is worn over them. */
const SKIN = 0.0065, LAYER = 0.005;
/** Which skin a garment covers, from 0 at its edges to 1 well inside. `fall` is how far its hem
 *  hangs below where it was cut. A garment is not recut when the body changes, so this goes by
 *  the body it was cut on. */
function coverage(mesh, fall = 0) {
  const P = (mesh.cutOn ||= body.positions), out = new Float32Array(body.arm.length), { waist } = mesh.marks, long = Math.max(0.05, waist - mesh.hem);
  for (let i = 0; i < out.length; i++) { const y = P[i * 3 + 1], k = (mesh.covers(P[i * 3], y + fall * Math.max(0, Math.min(1, (waist - y) / long)), P[i * 3 + 2], Math.abs(body.arm[i])) - 0.003) / 0.03; out[i] = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); }
  return out;
}
function tuck() {
  const all = world.list(), skin = new Float32Array(body.arm.length), cloth = {};
  for (let i = 0; i < skin.length; i++) { let most = 0, sum = 0; for (const g of all) { const a = g.cover[i]; sum += a; if (a > most) most = a; } skin[i] = most * SKIN + (sum - most) * LAYER; }
  // Cloth borrows the answer from the skin it was cut round.
  for (const g of all) { const out = (cloth[g.id] = new Float32Array(g.n)); for (const o of all) if (o.layer > g.layer) for (let i = 0; i < g.n; i++) out[i] += LAYER * o.cover[g.tie[i * 3]]; }
  postMessage({ type: 'tuck', skin, cloth });
}

/** Once cloth has settled, go by where the hems really are. */
function settleHems() {
  let changed = false;
  for (const g of world.garments.values()) {
    if (g.hemmed) continue;
    const drops = [];
    for (let i = 0; i < g.n; i++) if (g.mesh.tail[i] < 0.012 && !(g.mesh.part?.[i] > 0.4)) drops.push(g.shape[i * 3 + 1] - g.x[i * 3 + 1]);
    drops.sort((a, b) => a - b);
    g.hemmed = changed = true; g.cover = coverage(g.mesh, Math.max(0, drops[drops.length >> 3] || 0));
  }
  if (changed) tuck();
}

/** The posed forearm and hand as three slabs, for keeping skirts on the inside of them. */
function armGuard() {
  const J = body.joints, S = J['l-shoulder'], c = Math.cos(angle), s = Math.sin(angle), P = body.collider.p;
  const pose = ([x, y, z]) => [S[0] + (x - S[0]) * c - (y - S[1]) * s, S[1] + (x - S[0]) * s + (y - S[1]) * c, z];
  const E = pose(J['l-elbow']), H = pose(J['l-hand']), M = E.map((v, i) => (v + pose(S)[i]) / 2), l = Math.hypot(H[0] - E[0], H[1] - E[1], H[2] - E[2]), T = H.map((v, i) => v + ((v - E[i]) / l) * 0.19);
  return [[M, E], [E, H], [H, T]].map(([a, b]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1e-6, g = { a, b, dx, dy, len2: len * len, nx: dy / len, ny: -dx / len, deep: 0, wide: 0 };
    for (let i = 0; i < body.arm.length; i += 2) {
      if (body.arm[i] < 0.98) continue;
      const x = P[i * 3] - a[0], y = P[i * 3 + 1] - a[1], t = (x * dx + y * dy) / g.len2;
      if (t < 0 || t > 1) continue;
      const z = Math.abs(P[i * 3 + 2] - a[2] - (b[2] - a[2]) * t), d = (x - dx * t) * g.nx + (y - dy * t) * g.ny;
      if (z > g.wide) g.wide = z; if (d > g.deep) g.deep = d;
    }
    g.wide += 0.012; g.deep += 0.009;
    return g;
  });
}

const poseInto = (src, arm, out, share = 1) => {
  const [sx, sy] = body.joints['l-shoulder'];
  for (let i = 0; i < arm.length; i++) {
    const w = arm[i], o = i * 3;
    out[o + 2] = src[o + 2];
    if (!w) { out[o] = src[o]; out[o + 1] = src[o + 1]; continue; }
    const c = Math.cos(angle * share * w), s = Math.sin(angle * share * w), px = w > 0 ? sx : -sx, x = src[o] - px, y = src[o + 1] - sy;
    out[o] = px + x * c - y * s; out[o + 1] = sy + x * s + y * c;
  }
  return out;
};

function reshape(m) {
  body.positions = m.positions; body.posed = m.posed; body.normals = m.normals; body.joints = m.joints; body.top = m.top; angle = body.angle = m.angle; body.bent = m.bent; body.stood = m.stood; body.solid = m.solid; world.gate = m.gate || null; world.floor = body.floor = m.floor || 0;
  body.collider.move(m.solid || m.posed, m.normals, body.arm, m.joints.crotch[1]);
  tailor = null;
  world.guard = m.bent ? null : armGuard(); // those slabs are for arms that hang
  for (const g of world.garments.values()) { g.refit(body); g.hemmed = false; }
}
/** How many steps to take between two bodies, so that nothing moves over about a centimetre. */
function strides(a, b) {
  let most = 0;
  for (let i = 0; i < a.length; i += 9) most = Math.max(most, (a[i] - b[i]) ** 2 + (a[i + 1] - b[i + 1]) ** 2 + (a[i + 2] - b[i + 2]) ** 2);
  return most < 0.0004 ? 1 : Math.min(10, Math.ceil(Math.sqrt(most) / 0.01));
}
function between(a, b, t) {
  const mix = (p, q) => { const o = new Float32Array(p.length); for (let i = 0; i < o.length; i++) o[i] = p[i] + (q[i] - p[i]) * t; return o; };
  const joints = {}; for (const j in b.joints) joints[j] = a.joints[j].map((v, i) => v + (b.joints[j][i] - v) * t);
  return { positions: mix(a.positions, b.positions), posed: mix(a.posed, b.posed), normals: mix(a.normals, b.normals), joints, bent: a.bent || b.bent, stood: mix(a.stood, b.stood), solid: b.solid && mix(a.solid || a.posed, b.solid), floor: b.floor, gate: b.gate, top: a.top + (b.top - a.top) * t, angle: a.angle + (b.angle - a.angle) * t };
}

/** A wide trouser leg is cut straight through the foot. So she steps into it: the toes start out pointing down
 *  through the floor, and come up under the front of the hem and carry it with them. */
function stepIn() {
  const p = body.solid || body.posed, n = p.length / 3, mid = [0, 0, 0, 0, 0, 0], down = new Float32Array(n), STEPS = 13, { gate } = world; world.gate = null;
  for (let v = 0; v < n; v++) { const o = v * 3, y = body.posed[o + 1]; if (y > 0.13 && y < 0.18) { const s = body.positions[o] > 0 ? 3 : 0; mid[s] += p[o]; mid[s + 1] += p[o + 2]; mid[s + 2]++; } }
  for (let v = 0; v < n; v++) { const o = v * 3; if (body.posed[o + 1] > 0.16) continue; const s = body.positions[o] > 0 ? 3 : 0, r = (Math.hypot(p[o] - mid[s] / mid[s + 2], p[o + 2] - mid[s + 1] / mid[s + 2]) - 0.042) / 0.03, k = Math.max(0, Math.min(1, r)); down[v] = 0.18 * k * k * (3 - 2 * k); }
  const at = p.slice();
  for (let k = 0; k <= STEPS; k++) {
    for (let v = 0; v < n; v++) if (down[v]) at[v * 3 + 1] = p[v * 3 + 1] - down[v] * (1 - k / STEPS);
    body.collider.move(k < STEPS ? at : p, body.normals, body.arm, body.joints.crotch[1]);
    if (k < STEPS) world.step();
  }
  world.gate = gate;
}

const handlers = {
  init({ index, arm }) { body = { arm, collider: new Collider(index, arm.length), pose: poseInto }; world.collider = body.collider; },
  body(m) {
    m.stood ||= m.posed; gateOf(m.gate); // the same body before the pose
    const was = body.positions && world.garments.size ? { ...body, angle } : null, steps = was ? strides(was.posed, m.posed) : 1;
    // A slider clicked from one end to the other would jump an arm clean out of its sleeve, so
    // a big change is walked through in small steps, the way a slow drag would do it.
    for (let k = 1; k < steps; k++) { reshape(between(was, m, k / steps)); world.step(); world.step(); }
    reshape(m);
  },
  dress({ id, key, kind, opts, layer, fabric }) {
    tailor ||= measureBody(body);
    const mesh = cutGarment(tailor, kind, opts), g = new Garment(id, mesh, layer, body);
    g.setFabric(fabric); g.key = key; g.cover = coverage(mesh);
    world.garments.set(id, g);
    world.forget(); world.wakeAll(); if (mesh.feet) stepIn();
    const { index, position, edge, head, tail, lay, round, marks } = mesh;
    postMessage({ type: 'cut', id, key, index, rest: position, edge, head, tail, lay, round, marks, x: g.x.slice() });
    tuck();
  },
  undress({ id }) { world.garments.delete(id); world.forget(); world.wakeAll(); tuck(); },
  fabric({ id, fabric }) { world.forget(); world.garments.get(id)?.setFabric(fabric); },
  air({ gust, angle: a }) { world.gust = gust; world.windAngle = a; world.wakeAll(); },
  grab({ id, at }) {
    const g = world.garments.get(id);
    if (!g) return;
    const points = [];
    for (let i = 0; i < g.n; i++) { const dx = g.x[i * 3] - at[0], dy = g.x[i * 3 + 1] - at[1], dz = g.x[i * 3 + 2] - at[2], d = Math.hypot(dx, dy, dz); if (d < 0.04) points.push([i, 0.35 * (1 - d / 0.04), dx, dy, dz]); }
    world.grab = { id, at, points }; world.forget(); world.wakeAll();
  },
  drag({ at }) { if (world.grab) world.grab.at = at; world.garments.get(world.grab?.id)?.wake(); },
  release() { world.grab = null; world.wakeAll(); },
  tick({ steps, spin, turn, settling, heading = 0 }) {
    world.heading = heading;
    world.spin = spin; world.turn = turn; world.settling = settling;
    if (Math.abs(spin) > 0.01 || Math.abs(turn) > 0.05) world.wakeAll();
    const t = performance.now();
    let ran = 0;
    if (!world.still()) for (; ran < steps; ran++) { world.step(); if (!settling && performance.now() - t > 14) { ran++; break; } }
    if (ran && world.still()) settleHems();
    const cloth = ran ? world.list().filter((g) => g.moved).map((g) => { g.moved = false; return { id: g.id, key: g.key, x: g.x.slice() }; }) : [];
    postMessage({ type: 'frame', cloth, still: world.still(), settling, ms: performance.now() - t, ran }, cloth.map((c) => c.x.buffer));
  },
};
onmessage = (e) => handlers[e.data.type](e.data);
