// The pictures cloth is made with (weave.js and wash.js), drawn in the background and kept.
import * as THREE from 'three';

/** How many metres of cloth one picture covers. */
export const ACROSS = { plain: 0.034, swim: 0.02, denim: 0.090, crepe: 0.036, fleece: 0.056, silk: 0.026, worn: 0.128 };
const made = {};
/** Those still being drawn. What they are for isn't shown until they are done (`Stage.made`). */
export const weaving = new Set();
let loom = null;
function start() {
  loom = new Worker(new URL('./loom.js', import.meta.url), { type: 'module' });
  loom.onmessage = ({ data: { kind, image } }) => { const t = made[kind]; t.image = image; t.needsUpdate = true; weaving.delete(kind); if (!weaving.size) { loom.terminate(); loom = null; } };
  loom.onerror = (e) => { console.error('Loom:', e.message); weaving.clear(); loom = null; }; // better plain cloth than none
}
const picture = (kind) => {
  if (made[kind]) return made[kind];
  if (!loom) start(); weaving.add(kind); loom.postMessage(kind);
  const t = (made[kind] = new THREE.DataTexture(new Uint8Array(4).fill(128), 1, 1)); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
};
export function fabric(kind) { const t = picture(kind); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
/** Smooth random unevenness for the shaders, which is most of what makes cloth and leather look real. They look the numbers up here, as
 *  making them up for every pixel is slow, and takes the graphics card seconds to get ready for. Each spot holds its own and the next ones
 *  across, down and both. */
const chance = () => {
  const N = 256, data = new Uint8Array(N * N * 4), part = (v) => v - Math.floor(v), at = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = part(x * 0.1031), b = part(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; at[y * N + x] = Math.round(part((a + b) * c) * 255); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) data[(y * N + x) * 4 + k] = at[((y + (k >> 1)) % N) * N + ((x + (k & 1)) % N)];
  const t = new THREE.DataTexture(data, N, N); t.needsUpdate = true; return t;
};
let numbers;
export const mistiness = () => ({ uMist: { value: (numbers ||= chance()) } });
export const MIST = `uniform highp sampler2D uMist;
  float mist(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec4 h = texelFetch(uMist, ivec2(i) & 255, 0); vec2 a = mix(h.xz, h.yw, f.x); return mix(a.x, a.y, f.y); }`;

/** The wear on his skinny jeans, once over the leg rather than repeated. */
export const washed = () => picture('wash');
/** The airbrushing on his painted hoodie, all parts of it in one picture (panels.js says where). */
export const sprayed = () => { const t = picture('spray'); t.anisotropy = 8; return t; };
/** The bleached drawing on her tank top (tank.js says where). */
export const bleached = () => { const t = picture('bleach'); t.anisotropy = 8; return t; };
/** The design on his long shirt (shirt-ways.js says where). */
export const crested = () => { const t = picture('crest'); t.anisotropy = 8; return t; };
