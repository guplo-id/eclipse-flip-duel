// The rival's brain — and, crucially, its readable intent: before your turn
// ends you can see whether it plans to flip, hunt your guard, or go for lethal.
import { faceOf } from './cards.js';
import { liveStats, currentHp } from './state.js';
import { canPlay, playCard, attack, flipEclipse, legalTargets, boardPower, cardById, other } from './rules.js';

function flipGain(state, side) {
  const flipped = state.phase === 'day' ? 'night' : 'day';
  const mine = boardPower(state, side, flipped) - boardPower(state, side, state.phase);
  const theirs = boardPower(state, other(side), flipped) - boardPower(state, other(side), state.phase);
  return mine - theirs;
}

export function rivalIntent(state) {
  if (state.over) return 'The duel is decided.';
  const readyAtk = state.foe.board.filter(Boolean).reduce((s, u) => s + liveStats(u, state.phase).atk, 0);
  const guards = state.player.board.filter((u) => u && liveStats(u, state.phase).kw === 'guard');
  if (guards.length === 0 && readyAtk >= state.player.hp && readyAtk > 0)
    return `⚠️ LETHAL next turn: ${state.rival.name} can strike you for ${readyAtk}. Play a GUARD or flip!`;
  if (flipGain(state, 'foe') >= 3)
    return `🌑 ${state.rival.name} plans to FLIP to ${state.phase === 'day' ? 'Night' : 'Day'} — their board grows stronger there. Counter-flip timing matters!`;
  if (guards.length)
    return `🛡️ ${state.rival.name} must chew through your GUARD (${guards.map((g) => g.card.name).join(', ')}) before reaching you.`;
  const big = state.foe.hand.map(cardById).filter((c) => c && c.cost <= state.foe.maxEnergy + 1)
    .sort((a, b) => b.cost - a.cost)[0];
  if (big && big.cost >= 5) return `👀 ${state.rival.name} is saving energy for something heavy (${big.cost}◆).`;
  return `${state.rival.name} watches both faces of the sky…`;
}

// One full rival turn, applied through the rules engine; returns its events
// for the renderer's flourishes. `skill` 0..1: weaker rivals misplay sometimes.
export function planRivalTurn(state, rng) {
  const events = [];
  const skill = state.rival.skill;
  const maybe = (best, fallback) => (rng() < skill ? best : fallback);

  if (flipGain(state, 'foe') >= 3) events.push(...flipEclipse(state, 'foe'));

  // Play cards, dearest first, until energy or slots run out.
  for (let guard = 0; guard < 6; guard++) {
    const playable = state.foe.hand.map((id, i) => ({ i, card: cardById(id) }))
      .filter(({ i }) => canPlay(state, 'foe', i))
      .sort((a, b) => b.card.cost - a.card.cost);
    if (!playable.length) break;
    const pick = maybe(playable[0], playable[playable.length - 1]);
    events.push(...playCard(state, 'foe', pick.i));
    if (state.over) return events;
  }

  // Attack: lethal > favourable trade > face.
  for (const unit of [...state.foe.board.filter(Boolean)]) {
    if (!unit.ready || state.over) continue;
    const { units, hero } = legalTargets(state, 'foe');
    const myAtk = liveStats(unit, state.phase).atk;
    const killable = units.filter((t) => currentHp(t, state.phase) <= myAtk || liveStats(unit, state.phase).kw === 'venom')
      .sort((a, b) => liveStats(b, state.phase).atk - liveStats(a, state.phase).atk)[0];
    let target = null;
    if (hero && (state.player.hp <= myAtk || !killable || rng() > skill)) target = null;
    else if (killable) target = killable.uid;
    else if (units.length) target = units.sort((a, b) => currentHp(a, state.phase) - currentHp(b, state.phase))[0].uid;
    events.push(...attack(state, 'foe', unit.uid, target));
  }
  return events;
}

// A decent autopilot for the player side — used by the built-in playtest to
// prove full matches start, fight, and finish without a human clicking.
export function autoPlayTurn(state, side, rng) {
  if (flipGain(state, side) >= 4) flipEclipse(state, side);
  for (let guard = 0; guard < 6; guard++) {
    const playable = state[side].hand.map((id, i) => ({ i, card: cardById(id) }))
      .filter(({ i }) => canPlay(state, side, i)).sort((a, b) => b.card.cost - a.card.cost);
    if (!playable.length) break;
    playCard(state, side, playable[0].i);
    if (state.over) return;
  }
  for (const unit of [...state[side].board.filter(Boolean)]) {
    if (!unit.ready || state.over) continue;
    const { units, hero } = legalTargets(state, side);
    const myAtk = liveStats(unit, state.phase).atk;
    const killable = units.filter((t) => currentHp(t, state.phase) <= myAtk)
      .sort((a, b) => liveStats(b, state.phase).atk - liveStats(a, state.phase).atk)[0];
    if (killable && !(hero && state[other(side)].hp <= myAtk)) attack(state, side, unit.uid, killable.uid);
    else if (hero) attack(state, side, unit.uid, null);
    else if (units.length) attack(state, side, unit.uid, units[0].uid);
  }
  void rng; void faceOf;
}
