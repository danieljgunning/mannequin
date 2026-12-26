// Pictures in between. On a slow device her clothes come back from their thread less than once a picture. Showing them as they come would look like
// stuttering, so then she and all she wears glide from how they were to how they are now, over about as long as it takes for the next to come.

import { K, Block } from './cloth/heap.js';

const SLOW = 23, FAST = 19; // ms from one to the next: later than the first is worth it, and it stops when they come sooner than the second

export class Between {
  constructor(group) { this.group = group; this.seen = new Map(); this.usual = 16; this.on = false; this.from = this.last = 0; }

  /** Everything she wears, and her skin, has just been worked out for a new moment. `still` says that it is the last. */
  come(now, still) {
    const gap = now - this.last; this.last = now; if (gap < 600) this.usual += (Math.min(gap, 200) - this.usual) * 0.2; // anything longer was a rest, or something being cut
    const was = this.on; this.on = gap < 600 && (this.usual > (was ? FAST : SLOW)); if (!this.on && !was) { for (const a of [...this.seen.keys()]) this.forget(a); return; }
    const all = new Set(); this.group.traverseVisible(({ geometry: g }) => { for (const k of ['position', 'normal']) if (g?.attributes[k]) all.add(g.attributes[k]); });
    for (const a of this.seen.keys()) if (!all.has(a)) this.forget(a);
    for (const a of all) {
      const s = this.seen.get(a), n = a.array.length;
      if (!s || (s.to && s.to.length !== n)) { this.forget(a); this.seen.set(a, { mark: a.version, moves: false }); }
      else if (!s.to) { // copies are kept only of what has been seen to move, as shoes and the like are large and mostly don't
        if (a.version === s.mark) continue; s.mark = a.version; if (!Block.fits(n * 8 + 64)) continue; // with no room for it, it goes from one place to the next as it comes
        const block = s.block = new Block(n * 8 + 64), list = () => { const l = block.f32(n); l.set(a.array); return l; }; s.to = list(); s.mix = list();
      }
      else { if (s.moves && this.there) s.mix.set(s.to); if ((s.moves = a.version !== s.mark)) { s.to.set(a.array); s.mark = a.version; } } // from where it was last seen, which may not be all the way
    }
    this.from = now; this.part = 0; this.there = false; this.still = still; this.gap = Math.min(150, this.usual * 1.1);
  }
  share(now) { return Math.min(1, (now - this.from) / (this.gap || 1)); }
  forget(a) { this.seen.get(a)?.block?.free(); this.seen.delete(a); }
  /** Whether there is some way left to go. */
  get going() { return this.on && !this.there; }
  /** Put the glide in place of what is there for one picture. Gives what puts it back. */
  show(now) {
    if (!this.on) return null;
    const t = this.share(now), on = t < 1 ? (t - this.part) / (1 - this.part) : 1, back = []; this.part = t; this.there = t >= 1;
    for (const [a, s] of this.seen) if (s.moves) { K.between(s.mix.at, s.to.at, s.mix.at, s.to.length, on); if (this.there && this.still) continue; back.push([a, a.array, s]); a.array = s.mix; a.needsUpdate = true; }
    if (this.there && this.still) { this.on = false; return null; }
    return () => { for (const [a, own, s] of back) { a.array = own; a.needsUpdate = true; s.mark += 2; } }; // so that what is new there meanwhile still counts as new
  }
}
