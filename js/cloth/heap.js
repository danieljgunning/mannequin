// The memory that the fast cloth sums work in (tools/cloth.py, made into cloth.wasm), and handing out pieces of it. Any browser new enough
// for the rest of the page has what these need.
const room = typeof document === 'undefined' ? 1024 : 640, memory = new WebAssembly.Memory({ initial: room, maximum: room }), free = [[64, memory.buffer.byteLength - 64]]; // all of it at once, as it can't grow under lists that are in use: 64 MB for the cloth and 40 for the page, of which only what is touched is really taken

/** The sums, by name. */
export let K = null;
export const ready = fetch(new URL('./cloth.wasm', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => WebAssembly.instantiate(b, { env: { memory } })).then(({ instance }) => { K = instance.exports; });

/** A piece of it, filled with lists one after another. Each list knows where it is (`at`), which is what the sums are told. */
export class Block {
  constructor(bytes) {
    bytes = (bytes + 31) & ~15; const i = free.findIndex(([, n]) => n >= bytes); if (i < 0) throw new Error('No room left for cloth');
    this.from = this.next = free[i][0]; this.size = bytes; this.end = this.from + bytes; free[i][0] += bytes; free[i][1] -= bytes; if (!free[i][1]) free.splice(i, 1);
    new Uint8Array(memory.buffer, this.from, bytes).fill(0);
  }
  /** Whether there is room for one this big. */
  static fits(bytes) { return free.some(([, n]) => n >= bytes + 32); }
  list(Kind, n, at) { if (at === undefined) { at = this.next; this.next = (at + n * Kind.BYTES_PER_ELEMENT + 15) & ~15; if (this.next > this.end) throw new Error('More cloth than was planned for'); } const a = new Kind(memory.buffer, at, n); a.at = at; return a; }
  f32(n, at) { return this.list(Float32Array, n, at); }
  i32(n, at) { return this.list(Int32Array, n, at); }
  u8(n, at) { return this.list(Uint8Array, n, at); }
  /** Points, four numbers each. */
  points(n, from) { const a = this.f32(n * 4); if (from) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = from[i * 3 + k]; return a; }
  free() {
    if (!this.size) return; free.push([this.from, this.size]); this.size = 0; free.sort((a, b) => a[0] - b[0]);
    for (let i = free.length - 1; i > 0; i--) if (free[i - 1][0] + free[i - 1][1] === free[i][0]) { free[i - 1][1] += free[i][1]; free.splice(i, 1); }
  }
}
