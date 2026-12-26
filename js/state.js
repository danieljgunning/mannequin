// The look being designed. Plain data: everything on screen is derived from it.
import { BODY_DEFAULT } from './body.js';
import { CATALOG } from './clothes.js';
import { POSES } from './pose.js';
import { MOODS } from './stage.js';

const KEY = 'mannequin.look.v2';

/** A fresh garment of one kind, in its usual cut and colour. */
export function garment(kind) {
  const { color, length, fit, cloth, hood, opens } = CATALOG[kind];
  return { color, ...(cloth && { length, fit }), ...(hood && { up: false }), ...(opens && { open: false, rolled: false }) };
}
/** Which set of clothes a look was saved with. Looks from before set 2 start with the clothes there are now. */
const RAIL = 3;
const everything = () => Object.fromEntries(Object.keys(CATALOG).filter((k) => CATALOG[k].first).map((k) => [k, garment(k)]));
const share = (v, rest) => (v >= 0 && v <= 1 ? v : rest), within = (v, lo, hi, rest) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : rest);
const word = (v, most) => (typeof v === 'string' ? v.slice(0, most) : ''), dye = (v, rest) => (/^#[0-9a-f]{6}$/i.test(v) ? v : rest);
function keep(saved, rail) {
  const clothes = {};
  for (const kind in CATALOG) {
    const g = saved?.[kind], fresh = garment(kind);
    if (!g) continue;
    if (kind === 'bikini' && rail < 3 && g.color === '#141414') g.color = fresh.color; // it used to start out black, and now in emerald
    clothes[kind] = { ...fresh, color: dye(g.color, fresh.color) }; const { ways } = CATALOG[kind]; if (ways && !Object.values(ways).some((w) => w.color === g.color)) clothes[kind].color = fresh.color;
    for (const k of ['length', 'fit']) if (k in fresh) clothes[kind][k] = share(g[k], fresh[k]);
    for (const k of ['up', 'open', 'rolled']) if (k in fresh) clothes[kind][k] = g[k] === true;
  }
  return clothes;
}

// Tattoos are kept where they sit on the resting body, and that body has been remade more than once. Each step has spots on
// the body before it (metres, his or her left side) and how far the skin there moved (cm), so older tattoos stay put on the skin.
// `wide` is how far a spot's say reaches, and `still` lets it fade out where the skin didn't move.
const REST = 5;
const MOVED = {
  2: { wide: 0.0242, still: 0, spots: [ // on real anatomy
    [0.04, 1.52, 0.04, -0.8, -4, 0.6], [0.06, 0, 0.19, 0.4, 0.3, -0.6], [0.14, 0.75, 0.01, -1.6, -1, -2.5], [0.38, 1.16, 0.05, -0.2, -0.3, -1.4],
    [0.02, 0.36, -0.01, 1.3, 1.3, -1.5], [0, 1.1, 0.13, 0.4, -3.5, 6.6], [0.46, 0.91, 0.13, -0.4, 0.8, 1.4], [0.13, 1.28, 0.01, -3.6, -3.2, -4.9],
    [0.05, 0.96, -0.08, -2.5, -1.7, 0.8], [0.04, 0.57, 0.11, -0.7, -12.3, -2.8], [0.06, 0.11, 0, -0.3, 1, 0.7], [0.12, 0.92, 0.11, 1.9, -1.9, 2.8],
    [0.02, 1.36, 0.13, -2.8, -5.3, -7.2], [0, 1.38, -0.04, 1.4, -0.4, -2.5], [0.01, 0.83, 0.04, 0.6, -1.6, -5.2], [0.18, 1.43, 0.04, 4.4, -4.7, 0.3],
    [0.29, 1.28, 0.03, 2.6, -3.7, 2.4], [0, 1.2, 0, 0.2, -4.6, -1.1], [0.11, 1.07, 0.02, -0.3, -1.1, -9.6], [0.11, 0.48, 0, 3.1, -3, 2.4],
    [0.07, 0.24, 0.07, 2.7, -6.9, 0.4], [0.45, 1.03, 0.05, 1.4, -3, 2.7], [0.1, 1.25, 0.15, 1.5, 3.9, 5.9], [0.07, 0.7, 0.12, 3.8, 0.2, 2.7],
  ] },
  3: { wide: 0.005, still: 1e-3, spots: [ // a softer bust and a rounder seat
    [0, 1.34, 0.11, -0.9, -0.1, 0.5], [0.13, 0.6, -0.01, -1.2, 0.3, 0.2], [0, 0.97, -0.06, -0.4, -0.1, 0.6], [0.15, 0.84, 0.12, 0.5, 0.1, -0.1],
    [0.11, 1.13, 0.08, 0.4, 0, 0.2], [0.18, 1.4, 0.04, -0.2, 0, 0], [0.1, 0.81, -0.07, -1.4, -4.6, 3.5], [0.02, 0.72, 0.07, -1, -0.1, -0.2],
    [0.16, 0.97, 0.01, -0.7, -0.2, 0.3], [0.04, 1.49, 0.05, -0.1, 0, 0], [0.13, 1.28, 0.15, 0.4, 0, -0.1], [0.09, 0.61, 0.13, -1.3, 0.1, 0.1],
    [0.18, 0.72, 0.05, -2.4, -0.1, 0.6], [0, 0.85, 0.09, 0.5, 0.4, 0.1], [0.01, 1.2, 0.14, 0.4, 0, 0.5], [0.01, 1.1, -0.02, -0.1, 0, -0.1],
    [0.09, 1, 0.12, -0.1, 0, -0.4], [0.18, 0.86, 0.01, -0.3, -0.6, 0.8], [0.1, 0.92, -0.09, 0.1, 0, -0.8], [0, 0.86, -0.06, 0.8, 0, 0.8],
    [0.02, 0.61, 0.03, -0.4, 0.2, -0.5], [0.07, 0.7, -0.04, -1.2, 0.4, -0.4], [0.1, 0.74, 0.14, -2, 0.3, -0.2], [0.09, 1.03, -0.03, 1.5, 0, -1.2],
    [0.07, 1.4, 0.07, 0.3, 0.1, -0.4], [0.16, 1.31, 0.05, 0.2, 0, 0], [0.02, 0.78, 0, -1.1, 0.3, -1], [0.16, 0.93, 0.09, -1.2, 0.2, -0.4],
    [0.13, 1.22, 0.07, -0.4, 0, -0.1], [0.13, 1.05, 0.05, -1.6, 0, 0.4], [0.05, 1.12, 0.13, 0.3, 0, 0.5], [0.08, 0.89, 0.11, 0.1, -0.2, -0.1],
    [0.04, 1.28, 0.17, 1.3, 0, 3.1], [0.16, 0.78, -0.02, -1.3, 1.6, 0], [0.1, 1.2, 0.15, -2.4, 0, -2.6], [0.16, 0.65, 0.09, -2, 0.5, -0.2],
    [0.08, 1.34, 0.12, 1.7, 0, 1.7], [0.15, 0.69, -0.01, -2.5, 0.4, -0.7], [0.06, 0.81, 0.12, -1.5, -0.1, -0.4], [0.18, 0.79, 0.07, -0.8, -0.1, -0.6],
    [0.15, 0.89, -0.05, 1.8, 1, -0.9], [0.04, 0.66, 0.11, -1, 0.2, -0.2], [0.07, 0.63, -0.02, -1.3, -0.1, 0.5], [0.05, 0.87, -0.1, -1.5, 0.5, 2.6],
  ] },
  4: { wide: 0.0012, still: 0.02, spots: [ // a rounder front to the bust
    [0.08, 1.21, 0.15, -0.5, 0.4, -1.4], [0.03, 1.36, 0.11, 0, 0, 0], [0.14, 1.3, 0.09, 0, 0, 0], [0.01, 1.27, 0.17, 0.1, 0, 0.1],
    [0.1, 1.29, 0.17, 0.1, 0, 0.2], [0.12, 1.23, 0.09, 0, 0, 0], [0.11, 1.34, 0.13, 0, 0, 0], [0.02, 1.21, 0.15, 0, 0, 0],
    [0.06, 1.32, 0.16, 0.1, -0.1, 0.4], [0.14, 1.24, 0.13, -0.3, 0.3, -0.6], [0.01, 1.31, 0.15, 0.1, -0.1, 0.1], [0.07, 1.25, 0.18, 0.2, 0, 0.4],
    [0.03, 1.24, 0.17, -0.3, 0.2, -0.5], [0.11, 1.24, 0.17, 0.3, -0.1, 0.7], [0.13, 1.32, 0.14, -0.1, 0.2, -0.2], [0.14, 1.26, 0.08, 0, 0, 0],
    [0.09, 1.19, 0.12, 0, 0, 0.1], [0.12, 1.22, 0.14, -0.2, 0.3, -0.6], [0.06, 1.2, 0.14, 0.1, -0.1, 0.3], [0.14, 1.27, 0.15, 0.2, -0.1, 0.4],
    [0.06, 1.22, 0.17, -0.2, 0.3, -0.3], [0.08, 1.33, 0.15, -0.1, 0.2, -0.4], [0.11, 1.21, 0.12, -0.1, -0.1, -0.1], [0.03, 1.31, 0.16, -0.3, 0.4, -0.7],
  ] },
  5: { wide: 0.0012, still: 0.02, spots: [ // a seat that comes out a little further
    [0.08, 0.92, -0.09, 0, 0, -1], [0.11, 1.11, 0.03, 0, 0, 0], [0.01, 0.73, 0.02, 0, 0, 0], [0.18, 0.81, 0.01, 0, 0, 0],
    [0, 1.04, -0.03, 0, 0, 0], [0.16, 0.97, 0.01, 0, 0, 0], [0.08, 0.79, -0.05, 0, 0, 0], [0, 0.86, -0.05, 0, 0, -0.3],
    [0.16, 0.89, -0.05, 0, 0, 0], [0.09, 1.02, -0.04, 0, 0, 0], [0, 0.96, -0.06, 0, 0, -0.2], [0.04, 1.12, -0.02, 0, 0, 0],
    [0.14, 0.74, -0.02, 0, 0, 0], [0, 0.82, 0.02, 0, 0, 0], [0.13, 1.05, 0.01, 0, 0, 0], [0.07, 0.73, -0.05, 0, 0, 0],
    [0.18, 0.88, 0.01, 0, 0, 0], [0.14, 0.96, -0.06, 0, 0, -0.1], [0.16, 0.83, -0.04, 0, 0, 0], [0.03, 0.78, -0.02, 0, 0, 0],
    [0.07, 0.84, -0.08, 0, 0, -0.4], [0.06, 0.98, -0.07, 0, 0, -0.3], [0.06, 1.06, -0.03, 0, 0, 0], [0.03, 0.89, -0.08, 0, 0, -0.7],
    [0.04, 1.02, -0.05, 0, 0, 0], [0.1, 0.87, -0.08, 0, 0, -0.7], [0.13, 0.92, -0.07, 0, 0, -0.4], [0.03, 0.82, -0.05, 0, 0, 0],
    [0.17, 0.94, -0.03, 0, 0, 0], [0.15, 0.79, -0.02, 0, 0, 0], [0.09, 1.09, -0.01, 0, 0, 0], [-0, 1.1, -0.02, 0, 0, 0],
    [0, 1, -0.05, 0, 0, 0], [0.1, 0.95, -0.08, 0, 0, -0.6], [0.03, 0.74, -0.02, 0, 0, 0], [0.1, 0.76, -0.04, 0, 0, 0],
    [0.12, 1.01, -0.03, 0, 0, 0], [0.12, 0.81, -0.06, 0, 0, 0], [0.01, 0.82, -0.02, 0, 0, 0], [0.01, 0.78, 0.02, 0, 0, 0],
    [0.02, 0.93, -0.08, 0, 0, -0.6], [0, 0.9, -0.06, 0, 0, -0.4], [0.07, 1.12, -0.01, 0, 0, 0], [0.1, 1.05, -0.02, 0, 0, 0],
  ] },
};
function carry(t, { wide, still, spots }) {
  const side = t.at[0] < 0 ? -1 : 1, p = [t.at[0] * side, t.at[1], t.at[2]], go = [0, 0, 0];
  let all = still;
  for (const [x, y, z, ...by] of spots) {
    const w = Math.exp(-((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / wide);
    all += w; by.forEach((d, k) => { go[k] += (w * d) / 100; });
  }
  const at = all > 1e-9 ? p.map((v, k) => v + go[k] / all) : p;
  return { ...t, at: [at[0] * side, at[1], at[2]] };
}
const SOURCES = {
  flash: ({ id }) => /^[\w-]{1,40}$/.test(id) && !(id in {}) && { type: 'flash', id },
  text: ({ text, font }) => typeof text === 'string' && { type: 'text', text: text.slice(0, 80), font: word(font, 20) },
  image: ({ data, stencil }) => typeof data === 'string' && data.startsWith('data:image/') && { type: 'image', data, stencil: stencil === true },
};
/** A saved tattoo, taken through every body since, or nothing if it doesn't make sense. */
function bring(t, rest) {
  const s = t?.source, source = Object.hasOwn(SOURCES, s?.type) && SOURCES[s.type](s); if (!source || !Array.isArray(t.at) || t.at.length !== 3 || !t.at.every(Number.isFinite)) return [];
  for (let to = (rest >= 1 ? Math.floor(rest) : 1) + 1; to <= REST; to++) t = carry(t, MOVED[to]);
  return [{ id: word(t.id, 40) || `t${Math.random().toString(36).slice(2)}`, ...(t.set && { set: word(t.set, 40) }), name: word(t.name, 40) || 'Tattoo', source, at: t.at, size: within(t.size, 1, 80, 12), rot: within(t.rot, -20, 20, 0), ink: dye(t.ink, '#0b0b0b'), opacity: within(t.opacity, 0.15, 1, 0.9), flip: t.flip === true }];
}

/** Form used to slide between the two bodies. A look saved part way becomes whichever it was dressed as. */
const shape = (saved) => Object.fromEntries(Object.entries(BODY_DEFAULT).map(([k, rest]) => [k, k === 'form' ? Number(saved?.form > 0.5) : k === 'height' ? within(saved?.height, 145, 205, rest) : within(saved?.[k], -1, 1, rest)]));

export const defaultLook = () => ({
  rest: REST, // which resting body the tattoos were placed on
  body: { ...BODY_DEFAULT },
  pose: 'stand', // one of POSES
  rail: RAIL,
  clothes: everything(), // each wears their own, going by the build
  tattoos: [],
  mood: 'studio',
  wind: 0,
});

/** A look as it was saved, perhaps long ago or by someone else, made good for the page as it is now. Whatever doesn't make sense is left as it starts out. */
export function readLook(saved) {
  const base = defaultLook(); if (!saved || typeof saved !== 'object') return base;
  return { rest: REST, body: shape(saved.body), pose: Object.hasOwn(POSES, saved.pose) ? saved.pose : base.pose, rail: RAIL, clothes: saved.rail >= 2 ? keep(saved.clothes, saved.rail) : base.clothes,
    tattoos: Array.isArray(saved.tattoos) ? saved.tattoos.flatMap((t) => bring(t, saved.rest)) : [], mood: Object.hasOwn(MOODS, saved.mood) ? saved.mood : base.mood, wind: share(saved.wind, 0) };
}
export function loadLook() { try { return readLook(JSON.parse(localStorage.getItem(KEY))); } catch { return defaultLook(); } }

let timer = 0, store = null;
/** Calls onFail if the browser refuses (private mode, storage full). */
export function saveLook(look, onFail) {
  clearTimeout(timer); store = () => { clearTimeout(timer); store = null; try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { onFail?.(e); } };
  timer = setTimeout(() => store?.(), 400);
}
for (const e of ['pagehide', 'visibilitychange']) addEventListener(e, () => store?.(), true); // or a last change would be lost on leaving
