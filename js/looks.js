// Looks to come back to, each kept with a name and a small picture, and links that carry a look inside them.
// They have a place of their own in this browser, apart from what is in kept.js, which may be thrown away at any time. These may not.
import { asked } from './kept.js';
import { readLook } from './state.js';

let base = null;
const open = () => (base ||= (async () => { const r = indexedDB.open('mannequin.looks', 1); r.onupgradeneeded = () => r.result.createObjectStore('looks', { keyPath: 'id' }); return asked(r); })().catch((e) => { base = null; throw e; }));
/** Do something to the drawer, and wait until it has really been written down. */
const change = async (how) => { const t = (await open()).transaction('looks', 'readwrite'); how(t.objectStore('looks')); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); };

/** Each is { id, name, at, look, pic }, the latest first. */
export const allLooks = async () => (await asked((await open()).transaction('looks').objectStore('looks').getAll())).sort((a, b) => b.at - a.at);
export const putLook = (it) => change((s) => s.put(it));
export const dropLook = (id) => change((s) => s.delete(id));

// --- Links -----------------------------------------------------------------------

const MOST = 4e5; // no real look is longer than this, so anything that is wasn't made here
const squeezed = async (bytes, how) => {
  const r = new Blob([bytes]).stream().pipeThrough(how).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); if ((n += value.length) > MOST) { r.cancel(); throw new Error('Too long'); } }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
};
const letters = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unlettered = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** A link to this page with the look written into the end of it. That part of an address is never sent to the site, so nothing is
 *  uploaded. Pictures of your own are left out: they are too long for a link, and private. */
export async function linkTo(look) {
  const body = Object.fromEntries(Object.entries(look.body).filter(([, v]) => v)), tattoos = look.tattoos.filter((t) => t.source.type !== 'image');
  const text = new TextEncoder().encode(JSON.stringify({ ...look, body, tattoos }, (k, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)));
  const small = 'CompressionStream' in window ? `z${letters(await squeezed(text, new CompressionStream('deflate-raw')))}` : `j${letters(text)}`;
  return `${location.origin}${location.pathname}#look=${small}`;
}
/** The look in this page's address, if there is one. It may have come from anyone, so it is read as warily as `readLook` can. */
export async function lookInLink() {
  const [, how, s] = /^#look=([zj])([\w-]+)$/.exec(location.hash) || []; if (!s) return null;
  history.replaceState(null, '', location.pathname + location.search); // or a reload would bring it back over any changes
  const bytes = unlettered(s), look = readLook(JSON.parse(new TextDecoder().decode(how === 'z' ? await squeezed(bytes, new DecompressionStream('deflate-raw')) : bytes)));
  look.tattoos = look.tattoos.filter((t) => t.source.type !== 'image').slice(0, 60); return look;
}
