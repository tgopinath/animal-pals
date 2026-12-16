// Badges and daily challenges, kept on this device only (localStorage). Nothing is sent anywhere.
// Counts come from what the child really does: animals opened, calls heard, quiz answers, saves.

const KEY = 'ap.progress.v1';
const today = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const fresh = () => ({ seen: [], heard: [], correct: 0, bestStreak: 0, days: {}, challengeDays: [], sighted: [], sightPhotos: 0, pets: [], ids: 0 });

export function load(store) {
  const p = { ...fresh(), ...(store.get(KEY, null) || {}) };
  return p;
}
const save = (store, p) => store.set(KEY, p);
const day = (p, d = today()) => (p.days[d] ||= { seen: [], heard: [], correct: 0 });

/** Daily challenge: three small tasks. The animal of the day comes from the date, so it is the same all day. */
export function challengeFor(beings, d = today()) {
  let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = beings.filter(b => !b.quiet);
  const star = pool[h % pool.length];
  return [
    { id: 'meet', label: `Meet the ${star.name.toLowerCase()}`, key: star.key, done: p => day(p, d).seen.includes(star.key) },
    { id: 'hear', label: 'Hear 3 different animals', done: p => day(p, d).heard.length >= 3, n: p => Math.min(3, day(p, d).heard.length), of: 3 },
    { id: 'quiz', label: 'Get 3 quiz answers right', done: p => day(p, d).correct >= 3, n: p => Math.min(3, day(p, d).correct), of: 3 },
  ];
}

export const BADGES = [
  { id: 'first-look', name: 'First look', how: 'Open any animal', test: p => p.seen.length >= 1 },
  { id: 'explorer', name: 'Explorer', how: 'Open 10 different animals', test: p => p.seen.length >= 10 },
  { id: 'zoo-keeper', name: 'Zoo keeper', how: 'Open every animal in the library', test: (p, total) => p.seen.length >= total },
  { id: 'good-ears', name: 'Good ears', how: 'Hear 10 different animals', test: p => p.heard.length >= 10 },
  { id: 'sound-expert', name: 'Sound expert', how: 'Hear 30 different animals', test: p => p.heard.length >= 30 },
  { id: 'quiz-star', name: 'Quiz star', how: 'Get 10 quiz answers right', test: p => p.correct >= 10 },
  { id: 'quiz-champ', name: 'Quiz champion', how: 'Get 50 quiz answers right', test: p => p.correct >= 50 },
  { id: 'on-a-roll', name: 'On a roll', how: '5 right in a row in a quiz', test: p => p.bestStreak >= 5 },
  { id: 'collector', name: 'Collector', how: 'Save 5 animals', test: (p, _t, faves) => faves >= 5 },
  { id: 'challenger', name: 'Challenger', how: 'Finish the daily challenge', test: p => p.challengeDays.length >= 1 },
  { id: 'week-of-wild', name: 'Week of the wild', how: 'Finish the daily challenge on 7 days', test: p => p.challengeDays.length >= 7 },
  { id: 'first-sighting', name: 'First sighting', how: 'Log an animal you saw', test: p => p.sighted.length >= 1 },
  { id: 'spotter', name: 'Spotter', how: 'Log 5 different animals you saw', test: p => p.sighted.length >= 5 },
  { id: 'nature-detective', name: 'Nature detective', how: 'Log 15 different animals you saw', test: p => p.sighted.length >= 15 },
  { id: 'photographer', name: 'Wildlife photographer', how: 'Log a sighting with your own photo', test: p => p.sightPhotos >= 1 },
  { id: 'identifier', name: 'Animal detective', how: 'Identify an animal by its sound or a photo', test: p => p.ids >= 1 },
  { id: 'pet-pal', name: 'Pet pal', how: 'Play all three pet care games', test: p => ['feed', 'dress', 'doctor'].every(g => p.pets.includes(g)) },
];

export function earned(p, total, faves) {
  return BADGES.filter(b => b.test(p, total, faves)).map(b => b.id);
}

/** Records an event; returns the names of badges earned by it (for a cheer). */
export function record(store, kind, value, { total, faves, beings }) {
  const p = load(store), before = new Set(earned(p, total, faves)), d = day(p);
  if (kind === 'seen' && value) { if (!p.seen.includes(value)) p.seen.push(value); if (!d.seen.includes(value)) d.seen.push(value); }
  if (kind === 'heard' && value) { if (!p.heard.includes(value)) p.heard.push(value); if (!d.heard.includes(value)) d.heard.push(value); }
  if (kind === 'correct') { p.correct++; d.correct++; p.bestStreak = Math.max(p.bestStreak, value || 0); }
  if (kind === 'sighting' && value?.name) { const n = value.name.toLowerCase(); if (!p.sighted.includes(n)) p.sighted.push(n); if (value.photo) p.sightPhotos++; }
  if (kind === 'pet' && value && !p.pets.includes(value)) p.pets.push(value);
  if (kind === 'identify') p.ids++;
  const t = today();
  if (!p.challengeDays.includes(t) && challengeFor(beings, t).every(c => c.done(p))) p.challengeDays.push(t);
  // keep only the last 30 days of daily counts
  const keys = Object.keys(p.days); if (keys.length > 30) for (const k of keys.slice(0, keys.length - 30)) delete p.days[k];
  save(store, p);
  return BADGES.filter(b => b.test(p, total, faves) && !before.has(b.id)).map(b => b.name);
}

export const _test = { today, fresh };
