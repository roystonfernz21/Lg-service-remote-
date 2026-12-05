import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Download, FolderGit2, History, Radio, Smartphone } from 'lucide-react';
import {
  buildFlipperIrFile,
  encodeLgNecFrame,
  LG_KEYS,
  LgRemoteKey,
  SERVICE_MACROS,
  ServiceMacro,
} from './lib/lgCodes';
import { irAudioEngine, triggerHaptic } from './lib/irAudioTransmitter';
import {
  getNativeIrStatus,
  transmitNativeAndroidIr,
  triggerNativeHaptic,
} from './lib/nativeIrBridge';
import {
  LgWebOsClient,
  loadSavedWebOsConfig,
  WebOsState,
} from './lib/webosClient';
import { RemoteHandset } from './components/RemoteHandset';
import { OutputTransport, SignalLabPanel } from './components/SignalLabPanel';
import { ServiceGuidePanel } from './components/ServiceGuidePanel';
import { ActivityLogPanel, SignalLogEntry } from './components/ActivityLogPanel';
import { GithubApkPanel } from './components/GithubApkPanel';

type DesktopPanel = 'signal' | 'apk' | 'guide' | 'log';
type MobileTab = 'remote' | 'signal' | 'apk' | 'guide' | 'log';

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [selectedKey, setSelectedKey] = useState<LgRemoteKey>(LG_KEYS.IN_START);
  const [activeKeyId, setActiveKeyId] = useState<string | null>(null);
  const [irFlashing, setIrFlashing] = useState(false);

  const [nativeIrStatus] = useState(() => getNativeIrStatus());
  const [transport, setTransport] = useState<OutputTransport>(() =>
    getNativeIrStatus().hasIrEmitter ? 'native-ir' : 'audio-ir',
  );
  const [tactileSound, setTactileSound] = useState(true);
  const [safetyLock, setSafetyLock] = useState(true);

  const [desktopPanel, setDesktopPanel] = useState<DesktopPanel>('signal');
  const [mobileTab, setMobileTab] = useState<MobileTab>('remote');

  const [isMacroRunning, setIsMacroRunning] = useState(false);
  const [logEntries, setLogEntries] = useState<SignalLogEntry[]>([]);

  const [tvIpInput, setTvIpInput] = useState(() => loadSavedWebOsConfig().ip);
  const [webosState, setWebosState] = useState<WebOsState>({
    status: 'disconnected',
    ip: loadSavedWebOsConfig().ip,
    clientKey: loadSavedWebOsConfig().clientKey,
    message: 'Enter your LG TV local IP and enable LG Connect Apps in Network settings.',
  });

  const webosClientRef = useRef<LgWebOsClient | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const activeKeyTimerRef = useRef<number | null>(null);
  const macroAbortRef = useRef(false);

  useEffect(() => {
    const client = new LgWebOsClient((nextState) => {
      setWebosState(nextState);
    });
    webosClientRef.current = client;

    return () => {
      macroAbortRef.current = true;
      client.disconnect(false);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (activeKeyTimerRef.current) window.clearTimeout(activeKeyTimerRef.current);
    };
  }, []);

  const triggerIrFlash = useCallback(() => {
    setIrFlashing(true);
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => setIrFlashing(false), 140);
  }, []);

  const dispatchKey = useCallback(
    (key: LgRemoteKey) => {
      setSelectedKey(key);
      setActiveKeyId(key.id);
      if (activeKeyTimerRef.current) window.clearTimeout(activeKeyTimerRef.current);
      activeKeyTimerRef.current = window.setTimeout(() => setActiveKeyId(null), 150);

      triggerIrFlash();
      if (!triggerNativeHaptic(key.dangerous ? 28 : 16)) {
        triggerHaptic(key.dangerous ? [24, 30, 24] : 16);
      }

      const frame = encodeLgNecFrame(key.command);
      let note = `NEC ${frame.lgRawFrame}`;

      if (transport === 'native-ir') {
        if (tactileSound) irAudioEngine.playTactileClick(Boolean(key.dangerous));
        const res = transmitNativeAndroidIr(key.command);
        note = res.detail;
      } else if (transport === 'audio-ir') {
        const res = irAudioEngine.transmitAudioIr(key.command);
        note = res.ok
          ? `19kHz antiphase (${res.durationMs}ms @ ${Math.round(res.sampleRate / 1000)}kHz)`
          : 'AudioContext unavailable';
      } else if (transport === 'webos-lan') {
        if (tactileSound) irAudioEngine.playTactileClick(Boolean(key.dangerous));
        const res = webosClientRef.current?.sendKey(key);
        note = res?.detail || 'WebOS not connected';
      } else {
        if (tactileSound) irAudioEngine.playTactileClick(Boolean(key.dangerous));
        note = `Inspected · ${frame.nec32Msb}`;
      }

      const entry: SignalLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatClock(new Date()),
        keyId: key.id,
        label: key.label,
        commandHex: frame.commandByte,
        nec32Msb: frame.nec32Msb,
        transport,
        note,
      };

      setLogEntries((prev) => [entry, ...prev].slice(0, 80));
    },
    [tactileSound, transport, triggerIrFlash],
  );

  const runMacro = useCallback(
    async (macro: ServiceMacro) => {
      if (isMacroRunning) return;
      setIsMacroRunning(true);
      macroAbortRef.current = false;

      for (let i = 0; i < macro.keys.length; i++) {
        if (macroAbortRef.current) break;
        const key = LG_KEYS[macro.keys[i]];
        if (key) {
          dispatchKey(key);
        }
        if (i < macro.keys.length - 1) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, macro.delayMs));
        }
      }

      setIsMacroRunning(false);
    },
    [dispatchKey, isMacroRunning],
  );

  const handleRunPin0413 = useCallback(() => {
    const pinMacro = SERVICE_MACROS.find((m) => m.id === 'pin-0413');
    if (pinMacro) {
      void runMacro(pinMacro);
    }
  }, [runMacro]);

  const handleDownloadFlipperIr = useCallback(() => {
    const content = buildFlipperIrFile();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'LG_Service_MKJ39170828.ir';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, []);

  const handleConnectWebOs = useCallback(() => {
    webosClientRef.current?.connect(tvIpInput, webosState.clientKey);
  }, [tvIpInput, webosState.clientKey]);

  const handleDisconnectWebOs = useCallback(() => {
    webosClientRef.current?.disconnect(true);
  }, []);

  // Desktop keyboard shortcuts mapped to MKJ39170828 keys
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const map: Record<string, string> = {
        ArrowUp: 'UP',
        ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT',
        ArrowRight: 'RIGHT',
        Enter: 'OK',
        Backspace: 'BACK',
        Escape: 'EXIT',
        '+': 'VOL_UP',
        '=': 'VOL_UP',
        '-': 'VOL_DOWN',
        m: 'MUTE',
        M: 'MUTE',
        i: 'INFO',
        I: 'INFO',
        p: 'POWER',
        P: 'POWER',
        '0': 'NUM_0',
        '1': 'NUM_1',
        '2': 'NUM_2',
        '3': 'NUM_3',
        '4': 'NUM_4',
        '5': 'NUM_5',
        '6': 'NUM_6',
        '7': 'NUM_7',
        '8': 'NUM_8',
        '9': 'NUM_9',
      };

      const keyId = map[event.key];
      if (!keyId) return;

      const lgKey = LG_KEYS[keyId];
      if (lgKey) {
        event.preventDefault();
        dispatchKey(lgKey);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatchKey]);

  const handleDesktopNav = (panel: DesktopPanel) => {
    setDesktopPanel(panel);
    setMobileTab(panel);
  };

  return (
    <div className="min-h-screen bg-[#0C0E12] text-[#E9EDF2] flex flex-col">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-[#0C0E12]/90 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileTab('remote');
              setDesktopPanel('signal');
            }}
            className="text-base md:text-lg font-bold tracking-tight text-[#F5F7FA] whitespace-nowrap shrink-0"
          >
            LG Service Remote
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                ['signal', 'Signal Lab'],
                ['apk', 'APK Builder'],
                ['guide', 'Service Guide'],
                ['log', 'Activity Log'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleDesktopNav(id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  desktopPanel === id
                    ? 'text-white border-[#E12D63]'
                    : 'text-[#8A94A6] border-transparent hover:text-[#E6EBF2]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadFlipperIr}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[36px] md:min-h-[40px] rounded-xl bg-[#A50034] hover:bg-[#BE0942] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E12D63] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0E12]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export .ir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main
        id="top"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:py-8"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-8 lg:gap-10 items-start">
          {/* Primary Column: MKJ39170828 Service Remote Handset */}
          <div
            className={`${
              mobileTab === 'remote' ? 'block' : 'hidden'
            } lg:block lg:sticky lg:top-24`}
          >
            <RemoteHandset
              activeKeyId={activeKeyId}
              irFlashing={irFlashing}
              safetyLock={safetyLock}
              onToggleSafetyLock={() => setSafetyLock((v) => !v)}
              onPressKey={dispatchKey}
              onRunPin0413={handleRunPin0413}
              isMacroRunning={isMacroRunning}
              lastKey={selectedKey}
            />
          </div>

          {/* Secondary Column: Signal Lab, Service Guide & Log */}
          <div className="min-w-0">
            {/* Desktop context header (quiet unboxed metadata, zero pills) */}
            <div className="hidden lg:flex items-baseline justify-between gap-4 mb-5 pb-4 border-b border-white/[0.06]">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#F5F7FA]">
                  {desktopPanel === 'signal'
                    ? 'MKJ39170828 Signal Lab'
                    : desktopPanel === 'apk'
                      ? 'Android APK & GitHub Export'
                      : desktopPanel === 'guide'
                        ? 'Factory Service Reference'
                        : 'Session Transmission Log'}
                </h1>
                <div className="flex items-center gap-2 text-xs text-[#8A94A6] mt-1 font-mono tabular-nums">
                  <span>Address 0x04</span>
                  <span aria-hidden="true">·</span>
                  <span>NEC 38 kHz</span>
                  <span aria-hidden="true">·</span>
                  <span>Default PIN 0413</span>
                </div>
              </div>
              <div className="text-xs text-[#8A94A6] font-mono tabular-nums whitespace-nowrap">
                Last: {selectedKey.shortLabel} ({encodeLgNecFrame(selectedKey.command).commandByte})
              </div>
            </div>

            {/* Signal Lab Panel */}
            <div
              className={`${
                mobileTab === 'signal' ? 'block' : 'hidden'
              } ${desktopPanel === 'signal' ? 'lg:block' : 'lg:hidden'}`}
            >
              <SignalLabPanel
                selectedKey={selectedKey}
                transport={transport}
                onChangeTransport={setTransport}
                nativeIrStatus={nativeIrStatus}
                tactileSound={tactileSound}
                onToggleTactileSound={() => setTactileSound((v) => !v)}
                webosState={webosState}
                tvIpInput={tvIpInput}
                onChangeTvIp={setTvIpInput}
                onConnectWebOs={handleConnectWebOs}
                onDisconnectWebOs={handleDisconnectWebOs}
                onRunMacro={runMacro}
                isMacroRunning={isMacroRunning}
                onDownloadFlipperIr={handleDownloadFlipperIr}
              />
            </div>

            {/* APK Builder & GitHub Panel */}
            <div
              className={`${
                mobileTab === 'apk' ? 'block' : 'hidden'
              } ${desktopPanel === 'apk' ? 'lg:block' : 'lg:hidden'}`}
            >
              <GithubApkPanel isAndroidApk={nativeIrStatus.isAndroidApk} />
            </div>

            {/* Service Guide Panel */}
            <div
              className={`${
                mobileTab === 'guide' ? 'block' : 'hidden'
              } ${desktopPanel === 'guide' ? 'lg:block' : 'lg:hidden'}`}
            >
              <ServiceGuidePanel />
            </div>

            {/* Activity Log Panel */}
            <div
              className={`${
                mobileTab === 'log' ? 'block' : 'hidden'
              } ${desktopPanel === 'log' ? 'lg:block' : 'lg:hidden'}`}
            >
              <ActivityLogPanel
                entries={logEntries}
                onReplayKey={dispatchKey}
                onClear={() => setLogEntries([])}
              />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (56px height -> total sticky with 52px header = 108px < 15% of mobile viewport) */}
      <nav
        aria-label="Mobile sections"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#101318]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {(
            [
              ['remote', 'Remote', Smartphone],
              ['signal', 'Signal', Radio],
              ['apk', 'APK', FolderGit2],
              ['guide', 'Guide', BookOpen],
              ['log', 'Log', History],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMobileTab(id);
                  if (id !== 'remote') setDesktopPanel(id);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#F47295]' : 'text-[#8A94A6] hover:text-[#D5DCE6]'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className="text-[11px] font-medium leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
