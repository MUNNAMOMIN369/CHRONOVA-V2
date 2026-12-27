import type { CustomSound, SoundId } from "@/types";
import {
  deleteCustomSound,
  isCustomSound,
  MAX_SOUND_BYTES,
  readCustomSound,
  saveCustomSound,
} from "./customSounds";
import { DEFAULT_SOUND, getBuiltInSound, renderBuiltIn, renderTick } from "./synth";

export type EngineStatus = "unsupported" | "locked" | "ready";

export interface Playback {
  stop: (fadeMs?: number) => void;
}

interface PlayOptions {
  /** 0–1. Squared before use, so the slider feels even to the ear. */
  volume?: number;
  loop?: boolean;
}

type AudioContextClass = typeof AudioContext;

function contextClass(): AudioContextClass | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext
  );
}

const NOTHING: Playback = { stop: () => {} };

class SoundEngine {
  private context: AudioContext | null = null;
  private master: DynamicsCompressorNode | null = null;
  private buffers = new Map<SoundId, Promise<AudioBuffer>>();
  private ticks: AudioBuffer[] = [];
  private listeners = new Set<(status: EngineStatus) => void>();

  /** Browsers keep audio locked until the page has been clicked, tapped or typed on. */
  get status(): EngineStatus {
    if (!contextClass()) return "unsupported";
    return this.context?.state === "running" ? "ready" : "locked";
  }

  subscribe(listener: (status: EngineStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => this.listeners.delete(listener);
  }

  private emit = () => {
    for (const listener of this.listeners) listener(this.status);
  };

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const Context = contextClass();
    if (!Context) return null;
    const context = new Context({ latencyHint: "interactive" });
    const master = context.createDynamicsCompressor();
    master.connect(context.destination);
    context.addEventListener("statechange", this.emit);
    this.context = context;
    this.master = master;
    // On iOS this lets an alarm sound even with the ring switch on silent.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
    return context;
  }

  /** Call from a user gesture. Safe to call again at any time. */
  async unlock(): Promise<boolean> {
    const context = this.ensureContext();
    if (!context) return false;
    if (context.state !== "running") {
      try {
        await context.resume();
      } catch {
        /* still locked; the status says so */
      }
    }
    this.emit();
    return context.state === "running";
  }

  private buffer(id: SoundId): Promise<AudioBuffer> {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const loading = this.load(id).catch((error: unknown) => {
      this.buffers.delete(id);
      throw error;
    });
    this.buffers.set(id, loading);
    return loading;
  }

  private async load(id: SoundId): Promise<AudioBuffer> {
    if (isCustomSound(id)) {
      try {
        const blob = await readCustomSound(id);
        if (blob && this.context) {
          return await this.context.decodeAudioData(await blob.arrayBuffer());
        }
      } catch (error) {
        console.warn("Custom sound could not be loaded; using the default instead.", error);
      }
    }
    // A deleted or unreadable custom sound must never leave an alarm silent.
    return renderBuiltIn(getBuiltInSound(id) ?? DEFAULT_SOUND);
  }

  play(id: SoundId, { volume = 0.8, loop = false }: PlayOptions = {}): Playback {
    const context = this.ensureContext();
    if (!context || !this.master) return NOTHING;

    const gain = context.createGain();
    gain.gain.value = volume * volume;
    gain.connect(this.master);
    let source: AudioBufferSourceNode | null = null;
    let stopped = false;

    // While audio is locked the context clock is frozen, so a source started now
    // begins the moment the person interacts with the page.
    if (context.state !== "running") void context.resume().catch(() => {});

    this.buffer(id)
      .then((buffer) => {
        if (stopped) return;
        source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        source.onended = () => gain.disconnect();
        source.connect(gain);
        source.start();
      })
      .catch((error: unknown) => console.warn("Sound could not be played.", error));

    return {
      stop: (fadeMs = 140) => {
        if (stopped) return;
        stopped = true;
        if (!source) {
          gain.disconnect();
          return;
        }
        const now = context.currentTime;
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + fadeMs / 1_000);
        source.stop(now + fadeMs / 1_000 + 0.02);
      },
    };
  }

  /** One tick, timed on the audio clock so it lands exactly on the second. */
  tick(delayMs: number, volume: number, low: boolean): void {
    const { context, master } = this;
    if (!context || !master || context.state !== "running") return;
    if (this.ticks.length === 0) this.ticks = [renderTick(context, false), renderTick(context, true)];
    const gain = context.createGain();
    gain.gain.value = volume * volume;
    const source = context.createBufferSource();
    source.buffer = this.ticks[low ? 1 : 0];
    source.onended = () => gain.disconnect();
    source.connect(gain).connect(master);
    source.start(context.currentTime + Math.max(0, delayMs) / 1_000);
  }

  /** Check that a file is playable audio, then keep it. Throws a readable message if not. */
  async importFile(file: File): Promise<CustomSound> {
    if (file.size > MAX_SOUND_BYTES) {
      throw new Error("That file is over 10 MB. Choose a shorter clip.");
    }
    const context = this.ensureContext();
    if (!context) throw new Error("This browser cannot play custom sounds.");
    try {
      await context.decodeAudioData(await file.arrayBuffer());
    } catch {
      throw new Error("That file could not be read as audio. Try an MP3, WAV or M4A.");
    }
    return saveCustomSound(file);
  }

  async removeFile(id: SoundId): Promise<void> {
    this.buffers.delete(id);
    await deleteCustomSound(id);
  }
}

export const sounds = new SoundEngine();
