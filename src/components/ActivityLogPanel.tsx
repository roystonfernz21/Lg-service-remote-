import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { LG_KEYS, LgRemoteKey } from '../lib/lgCodes';
import { OutputTransport } from './SignalLabPanel';

export interface SignalLogEntry {
  id: string;
  timestamp: string;
  keyId: string;
  label: string;
  commandHex: string;
  nec32Msb: string;
  transport: OutputTransport;
  note: string;
}

interface ActivityLogPanelProps {
  entries: SignalLogEntry[];
  onReplayKey: (key: LgRemoteKey) => void;
  onClear: () => void;
}

const TRANSPORT_LABELS: Record<OutputTransport, string> = {
  'native-ir': 'Android IR',
  'audio-ir': 'Audio-IR',
  'webos-lan': 'WebOS LAN',
  inspector: 'Inspector',
};

export const ActivityLogPanel: React.FC<ActivityLogPanelProps> = ({
  entries,
  onReplayKey,
  onClear,
}) => {
  return (
    <section className="rounded-2xl bg-[#14171D] border border-white/[0.07] p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#F1F4F8]">Transmission Log</h2>
          <p className="text-xs text-[#8A94A6] mt-0.5 tabular-nums">
            {entries.length} {entries.length === 1 ? 'command' : 'commands'} recorded this session
          </p>
        </div>

        <button
          type="button"
          onClick={onClear}
          disabled={entries.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#1D212A] hover:bg-[#252B36] disabled:opacity-40 text-xs font-medium text-[#D2D9E3] border border-white/[0.06] whitespace-nowrap transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="py-12 text-center border-t border-white/[0.06]">
          <p className="text-sm font-medium text-[#C8D0DC]">No signals transmitted yet</p>
          <p className="text-xs text-[#7D8798] mt-1">
            Press any button on the MKJ39170828 handset to record its NEC frame here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.05] border-t border-white/[0.06]">
          {entries.map((entry) => {
            const key = LG_KEYS[entry.keyId];
            return (
              <div
                key={entry.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-[#F1F4F8] truncate">{entry.label}</span>
                    <span className="text-[#596273]" aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-[#F47295] tabular-nums">
                      {entry.commandHex}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#8A94A6] mt-0.5 font-mono tabular-nums">
                    <span>{entry.timestamp}</span>
                    <span aria-hidden="true">·</span>
                    <span>{TRANSPORT_LABELS[entry.transport]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{entry.note}</span>
                  </div>
                </div>

                {key && (
                  <button
                    type="button"
                    onClick={() => onReplayKey(key)}
                    title={`Replay ${key.label}`}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg bg-[#1F242D] hover:bg-[#29303C] text-xs font-medium text-[#E6EBF2] border border-white/[0.06] whitespace-nowrap shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#9BA6B8]" />
                    <span>Replay</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
