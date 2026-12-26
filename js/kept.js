// What takes a while to work out and always comes out the same, kept in this browser for next time: clothes as they were cut and as they
// hung once they had settled, finished shoes and inked tattoos. Nothing here is needed: where a browser won't keep things, everything is made afresh.

const MOST = 70;

/** A short number standing for some data. Two different lots giving the same one is out of the question here. */
export function digest(...parts) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (const p of parts) {
    const w = typeof p === 'string' ? Uint32Array.from(p, (c) => c.charCodeAt(0)) : p ? new Uint32Array(p.buffer, p.byteOffset, p.byteLength >> 2) : [7];
    for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 0x01000193); a ^= a >>> 15; b = Math.imul(b ^ w[i], 0x85ebca6b); b = (b << 13) | (b >>> 19); }
    a = Math.imul(a ^ w.length, 0x01000193);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** What some of our files say now. Any change to them, and what they made before no longer counts. */
export const written = (...files) => Promise.all(files.map((f) => fetch(new URL(f, import.meta.url)).then((r) => r.text()))).then((t) => digest(...t), () => null);

export const asked = (r) => new Promise((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
let stuck = false; // some browsers never answer: that is only waited for once
const soon = (p) => (stuck ? Promise.resolve() : new Promise((go) => { const t = setTimeout(() => { stuck = true; go(); }, 4000); p.then((v) => { clearTimeout(t); go(v); }, () => { clearTimeout(t); go(); }); }));
const open = (async () => { const r = indexedDB.open('mannequin', 1); r.onupgradeneeded = () => r.result.createObjectStore('kept').createIndex('at', 'at'); return asked(r); })().catch(() => null);
const shelf = async (mode) => { const db = await open; return db?.transaction('kept', mode).objectStore('kept'); };

/** What was kept under this name, if anything. */
export const recall = (key) => soon((async () => { const got = await asked((await shelf('readonly')).get(key)); if (got && Date.now() - got.at > 6e7) keep(key, got.it); return got?.it; })()); // what is still used stays
export const keep = (key, it) => soon((async () => {
  const s = await shelf('readwrite'); s.put({ at: Date.now(), it }, key);
  let spare = (await asked(s.count())) - MOST; if (spare <= 0) return; // the oldest make room
  s.index('at').openKeyCursor().onsuccess = ({ target: { result: c } }) => { if (c && spare-- > 0) { s.delete(c.primaryKey); c.continue(); } };
})());

/** What some long work comes to, or came to last time if the files it is written in haven't changed since. A generator, for `slowly` in `pace.js`. */
export function* once(name, files, work) {
  const now = yield written(...files), key = now && digest(now, name), was = key && (yield recall(key)); if (was) return was;
  const made = yield* work(); if (key) keep(key, made); return made;
}
