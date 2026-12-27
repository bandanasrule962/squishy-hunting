// All sounds are made in code with Web Audio, so there are no files to load.

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;
const LOUDNESS = 2.4;

try { muted = localStorage.getItem('muted') === '1'; } catch { /* storage may be blocked */ }

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  try { localStorage.setItem('muted', value ? '1' : '0'); } catch { /* fine */ }
  if (master) master.gain.setTargetAtTime(muted ? 0 : LOUDNESS, ctx.currentTime, 0.02);
}

// iPads only allow sound after a tap. Safe to call on every tap.
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : LOUDNESS;
    const squeeze = ctx.createDynamicsCompressor();
    master.connect(squeeze).connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

const ready = () => ctx && ctx.state === 'running' && !muted;
const vary = (n, by = 0.12) => n * (1 + (Math.random() * 2 - 1) * by);

function envelope(gain, attack, dur, at) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  return g;
}

function sweep(param, values, dur, at) {
  param.setValueAtTime(values[0], at);
  for (let i = 1; i < values.length; i++) {
    param.exponentialRampToValueAtTime(values[i], at + (dur * i) / (values.length - 1));
  }
}

function noise({ dur, freqs, type = 'bandpass', q = 1, gain, attack = 0.01, flutter = 0, delay = 0 }) {
  const at = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  sweep(filter.frequency, freqs, dur, at);
  const env = envelope(gain, attack, dur, at);
  src.connect(filter);
  if (flutter) {
    // A fast up-and-down in volume is what makes a squelch sound wet.
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = flutter;
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(wet.gain);
    lfo.start(at);
    lfo.stop(at + dur);
    filter.connect(wet).connect(env);
  } else {
    filter.connect(env);
  }
  env.connect(master);
  src.start(at, Math.random());
  src.stop(at + dur + 0.02);
  return env;
}

function tone({ dur, freqs, type = 'sine', gain, attack = 0.01, delay = 0 }) {
  const at = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  sweep(osc.frequency, freqs, dur, at);
  const env = envelope(gain, attack, dur, at);
  osc.connect(env).connect(master);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function crunch(amount) {
  const bits = 5 + Math.round(6 * amount);
  for (let i = 0; i < bits; i++) {
    noise({ dur: 0.02, freqs: [vary(3400, 0.4), 2200], q: 2.5, gain: 0.5 * amount, attack: 0.001, delay: Math.random() * 0.13 });
  }
}

function squeak(amount, up) {
  const f = vary(1250, 0.1);
  tone({ dur: 0.13, freqs: up ? [f, f * 1.5, f * 1.3] : [f * 1.4, f * 0.9], type: 'triangle', gain: 0.13 * amount, attack: 0.008 });
}

const squishes = {
  squelch(v) {
    noise({ dur: 0.36, freqs: [vary(420), vary(1100), 260], q: 5, gain: 0.85 * v, attack: 0.03, flutter: vary(24, 0.3) });
    tone({ dur: 0.24, freqs: [vary(190), 75], gain: 0.35 * v });
  },
  foam(v) {
    noise({ dur: 0.42, freqs: [vary(900), 320], type: 'lowpass', gain: 0.4 * v, attack: 0.07 });
    tone({ dur: 0.2, freqs: [vary(130), 80], gain: 0.2 * v, attack: 0.03 });
  },
  puff(v) {
    noise({ dur: 0.5, freqs: [vary(650), 240], type: 'lowpass', gain: 0.5 * v, attack: 0.09, flutter: 11 });
    tone({ dur: 0.3, freqs: [vary(110), 60], gain: 0.25 * v, attack: 0.04 });
  },
};

Object.assign(squishes, {
  jelly(v) {
    tone({ dur: 0.34, freqs: [vary(150), vary(300), 130, 210, 150], gain: 0.42 * v, attack: 0.02 });
    noise({ dur: 0.2, freqs: [vary(700), 380], q: 4, gain: 0.45 * v, attack: 0.02, flutter: 30 });
  },
  gel(v) {
    noise({ dur: 0.6, freqs: [vary(260), vary(480), 170], q: 6, gain: 1.1 * v, attack: 0.1, flutter: vary(14, 0.2) });
    tone({ dur: 0.45, freqs: [vary(120), 52], gain: 0.42 * v, attack: 0.05 });
  },
  gummy(v) {
    tone({ dur: 0.26, freqs: [vary(210), vary(330), 240], type: 'triangle', gain: 0.2 * v, attack: 0.03 });
    noise({ dur: 0.24, freqs: [vary(520), vary(900)], q: 7, gain: 0.6 * v, attack: 0.04 });
  },
});

// The sound of a squeeze in progress. It follows how fast the squishy is moving and how
// much pressure is building, and fades by itself as soon as nobody updates it.
const squeezes = {
  squelch: { low: 300, high: 1150, q: 5.5, flutter: 23, gain: 1.15, bubbles: 0.5 },
  gel: { low: 160, high: 620, q: 6, flutter: 12, gain: 1.5, bubbles: 0.3 },
  jelly: { low: 380, high: 1000, q: 5, flutter: 31, gain: 0.75, bubbles: 0.2 },
  gummy: { low: 420, high: 1300, q: 8, flutter: 17, gain: 0.8, bubbles: 0.05 },
  foam: { low: 320, high: 900, q: 0.9, flutter: 0, gain: 0.55, bubbles: 0 },
  puff: { low: 240, high: 620, q: 0.8, flutter: 9, gain: 0.6, bubbles: 0 },
};

export function hold(feel) {
  if (!ready()) return null;
  const kind = squeezes[feel.sound] || squeezes.squelch;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = kind.q;
  filter.frequency.value = kind.low;
  const wet = ctx.createGain(), loud = ctx.createGain();
  loud.gain.value = 0;
  let lfo = null;
  if (kind.flutter) {
    wet.gain.value = 0.55;
    lfo = ctx.createOscillator();
    lfo.frequency.value = kind.flutter;
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(wet.gain);
    lfo.start();
  }
  src.connect(filter).connect(wet).connect(loud).connect(master);
  src.start(0, Math.random());
  let nextCreak = 0, nextBubble = 0, nextSet = 0;
  const voice = {
    over: false,
    set(speed, load) {
      const now = ctx.currentTime;
      if (now < nextSet || voice.over) return;
      nextSet = now + 0.03;
      const v = Math.min(1, speed / 1.6);
      loud.gain.cancelScheduledValues(now);
      loud.gain.setTargetAtTime(v ** 0.8 * kind.gain * (1 - feel.fakeness * 0.8), now, 0.025);
      loud.gain.setTargetAtTime(0, now + 0.12, 0.05);
      filter.frequency.setTargetAtTime(kind.low + (kind.high - kind.low) * Math.min(1, v * 0.5 + load * 0.6), now, 0.04);
      if (v > 0.12 && now > nextBubble) { nextBubble = now + 0.05 + Math.random() * 0.12; if (Math.random() < kind.bubbles) tone({ dur: 0.05, freqs: [vary(300, 0.4), vary(680, 0.3)], gain: 0.13 * v }); }
      // Stretched skin creaks, faster and higher as it gets close to popping.
      if (load > 0.55 && now > nextCreak) {
        nextCreak = now + Math.max(0.05, 0.42 - load * 0.33) * (0.7 + Math.random() * 0.6);
        const f = 260 + load * 520;
        tone({ dur: 0.07, freqs: [vary(f), vary(f * 1.35)], type: 'triangle', gain: 0.05 + 0.09 * Math.min(1, load) });
      }
      src.stop(now + 2);
      lfo?.stop(now + 2);
    },
  };
  src.onended = () => { voice.over = true; loud.disconnect(); };
  src.stop(ctx.currentTime + 2);
  return voice;
}

// POP! A crack, a thump, then wet splatters.
export function pop() {
  if (!ready()) return;
  noise({ dur: 0.05, freqs: [3200, 900], q: 0.6, gain: 1.1, attack: 0.001 });
  tone({ dur: 0.2, freqs: [420, 60], gain: 0.55, attack: 0.002 });
  noise({ dur: 0.4, freqs: [900, 240], q: 3, gain: 1.1, attack: 0.01, flutter: 27, delay: 0.03 });
  for (let i = 0; i < 6; i++) tone({ dur: 0.07, freqs: [vary(420, 0.4), vary(170, 0.3)], gain: 0.14, delay: 0.16 + Math.random() * 0.5 });
}

// Air going back in after a pop.
export function mend(seconds) {
  if (!ready()) return;
  noise({ dur: seconds, freqs: [300, 1500], q: 1.2, gain: 0.3, attack: seconds * 0.5, flutter: 8 });
  tone({ dur: seconds, freqs: [130, 420], type: 'triangle', gain: 0.07, attack: seconds * 0.4 });
}

export function squish(feel) {
  if (!ready()) return;
  squishes[feel.sound](1 - feel.fakeness * 0.85);
  if (feel.fakeness) {
    crunch(feel.fakeness);
    squeak(feel.fakeness, true);
  }
}

// Little noises while a finger slides around.
export function smear(feel) {
  if (!ready()) return;
  if (feel.fakeness > 0.5) {
    if (Math.random() < 0.5) crunch(feel.fakeness * 0.4);
    else squeak(feel.fakeness * 0.45, Math.random() < 0.5);
    return;
  }
  const wet = feel.sound !== 'foam' && feel.sound !== 'puff';
  noise({ dur: 0.16, freqs: [vary(wet ? 700 : 480, 0.4), vary(wet ? 350 : 280, 0.3)], q: wet ? 5 : 1.2, gain: wet ? 1.3 : 0.7, attack: 0.03, flutter: wet ? 26 : 0 });
}

// The slow puff back up. Returns a function that hushes it.
export function puffUp(feel, depth) {
  if (!ready() || depth < 0.1) return () => {};
  if (feel.fakeness) {
    squeak(feel.fakeness * 0.8, false);
    tone({ dur: 0.1, freqs: [520, 260], type: 'square', gain: 0.05 * feel.fakeness });
  }
  const dur = Math.max(0.12, feel.rise * 0.85 * Math.min(1, depth + 0.2));
  const env = noise({ dur, freqs: [420, 1300], q: 0.8, gain: 0.17 * (1 - feel.fakeness * 0.6), attack: dur * 0.35, flutter: feel.sound === 'squelch' || feel.sound === 'gel' ? 9 : 0 });
  if ((feel.sound === 'squelch' || feel.sound === 'gel') && feel.fakeness < 0.5) {
    for (let i = 0; i < 3; i++) tone({ dur: 0.05, freqs: [vary(320, 0.3), vary(620, 0.3)], gain: 0.1, delay: dur * (0.25 + Math.random() * 0.6) });
  }
  return () => {
    env.gain.cancelScheduledValues(ctx.currentTime);
    env.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
  };
}

const voices = {
  happy(p) {
    tone({ dur: 0.14, freqs: [520 * p, 640 * p], type: 'triangle', gain: 0.1 });
    tone({ dur: 0.2, freqs: [680 * p, 860 * p], type: 'triangle', gain: 0.1, delay: 0.13 });
  },
  sleepy(p) {
    tone({ dur: 0.75, freqs: [330 * p, 390 * p, 230 * p], gain: 0.12, attack: 0.18 });
  },
  giggle(p) {
    for (let i = 0; i < 5; i++) tone({ dur: 0.08, freqs: [(820 - i * 35) * p, (600 - i * 25) * p], type: 'triangle', gain: 0.1, delay: i * 0.1 });
  },
};

export function voice(name, pitch) {
  if (ready()) voices[name](vary(pitch, 0.05));
}

export function tap() {
  if (ready()) tone({ dur: 0.08, freqs: [440, 620], type: 'triangle', gain: 0.12 });
}

export function plop() {
  if (ready()) tone({ dur: 0.14, freqs: [vary(260), 110], gain: 0.25 });
}

export function win() {
  if (!ready()) return;
  [523, 659, 784, 1047].forEach((f, i) => tone({ dur: 0.3, freqs: [f, f], type: 'triangle', gain: 0.16, delay: i * 0.1 }));
}

export function oops() {
  if (!ready()) return;
  tone({ dur: 0.18, freqs: [392, 370], type: 'triangle', gain: 0.13 });
  tone({ dur: 0.28, freqs: [330, 300], type: 'triangle', gain: 0.13, delay: 0.16 });
}

export function coins(count) {
  if (!ready()) return;
  for (let i = 0; i < Math.min(8, count); i++) tone({ dur: 0.16, freqs: [1180 + i * 45, 1580 + i * 45], type: 'triangle', gain: 0.09, delay: 0.15 + i * 0.07 });
}

export function till() {
  if (!ready()) return;
  tone({ dur: 0.12, freqs: [1320, 1320], type: 'triangle', gain: 0.14 });
  tone({ dur: 0.5, freqs: [1760, 1760], type: 'triangle', gain: 0.14, delay: 0.1 });
}

// Friendly mumbling while someone talks.
export function chatter(pitch) {
  if (!ready()) return;
  for (let i = 0; i < 7; i++) tone({ dur: 0.07, freqs: [vary(300 + pitch * 45, 0.18), vary(270 + pitch * 40, 0.18)], type: 'triangle', gain: 0.07, delay: i * 0.085 });
}

export function flip() {
  if (ready()) noise({ dur: 0.1, freqs: [900, 2400], q: 0.9, gain: 0.25 });
}

// Short sounds that repeat while you rub or spray.
export function rub(tool) {
  if (!ready()) return;
  if (tool === 'soap') noise({ dur: 0.16, freqs: [vary(500, 0.3), vary(900, 0.3)], q: 4, gain: 0.5, attack: 0.04, flutter: 22 });
  else if (tool === 'brush') noise({ dur: 0.11, freqs: [vary(1900, 0.2), vary(1300, 0.2)], q: 1.4, gain: 0.32, attack: 0.03 });
  else if (tool === 'paint') noise({ dur: 0.14, freqs: [vary(700, 0.3), vary(500, 0.3)], q: 1, gain: 0.16, attack: 0.05 });
  else noise({ dur: 0.24, freqs: [vary(1500), vary(1300)], q: 0.5, gain: 0.2, attack: 0.09 });
}

export function motor() {
  if (ready()) tone({ dur: 0.13, freqs: [vary(150, 0.04), 145], type: 'triangle', gain: 0.1, attack: 0.03 });
}

export function clunk() {
  if (!ready()) return;
  tone({ dur: 0.1, freqs: [240, 130], type: 'square', gain: 0.07 });
  noise({ dur: 0.04, freqs: [1600, 900], q: 2, gain: 0.3 });
}
