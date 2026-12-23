// audio.js — every sound is synthesised with WebAudio: a puttering kart engine
// whose pitch follows speed, countdown beeps, item jingles, drift squeal, boost
// whoosh, spin wobble and a finish fanfare. No audio files, no network.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
export let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  // Engine: sawtooth through a low-pass, pitch set per frame by setEngine().
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 55;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}

// speed01: 0..1 of top speed; boosting lifts the note a third.
export function setEngine(speed01, boosting, running) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const freq = 52 + speed01 * 165 + (boosting ? 42 : 0);
  engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  engineFilter.frequency.setTargetAtTime(380 + speed01 * 1500, t, 0.08);
  engineGain.gain.setTargetAtTime(running ? 0.05 + speed01 * 0.05 : 0, t, 0.09);
}

function tone(freq, start, dur, type = 'sine', vol = 0.16, slideTo = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(start, dur, vol, filterFreq) {
  if (!ctx) return;
  const t0 = ctx.currentTime + start;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  countdownBeep(final) { tone(final ? 880 : 440, 0, final ? 0.5 : 0.22, 'square', 0.12); },
  pickup() { tone(660, 0, 0.12, 'triangle', 0.18); tone(990, 0.09, 0.18, 'triangle', 0.18); },
  itemReady() { tone(1175, 0, 0.14, 'sine', 0.14); tone(1568, 0.1, 0.2, 'sine', 0.14); },
  boost() { noiseBurst(0, 0.55, 0.22, 900); tone(220, 0, 0.5, 'sawtooth', 0.07, 660); },
  driftBoost() { noiseBurst(0, 0.4, 0.18, 1400); tone(330, 0, 0.4, 'sawtooth', 0.06, 880); },
  throwItem() { tone(520, 0, 0.28, 'sine', 0.14, 1040); },
  slick() { tone(300, 0, 0.3, 'sine', 0.12, 140); },
  shield() { tone(523, 0, 0.3, 'sine', 0.12); tone(784, 0.12, 0.35, 'sine', 0.12); },
  spin() { tone(700, 0, 0.55, 'triangle', 0.16, 160); noiseBurst(0, 0.3, 0.1, 600); },
  bump() { noiseBurst(0, 0.12, 0.16, 240); tone(90, 0, 0.15, 'sine', 0.18, 55); },
  lap() { tone(784, 0, 0.16, 'triangle', 0.16); tone(1047, 0.14, 0.28, 'triangle', 0.16); },
  finalLap() { tone(659, 0, 0.16, 'square', 0.1); tone(880, 0.15, 0.16, 'square', 0.1); tone(1175, 0.3, 0.4, 'square', 0.1); },
  finish() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.34, 'triangle', 0.18));
  },
  click() { tone(740, 0, 0.07, 'triangle', 0.1); },
};
