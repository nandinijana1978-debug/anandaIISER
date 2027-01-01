/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';

export type PomodoroModeId = 'focus25' | 'deep50' | 'short5' | 'long15';

export interface PomodoroPreset {
  id: PomodoroModeId;
  label: string;
  durationSec: number;
  kind: 'focus' | 'break';
  description: string;
}

export const POMODORO_PRESETS: PomodoroPreset[] = [
  {
    id: 'focus25',
    label: 'Focus 25m',
    durationSec: 25 * 60,
    kind: 'focus',
    description: 'Classic sprint for problem sets or revision',
  },
  {
    id: 'deep50',
    label: 'Deep Work 50m',
    durationSec: 50 * 60,
    kind: 'focus',
    description: 'Extended block for hard chapters or mock analysis',
  },
  {
    id: 'short5',
    label: 'Short Break 5m',
    durationSec: 5 * 60,
    kind: 'break',
    description: 'Stand up, stretch, and hydrate before next sprint',
  },
  {
    id: 'long15',
    label: 'Long Break 15m',
    durationSec: 15 * 60,
    kind: 'break',
    description: 'Full mental reset after completing a study cycle',
  },
];

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18); // A5
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.85);
  } catch {
    // Ignore audio context blocks
  }
}

interface PomodoroTimerPanelProps {
  mode: PomodoroModeId;
  remainingSec: number;
  running: boolean;
  completedToday: number;
  soundEnabled: boolean;
  onSelectMode: (mode: PomodoroModeId) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSkipNext: () => void;
  onToggleSound: () => void;
}

export const PomodoroTimerPanel: React.FC<PomodoroTimerPanelProps> = ({
  mode,
  remainingSec,
  running,
  completedToday,
  soundEnabled,
  onSelectMode,
  onToggleRun,
  onReset,
  onSkipNext,
  onToggleSound,
}) => {
  const preset =
    POMODORO_PRESETS.find((p) => p.id === mode) ?? POMODORO_PRESETS[0];
  const progress = Math.min(
    1,
    Math.max(0, 1 - remainingSec / Math.max(1, preset.durationSec))
  );

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const isBreak = preset.kind === 'break';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <Timer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Focus Timer (Pomodoro) · Keeps Running Across Tabs</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F171E] [text-wrap:balance]">
              Focused Study Session
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {preset.description}
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute completion chime' : 'Unmute completion chime'}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 shrink-0 text-[#64748B]" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'Chime On' : 'Muted'}</span>
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-6 flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl w-fit max-w-full">
          {POMODORO_PRESETS.map((item) => {
            const active = item.id === mode;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMode(item.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0F171E] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F171E]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Clock Ring */}
        <div className="mt-8 flex flex-col items-center">
          <div className="relative w-[240px] h-[240px] flex items-center justify-center">
            <svg
              viewBox="0 0 240 240"
              className="w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="12"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                stroke={isBreak ? '#059669' : '#2563EB'}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                {running ? (isBreak ? 'On Break' : 'Focusing') : 'Ready'}
              </span>
              <span className="font-mono tabular-nums text-5xl font-bold text-[#0F171E] tracking-tight mt-1">
                {formatClock(remainingSec)}
              </span>
              <span className="text-xs text-[#64748B] mt-2">
                {preset.label}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onToggleRun}
              className={`inline-flex items-center justify-center gap-2 min-w-[148px] min-h-[48px] px-7 py-3 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer shadow-sm ${
                isBreak
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#0F171E] hover:bg-[#1E293B]'
              }`}
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{remainingSec < preset.durationSec ? 'Resume' : 'Start Focus'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-[#0F171E] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onSkipNext}
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-sm font-semibold text-[#334155] transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isBreak ? 'Next Focus' : 'Take Break'}</span>
            </button>
          </div>
        </div>

        {/* Daily Stats */}
        <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-sm">
          <div>
            <span className="text-[#64748B]">Focus sessions completed today: </span>
            <strong className="font-mono tabular-nums font-bold text-[#0F171E]">
              {completedToday}
            </strong>
          </div>
          <span className="text-xs text-[#64748B]">
            Saved automatically on this device
          </span>
        </div>
      </div>
    </div>
  );
};
