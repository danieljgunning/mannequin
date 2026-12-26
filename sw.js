// Keeps the live page up to date, and quick to open again. GitHub tells browsers to go on using the files they have for ten minutes, so
// anyone who had just been there saw the old page after a push. So the page itself is always asked for, and says when it was put up. All
// the files of one push are put up together: a kept copy from the same moment is the right one and is used as it is, without asking.
// Any other is asked for again. With no connection, whatever is kept will do.
// Of other sites' files only three.js is kept: its address names the version, so it never changes.
// An open tab has a copy in memory too, which it uses without coming here for as long as the file says it may, so it is told not to.
const KEPT = 'files', home = new URL('./', location).href, plain = (u) => u.split(/[?#]/)[0].replace(/index\.html$/, '');
const put = (r) => Date.parse(r?.headers.get('Last-Modified')) || 0;
const fresh = (r) => { if (!r.ok || r.redirected) return r; const headers = new Headers(r.headers); headers.set('Cache-Control', 'no-cache'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers }); };

async function get(e, own) {
  const { request } = e, url = plain(request.url), files = await caches.open(KEPT), kept = await files.match(url), page = url === home;
  if (kept && !page && (!own || Math.abs(put(kept) - put(await files.match(home))) < 6e4)) return kept;
  try {
    const r = own ? fresh(await fetch(request, { cache: 'no-cache' })) : await fetch(request);
    if (r.ok && r.status === 200) e.waitUntil(files.put(url, r.clone()).catch(() => {})); // no room is no matter
    return r;
  } catch (gone) { if (kept) return kept; throw gone; }
}
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  const { origin, pathname } = new URL(e.request.url), own = origin === location.origin; if (e.request.method !== 'GET' || !(own || (origin === 'https://cdn.jsdelivr.net' && pathname.startsWith('/npm/three@')))) return;
  e.respondWith(get(e, own));
});
