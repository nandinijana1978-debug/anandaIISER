/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  Download,
  Layers,
  Printer,
  Sparkles,
} from 'lucide-react';
import { fmtH, formatReadableDate } from './engine';
import { RoadmapOutputModel, SubjectKey } from './types';

interface RoadmapA4SheetProps {
  model: RoadmapOutputModel;
  studentName?: string;
  studentEmail?: string;
  onPrint?: () => void;
  onDownloadPdf?: () => void;
  pdfGenerating?: boolean;
  pdfError?: string | null;
  showPrintButton?: boolean;
}

const SUBJECT_STYLES: Record<
  SubjectKey,
  { pill: string; barBg: string; border: string; headerBg: string; text: string }
> = {
  physics: {
    pill: 'bg-blue-50 text-blue-900 border-blue-200',
    barBg: 'bg-blue-600',
    border: 'border-blue-200',
    headerBg: 'bg-blue-50/80',
    text: 'text-blue-900',
  },
  chemistry: {
    pill: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    barBg: 'bg-emerald-600',
    border: 'border-emerald-200',
    headerBg: 'bg-emerald-50/80',
    text: 'text-emerald-900',
  },
  maths: {
    pill: 'bg-violet-50 text-violet-900 border-violet-200',
    barBg: 'bg-violet-600',
    border: 'border-violet-200',
    headerBg: 'bg-violet-50/80',
    text: 'text-violet-900',
  },
  biology: {
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
    barBg: 'bg-amber-600',
    border: 'border-amber-200',
    headerBg: 'bg-amber-50/80',
    text: 'text-amber-900',
  },
};

export const RoadmapA4Sheet: React.FC<RoadmapA4SheetProps> = ({
  model,
  studentName,
  studentEmail,
  onPrint,
  onDownloadPdf,
  pdfGenerating = false,
  pdfError = null,
  showPrintButton = false,
}) => {
  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  const maxRampHours = Math.max(
    10,
    model.studyHourRamp.targetDailyHours,
    ...model.studyHourRamp.rampSteps.map((s) => s.hoursPerDay)
  );

  const pointPins = model.timelineMilestones.filter(
    (m) => m.kind !== 'board' && m.kind !== 'mock_phase'
  );
  const spanBands = model.timelineMilestones.filter(
    (m) => m.kind === 'board' || m.kind === 'mock_phase'
  );

  return (
    <div className="roadmap-a4-print-root flex flex-col items-center w-full gap-4">
      {showPrintButton && (
        <div className="roadmap-no-print w-full max-w-[794px] flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white rounded-xl border border-zinc-200 shadow-xs text-xs text-zinc-600">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-900">A4 Document Preview</span>
            <span className="text-zinc-400">·</span>
            <span className="font-mono">Ref {model.referenceId}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onDownloadPdf && (
              <button
                type="button"
                disabled={pdfGenerating}
                onClick={onDownloadPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs border border-zinc-300 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>
      )}

      {showPrintButton && pdfError && (
        <div
          role="alert"
          className="roadmap-no-print w-full max-w-[794px] rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{pdfError}</span>
        </div>
      )}

      <article className="roadmap-a4-sheet w-full max-w-[794px] mx-auto bg-white text-zinc-950 border border-zinc-300 shadow-md rounded-none sm:rounded-md px-5 py-6 sm:px-9 sm:py-8 font-sans leading-relaxed select-text">
        {/* =============================================================== */}
        {/* COMPACT TOP SUMMARY CARD                                        */}
        {/* =============================================================== */}
        <header className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b-2 border-zinc-900 pb-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-bold tracking-wider uppercase">
                  {model.trackBadgeLabel}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  IATX Study Roadmap v{model.engineVersion}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950">
                IAT {model.seasonLabel} Study Roadmap
              </h1>
              <p className="text-xs font-semibold text-zinc-700 mt-0.5">{model.trackTitle}</p>
            </div>

            <div className="sm:text-right text-xs text-zinc-700 space-y-0.5 shrink-0">
              {studentName && <div className="font-bold text-zinc-950">{studentName}</div>}
              {studentEmail && <div className="text-[11px] text-zinc-500 break-all">{studentEmail}</div>}
              <div className="font-mono font-bold text-zinc-900">
                {formatReadableDate(model.startDate)} – {formatReadableDate(model.endDate)}
              </div>
              <div className="text-[11px] text-zinc-500 font-mono">
                {model.totalWeeks} Weeks · Ref {model.referenceId}
              </div>
            </div>
          </div>

          {/* Structured Top Summary Grid */}
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-zinc-500">Daily Target</div>
              <div className="font-black text-zinc-950 tabular-nums mt-0.5">
                {fmtH(model.weeklySummary.currentDailyHours)} →{' '}
                {model.weeklySummary.targetDailyCapHours === 11
                  ? '11h (Intensive)'
                  : `${fmtH(model.weeklySummary.targetDailyCapHours)}/day`}
              </div>
              <div className="text-[10px] text-zinc-600">
                {model.weeklySummary.activeStudyDaysPerWeek} study days/wk ({fmtH(model.weeklySummary.targetWeeklyHours)}/wk)
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-zinc-500">Chosen Format</div>
              <div className="font-bold text-zinc-950 mt-0.5 leading-snug">
                {model.weeklySummary.preferredFormatLabel}
              </div>
              <div className="text-[10px] text-zinc-600">
                Rest/Buffer: {model.weeklySummary.restDayLabel}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-zinc-500">Weak Focus</div>
              <div className="font-bold text-zinc-950 mt-0.5 leading-snug">
                {model.weeklySummary.weakSubjectsLabels.join(', ')}
              </div>
              <div className="text-[10px] text-zinc-600">Hours shifted directly in table</div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] font-bold uppercase text-zinc-500">Key Dates</div>
              <div className="mt-0.5 space-y-0.5 text-[10.5px] leading-tight">
                {model.keyDatesSummary.slice(0, 3).map((kd) => (
                  <div key={kd.label} className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-zinc-600">{kd.label}:</span>
                    <span className="font-mono font-bold text-zinc-950">{kd.dateText}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {model.isCompressed && model.compressionNote && (
            <div className="mt-2.5 rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950">
              <strong>Timeline Notice: </strong>
              {model.compressionNote}
            </div>
          )}

          {model.crowdedWarning && (
            <div className="mt-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-950">
              <strong>Exam Clustering Advisory: </strong>
              {model.crowdedWarning}
            </div>
          )}
        </header>

        {/* =============================================================== */}
        {/* SECTION 1: FULL-DURATION JOURNEY TIMELINE & DAILY-HOUR RAMP     */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5">
            1. Preparation Timeline &amp; Weekly Study-Hour Ramp
          </h2>

          {/* Full-Duration Timeline Graphic (Clean Markers on Rail + Structured Milestone Table Below) */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-800">
                Full {model.totalWeeks}-Week Journey Timeline
              </span>
              <span className="text-[10px] font-mono text-zinc-500">
                {formatReadableDate(model.startDate)} → {formatReadableDate(model.endDate)}
              </span>
            </div>

            <svg
              viewBox="0 0 700 46"
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Full-duration exam and milestone timeline"
            >
              {/* Base Track */}
              <rect x="24" y="21" width="652" height="8" rx="4" fill="#E2E8F0" />

              {/* Span Bands (Board Window / Mock Sprint) — compact letter tag only */}
              {spanBands.map((band, bIdx) => {
                const x1 = 24 + (band.percentStart / 100) * 652;
                const x2 = 24 + ((band.percentEnd ?? band.percentStart) / 100) * 652;
                const w = Math.max(16, x2 - x1);
                const isBoard = band.kind === 'board';
                const tag = band.markerKey || String.fromCharCode(65 + bIdx);
                return (
                  <g key={band.id}>
                    <rect
                      x={x1}
                      y={17}
                      width={w}
                      height={16}
                      rx={3}
                      fill={isBoard ? '#FEF3C7' : '#DBEAFE'}
                      stroke={isBoard ? '#D97706' : '#2563EB'}
                      strokeWidth="1.2"
                    />
                    <text
                      x={x1 + w / 2}
                      y={12}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fill={isBoard ? '#92400E' : '#1E40AF'}
                    >
                      {tag}
                    </text>
                  </g>
                );
              })}

              {/* Point Milestone Pins — numbered circles only (zero floating label overlap) */}
              {pointPins.map((pin, pIdx) => {
                const cx = 24 + (pin.percentStart / 100) * 652;
                const fill =
                  pin.kind === 'iat'
                    ? '#0F172A'
                    : pin.kind === 'jee_adv'
                      ? '#6D28D9'
                      : pin.kind === 'jee_main'
                        ? '#2563EB'
                        : '#047857';
                const numLabel = pin.markerKey || String(pIdx + 1);
                return (
                  <g key={pin.id}>
                    <circle cx={cx} cy={25} r={8.5} fill={fill} stroke="#FFFFFF" strokeWidth="1.8" />
                    <text
                      x={cx}
                      y={28.2}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fill="#FFFFFF"
                    >
                      {numLabel}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Milestone Table Directly Below the Bar */}
            <div className="overflow-x-auto rounded-md border border-zinc-200 bg-white">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="bg-zinc-100 border-b border-zinc-200 text-zinc-700 font-bold text-[10px] uppercase tracking-wider">
                    <th className="py-1.5 px-2.5 w-[60px]">Marker</th>
                    <th className="py-1.5 px-2.5">Milestone</th>
                    <th className="py-1.5 px-2.5">Date / Window</th>
                    <th className="py-1.5 px-2.5 text-right w-[95px]">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {model.timelineMilestones.map((m) => {
                    const isBand = m.kind === 'board' || m.kind === 'mock_phase';
                    const markerBadgeClass =
                      m.kind === 'board'
                        ? 'bg-amber-100 text-amber-900 border border-amber-400 rounded-sm'
                        : m.kind === 'mock_phase'
                          ? 'bg-blue-100 text-blue-900 border border-blue-400 rounded-sm'
                          : m.kind === 'iat'
                            ? 'bg-zinc-900 text-white rounded-full'
                            : m.kind === 'jee_adv'
                              ? 'bg-violet-700 text-white rounded-full'
                              : m.kind === 'jee_main'
                                ? 'bg-blue-600 text-white rounded-full'
                                : 'bg-emerald-700 text-white rounded-full';
                    const sourceText =
                      m.kind === 'start'
                        ? 'Plan Start'
                        : m.isCustom
                          ? 'Custom'
                          : 'Cycle Default';
                    return (
                      <tr key={m.id} className="bg-white">
                        <td className="py-1.5 px-2.5 align-middle">
                          <span
                            className={`inline-flex items-center justify-center font-mono font-bold text-[10px] ${
                              isBand ? 'px-1.5 h-5' : 'w-5 h-5'
                            } ${markerBadgeClass}`}
                          >
                            {m.markerKey}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 font-bold text-zinc-900 align-middle">
                          {m.label}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono text-zinc-700 align-middle">
                          {m.dateText}
                        </td>
                        <td className="py-1.5 px-2.5 text-right align-middle">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-semibold border ${
                              m.isCustom
                                ? 'bg-violet-50 text-violet-800 border-violet-200'
                                : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                            }`}
                          >
                            {sourceText}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {model.studyHourRamp.boardPlateauSummary && (
              <div className="rounded bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-950 font-medium">
                {model.studyHourRamp.boardPlateauSummary}
              </div>
            )}
          </div>

          {/* Single Visual Daily-Hour Ramp Step Chart */}
          <div className="rounded-lg border border-zinc-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="text-xs font-extrabold text-zinc-950">
                {model.studyHourRamp.headline}
              </span>
              <div className="flex items-center gap-3 text-[10px] text-zinc-600">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-zinc-900 inline-block" /> Target Ramp
                </span>
                {model.studyHourRamp.hasBoardPlateau && (
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Board Trim (-1h, held)
                  </span>
                )}
              </div>
            </div>
            <p className="text-[11.5px] text-zinc-700 mb-3">
              {model.studyHourRamp.suggestionSummary} <span className="text-zinc-500">({model.studyHourRamp.autonomyNote})</span>
            </p>

            {/* Step Bar Chart */}
            <div className="flex items-end gap-1.5 h-24 pt-4 pb-1 border-b border-zinc-200 overflow-x-auto">
              {model.studyHourRamp.rampSteps.map((pt) => {
                const heightPct = Math.max(18, Math.round((pt.hoursPerDay / maxRampHours) * 100));
                return (
                  <div
                    key={pt.weekNumber}
                    className="flex-1 min-w-[24px] flex flex-col items-center justify-end h-full"
                    title={`Week ${pt.weekNumber} (${pt.dateLabel}): ${fmtH(pt.hoursPerDay)}/day — ${pt.note}`}
                  >
                    <span className="text-[9px] font-mono font-bold text-zinc-800 mb-0.5 tabular-nums">
                      {fmtH(pt.hoursPerDay)}
                    </span>
                    <div
                      className={`w-full max-w-[28px] rounded-t-sm transition-all ${
                        pt.isBoardPlateau ? 'bg-amber-500' : 'bg-zinc-900'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5 pt-1 overflow-x-auto">
              {model.studyHourRamp.rampSteps.map((pt) => (
                <div
                  key={pt.weekNumber}
                  className="flex-1 min-w-[24px] text-center text-[9px] font-mono text-zinc-500"
                >
                  W{pt.weekNumber}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 2: SUBJECT HOURS TABLE & PLAN STRATEGY                  */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            2. Subject Weekly Hours &amp; Track Strategy
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 text-xs">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-bold text-zinc-950 mb-1">Exact Hour Allocation Logic</div>
              <p className="text-zinc-700 leading-relaxed">{model.whyThisPlan}</p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-bold text-zinc-950 mb-1">Question Style &amp; Pacing</div>
              <p className="text-zinc-700 leading-relaxed">{model.practiceStyleNote}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-zinc-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-100 border-b border-zinc-300 text-zinc-900 font-bold">
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Priority Role</th>
                  <th className="py-2 px-3 tabular-nums">Target Weekly</th>
                  <th className="py-2 px-3 tabular-nums">Daily ({model.weeklySummary.preferredFormat === 'all-four' ? '4-Sub' : 'Chosen Format'})</th>
                  <th className="py-2 px-3">Chapter &amp; Practice Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {model.hourSplits.map((split) => {
                  const st = SUBJECT_STYLES[split.subject];
                  return (
                    <tr key={split.subject} className="bg-white">
                      <td className="py-2.5 px-3 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-bold ${st.pill}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${st.barBg}`} />
                          {split.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                            split.priorityTag === 'Weak Priority'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : split.priorityTag === 'Maintenance'
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : 'bg-zinc-100 text-zinc-800 border-zinc-200'
                          }`}
                        >
                          {split.priorityTag}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-black text-zinc-950 tabular-nums whitespace-nowrap align-top">
                        {fmtH(split.targetWeeklyHours)} / {fmtH(model.weeklySummary.targetWeeklyHours)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-zinc-800 tabular-nums whitespace-nowrap align-top">
                        {split.dailyFormatHoursLabel}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-700 leading-snug align-top">
                        {split.note}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 3: DAILY FORMAT SELECTION & WEEKLY RULES                */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            3. Daily Study Format ({model.weeklySummary.preferredFormatLabel})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3 text-xs">
            {model.formatOptions.map((opt) => (
              <div
                key={opt.id}
                className={`rounded-lg border p-3 flex flex-col justify-between ${
                  opt.isChosen
                    ? 'border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900'
                    : 'border-zinc-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${
                        opt.isChosen
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : opt.badge === 'Less Recommended'
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  </div>
                  <div className="font-bold text-zinc-950 text-[11.5px] leading-snug mb-1">
                    {opt.title}
                  </div>
                  <div className="font-mono text-[10.5px] font-semibold text-zinc-800 mb-1">
                    {opt.dailySplitExample}
                  </div>
                </div>
                <p className="text-[11px] text-zinc-600 leading-snug">{opt.bestFor}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs space-y-1">
            {model.weeklySummary.weeklyRhythmNotes.map((n, i) => (
              <div key={i} className="text-zinc-800">• {n}</div>
            ))}
            <div className="pt-1 border-t border-zinc-200 text-zinc-700">
              <strong className="text-zinc-950">Missed-Day Rule: </strong>
              {model.weeklySummary.missedDayRule}
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 4: WEEKS 1–2 DETAILED DAY-BY-DAY EXECUTION PLAN         */}
        {/* =============================================================== */}
        <section className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-1.5 mb-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              4. Weeks 1–2 Detailed Daily Plan (What to Study This Week)
            </h2>
            <span className="text-[11px] text-zinc-500 font-medium">
              Built from {model.weeklySummary.preferredFormatLabel}
            </span>
          </div>

          <div className="space-y-4">
            {model.demoWeeks.map((wk) => (
              <div key={wk.weekNumber} className="overflow-x-auto rounded-lg border border-zinc-300">
                <div className="bg-zinc-100 border-b border-zinc-300 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black text-zinc-950">{wk.title}</span>
                  <span className="text-[11px] font-semibold text-zinc-600">{wk.subtitle}</span>
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-300 text-zinc-900 font-bold">
                      <th className="py-2 px-3 w-[90px]">Day</th>
                      <th className="py-2 px-3 w-[80px]">Hours</th>
                      <th className="py-2 px-3">Subjects &amp; Scheduled Chapters</th>
                      <th className="py-2 px-3 w-[180px]">Daily Checkpoint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {wk.days.map((day, idx) => (
                      <tr
                        key={idx}
                        className={day.isRest ? 'bg-amber-50/70 text-amber-950' : 'bg-white text-zinc-900'}
                      >
                        <td className="py-2 px-3 font-extrabold align-top">{day.dayName}</td>
                        <td className="py-2 px-3 font-mono font-bold align-top whitespace-nowrap">
                          {day.hoursLabel}
                        </td>
                        <td className="py-2 px-3 align-top leading-snug">
                          {day.subjectsInvolved.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-1">
                              {day.subjectsInvolved.map((sKey) => (
                                <span
                                  key={sKey}
                                  className={`px-1.5 py-0.2 rounded text-[9.5px] font-bold border uppercase ${SUBJECT_STYLES[sKey].pill}`}
                                >
                                  {sKey}
                                </span>
                              ))}
                            </div>
                          )}
                          <span>{day.planText}</span>
                        </td>
                        <td className="py-2 px-3 align-top text-zinc-700 leading-snug">
                          <span className="inline-flex items-start gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{day.doneWhenText}</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 5: FULL-DURATION WEEKS 3 TO N CHAPTER PLAN              */}
        {/* =============================================================== */}
        {model.weeklyChapterPlan.length > 0 && (
          <section className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-1.5 mb-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900">
                5. Full-Duration Chapter Progression (Weeks 3–{model.totalWeeks})
              </h2>
              <span className="text-[11px] text-zinc-500 font-medium">
                {model.weeklyChapterPlan.length} Weeks · {formatReadableDate(model.startDate)} – {formatReadableDate(model.endDate)}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-300">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="bg-zinc-100 border-b border-zinc-300 font-bold text-zinc-900">
                    <th className="py-2 px-2 w-[78px]">Week</th>
                    <th className="py-2 px-2 w-[62px]">Target</th>
                    <th className="py-2 px-2 bg-blue-50/90 text-blue-950 border-l border-zinc-200">Physics</th>
                    <th className="py-2 px-2 bg-emerald-50/90 text-emerald-950 border-l border-zinc-200">Chemistry</th>
                    <th className="py-2 px-2 bg-violet-50/90 text-violet-950 border-l border-zinc-200">Maths</th>
                    <th className="py-2 px-2 bg-amber-50/90 text-amber-950 border-l border-zinc-200">Biology</th>
                    <th className="py-2 px-2 border-l border-zinc-200 w-[105px]">Milestone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {model.weeklyChapterPlan.map((row) => (
                    <tr
                      key={row.weekNumber}
                      className={`break-inside-avoid ${
                        row.isBoardPlateau
                          ? 'bg-amber-50/75 text-amber-950'
                          : row.isMockSprint
                            ? 'bg-blue-50/40 text-zinc-950'
                            : 'bg-white text-zinc-800'
                      }`}
                    >
                      <td className="py-2 px-2 align-top">
                        <div className="font-bold text-zinc-950">Wk {row.weekNumber}</div>
                        <div className="text-[9.5px] text-zinc-500 font-mono leading-tight">
                          {row.dateRangeLabel}
                        </div>
                        <div className="text-[9.5px] font-semibold text-zinc-700 mt-0.5">
                          {row.phaseLabel}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono font-bold align-top whitespace-nowrap">
                        <div>{row.dailyHoursLabel}</div>
                        <div className="text-[9.5px] font-normal text-zinc-500">
                          {fmtH(row.weeklyHoursTotal)}/wk
                        </div>
                      </td>
                      <td className="py-2 px-2 border-l border-zinc-200 align-top leading-snug">
                        {row.physicsChapter}
                      </td>
                      <td className="py-2 px-2 border-l border-zinc-200 align-top leading-snug">
                        {row.chemistryChapter}
                      </td>
                      <td className="py-2 px-2 border-l border-zinc-200 align-top leading-snug">
                        {row.mathsChapter}
                      </td>
                      <td className="py-2 px-2 border-l border-zinc-200 align-top leading-snug">
                        {row.biologyChapter}
                      </td>
                      <td className="py-2 px-2 border-l border-zinc-200 align-top text-[10px] font-medium text-zinc-700 leading-snug">
                        {row.weeklyTargetCheck}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* SECTION 6: SYLLABUS STRATEGY & OVERLAP CARDS                    */}
        {/* =============================================================== */}
        <section className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-1.5 mb-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              6. Subject Syllabus Scope &amp; Exam Overlap
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-300">
                <Layers className="w-3 h-3" aria-hidden="true" /> Core Shared
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                <Sparkles className="w-3 h-3" aria-hidden="true" /> Track Depth
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
                <Ban className="w-3 h-3" aria-hidden="true" /> Excluded
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {model.subjectCards.map((card) => {
              const st = SUBJECT_STYLES[card.subject];
              return (
                <div
                  key={card.subject}
                  className={`rounded-lg border ${st.border} bg-white overflow-hidden break-inside-avoid flex flex-col justify-between`}
                >
                  <div>
                    <div className={`${st.headerBg} border-b ${st.border} px-3 py-2 flex items-center justify-between gap-2`}>
                      <span className={`text-sm font-black uppercase ${st.text}`}>
                        {card.label}
                      </span>
                      <span className="font-mono font-bold text-zinc-800 text-[10.5px]">
                        {card.hoursText}
                      </span>
                    </div>

                    <div className="p-3 space-y-2">
                      <div>
                        <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-zinc-700 mb-1">
                          <Layers className="w-3 h-3 text-zinc-600" aria-hidden="true" />
                          <span>Core Shared Chapters</span>
                        </div>
                        <ul className="space-y-0.5 text-zinc-800">
                          {card.studyOnce.map((ch, idx) => (
                            <li key={idx}>• {ch}</li>
                          ))}
                        </ul>
                      </div>

                      {card.extras.length > 0 && (
                        <div>
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-blue-800 mb-1">
                            <Sparkles className="w-3 h-3 text-blue-700" aria-hidden="true" />
                            <span>Track-Specific Focus</span>
                          </div>
                          <ul className="space-y-0.5 text-blue-950">
                            {card.extras.map((ch, idx) => (
                              <li key={idx}>• {ch}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {card.notAsked.length > 0 && (
                        <div>
                          <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-red-700 mb-1">
                            <Ban className="w-3 h-3 text-red-700" aria-hidden="true" />
                            <span>Excluded / Scope Note</span>
                          </div>
                          <ul className="space-y-0.5 text-red-800">
                            {card.notAsked.map((ch, idx) => (
                              <li key={idx}>• {ch}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  {card.foundationNote && (
                    <div className="mx-3 mb-3 pt-2 border-t border-zinc-200 text-[11px] text-zinc-700">
                      <strong>Bridge Note: </strong>
                      {card.foundationNote}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 7: CHECKPOINTS & OFFICIAL PORTALS                       */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            7. Mid-Journey Checkpoints &amp; Official Authorities
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
            {model.checkpoints.map((cp, idx) => (
              <div key={idx} className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                <div className="font-bold text-zinc-950 mb-0.5">{cp.dateText}</div>
                <p className="text-zinc-700">{cp.adviceText}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-700 space-y-1">
            {model.syllabusStatusNotes.length > 0 && (
              <div>
                <strong className="text-zinc-900">Syllabus Status: </strong>
                {model.syllabusStatusNotes.join(' ')}
              </div>
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono">
              <strong className="text-zinc-900 font-sans">Official Portals:</strong>
              {model.officialLinks.map((link) => (
                <span key={link.label}>
                  {link.label}: <span className="text-zinc-900 font-semibold">{link.url.replace(/^https?:\/\//, '')}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 8: MANDATORY DISCLAIMER & STUDENT RESPONSIBILITY NOTICE */}
        {/* DEDICATED CALM FINAL PAGE WITH VERBATIM FROZEN COPY             */}
        {/* =============================================================== */}
        <section className="break-before-page print:break-before-page pt-4 border-t border-dashed border-zinc-200 break-inside-avoid">
          <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-700 border-b border-zinc-300 pb-2 mb-4">
            8. Mandatory Disclaimer &amp; Student Responsibility Notice
          </h2>
          <div className="rounded-lg border border-zinc-300 bg-zinc-50/70 px-5 py-5 text-[13px] text-zinc-800 leading-relaxed space-y-3">
            <p className="font-semibold text-zinc-700 uppercase tracking-wider text-[11.5px]">
              Heuristic Suggestions Only · No Guarantee · Outcome Is Strictly Student Responsibility
            </p>
            <p className="font-normal text-zinc-800 leading-relaxed">
              {model.disclaimer}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-zinc-500 font-mono">
            <span>Ref {model.referenceId}</span>
            <span>{model.contentVersionLabel}</span>
          </div>
        </section>
      </article>
    </div>
  );
};
