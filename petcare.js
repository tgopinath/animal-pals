// Three pet-care mini games, made for this app: Feed time, Dress up and Pet doctor.
// Pets and props are drawn with the device's emoji; every rule and line of text is our own.
// ctx = { t(key, vars), nameOf(key), celebrate(el), flop(el), say(text), done(game) }

// What each animal eats, in kid terms. Only foods it really eats are marked right.
export const DIETS = {
  cow: ['grass'], horse: ['grass', 'carrot'], rabbit: ['carrot', 'grass'], monkey: ['banana', 'apple'], panda: ['bamboo'],
  dog: ['bone'], cat: ['fish'], lion: ['meat'], tiger: ['meat'], penguin: ['fish'], chicken: ['corn'], parrot: ['apple', 'corn'],
  bee: ['flower'], butterfly: ['flower'], elephant: ['grass', 'banana'], frog: ['bug'], squirrel: ['nut'], bear: ['honey', 'fish'],
  giraffe: ['leaves'], goat: ['grass', 'leaves'], sheep: ['grass'],
};
export const FOODS = {
  grass: '🌾', leaves: '🌿', carrot: '🥕', banana: '🍌', bamboo: '🎋', bone: '🦴', fish: '🐟', meat: '🍖', corn: '🌽',
  flower: '🌸', bug: '🐛', nut: '🥜', honey: '🍯', apple: '🍎',
};
const EMOJI = {
  cow: '🐄', horse: '🐎', rabbit: '🐇', monkey: '🐒', panda: '🐼', dog: '🐕', cat: '🐈', lion: '🦁', tiger: '🐅', penguin: '🐧',
  chicken: '🐓', parrot: '🦜', bee: '🐝', butterfly: '🦋', elephant: '🐘', frog: '🐸', squirrel: '🐿️', bear: '🐻', giraffe: '🦒', goat: '🐐', sheep: '🐑',
};
const rnd = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Four food choices for an animal: at least one right, the rest wrong (exported for tests). */
export function foodChoices(animal, n = 4) {
  const ok = DIETS[animal];
  const right = rnd(ok);
  const wrong = shuffle(Object.keys(FOODS).filter(f => !ok.includes(f))).slice(0, n - 1);
  return shuffle([right, ...wrong]);
}

// ---------------------------------------------------------------- Feed time
export function feedGame(root, ctx, last) {
  let animal; do { animal = rnd(Object.keys(DIETS)); } while (animal === last && Object.keys(DIETS).length > 1);
  const need = 3; let fed = 0;
  const name = ctx.nameOf(animal);
  root.innerHTML = `<div class="pc-stage">
      <div class="pc-pet" id="pcPet" aria-live="polite"><span class="pc-emoji" aria-hidden="true">${EMOJI[animal]}</span></div>
      <p class="pc-say" id="pcSay">${ctx.t('hungry', { name })}</p>
      <div class="pc-meter" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="0" aria-label="Tummy"><i id="pcFill"></i></div>
    </div>
    <div class="pc-tray" id="pcTray"></div>
    <div class="pc-foot"><button class="btn" id="pcNext" hidden>${ctx.t('nextPet')}</button></div>`;
  const pet = root.querySelector('#pcPet'), say = root.querySelector('#pcSay'), tray = root.querySelector('#pcTray');
  const deal = () => {
    tray.innerHTML = foodChoices(animal).map(f => `<button class="pc-food" data-f="${f}" aria-label="${f}">${FOODS[f]}</button>`).join('');
  };
  const give = (btn) => {
    if (fed >= need) return;
    const f = btn.dataset.f;
    if (DIETS[animal].includes(f)) {
      fed++;
      pet.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 380 });
      root.querySelector('#pcFill').style.width = `${(fed / need) * 100}%`;
      root.querySelector('.pc-meter').setAttribute('aria-valuenow', fed);
      say.textContent = fed >= need ? ctx.t('fed') : ctx.t('yum', { name });
      if (fed >= need) { ctx.celebrate(pet); ctx.done('feed'); tray.innerHTML = ''; root.querySelector('#pcNext').hidden = false; }
      else deal();
    } else { say.textContent = ctx.t('notThat', { name }); ctx.flop(btn); }
    ctx.say(say.textContent);
  };
  // Tap to feed, or drag the food onto the animal.
  let drag = null;
  tray.addEventListener('pointerdown', e => {
    const b = e.target.closest('.pc-food'); if (!b) return;
    drag = { b, x: e.clientX, y: e.clientY, moved: false, ghost: null };
    b.setPointerCapture(e.pointerId);
  });
  tray.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
      drag.moved = true; drag.ghost = drag.b.cloneNode(true); drag.ghost.className = 'pc-food pc-ghost'; document.body.appendChild(drag.ghost);
    }
    if (drag.ghost) { drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`; }
  });
  const end = e => {
    if (!drag) return;
    const d = drag; drag = null; d.ghost?.remove();
    if (!d.moved) return give(d.b);
    const r = pet.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) give(d.b);
  };
  tray.addEventListener('pointerup', end); tray.addEventListener('pointercancel', () => { drag?.ghost?.remove(); drag = null; });
  root.querySelector('#pcNext').onclick = () => feedGame(root, ctx, animal);
  deal();
  ctx.say(say.textContent);
}

// ---------------------------------------------------------------- Dress up
export const OUTFIT = {
  head: ['🎩', '👑', '🧢', '🎓', '⛑️', '🌸'],
  eyes: ['🕶️', '👓'],
  neck: ['🧣', '🎀', '🏅'],
  hold: ['🎈', '🌂', '🌻', '🪁'],
};
const PETS = ['dog', 'cat', 'rabbit', 'panda', 'penguin', 'bear', 'monkey', 'frog'];
const BGS = ['#FDE7C8', '#D7F0E2', '#DCE8FD', '#F8D9E6', '#EFE6FB', '#FFF6BF'];
/** Wears or removes an item: one per slot (exported for tests). */
export function toggleItem(worn, slot, item) {
  const next = { ...worn };
  if (next[slot] === item) delete next[slot]; else next[slot] = item;
  return next;
}
export function dressGame(root, ctx) {
  let pet = 'dog', worn = {}, bg = BGS[0];
  const draw = () => {
    root.innerHTML = `<div class="pc-pets" role="group" aria-label="Pet">${PETS.map(p => `<button class="pc-chip" data-pet="${p}" aria-pressed="${p === pet}" aria-label="${ctx.nameOf(p)}">${EMOJI[p]}</button>`).join('')}</div>
      <div class="pc-stage pc-dress" style="background:${bg}">
        <div class="pc-doll" id="pcDoll"><span class="pc-emoji" aria-hidden="true">${EMOJI[pet]}</span>
          ${Object.entries(worn).map(([s, i]) => `<span class="pc-wear pc-${s}" aria-hidden="true">${i}</span>`).join('')}</div>
        <p class="pc-say">${ctx.nameOf(pet)}</p>
      </div>
      <div class="pc-slots">${Object.entries(OUTFIT).map(([s, items]) => `<div class="pc-slot">${items.map(i => `<button class="pc-item" data-slot="${s}" data-i="${i}" aria-pressed="${worn[s] === i}">${i}</button>`).join('')}</div>`).join('')}
        <div class="pc-slot">${BGS.map(c => `<button class="pc-bg" data-bg="${c}" style="background:${c}" aria-label="Background colour" aria-pressed="${c === bg}"></button>`).join('')}</div>
      </div>
      <div class="pc-foot row"><button class="btn outline" id="pcRand">${ctx.t('randomLook')}</button><button class="btn outline" id="pcClear">${ctx.t('clearAll')}</button><button class="btn accent" id="pcDone">${ctx.t('snap')}</button></div>`;
  };
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pet) { pet = b.dataset.pet; draw(); return; }
    if (b.dataset.slot) { worn = toggleItem(worn, b.dataset.slot, b.dataset.i); draw(); return; }
    if (b.dataset.bg) { bg = b.dataset.bg; draw(); return; }
    if (b.id === 'pcRand') { worn = Object.fromEntries(Object.entries(OUTFIT).filter(() => Math.random() > .3).map(([s, l]) => [s, rnd(l)])); bg = rnd(BGS); draw(); return; }
    if (b.id === 'pcClear') { worn = {}; draw(); return; }
    if (b.id === 'pcDone') { ctx.celebrate(root.querySelector('#pcDoll')); ctx.done('dress'); }
  };
  draw();
}

// ---------------------------------------------------------------- Pet doctor
export const STEPS = [
  { id: 'temp', tool: '🌡️', key: 'stepTemp' },
  { id: 'clean', tool: '🧽', key: 'stepClean' },
  { id: 'bandage', tool: '🩹', key: 'stepBandage' },
  { id: 'medicine', tool: '🥄', key: 'stepMedicine' },
  { id: 'hug', tool: '❤️', key: 'stepHug' },
];
/** Is this tool the next right step? (exported for tests) */
export const nextStep = done => STEPS[done.length] || null;
export function doctorGame(root, ctx, last) {
  let pet; do { pet = rnd(PETS); } while (pet === last);
  const done = [];
  const mood = () => done.length >= STEPS.length ? '😊' : done.length >= 3 ? '🙂' : '🤒';
  const draw = (msg) => {
    root.innerHTML = `<div class="pc-stage pc-clinic">
        <div class="pc-pet ${done.includes('clean') ? '' : 'muddy'}" id="pcPet"><span class="pc-emoji" aria-hidden="true">${EMOJI[pet]}</span>
          <span class="pc-mood" aria-hidden="true">${mood()}</span>
          ${done.includes('bandage') ? '<span class="pc-band" aria-hidden="true">🩹</span>' : ''}
          ${done.includes('temp') && !done.includes('hug') ? '<span class="pc-temp" aria-hidden="true">🌡️</span>' : ''}
          ${done.includes('hug') ? '<span class="pc-hearts" aria-hidden="true">💕</span>' : ''}</div>
        <p class="pc-say" aria-live="polite">${msg}</p>
      </div>
      <ol class="pc-steps">${STEPS.map(s => `<li class="${done.includes(s.id) ? 'done' : ''}"><button class="pc-tool" data-s="${s.id}" ${done.includes(s.id) ? 'disabled' : ''}><span aria-hidden="true">${s.tool}</span>${ctx.t(s.key)}</button></li>`).join('')}</ol>
      <p class="muted pc-note">${ctx.t('pretendOnly')}</p>
      <div class="pc-foot"><button class="btn" id="pcNext" ${done.length >= STEPS.length ? '' : 'hidden'}>${ctx.t('nextPet')}</button></div>`;
  };
  root.onclick = e => {
    const b = e.target.closest('.pc-tool');
    if (e.target.closest('#pcNext')) return doctorGame(root, ctx, pet);
    if (!b) return;
    const want = nextStep(done);
    if (!want) return;
    if (b.dataset.s !== want.id) { ctx.flop(b); const m = ctx.t('wrongTool', { tool: ctx.t(want.key).toLowerCase() }); draw(m); ctx.say(m); return; }
    done.push(want.id);
    const fin = done.length >= STEPS.length;
    const m = fin ? ctx.t('allBetter') : ctx.t(nextStep(done).key);
    draw(m); ctx.say(m);
    if (fin) { ctx.celebrate(root.querySelector('#pcPet')); ctx.done('doctor'); }
  };
  draw(ctx.t('doctorHow'));
}

export const GAMES = { feed: feedGame, dress: dressGame, doctor: doctorGame };
export const GAME_ICON = { feed: '🍎', dress: '🎩', doctor: '🩺' };
