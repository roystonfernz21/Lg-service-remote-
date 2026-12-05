import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Home,
  Lock,
  Power,
  ShieldAlert,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LG_KEYS, LgRemoteKey } from '../lib/lgCodes';

export type RemotePage = 'main' | 'extended';

interface RemoteHandsetProps {
  activeKeyId: string | null;
  irFlashing: boolean;
  safetyLock: boolean;
  onToggleSafetyLock: () => void;
  onPressKey: (key: LgRemoteKey) => void;
  onRunPin0413: () => void;
  isMacroRunning: boolean;
  lastKey: LgRemoteKey;
}

export const RemoteHandset: React.FC<RemoteHandsetProps> = ({
  activeKeyId,
  irFlashing,
  safetyLock,
  onToggleSafetyLock,
  onPressKey,
  onRunPin0413,
  isMacroRunning,
  lastKey,
}) => {
  const [page, setPage] = useState<RemotePage>('main');
  const [pendingDangerKey, setPendingDangerKey] = useState<LgRemoteKey | null>(null);

  const handleKeyTrigger = (key: LgRemoteKey) => {
    if (key.dangerous && safetyLock) {
      setPendingDangerKey(key);
      return;
    }
    setPendingDangerKey(null);
    onPressKey(key);
  };

  const confirmDangerKey = () => {
    if (!pendingDangerKey) return;
    const key = pendingDangerKey;
    setPendingDangerKey(null);
    onPressKey(key);
  };

  const renderKey = (
    keyId: string,
    opts?: {
      variant?: 'default' | 'power' | 'service' | 'danger' | 'numeric' | 'subtle';
      className?: string;
      children?: React.ReactNode;
    },
  ) => {
    const key = LG_KEYS[keyId];
    if (!key) return null;
    const isPressed = activeKeyId === key.id;
    const variant = opts?.variant ?? 'default';

    const variantStyles: Record<string, string> = {
      default: 'bg-[#252A34] hover:bg-[#2C323E] text-[#E6EBF2] border border-white/[0.06]',
      subtle: 'bg-[#1F242D] hover:bg-[#272D38] text-[#C4CCD8] border border-white/[0.05]',
      numeric: 'bg-[#232832] hover:bg-[#2B313D] text-[#F2F5F9] border border-white/[0.06] text-base font-semibold tabular-nums',
      power: 'bg-[#A50034] hover:bg-[#BE0942] text-white border border-[#E12D63]/40',
      service: 'bg-[#291E24] hover:bg-[#36242D] text-[#FFDCE5] border border-[#C81042]/45',
      danger: 'bg-[#2C2115] hover:bg-[#3A2A18] text-[#FDE0B5] border border-[#D97706]/45',
    };

    return (
      <button
        type="button"
        onClick={() => handleKeyTrigger(key)}
        data-pressed={isPressed ? 'true' : 'false'}
        title={`${key.label} — NEC 0x${key.command.toString(16).toUpperCase().padStart(2, '0')}`}
        aria-label={key.label}
        className={`key-cap relative min-h-[44px] rounded-xl px-2 flex items-center justify-center text-[11px] font-semibold tracking-wide select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E12D63] focus-visible:ring-offset-1 focus-visible:ring-offset-[#161920] whitespace-nowrap ${
          variantStyles[variant]
        } ${isPressed ? 'ring-2 ring-[#E12D63]/80 bg-[#363D4B]' : ''} ${opts?.className ?? ''}`}
      >
        {opts?.children ?? key.shortLabel ?? key.label}
      </button>
    );
  };

  return (
    <div className="w-full max-w-[384px] mx-auto">
      <div className="handset-chassis rounded-[28px] border border-white/[0.08] p-4 sm:p-5 select-none">
        {/* Top IR Emitter Window & Model Header */}
        <div className="flex items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Recessed physical IR emitter lens — only illuminates during actual transmission */}
            <div
              className="w-5 h-5 rounded-full bg-[#090B0E] border border-white/10 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <div
                className={`w-2.5 h-2.5 rounded-full transition-all duration-100 ${
                  irFlashing
                    ? 'bg-[#FF3366] shadow-[0_0_12px_3px_rgba(255,51,102,0.85)] scale-110'
                    : 'bg-[#2A141B]'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold tracking-wider text-[#E6EBF2] truncate">
                MKJ39170828
              </div>
              <div className="text-[11px] text-[#8A94A6] font-mono tabular-nums truncate">
                {lastKey.shortLabel} · 0x{lastKey.command.toString(16).toUpperCase().padStart(2, '0')}
              </div>
            </div>
          </div>

          {/* Segmented Page Switch */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#0E1116] border border-white/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => setPage('main')}
              className={`px-2.5 py-1.5 min-h-[32px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                page === 'main'
                  ? 'bg-[#262C37] text-white'
                  : 'text-[#8A94A6] hover:text-[#D5DCE6]'
              }`}
            >
              Main
            </button>
            <button
              type="button"
              onClick={() => setPage('extended')}
              className={`px-2.5 py-1.5 min-h-[32px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                page === 'extended'
                  ? 'bg-[#262C37] text-white'
                  : 'text-[#8A94A6] hover:text-[#D5DCE6]'
              }`}
            >
              Inputs
            </button>
          </div>
        </div>

        {/* Destructive Command Confirmation Drawer (inline inside handset, never modal spam) */}
        {pendingDangerKey && (
          <div className="mb-3.5 rounded-xl bg-[#271C10] border border-[#D97706]/50 p-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#FDE6C4]">
                  Confirm {pendingDangerKey.label}
                </p>
                <p className="text-[11px] text-[#D8B480] mt-0.5 leading-snug">
                  {pendingDangerKey.description}
                </p>
                <div className="flex items-center gap-2 mt-2.5">
                  <button
                    type="button"
                    onClick={confirmDangerKey}
                    className="px-3 py-1.5 min-h-[34px] rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-[11px] font-semibold whitespace-nowrap transition-colors"
                  >
                    Transmit Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDangerKey(null)}
                    className="px-3 py-1.5 min-h-[34px] rounded-lg bg-[#1A1E25] hover:bg-[#232833] text-[#C8D0DC] text-[11px] font-medium whitespace-nowrap transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {page === 'main' ? (
          <div className="space-y-3">
            {/* Row 1: Power & Top Controls */}
            <div className="grid grid-cols-4 gap-2">
              {renderKey('POWER', {
                variant: 'power',
                children: (
                  <span className="flex items-center gap-1">
                    <Power className="w-3.5 h-3.5" />
                    <span>PWR</span>
                  </span>
                ),
              })}
              {renderKey('P_ONLY', { variant: 'danger' })}
              {renderKey('INPUT', { variant: 'default' })}
              {renderKey('INFO', { variant: 'default' })}
            </div>

            {/* Row 2: Signature Factory Service Keys */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-1.5 px-0.5">
                <span className="text-[11px] font-medium text-[#8A94A6]">Factory Service</span>
                <button
                  type="button"
                  onClick={onToggleSafetyLock}
                  className="flex items-center gap-1 text-[11px] text-[#8A94A6] hover:text-[#E6EBF2] transition-colors py-0.5"
                  title="Guard IN-STOP and P-ONLY with a confirmation prompt"
                >
                  {safetyLock ? (
                    <>
                      <Lock className="w-3 h-3 text-[#F59E0B]" />
                      <span>Guard On</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3 h-3 text-[#8A94A6]" />
                      <span>Guard Off</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {renderKey('IN_START', { variant: 'service' })}
                {renderKey('EZ_ADJUST', { variant: 'service' })}
                {renderKey('IN_STOP', { variant: 'danger' })}
                {renderKey('EZ_MUTE', { variant: 'subtle' })}
              </div>
            </div>

            {/* Row 3: Picture / Sound / Ratio */}
            <div className="grid grid-cols-4 gap-2">
              {renderKey('PSM', { variant: 'subtle' })}
              {renderKey('SSM', { variant: 'subtle' })}
              {renderKey('ARC', { variant: 'subtle' })}
              {renderKey('EYE', { variant: 'subtle' })}
            </div>

            {/* Row 4: Navigation D-Pad + 4 Corner Controls */}
            <div className="rounded-2xl bg-[#11141A] border border-white/[0.05] p-3">
              <div className="grid grid-cols-3 gap-2 items-center">
                {renderKey('MENU', { variant: 'subtle' })}
                {renderKey('UP', {
                  variant: 'default',
                  children: <ChevronUp className="w-5 h-5" />,
                })}
                {renderKey('EXIT', { variant: 'subtle' })}

                {renderKey('LEFT', {
                  variant: 'default',
                  children: <ChevronLeft className="w-5 h-5" />,
                })}
                {renderKey('OK', {
                  variant: 'default',
                  className: 'rounded-full h-[52px] bg-[#2D3442] hover:bg-[#374051] text-white font-bold text-xs',
                })}
                {renderKey('RIGHT', {
                  variant: 'default',
                  children: <ChevronRight className="w-5 h-5" />,
                })}

                {renderKey('BACK', { variant: 'subtle' })}
                {renderKey('DOWN', {
                  variant: 'default',
                  children: <ChevronDown className="w-5 h-5" />,
                })}
                {renderKey('HOME', {
                  variant: 'subtle',
                  children: (
                    <span className="flex items-center gap-1">
                      <Home className="w-3.5 h-3.5" />
                      <span>HOME</span>
                    </span>
                  ),
                })}
              </div>
            </div>

            {/* Row 5: Volume & Channel Rockers + Center Audio/List */}
            <div className="grid grid-cols-3 gap-2.5 items-stretch">
              {/* Volume Rocker */}
              <div className="rounded-2xl bg-[#1B1F27] border border-white/[0.06] p-1 flex flex-col justify-between gap-1">
                {renderKey('VOL_UP', {
                  variant: 'default',
                  className: 'rounded-xl h-[46px]',
                  children: (
                    <span className="flex items-center gap-1">
                      <Volume2 className="w-3.5 h-3.5 text-[#9BA6B8]" />
                      <span>+</span>
                    </span>
                  ),
                })}
                <div className="text-center text-[10px] font-medium text-[#7D8798] py-0.5">
                  VOL
                </div>
                {renderKey('VOL_DOWN', {
                  variant: 'default',
                  className: 'rounded-xl h-[46px]',
                  children: <span>−</span>,
                })}
              </div>

              {/* Center Stack */}
              <div className="flex flex-col justify-between gap-2">
                {renderKey('MUTE', {
                  variant: 'subtle',
                  className: 'flex-1',
                  children: (
                    <span className="flex items-center gap-1">
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>MUTE</span>
                    </span>
                  ),
                })}
                {renderKey('LIST', { variant: 'subtle', className: 'flex-1' })}
                {renderKey('Q_VIEW', { variant: 'subtle', className: 'flex-1' })}
              </div>

              {/* Channel / Page Rocker */}
              <div className="rounded-2xl bg-[#1B1F27] border border-white/[0.06] p-1 flex flex-col justify-between gap-1">
                {renderKey('CH_UP', {
                  variant: 'default',
                  className: 'rounded-xl h-[46px]',
                  children: <ChevronUp className="w-4 h-4" />,
                })}
                <div className="text-center text-[10px] font-medium text-[#7D8798] py-0.5">
                  CH / PG
                </div>
                {renderKey('CH_DOWN', {
                  variant: 'default',
                  className: 'rounded-xl h-[46px]',
                  children: <ChevronDown className="w-4 h-4" />,
                })}
              </div>
            </div>

            {/* Row 6: Numeric Pad + 0413 Quick PIN Macro */}
            <div className="grid grid-cols-3 gap-2">
              {renderKey('NUM_1', { variant: 'numeric' })}
              {renderKey('NUM_2', { variant: 'numeric' })}
              {renderKey('NUM_3', { variant: 'numeric' })}
              {renderKey('NUM_4', { variant: 'numeric' })}
              {renderKey('NUM_5', { variant: 'numeric' })}
              {renderKey('NUM_6', { variant: 'numeric' })}
              {renderKey('NUM_7', { variant: 'numeric' })}
              {renderKey('NUM_8', { variant: 'numeric' })}
              {renderKey('NUM_9', { variant: 'numeric' })}

              <button
                type="button"
                onClick={onRunPin0413}
                disabled={isMacroRunning}
                title="Transmit standard LG Service Menu PIN (0-4-1-3)"
                className="key-cap min-h-[44px] rounded-xl px-2 bg-[#291E24] hover:bg-[#38252E] disabled:opacity-60 text-[#FFDCE5] border border-[#C81042]/40 text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E12D63]"
              >
                {isMacroRunning ? 'SENDING' : 'PIN 0413'}
              </button>
              {renderKey('NUM_0', { variant: 'numeric' })}
              {renderKey('FREEZE', { variant: 'subtle' })}
            </div>

            {/* Row 7: Teletext Color Keys */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {(['RED', 'GREEN', 'YELLOW', 'BLUE'] as const).map((colorId) => {
                const key = LG_KEYS[colorId];
                const isPressed = activeKeyId === key.id;
                const barColor: Record<typeof colorId, string> = {
                  RED: 'bg-[#DC2626]',
                  GREEN: 'bg-[#16A34A]',
                  YELLOW: 'bg-[#CA8A04]',
                  BLUE: 'bg-[#2563EB]',
                };
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => handleKeyTrigger(key)}
                    data-pressed={isPressed ? 'true' : 'false'}
                    aria-label={key.label}
                    className={`key-cap min-h-[44px] rounded-xl bg-[#20252F] hover:bg-[#282E3A] border border-white/[0.06] flex flex-col items-center justify-center gap-1.5 px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E12D63] ${
                      isPressed ? 'ring-2 ring-white/50' : ''
                    }`}
                  >
                    <span className={`w-7 h-1.5 rounded-full ${barColor[colorId]}`} aria-hidden="true" />
                    <span className="text-[10px] font-medium text-[#B8C1CE]">{key.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Extended / Discrete Inputs & Media Page */
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium text-[#8A94A6] mb-2 px-0.5">
                Discrete Power
              </div>
              <div className="grid grid-cols-2 gap-2">
                {renderKey('POWER_ON', { variant: 'default' })}
                {renderKey('POWER_OFF', { variant: 'power' })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[#8A94A6] mb-2 px-0.5">
                Direct Inputs
              </div>
              <div className="grid grid-cols-2 gap-2">
                {renderKey('HDMI_1', { variant: 'default' })}
                {renderKey('HDMI_2', { variant: 'default' })}
                {renderKey('HDMI_3', { variant: 'default' })}
                {renderKey('HDMI_4', { variant: 'default' })}
                {renderKey('AV', { variant: 'subtle' })}
                {renderKey('COMPONENT', { variant: 'subtle' })}
                {renderKey('USB', { variant: 'subtle' })}
                {renderKey('LIVE_TV', { variant: 'subtle' })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[#8A94A6] mb-2 px-0.5">
                Diagnostic &amp; Teletext
              </div>
              <div className="grid grid-cols-3 gap-2">
                {renderKey('PIP', { variant: 'service' })}
                {renderKey('FREEZE', { variant: 'service' })}
                {renderKey('MODE_3D', { variant: 'service' })}
                {renderKey('TEXT', { variant: 'subtle' })}
                {renderKey('T_OPT', { variant: 'subtle' })}
                {renderKey('SUBTITLE', { variant: 'subtle' })}
                {renderKey('AD', { variant: 'subtle' })}
                {renderKey('FAV', { variant: 'subtle' })}
                {renderKey('SLEEP', { variant: 'subtle' })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[#8A94A6] mb-2 px-0.5">
                Transport
              </div>
              <div className="grid grid-cols-3 gap-2">
                {renderKey('PLAY', { variant: 'default' })}
                {renderKey('PAUSE', { variant: 'default' })}
                {renderKey('STOP', { variant: 'default' })}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Chassis Engraving */}
        <div className="mt-4 pt-3 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-[#6E7889]">
          <span className="font-semibold tracking-wider text-[#9CA6B8]">LG SERVICE</span>
          <span className="font-mono tabular-nums">NEC · 38 kHz</span>
        </div>
      </div>
    </div>
  );
};
