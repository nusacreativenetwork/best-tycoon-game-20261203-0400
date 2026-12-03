// Tiny procedural sounds: a coin ding, a build thud, an error buzz and a
// day-end chime, all from one oscillator — no audio files, no network.

let audioContext = null;

function context() {
  if (audioContext) return audioContext;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
  } catch {
    return null;
  }
  return audioContext;
}

function blip(frequency, duration, type, gainValue, delay) {
  const ctx = context();
  if (!ctx) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(ctx.currentTime + delay);
    oscillator.stop(ctx.currentTime + delay + duration);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

export const soundEffects = {
  /** Call on the first pointer gesture, so later sounds are allowed. */
  unlock() {
    context();
  },
  coin() {
    blip(1320, 0.12, 'sine', 0.12, 0);
    blip(1760, 0.16, 'sine', 0.1, 0.07);
  },
  build() {
    blip(180, 0.18, 'triangle', 0.2, 0);
    blip(320, 0.12, 'triangle', 0.14, 0.08);
  },
  error() {
    blip(140, 0.2, 'sawtooth', 0.08, 0);
  },
  dayEnd() {
    blip(523, 0.18, 'sine', 0.12, 0);
    blip(659, 0.18, 'sine', 0.12, 0.12);
    blip(784, 0.3, 'sine', 0.12, 0.24);
  },
};
