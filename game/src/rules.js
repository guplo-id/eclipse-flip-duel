// The rules engine: play, attack, flip, keywords, death. Pure state in,
// events out — the renderer and the AI both speak through here.
import { CARDS, faceOf } from './cards.js';
import { spawn, liveStats, currentHp, drawCard, say, checkOver } from './state.js';

export const other = (side) => (side === 'player' ? 'foe' : 'player');
export const cardById = (id) => CARDS.find((c) => c.id === id);

export function canPlay(state, side, handIndex) {
  const h = state[side];
  const card = cardById(h.hand[handIndex]);
  return !!card && card.cost <= h.energy && h.board.some((s) => !s);
}

export function playCard(state, side, handIndex, slot) {
  const h = state[side];
  const card = cardById(h.hand[handIndex]);
  if (!card || card.cost > h.energy) return [];
  const at = slot ?? h.board.findIndex((s) => !s);
  if (at < 0 || h.board[at]) return [];
  h.hand.splice(handIndex, 1);
  h.energy -= card.cost;
  const unit = spawn(card.id, state.phase);
  unit.ready = faceOf(card, state.phase).kw === 'swift';
  h.board[at] = unit;
  if (side === 'player') state.stats.played += 1;
  const events = [{ type: 'play', side, uid: unit.uid }];
  say(state, `${side === 'player' ? 'You play' : state.rival.name + ' plays'} ${card.name} (${state.phase} face).`);
  events.push(...applyOnPlay(state, side, unit));
  sweepDead(state, events);
  checkOver(state);
  return events;
}

function applyOnPlay(state, side, unit) {
  const kw = liveStats(unit, state.phase).kw;
  const h = state[side];
  const events = [];
  if (kw === 'mend') { h.hp = Math.min(h.maxHp, h.hp + 3); say(state, `✚ ${unit.card.name} mends ${h.name} for 3.`); events.push({ type: 'heal', side, amount: 3 }); }
  if (kw === 'draw') { drawCard(state, side); say(state, `🃏 ${unit.card.name} draws a card.`); }
  if (kw === 'blast') {
    let kills = 0;
    for (const foeUnit of state[other(side)].board) {
      if (foeUnit && wound(state, foeUnit, 1, events) && currentHp(foeUnit, state.phase) <= 0) kills += 1;
    }
    if (side === 'player') state.stats.blastKills = Math.max(state.stats.blastKills, kills);
    say(state, `💥 ${unit.card.name} blasts every foe for 1${kills ? ` — ${kills} destroyed!` : '.'}`);
  }
  return events;
}

// Returns true when damage actually landed (shield eats the first wound).
export function wound(state, unit, amount, events = []) {
  if (amount <= 0) return false;
  if (unit.shieldUp) {
    unit.shieldUp = false;
    say(state, `🛡️ ${unit.card.name}'s shield shatters — no wound.`);
    events.push({ type: 'shield', uid: unit.uid });
    return false;
  }
  unit.damage += amount;
  events.push({ type: 'hit', uid: unit.uid, amount });
  return true;
}

export function sweepDead(state, events = []) {
  for (const side of ['player', 'foe']) {
    state[side].board = state[side].board.map((unit) => {
      if (unit && currentHp(unit, state.phase) <= 0) {
        say(state, `✝ ${unit.card.name} is destroyed.`);
        if (side === 'foe') state.stats.destroyed += 1;
        events.push({ type: 'death', uid: unit.uid, side });
        return null;
      }
      return unit;
    });
  }
  return events;
}

export function legalTargets(state, side) {
  const foes = state[other(side)].board.filter(Boolean);
  const guards = foes.filter((u) => liveStats(u, state.phase).kw === 'guard');
  return { units: guards.length ? guards : foes, hero: guards.length === 0 };
}

export function attack(state, side, attackerUid, targetUid /* null = hero */) {
  const mine = state[side].board.find((u) => u && u.uid === attackerUid);
  if (!mine || !mine.ready || state.over) return [];
  const events = [];
  const atk = liveStats(mine, state.phase).atk;
  mine.ready = false;
  if (side === 'player') state.stats.biggestHit = Math.max(state.stats.biggestHit, atk);
  if (targetUid === null) {
    const foe = state[other(side)];
    foe.hp -= atk;
    say(state, `⚔️ ${mine.card.name} strikes ${foe.name} for ${atk}!`);
    events.push({ type: 'hero-hit', side: other(side), amount: atk });
  } else {
    const target = state[other(side)].board.find((u) => u && u.uid === targetUid);
    if (!target) return [];
    const back = liveStats(target, state.phase).atk;
    const landed = wound(state, target, atk, events);
    if (landed && liveStats(mine, state.phase).kw === 'venom') target.damage = 99;
    const backLanded = wound(state, mine, back, events);
    if (backLanded && liveStats(target, state.phase).kw === 'venom') mine.damage = 99;
    say(state, `⚔️ ${mine.card.name} (${atk}) clashes with ${target.card.name} (${back}).`);
  }
  sweepDead(state, events);
  checkOver(state);
  return events;
}

// THE named mechanism: one flip swaps every live face on the table.
export function flipEclipse(state, side) {
  if (state.flipUsed || state.over) return [];
  state.flipUsed = true;
  state.flips += 1;
  state.phase = state.phase === 'day' ? 'night' : 'day';
  const events = [{ type: 'flip', phase: state.phase }];
  for (const s of ['player', 'foe']) {
    for (const unit of state[s].board) {
      if (!unit) continue;
      if (liveStats(unit, state.phase).kw === 'echo') unit.echoBonus += 1;
      if (liveStats(unit, state.phase).kw === 'shield' && unit.damage === 0) unit.shieldUp = true;
      events.push({ type: 'flip-card', uid: unit.uid });
    }
  }
  say(state, state.phase === 'night'
    ? '🌑 ECLIPSE FLIP! Night falls — every card shows its Night face.'
    : '☀️ ECLIPSE FLIP! Day breaks — every card shows its Day face.');
  sweepDead(state, events); // a frailer face can kill a wounded card
  checkOver(state);
  return events;
}

export function beginTurn(state, side) {
  const h = state[side];
  state.active = side;
  state.flipUsed = false;
  h.maxEnergy = Math.min(8, h.maxEnergy + 1);
  h.energy = h.maxEnergy;
  for (const unit of h.board) if (unit) { unit.ready = true; unit.justDealt = false; }
  drawCard(state, side);
  if (side === 'player') state.turn += 1;
  checkOver(state);
}

export function boardPower(state, side, phase = state.phase) {
  return state[side].board.filter(Boolean)
    .reduce((sum, u) => sum + liveStats(u, phase).atk + Math.max(0, currentHp(u, phase)), 0);
}

// Flip forecast: exactly what one eclipse flip would do right now — attack
// totals on both boards, who falls to their frailer face, and a verdict.
// This turns the named mechanism into a readable, counterable decision.
export function flipForecast(state, side = 'player') {
  const flipped = state.phase === 'day' ? 'night' : 'day';
  const tally = (s) => {
    const units = state[s].board.filter(Boolean);
    const atkNow = units.reduce((sum, u) => sum + liveStats(u, state.phase).atk, 0);
    const atkAfter = units.reduce((sum, u) => sum + liveStats(u, flipped).atk, 0);
    const falls = units.filter((u) => {
      const face = faceOf(u.card, flipped);
      const hp = face.hp + u.echoBonus + (face.kw === 'echo' ? 1 : 0) - u.damage;
      return hp <= 0;
    }).map((u) => u.card.name);
    const guardsAfter = units.filter((u) => liveStats(u, flipped).kw === 'guard').length;
    return { atkNow, atkAfter, falls, guardsAfter };
  };
  const mine = tally(side);
  const theirs = tally(other(side));
  const swing = (boardPower(state, side, flipped) - boardPower(state, side, state.phase))
    - (boardPower(state, other(side), flipped) - boardPower(state, other(side), state.phase));
  const verdict = state.flipUsed ? 'FLIP SPENT — next turn'
    : swing >= 3 ? 'GOOD FLIP ✔' : swing <= -3 ? 'HOLD THE SKY ✖' : 'EVEN TRADE — timing call';
  return { flipped, mine, theirs, swing, verdict };
}
