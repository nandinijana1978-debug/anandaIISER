/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, Download, Printer } from 'lucide-react';
import { RoadmapOutputModel } from './types';
import { formatReadableDate } from './engine';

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

  const hasPhase2Split = model.hourSplits.some(
    (split) => split.hoursPhase2 !== undefined && split.hoursPhase2 !== split.hoursPhase1
  );

  return (
    <div className="roadmap-a4-print-root flex flex-col items-center w-full gap-4">
      {/* Optional compact top action bar (hidden when printing) */}
      {showPrintButton && (
        <div className="roadmap-no-print w-full max-w-[794px] flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white rounded-xl border border-zinc-200 shadow-xs text-xs text-zinc-600">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-900">A4 Document Preview</span>
            <span className="text-zinc-400">·</span>
            <span>Ref #{model.codeString}</span>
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

      {/* Real A4 Document Surface (naturally flows across width without clipping or scale distortion) */}
      <article className="roadmap-a4-sheet w-full max-w-[794px] mx-auto bg-white text-zinc-950 border border-zinc-300 shadow-md rounded-none sm:rounded-md px-4 py-5 sm:px-8 sm:py-8 font-sans leading-relaxed select-text">
        {/* =============================================================== */}
        {/* HEADER: TITLE, TRACK, VALIDITY & PROFILE                        */}
        {/* =============================================================== */}
        <header className="border-b-2 border-zinc-900 pb-4 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                IATX Personalized Study Plan · Engine v{model.engineVersion}
              </p>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-zinc-950 mt-0.5">
                IAT 2027 Personalized Study Roadmap
              </h1>
              <p className="text-sm font-bold text-zinc-800 mt-0.5">
                Track: {model.trackTitle}
              </p>
            </div>

            <div className="sm:text-right text-xs text-zinc-700 space-y-0.5 shrink-0">
              <div className="font-bold text-zinc-950 font-mono">
                {formatReadableDate(model.startDate)} – {formatReadableDate(model.endDate)}
              </div>
              <div className="font-semibold text-zinc-800">
                {model.totalWeeks} Weeks · Ref #{model.codeString}
              </div>
              {studentName && (
                <div className="font-medium text-zinc-900">{studentName}</div>
              )}
              {studentEmail && (
                <div className="text-[11px] text-zinc-500 break-all">{studentEmail}</div>
              )}
            </div>
          </div>

          <div className="mt-3 rounded-md bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-800">
            <strong className="text-zinc-950">Student Profile: </strong>
            <span>{model.youSummaryLine}</span>
          </div>

          {model.isCompressed && model.compressionNote && (
            <div className="mt-2.5 rounded-md bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950">
              <strong>Compressed Timeline Notice: </strong>
              {model.compressionNote}
            </div>
          )}

          {model.crowdedWarning && (
            <div className="mt-2 rounded-md bg-red-50 border border-red-300 px-3 py-2 text-xs text-red-950">
              <strong>Schedule Load Warning: </strong>
              {model.crowdedWarning}
            </div>
          )}
        </header>

        {/* =============================================================== */}
        {/* SECTION 1: WHY THIS PLAN & PRACTICE APPROACH                    */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            1. Plan Strategy &amp; Exam Approach
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-bold text-zinc-950 mb-1">Why This Plan Fits You</div>
              <p className="text-zinc-700 leading-relaxed">{model.whyThisPlan}</p>
            </div>
            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-bold text-zinc-950 mb-1">Exam Question Style Note</div>
              <p className="text-zinc-700 leading-relaxed">{model.practiceStyleNote}</p>
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 2: WEEKLY SUGGESTED TARGETS & SUBJECT HOURS             */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            2. Weekly Suggested Strategy &amp; Subject Hours
          </h2>

          {/* Weekly Budget Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3 text-xs">
            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Total Weekly Study</div>
              <div className="text-sm font-black text-zinc-950 tabular-nums mt-0.5">
                {model.weeklySummary.totalWeeklyHours} hrs / week
              </div>
            </div>
            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Weekday Target</div>
              <div className="text-sm font-black text-zinc-950 tabular-nums mt-0.5">
                {model.weeklySummary.weekdayHoursPerDay} hrs / day
              </div>
            </div>
            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Active Weekend</div>
              <div className="text-sm font-black text-zinc-950 tabular-nums mt-0.5">
                {model.weeklySummary.weekendHoursPerDay} hrs / day ({model.weeklySummary.activeWeekendDays}d)
              </div>
            </div>
            <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
              <div className="text-[10px] uppercase font-bold text-zinc-500">Rest / Buffer Day</div>
              <div className="text-sm font-bold text-zinc-950 mt-0.5">
                {model.weeklySummary.restDayLabel}
              </div>
            </div>
          </div>

          {/* Weekly Rhythm & Missed-Day Rule */}
          <div className="rounded-md border border-zinc-200 bg-white p-3 mb-3 text-xs space-y-1.5">
            <div className="font-bold text-zinc-950">Weekly Execution Rules</div>
            <ul className="list-disc pl-4 space-y-1 text-zinc-700">
              {model.weeklySummary.weeklyRhythmNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
            <p className="pt-1.5 border-t border-zinc-100 text-zinc-800">
              <strong className="text-zinc-950">Missed-Day Catch-Up Rule: </strong>
              {model.weeklySummary.missedDayRule}
            </p>
          </div>

          {/* Subject Allocation Table */}
          <div className="overflow-x-auto rounded-md border border-zinc-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-100 border-b border-zinc-300 text-zinc-900 font-bold">
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Declared Level</th>
                  <th className="py-2 px-3 tabular-nums">
                    {hasPhase2Split ? 'Phase 1 (Hrs/Wk)' : 'Weekly Hours'}
                  </th>
                  {hasPhase2Split && (
                    <th className="py-2 px-3 tabular-nums">Phase 2 (Hrs/Wk)</th>
                  )}
                  <th className="py-2 px-3">Allocation Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {model.hourSplits.map((split) => (
                  <tr key={split.subject} className="bg-white">
                    <td className="py-2 px-3 font-bold text-zinc-950">{split.label}</td>
                    <td className="py-2 px-3 text-zinc-700">{split.confidenceLabel}</td>
                    <td className="py-2 px-3 font-bold text-zinc-950 tabular-nums">
                      {split.hoursPhase1}h
                    </td>
                    {hasPhase2Split && (
                      <td className="py-2 px-3 font-semibold text-zinc-800 tabular-nums">
                        {split.hoursPhase2 !== undefined ? `${split.hoursPhase2}h` : `${split.hoursPhase1}h`}
                      </td>
                    )}
                    <td className="py-2 px-3 text-zinc-700">
                      {split.note || 'Balanced theory, PYQ sets & error analysis'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 3: DAILY SUGGESTED ROUTINE                              */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            3. Daily Suggested Routine
          </h2>

          <div className="mb-3 overflow-x-auto rounded-md border border-zinc-300">
            <div className="bg-zinc-100 border-b border-zinc-300 px-3 py-2 text-xs font-bold text-zinc-950">
              {model.dailySuggested.weekdayTitle}
            </div>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-zinc-700 font-semibold">
                  <th className="py-1.5 px-3 w-[190px]">Daily Study Block</th>
                  <th className="py-1.5 px-3 w-[80px]">Duration</th>
                  <th className="py-1.5 px-3">Suggested Daily Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {model.dailySuggested.weekdayBlocks.map((block, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-bold text-zinc-900 align-top">
                      {block.blockLabel}
                    </td>
                    <td className="py-2 px-3 font-bold text-zinc-950 tabular-nums align-top">
                      {block.durationLabel}
                    </td>
                    <td className="py-2 px-3 text-zinc-700 align-top">
                      {block.focusArea}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
              <div className="font-bold text-zinc-950 mb-1">
                {model.dailySuggested.weekendTitle}
              </div>
              <p className="text-zinc-700">{model.dailySuggested.weekendSummary}</p>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3">
              <div className="font-bold text-amber-950 mb-1">Rest &amp; Catch-Up Buffer Rule</div>
              <p className="text-amber-950">{model.dailySuggested.restDayRule}</p>
            </div>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 4: WEEK 1 DAY-BY-DAY EXECUTION PLAN (NO CLIPPING)       */}
        {/* =============================================================== */}
        <section className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-1.5 mb-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              4. Week 1 Day-by-Day Execution Plan (Mon – Sun)
            </h2>
            <span className="text-[11px] text-zinc-500 font-medium">
              Complete daily tasks and finish lines shown in full
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border border-zinc-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-100 border-b border-zinc-300 text-zinc-900 font-bold">
                  <th className="py-2 px-3 w-[95px]">Day</th>
                  <th className="py-2 px-3 w-[85px]">Hours</th>
                  <th className="py-2 px-3">Planned Topics &amp; Activities</th>
                  <th className="py-2 px-3 w-[205px]">Daily Finish Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {model.week1Days.map((day, idx) => (
                  <tr
                    key={idx}
                    className={day.isRest ? 'bg-amber-50/75 text-amber-950' : 'bg-white text-zinc-900'}
                  >
                    <td className="py-2.5 px-3 font-extrabold align-top">{day.dayName}</td>
                    <td className="py-2.5 px-3 font-mono font-bold align-top whitespace-nowrap">
                      {day.hoursLabel}
                    </td>
                    <td className="py-2.5 px-3 align-top leading-snug">{day.planText}</td>
                    <td className="py-2.5 px-3 align-top text-zinc-700 leading-snug">
                      ✓ {day.doneWhenText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 5: PREPARATION PHASES & EXAM DATES                      */}
        {/* =============================================================== */}
        <section className="mb-6 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            5. Preparation Phases &amp; Key Exam Milestones
          </h2>

          <div className="overflow-x-auto rounded-md border border-zinc-300">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-100 border-b border-zinc-300 text-zinc-900 font-bold">
                  <th className="py-2 px-3 w-[180px]">Phase</th>
                  <th className="py-2 px-3 w-[150px]">Dates</th>
                  <th className="py-2 px-3">Primary Focus &amp; Milestones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {model.timelinePhases.map((phase) => (
                  <tr key={phase.phaseNumber} className="bg-white">
                    <td className="py-2.5 px-3 font-bold text-zinc-950 align-top">
                      Phase {phase.phaseNumber}: {phase.title}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-700 align-top">
                      {formatReadableDate(phase.startDate)} – {formatReadableDate(phase.endDate)}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-800 align-top">
                      <div>{phase.focusText}</div>
                      {phase.examMarker && (
                        <div className="mt-1 inline-block rounded bg-zinc-900 text-white px-2 py-0.5 text-[10px] font-bold">
                          Milestone: {phase.examMarker}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 6: SYLLABUS CHAPTER PRIORITY & OVERLAP                  */}
        {/* =============================================================== */}
        <section className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-1.5 mb-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900">
              6. Subject Syllabus Strategy &amp; Exam Overlap
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-700">
              <span><strong>◆ Core Shared</strong> (Study once)</span>
              <span className="text-blue-800"><strong>▲ Extra Depth</strong> (Track-specific)</span>
              <span className="text-red-700"><strong>✕ Not in IAT</strong> (Skip for IISER)</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {model.subjectCards.map((card) => (
              <div
                key={card.subject}
                className="rounded-md border border-zinc-300 bg-white p-3 break-inside-avoid flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-1.5 mb-2">
                    <span className="text-sm font-black uppercase text-zinc-950">
                      {card.label}
                    </span>
                    <span className="font-mono font-bold text-zinc-700 text-[11px]">
                      {card.hoursText}
                    </span>
                  </div>

                  <div className="mb-2">
                    <div className="text-[10px] font-bold uppercase text-zinc-600 mb-1">
                      ◆ Core Shared Chapters
                    </div>
                    <ul className="space-y-0.5 text-zinc-800">
                      {card.studyOnce.map((ch, idx) => (
                        <li key={idx}>• {ch}</li>
                      ))}
                    </ul>
                  </div>

                  {card.extras.length > 0 && (
                    <div className="mb-2">
                      <div className="text-[10px] font-bold uppercase text-blue-800 mb-1">
                        ▲ Extra Track-Specific Focus
                      </div>
                      <ul className="space-y-0.5 text-blue-950">
                        {card.extras.map((ch, idx) => (
                          <li key={idx}>• {ch}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {card.notAsked.length > 0 && (
                    <div className="mb-1">
                      <div className="text-[10px] font-bold uppercase text-red-700 mb-1">
                        ✕ Excluded from IAT (Skip for IISER)
                      </div>
                      <ul className="space-y-0.5 text-red-800">
                        {card.notAsked.map((ch, idx) => (
                          <li key={idx}>• {ch}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {card.foundationNote && (
                  <div className="mt-2 pt-2 border-t border-zinc-200 text-[11px] text-zinc-700">
                    <strong>Note: </strong>{card.foundationNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 7: CHECKPOINTS, OFFICIAL LINKS & DISCLAIMER             */}
        {/* =============================================================== */}
        <section className="mb-5 break-inside-avoid">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-1.5 mb-3">
            7. Mid-Journey Checkpoints
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {model.checkpoints.map((cp, idx) => (
              <div key={idx} className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
                <div className="font-bold text-zinc-950 mb-0.5">{cp.dateText}</div>
                <p className="text-zinc-700">{cp.adviceText}</p>
              </div>
            ))}
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 8: MANDATORY DISCLAIMER & STUDENT RESPONSIBILITY NOTICE */}
        {/* =============================================================== */}
        <section className="mb-5 break-inside-avoid">
          <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950 border-b-2 border-zinc-900 pb-1.5 mb-3">
            8. Mandatory Disclaimer &amp; Student Responsibility Notice
          </h2>
          <div className="rounded-md border-2 border-zinc-900 bg-zinc-50 px-4 py-3.5 text-[13.5px] sm:text-sm text-zinc-950 leading-relaxed space-y-2">
            <p className="font-bold text-zinc-950 uppercase tracking-wide text-xs sm:text-[13px]">
              Heuristic Suggestions Only · No Guarantee · Outcome Is Strictly Student Responsibility
            </p>
            <p className="font-medium text-zinc-900">
              {model.disclaimer}
            </p>
          </div>
        </section>

        <footer className="border-t border-zinc-300 pt-3 text-[11px] text-zinc-600 space-y-2 break-inside-avoid">
          {model.syllabusStatusNotes.length > 0 && (
            <div className="rounded bg-zinc-100 px-3 py-2 text-zinc-800">
              <strong>Syllabus &amp; Exam Date Status: </strong>
              {model.syllabusStatusNotes.join(' ')}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[10.5px]">
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono">
              <strong className="text-zinc-900 font-sans">Official Portals:</strong>
              {model.officialLinks.map((link) => (
                <span key={link.label}>
                  {link.label}: <span className="text-zinc-900 font-semibold">{link.url.replace(/^https?:\/\//, '')}</span>
                </span>
              ))}
            </div>
            <div className="text-zinc-500 font-mono">{model.contentVersionLabel}</div>
          </div>
        </footer>
      </article>
    </div>
  );
};
