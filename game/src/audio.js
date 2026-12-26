// Tiny WebAudio synth: no audio files, every sound is a few oscillators.
// Created lazily on the first user gesture so browsers allow it to start.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  pickup: () => { tone(880, 0.12, 'sine', 0.07); tone(1318, 0.16, 'sine', 0.06, null, 0.07); },
  coin: () => tone(1568, 0.1, 'square', 0.03, 2093),
  swing: () => tone(520, 0.12, 'sawtooth', 0.025, 160),
  hit: () => tone(190, 0.14, 'triangle', 0.09, 90),
  hurt: () => tone(300, 0.2, 'sawtooth', 0.06, 140),
  talk: () => { tone(660, 0.09, 'sine', 0.05); tone(550, 0.1, 'sine', 0.05, null, 0.09); },
  quest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, null, i * 0.11)),
  engine: () => tone(90, 0.35, 'sawtooth', 0.045, 150),
  door: () => tone(240, 0.12, 'triangle', 0.06, 180),
  win: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, null, i * 0.14)),
};
