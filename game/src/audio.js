// Procedural sound: gentle island music, footsteps, engine, chimes.
// No audio files — every note is synthesized, so the game stays offline.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = 0;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { tone(90 + Math.random() * 40, 0.07, 'triangle', 0.05); },
  jump() { tone(320, 0.18, 'sine', 0.12, 560); },
  coin() { tone(1180, 0.12, 'sine', 0.14); tone(1560, 0.2, 'sine', 0.12, null, 0.07); },
  star() { [880, 1174, 1568, 2093].forEach((f, i) => tone(f, 0.32, 'sine', 0.13, null, i * 0.09)); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, null, i * 0.11)); },
  discover() { tone(659, 0.3, 'triangle', 0.14); tone(988, 0.45, 'triangle', 0.14, null, 0.12); },
  door() { tone(180, 0.14, 'square', 0.06, 120); tone(90, 0.2, 'triangle', 0.12, null, 0.1); },
  horn() { tone(370, 0.35, 'square', 0.09); tone(466, 0.35, 'square', 0.07); },
  splash() { tone(500, 0.25, 'sine', 0.08, 180); },
  ui() { tone(740, 0.08, 'sine', 0.08); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, 'triangle', 0.16, null, i * 0.16)); },
};

// Engine hum follows speed; created once, gain gated by driving.
export function setEngine(speedRatio, driving) {
  if (!ctx) return;
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  }
  const target = driving && !muted ? 0.028 + Math.abs(speedRatio) * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + Math.abs(speedRatio) * 165, ctx.currentTime, 0.08);
}

// A slow pentatonic drift — one soft note every couple of seconds.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
let noteIndex = 3;
export function updateMusic(dt, playing) {
  if (!ctx || muted || !playing) return;
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 1.6 + Math.random() * 1.8;
    noteIndex = Math.max(0, Math.min(SCALE.length - 1, noteIndex + (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.25 ? 2 : 1)));
    tone(SCALE[noteIndex], 1.8, 'sine', 0.045);
    if (Math.random() < 0.35) tone(SCALE[noteIndex] / 2, 2.4, 'triangle', 0.035);
  }
}
