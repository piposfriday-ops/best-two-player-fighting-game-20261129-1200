// Ember Clash — sound: every effect is synthesized with the Web Audio API, no audio files.
// A short helper builds a burst (filtered noise for impacts) or a tone (oscillator with a
// pitch slide for whooshes and bells); the mixer stays quiet until the first user gesture.
export function createSound() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function resume() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  /** A filtered noise burst: the body of every impact. */
  function noise(duration, filterFreq, gainValue, type = 'lowpass') {
    if (!ensure()) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  /** An oscillator tone that slides from `from` to `to` Hz over `duration`. */
  function tone(from, to, duration, gainValue, type = 'sine') {
    if (!ensure()) return;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), context.currentTime + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  }

  return {
    resume,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    punch() {
      if (muted) return;
      noise(0.09, 900, 0.9);
      tone(180, 60, 0.1, 0.7);
    },
    kick() {
      if (muted) return;
      noise(0.14, 500, 1.0);
      tone(140, 45, 0.16, 0.9);
    },
    block() {
      if (muted) return;
      tone(1250, 900, 0.07, 0.35, 'square');
      tone(1900, 1500, 0.05, 0.2, 'triangle');
      noise(0.05, 3500, 0.25, 'highpass');
    },
    jump() {
      if (muted) return;
      noise(0.16, 1200, 0.18, 'bandpass');
      tone(300, 620, 0.16, 0.12);
    },
    whiff() {
      if (muted) return;
      noise(0.08, 1800, 0.14, 'bandpass');
    },
    bell() {
      if (muted) return;
      tone(880, 880, 0.5, 0.4, 'triangle');
      tone(1320, 1320, 0.4, 0.22, 'sine');
    },
    ko() {
      if (muted) return;
      noise(0.5, 300, 1.0);
      tone(90, 28, 0.55, 1.0);
      tone(55, 30, 0.7, 0.6, 'sawtooth');
    },
    click() {
      if (muted) return;
      tone(700, 700, 0.05, 0.25, 'square');
    },
    roundWin() {
      if (muted) return;
      tone(523, 523, 0.14, 0.35, 'triangle');
      setTimeout(() => tone(784, 784, 0.2, 0.35, 'triangle'), 130);
    },
  };
}
