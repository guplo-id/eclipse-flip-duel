// Match state: heroes, decks, hands, boards, the eclipse phase, and the
// seeded shuffle that makes every staged screenshot reproducible.
import { CARDS, RIVALS, faceOf } from './cards.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function shuffledDeck(rng, favouredSuit) {
  const deck = CARDS.map((c) => c.id);
  // A rival leans into their suit: a second copy of each of its cards.
  if (favouredSuit) for (const c of CARDS) if (c.suit === favouredSuit) deck.push(c.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

let uid = 0;
export function spawn(cardId, phase) {
  const card = CARDS.find((c) => c.id === cardId);
  return {
    uid: ++uid, card, damage: 0, ready: false, shieldUp: faceOf(card, phase).kw === 'shield',
    echoBonus: 0, justDealt: true,
  };
}

export function liveStats(unit, phase) {
  const f = faceOf(unit.card, phase);
  return { atk: f.atk + unit.echoBonus, maxHp: f.hp + unit.echoBonus, kw: f.kw };
}
export function currentHp(unit, phase) {
  return liveStats(unit, phase).maxHp - unit.damage;
}

function hero(name, face, hp, deck) {
  return { name, face, hp, maxHp: hp, deck, hand: [], board: [null, null, null, null], energy: 0, maxEnergy: 0, fatigue: 0 };
}

export function newMatch(rivalIndex, seed) {
  const rng = makeRng(seed ?? (Date.now() % 100000));
  const rival = RIVALS[rivalIndex];
  const state = {
    rivalIndex, rival, phase: 'day', turn: 1, active: 'player', over: null,
    flipUsed: false, flips: 0, log: [], selected: null, lastAction: null,
    player: hero('You, the Eclipse Duelist', '🌗', 20, shuffledDeck(rng, null)),
    foe: hero(rival.name, rival.face, rival.hp, shuffledDeck(rng, rival.suit)),
    stats: { played: 0, destroyed: 0, biggestHit: 0, blastKills: 0 },
  };
  for (let i = 0; i < 4; i++) drawCard(state, 'player', true);
  for (let i = 0; i < 4; i++) drawCard(state, 'foe', true);
  state.player.maxEnergy = 1; state.player.energy = 1;
  say(state, `☀️ Day breaks. ${rival.name} says: “${rival.taunt}”`);
  say(state, 'Play a card, attack, or FLIP the eclipse — every power swaps.');
  return state;
}

export function say(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 7);
}

export function drawCard(state, side, silent = false) {
  const h = state[side];
  if (h.deck.length === 0) {
    h.fatigue += 1; h.hp -= h.fatigue;
    if (!silent) say(state, `${h.name} is out of cards — fatigue ${h.fatigue}!`);
    return null;
  }
  const id = h.deck.pop();
  if (h.hand.length < 7) h.hand.push(id);
  else if (!silent) say(state, `${h.name}'s hand is full — a card burns away.`);
  return id;
}

export function checkOver(state) {
  if (state.over) return state.over;
  if (state.foe.hp <= 0 && state.player.hp <= 0) state.over = 'draw';
  else if (state.foe.hp <= 0) state.over = 'win';
  else if (state.player.hp <= 0) state.over = 'loss';
  return state.over;
}
