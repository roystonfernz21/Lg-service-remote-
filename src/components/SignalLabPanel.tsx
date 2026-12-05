import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Play,
  Radio,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  encodeLgNecFrame,
  LgRemoteKey,
  SERVICE_MACROS,
  ServiceMacro,
} from '../lib/lgCodes';
import { WebOsState } from '../lib/webosClient';
import { NativeIrStatus } from '../lib/nativeIrBridge';
import { WaveformVisualizer } from './WaveformVisualizer';

export type OutputTransport = 'native-ir' | 'audio-ir' | 'webos-lan' | 'inspector';

interface SignalLabPanelProps {
  selectedKey: LgRemoteKey;
  transport: OutputTransport;
  onChangeTransport: (mode: OutputTransport) => void;
  nativeIrStatus: NativeIrStatus;
  tactileSound: boolean;
  onToggleTactileSound: () => void;
  webosState: WebOsState;
  tvIpInput: string;
  onChangeTvIp: (val: string) => void;
  onConnectWebOs: () => void;
  onDisconnectWebOs: () => void;
  onRunMacro: (macro: ServiceMacro) => void;
  isMacroRunning: boolean;
  onDownloadFlipperIr: () => void;
}

type CodeFormat = 'pronto' | 'esphome' | 'arduino';

export const SignalLabPanel: React.FC<SignalLabPanelProps> = ({
  selectedKey,
  transport,
  onChangeTransport,
  nativeIrStatus,
  tactileSound,
  onToggleTactileSound,
  webosState,
  tvIpInput,
  onChangeTvIp,
  onConnectWebOs,
  onDisconnectWebOs,
  onRunMacro,
  isMacroRunning,
  onDownloadFlipperIr,
}) => {
  const [codeFormat, setCodeFormat] = useState<CodeFormat>('pronto');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const frame = useMemo(() => encodeLgNecFrame(selectedKey.command), [selectedKey.command]);

  const codeBlockText = useMemo(() => {
    if (codeFormat === 'pronto') return frame.prontoHex;
    if (codeFormat === 'esphome') return frame.esphomeSnippet;
    return frame.arduinoSnippet;
  }, [codeFormat, frame]);

  const handleCopy = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 1600);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField((prev) => (prev === label ? null : prev)), 1600);
    }
  };

  return (
    <div className="space-y-6">
      {/* Output Transport Section */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F1F4F8]">Transmission Output</h2>
            <p className="text-xs text-[#8A94A6] mt-0.5">
              Choose how handset button presses are emitted to your LG TV.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTactileSound}
            disabled={transport === 'audio-ir'}
            title={
              transport === 'audio-ir'
                ? 'Click audio is automatically muted during Audio-IR mode to keep the 19 kHz carrier clean.'
                : 'Toggle mechanical button click sound'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#1D212A] hover:bg-[#252B36] disabled:opacity-45 text-xs font-medium text-[#D2D9E3] border border-white/[0.06] whitespace-nowrap transition-colors"
          >
            {tactileSound && transport !== 'audio-ir' ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#E12D63]" />
                <span>Click Audio On</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#7D8798]" />
                <span>{transport === 'audio-ir' ? 'IR Carrier Active' : 'Click Audio Off'}</span>
              </>
            )}
          </button>
        </div>

        {/* Segmented Output Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#0C0E12] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => onChangeTransport('native-ir')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
              transport === 'native-ir'
                ? 'bg-[#242934] text-white'
                : 'text-[#8A94A6] hover:text-[#D7DEE8]'
            }`}
          >
            Android IR
          </button>
          <button
            type="button"
            onClick={() => onChangeTransport('audio-ir')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
              transport === 'audio-ir'
                ? 'bg-[#242934] text-white'
                : 'text-[#8A94A6] hover:text-[#D7DEE8]'
            }`}
          >
            Audio-IR
          </button>
          <button
            type="button"
            onClick={() => onChangeTransport('webos-lan')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
              transport === 'webos-lan'
                ? 'bg-[#242934] text-white'
                : 'text-[#8A94A6] hover:text-[#D7DEE8]'
            }`}
          >
            WebOS LAN
          </button>
          <button
            type="button"
            onClick={() => onChangeTransport('inspector')}
            className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate ${
              transport === 'inspector'
                ? 'bg-[#242934] text-white'
                : 'text-[#8A94A6] hover:text-[#D7DEE8]'
            }`}
          >
            Inspector
          </button>
        </div>

        {/* Contextual Transport Details */}
        {transport === 'native-ir' && (
          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-start gap-3">
            <Radio className="w-4 h-4 text-[#E12D63] shrink-0 mt-0.5" />
            <div className="text-xs text-[#9BA6B8] leading-relaxed">
              {nativeIrStatus.isAndroidApk ? (
                nativeIrStatus.hasIrEmitter ? (
                  <>
                    Hardware IR blaster ready on{' '}
                    <span className="font-mono text-[#E6EBF2]">{nativeIrStatus.deviceModel}</span>.
                    Point the top of your phone directly at your LG TV IR receiver to emit native{' '}
                    <span className="font-mono text-[#E6EBF2]">38.0 kHz</span> NEC pulses via
                    Android <span className="font-mono text-[#E6EBF2]">ConsumerIrManager</span>.
                  </>
                ) : (
                  <>
                    Running inside the Android APK on{' '}
                    <span className="font-mono text-[#E6EBF2]">{nativeIrStatus.deviceModel}</span>,
                    but this phone does not have a built-in IR emitter. Switch to{' '}
                    <span className="text-[#E6EBF2]">Audio-IR</span> (with a passive IR dongle) or{' '}
                    <span className="text-[#E6EBF2]">WebOS LAN</span>.
                  </>
                )
              ) : (
                <>
                  Native Android <span className="font-mono text-[#E6EBF2]">ConsumerIrManager</span>{' '}
                  bridge activates automatically when you build and install the APK from this
                  repository on an Android phone with a built-in IR blaster.
                </>
              )}
            </div>
          </div>
        )}
        {transport === 'audio-ir' && (
          <div className="mt-4 pt-4 border-t border-white/[0.06] flex items-start gap-3">
            <Radio className="w-4 h-4 text-[#E12D63] shrink-0 mt-0.5" />
            <div className="text-xs text-[#9BA6B8] leading-relaxed">
              Outputs an antiphase <span className="font-mono text-[#E6EBF2]">19.0 kHz</span> stereo
              carrier via Web Audio API. Connect a passive dual-LED 3.5mm or USB-C audio IR dongle,
              set device volume to <span className="font-mono text-[#E6EBF2]">100%</span>, and point
              at the TV IR receiver for true <span className="font-mono text-[#E6EBF2]">38 kHz</span>{' '}
              optical NEC transmission.
            </div>
          </div>
        )}

        {transport === 'webos-lan' && (
          <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={tvIpInput}
                onChange={(e) => onChangeTvIp(e.target.value)}
                placeholder="LG TV IP address (e.g. 192.168.1.42)"
                aria-label="LG TV Local IP Address"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0C0E12] border border-white/[0.09] text-sm font-mono text-[#F1F4F8] placeholder:text-[#626C7D] focus:outline-none focus:border-[#E12D63]"
              />
              {webosState.status === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectWebOs}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#252B36] hover:bg-[#2E3543] text-xs font-semibold text-[#E6EBF2] whitespace-nowrap transition-colors"
                >
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onConnectWebOs}
                  disabled={webosState.status === 'connecting'}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] disabled:opacity-60 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>{webosState.status === 'connecting' ? 'Connecting…' : 'Pair TV'}</span>
                </button>
              )}
            </div>
            <p className="text-xs text-[#9BA6B8] leading-relaxed">
              <span className="font-medium text-[#D6DCE5]">
                {webosState.status === 'connected'
                  ? 'Connected'
                  : webosState.status === 'pairing'
                    ? 'Awaiting TV confirmation'
                    : webosState.status === 'error'
                      ? 'Connection note'
                      : 'Local SSAP'}
                :
              </span>{' '}
              {webosState.message}
            </p>
          </div>
        )}

        {transport === 'inspector' && (
          <div className="mt-4 pt-4 border-t border-white/[0.06] text-xs text-[#9BA6B8] leading-relaxed">
            Silent signal inspection mode. Press any button on the handset to inspect its exact NEC
            32-bit timing waveform and copy Pronto Hex, ESPHome YAML, or Arduino IRremote payloads
            for external IR blasters.
          </div>
        )}
      </section>

      {/* Active Key Signal Inspector & Oscilloscope */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F1F4F8]">{selectedKey.label}</h2>
            <p className="text-xs text-[#8A94A6] mt-0.5">{selectedKey.description}</p>
          </div>
          <div className="text-xs font-mono text-[#9BA6B8] tabular-nums whitespace-nowrap">
            NEC · {frame.addressByte} · {frame.commandByte}
          </div>
        </div>

        <WaveformVisualizer frame={frame} keyLabel={selectedKey.label} />

        {/* Structured Tabular Signal Metadata */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-[#0E1116] border border-white/[0.05] p-3">
            <div className="text-[11px] text-[#7D8798]">LG Frame</div>
            <div className="text-xs font-mono font-semibold text-[#E6EBF2] tabular-nums mt-1">
              {frame.lgRawFrame}
            </div>
          </div>
          <div className="rounded-xl bg-[#0E1116] border border-white/[0.05] p-3">
            <div className="text-[11px] text-[#7D8798]">NEC 32-bit MSB</div>
            <div className="text-xs font-mono font-semibold text-[#E6EBF2] tabular-nums mt-1">
              {frame.nec32Msb}
            </div>
          </div>
          <div className="rounded-xl bg-[#0E1116] border border-white/[0.05] p-3">
            <div className="text-[11px] text-[#7D8798]">Command Byte</div>
            <div className="text-xs font-mono font-semibold text-[#F47295] tabular-nums mt-1">
              {frame.commandByte}
            </div>
          </div>
          <div className="rounded-xl bg-[#0E1116] border border-white/[0.05] p-3">
            <div className="text-[11px] text-[#7D8798]">Carrier</div>
            <div className="text-xs font-mono font-semibold text-[#E6EBF2] tabular-nums mt-1">
              38.0 kHz
            </div>
          </div>
        </div>

        {/* Hardware Code Export Box */}
        <div className="pt-2 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0E12] border border-white/[0.06]">
              {(
                [
                  ['pronto', 'Pronto Hex'],
                  ['esphome', 'ESPHome'],
                  ['arduino', 'Arduino'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCodeFormat(id)}
                  className={`px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    codeFormat === id
                      ? 'bg-[#242934] text-white'
                      : 'text-[#8A94A6] hover:text-[#D5DCE6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(codeFormat, codeBlockText)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#1E232C] hover:bg-[#272D38] text-xs font-medium text-[#E6EBF2] border border-white/[0.06] whitespace-nowrap transition-colors"
              >
                {copiedField === codeFormat ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8A94A6]" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onDownloadFlipperIr}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg bg-[#1E232C] hover:bg-[#272D38] text-xs font-medium text-[#E6EBF2] border border-white/[0.06] whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#E12D63]" />
                <span>Flipper .ir</span>
              </button>
            </div>
          </div>

          <pre className="rounded-xl bg-[#0B0D11] border border-white/[0.06] p-3.5 text-[11px] font-mono text-[#BFC8D6] overflow-x-auto whitespace-pre-wrap break-all leading-relaxed max-h-[112px]">
            {codeBlockText}
          </pre>
        </div>
      </section>

      {/* Quick Service Sequences (Macros) */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
        <div className="mb-3.5">
          <h2 className="text-base font-semibold text-[#F1F4F8]">Quick Service Macros</h2>
          <p className="text-xs text-[#8A94A6] mt-0.5">
            Transmit timed multi-key NEC sequences automatically.
          </p>
        </div>

        <div className="divide-y divide-white/[0.05]">
          {SERVICE_MACROS.map((macro) => (
            <div
              key={macro.id}
              className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#EAEFF5] truncate">{macro.name}</div>
                <div className="text-xs text-[#8A94A6] mt-0.5 truncate">{macro.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => onRunMacro(macro)}
                disabled={isMacroRunning}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#222731] hover:bg-[#2B313E] disabled:opacity-50 text-xs font-semibold text-[#F1F4F8] border border-white/[0.06] whitespace-nowrap shrink-0 transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-[#E12D63]" />
                <span>Send</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
