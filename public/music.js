// A short dance loop synthesised with Web Audio: no files, no licences.
const BPM = 118;
const BEAT = 60 / BPM;
export const BEATS = 24; // six bars, about twelve seconds

// Am, F, C, G: bass root and an arpeggio per bar
const CHORDS = [[110, [440, 523, 659]], [87, [349, 440, 523]], [131, [523, 659, 784]], [98, [392, 494, 587]]];

export function createMusic() {
  let context = null;
  let output = null;
  let noise = null;
  let started = 0;
  let muted = false;

  function note(type, frequency, at, length, volume, cutoff = 6000, slideTo = null) {
    const oscillator = new OscillatorNode(context, { type, frequency });
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: cutoff });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(filter).connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + length);
  }

  function hiss(at, length, volume, type, frequency) {
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type, frequency });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(filter).connect(gain).connect(output);
    source.start(at);
    source.stop(at + length);
  }

  function stop() {
    output?.disconnect();
    output = null;
  }

  return {
    // Must run inside a user gesture, or the browser keeps the audio suspended
    unlock() {
      context ??= new AudioContext();
      context.resume();
      if (noise) return;
      noise = new AudioBuffer({ length: context.sampleRate / 2, sampleRate: context.sampleRate });
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    },

    setMuted(value) {
      muted = value;
      if (output) output.gain.value = muted ? 0 : 0.22;
    },

    start() {
      if (!context) return;
      stop();
      output = new GainNode(context, { gain: muted ? 0 : 0.22 });
      output.connect(context.destination);
      started = context.currentTime + 0.05;
      for (let beat = 0; beat < BEATS; beat++) {
        const at = started + beat * BEAT;
        const [bass, arpeggio] = CHORDS[Math.floor(beat / 4) % CHORDS.length];
        note('sine', 150, at, 0.28, 1, 6000, 45); // kick
        if (beat % 2) hiss(at, 0.16, 0.5, 'bandpass', 1800); // clap
        hiss(at + BEAT / 2, 0.06, 0.3, 'highpass', 7000); // off-beat hat
        for (const half of [0, 1]) note('sawtooth', bass, at + (half * BEAT) / 2 + 0.02, BEAT / 2.4, 0.4, 700);
        for (let i = 0; i < 4; i++) note('square', arpeggio[(beat + i) % 3], at + (i * BEAT) / 4, BEAT / 5, 0.09, 3200);
      }
    },

    stop,

    // Position in the loop, in beats
    beat: () => (context ? Math.max(context.currentTime - started, 0) / BEAT : 0),
  };
}
