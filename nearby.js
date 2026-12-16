// "Species near you": wild animals recorded around a place, from GBIF's free, keyless occurrence API.
// The location is snapped to a 0.5-degree grid (about 50 km) before it is sent, so GBIF never sees
// where exactly the child is. Nothing else is sent anywhere.

export const GBIF = 'https://api.gbif.org/v1';
export const PLACES = [
  { name: 'Chennai', lat: 13.08, lng: 80.27 }, { name: 'Bengaluru', lat: 12.97, lng: 77.59 }, { name: 'Hyderabad', lat: 17.39, lng: 78.49 },
  { name: 'Mumbai', lat: 19.08, lng: 72.88 }, { name: 'Delhi', lat: 28.61, lng: 77.21 }, { name: 'Kolkata', lat: 22.57, lng: 88.36 },
  { name: 'Guwahati', lat: 26.14, lng: 91.74 }, { name: 'Kochi', lat: 9.93, lng: 76.27 }, { name: 'London', lat: 51.51, lng: -0.13 },
  { name: 'New York', lat: 40.71, lng: -74.01 }, { name: 'Sydney', lat: -33.87, lng: 151.21 }, { name: 'Nairobi', lat: -1.29, lng: 36.82 },
];
// GBIF class keys for the filter chips (GBIF splits reptiles into three classes); label = i18n key.
export const CLASSES = [
  { key: '', label: 'clsAll' }, { key: '359', label: 'clsMammals' }, { key: '212', label: 'clsBirds' },
  { key: '11592253,11418114,11493978', label: 'clsReptiles' }, { key: '131', label: 'clsAmphibians' }, { key: '216', label: 'clsInsects' },
];

const snap = v => Math.round(v * 2) / 2;
/** A box about 55 km across around the grid point nearest to lat/lng. */
export function roundedBox(lat, lng) {
  const la = Math.max(-89.5, Math.min(89.5, snap(lat))), lo = snap(lng);
  return { lat: la, lng: lo, south: la - 0.25, north: la + 0.25, west: lo - 0.25, east: lo + 0.25 };
}
const fmt = n => Number(n.toFixed(2));
export function speciesUrl(box, classKey = '', limit = 30) {
  const q = new URLSearchParams({
    limit: '0', facet: 'speciesKey', facetLimit: String(limit), kingdomKey: '1', hasCoordinate: 'true', occurrenceStatus: 'PRESENT',
    decimalLatitude: `${fmt(box.south)},${fmt(box.north)}`, decimalLongitude: `${fmt(box.west)},${fmt(box.east)}`,
  });
  for (const k of String(classKey).split(',').filter(Boolean)) q.append('classKey', k);
  return `${GBIF}/occurrence/search?${q}`;
}
/** [{ key, count }] from a facet reply, most recorded first. */
export function parseFacets(json) {
  const f = (json?.facets || []).find(x => x.field === 'SPECIES_KEY');
  return (f?.counts || []).map(c => ({ key: Number(c.name), count: c.count })).filter(c => c.key).sort((a, b) => b.count - a.count);
}
/** Smaller photo for iNaturalist-hosted media; other hosts are left as they are. */
export const mediumPhoto = url => url?.replace(/\/original\.(jpe?g|png)/i, '/medium.$1');

const get = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const j = i++; try { out[j] = await fn(items[j], j); } catch { out[j] = null; } } }));
  return out;
}

/** Fetches the list for a place: [{ key, count, sci, name, cls, photo: null }] (names only; fast). */
export async function fetchNearby(box, classKey = '') {
  const facets = parseFacets(await get(speciesUrl(box, classKey)));
  return (await pool(facets, 8, async f => {
    const sp = await get(`${GBIF}/species/${f.key}`);
    return { key: f.key, count: f.count, sci: sp.canonicalName || sp.scientificName, name: sp.vernacularName || '', cls: sp.class || '', photo: null, credit: '' };
  })).filter(Boolean);
}
/** Adds a photo to each item with lookup(item) -> { photo, credit } | null; onEach(item) as each arrives. */
export async function fillPhotos(items, lookup, onEach, n = 3) {
  await pool(items, n, async it => {
    const r = await lookup(it);
    if (r?.photo) { it.photo = r.photo; it.credit = r.credit || ''; onEach?.(it); }
  });
  return items;
}
