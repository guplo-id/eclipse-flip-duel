// The 24 two-faced cards of Eclipse Flip. Every card carries a Day face and a
// Night face; the global eclipse phase decides which face is live, and one
// flip swaps the whole table at once. Suits differ by colour AND shape.
export const SUITS = {
  ember: { label: 'Ember', shape: '▲' },
  tide: { label: 'Tide', shape: '●' },
  thorn: { label: 'Thorn', shape: '✦' },
  void: { label: 'Void', shape: '◆' },
  gilt: { label: 'Gilt', shape: '■' },
};

export const KEYWORDS = {
  guard: 'GUARD · must be attacked first',
  swift: 'SWIFT · attacks at once',
  venom: 'VENOM · destroys what it wounds',
  mend: 'MEND · heal your hero 3',
  draw: 'DRAW · draw a card',
  blast: 'BLAST · 1 damage to every foe',
  shield: 'SHIELD · ignores first wound',
  echo: 'ECHO · +1/+1 when flipped',
};

// day/night: [attack, health, keyword]
const C = (id, name, suit, cost, glyph, day, night) => ({ id, name, suit, cost, glyph, day, night });

export const CARDS = [
  C('dawn-fox', 'Dawn Fox', 'ember', 1, '🦊', [2, 1, 'swift'], [1, 3, 'guard']),
  C('cinder-imp', 'Cinder Imp', 'ember', 1, '🔥', [3, 1, ''], [1, 1, 'blast']),
  C('solar-knight', 'Solar Knight', 'gilt', 3, '☀️', [3, 4, 'guard'], [5, 2, 'swift']),
  C('moon-moth', 'Moon Moth', 'void', 2, '🦋', [1, 3, 'draw'], [3, 2, 'venom']),
  C('tide-serpent', 'Tide Serpent', 'tide', 4, '🐍', [4, 5, ''], [6, 3, 'swift']),
  C('reef-warden', 'Reef Warden', 'tide', 3, '🐢', [2, 6, 'guard'], [4, 4, 'shield']),
  C('thorn-dryad', 'Thorn Dryad', 'thorn', 2, '🌿', [2, 3, 'mend'], [4, 2, 'venom']),
  C('briar-boar', 'Briar Boar', 'thorn', 3, '🐗', [4, 3, ''], [2, 6, 'guard']),
  C('star-owl', 'Star Owl', 'void', 2, '🦉', [2, 2, 'draw'], [3, 3, 'echo']),
  C('gloom-bat', 'Gloom Bat', 'void', 1, '🦇', [1, 2, 'mend'], [3, 1, 'swift']),
  C('gold-golem', 'Gold Golem', 'gilt', 5, '🗿', [4, 8, 'guard'], [8, 4, '']),
  C('coin-sprite', 'Coin Sprite', 'gilt', 1, '🪙', [1, 1, 'draw'], [2, 2, 'echo']),
  C('ember-drake', 'Ember Drake', 'ember', 5, '🐉', [6, 5, 'blast'], [4, 7, 'guard']),
  C('ash-phoenix', 'Ash Phoenix', 'ember', 4, '🦅', [4, 3, 'swift'], [3, 5, 'mend']),
  C('wave-dancer', 'Wave Dancer', 'tide', 2, '💃', [3, 2, 'swift'], [2, 4, 'draw']),
  C('deep-kraken', 'Deep Kraken', 'tide', 6, '🦑', [5, 8, 'guard'], [9, 5, 'venom']),
  C('sun-stag', 'Sun Stag', 'thorn', 4, '🦌', [4, 5, 'mend'], [6, 3, 'swift']),
  C('nightshade', 'Nightshade', 'thorn', 3, '🍄', [2, 4, 'shield'], [5, 3, 'venom']),
  C('void-reaper', 'Void Reaper', 'void', 5, '💀', [5, 4, 'venom'], [7, 4, 'swift']),
  C('dream-weaver', 'Dream Weaver', 'void', 3, '🕷️', [2, 5, 'draw'], [4, 4, 'echo']),
  C('dawn-herald', 'Dawn Herald', 'gilt', 2, '🎺', [2, 3, 'shield'], [3, 3, 'blast']),
  C('eclipse-dragon', 'Eclipse Dragon', 'void', 7, '🌑', [7, 7, 'guard'], [10, 6, 'swift']),
  C('comet-rider', 'Comet Rider', 'ember', 3, '☄️', [4, 2, 'swift'], [2, 5, 'shield']),
  C('mirror-sphinx', 'Mirror Sphinx', 'gilt', 4, '🦁', [3, 6, 'echo'], [6, 4, 'draw']),
];

export const RIVALS = [
  { name: 'Pippa the Lamplighter', face: '🕯️', hp: 16, skill: 0.35, suit: 'gilt', taunt: 'Mind the light, dear.' },
  { name: 'Captain Brine', face: '⚓', hp: 19, skill: 0.55, suit: 'tide', taunt: 'The tide flips for me.' },
  { name: 'Mother Briar', face: '🌹', hp: 21, skill: 0.7, suit: 'thorn', taunt: 'Grow, or be pruned.' },
  { name: 'The Ash Duke', face: '👑', hp: 23, skill: 0.85, suit: 'ember', taunt: 'Day is merely kindling.' },
  { name: 'Selene, Eclipse Queen', face: '🌙', hp: 26, skill: 1, suit: 'void', taunt: 'I own both faces of the sky.' },
];

export const FEATS = [
  'Win your first duel', 'Flip the eclipse 3 times in a duel', 'Win with 1 life left',
  'Destroy 3 cards with one BLAST', 'Play a 7-cost card', 'Beat Captain Brine',
  'Beat Mother Briar', 'Beat the Ash Duke', 'Beat Selene, Eclipse Queen',
  'Deal 8+ damage in one attack', 'Win without flipping', 'Earn 15 ladder stars',
];

export function faceOf(card, phase) {
  const [atk, hp, kw] = phase === 'day' ? card.day : card.night;
  return { atk, hp, kw };
}
export function otherFaceOf(card, phase) {
  return faceOf(card, phase === 'day' ? 'night' : 'day');
}
