// All sound is synthesised with WebAudio: the low rumble of granite on
// pebbled ice, the clack of a takeout, the swish of sweeping and a soft
// chime when an end is scored. No audio files, no network.
let ctx = null;
let master = null;
let rumbleGain = null;
let sweepGain = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);

  const noise = (seconds) => {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brown-ish
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    return src;
  };

  // Stone rumble: looped low noise, gain follows the fastest stone.
  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 240;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  const rumbleSrc = noise(2);
  rumbleSrc.connect(rumbleFilter); rumbleFilter.connect(rumbleGain); rumbleGain.connect(master);
  rumbleSrc.start();

  // Sweep swish: band-passed noise, gain follows sweeping.
  const sweepFilter = ctx.createBiquadFilter();
  sweepFilter.type = 'bandpass'; sweepFilter.frequency.value = 1500; sweepFilter.Q.value = 0.7;
  sweepGain = ctx.createGain(); sweepGain.gain.value = 0;
  const sweepSrc = noise(2);
  sweepSrc.connect(sweepFilter); sweepFilter.connect(sweepGain); sweepGain.connect(master);
  sweepSrc.start();
  return true;
}
export function unlockAudio() { ensure(); }

export function setRumble(level) {
  if (!ctx || !rumbleGain) return;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, level * 0.5), ctx.currentTime, 0.08);
}
export function setSweep(level) {
  if (!ctx || !sweepGain) return;
  sweepGain.gain.setTargetAtTime(Math.min(0.32, level * 0.32), ctx.currentTime, 0.05);
}

export function clack(strength = 0.5) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
  gain.gain.setValueAtTime(0.12 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + 0.12);
}

export function chime(good = true) {
  if (!ensure()) return;
  const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + 0.6);
  });
}

export function releaseWhoosh() {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(300, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.25);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + 0.3);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}
export const isMuted = () => muted;
