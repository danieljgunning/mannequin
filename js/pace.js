// Long work done a little at a time, so that the page can draw and answer in between.
const door = new MessageChannel(), queue = [];
door.port1.onmessage = () => queue.shift()();
const breath = () => new Promise((go) => { queue.push(go); door.port2.postMessage(0); });

/** Rows of something, with a chance to stop after each. */
export function* rows(n, row) { const all = []; for (let j = 0; j < n; j++) { all.push(row(j)); yield; } return all; }

/** Run a generator to its end and give back what it returns, stopping for breath at its next `yield` whenever it has been at it for a while.
 *  If it yields a promise, it is given what that comes to. */
export async function slowly(work) {
  for (let since = performance.now(), got; ;) {
    const { done, value } = work.next(got); if (done) return value;
    got = value?.then ? await value : undefined; if (performance.now() - since > 8) { await breath(); since = performance.now(); }
  }
}
