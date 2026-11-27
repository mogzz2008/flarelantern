/**
 * Tactile Web Audio cues. Everything is synthesized on-device.
 * The mute toggle is sticky and defaults to off only after a user gesture.
 */

let ctx = null;
let muted = false;
let unlocked = false;

export function isMuted() { return muted; }

export function setMuted(value) {
  muted = Boolean(value);
  if (muted && ctx && ctx.state === 'running') {
    /* keep context; just skip notes */
  }
  return muted;
}

export function toggleMuted() {
  return setMuted(!muted);
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

export async function unlockAudio() {
  const audio = getCtx();
  if (!audio) return false;
  if (audio.state === 'suspended') {
    try { await audio.resume(); } catch { return false; }
  }
  unlocked = audio.state === 'running';
  return unlocked;
}

function tone(freq, when, duration, { type = 'sine', gain = 0.05, slide = 0 } = {}) {
  const audio = getCtx();
  if (!audio || muted || !unlocked) return;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, when + duration);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0008, when + duration);
  osc.connect(g);
  g.connect(audio.destination);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

export function chime(kind = 'save') {
  const audio = getCtx();
  if (!audio || muted) return;
  const t = audio.currentTime + 0.01;
  if (kind === 'save') {
    tone(392, t, 0.18, { gain: 0.04 });
    tone(523.25, t + 0.09, 0.28, { gain: 0.05 });
    tone(659.25, t + 0.16, 0.32, { type: 'triangle', gain: 0.03 });
  } else if (kind === 'flare') {
    tone(196, t, 0.35, { type: 'sine', gain: 0.04, slide: -30 });
    tone(247, t + 0.08, 0.3, { type: 'triangle', gain: 0.025 });
  } else if (kind === 'nav') {
    tone(523.25, t, 0.09, { type: 'sine', gain: 0.02 });
  } else if (kind === 'export') {
    tone(329.63, t, 0.16, { gain: 0.03 });
    tone(415.3, t + 0.12, 0.2, { gain: 0.03 });
    tone(523.25, t + 0.24, 0.28, { gain: 0.04 });
    tone(783.99, t + 0.36, 0.4, { type: 'triangle', gain: 0.025 });
  } else if (kind === 'error') {
    tone(180, t, 0.22, { type: 'square', gain: 0.02, slide: -40 });
  }
}

export function lanternWick(intensity = 0.3) {
  const audio = getCtx();
  if (!audio || muted || !unlocked) return () => {};
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 800;
  const gain = audio.createGain();
  gain.gain.value = 0.012 * intensity;
  const noise = audio.createBufferSource();
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  noise.buffer = buffer;
  noise.loop = true;
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audio.destination);
  noise.start();
  return () => {
    try { noise.stop(); } catch { /* already stopped */ }
  };
}
