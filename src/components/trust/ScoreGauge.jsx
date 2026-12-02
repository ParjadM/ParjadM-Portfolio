import React from 'react';

const SIZE = 76;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Circular progress gauge showing normalized assessment scores with accessible text overlay. */
export function ScoreGauge({ score, maxScore, displayLabel, grade, accentHex = 'var(--contrast-accent)', size = 80 }) {
  const numericValid = typeof score === 'number' && typeof maxScore === 'number' && maxScore > 0;
  const ratio = numericValid ? Math.max(0, Math.min(1, score / maxScore)) : (score === 0 && maxScore === 0 ? 1 : 0.88);
  const dashOffset = CIRCUMFERENCE * (1 - ratio);
  const label = displayLabel || (numericValid ? `${score}/${maxScore}` : grade || 'Pass');
  const showSubGrade = Boolean(grade && (numericValid || (displayLabel && displayLabel !== grade && grade.length <= 12)));

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth={STROKE}
          className="opacity-15"
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke={accentHex}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center leading-tight">
        <span className={`${label.length > 7 ? 'text-[11px]' : 'text-xs'} font-bold text-white`}>{label}</span>
        {showSubGrade && (
          <span className="text-[10px] font-medium text-gray-300 truncate max-w-[54px]">{grade}</span>
        )}
      </div>
    </div>
  );
}
