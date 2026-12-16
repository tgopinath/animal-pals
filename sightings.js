// Sightings log: animals the child has seen, with an optional photo. Kept only on this device
// (IndexedDB); nothing is uploaded. Photos are shrunk to at most 1024 px before they are stored.

const DB = 'ap-sightings', STORE = 's';
let dbp;
const open = () => (dbp ||= new Promise((ok, fail) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
}));
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((ok, fail) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE); let out;
    Promise.resolve(fn(s)).then(v => { out = v; });
    t.oncomplete = () => ok(out); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error);
  });
};
const req = r => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });

export const supported = () => 'indexedDB' in window;
/** Saves { key?, name, at, place?, note?, photo?: Blob }. Returns the new id. */
export const addSighting = s => tx('readwrite', st => req(st.add({ ...cleanSighting(s), created: Date.now() })));
export const listSightings = () => tx('readonly', st => req(st.getAll())).then(l => l.sort((a, b) => b.at - a.at || b.id - a.id));
export const deleteSighting = id => tx('readwrite', st => req(st.delete(id)));

/** Trims and checks a sighting before it is stored (exported for tests). */
export function cleanSighting(s) {
  const name = String(s.name || '').trim().slice(0, 80);
  if (!name) throw new Error('name');
  const at = Number.isFinite(s.at) ? s.at : Date.now();
  return { key: s.key || null, name, at, place: String(s.place || '').trim().slice(0, 80), note: String(s.note || '').trim().slice(0, 300), photo: s.photo || null };
}

/** Shrinks a photo File/Blob to a JPEG at most `max` px on the long side. */
export async function shrinkPhoto(file, max = 1024) {
  const bmp = await createImageBitmap(file).catch(() => null);
  let w, h, src;
  if (bmp) { w = bmp.width; h = bmp.height; src = bmp; }
  else {
    src = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
}
