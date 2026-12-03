import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import type { DigitalTwinTimelinePoint } from '../shared/engine.ts';
import type { SkillGapItem } from '../shared/types.ts';

export function ProgressRing({
  percent,
  size = 112,
  strokeWidth = 9,
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped} percent`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--cb-border)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--cb-primary)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-num text-xl font-semibold text-[#1F2A22] dark:text-[#F8F5EE]">
          {clamped}%
        </span>
      </div>
    </div>
  );
}

export interface BarDatum {
  label: string;
  plannedMinutes: number;
  completedMinutes: number;
  taskTitles?: string[];
}

export function WeeklyLearningChart({ data }: { data: BarDatum[] }) {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const maxVal = Math.max(60, ...data.map((d) => Math.max(d.plannedMinutes, d.completedMinutes)));
  const activeDay = data[selectedIdx] ?? data[0];

  return (
    <div className="space-y-3" role="region" aria-label="Interactive weekly learning effort chart">
      <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 border-b border-[var(--cb-border)]">
        {data.map((d, idx) => {
          const plannedH = Math.round((d.plannedMinutes / maxVal) * 100);
          const completedH = Math.round((d.completedMinutes / maxVal) * 100);
          const isSelected = idx === selectedIdx;

          return (
            <button
              key={d.label}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              aria-label={`${d.label}: ${d.completedMinutes} of ${d.plannedMinutes} minutes completed`}
              className={`group flex flex-col items-center justify-end h-full gap-1.5 rounded-t-md px-1 transition-colors cursor-pointer ${
                isSelected ? 'bg-[#E7F1E8]/70 dark:bg-[#262626]' : 'hover:bg-[#E7F1E8]/35 dark:hover:bg-[#262626]/50'
              }`}
            >
              <div className="w-full max-w-[34px] h-full flex items-end justify-center gap-1 pb-1">
                <div
                  className="w-2.5 rounded-t bg-[#E7F1E8] dark:bg-[#343434] border border-[var(--cb-border)] transition-all"
                  style={{ height: `${Math.max(4, plannedH)}%` }}
                />
                <div
                  className="w-2.5 rounded-t bg-[#2F6B4F] dark:bg-[#D4AF37] transition-all"
                  style={{ height: `${Math.max(d.completedMinutes > 0 ? 8 : 0, completedH)}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-2 text-center">
        {data.map((d, idx) => (
          <button
            key={d.label}
            type="button"
            onClick={() => setSelectedIdx(idx)}
            className={`text-xs font-mono-num cursor-pointer ${
              idx === selectedIdx
                ? 'font-semibold text-[#2F6B4F] dark:text-[#D4AF37]'
                : 'text-[#526257] dark:text-[#B8B09C]'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {/* Interactive Day Inspector */}
      {activeDay && (
        <div className="p-3 rounded-lg bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold">{activeDay.label}:</span>{' '}
            <span className="font-mono-num">
              {activeDay.completedMinutes}m completed / {activeDay.plannedMinutes}m planned
            </span>
          </div>
          <span className="text-[#526257] dark:text-[#B8B09C] truncate max-w-xs">
            {activeDay.taskTitles && activeDay.taskTitles.length > 0
              ? activeDay.taskTitles.join(', ')
              : 'Rest or buffer day'}
          </span>
        </div>
      )}

      <div className="flex items-center gap-6 text-xs text-[#526257] dark:text-[#B8B09C]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-sm bg-[#E7F1E8] dark:bg-[#343434] border border-[var(--cb-border)]" />
          Planned minutes
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-sm bg-[#2F6B4F] dark:bg-[#D4AF37]" />
          Completed minutes
        </span>
      </div>
    </div>
  );
}

export function SkillCoverageChart({ items }: { items: SkillGapItem[] }) {
  return (
    <div className="space-y-3" role="region" aria-label="Skill DNA weighted coverage breakdown">
      {items.slice(0, 6).map((item) => {
        const pct =
          item.weightedPointsMax > 0
            ? Math.round((item.weightedPointsEarned / item.weightedPointsMax) * 100)
            : 0;
        return (
          <div key={item.requirement.skillId} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium truncate">{item.requirement.name}</span>
              <span className="font-mono-num text-[#526257] dark:text-[#B8B09C] shrink-0">
                {item.weightedPointsEarned}/{item.weightedPointsMax} pts ({pct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#FFFDF6] dark:bg-[#262626] border border-[var(--cb-border)] overflow-hidden">
              <div
                className="h-full bg-[#2F6B4F] dark:bg-[#D4AF37] transition-all duration-300"
                style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DigitalTwinTrajectoryChart({
  points,
  labelA,
  labelB,
}: {
  points: DigitalTwinTimelinePoint[];
  labelA: string;
  labelB: string;
}) {
  if (points.length < 2) return null;
  const width = 520;
  const height = 180;
  const padX = 36;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const maxWeek = Math.max(1, points[points.length - 1].week);

  const toX = (wk: number) => padX + (wk / maxWeek) * innerW;
  const toY = (pct: number) => padY + innerH - (pct / 100) * innerH;

  const pathA = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.week).toFixed(1)} ${toY(p.trackAReadiness).toFixed(1)}`)
    .join(' ');
  const pathB = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.week).toFixed(1)} ${toY(p.trackBReadiness).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-3" role="region" aria-label="Digital twin weekly readiness trajectory">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        {[0, 50, 100].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="var(--cb-border)"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[#526257] dark:fill-[#B8B09C] text-[10px] font-mono-num"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        <path
          d={pathA}
          fill="none"
          stroke="var(--cb-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d={pathB}
          fill="none"
          stroke="var(--cb-secondary)"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          strokeLinecap="round"
        />

        {points.map((p) => (
          <g key={p.week}>
            <circle cx={toX(p.week)} cy={toY(p.trackAReadiness)} r="3.5" fill="var(--cb-primary)" />
            <circle cx={toX(p.week)} cy={toY(p.trackBReadiness)} r="3.5" fill="var(--cb-secondary)" />
            <text
              x={toX(p.week)}
              y={height - 2}
              textAnchor="middle"
              className="fill-[#526257] dark:fill-[#B8B09C] text-[10px] font-mono-num"
            >
              W{p.week}
            </text>
          </g>
        ))}
      </svg>

      <div className="flex flex-wrap items-center gap-6 text-xs text-[#526257] dark:text-[#B8B09C]">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-4 h-0.5 bg-[#2F6B4F] dark:bg-[#D4AF37]" />
          {labelA}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-4 h-0.5 border-t-2 border-dashed border-[#5D8A72] dark:border-[#F3D27A]" />
          {labelB}
        </span>
      </div>
    </div>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F7F2E7] dark:bg-[#1B1B1B] border border-[var(--cb-border)] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="w-8 h-8 text-[#2F6B4F] dark:text-[#D4AF37] mb-2" />
        <p className="text-sm font-medium text-[#1F2A22] dark:text-[#F8F5EE]">
          {fallbackTitle || alt}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
