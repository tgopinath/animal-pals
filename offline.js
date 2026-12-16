// Offline pack: saves the library's photos, bundled calls and English and Tamil narration into
// one cache, so the 58 library animals can be seen and heard with no internet (sw.js serves them).
// Wild recordings, videos, 3D models and "every species" still need the internet.

export const PACK = 'ap-pack-v1';
// More packs: the Identify models (so sound and photo guessing work offline) and "your area"
// (the last Species near you list's photos; the list itself is kept in localStorage).
export const PACK_ID = 'ap-pack-id-v1';
export const PACK_NEAR = 'ap-pack-near-v1';
export const PACKS = [PACK, PACK_ID, PACK_NEAR];

export function packFiles(beings, calls, ta, photoMap) {
  const files = [];
  for (const b of beings) {
    files.push(`audio/en/${b.key}-name.m4a`, `audio/en/${b.key}-about.m4a`);
    if (ta[b.key]) files.push(`audio/ta/${b.key}-name.m4a`, `audio/ta/${b.key}-about.m4a`);
    if (calls[b.key]) files.push(`audio/calls/${b.key}.m4a`);
  }
  const photos = [];
  for (const b of beings) {
    const u = photoMap?.[b.id]?.url;
    if (u) photos.push(u, u.replace(/\/(square|small|medium|thumb)\./, '/large.'), u.replace(/\/(large|medium|original)\./, '/small.'));
  }
  return { files, photos: [...new Set(photos)] };
}

export const packSupported = () => 'caches' in window && 'serviceWorker' in navigator;

/** Downloads the pack. onProgress(done, total). Returns the number of items saved. */
export async function savePack({ files, photos = [] }, onProgress, name = PACK) {
  const c = await caches.open(name);
  const all = [...files.map(f => ({ url: f, cors: true })), ...photos.map(u => ({ url: u, cors: false }))];
  let done = 0, ok = 0;
  const work = all.slice();
  const worker = async () => {
    while (work.length) {
      const it = work.shift();
      try {
        // Photos are fetched with CORS (iNaturalist allows it) so the cache stores real, small replies.
        const r = await fetch(it.url).catch(() => (it.cors ? null : fetch(it.url, { mode: 'no-cors' })));
        if (!r) throw new Error('offline');
        if (r.ok || r.type === 'opaque') { await c.put(it.url, r); ok++; }
      } catch { /* skip: a missing file should not stop the pack */ }
      onProgress?.(++done, all.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return ok;
}

export async function packCount(name = PACK) {
  if (!('caches' in window)) return 0;
  if (!(await caches.has(name))) return 0;
  return (await (await caches.open(name)).keys()).length;
}

export const deletePack = (name = PACK) => caches.delete(name);

/** Photos of a saved "Species near you" list. */
export const nearFiles = items => ({ files: [], photos: [...new Set((items || []).map(i => i.photo).filter(Boolean))] });
