/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ExternalLink } from 'lucide-react';
import { CustomExamDatesInput, RoadmapExamDatesConfig } from './types';

interface ExamCountdownPanelProps {
  examDates: RoadmapExamDatesConfig;
  customDates?: CustomExamDatesInput;
  seasonLabel: string;
  contentVersionLabel?: string;
}

interface CountdownEntry {
  id: string;
  label: string;
  subtitle: string;
  targetIso: string;
  endIso?: string;
  officialUrl?: string;
  isCustom?: boolean;
  isPending?: boolean;
}

interface Breakdown {
  passed: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function parseIstDateStart(iso: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const ms = Date.parse(`${iso}T09:00:00+05:30`);
  return Number.isFinite(ms) ? ms : null;
}

function formatReadable(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'TBA';
  const dt = new Date(`${iso}T00:00:00+05:30`);
  if (!Number.isFinite(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function computeBreakdown(targetMs: number, nowMs: number): Breakdown {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { passed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { passed: false, days, hours, minutes, seconds };
}

export function buildCountdownEntries(
  examDates: RoadmapExamDatesConfig,
  customDates?: CustomExamDatesInput,
  seasonLabel = '2027'
): CountdownEntry[] {
  const iatIso = customDates?.iatDate || examDates.iatDate;
  const jeeS1Iso = customDates?.jeeMainS1 || examDates.jeeMainS1Start;
  const jeeS2Iso = customDates?.jeeMainS2 || examDates.jeeMainS2Start;
  const jeeAdvIso = customDates?.jeeAdvDate || examDates.jeeAdvDate;

  return [
    {
      id: 'iat',
      label: `IAT ${seasonLabel}`,
      subtitle: 'IISER Aptitude Test',
      targetIso: iatIso,
      officialUrl: examDates.officialLinks?.iat,
      isCustom: Boolean(customDates?.iatDate),
      isPending: examDates.iatSyllabusPending,
    },
    {
      id: 'jee-s1',
      label: `JEE Main Session 1`,
      subtitle: 'NTA Engineering & Science Entrance',
      targetIso: jeeS1Iso,
      endIso: customDates?.jeeMainS1 ? undefined : examDates.jeeMainS1End,
      officialUrl: examDates.officialLinks?.jeeMain,
      isCustom: Boolean(customDates?.jeeMainS1),
      isPending: examDates.jeeMainSyllabusPending,
    },
    {
      id: 'jee-s2',
      label: `JEE Main Session 2`,
      subtitle: 'Second Attempt Window',
      targetIso: jeeS2Iso,
      endIso: customDates?.jeeMainS2 ? undefined : examDates.jeeMainS2End,
      officialUrl: examDates.officialLinks?.jeeMain,
      isCustom: Boolean(customDates?.jeeMainS2),
      isPending: examDates.jeeMainSyllabusPending,
    },
    {
      id: 'jee-adv',
      label: `JEE Advanced ${seasonLabel}`,
      subtitle: examDates.jeeAdvOrganizer || 'Organizing IIT',
      targetIso: jeeAdvIso,
      officialUrl: examDates.officialLinks?.jeeAdv,
      isCustom: Boolean(customDates?.jeeAdvDate),
      isPending: examDates.jeeAdvSyllabusPending,
    },
  ].filter((entry) => Boolean(parseIstDateStart(entry.targetIso)));
}

export const ExamCountdownStrip: React.FC<ExamCountdownPanelProps> = ({
  examDates,
  customDates,
  seasonLabel,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const entries = useMemo(
    () => buildCountdownEntries(examDates, customDates, seasonLabel),
    [examDates, customDates, seasonLabel]
  );

  if (entries.length === 0) return null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {entries.map((entry) => {
        const ms = parseIstDateStart(entry.targetIso);
        if (!ms) return null;
        const b = computeBreakdown(ms, nowMs);
        return (
          <div
            key={entry.id}
            className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3.5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)]"
          >
            <p className="text-[12px] font-semibold text-[#475569] truncate">
              {entry.label}
            </p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl font-bold tracking-tight text-[#0F171E]">
                {b.passed ? 'Live' : b.days}
              </span>
              {!b.passed && (
                <span className="text-xs font-medium text-[#64748B]">days left</span>
              )}
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#64748B] truncate">
              {formatReadable(entry.targetIso)}
              {entry.isCustom ? ' · Custom' : ''}
            </p>
          </div>
        );
      })}
    </div>
  );
};

export const ExamCountdownPanel: React.FC<ExamCountdownPanelProps> = ({
  examDates,
  customDates,
  seasonLabel,
  contentVersionLabel,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const entries = useMemo(
    () => buildCountdownEntries(examDates, customDates, seasonLabel),
    [examDates, customDates, seasonLabel]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-[0_12px_32px_-20px_rgba(15,23,42,0.14)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Exam Countdown · IST (UTC+5:30)</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#0F171E] [text-wrap:balance]">
              Live Countdown to IAT &amp; JEE {seasonLabel}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              Track remaining time until each major exam window. Verify all final dates and syllabus updates directly with official conducting authorities.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {entries.map((entry) => {
          const ms = parseIstDateStart(entry.targetIso);
          if (!ms) return null;
          const b = computeBreakdown(ms, nowMs);
          const isIat = entry.id === 'iat';

          return (
            <div
              key={entry.id}
              className={`bg-white rounded-2xl p-6 shadow-[0_12px_30px_-20px_rgba(15,23,42,0.16)] border ${
                isIat ? 'border-blue-200 ring-1 ring-blue-100' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">
                    {entry.subtitle}
                    {entry.isCustom ? ' · Custom date' : ''}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#0F171E] mt-0.5">
                    {entry.label}
                  </h2>
                </div>
                {entry.officialUrl && (
                  <a
                    href={entry.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] shrink-0 whitespace-nowrap"
                  >
                    <span>Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              {b.passed ? (
                <div className="mt-5 py-4 px-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm font-semibold text-[#334155]">
                  Date reached or exam window underway ({formatReadable(entry.targetIso)}).
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-4 gap-2.5 text-center">
                  {[
                    { value: b.days, unit: 'Days' },
                    { value: b.hours, unit: 'Hours' },
                    { value: b.minutes, unit: 'Min' },
                    { value: b.seconds, unit: 'Sec' },
                  ].map((part) => (
                    <div
                      key={part.unit}
                      className={`rounded-xl py-3 px-2 border ${
                        isIat
                          ? 'bg-blue-50/70 border-blue-100'
                          : 'bg-slate-50 border-slate-200/70'
                      }`}
                    >
                      <div className="font-mono tabular-nums text-2xl sm:text-[26px] font-bold text-[#0F171E] leading-none">
                        {String(part.value).padStart(2, '0')}
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium text-[#64748B]">
                        {part.unit}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                  Target: <strong className="text-[#0F171E] font-semibold">{formatReadable(entry.targetIso)}</strong>
                  {entry.endIso ? ` – ${formatReadable(entry.endIso)}` : ''}
                </span>
                {entry.isPending && <span>Syllabus notification pending · verify officially</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Additional Admin-Synced Cycle Windows & Notes */}
      {(examDates.defaultBoardStart ||
        examDates.mockSprintDays ||
        examDates.jeeMainS2RegistrationClosedNote) && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_10px_26px_-20px_rgba(15,23,42,0.14)] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {typeof examDates.mockSprintDays === 'number' && examDates.mockSprintDays > 0 && (
            <div>
              <p className="font-medium text-[#64748B]">IAT Mock Sprint Window</p>
              <p className="mt-1 font-semibold text-[#0F171E] font-mono tabular-nums">
                Final {examDates.mockSprintDays} days before IAT
              </p>
            </div>
          )}
          {examDates.defaultBoardStart && examDates.defaultBoardEnd && (
            <div>
              <p className="font-medium text-[#64748B]">Default Class 12 Board Window</p>
              <p className="mt-1 font-semibold text-[#0F171E]">
                {formatReadable(examDates.defaultBoardStart)} – {formatReadable(examDates.defaultBoardEnd)}
              </p>
            </div>
          )}
          {examDates.jeeMainS2RegistrationClosedNote && (
            <div>
              <p className="font-medium text-[#64748B]">JEE Main Session 2 Note</p>
              <p className="mt-1 font-medium text-[#334155] leading-snug">
                {examDates.jeeMainS2RegistrationClosedNote}
              </p>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-[#64748B] px-1">
        Synced live from Roadmap Admin settings ({contentVersionLabel || `Season ${seasonLabel}`}). Custom dates entered during your questionnaire override defaults for your view only.
      </p>
    </div>
  );
};
