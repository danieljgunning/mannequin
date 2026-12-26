// Templates: whole sets of tattoos, laid out over the body. Each piece says where it goes in words the figure
// understands (a bone, how far along it, and how far round), and `fit` finds that spot on the resting skin.
import { flashArt } from './flash.js';

const V = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, flat = (v, n) => { const d = dot(v, n); return v.map((q, k) => q - n[k] * d); };

const BONES = { arm: ['l-shoulder', 'l-elbow'], forearm: ['l-elbow', 'l-hand'], thigh: ['l-upper-leg', 'l-knee'], shin: ['l-knee', 'l-ankle'] };
// On a limb: how far along it (0 to 1), and how far round: 0 is the front, 90 the outside, 180 the back.
const on = (bone) => (design, along, round, size, more) => ({ design, bone, along, round, size, ...more });
const arm = on('arm'), forearm = on('forearm'), thigh = on('thigh'), shin = on('shin');
// On the trunk: how far to the side and how high, in metres on the resting body.
const front = (design, x, y, size, more) => ({ design, x, y, face: 1, size, ...more }), back = (design, x, y, size, more) => ({ design, x, y, face: -1, size, ...more });
const pair = { pair: true }, right = { side: -1 }; // on both sides, mirrored; or only on the right. `turn` is in degrees.

export const TEMPLATES = {
  backbone: { name: 'Backbone', view: 'back', pieces: [
    back('c-spine', 0, 1.215, 40), back('c-horns', 0, 1.455, 12), back('c-crest', 0, 0.985, 24), back('c-lash', 0.125, 1.2, 24, { ...pair, turn: -8 }),
    arm('c-needle', 0.55, 150, 19, pair), forearm('c-vein', 0.45, 150, 18, pair), shin('c-sceptre', 0.32, 180, 24, pair),
  ] },
  shell: { name: 'Exoskeleton', view: 'front', pieces: [
    front('c-collar', 0, 1.365, 31), front('c-ribs', 0, 1.075, 22), arm('c-sceptre', 0.5, 70, 20, pair), forearm('c-spine', 0.48, 60, 20, pair),
    thigh('c-flame', 0.36, 15, 27, pair), shin('c-saw', 0.0, 0, 10, pair), shin('c-spine', 0.48, 0, 27, pair), back('c-wings', 0, 1.27, 32), back('c-needle', 0, 1.07, 22),
  ] },
  sleeve: { name: 'One arm', view: 'front', pieces: [
    front('c-root', 0.095, 1.335, 20, { turn: 25 }), arm('c-saw', 0.02, 75, 13), arm('c-serpent', 0.52, 50, 19), arm('c-flame', 0.55, 190, 16), arm('c-wire', 0.88, 60, 19), forearm('c-shatter', 0.02, 175, 10),
    forearm('c-helix', 0.42, 50, 18), forearm('c-vein', 0.45, 190, 18), forearm('c-wire', 0.86, 60, 14), forearm('c-north', 1.22, 80, 6), back('c-lash', 0.085, 1.31, 18, { turn: -30 }),
  ] },
  thorns: { name: 'Thorn collar', view: 'front', pieces: [
    front('c-collar', 0, 1.36, 32), front('c-orbit', 0, 1.135, 15), front('c-flame', 0.045, 1.475, 7, { ...pair, turn: -10 }), arm('c-spider', 0.14, 65, 14, pair), arm('c-wire', 0.62, 60, 21, pair),
    back('c-halo', 0, 1.36, 17), back('c-sceptre', 0, 1.18, 20), forearm('c-needle', 0.5, 40, 17, pair),
  ] },
  legs: { name: 'Lightning legs', view: 'front', pieces: [
    thigh('c-bolt', 0.4, 35, 32, pair), shin('c-bloom', 0.0, 0, 14, pair), shin('c-lash', 0.5, 25, 27, pair), thigh('c-vein', 0.55, 175, 30, pair), shin('c-ribs', 0.34, 180, 21, pair), shin('c-wire', 0.88, 40, 17, pair), front('c-horns', 0, 1.0, 13),
  ] },
  slip: { name: 'Slipstream', view: 'front', pieces: [
    arm('c-moth', 0.12, 60, 16, right), front('c-root', -0.075, 1.32, 21, { turn: 38 }), front('c-serpent', 0, 1.105, 23, { turn: 32 }), front('c-lash', 0.125, 0.92, 18, { turn: 18 }),
    thigh('c-vein', 0.5, 45, 34), shin('c-flame', 0.38, 60, 22), arm('c-bolt', 0.62, 60, 17, right), back('c-shatter', 0.075, 1.3, 20), back('c-lash', -0.02, 1.1, 27, { turn: -35 }), back('c-vortex', -0.09, 0.97, 13), thigh('c-needle', 0.5, 175, 30, right),
  ] },
  drift: { name: 'Scattered', view: 'front', pieces: [
    front('c-heart', 0.075, 1.345, 11, { turn: 8 }), front('c-north', -0.085, 1.355, 9), front('c-bat', 0, 1.02, 12), arm('c-scorpion', 0.42, 55, 12), arm('c-eye', 0.5, 45, 11, right), forearm('c-spider', 0.4, 40, 10), forearm('c-bolt', 0.42, 30, 12, right),
    thigh('c-fangs', 0.38, 20, 14, right), thigh('c-moth', 0.55, 30, 15), shin('c-sceptre', 0.4, 30, 17, right), shin('c-vortex', 0.35, 30, 11),
    back('c-orbit', 0, 1.33, 14), back('c-saw', 0.085, 1.12, 11), back('c-horns', -0.08, 1.02, 12), thigh('c-bloom', 0.55, 180, 14), shin('c-heart', 0.28, 180, 14, right),
  ] },
};

/** Where a piece sits on the resting skin, turned so that on a limb its top is towards the body. */
function fit(tattoos, J, piece, side) {
  const { rest: P, restNormals: N } = tattoos.man;
  let o, d, up = null;
  if (piece.bone) {
    const [a, b] = BONES[piece.bone].map((k) => [J[k][0] * side, J[k][1], J[k][2]]), run = unit(b.map((v, k) => v - a[k])), fore = unit(flat([0, 0, 1], run));
    let out = cross(run, fore); if (out[0] * side < 0) out = out.map((v) => -v);
    const r = (piece.round * Math.PI) / 180;
    o = a.map((v, k) => v + (b[k] - v) * piece.along); d = fore.map((v, k) => v * Math.cos(r) + out[k] * Math.sin(r)); up = run.map((v) => -v);
  } else { o = [piece.x * side, piece.y, 0]; d = [0, 0, piece.face]; }
  // The skin straight out from there: close to the line, facing along it, and the nearest of any others it meets.
  let best = 0, least = 1e9;
  for (let i = 0; i < P.length / 3; i++) {
    const n = V(N, i); if (dot(n, d) < 0.15) continue;
    const e = V(P, i).map((v, k) => v - o[k]), s = dot(e, d); if (s < 0 || s > 0.25) continue;
    const w = dot(e, e) - s * s + (s * 0.02) ** 2; if (w < least) { least = w; best = i; }
  }
  const far = dot(V(P, best).map((v, k) => v - o[k]), d), at = o.map((v, k) => v + d[k] * far);
  let rot = ((piece.turn || 0) * side * Math.PI) / 180;
  if (up) { const [x, y] = tattoos.axes(best), t = flat(up, V(N, best)); rot += Math.atan2(-dot(t, x), dot(t, y)); }
  return { at, rot, flip: side < 0 };
}

/** The tattoos of a template, ready to go into a look. */
export function layOut(id, tattoos, joints, names, ink) {
  const out = [], stamp = Date.now().toString(36);
  for (const p of TEMPLATES[id].pieces) for (const side of p.pair ? [1, -1] : [p.side || 1]) {
    out.push({ id: `t${stamp}-${out.length}`, set: id, name: names[p.design], source: { type: 'flash', id: p.design }, size: p.size, ink, opacity: 0.9, ...fit(tattoos, joints, p, side) });
  }
  return out;
}

/** A little front and back view of the figure as it is now, wearing `list`. */
export async function preview(list, tattoos, tall = 280) {
  const px = 96, art = await Promise.all(list.map((t) => flashArt(t.source.id, px)));
  const { man } = tattoos, { posed } = man.body, { rest: P, restNormals: N } = man, idx = man.mesh.geometry.index.array, { start, list: near } = tattoos.neighbours();
  const c = document.createElement('canvas'), g = c.getContext('2d'), wide = Math.round(tall * 0.4), k = tall / 1.76;
  c.width = wide * 2; c.height = tall;
  [1, -1].forEach((view, n) => {
    const X = (v) => wide * (n + 0.5) + posed[v * 3] * view * k, Y = (v) => tall - 4 - posed[v * 3 + 1] * k;
    g.fillStyle = '#c4c4c4'; g.beginPath();
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, d] = [idx[i], idx[i + 1], idx[i + 2]], ax = X(a), ay = Y(a), bx = X(b), by = Y(b), dx = X(d), dy = Y(d);
      if ((bx - ax) * (dy - ay) - (by - ay) * (dx - ax) < 0) { g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(dx, dy); }
    }
    g.fill(); g.lineWidth = 0.7; g.strokeStyle = '#c4c4c4'; g.stroke();
    for (const [i, t] of list.entries()) {
      const s = tattoos.nearest(t.at); if (N[s * 3 + 2] * view < 0.05) continue;
      // How the skin there lies on the page, from the points round it.
      const [x, y] = tattoos.axes(s), m = [0, 0, 0], q = [0, 0, 0, 0];
      for (let i = start[s]; i < start[s + 1]; i++) {
        const v = near[i], e = V(P, v).map((w, j) => w - P[s * 3 + j]), a = dot(e, x), b = dot(e, y), dx = X(v) - X(s), dy = Y(v) - Y(s);
        m[0] += a * a; m[1] += a * b; m[2] += b * b; q[0] += dx * a; q[1] += dx * b; q[2] += dy * a; q[3] += dy * b;
      }
      const det = m[0] * m[2] - m[1] * m[1], M = [(q[0] * m[2] - q[1] * m[1]) / det, (q[1] * m[0] - q[0] * m[1]) / det, (q[2] * m[2] - q[3] * m[1]) / det, (q[3] * m[0] - q[2] * m[1]) / det];
      const l = t.size / 100 / man.scale, r = Math.cos(t.rot), u = Math.sin(t.rot), f = t.flip ? -1 : 1;
      const ex = [r * f, u * f], ey = [u, -r]; // across and down the artwork, on the skin
      g.save(); g.setTransform(((M[0] * ex[0] + M[1] * ex[1]) * l) / px, ((M[2] * ex[0] + M[3] * ex[1]) * l) / px, ((M[0] * ey[0] + M[1] * ey[1]) * l) / px, ((M[2] * ey[0] + M[3] * ey[1]) * l) / px, X(s), Y(s));
      for (let n = 0; n < 2; n++) g.drawImage(art[i], -px / 2, -px / 2); // twice, or fine lines are lost at this size
      g.restore();
    }
  });
  return c;
}
