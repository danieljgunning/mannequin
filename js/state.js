// The look being designed. Plain data: everything on screen is derived from it.
import { BODY_DEFAULT } from './body.js';
import { CATALOG } from './clothes.js';

const KEY = 'mannequin.look.v2';

/** A second colour that shows up against the first. */
export const contrast = (c) => (parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11 > 170 ? '#141414' : '#ffffff');

/** A fresh garment of one kind, with its usual cut and cloth. */
export function garment(kind, color) {
  const { length = 0.5, fit = 0.5, finish, usual, styles } = CATALOG[kind];
  return { kind, color, length, fit, finish: finish ? usual || Object.keys(finish[1])[0] : null, second: contrast(color), ...(styles && { style: Object.keys(styles[1])[0] }) };
}

/** Earlier looks may hold pieces that are no longer on the rail. Close matches are swapped, the rest left out. */
const NOW = { trousers: 'jeans', trainers: 'shoes', boots: 'shoes', vest: 'tee', jumper: 'tee' };
function keep(saved) {
  const clothes = {};
  for (const g of Object.values(saved || {})) {
    const kind = NOW[g?.kind] || g?.kind, def = CATALOG[kind];
    if (!def || !/^#[0-9a-f]{6}$/i.test(g.color)) continue;
    const fresh = garment(kind, g.color);
    clothes[def.slot] = kind === g.kind ? { ...fresh, ...g, finish: def.finish && g.finish in def.finish[1] ? g.finish : fresh.finish, ...(def.styles && !(g.style in def.styles[1]) && { style: fresh.style }) } : fresh;
  }
  return clothes;
}

// Tattoos are kept where they sit on the resting body, and that body was remade. These are spots on the first one
// (metres, his or her left side) and how far the skin there has moved since (cm), so older tattoos stay put on the skin.
const REST = 2;
const MOVED = [
  [0.04, 1.52, 0.04, -0.8, -4, 0.6], [0.06, 0, 0.19, 0.4, 0.3, -0.6], [0.14, 0.75, 0.01, -1.6, -1, -2.5], [0.38, 1.16, 0.05, -0.2, -0.3, -1.4],
  [0.02, 0.36, -0.01, 1.3, 1.3, -1.5], [0, 1.1, 0.13, 0.4, -3.5, 6.6], [0.46, 0.91, 0.13, -0.4, 0.8, 1.4], [0.13, 1.28, 0.01, -3.6, -3.2, -4.9],
  [0.05, 0.96, -0.08, -2.5, -1.7, 0.8], [0.04, 0.57, 0.11, -0.7, -12.3, -2.8], [0.06, 0.11, 0, -0.3, 1, 0.7], [0.12, 0.92, 0.11, 1.9, -1.9, 2.8],
  [0.02, 1.36, 0.13, -2.8, -5.3, -7.2], [0, 1.38, -0.04, 1.4, -0.4, -2.5], [0.01, 0.83, 0.04, 0.6, -1.6, -5.2], [0.18, 1.43, 0.04, 4.4, -4.7, 0.3],
  [0.29, 1.28, 0.03, 2.6, -3.7, 2.4], [0, 1.2, 0, 0.2, -4.6, -1.1], [0.11, 1.07, 0.02, -0.3, -1.1, -9.6], [0.11, 0.48, 0, 3.1, -3, 2.4],
  [0.07, 0.24, 0.07, 2.7, -6.9, 0.4], [0.45, 1.03, 0.05, 1.4, -3, 2.7], [0.1, 1.25, 0.15, 1.5, 3.9, 5.9], [0.07, 0.7, 0.12, 3.8, 0.2, 2.7],
];
function carry(t) {
  if (!Array.isArray(t?.at)) return t;
  const side = t.at[0] < 0 ? -1 : 1, p = [t.at[0] * side, t.at[1], t.at[2]], go = [0, 0, 0];
  let all = 0;
  for (const [x, y, z, ...by] of MOVED) {
    const w = Math.exp(-((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) / 0.0242);
    all += w; by.forEach((d, k) => { go[k] += (w * d) / 100; });
  }
  const at = all > 1e-9 ? p.map((v, k) => v + go[k] / all) : p;
  return { ...t, at: [at[0] * side, at[1], at[2]] };
}

export const defaultLook = () => ({
  rest: REST, // which resting body the tattoos were placed on
  body: { ...BODY_DEFAULT },
  clothes: { swim: garment('swim', '#d9230f') },
  swim: true, // looks saved before there was swimwear are given some
  tattoos: [],
  mood: 'studio',
  wind: 0,
});

export function loadLook() {
  const base = defaultLook();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved) return base;
    const clothes = keep(saved.clothes);
    if (!saved.swim) clothes.swim = base.clothes.swim;
    const tattoos = Array.isArray(saved.tattoos) ? saved.tattoos : [];
    return { ...base, ...saved, rest: REST, swim: true, body: { ...base.body, ...saved.body }, clothes, tattoos: saved.rest === REST ? tattoos : tattoos.map(carry) };
  } catch { return base; }
}

let timer = 0;
/** Calls onFail if the browser refuses (private mode, storage full). */
export function saveLook(look, onFail) {
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { onFail?.(e); } }, 400);
}
