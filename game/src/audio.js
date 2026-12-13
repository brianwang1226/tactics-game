// Ember Wardens — synthesised sounds (WebAudio, no audio files, no network).

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, 0.06, 'sine', 0.06); },
  select() { tone(520, 0.08, 'triangle', 0.08); },
  move() { tone(300, 0.12, 'triangle', 0.09, 0, 520); },
  attack() {
    tone(180, 0.16, 'square', 0.1, 0, 70);
    tone(90, 0.2, 'sawtooth', 0.08, 0.02, 50);
  },
  heal() {
    tone(523, 0.14, 'sine', 0.09);
    tone(784, 0.2, 'sine', 0.09, 0.09);
  },
  death() { tone(320, 0.4, 'sawtooth', 0.08, 0, 90); },
  enemy() { tone(220, 0.18, 'sawtooth', 0.06, 0, 160); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.11));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, i * 0.14));
  },
};
