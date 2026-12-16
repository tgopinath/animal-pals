// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { BEINGS } from '../data.js';
import { TA } from '../data-ta.js';
import { LANGS, NAMES, STRINGS, t, nameIn, voiceFor } from '../i18n.js';
import { SOUND_MAP, rankSound, IMAGE_MAP, rankImage, MODEL_FILES } from '../identify.js';
import { roundedBox, speciesUrl, parseFacets, mediumPhoto, CLASSES } from '../nearby.js';
import { DIETS, FOODS, foodChoices, toggleItem, nextStep, STEPS } from '../petcare.js';
import * as Progress from '../progress.js';
import { cleanSighting } from '../sightings.js';
import { existsSync } from 'node:fs';

const keys = new Set(BEINGS.map(b => b.key));

test('every language has every screen string and every library name', () => {
  const en = Object.keys(STRINGS.en);
  for (const l of LANGS.map(l => l.code).filter(c => c !== 'en')) {
    for (const k of en) assert.ok(k in STRINGS[l], `${l}.${k}`);
  }
  for (const l of ['hi', 'te', 'kn']) for (const k of keys) assert.ok(NAMES[l][k], `${l} name for ${k}`);
  for (const l of ['hi', 'te', 'kn']) for (const k of Object.keys(NAMES[l])) assert.ok(keys.has(k), `${l} has unknown key ${k}`);
});
test('names are in their own script', () => {
  const sc = { hi: /[ऀ-ॿ]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/ };
  for (const [l, re] of Object.entries(sc)) for (const [k, n] of Object.entries(NAMES[l])) assert.match(n, re, `${l}.${k}`);
});
test('t() fills placeholders and falls back to English', () => {
  assert.equal(t('en', 'meet', { name: 'lion' }), 'Meet the lion');
  assert.equal(t('xx', 'saved'), 'Saved');
  assert.equal(nameIn('hi', BEINGS.find(b => b.key === 'tiger'), TA), 'बाघ');
  assert.equal(nameIn('ta', BEINGS.find(b => b.key === 'tiger'), TA), TA.tiger.n);
  assert.equal(nameIn('en', BEINGS.find(b => b.key === 'tiger'), TA), 'Tiger');
});
test('voiceFor picks the right device voice or none', () => {
  const v = [{ lang: 'en-US' }, { lang: 'hi-IN', name: 'Lekha' }, { lang: 'ta_IN' }];
  assert.equal(voiceFor(v, 'hi').name, 'Lekha');
  assert.equal(voiceFor(v, 'ta').lang, 'ta_IN');
  assert.equal(voiceFor(v, 'kn'), null);
});

test('sound and photo maps only point at library animals', () => {
  for (const ks of Object.values(SOUND_MAP)) for (const k of ks) assert.ok(keys.has(k), k);
  for (const k of Object.values(IMAGE_MAP)) assert.ok(keys.has(k), k);
});
test('rankSound: a clear bark is a dog; a bird song is "a bird"; silence is unsure', () => {
  const s = new Array(521).fill(0);
  s[70] = 0.9; s[72] = 0.3;
  const r = rankSound(s);
  assert.equal(r.picks[0].key, 'dog');
  assert.ok(r.picks.some(p => p.key === 'wolf'));
  const b = new Array(521).fill(0); b[107] = 0.7;
  const rb = rankSound(b);
  assert.equal(rb.picks.length, 0); assert.equal(rb.other.kind, 'bird');
  assert.equal(rankSound(new Array(521).fill(0.01)).unsure, true);
});
test('rankImage adds up breeds and names unknown animals', () => {
  const p = new Array(1000).fill(0); p[207] = 0.4; p[208] = 0.3; p[291] = 0.1;
  const r = rankImage(p, i => `class ${i}`);
  assert.equal(r.picks[0].key, 'dog'); assert.ok(Math.abs(r.picks[0].score - 0.7) < 1e-9);
  const q = new Array(1000).fill(0); q[287] = 0.8; // lynx: not in the library
  const rq = rankImage(q, i => (i === 287 ? 'lynx, catamount' : 'x'));
  assert.equal(rq.other.label, 'lynx'); assert.equal(rq.picks.length, 0);
});
test('model files are in the repo', () => {
  for (const f of MODEL_FILES) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
});

test('nearby: location is snapped to a coarse grid before it is sent', () => {
  const b = roundedBox(13.0827, 80.2707);
  assert.deepEqual([b.lat, b.lng, b.south, b.north, b.west, b.east], [13, 80.5, 12.75, 13.25, 80.25, 80.75]);
  const u = new URL(speciesUrl(b, CLASSES.find(c => c.label === 'clsReptiles').key));
  assert.equal(u.searchParams.get('decimalLatitude'), '12.75,13.25');
  assert.deepEqual(u.searchParams.getAll('classKey'), ['11592253', '11418114', '11493978']);
  assert.ok(!u.href.includes('13.08'));
});
test('nearby: facets parse and photos shrink', () => {
  const f = parseFacets({ facets: [{ field: 'SPECIES_KEY', counts: [{ name: '5', count: 2 }, { name: '9', count: 7 }] }] });
  assert.deepEqual(f, [{ key: 9, count: 7 }, { key: 5, count: 2 }]);
  assert.equal(mediumPhoto('https://inaturalist-open-data.s3.amazonaws.com/photos/1/original.jpg'), 'https://inaturalist-open-data.s3.amazonaws.com/photos/1/medium.jpg');
});

test('feed: every animal has a right food among the choices', () => {
  for (const a of Object.keys(DIETS)) {
    assert.ok(keys.has(a), a);
    for (let i = 0; i < 20; i++) {
      const c = foodChoices(a);
      assert.equal(c.length, 4); assert.equal(new Set(c).size, 4);
      assert.ok(c.every(f => FOODS[f]));
      assert.equal(c.filter(f => DIETS[a].includes(f)).length, 1);
    }
  }
});
test('dress up: one item per slot, tap again to remove', () => {
  let w = toggleItem({}, 'head', '👑'); assert.deepEqual(w, { head: '👑' });
  w = toggleItem(w, 'head', '🎩'); assert.deepEqual(w, { head: '🎩' });
  w = toggleItem(w, 'head', '🎩'); assert.deepEqual(w, {});
});
test('doctor: steps go in order', () => {
  assert.equal(nextStep([]).id, 'temp');
  assert.equal(nextStep(STEPS.slice(0, 2).map(s => s.id)).id, 'bandage');
  assert.equal(nextStep(STEPS.map(s => s.id)), null);
});

const mem = () => { const m = {}; return { get: (k, d) => (k in m ? structuredClone(m[k]) : d), set: (k, v) => { m[k] = structuredClone(v); } }; };
test('badges for sightings, identify and pet care', () => {
  const st = mem(), o = { total: BEINGS.length, faves: 0, beings: BEINGS };
  assert.deepEqual(Progress.record(st, 'sighting', { name: 'Crow', photo: true }, o).sort(), ['First sighting', 'Wildlife photographer']);
  Progress.record(st, 'sighting', { name: 'crow' }, o); // same animal again: still one
  assert.equal(Progress.load(st).sighted.length, 1);
  for (const n of ['A', 'B', 'C']) Progress.record(st, 'sighting', { name: n }, o);
  assert.deepEqual(Progress.record(st, 'sighting', { name: 'D' }, o), ['Spotter']);
  assert.deepEqual(Progress.record(st, 'identify', null, o), ['Animal detective']);
  Progress.record(st, 'pet', 'feed', o); Progress.record(st, 'pet', 'dress', o);
  assert.deepEqual(Progress.record(st, 'pet', 'doctor', o), ['Pet pal']);
});
test('sightings are cleaned before saving', () => {
  assert.throws(() => cleanSighting({ name: '  ' }));
  const s = cleanSighting({ name: ' Peacock ', note: 'x'.repeat(400), at: 5 });
  assert.equal(s.name, 'Peacock'); assert.equal(s.note.length, 300); assert.equal(s.at, 5); assert.equal(s.photo, null);
});
