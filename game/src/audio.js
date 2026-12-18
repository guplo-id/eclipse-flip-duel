// Tiny synthesized sound kit — no audio files, everything is oscillators.
let ctx = null;
export let soundOn = true;
export function setSound(on) { soundOn = on; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (!soundOn) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  play: () => { tone(520, 0.16, 'triangle', 0.14, 880); },
  flip: () => { tone(880, 0.5, 'sine', 0.16, 220); tone(220, 0.5, 'triangle', 0.1, 880, 0.08); },
  hit: () => { tone(160, 0.18, 'sawtooth', 0.14, 70); },
  heroHit: () => { tone(110, 0.35, 'sawtooth', 0.18, 55); tone(440, 0.2, 'square', 0.06, 220, 0.05); },
  death: () => { tone(600, 0.4, 'triangle', 0.12, 90); },
  heal: () => { tone(660, 0.25, 'sine', 0.1, 990); },
  select: () => { tone(740, 0.07, 'sine', 0.06); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.14)),
  loss: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, null, i * 0.16)),
};
