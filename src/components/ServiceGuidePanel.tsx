import React from 'react';
import { AlertTriangle, BookOpen, Keyboard } from 'lucide-react';

export const ServiceGuidePanel: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* PIN Reference */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="w-4 h-4 text-[#E12D63]" />
          <h2 className="text-base font-semibold text-[#F1F4F8]">LG Service Menu Passcodes</h2>
        </div>
        <p className="text-xs text-[#9BA6B8] leading-relaxed mb-4">
          When you press <span className="font-mono text-[#EAEFF5]">IN-START</span> or{' '}
          <span className="font-mono text-[#EAEFF5]">ADJ (EZ-ADJUST)</span>, the TV displays a
          4-digit password prompt. Enter the matching PIN on the handset keypad or tap{' '}
          <span className="font-mono text-[#EAEFF5]">PIN 0413</span>.
        </p>

        <div className="divide-y divide-white/[0.06] text-xs">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#D6DCE5] font-medium">WebOS 2.0 – 25 (OLED / QNED / UHD)</span>
            <span className="font-mono font-semibold text-[#F47295] tabular-nums">0413</span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#D6DCE5] font-medium">Legacy NetCast &amp; 2013–2015 models</span>
            <span className="font-mono font-semibold text-[#E6EBF2] tabular-nums">0000</span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#D6DCE5] font-medium">Select EU / Regional Hotel firmware</span>
            <span className="font-mono font-semibold text-[#E6EBF2] tabular-nums">8741 · 8743</span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-[#D6DCE5] font-medium">Older LCD / Plasma chassis</span>
            <span className="font-mono font-semibold text-[#E6EBF2] tabular-nums">7777 · 8878</span>
          </div>
        </div>
      </section>

      {/* Core Service Keys Explained */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5 space-y-4">
        <h2 className="text-base font-semibold text-[#F1F4F8]">Core Service Functions</h2>

        <div className="space-y-3.5 text-xs leading-relaxed">
          <div className="pb-3.5 border-b border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#F1F4F8]">IN-START</span>
              <span className="font-mono text-[#9BA6B8] tabular-nums">NEC 0xFB · 04 FB FB 04</span>
            </div>
            <p className="text-[#9BA6B8]">
              Opens the primary factory diagnostics menu. Technicians inspect{' '}
              <span className="text-[#E6EBF2]">UTT</span> (Usage Time Total in hours), OLED
              Compensation counts (OffRS / JB), panel module revision, and OLED TPC / GSR settings.
            </p>
          </div>

          <div className="pb-3.5 border-b border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#F1F4F8]">EZ-ADJUST (ADJ)</span>
              <span className="font-mono text-[#9BA6B8] tabular-nums">NEC 0xFF · 04 FB FF 00</span>
            </div>
            <p className="text-[#9BA6B8]">
              Opens factory calibration and configuration tables including Tool Options, Area Code,
              White Balance, ADC Calibration, and Sub-Brightness offsets. Always photograph original
              values before editing.
            </p>
          </div>

          <div className="pb-3.5 border-b border-white/[0.06]">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#FDE6C4]">P-ONLY (Power Only)</span>
              <span className="font-mono text-[#D8B480] tabular-nums">NEC 0xFE · 04 FB FE 01</span>
            </div>
            <p className="text-[#9BA6B8]">
              Switches the display into factory power-only burn-in test screens (solid R/G/B/White
              fields). Press <span className="font-mono text-[#E6EBF2]">EXIT</span> to leave if
              triggered unintentionally.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#FDE6C4]">IN-STOP (Factory Wipe)</span>
              <span className="font-mono text-[#D8B480] tabular-nums">NEC 0xFA · 04 FB FA 05</span>
            </div>
            <p className="text-[#9BA6B8]">
              Performs a full factory NVRAM reset, erases all user calibrations and installed apps,
              and resets UTT hours. Keep <span className="text-[#FDE6C4]">Guard On</span> enabled
              on the handset unless deliberately servicing a replacement mainboard.
            </p>
          </div>
        </div>
      </section>

      {/* Safety Notice */}
      <section className="rounded-2xl bg-[#1F1810] border border-[#D97706]/35 p-4 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#DFC49C] leading-relaxed">
          Changing <span className="font-semibold text-[#FFF0D6]">Tool Options</span>,{' '}
          <span className="font-semibold text-[#FFF0D6]">EDID</span>, or{' '}
          <span className="font-semibold text-[#FFF0D6]">Panel Type</span> inside EZ-ADJUST can
          disable HDMI ports or cause a black screen. Use <span className="font-mono">EXIT</span> to
          close service menus cleanly.
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
        <div className="flex items-center gap-2 mb-3">
          <Keyboard className="w-4 h-4 text-[#8A94A6]" />
          <h2 className="text-base font-semibold text-[#F1F4F8]">Desktop Keyboard Shortcuts</h2>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
          {[
            ['Arrows', 'D-Pad Navigation'],
            ['Enter', 'OK / Confirm'],
            ['Backspace', 'Back'],
            ['Esc', 'Exit Menu'],
            ['0 – 9', 'Numeric Keypad'],
            ['+ / −', 'Volume Up / Down'],
            ['M', 'Mute Toggle'],
            ['I', 'Signal Info'],
          ].map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between gap-2 py-1">
              <span className="text-[#9BA6B8]">{desc}</span>
              <span className="font-mono text-[#E6EBF2]">{keys}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
