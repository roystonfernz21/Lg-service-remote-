import React, { useMemo } from 'react';
import { NecFrameInfo } from '../lib/lgCodes';

interface WaveformVisualizerProps {
  frame: NecFrameInfo;
  keyLabel: string;
}

/**
 * Renders the exact NEC 38 kHz pulse-distance modulated timing train
 * (9ms AGC leader, 4.5ms space, 32-bit LSB address/command, stop burst).
 */
export const WaveformVisualizer: React.FC<WaveformVisualizerProps> = ({ frame, keyLabel }) => {
  const { pathData, totalMs, bitRegions } = useMemo(() => {
    // Active timings excluding the long 40ms trailing idle gap
    const active = frame.timingsUs.slice(0, -1);
    const totalUs = active.reduce((sum, v) => sum + v, 0);
    const width = 640;
    const highY = 14;
    const lowY = 58;

    let x = 0;
    const parts: string[] = [`M 0 ${lowY}`];

    for (let i = 0; i < active.length; i++) {
      const dur = active[i];
      const w = (dur / totalUs) * width;
      const isMark = i % 2 === 0;
      const y = isMark ? highY : lowY;
      parts.push(`L ${x.toFixed(1)} ${y}`);
      x += w;
      parts.push(`L ${x.toFixed(1)} ${y}`);
    }
    parts.push(`L ${width} ${lowY}`);

    // Compute approximate x-offsets for 4 byte boundaries after the 13.5ms leader
    const leaderEnd = (13500 / totalUs) * width;
    const regions: { label: string; xStart: number; xEnd: number }[] = [
      { label: 'AGC', xStart: 0, xEnd: leaderEnd },
    ];

    let cursorUs = 13500;
    const byteNames = [
      `ADDR ${frame.lgRawFrame.split(' ')[0]}`,
      `~ADDR ${frame.lgRawFrame.split(' ')[1]}`,
      `CMD ${frame.lgRawFrame.split(' ')[2]}`,
      `~CMD ${frame.lgRawFrame.split(' ')[3]}`,
    ];

    for (let b = 0; b < 4; b++) {
      const startUs = cursorUs;
      for (let bit = 0; bit < 8; bit++) {
        const bitIdx = b * 8 + bit;
        cursorUs += 563 + (frame.bitsLsb[bitIdx] === 1 ? 1688 : 563);
      }
      regions.push({
        label: byteNames[b],
        xStart: (startUs / totalUs) * width,
        xEnd: (cursorUs / totalUs) * width,
      });
    }

    return {
      pathData: parts.join(' '),
      totalMs: (totalUs / 1000).toFixed(1),
      bitRegions: regions,
    };
  }, [frame]);

  return (
    <div className="rounded-xl bg-[#0B0D11] border border-white/[0.06] p-3.5">
      <div className="flex items-center justify-between gap-2 mb-2.5 text-xs">
        <span className="font-medium text-[#D6DCE5] truncate">
          NEC Pulse Train · {keyLabel}
        </span>
        <span className="font-mono text-[11px] text-[#8A94A6] tabular-nums whitespace-nowrap shrink-0">
          {totalMs} ms · 38.0 kHz
        </span>
      </div>

      <svg
        viewBox="0 0 640 82"
        className="w-full h-[84px] block"
        role="img"
        aria-label={`NEC infrared timing diagram for ${keyLabel}`}
      >
        {/* Subtle horizontal reference rails */}
        <line x1="0" y1="14" x2="640" y2="14" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        <line x1="0" y1="58" x2="640" y2="58" stroke="rgba(255,255,255,0.08)" />

        {/* Segment dividers & labels */}
        {bitRegions.map((reg, idx) => (
          <g key={reg.label}>
            {idx > 0 && (
              <line
                x1={reg.xStart}
                y1="6"
                x2={reg.xStart}
                y2="66"
                stroke="rgba(255,255,255,0.1)"
                strokeDasharray="2 3"
              />
            )}
            <text
              x={(reg.xStart + reg.xEnd) / 2}
              y="77"
              textAnchor="middle"
              fill={idx === 3 ? '#F47295' : '#7D8798'}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {reg.label}
            </text>
          </g>
        ))}

        {/* NEC pulse envelope */}
        <path
          d={pathData}
          fill="none"
          stroke="#E12D63"
          strokeWidth="1.75"
          strokeLinejoin="miter"
        />
      </svg>
    </div>
  );
};
