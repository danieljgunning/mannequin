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

export const defaultLook = () => ({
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
    return { ...base, ...saved, swim: true, body: { ...base.body, ...saved.body }, clothes, tattoos: Array.isArray(saved.tattoos) ? saved.tattoos : [] };
  } catch { return base; }
}

let timer = 0;
/** Calls onFail if the browser refuses (private mode, storage full). */
export function saveLook(look, onFail) {
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch (e) { onFail?.(e); } }, 400);
}
