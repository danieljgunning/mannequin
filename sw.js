// Keeps the live page up to date. GitHub tells browsers to go on using the files they have for ten minutes, so anyone who had
// just been there saw the old page after a push. This asks whether each of our own files has changed before using a saved one.
// It keeps no copies of its own, and other sites' files (three.js, the fonts) are left alone.
// An open tab has a copy in memory too, which it uses without coming here for as long as the file says it may, so it is told not to.
const fresh = (r) => { if (!r.ok || r.redirected) return r; const headers = new Headers(r.headers); headers.set('Cache-Control', 'no-cache'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers }); };
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(fresh, () => fetch(e.request)));
});
