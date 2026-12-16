// On-device animal guessing: by sound (Google's YAMNet, Apache-2.0) and by photo (MobileNet v2, Apache-2.0).
// Both models are served from this site (models/) and run in the browser with TensorFlow.js — no audio or
// photo ever leaves the device. Their labels are mapped to the library's animals; anything else is shown
// as "looks like <label>, not in our library". Results are always worded as a best guess.

// ---------------------------------------------------------------- sound (YAMNet / AudioSet labels)
// YAMNet class index -> library keys. Only labels that really mean that animal are mapped.
export const SOUND_MAP = {
  69: ['dog'], 70: ['dog'], 71: ['dog'], 73: ['dog'], 74: ['dog'], 75: ['dog'],
  72: ['wolf', 'dog'], 117: ['dog', 'wolf'],
  76: ['cat'], 77: ['cat'], 78: ['cat'], 80: ['cat'],
  82: ['horse'], 83: ['horse'], 84: ['horse'],
  85: ['cow'], 86: ['cow'],
  88: ['pig'], 89: ['pig'],
  90: ['goat'], 91: ['goat', 'sheep'], 92: ['sheep'],
  94: ['chicken'], 95: ['chicken'], 96: ['chicken'],
  99: ['duck'], 100: ['duck'],
  104: ['lion', 'tiger'], 105: ['lion', 'tiger'],
  110: ['pigeon'], 111: ['pigeon'],
  112: ['crow'], 113: ['crow'],
  114: ['owl'], 115: ['owl'],
  122: ['cricket'],
  125: ['bee'], 126: ['bee'],
  127: ['frog'], 128: ['frog'],
  131: ['whale'],
};
// Animal labels from YAMNet's class map (index 67-131), for sounds outside the library.
export const SOUND_LABELS = { 67: 'Animal', 68: 'Domestic animals, pets', 69: 'Dog', 70: 'Bark', 71: 'Yip', 72: 'Howl', 73: 'Bow-wow', 74: 'Growling', 75: 'Whimper (dog)', 76: 'Cat', 77: 'Purr', 78: 'Meow', 79: 'Hiss', 80: 'Caterwaul', 81: 'Livestock, farm animals, working animals', 82: 'Horse', 83: 'Clip-clop', 84: 'Neigh, whinny', 85: 'Cattle, bovinae', 86: 'Moo', 87: 'Cowbell', 88: 'Pig', 89: 'Oink', 90: 'Goat', 91: 'Bleat', 92: 'Sheep', 93: 'Fowl', 94: 'Chicken, rooster', 95: 'Cluck', 96: 'Crowing, cock-a-doodle-doo', 97: 'Turkey', 98: 'Gobble', 99: 'Duck', 100: 'Quack', 101: 'Goose', 102: 'Honk', 103: 'Wild animals', 104: 'Roaring cats (lions, tigers)', 105: 'Roar', 106: 'Bird', 107: 'Bird vocalization, bird call, bird song', 108: 'Chirp, tweet', 109: 'Squawk', 110: 'Pigeon, dove', 111: 'Coo', 112: 'Crow', 113: 'Caw', 114: 'Owl', 115: 'Hoot', 116: 'Bird flight, flapping wings', 117: 'Canidae, dogs, wolves', 118: 'Rodents, rats, mice', 119: 'Mouse', 120: 'Patter', 121: 'Insect', 122: 'Cricket', 123: 'Mosquito', 124: 'Fly, housefly', 125: 'Buzz', 126: 'Bee, wasp, etc.', 127: 'Frog', 128: 'Croak', 129: 'Snake', 130: 'Rattle', 131: 'Whale vocalization' };
// Too general to name an animal ("Animal", "Wild animals", "Domestic animals"...).
const SOUND_VAGUE = new Set([67, 68, 81, 103, 93]);

/**
 * Turns YAMNet's mean class scores (array of 521) into a guess.
 * Returns { picks: [{ key, score }], other: { label, score } | null, unsure: boolean }.
 */
export function rankSound(scores, { min = 0.08 } = {}) {
  const byKey = {};
  for (const [i, keys] of Object.entries(SOUND_MAP)) for (const k of keys) byKey[k] = Math.max(byKey[k] || 0, scores[i] || 0);
  const picks = Object.entries(byKey).map(([key, score]) => ({ key, score })).filter(p => p.score >= min).sort((a, b) => b.score - a.score).slice(0, 3);
  let other = null;
  for (let i = 67; i <= 131; i++) {
    if (SOUND_MAP[i] || SOUND_VAGUE.has(i)) continue;
    if ((scores[i] || 0) >= min && (!other || scores[i] > other.score)) other = { label: SOUND_LABELS[i], score: scores[i] };
  }
  if (other && picks[0] && picks[0].score >= other.score) other = null; // a library animal won
  if (other) other.kind = [106, 107, 108, 109, 116].some(i => SOUND_LABELS[i] === other.label) ? 'bird' : [121, 125].some(i => SOUND_LABELS[i] === other.label) ? 'insect' : null;
  return { picks: other ? [] : picks, other, unsure: !picks.length && !other };
}

// ---------------------------------------------------------------- photo (MobileNet / ImageNet labels)
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// ImageNet class index -> library key, only where the ImageNet class is that same kind of animal.
const IMAGE_GROUPS = {
  lion: [291], tiger: [292], cheetah: [293], elephant: [101, 385, 386], zebra: [340], camel: [354], hippo: [344],
  bear: [294, 295, 296, 297], wolf: [269, 270, 271], fox: [277, 278, 279, 280], squirrel: [335], kangaroo: [104], panda: [388],
  monkey: range(370, 382), dog: range(151, 268), cat: [281, 282, 283, 284, 285], cow: [345], horse: [339], sheep: [348],
  pig: [341], rabbit: [330, 331, 332], chicken: [7, 8], peacock: [84], parrot: [87, 88, 89, 90], owl: [24], eagle: [22],
  flamingo: [130], stork: [127, 128], ostrich: [9], penguin: [145], shark: [2, 3, 4], clownfish: [393], jellyfish: [107],
  turtle: [33, 34], crocodile: [49], chameleon: [47], frog: [30, 31, 32], bee: [309], butterfly: range(321, 326),
  cricket: [312], ladybug: [301],
};
export const IMAGE_MAP = Object.fromEntries(Object.entries(IMAGE_GROUPS).flatMap(([k, ids]) => ids.map(i => [i, k])));

/**
 * Turns MobileNet's 1000 ImageNet probabilities into a guess.
 * names(i) gives the ImageNet label for index i. Returns the same shape as rankSound.
 */
export function rankImage(probs, names, { min = 0.12 } = {}) {
  const byKey = {};
  let bestOther = null;
  probs.forEach((p, i) => {
    const k = IMAGE_MAP[i];
    if (k) byKey[k] = (byKey[k] || 0) + p;
    else if (!bestOther || p > bestOther.score) bestOther = { label: String(names(i) || '').split(',')[0], score: p };
  });
  const picks = Object.entries(byKey).map(([key, score]) => ({ key, score })).sort((a, b) => b.score - a.score).filter(p => p.score >= min).slice(0, 3);
  const other = bestOther && bestOther.score >= min && (!picks[0] || bestOther.score > picks[0].score) ? bestOther : null;
  return { picks: other ? [] : picks, other, unsure: !picks.length && !other };
}

// ---------------------------------------------------------------- loading (browser only)
export const MODEL_FILES = [
  'vendor/tf.min.js', 'vendor/mobilenet.min.js', 'vendor/imagenet-classes.js',
  'models/yamnet/model.json', ...[1, 2, 3, 4].map(i => `models/yamnet/group1-shard${i}of4.bin`),
  'models/mobilenet/model.json', ...[1, 2, 3, 4].map(i => `models/mobilenet/group1-shard${i}of4`),
];
const loadScript = src => new Promise((ok, fail) => {
  if (document.querySelector(`script[data-src="${src}"]`)) return ok();
  const s = document.createElement('script'); s.src = src; s.dataset.src = src; s.onload = ok; s.onerror = () => fail(new Error(`load ${src}`));
  document.head.appendChild(s);
});
let tfReady;
const loadTf = () => (tfReady ||= loadScript('vendor/tf.min.js').then(() => window.tf.ready()).then(() => window.tf));
let yam, mob;
export const loadSoundModel = () => (yam ||= loadTf().then(tf => tf.loadGraphModel('models/yamnet/model.json')).catch(e => { yam = null; throw e; }));
export const loadPhotoModel = () => (mob ||= loadTf().then(() => loadScript('vendor/mobilenet.min.js'))
  .then(() => window.mobilenet.load({ version: 2, alpha: 1, modelUrl: 'models/mobilenet/model.json', inputRange: [0, 1] })).catch(e => { mob = null; throw e; }));

/** Decodes any recording (Blob) and resamples it to 16 kHz mono, as YAMNet expects. */
export async function toWaveform16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const buf = await new Promise((ok, fail) => blob.arrayBuffer().then(ab => ctx.decodeAudioData(ab, ok, fail)));
  ctx.close?.();
  const secs = Math.min(buf.duration, 15); // longer clips: the first 15 seconds are enough
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(secs * 16000)), 16000);
  const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const out = await off.startRendering();
  return out.getChannelData(0);
}

/** Runs YAMNet on a recording; returns rankSound's result. */
export async function guessSound(blob) {
  const [model, wave] = await Promise.all([loadSoundModel(), toWaveform16k(blob)]);
  const tf = window.tf;
  const mean = tf.tidy(() => {
    const outs = model.predict(tf.tensor1d(wave));
    const scores = (Array.isArray(outs) ? outs : [outs]).find(t => t.shape[1] === 521);
    return scores.mean(0);
  });
  const arr = Array.from(await mean.data()); mean.dispose();
  return rankSound(arr);
}

/** Runs MobileNet on an image element / canvas; returns rankImage's result. */
export async function guessPhoto(img) {
  const [model, { IMAGENET }] = await Promise.all([loadPhotoModel(), import('./vendor/imagenet-classes.js')]);
  const tf = window.tf;
  const probs = tf.tidy(() => tf.softmax(model.infer(img, false)).squeeze());
  const arr = Array.from(await probs.data()); probs.dispose();
  return rankImage(arr, i => IMAGENET[i]);
}

/** Records from the microphone for `secs` seconds; returns a Blob. */
export async function recordMic(secs = 5, onTick) {
  // If the permission prompt is never answered, give up after 20 s instead of waiting forever.
  const stream = await Promise.race([
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false } }),
    new Promise((_, fail) => setTimeout(() => fail(Object.assign(new Error('mic'), { name: 'NotAllowedError' })), 20000)),
  ]);
  try {
    const rec = new MediaRecorder(stream), parts = [];
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(ok => { rec.onstop = ok; });
    rec.start();
    for (let s = secs; s > 0; s--) { onTick?.(s); await new Promise(r => setTimeout(r, 1000)); }
    rec.stop(); await done;
    return new Blob(parts, { type: rec.mimeType || 'audio/webm' });
  } finally { stream.getTracks().forEach(t => t.stop()); }
}
