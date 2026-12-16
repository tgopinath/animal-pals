// App shell offline; photos cached as they are seen so favourites work without internet.
// The offline pack (offline.js, cache ap-pack-v1) holds library photos, calls and narration.
const SHELL = 'ap-shell-v17', IMG = 'ap-img-v2', PACK = 'ap-pack-v1', PACK_ID = 'ap-pack-id-v1', PACK_NEAR = 'ap-pack-near-v1';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'data.js', 'videos.js', 'data-ta.js', 'calls.js', 'progress.js', 'offline.js', 'i18n.js', 'identify.js', 'nearby.js', 'sightings.js', 'petcare.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); self.skipWaiting(); });
// Drop older app caches (an earlier version kept sound clips there, which Safari can't play).
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => ![SHELL, IMG, PACK, PACK_ID, PACK_NEAR].includes(k)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
const trim = async (c, max) => { const keys = await c.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - max))) await c.delete(k); };
// Safari plays media only with byte-range (206) replies, so a packed clip is cut to the asked range.
async function rangeReply(req, cached) {
  const buf = await cached.arrayBuffer(), total = buf.byteLength;
  const type = cached.headers.get('Content-Type') || 'audio/mp4';
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  if (!m) return new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } });
  let start = m[1] === '' ? Math.max(0, total - Number(m[2])) : Number(m[1]);
  let end = m[1] !== '' && m[2] !== '' ? Math.min(Number(m[2]), total - 1) : total - 1;
  if (start >= total || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${total}`, 'Accept-Ranges': 'bytes' } });
}
const fromPack = async (req) => (await caches.open(PACK)).match(req.url, { ignoreSearch: true, ignoreVary: true });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin && u.pathname.includes('/audio/')) {
    // Network first (keeps byte ranges working online); the pack answers when offline.
    e.respondWith(fetch(e.request).catch(async () => { const c = await fromPack(e.request); if (!c) throw new Error('offline'); return rangeReply(e.request, c); }));
    return;
  }
  // Leave other sound and video to the browser (wild recordings and Commons videos stream live).
  if (e.request.headers.has('range') || /^(audio|video)$/.test(e.request.destination)) return;
  if (u.origin === location.origin) {
    if (u.pathname.startsWith('/api/')) return; // the sound relay: always live, never stored
    // Identify models (~30 MB): from the Identify pack when saved, else the network; never copied into the shell cache.
    if (/\/(models|vendor)\//.test(u.pathname)) { e.respondWith(caches.open(PACK_ID).then(c => c.match(e.request)).then(r => r || fetch(e.request))); return; }
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then(s => s.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
  } else if (/inaturalist-open-data|static\.inaturalist/.test(u.host) && e.request.destination === 'image') {
    // Packed photos first; otherwise keep only the most recent ones (opaque replies use a lot of quota).
    e.respondWith(fromPack(e.request).then(p => p || caches.open(IMG).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()).then(() => trim(c, 120)).catch(() => {});
      return r;
    }))));
  } else if (e.request.destination === 'image') {
    // Other photos (e.g. GBIF media for Species near you): live, or the saved area pack when offline.
    e.respondWith(fetch(e.request).catch(async () => (await (await caches.open(PACK_NEAR)).match(e.request.url, { ignoreVary: true })) || Response.error()));
  }
});
