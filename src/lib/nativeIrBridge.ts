import { encodeLgNecFrame, LG_NEC_ADDRESS } from './lgCodes';

interface AndroidIrBridgeInterface {
  hasIrEmitter: () => boolean;
  transmit: (carrierFrequencyHz: number, patternCsv: string) => boolean;
  vibrate?: (durationMs: number) => void;
  getDeviceModel?: () => string;
}

declare global {
  interface Window {
    AndroidIrBridge?: AndroidIrBridgeInterface;
  }
}

export interface NativeIrStatus {
  isAndroidApk: boolean;
  hasIrEmitter: boolean;
  deviceModel: string;
}

export function getNativeIrStatus(): NativeIrStatus {
  if (typeof window === 'undefined' || !window.AndroidIrBridge) {
    return {
      isAndroidApk: false,
      hasIrEmitter: false,
      deviceModel: '',
    };
  }

  let hasIrEmitter = false;
  let deviceModel = 'Android Device';
  try {
    hasIrEmitter = Boolean(window.AndroidIrBridge.hasIrEmitter());
    if (typeof window.AndroidIrBridge.getDeviceModel === 'function') {
      deviceModel = window.AndroidIrBridge.getDeviceModel() || 'Android Device';
    }
  } catch {
    hasIrEmitter = false;
  }

  return {
    isAndroidApk: true,
    hasIrEmitter,
    deviceModel,
  };
}

/**
 * Transmits an exact 38 kHz NEC microsecond pulse train through Android's native
 * ConsumerIrManager when running inside the compiled APK.
 */
export function transmitNativeAndroidIr(
  command: number,
  address: number = LG_NEC_ADDRESS,
): { ok: boolean; detail: string } {
  if (typeof window === 'undefined' || !window.AndroidIrBridge) {
    return {
      ok: false,
      detail: 'Requires installed Android APK with built-in IR blaster',
    };
  }

  try {
    if (!window.AndroidIrBridge.hasIrEmitter()) {
      return {
        ok: false,
        detail: 'No hardware IR blaster detected on this phone (use Audio-IR or WebOS LAN)',
      };
    }

    const frame = encodeLgNecFrame(command, address);
    // Active NEC burst timings (mark/space pairs in microseconds)
    const patternCsv = frame.timingsUs.slice(0, -1).join(',');
    const sent = window.AndroidIrBridge.transmit(38000, patternCsv);
    return sent
      ? { ok: true, detail: `Android ConsumerIrManager · 38kHz (${frame.lgRawFrame})` }
      : { ok: false, detail: 'Android IR transmitter returned false' };
  } catch {
    return {
      ok: false,
      detail: 'Native IR transmit call failed',
    };
  }
}

export function triggerNativeHaptic(ms = 18): boolean {
  if (typeof window !== 'undefined' && typeof window.AndroidIrBridge?.vibrate === 'function') {
    try {
      window.AndroidIrBridge.vibrate(ms);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
