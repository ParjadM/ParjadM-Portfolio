import React from 'react';

/** Horizontal metric bar for scores, performance indicators, and test coverage ratios. */
export function ScoreBar({ label, value, max = 100, suffix = '', displayValue, accentHex = 'var(--contrast-accent)' }) {
  const numeric = typeof value === 'number' && max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  const textValue = displayValue ?? `${value}${suffix}`;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-gray-200">{label}</span>
        <span className="font-semibold tabular-nums whitespace-nowrap shrink-0 text-white">{textValue}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={typeof value === 'number' ? value : numeric}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-2 w-full overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${numeric}%`, backgroundColor: accentHex }}
        />
      </div>
    </div>
  );
}
