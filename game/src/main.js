// Eclipse Flip — entry point: screens, input, turn flow, staged screenshots,
// and a built-in autopilot playtest (?test=auto) that plays whole duels.
import { CARDS, RIVALS } from './cards.js';
import { newMatch, makeRng, spawn, say } from './state.js';
import { canPlay, playCard, attack, flipEclipse, beginTurn, legalTargets, cardById } from './rules.js';
import { planRivalTurn, autoPlayTurn } from './ai.js';
import { render, cardHtml, esc } from './render.js';
import { popAt, burstAt, shakeTable, celebrate } from './effects.js';
import { sfx, setSound, soundOn } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const rng = makeRng(Number(params.get('seed') ?? 7));

const progress = loadProgress();
function loadProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem('eclipse-flip') ?? 'null');
    if (saved && Array.isArray(saved.stars)) return saved;
  } catch { /* fresh start */ }
  return { stars: [0, 0, 0, 0, 0], feats: Array(12).fill(false), unlocked: 1 };
}
function saveProgress() {
  try { localStorage.setItem('eclipse-flip', JSON.stringify(progress)); } catch { /* private mode */ }
}

let state = newMatch(0, Number(params.get('seed') ?? 7));
const ui = { selectedHand: null, selectedAttacker: null, targetable: new Set(), flipping: false, cardById };

function draw() { render(state, ui, progress); }
function clearSelection() { ui.selectedHand = null; ui.selectedAttacker = null; ui.targetable = new Set(); }

function showEvents(events) {
  for (const e of events) {
    const el = e.uid ? document.querySelector(`[data-unit="${e.uid}"]`) : null;
    if (e.type === 'hit') { popAt(el, `-${e.amount}`); sfx.hit(); }
    if (e.type === 'hero-hit') {
      popAt(document.querySelector(`[data-life="${e.side}"]`), `-${e.amount} ♥`);
      burstAt(document.querySelector(`[data-hero="${e.side}"]`), '#ff8f9e');
      shakeTable(); sfx.heroHit();
    }
    if (e.type === 'death') { burstAt(el, '#e0aaff', 22); sfx.death(); }
    if (e.type === 'heal') { popAt(document.querySelector(`[data-life="${e.side}"]`), `+${e.amount} ♥`, '#8dffb0'); sfx.heal(); }
    if (e.type === 'play') { burstAt(el, '#ffc94d', 10); sfx.play(); }
    if (e.type === 'flip') sfx.flip();
    if (e.type === 'shield') popAt(el, 'SHIELD!', '#bfe8ff');
  }
}

function act(events) {
  draw();
  showEvents(events);
  if (state.over) setTimeout(showEndScreen, 650);
}

function doFlip() {
  if (state.active !== 'player' || state.flipUsed || state.over) return;
  ui.flipping = true;
  const events = flipEclipse(state, 'player');
  clearSelection();
  act(events);
  setTimeout(() => { ui.flipping = false; draw(); }, 580);
}

function endTurn() {
  if (state.active !== 'player' || state.over) return;
  clearSelection();
  beginTurn(state, 'foe');
  draw();
  setTimeout(() => {
    const events = planRivalTurn(state, rng);
    act(events);
    if (!state.over) {
      setTimeout(() => { beginTurn(state, 'player'); draw(); }, 420);
    }
  }, 650);
}

function startDuel(rivalIndex, seed) {
  state = newMatch(rivalIndex, seed ?? Math.floor(Math.random() * 100000));
  clearSelection();
  $('overlay').classList.remove('show');
  draw();
}

function awardFeats() {
  const f = progress.feats;
  if (state.over === 'win') {
    f[0] = true;
    if (state.player.hp === 1) f[2] = true;
    if (state.flips === 0) f[10] = true;
    if (state.rivalIndex >= 1) f[4 + state.rivalIndex] = true;
    const stars = state.player.hp >= 14 ? 3 : state.player.hp >= 7 ? 2 : 1;
    progress.stars[state.rivalIndex] = Math.max(progress.stars[state.rivalIndex], stars);
    progress.unlocked = Math.max(progress.unlocked, Math.min(5, state.rivalIndex + 2));
    if (progress.stars.reduce((a, b) => a + b, 0) >= 15) f[11] = true;
  }
  if (state.flips >= 3) f[1] = true;
  if (state.stats.blastKills >= 3) f[3] = true;
  if (state.stats.biggestHit >= 8) f[9] = true;
  saveProgress();
}

function showTitle() {
  const overlay = $('overlay');
  overlay.innerHTML = `<div class="sheet">
    <div class="eclipse-art">🌗</div>
    <h2>ECLIPSE <span class="night-word">FLIP</span></h2>
    <p class="tagline">24 two-faced cards · 5 rivals · 12 feats — flip the eclipse and <b>every power swaps</b>.</p>
    <div class="how">
      <div><b>☀🌙 TWO FACES</b>Each card shows its Day face and Night face. A gentle guard by day may be a venomous striker by night.</div>
      <div><b>🌑 ONE FLIP, FORECAST FIRST</b>Once per turn, flip the whole table. Hover FLIP: the forecast shows both boards' attack before/after and who falls to a frailer face.</div>
      <div><b>👁 READ INTENT</b>Your rival telegraphs lethal, flips and heavy plays. Counter with GUARDs, shields and your own flip.</div>
    </div>
    <div class="rival-pick">${RIVALS.map((r, i) => `
      <button data-rival="${i}" ${i >= progress.unlocked ? 'disabled' : ''}>
        <span class="face">${r.face}</span><b>${esc(r.name)}</b>
        ♥ ${r.hp} · ${i >= progress.unlocked ? '🔒 beat the rival before' : esc(r.taunt)}
        <span class="stars">${'★'.repeat(progress.stars[i])}${'☆'.repeat(3 - progress.stars[i])}</span>
      </button>`).join('')}</div>
    <button class="big-btn" id="play-btn">▶ DUEL ${esc(RIVALS[Math.min(progress.unlocked - 1, 4)].name.split(',')[0].toUpperCase())}</button>
    <button class="big-btn ghost" id="collection-btn">🃏 View all 24 cards</button>
    <p class="score-line">Click a card, then a glowing slot. Click a green-ringed attacker, then its target.<br>Keys 1–7 · F flip · E end turn. First hero to 0 ♥ falls.</p>
  </div>`;
  overlay.classList.add('show');
  overlay.querySelectorAll('[data-rival]').forEach((b) =>
    b.addEventListener('click', () => startDuel(Number(b.dataset.rival))));
  $('play-btn').addEventListener('click', () => startDuel(Math.min(progress.unlocked - 1, 4)));
  $('collection-btn').addEventListener('click', showCollection);
}

function showCollection() {
  const overlay = $('overlay');
  overlay.innerHTML = `<div class="sheet"><h2 style="font-size:40px">THE 24 TWO-FACED CARDS</h2>
    <p class="tagline">Suits by colour and shape: ▲ Ember · ● Tide · ✦ Thorn · ◆ Void · ■ Gilt</p>
    <div class="collection">${CARDS.map((c) => cardHtml(c, 'day', { classes: ['mini-card'] })).join('')}</div>
    <button class="big-btn" id="back-btn">← Back</button></div>`;
  overlay.classList.add('show');
  $('back-btn').addEventListener('click', showTitle);
}

function showEndScreen() {
  awardFeats();
  const win = state.over === 'win';
  if (win) { sfx.win(); celebrate(); } else sfx.loss();
  const next = state.rivalIndex + 1;
  $('overlay').innerHTML = `<div class="sheet">
    <div class="eclipse-art">${win ? '🏆🌗' : state.over === 'draw' ? '🤝🌗' : '💀🌑'}</div>
    <h2>${win ? 'VICTORY!' : state.over === 'draw' ? 'A DRAWN ECLIPSE' : 'DEFEAT'}</h2>
    ${win ? `<div class="stars-earned">${'★'.repeat(state.player.hp >= 14 ? 3 : state.player.hp >= 7 ? 2 : 1)}${'☆'.repeat(state.player.hp >= 14 ? 0 : state.player.hp >= 7 ? 1 : 2)}</div>` : ''}
    <p class="tagline">${win
      ? `${esc(state.rival.name)} bows to the duelist who owned both faces of the sky.`
      : `${esc(state.rival.name)} keeps the sky… this time. Flip earlier, guard the lethal.`}</p>
    <p class="score-line">Rounds <b>${state.turn}</b> · Eclipse flips <b>${state.flips}</b> · Cards played <b>${state.stats.played}</b><br>
    Foes destroyed <b>${state.stats.destroyed}</b> · Biggest hit <b>${state.stats.biggestHit}⚔</b> · Your life <b>♥ ${Math.max(0, state.player.hp)}</b></p>
    ${win && next < 5 ? `<p class="unlock">🔓 Unlocked: ${RIVALS[next].face} ${esc(RIVALS[next].name)} (♥ ${RIVALS[next].hp})</p>` : ''}
    ${win && next >= 5 ? '<p class="unlock">👑 You are the Eclipse Champion — chase 15 ★ and all 12 feats!</p>' : ''}
    ${win && next < 5 ? `<button class="big-btn" id="next-btn">▶ Next rival: ${esc(RIVALS[next].name.split(',')[0])}</button>` : ''}
    <button class="big-btn ${win && next < 5 ? 'ghost' : ''}" id="again-btn">↻ ${win ? 'Rematch' : 'Try again'}</button>
    <button class="big-btn ghost" id="menu2-btn">Rivals</button>
  </div>`;
  $('overlay').classList.add('show');
  draw();
  $('again-btn').addEventListener('click', () => startDuel(state.rivalIndex));
  $('menu2-btn').addEventListener('click', showTitle);
  $('next-btn')?.addEventListener('click', () => startDuel(next));
}

// ---- input ---------------------------------------------------------------
document.addEventListener('click', (event) => {
  if (state.active !== 'player' || state.over) return;
  const handEl = event.target.closest('[data-hand]');
  const slotEl = event.target.closest('[data-slot]');
  const unitEl = event.target.closest('[data-unit]');
  const lifeEl = event.target.closest('[data-life="foe"], [data-hero="foe"]');

  if (handEl) {
    const i = Number(handEl.dataset.hand);
    if (canPlay(state, 'player', i)) { ui.selectedHand = ui.selectedHand === i ? null : i; ui.selectedAttacker = null; ui.targetable = new Set(); sfx.select(); }
    draw(); return;
  }
  if (slotEl && ui.selectedHand !== null) {
    const events = playCard(state, 'player', ui.selectedHand, Number(slotEl.dataset.slot));
    if (cardById(state.player.hand[ui.selectedHand])?.cost >= 7) progress.feats[4] = true;
    clearSelection(); act(events); return;
  }
  if (unitEl && unitEl.dataset.side === 'player') {
    const unit = state.player.board.find((u) => u && u.uid === Number(unitEl.dataset.unit));
    if (unit?.ready) {
      ui.selectedAttacker = unit.uid; ui.selectedHand = null;
      ui.targetable = new Set(legalTargets(state, 'player').units.map((u) => u.uid));
      sfx.select();
    }
    draw(); return;
  }
  if (unitEl && unitEl.dataset.side === 'foe' && ui.selectedAttacker !== null) {
    const target = Number(unitEl.dataset.unit);
    if (ui.targetable.has(target)) {
      const events = attack(state, 'player', ui.selectedAttacker, target);
      clearSelection(); act(events);
    }
    return;
  }
  if (lifeEl && ui.selectedAttacker !== null && legalTargets(state, 'player').hero) {
    const events = attack(state, 'player', ui.selectedAttacker, null);
    clearSelection(); act(events);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key >= '1' && event.key <= '7') {
    const i = Number(event.key) - 1;
    if (canPlay(state, 'player', i)) { ui.selectedHand = i; draw(); }
  } else if (event.key.toLowerCase() === 'f') doFlip();
  else if (event.key.toLowerCase() === 'e' || event.key === 'Enter') endTurn();
  else if (event.key === 'Escape') { clearSelection(); draw(); }
});

$('flip-btn').addEventListener('click', doFlip);
// Hovering/focusing FLIP previews the other face on every card at once.
for (const [evt, on] of [['mouseenter', true], ['mouseleave', false], ['focus', true], ['blur', false]])
  $('flip-btn').addEventListener(evt, () => document.body.classList.toggle('preview-flip', on));
$('end-btn').addEventListener('click', endTurn);
$('restart-btn').addEventListener('click', () => startDuel(state.rivalIndex));
$('menu-btn').addEventListener('click', showTitle);
$('sound-btn').addEventListener('click', () => {
  setSound(!soundOn);
  $('sound-btn').textContent = soundOn ? 'Sound on' : 'Sound off';
});

// ---- staged screenshots: real states built through the real rules --------
function stageShot(kind) {
  if (kind === 'title') {
    state = newMatch(4, 11);
    progress.stars = [3, 3, 2, 1, 0]; progress.unlocked = 5;
    draw(); showTitle(); return;
  }
  state = newMatch(kind === 'cover' ? 4 : 2, 11);
  const put = (side, slot, id, opts = {}) => {
    const unit = spawn(id, state.phase);
    unit.ready = opts.ready ?? side === 'player';
    unit.damage = opts.damage ?? 0;
    unit.justDealt = false;
    state[side].board[slot] = unit;
    return unit;
  };
  if (kind === 'cover') {
    state.phase = 'night'; state.turn = 6; state.flips = 3;
    state.player.hp = 14; state.foe.hp = 11;
    state.player.maxEnergy = 6; state.player.energy = 4;
    state.foe.maxEnergy = 6; state.foe.energy = 1;
    put('foe', 0, 'void-reaper'); put('foe', 1, 'eclipse-dragon', { damage: 2 });
    put('foe', 2, 'moon-moth'); put('foe', 3, 'gloom-bat', { damage: 0 });
    put('player', 0, 'solar-knight'); put('player', 1, 'thorn-dryad');
    put('player', 2, 'mirror-sphinx', { damage: 1 }); put('player', 3, 'dawn-fox');
    state.player.hand = ['ember-drake', 'wave-dancer', 'gold-golem', 'star-owl', 'comet-rider'];
    state.foe.hand = ['deep-kraken', 'nightshade', 'coin-sprite'];
    state.player.deck = state.player.deck.slice(0, 9);
    state.foe.deck = state.foe.deck.slice(0, 12);
    state.stats = { played: 8, destroyed: 5, biggestHit: 10, blastKills: 2 };
    progress.stars = [3, 3, 2, 1, 0]; progress.unlocked = 5;
    progress.feats = [true, true, false, false, true, true, true, false, false, true, false, false];
    say(state, '🌑 ECLIPSE FLIP! Night falls — every card shows its Night face.');
    say(state, '⚔️ Solar Knight (5) clashes with Void Reaper (7).');
    ui.selectedAttacker = state.player.board[0].uid;
    ui.targetable = new Set(legalTargets(state, 'player').units.map((u) => u.uid));
    draw();
    const pop = popAt(document.querySelector(`[data-unit="${state.foe.board[1].uid}"]`), '-5', '#ff8f9e', 60000);
    if (pop) { pop.style.animation = 'none'; pop.style.top = `${parseFloat(pop.style.top) + 58}px`; }
    return;
  }
  // win / loss sheets over a finished board — different duels, different numbers
  if (kind === 'win') {
    state.phase = 'night'; state.turn = 9; state.flips = 4;
    put('player', 0, 'eclipse-dragon'); put('player', 1, 'solar-knight', { damage: 1 });
    put('player', 2, 'mirror-sphinx');
    put('foe', 1, 'briar-boar', { damage: 2 });
    state.player.hand = ['dawn-fox', 'star-owl'];
    state.foe.hand = ['cinder-imp'];
    state.stats = { played: 11, destroyed: 6, biggestHit: 10, blastKills: 2 };
    state.foe.hp = 0; state.player.hp = 9; state.over = 'win';
    progress.stars = [3, 3, 2, 0, 0]; progress.unlocked = 4;
    progress.feats = [true, true, false, false, true, true, false, false, false, true, false, false];
  } else {
    state.phase = 'day'; state.turn = 7; state.flips = 2;
    put('player', 1, 'thorn-dryad', { damage: 1 });
    put('foe', 0, 'briar-boar'); put('foe', 1, 'sun-stag'); put('foe', 2, 'nightshade');
    state.player.hand = ['coin-sprite', 'gloom-bat', 'wave-dancer'];
    state.foe.hand = ['ember-drake', 'ash-phoenix'];
    state.stats = { played: 8, destroyed: 3, biggestHit: 6, blastKills: 0 };
    state.player.hp = 0; state.foe.hp = 6; state.over = 'loss';
    progress.stars = [3, 3, 0, 0, 0]; progress.unlocked = 3;
    progress.feats = [true, false, false, false, false, true, false, false, false, false, false, false];
  }
  state.player.deck = state.player.deck.slice(0, 6);
  state.foe.deck = state.foe.deck.slice(0, 8);
  draw();
  showEndScreen();
}

// ---- built-in playtest: autopilot both sides through whole duels ---------
function runAutoTest() {
  const results = [];
  for (let rival = 0; rival < 5; rival++) {
    for (let trial = 0; trial < 4; trial++) {
      const s = newMatch(rival, 100 + rival * 17 + trial);
      const r = makeRng(500 + trial);
      let guard = 0;
      while (!s.over && guard++ < 80) {
        autoPlayTurn(s, 'player', r);
        if (s.over) break;
        beginTurn(s, 'foe');
        planRivalTurn(s, r);
        if (s.over) break;
        beginTurn(s, 'player');
      }
      results.push(`${RIVALS[rival].name}:${s.over ?? 'UNFINISHED'}:r${s.turn}`);
    }
  }
  const el = $('test-result');
  el.hidden = false;
  el.textContent = `AUTOTEST ${results.join(' | ')}`;
  document.title = `AUTOTEST done ${results.filter((x) => !x.includes('UNFINISHED')).length}/20 finished`;
}

const shot = params.get('shot');
if (params.get('test') === 'auto') { draw(); runAutoTest(); }
else if (shot) stageShot(shot);
else { draw(); showTitle(); }
