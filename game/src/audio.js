// Ember Clash — sound, synthesised live with WebAudio. No audio files.
// One file, one job: every thud, clink and whoosh the game makes, built from
// oscillators and filtered noise so the game ships zero audio assets.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Call from the first user gesture so the browser allows sound. */
export function unlockAudio() {
  ensure();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = ensure();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noise(dur, gain, filterFreq, slideTo) {
  const ac = ensure();
  if (!ac || muted) return;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, ac.currentTime);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
  src.stop(ac.currentTime + dur);
}

export const sfx = {
  /** A landing hit: low thump plus a snap, louder the harder the hit. */
  hit(damage) {
    tone(140, 0.12, 'sine', 0.5, 55);
    noise(0.08, 0.35, 900, 300);
    if (damage >= 12) tone(70, 0.25, 'sine', 0.6, 40);
  },
  /** A blocked hit: a bright metallic clink. */
  block() {
    tone(620, 0.08, 'square', 0.16, 480);
    tone(930, 0.06, 'square', 0.1, 700);
  },
  /** A whiffed swing: a short airy whoosh. */
  whiff() {
    noise(0.12, 0.18, 1400, 500);
  },
  /** A jump: a soft rising blip. */
  jump() {
    tone(220, 0.12, 'sine', 0.14, 420);
  },
  /** A special: crackling fire or rolling stone. */
  special(kind) {
    if (kind === 'ember') {
      noise(0.35, 0.3, 2400, 600);
      tone(320, 0.3, 'sawtooth', 0.12, 90);
    } else {
      noise(0.3, 0.35, 500, 150);
      tone(90, 0.3, 'sine', 0.5, 45);
    }
  },
  /** The round-ending blow: a deep boom. */
  ko() {
    tone(60, 0.6, 'sine', 0.8, 30);
    noise(0.5, 0.5, 300, 80);
  },
  /** The referee's call: two short notes. */
  fight() {
    tone(440, 0.09, 'square', 0.18);
    setTimeout(() => tone(660, 0.16, 'square', 0.2), 110);
  },
  /** A menu click. */
  click() {
    tone(520, 0.05, 'square', 0.12);
  },
};
