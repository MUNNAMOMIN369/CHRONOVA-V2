/**
 * Built-in sounds, synthesised so the app ships no audio files. Each one is
 * rendered once to a buffer, then looped by the audio hardware. That keeps an
 * alarm ringing evenly even when a background tab's timers are throttled.
 */

export interface BuiltInSound {
  id: string;
  name: string;
  blurb: string;
  /** Loop length in seconds, including the rest at the end. */
  duration: number;
  render: (context: BaseAudioContext, out: AudioNode) => void;
}

interface ToneOptions {
  at: number;
  freq: number;
  gain: number;
  decay: number;
  attack?: number;
  type?: OscillatorType;
  /** Frequency to glide to over the decay. */
  glideTo?: number;
}

const SILENT = 0.0001;

function tone(context: BaseAudioContext, out: AudioNode, options: ToneOptions) {
  const { at, freq, gain, decay, attack = 0.004, type = "sine", glideTo } = options;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(freq, at);
  if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, at + attack + decay);
  envelope.gain.setValueAtTime(SILENT, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + attack);
  envelope.gain.exponentialRampToValueAtTime(SILENT, at + attack + decay);
  oscillator.connect(envelope).connect(out);
  oscillator.start(at);
  oscillator.stop(at + attack + decay + 0.02);
}

/** Struck metal: slightly inharmonic partials that fade faster the higher they are. */
const BELL_PARTIALS = [
  [1, 1, 1],
  [2, 0.46, 0.72],
  [2.76, 0.3, 0.5],
  [4.07, 0.16, 0.32],
  [5.42, 0.08, 0.2],
] as const;

function bell(
  context: BaseAudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  gain: number,
  decay: number,
) {
  for (const [ratio, level, length] of BELL_PARTIALS) {
    tone(context, out, { at, freq: freq * ratio, gain: gain * level, decay: decay * length });
  }
}

/** Struck wood: a strong fundamental, a brief fourth harmonic, a click of attack. */
function mallet(context: BaseAudioContext, out: AudioNode, at: number, freq: number, gain: number) {
  tone(context, out, { at, freq, gain, decay: 0.62 });
  tone(context, out, { at, freq: freq * 4, gain: gain * 0.26, decay: 0.14 });
  tone(context, out, { at, freq: freq * 9.8, gain: gain * 0.08, decay: 0.05 });
}

const LOW = 523.25;
const HIGH = 659.25;

export const BUILT_IN_SOUNDS: BuiltInSound[] = [
  {
    id: "repeater",
    name: "Minute repeater",
    blurb: "Chimes on two gongs",
    duration: 5,
    render(context, out) {
      bell(context, out, 0, LOW, 0.42, 1.4);
      bell(context, out, 0.72, LOW, 0.42, 1.4);
      bell(context, out, 1.62, HIGH, 0.38, 1.1);
      bell(context, out, 1.88, LOW, 0.4, 1.3);
      for (const at of [2.72, 3.2, 3.68]) bell(context, out, at, HIGH, 0.36, 1.1);
    },
  },
  {
    id: "dawn",
    name: "Dawn",
    blurb: "Slow, rising and gentle",
    duration: 6.2,
    render(context, out) {
      tone(context, out, { at: 0, freq: 146.83, gain: 0.16, attack: 0.6, decay: 4.6 });
      const notes = [293.66, 440, 659.25, 739.99, 880, 659.25, 1108.73];
      notes.forEach((freq, i) => {
        const at = 0.2 + i * 0.48;
        tone(context, out, { at, freq, gain: 0.26, attack: 0.03, decay: 1.9 });
        tone(context, out, { at, freq: freq * 2, gain: 0.05, attack: 0.03, decay: 0.9 });
      });
    },
  },
  {
    id: "marimba",
    name: "Marimba",
    blurb: "Bright wooden phrase",
    duration: 3.2,
    render(context, out) {
      const steps: [number, number][] = [
        [0, 523.25],
        [0.2, 659.25],
        [0.4, 783.99],
        [0.8, 1046.5],
        [1, 783.99],
        [1.4, 880],
        [1.6, 783.99],
        [2, 659.25],
      ];
      for (const [at, freq] of steps) mallet(context, out, at, freq, 0.5);
    },
  },
  {
    id: "glass",
    name: "Glass",
    blurb: "Three clear, high notes",
    duration: 3.6,
    render(context, out) {
      bell(context, out, 0, 1318.5, 0.24, 1.9);
      bell(context, out, 0.17, 1975.5, 0.17, 1.7);
      bell(context, out, 0.34, 2637, 0.12, 1.5);
    },
  },
  {
    id: "sonar",
    name: "Sonar",
    blurb: "A ping and its echoes",
    duration: 3.2,
    render(context, out) {
      [0.5, 0.2, 0.09, 0.04].forEach((gain, i) => {
        tone(context, out, { at: i * 0.42, freq: 932, glideTo: 904, gain, attack: 0.008, decay: 0.9 });
      });
    },
  },
  {
    id: "quartz",
    name: "Quartz",
    blurb: "Classic digital watch beep",
    duration: 1,
    render(context, out) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 5_200;
      filter.connect(out);
      for (let i = 0; i < 4; i += 1) {
        const at = i * 0.125;
        const oscillator = context.createOscillator();
        const gate = context.createGain();
        oscillator.type = "square";
        oscillator.frequency.value = 2_048;
        gate.gain.setValueAtTime(0, at);
        gate.gain.linearRampToValueAtTime(0.16, at + 0.003);
        gate.gain.setValueAtTime(0.16, at + 0.058);
        gate.gain.linearRampToValueAtTime(0, at + 0.064);
        oscillator.connect(gate).connect(filter);
        oscillator.start(at);
        oscillator.stop(at + 0.07);
      }
    },
  },
  {
    id: "hammer",
    name: "Hammer",
    blurb: "A wind-up bedside alarm",
    duration: 1.9,
    render(context, out) {
      for (let i = 0; i < 18; i += 1) {
        const at = i * 0.072;
        const freq = i % 2 ? 2_093 : 1_865;
        tone(context, out, { at, freq, gain: 0.26, decay: 0.16, attack: 0.002 });
        tone(context, out, { at, freq: freq * 1.52, gain: 0.15, decay: 0.1, attack: 0.002 });
        tone(context, out, { at, freq: freq * 2.31, gain: 0.08, decay: 0.06, attack: 0.002 });
      }
    },
  },
  {
    id: "beacon",
    name: "Beacon",
    blurb: "Two urgent tones",
    duration: 1.5,
    render(context, out) {
      [880, 1_174.7, 880, 1_174.7].forEach((freq, i) => {
        const at = i * 0.24;
        tone(context, out, { at, freq, gain: 0.34, attack: 0.01, decay: 0.24, type: "triangle" });
      });
    },
  },
];

export const DEFAULT_SOUND = BUILT_IN_SOUNDS[0];

export const getBuiltInSound = (id: string): BuiltInSound | undefined =>
  BUILT_IN_SOUNDS.find((sound) => sound.id === id);

const SAMPLE_RATE = 44_100;

export function renderBuiltIn(sound: BuiltInSound): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(1, Math.ceil(sound.duration * SAMPLE_RATE), SAMPLE_RATE);
  sound.render(context, context.destination);
  return context.startRendering();
}

/** The escapement: a filtered noise burst, slightly lower on every other beat. */
export function renderTick(context: BaseAudioContext, low: boolean): AudioBuffer {
  const length = Math.ceil(context.sampleRate * 0.05);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  const freq = low ? 2_350 : 3_100;
  for (let i = 0; i < length; i += 1) {
    const t = i / context.sampleRate;
    const body = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 520);
    const wood = Math.sin(2 * Math.PI * (freq / 6.5) * t) * Math.exp(-t * 190) * 0.35;
    const noise = (Math.random() * 2 - 1) * Math.exp(-t * 1_500) * 0.5;
    data[i] = (body * 0.6 + wood + noise) * 0.5;
  }
  return buffer;
}
