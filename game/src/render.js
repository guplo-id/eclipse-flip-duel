// Rendering: hero bars, boards, hand, eclipse strip, and the side panels
// (intent, ladder, feats, log) that make the game's depth visible at a glance.
import { SUITS, KEYWORDS, RIVALS, FEATS, faceOf, otherFaceOf } from './cards.js';
import { liveStats, currentHp } from './state.js';
import { rivalIntent } from './ai.js';
import { flipForecast } from './rules.js';

const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHtml(card, phase, opts = {}) {
  const live = opts.unit ? liveStats(opts.unit, phase) : faceOf(card, phase);
  const hp = opts.unit ? currentHp(opts.unit, phase) : live.hp;
  const other = otherFaceOf(card, phase);
  const suit = SUITS[card.suit];
  const kw = live.kw ? KEYWORDS[live.kw].split(' ·')[0] : '—';
  const otherKw = other.kw ? KEYWORDS[other.kw].split(' ·')[0] : '—';
  const classes = ['card', card.suit, ...(opts.classes ?? [])].join(' ');
  return `<article class="${classes}" ${opts.attrs ?? ''} title="${esc(KEYWORDS[live.kw] ?? 'No keyword this face')}">
    ${opts.unit?.shieldUp ? '<span class="shield-badge">🛡️ SHIELD</span>' : ''}
    <div class="top"><span class="cost" title="Energy cost">${card.cost}</span><span class="cname">${esc(card.name)}</span></div>
    <div class="art"><span class="sunmoon d">☀ DAY</span><span class="glyph">${card.glyph}</span><span class="sunmoon n">🌙 NIGHT</span></div>
    <div class="face-line live"><span>${phase === 'day' ? '☀' : '🌙'} ${live.atk}⚔ ${hp}♥</span><span class="kw">${kw}</span></div>
    <div class="face-line other"><span>⇄ ${phase === 'day' ? 'NIGHT' : 'DAY'} ${other.atk}⚔ ${other.hp}♥</span><span class="kw">${otherKw}</span></div>
    <div class="stats"><span class="atk" title="Attack">${live.atk}</span>
      <span class="suit-tag">${suit.shape} ${suit.label}</span>
      <span class="hp ${opts.unit && opts.unit.damage > 0 ? 'hurt' : ''}" title="Health">${hp}</span></div>
  </article>`;
}

function heroBar(state, side) {
  const h = state[side];
  const pips = Array.from({ length: 8 }, (_, i) =>
    `<span class="pip ${i < h.energy ? 'on' : ''}"></span>`).join('');
  const backs = side === 'foe'
    ? `<span class="card-backs">${'<i></i>'.repeat(Math.min(7, h.hand.length))}</span>` : '';
  return `<span class="portrait ${side === 'foe' ? 'rival' : ''}" data-hero="${side}">${h.face}</span>
    <span><div class="hero-name">${esc(h.name)}</div>
    <div class="hero-sub">${side === 'foe' ? `Rival ${state.rivalIndex + 1} of 5 · “${esc(state.rival.taunt)}”` : 'Eclipse Duelist · flip the sky, swap every power'}</div></span>
    ${backs}
    <span class="deck-count" title="Cards left in deck">🂠 ${h.deck.length}</span>
    <span class="pips" title="Energy ${h.energy}/${h.maxEnergy}">${pips}</span>
    <span class="life" data-life="${side}"><small>LIFE</small>♥ ${h.hp}</span>`;
}

function boardRow(state, side, ui) {
  return state[side].board.map((unit, slot) => {
    if (!unit) {
      const open = side === 'player' && ui.selectedHand !== null && state.active === 'player' && !state.over;
      return `<div class="slot ${open ? 'open' : ''}" data-slot="${slot}">${open ? '＋' : '◇'}</div>`;
    }
    const classes = [];
    if (side === 'player' && unit.ready && state.active === 'player') classes.push('ready');
    if (side === 'player' && !unit.ready && state.active === 'player') classes.push('sleepy');
    if (ui.selectedAttacker === unit.uid) classes.push('selected');
    if (side === 'foe' && ui.targetable.has(unit.uid)) classes.push('targetable');
    if (unit.justDealt) classes.push('dealt');
    if (ui.flipping) classes.push('flipping');
    return cardHtml(unit.card, state.phase, {
      unit, classes, attrs: `data-unit="${unit.uid}" data-side="${side}"`,
    });
  }).join('');
}

export function render(state, ui, progress) {
  document.body.classList.toggle('night', state.phase === 'night');
  $('rival-bar').innerHTML = heroBar(state, 'foe');
  $('player-bar').innerHTML = heroBar(state, 'player');
  $('rival-board').innerHTML = boardRow(state, 'foe', ui);
  $('player-board').innerHTML = boardRow(state, 'player', ui);

  const day = state.phase === 'day';
  $('phase-label').textContent = day ? '☀️ DAY FACE LIVE' : '🌑 NIGHT FACE LIVE';
  $('turn-label').textContent = state.over
    ? (state.over === 'win' ? '🏆 VICTORY' : state.over === 'loss' ? '💀 DEFEAT' : '🤝 DRAW')
    : state.active === 'player' ? `YOUR TURN · ROUND ${state.turn}` : `${state.rival.name.toUpperCase()} IS THINKING…`;
  const flipBtn = $('flip-btn');
  flipBtn.innerHTML = day ? '🌑 FLIP TO NIGHT' : '☀️ FLIP TO DAY';
  flipBtn.disabled = state.flipUsed || state.active !== 'player' || !!state.over;
  flipBtn.title = state.flipUsed ? 'Already flipped this turn' : 'Swap every card face on the table (F)';
  $('end-btn').disabled = state.active !== 'player' || !!state.over;

  $('hand').innerHTML = state.player.hand.map((id, i) => {
    const card = ui.cardById(id);
    const classes = [];
    if (card.cost > state.player.energy || !state.player.board.some((s) => !s)) classes.push('unaffordable');
    if (ui.selectedHand === i) classes.push('selected');
    return cardHtml(card, state.phase, { classes, attrs: `data-hand="${i}"` });
  }).join('') || '<p style="color:var(--dim);font-weight:800">Hand empty — end your turn to draw.</p>';

  $('inventory').innerHTML =
    `<b>🃏 24 two-faced cards</b><b>⚔️ 5 rivals</b><b>🏅 12 feats</b><b>★ ${progress.stars.reduce((a, b) => a + b, 0)}/15 stars</b>`;
  $('intent').innerHTML = `<h3>👁 RIVAL INTENT — COUNTER IT</h3>${esc(rivalIntent(state))}`;
  const fc = flipForecast(state);
  const fallText = [
    ...fc.theirs.falls.map((n) => `☠ ${n} falls`),
    ...fc.mine.falls.map((n) => `⚠ your ${n} falls`),
  ].join(' · ');
  $('forecast').innerHTML = `<h3>🔮 FLIP FORECAST → ${fc.flipped.toUpperCase()}</h3>
    <div class="fc-row"><span>Your board</span><b>${fc.mine.atkNow}⚔ → ${fc.mine.atkAfter}⚔</b></div>
    <div class="fc-row"><span>${esc(state.rival.name.split(',')[0])}</span><b>${fc.theirs.atkNow}⚔ → ${fc.theirs.atkAfter}⚔</b></div>
    ${fallText ? `<div class="fc-falls">${esc(fallText)}</div>` : ''}
    <div class="fc-verdict">${fc.verdict} <small>(swing ${fc.swing >= 0 ? '+' : ''}${fc.swing})</small></div>`;
  $('ladder').innerHTML = '<h3>🏆 ECLIPSE LADDER</h3>' + RIVALS.map((r, i) =>
    `<div class="rival-row ${i === state.rivalIndex ? 'now' : ''}"><span>${r.face} ${esc(r.name)}</span>
     <span class="stars">${'★'.repeat(progress.stars[i])}${'☆'.repeat(3 - progress.stars[i])}</span></div>`).join('');
  const featsDone = progress.feats.filter(Boolean).length;
  const nextFeats = FEATS.filter((f, i) => !progress.feats[i]).slice(0, 1);
  $('feats').innerHTML = `<h3>🏅 FEATS ${featsDone}/12</h3>
    <div class="feat-bar"><i style="width:${Math.round(featsDone / 12 * 100)}%"></i></div>
    ${nextFeats.map((f) => `<div class="feat-row"><span>○ Next: ${esc(f)}</span></div>`).join('')}`;
  $('log').innerHTML = '<h3>📜 DUEL LOG</h3>' + state.log.slice(0, 3).map((l) => `<div>${esc(l)}</div>`).join('');
}
