// Generated sound: engine hum, wind rush, ring chimes, touchdown and
// crash. One clear job: every sound is synthesised in WebAudio — no
// audio files, no network. Starts only after a user gesture.

let ctx = null;
let master = null;
let engineOsc = null;
let engineOsc2 = null;
let engineGain = null;
let windGain = null;
let muted = false;

function ensure() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    // Engine: two detuned saws through a low-pass filter.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 93;
    const g2 = ctx.createGain();
    g2.gain.value = 0.4;
    engineOsc.connect(filter);
    engineOsc2.connect(g2);
    g2.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();
    // Wind: looped noise through a band-pass filter.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(band);
    band.connect(windGain);
    windGain.connect(master);
    noise.start();
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Called every frame while flying: engine pitch follows throttle,
// wind follows airspeed.
export function updateEngine(throttle, speedNorm) {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(58 + throttle * 66, t, 0.1);
  engineOsc2.frequency.setTargetAtTime(87 + throttle * 99, t, 0.1);
  engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(speedNorm * 0.11, t, 0.15);
}

function tone(freq, at, dur, vol, type = 'sine') {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(master);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function playRing() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  tone(659.25, t, 0.5, 0.22);
  tone(880, t + 0.09, 0.6, 0.22);
  tone(1318.5, t + 0.18, 0.7, 0.14);
}

export function playCrash() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  tone(70, t, 0.7, 0.5, 'sine');
  tone(48, t + 0.05, 0.9, 0.4, 'triangle');
}

export function playLanding() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  tone(523.25, t, 0.35, 0.2);
  tone(659.25, t + 0.12, 0.35, 0.2);
  tone(783.99, t + 0.24, 0.6, 0.22);
}
