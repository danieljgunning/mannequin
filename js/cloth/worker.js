// Background thread: cuts garments and runs the cloth, so the page never waits.
import { measureBody, cutGarment, covering } from './cut.js';
import { Collider, Garment, World, gateOf } from './solver.js';
import { Smoother } from './smooth.js';
import { ready } from './heap.js';
import { digest, keep, recall, written } from '../kept.js';

const world = new World(), making = written('recipes.js', 'cloth/cut.js', 'cloth/mesher.js', 'cloth/solver.js', 'cloth/cloth.wasm', 'cloth/worker.js');
let body = null, tailor = null, angle = 0;
/** The body's measurements, taken when they are first wanted. */
const measured = () => (tailor ||= ((b) => () => (b.sizes ||= measureBody(b)))({ ...body, sizes: null }));

/** Skin and inner layers sit in a little wherever something is worn over them. */
const SKIN = 0.0065, LAYER = 0.005;
/** Which skin a garment covers, from 0 at its edges to 1 well inside. `fall` is how far its hem
 *  hangs below where it was cut. A garment is not recut when the body changes, so this goes by
 *  the body it was cut on. */
function coverage(mesh, fall = 0) {
  const P = mesh.cutOn, covers = (mesh.covers ||= mesh.inside()), out = new Float32Array(body.arm.length), { waist } = mesh.marks, long = Math.max(0.05, waist - mesh.hem);
  for (let i = 0; i < out.length; i++) { const y = P[i * 3 + 1], k = (covers(P[i * 3], y + fall * Math.max(0, Math.min(1, (waist - y) / long)), P[i * 3 + 2], Math.abs(body.arm[i])) - 0.003) / 0.03; out[i] = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k); }
  return out;
}
function tuck() {
  const all = world.list(), skin = new Float32Array(body.arm.length), cloth = {};
  for (let i = 0; i < skin.length; i++) { let most = 0, sum = 0; for (const g of all) { const a = g.cover[i]; sum += a; if (a > most) most = a; } skin[i] = most * SKIN + (sum - most) * LAYER; }
  // Cloth borrows the answer from the skin it was cut round.
  for (const g of all) { const out = (cloth[g.id] = new Float32Array(g.n)); for (const o of all) if (o.layer > g.layer) for (let i = 0; i < g.n; i++) out[i] += LAYER * o.cover[g.tie[i * 3]]; cloth[g.id] = g.net.run(out, new Float32Array(g.net.count), 1); }
  postMessage({ type: 'tuck', skin, cloth });
}

let spare = []; // lists of numbers the page has finished with, to fill again
const blank = (n) => { const i = spare.findIndex((a) => a.length === n); return i < 0 ? new Float32Array(n) : spare.splice(i, 1)[0]; };
/** A garment as it is drawn: smoothed, with its edges turned under and the way every point faces. `x` is the net itself, for what is sewn on. */
function drawn({ id, key, net, x, ease, thick }) {
  return { id, key, x: net.three(x, blank(net.n * 3)), ...net.draw(x, ease, thick, blank(net.count * 3), blank(net.count * 3)) };
}
const buffers = (o) => Object.values(o).filter((a) => a.buffer).map((a) => a.buffer);

/** Once cloth has settled, go by where the hems really are. */
function settleHems() {
  let changed = false;
  for (const g of world.garments.values()) {
    if (g.hemmed) continue;
    const drops = [];
    for (let i = 0; i < g.n; i++) if (g.mesh.tail[i] < 0.012 && !(g.mesh.part?.[i] > 0.4)) drops.push(g.shape[i * 3 + 1] - g.x[i * 4 + 1]);
    drops.sort((a, b) => a - b);
    g.hemmed = changed = true; g.cover = coverage(g.mesh, Math.max(0, drops[drops.length >> 3] || 0));
  }
  if (changed) tuck();
}

const shape = () => (body.mark ||= digest(body.positions));
/** What clothes are being worn on what, to know them by next time. It is nothing if one was cut before the body last changed: that would be cut afresh. */
const outfit = () => (world.list().every((g) => g.cutFor === shape()) ? digest(...world.list().map((g) => g.mark), body.posed, body.solid, world.gate?.p, `${world.floor}`) : null);
/** Hang the clothes the way they hung when they had settled before, if they ever have. */
async function hangAsBefore() {
  const key = outfit(), was = key && (await recall(key)); if (!was) return false;
  for (const g of world.garments.values()) { const { x, cover } = was[g.id]; g.x.set(x); g.prev.set(x); g.v.fill(0); g.normals(); g.rested = x; g.cover = cover; g.hemmed = g.moved = g.asleep = true; }
  return true;
}
let plain = true; // whether the clothes have only been put on, and not blown about or pulled
function keepHang() {
  const key = plain && outfit(); if (!key || key === keepHang.last) return; keepHang.last = key;
  for (const g of world.garments.values()) if (g.unkept) { const { covers, inside, cutOn, ...mesh } = g.mesh; keep(g.mark, mesh); g.unkept = false; }
  keep(key, Object.fromEntries([...world.garments.values()].map((g) => [g.id, { x: g.x.slice(), cover: g.cover }])));
}

/** The posed forearm and hand as three slabs, for keeping skirts on the inside of them. */
function armGuard() {
  const J = body.joints, S = J['l-shoulder'], c = Math.cos(angle), s = Math.sin(angle), P = body.solid || body.posed;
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
  const posed = m.positions === body.positions && m.angle === angle; // the same shape, only in another pose
  body.positions = m.positions; body.posed = m.posed; body.normals = m.normals; body.joints = m.joints; body.top = m.top; angle = body.angle = m.angle; body.bent = m.bent; body.stood = m.stood; body.solid = m.solid; world.gate = m.gate || null; world.floor = body.floor = m.floor || 0;
  body.collider.move(m.solid || m.posed, m.normals, body.arm, m.joints.crotch[1], posed);
  if (!posed) tailor = body.mark = null; plain = true;
  world.guard = m.bent ? null : armGuard(); // those slabs are for arms that hang
  for (const g of world.garments.values()) { g.refit(body, false, posed); g.hemmed = false; }
}
/** How many steps to take between two bodies, so that nothing moves over about a centimetre, or a little more if the clothes only have to follow it into a pose. */
function strides(a, b, far) {
  let most = 0;
  for (let i = 0; i < a.length; i += 9) most = Math.max(most, (a[i] - b[i]) ** 2 + (a[i + 1] - b[i + 1]) ** 2 + (a[i + 2] - b[i + 2]) ** 2);
  return most < 4 * far * far ? 1 : Math.min(10, Math.ceil(Math.sqrt(most) / far));
}
function between(a, b, t) {
  const mix = (p, q) => { const o = new Float32Array(p.length); for (let i = 0; i < o.length; i++) o[i] = p[i] + (q[i] - p[i]) * t; return o; };
  const joints = {}; for (const j in b.joints) joints[j] = a.joints[j].map((v, i) => v + (b.joints[j][i] - v) * t);
  return { positions: a.positions === b.positions ? a.positions : mix(a.positions, b.positions), posed: mix(a.posed, b.posed), normals: mix(a.normals, b.normals), joints, bent: a.bent || b.bent, stood: mix(a.stood, b.stood), solid: b.solid && mix(a.solid || a.posed, b.solid), floor: b.floor, gate: b.gate, top: a.top + (b.top - a.top) * t, angle: a.angle + (b.angle - a.angle) * t };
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

/** Cloth has to keep up with the clock on every device. There are sixty pictures a second, so moving it by one has to take well under 16 ms. What it is
 *  made of are small steps, and fewer of those let it stretch: sleeves come down over the hands. So as time gets short there are as many as long as can be, but
 *  folds, and what is near, are seen to only at every second one, third one and so on. That is most of the work. What it hangs like afterwards is either the way
 *  it hung before, or worked out in full (`careful`). Touching must be seen to at least once in every sixtieth of a second, however slow the device, and
 *  twice where cloth moves fast (`fast`, and `feel` in solver.js): any less, and legs come out through the jeans in a spin. */
const ROOM = 9.5, WAYS = [[1, 1], [1, 2], [1, 3], [1, 5], [0.8, 4], [0.8, 8], [0.6, 6], [0.4, 4], [0.3, 3]], cost = (parts, rare) => parts * 0.3 + Math.ceil(parts / rare) * 0.7, pace = {
  each: 0.4, rest: 2.5, spent: 0, // ms for a step with everything in it, for the rest, and what the body took since. After that the page has more to do as well
  parts(full, fast) { const room = ROOM - this.rest - this.spent; let way; for (const [k, rare] of WAYS) { way = [Math.max(2, Math.round(full * (fast ? Math.max(k, 0.4) : k))), rare]; if (cost(...way) * this.each <= room) break; } return way; },
  easy(full) { return this.rest + this.each * full < 14; }, // whether there is time for all of them anyway, which is best for clothes just put on
  took(parts, solving, drawing) { const e = solving / parts, r = drawing; this.each += (e - this.each) * 0.15; this.rest += (r - this.rest) * 0.15; }, // that includes looking round for what is near
};

const handlers = {
  init({ index, arm }) { body = { arm, index, collider: new Collider(index, arm.length), pose: poseInto }; world.collider = body.collider; },
  body(m) {
    m.positions ||= body.positions; m.stood ||= m.posed; gateOf(m.gate); // the same body before the pose
    const { gate } = world, was = body.positions && world.garments.size ? { ...body, angle } : null, steps = was ? strides(was.posed, m.posed, m.positions === was.positions && m.angle === was.angle ? 0.025 : 0.01) : 1, t = performance.now();
    // A slider clicked from one end to the other would jump an arm clean out of its sleeve, so
    // a big change is walked through in small steps, the way a slow drag would do it.
    for (let k = 1; k < steps; k++) { reshape(between(was, m, k / steps)); world.step(1, 8, 2); world.step(1, 8, 2); }
    reshape(m); gate?.block.free(); pace.spent += performance.now() - t;
  },
  async dress({ id, key, kind, opts, layer, fabric, ease, thick }) {
    const sizes = measured(), made = await making, mark = made && digest(made, kind, JSON.stringify(opts), shape()), before = mark && (await recall(mark)), mesh = before || cutGarment(sizes(), kind, opts);
    mesh.cutOn = body.positions; mesh.inside = () => covering(sizes(), kind, opts); plain = true;
    world.remove(id); const g = new Garment(id, mesh, layer, body);
    g.setFabric(fabric); g.key = key; g.mark = mark; g.cutFor = shape(); g.unkept = !before; spare = [];
    const net = (g.net = new Smoother(mesh.index, g.n)), info = new Float32Array(g.n * 4); g.ease = ease; g.thick = thick;
    world.garments.set(id, g);
    world.forget(); world.wakeAll(); if (!mark || !(await hangAsBefore())) { g.cover = coverage(mesh); if (mesh.feet && !mesh.open) stepIn(); }
    const { index, position, edge, head, tail, lay, round, marks } = mesh;
    for (let i = 0; i < g.n; i++) info.set([round ? round[i * 2] : edge[i], round ? round[i * 2 + 1] : 0, head[i], tail[i]], i * 4);
    const whole = (a, size) => net.run(a, new Float32Array(net.count * size), size), look = { index: net.index, aRest: whole(position, 3), aLay: whole(lay, 4), aInfo: whole(info, 4), ...drawn(g) };
    postMessage({ type: 'cut', marks, skin: net.skin, net: { index, rest: position, head }, ...look }, buffers(look));
    tuck();
  },
  async undress({ id }) { world.remove(id); world.forget(); world.wakeAll(); if (world.garments.size) await hangAsBefore(); tuck(); },
  air({ gust, angle: a }) { if (!gust && !world.gust) return; plain = false; world.gust = gust; world.windAngle = a; world.wakeAll(); },
  grab({ id, at }) {
    const g = world.garments.get(id);
    if (!g) return;
    const points = [];
    for (let i = 0; i < g.n; i++) { const dx = g.x[i * 4] - at[0], dy = g.x[i * 4 + 1] - at[1], dz = g.x[i * 4 + 2] - at[2], d = Math.hypot(dx, dy, dz); if (d < 0.04) points.push([i, 0.35 * (1 - d / 0.04), dx, dy, dz]); }
    world.grab = { id, at, points }; plain = false; world.forget(); world.wakeAll();
  },
  drag({ at }) { if (world.grab) world.grab.at = at; world.garments.get(world.grab?.id)?.wake(); },
  release() { world.grab = null; world.wakeAll(); },
  tick({ steps, spin, turn, settling, heading = 0, done = [] }) {
    spare.push(...done);
    world.heading = heading;
    world.spin = spin; world.turn = turn; world.settling = settling;
    if (Math.abs(spin) > 0.01 || Math.abs(turn) > 0.05) { plain = false; world.wakeAll(); }
    const t = performance.now(); let ran = 0, parts = 0, rare = 1;
    if (world.still()); else if (settling) for (; ran < steps; ran++) { world.step(); if (performance.now() - t > 500) { ran++; break; } }
    else if (!pace.spent && (world.careful || (plain && pace.easy(world.full)))) { ran = 1; world.step(); } else { ran = Math.min(steps, 4); [parts, rare] = pace.parts(world.full * ran, Math.abs(spin) > 1 || world.grab); world.step(ran, parts, rare); }
    const solved = performance.now();
    if (ran && world.still()) { settleHems(); keepHang(); }
    const cloth = world.list().filter((g) => g.moved).map((g) => { g.moved = false; return drawn(g); });
    if (ran && !settling) pace.took(cost(world.parts, rare), solved - t - world.looked, performance.now() - solved + world.looked);
    pace.spent = 0;
    postMessage({ type: 'frame', cloth, still: world.still(), settling }, cloth.flatMap(buffers));
  },
};
/** One thing at a time, in the order asked, though some of them have to wait for what was kept. */
let line = ready;
onmessage = (e) => { line = line.then(() => handlers[e.data.type](e.data)).catch(reportError); };
