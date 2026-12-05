import { encodeLgNecFrame, LG_NEC_ADDRESS } from './lgCodes';

/**
 * Web Audio API dual-channel 19 kHz antiphase NEC 38 kHz Audio-to-IR Transmitter.
 *
 * When a passive dual-IR-LED dongle is plugged into a 3.5mm / USB-C audio jack
 * with output volume at 100%, driving Left with +sin(2*pi*19000*t) and Right with
 * -sin(2*pi*19000*t) doubles the peak-to-peak voltage across anti-parallel IR LEDs
 * and emits an optical 38 kHz infrared pulse stream identical to a physical LG remote.
 */
class IrAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      // Request 48 kHz or higher sample rate so 19 kHz carrier is cleanly below Nyquist (24 kHz)
      try {
        this.ctx = new AudioCtx({ sampleRate: 48000 });
      } catch {
        this.ctx = new AudioCtx();
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Emits a true NEC 38 kHz modulated frame over stereo audio (19 kHz antiphase carrier).
   * Returns duration in milliseconds and sample rate used.
   */
  public transmitAudioIr(
    command: number,
    address: number = LG_NEC_ADDRESS,
  ): { ok: boolean; durationMs: number; sampleRate: number } {
    const ctx = this.ensureContext();
    if (!ctx) {
      return { ok: false, durationMs: 0, sampleRate: 0 };
    }

    const frame = encodeLgNecFrame(command, address);
    const sampleRate = ctx.sampleRate;
    const carrierHz = 19000; // Antiphase dual-LED doubles 19 kHz electrical -> 38 kHz optical

    // Calculate total samples for the active marks + spaces (exclude trailing idle padding)
    const activeTimings = frame.timingsUs.slice(0, -1);
    const totalUs = activeTimings.reduce((acc, v) => acc + v, 0) + 4000;
    const totalSamples = Math.ceil((totalUs / 1_000_000) * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    let sampleOffset = 0;
    const twoPiF = 2 * Math.PI * carrierHz;

    for (let idx = 0; idx < activeTimings.length; idx++) {
      const durationUs = activeTimings[idx];
      const count = Math.round((durationUs / 1_000_000) * sampleRate);
      const isMark = idx % 2 === 0;

      if (isMark) {
        for (let i = 0; i < count && sampleOffset + i < totalSamples; i++) {
          const t = (sampleOffset + i) / sampleRate;
          const wave = Math.sin(twoPiF * t);
          left[sampleOffset + i] = wave;
          right[sampleOffset + i] = -wave;
        }
      }
      sampleOffset += count;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();

    return {
      ok: true,
      durationMs: Math.round(totalUs / 1000),
      sampleRate,
    };
  }

  /**
   * Subtle mechanical rubber-dome click for tactile UI confirmation (not used during Audio-IR mode
   * so we never corrupt the 19 kHz IR carrier).
   */
  public playTactileClick(isDanger = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDanger ? 520 : 1250, now);
    osc.frequency.exponentialRampToValueAtTime(isDanger ? 260 : 420, now + 0.022);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  }
}

export const irAudioEngine = new IrAudioEngine();

export function triggerHaptic(pattern: number | number[] = 16): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore environments that restrict vibration
    }
  }
}
