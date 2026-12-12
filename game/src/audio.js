// Synthesized WebAudio: no files, no network. Lantern hum bed, flare
// whoosh, key chime, ember tick, warden growl, shift rustle, fanfares.
let ctx = null, master = null, muted = false, bedNodes = null;
export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, freqFrom, freqTo, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
  f.frequency.setValueAtTime(freqFrom, t);
  f.frequency.exponentialRampToValueAtTime(freqTo, t + dur);
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}
export const sfx = {
  flare() { noise(0.5, 0.5, 400, 3200); tone(880, 0.45, 'sine', 0.16, 1760); tone(1320, 0.35, 'triangle', 0.1, 2200, 0.05); },
  noOil() { tone(180, 0.18, 'square', 0.07, 120); },
  key() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, null, i * 0.09)); },
  ember() { tone(1568, 0.14, 'sine', 0.09, 2093); },
  oil() { tone(523, 0.2, 'triangle', 0.13, 784); tone(784, 0.24, 'triangle', 0.11, 1046, 0.08); },
  spotted() { tone(196, 0.4, 'sawtooth', 0.1, 147); tone(208, 0.4, 'sawtooth', 0.07, 155, 0.03); },
  caught() { noise(0.45, 0.5, 900, 120); tone(220, 0.6, 'sawtooth', 0.16, 55); },
  shift() { noise(0.8, 0.22, 300, 900); noise(0.8, 0.14, 1200, 500, 0.12); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.16, null, i * 0.12)); },
  win() { [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.7, 'triangle', 0.17, null, i * 0.15)); noise(1.2, 0.1, 2000, 5000, 0.2); },
  lose() { [392, 349, 311, 233].forEach((f, i) => tone(f, 0.6, 'triangle', 0.15, null, i * 0.22)); },
  step() { noise(0.05, 0.03, 500, 300); },
};
export function startBed() {
  if (!ctx || bedNodes) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
  o.type = 'sine'; o.frequency.value = 98;
  g.gain.value = 0.018;
  lfo.frequency.value = 0.13; lfoG.gain.value = 0.008;
  lfo.connect(lfoG); lfoG.connect(g.gain);
  o.connect(g); g.connect(master); o.start(); lfo.start();
  bedNodes = { o, g, lfo };
}
