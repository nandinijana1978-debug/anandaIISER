import { useState } from 'react';
import { AlertCircle, ArrowLeft, Download, Printer } from 'lucide-react';
import { CHANNEL, publicAsset } from '../../data/channelData';
import {
  DARK_BLUE_FIRST_PICK_HEX,
  FIRST_PICK_LEGEND_TEXT,
} from './explicitPickRules';
import {
  BEFORE_EXAM_NOTICE_BODY,
  BEFORE_EXAM_NOTICE_HEADING,
  type DeciderReportModel,
  type ReportOrderEntry,
  type ResolvedCustomPdfNotice,
} from './reportModel';

interface PdfA4PreviewProps {
  model: DeciderReportModel;
  pdfGenerating: boolean;
  pdfError: string | null;
  onBackToResults: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
}

function renderOrderSuffix(item: ReportOrderEntry): string {
  const tags: string[] = [];
  if (item.mathsRequired && item.eligibleMaths) {
    tags.push('Maths required');
  }
  if (item.eligibleMaths) {
    if (item.chanceSummary) {
      tags.push(item.chanceSummary);
    } else if (item.chanceLabel) {
      tags.push(`Chance: ${item.chanceLabel}`);
    }
  }
  return tags.length > 0 ? ` [${tags.join(' | ')}]` : '';
}

function SubjectBadgeDots({ badges }: { badges: ReportOrderEntry['subjectBadges'] }) {
  if (!badges || badges.length === 0) return null;
  return (
    <>
      {badges.map((b) => (
        <span
          key={b.key}
          title={`${b.label} (${b.tone === 'primary' ? '1st' : '2nd'} priority)`}
          className={`inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-white font-bold align-middle ml-1 leading-none shrink-0 text-[8.5px] uppercase tracking-wide ${
            b.tone === 'primary' ? 'bg-[#0F172A]' : 'bg-[#CA8A04]'
          }`}
        >
          {b.code}
        </span>
      ))}
    </>
  );
}

function PriorityColorLegend({
  legend,
  compact = false,
}: {
  legend: DeciderReportModel['priorityLegend'];
  compact?: boolean;
}) {
  if (!legend.primary && !legend.secondary) return null;
  return (
    <div
      className={`rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10.5px] sm:text-[11px] text-slate-700 ${
        compact ? 'space-y-0.5' : 'space-y-1'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
        {legend.primary && (
          <span className="inline-flex items-center gap-1">
            <span className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 bg-[#0F172A] text-white font-bold text-[8px] uppercase tracking-wide leading-none shrink-0">
              {legend.primary.code}
            </span>
            <span>
              <strong className="text-black">Navy Blue ({legend.primary.code}):</strong>{' '}
              1st priority — {legend.primary.label}
            </span>
          </span>
        )}
        {legend.secondary && (
          <span className="inline-flex items-center gap-1">
            <span className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 bg-[#CA8A04] text-white font-bold text-[8px] uppercase tracking-wide leading-none shrink-0">
              {legend.secondary.code}
            </span>
            <span>
              <strong className="text-black">Deep Yellow ({legend.secondary.code}):</strong>{' '}
              2nd priority — {legend.secondary.label}
            </span>
          </span>
        )}
      </div>
      {!compact && (
        <p className="text-[10px] sm:text-[10.5px] text-slate-500 leading-snug">
          A pill marks an institute strong in that subject. Both pills appear only if strong in both priorities. Colours do not change the preference order.
        </p>
      )}
    </div>
  );
}

function renderQuizAnswersBlock(model: DeciderReportModel) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-bold text-black">Your Quiz Answers</p>
      <div className="space-y-1 text-xs sm:text-[13.5px] text-black">
        {model.quizRows.map(([label, value]) => (
          <p key={label} className="break-words">
            <strong>{label}:</strong>{' '}
            {label === 'L. Explicit First Picks' && model.explicitPickEntries.length > 0 ? (
              model.explicitPickEntries.map((pick, pIdx) => (
                <span key={pick.name}>
                  {pIdx > 0 ? ' > ' : ''}
                  {pick.ineligibleMaths ? (
                    <span className="text-[#DC2626]">
                      {pick.name}
                      {pick.ratingText ? ` (${pick.ratingText})` : ''} (Not eligible: needs Class 12 Maths)
                    </span>
                  ) : (
                    <span>
                      {pick.name}
                      {pick.ratingText ? ` (${pick.ratingText})` : ''}
                    </span>
                  )}
                </span>
              ))
            ) : (
              value
            )}
          </p>
        ))}
      </div>
    </div>
  );
}

function isFirstPickMatch(item: ReportOrderEntry, activeFirstPickId: number | null): boolean {
  if (activeFirstPickId === null || !item.eligibleMaths) return false;
  return item.programIds
    ? item.programIds.includes(activeFirstPickId)
    : item.programId === activeFirstPickId;
}

function renderLinkedText(text: string, linkColor = '#1D4ED8') {
  const urlRegex = /(https?:\/\/[^\s)]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: linkColor }}
          className="underline break-all"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function BeforeExamOfficialBanner() {
  return (
    <div
      role="note"
      className="rounded-lg border-2 border-[#8B0000] bg-[#FEF2F2] px-3 py-2.5 sm:px-4 sm:py-3.5 text-[#8B0000] space-y-1.5"
    >
      <p className="text-sm sm:text-base font-extrabold uppercase tracking-wide leading-snug">
        {BEFORE_EXAM_NOTICE_HEADING}
      </p>
      <p className="text-xs sm:text-[14px] font-bold leading-snug">
        {BEFORE_EXAM_NOTICE_BODY}
      </p>
    </div>
  );
}

function CustomAdminNoticeBox({ notice }: { notice: ResolvedCustomPdfNotice }) {
  return (
    <div
      role="note"
      className="rounded-lg border-[1.5px] border-[#1E3A8A] bg-[#EFF6FF] px-3 py-2.5 sm:px-4 sm:py-3 text-[#0F172A] space-y-1.5"
    >
      {notice.title && (
        <p className="text-xs sm:text-sm font-bold text-[#1E3A8A] leading-snug break-words">
          {notice.title}
        </p>
      )}
      {notice.body && (
        <p className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-line break-words text-[#0F172A]">
          {renderLinkedText(notice.body, '#1D4ED8')}
        </p>
      )}
    </div>
  );
}

export function PdfA4Preview({
  model,
  pdfGenerating,
  pdfError,
  onBackToResults,
  onPrint,
  onDownloadPdf,
}: PdfA4PreviewProps) {
  const [brandImgFailed, setBrandImgFailed] = useState(false);
  const isBeforeExam = model.mode === 'before_exam';

  return (
    <div className="decider-a4-print-root flex flex-col gap-4">
      {/* Top Action Toolbar (hidden when printing) */}
      <div className="decider-no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs sm:text-sm text-zinc-700 font-medium break-words">
            A4 Document Preview · <strong className="text-[#0F171E] break-all">{model.filename}</strong>
          </p>
          <p className="text-[11px] sm:text-xs text-zinc-500">
            {isBeforeExam
              ? 'Generated locally on your device. Review your Before-Exam projected preference order report below before downloading or printing.'
              : 'Generated locally on your device. Review your complete 10-section report below before downloading or printing.'}
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={onBackToResults}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs sm:text-sm font-semibold text-[#0F171E] cursor-pointer whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back to Results</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[#0F171E] text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            disabled={pdfGenerating}
            onClick={onDownloadPdf}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 min-h-[44px] sm:min-h-[42px] rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div
          role="alert"
          className="decider-no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{pdfError}</span>
        </div>
      )}

      {/* A4 Sheet Canvas */}
      <div className="bg-[#F4F5F7] rounded-2xl p-1.5 sm:p-6 print:bg-white print:p-0 print:rounded-none overflow-x-hidden">
        <article
          aria-label="College Decider A4 Report Preview"
          className="decider-a4-sheet relative bg-white text-black max-w-[794px] mx-auto border border-[#E5E7EB] shadow-[0_14px_38px_-22px_rgba(15,23,42,0.18)] px-3.5 py-5 sm:px-14 sm:py-11 print:border-0 print:shadow-none print:px-0 print:py-0 space-y-5 sm:space-y-6"
        >
          {/* Letterhead */}
          <div className="flex items-start justify-between gap-2.5 sm:gap-4 pb-3 border-b border-[#ECEEF1]">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-md overflow-hidden border border-[#DFE3E8] bg-[#F8F9FA] flex items-center justify-center shrink-0">
              {!brandImgFailed ? (
                <img
                  src={CHANNEL.mentorAvatarUrl}
                  alt="Anand IISER"
                  referrerPolicy="no-referrer"
                  onError={() => setBrandImgFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <img
                  src={publicAsset('pwa-192x192.png')}
                  alt="Anand IISER"
                  onError={() => setBrandImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 min-w-0 sm:shrink-0">
              <div className="text-right leading-tight">
                <div className="text-xs sm:text-sm text-black">Anand IISER</div>
                <div className="text-[10.5px] sm:text-[11px] font-bold tracking-wide text-[#3B3838] mt-0.5">
                  SUBSCRIBER REPORT
                </div>
              </div>
              {model.includeVerifiedStamp && (
                <img
                  src={CHANNEL.verifiedSealUrl}
                  alt="IATX Edge NSICGP IISER Counseling Stamp"
                  className="w-12 h-12 sm:w-[74px] sm:h-[74px] object-contain mix-blend-multiply -rotate-3 select-none pointer-events-none shrink-0"
                />
              )}
            </div>
          </div>

          {/* Document Title Block */}
          <div className="text-center space-y-1.5 pt-1 pb-2">
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-black">
              NSICGP Doc{' '}
              <span className="italic font-normal text-[#AAA6A6]">
                {isBeforeExam ? 'BEFORE-EXAM' : 'MAIN'}
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs tracking-[0.04em] uppercase text-black">
              NETAJI SUBHAS IISER COUNSELLING GUIDE PREMIUM 2027
            </p>
            <p className="text-lg sm:text-2xl font-bold text-black pt-1">
              Personal Preference Order and Guide
            </p>
          </div>

          {/* 1. STUDENT DETAILS */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              STUDENT DETAILS
            </h3>
            <p className="text-xl sm:text-[28px] font-normal text-[#00B050] leading-snug break-words">
              Name: {model.displayName}
            </p>
            {model.homeState && (
              <p className="text-xs sm:text-sm text-black">Home State: {model.homeState}</p>
            )}
            {model.marksHeading && (
              <p className="text-base sm:text-xl font-bold text-black tabular-nums">
                {model.marksHeading}
              </p>
            )}
            {model.rankLine && (
              <p className="text-xs sm:text-sm text-black tabular-nums">{model.rankLine}</p>
            )}
            {model.category && (
              <p className="text-xs sm:text-sm text-black">Category: {model.category}</p>
            )}
            {model.careerGoalLabel && (
              <p className="text-xs sm:text-sm text-black">
                Career Goal: {model.careerGoalLabel}
              </p>
            )}
            {model.keyPreferencesText && (
              <p className="text-xs sm:text-sm text-black">
                Key Preferences: {model.keyPreferencesText}
              </p>
            )}
            <p className="text-xs sm:text-sm text-black tabular-nums">
              Counselling Code: {model.counsellingCode}
            </p>
          </section>

          {/* 2. FINAL PREFERENCE ORDER */}
          <section className="space-y-3 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              {model.mainOrderTitle}
            </h3>

            {isBeforeExam && <BeforeExamOfficialBanner />}

            {model.isCustomOrder && (
              <p className="text-xs italic text-[#585C63]">
                Note: Shows your saved preference order including manual adjustments made in the app. Preference order stays independent of admission chance labels.
              </p>
            )}

            <ol className="space-y-1.5 pl-2 sm:pl-4">
              {model.mainOrderItems.map((item) => {
                const isFirstPick = isFirstPickMatch(
                  item,
                  model.firstPickDisplay.activeFirstPickId
                );
                return (
                  <li
                    key={item.isGroupedBtech ? `btech-group-${item.rank}` : `prog-${item.programId}`}
                    className="flex items-baseline gap-2.5 text-xs sm:text-[13.5px] leading-relaxed"
                  >
                    <span className="w-6 shrink-0 font-normal text-black tabular-nums text-right">
                      {item.rank}.
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      {!item.eligibleMaths ? (
                        <span>
                          <span className="font-bold text-[#DC2626]">{item.programName}</span>
                          <span className="text-[#DC2626]">
                            {' '}
                            — Not eligible: needs Class 12 Maths
                          </span>
                        </span>
                      ) : (
                        <span className="text-black tabular-nums">
                          <span
                            style={isFirstPick ? { color: DARK_BLUE_FIRST_PICK_HEX } : undefined}
                            className={isFirstPick ? 'font-bold' : undefined}
                          >
                            {item.programName}
                          </span>
                          <SubjectBadgeDots badges={item.subjectBadges} />
                          {renderOrderSuffix(item)}
                        </span>
                      )}
                      {item.portalNote && item.eligibleMaths && (
                        <p className="text-[11px] italic text-[#585C63]">{item.portalNote}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            {model.firstPickDisplay.showDarkBlueLegend && (
              <p
                className="text-xs font-semibold leading-snug pt-0.5 flex items-center gap-1.5"
                style={{ color: DARK_BLUE_FIRST_PICK_HEX }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: DARK_BLUE_FIRST_PICK_HEX }}
                />
                <span>{FIRST_PICK_LEGEND_TEXT}</span>
              </p>
            )}

            <PriorityColorLegend legend={model.priorityLegend} />

            {model.firstPickDisplay.freezeNote && (
              <p className="text-xs sm:text-[13px] font-bold text-[#1E3A8A] leading-relaxed pt-1">
                {model.firstPickDisplay.freezeNote}
              </p>
            )}

            {model.topPickDisplacedNote && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] sm:text-xs text-amber-900 leading-relaxed font-medium">
                {model.topPickDisplacedNote}
              </div>
            )}

            {model.nearHomeNote && (
              <p className="text-xs sm:text-[13px] font-bold text-[#DC2626] leading-relaxed pt-1">
                {model.nearHomeNote}
              </p>
            )}
          </section>

          {/* Alternative View (only when distinct second subject selected) */}
          {model.alternativeView && (
            <section className="space-y-3 pt-2">
              <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
                ALTERNATIVE VIEW: ACCORDING TO {model.alternativeView.subjectLabel.toUpperCase()}
              </h3>
              {isBeforeExam && <BeforeExamOfficialBanner />}
              <p className="text-xs italic text-[#585C63]">
                Reference ranking computed with {model.alternativeView.subjectLabel} as the first subject (Maths eligibility kept intact). Your saved preference order above remains unchanged.
              </p>
              <ol className="space-y-1.5 pl-2 sm:pl-4">
                {model.alternativeView.items.map((item) => {
                  const isFirstPick = isFirstPickMatch(
                    item,
                    model.altFirstPickDisplay?.activeFirstPickId ?? null
                  );
                  return (
                    <li
                      key={item.isGroupedBtech ? `alt-btech-group-${item.rank}` : `alt-prog-${item.programId}`}
                      className="flex items-baseline gap-2.5 text-xs sm:text-[13.5px] leading-relaxed"
                    >
                      <span className="w-6 shrink-0 text-black tabular-nums text-right">
                        {item.rank}.
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        {!item.eligibleMaths ? (
                          <span>
                            <span className="font-bold text-[#DC2626]">{item.programName}</span>
                            <span className="text-[#DC2626]">
                              {' '}
                              — Not eligible: needs Class 12 Maths
                            </span>
                          </span>
                        ) : (
                          <span className="text-black tabular-nums">
                            <span
                              style={isFirstPick ? { color: DARK_BLUE_FIRST_PICK_HEX } : undefined}
                              className={isFirstPick ? 'font-bold' : undefined}
                            >
                              {item.programName}
                            </span>
                            <SubjectBadgeDots badges={item.subjectBadges} />
                            {renderOrderSuffix(item)}
                          </span>
                        )}
                        {item.portalNote && item.eligibleMaths && (
                          <p className="text-[11px] italic text-[#585C63]">{item.portalNote}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {model.altFirstPickDisplay?.showDarkBlueLegend && (
                <p
                  className="text-xs font-semibold leading-snug pt-0.5 flex items-center gap-1.5"
                  style={{ color: DARK_BLUE_FIRST_PICK_HEX }}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: DARK_BLUE_FIRST_PICK_HEX }}
                  />
                  <span>{FIRST_PICK_LEGEND_TEXT}</span>
                </p>
              )}

              <PriorityColorLegend legend={model.priorityLegend} compact />

              {model.altFirstPickDisplay?.freezeNote && (
                <p className="text-xs sm:text-[13px] font-bold text-[#1E3A8A] leading-relaxed pt-1">
                  {model.altFirstPickDisplay.freezeNote}
                </p>
              )}

              {model.altTopPickDisplacedNote && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-[11px] sm:text-xs text-amber-900 leading-relaxed font-medium">
                  {model.altTopPickDisplacedNote}
                </div>
              )}
            </section>
          )}

          {model.customNotice?.position === 'after_preferences' && (
            <CustomAdminNoticeBox notice={model.customNotice} />
          )}

          {!isBeforeExam && (
            <>
          {/* 3. WHEN TO FREEZE OR FLOAT */}
          <section className="space-y-3 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              WHEN TO FREEZE OR FLOAT
            </h3>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              During IISER counselling, seat allotment progresses according to your preference order and seat availability. Since newer campuses and less-preferred programs generally close at lower ranks, many students first receive offers from institutes appearing lower in their preference list (commonly IISER Berhampur, IISER Tirupati, Economics programs, etc.) before potentially moving upward in later rounds.
            </p>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              If you receive a seat offer, you must first pay the Seat Acceptance Fee (SAF) to remain in the counselling process:
            </p>
            <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
              <li>₹{model.safGeneral.toLocaleString('en-IN')} for General / EWS / OBC-NCL / PwD / KM candidates</li>
              <li>₹{model.safReserved.toLocaleString('en-IN')} for SC / ST candidates</li>
            </ul>
            <p className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[11.5px] sm:text-[12.5px] font-medium leading-snug text-[#DC2626]">
              Important Notice: We do not guide, advise, or take responsibility for any student fee payment. Paying the Seat Acceptance Fee (SAF) to retain an allotted seat is entirely the student&apos;s own decision. Please verify the exact, latest fee amounts directly on the official website (iiseradmission.in) before making any payment.
            </p>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              Failure to pay the SAF within the prescribed deadline will result in cancellation of the offered seat and removal from subsequent counselling rounds.
            </p>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              After paying the SAF, you may choose one of the following options:
            </p>

            <div className="space-y-1.5">
              <p className="text-xs sm:text-[13.5px] font-bold text-black">FREEZE</p>
              <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                <li>Choose FREEZE if you are satisfied with the currently allotted institute/program.</li>
                <li>Your seat becomes final.</li>
                <li>You will not participate in any further counselling rounds.</li>
                <li>No further upgrades will be considered.</li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs sm:text-[13.5px] font-bold text-black">FLOAT</p>
              <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                <li>
                  Choose FLOAT if you wish to keep your current seat while remaining eligible for higher preferences listed above it in your preference order.
                </li>
                <li>Your current seat remains protected.</li>
                <li>
                  In subsequent rounds, you may be upgraded to a higher-preference institute/program if a vacancy becomes available.
                </li>
                <li>If you are upgraded, you give up your earlier seat.</li>
                <li className="font-semibold text-[#DC2626]">
                  Important: FLOAT is NOT a one-time setting. You must log in and actively re-select FLOAT (or FREEZE) in EVERY subsequent counselling round after each allotment; missing one round risks automatic withdrawal/cancellation.
                </li>
                <li>
                  Continue confirming FLOAT round-by-round until you receive a satisfactory allotment and choose FREEZE (or reach the final round).
                </li>
              </ul>
            </div>

            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              <strong>NSICGP Recommendation:</strong> In most cases, students should choose FLOAT unless they have already received their preferred institute/program and are completely satisfied with the allotment. This maximizes the possibility of securing the highest preference available at your rank while keeping the currently allotted seat safe.
            </p>

            <div className="py-2.5 border-y border-[#3B3838]">
              <p className="text-xs sm:text-[13px] text-[#3B3838] leading-relaxed">
                {renderLinkedText(model.counsellingNoticeLine, '#1D4ED8')}
              </p>
            </div>
          </section>

          {/* 4. COLLEGE-SPECIFIC JUSTIFICATIONS */}
          <section className="space-y-3 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              COLLEGE-SPECIFIC JUSTIFICATIONS
            </h3>
            <ol className="space-y-2.5 pl-2 sm:pl-4">
              {model.justifications.map((j) => (
                <li
                  key={j.rank}
                  className="flex items-baseline gap-2.5 text-xs sm:text-[13.5px] leading-relaxed text-black"
                >
                  <span className="w-6 shrink-0 tabular-nums text-right">{j.rank}.</span>
                  <div className="min-w-0">
                    {!j.eligibleMaths ? (
                      <>
                        <span className="font-bold text-[#DC2626]">{j.programName}</span>
                        <span className="text-[#DC2626]">
                          {' '}
                          (Not eligible: needs Class 12 Maths):{' '}
                        </span>
                        <span>{renderLinkedText(j.body, '#1D4ED8')}</span>
                      </>
                    ) : (
                      <span>
                        <strong>{j.programName}:</strong> {renderLinkedText(j.body, '#1D4ED8')}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* 5. FINAL COUNSELLING ADVICE */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              FINAL COUNSELLING ADVICE
            </h3>
            <div className="space-y-2 text-xs sm:text-[13.5px] leading-relaxed text-black">
              {model.counsellingAdviceParas.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>

          {/* 6. FINAL CAREER ADVICE */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              FINAL CAREER ADVICE
            </h3>
            <div className="space-y-2 text-xs sm:text-[13.5px] leading-relaxed text-black">
              {model.careerAdviceParas.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>

          {/* 7. YOUR QUIZ ANSWERS AND SUMMARY */}
          <section className="space-y-4 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              YOUR QUIZ ANSWERS AND SUMMARY
            </h3>

            {(model.notices.length > 0 || model.nirfReminder) && (
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-black">What We Noticed</p>
                <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                  {model.notices.map((n, i) => (
                    <li key={i}>{renderLinkedText(n, '#1D4ED8')}</li>
                  ))}
                  {model.nirfReminder && (
                    <li>Check the latest NIRF list at nirfindia.org before final locking.</li>
                  )}
                </ul>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm font-bold text-black">Your Top 3</p>
              <div className="space-y-2.5">
                {model.top3Highlights.map((item, idx) => (
                  <div
                    key={item.isGroupedBtech ? `top3-btech-group-${idx}` : `top3-prog-${item.programId}`}
                    className="space-y-0.5"
                  >
                    {!item.eligibleMaths ? (
                      <p className="text-xs sm:text-[13.5px] font-bold">
                        <span className="text-black">#{idx + 1} </span>
                        <span className="text-[#DC2626]">{item.programName}</span>
                        <span className="font-normal text-[#DC2626]">
                          {' '}
                          — Not eligible: needs Class 12 Maths
                        </span>
                      </p>
                    ) : (
                      <p className="text-xs sm:text-[13.5px] font-bold text-black tabular-nums">
                        #{idx + 1} {item.programName}
                        {item.chanceSummary
                          ? ` (${item.chanceSummary})`
                          : item.chanceLabel
                            ? ` (Chance: ${item.chanceLabel})`
                            : ''}
                      </p>
                    )}
                    <p className="pl-3.5 text-xs sm:text-[13px] text-[#3B3838]">
                      {item.reasons.join(' ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {renderQuizAnswersBlock(model)}

            {model.studentNotes && (
              <div className="space-y-1">
                <p className="text-sm font-bold text-black">Your Questions / Notes</p>
                <p className="text-xs sm:text-[13.5px] text-black whitespace-pre-wrap">
                  {model.studentNotes}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-sm font-bold text-black">Counselling Next Steps</p>
              <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                {model.roundTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-bold text-black">Document Checklist</p>
              <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                {model.documentChecklist.map((docItem, idx) => (
                  <li key={idx}>[ ] {renderLinkedText(docItem, '#1D4ED8')}</li>
                ))}
              </ul>
            </div>

            {model.deadlines.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-black">Key Counselling Milestones</p>
                <ul className="list-disc pl-5 sm:pl-8 space-y-1 text-xs sm:text-[13.5px] text-black break-words">
                  {model.deadlines.map((d, idx) => (
                    <li key={idx}>
                      {d.label}: {renderLinkedText(d.dateText, '#1D4ED8')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 8. OTHER INSTITUTIONS ACCEPTING IAT SCORES */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              IMPORTANT NOTE REGARDING OTHER INSTITUTIONS ACCEPTING IAT SCORES
            </h3>
            <ol className="space-y-2 pl-2 sm:pl-4 text-xs sm:text-[13.5px] leading-relaxed text-black">
              {model.otherInstClauses.map((clause, i) => (
                <li key={i} className="flex items-baseline gap-2.5">
                  <span className="w-6 shrink-0 tabular-nums text-right">{i + 1}.</span>
                  <span>{clause}</span>
                </li>
              ))}
            </ol>
          </section>
            </>
          )}

          {isBeforeExam && (
            <section className="space-y-3 pt-2">
              <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
                YOUR QUIZ ANSWERS
              </h3>
              {renderQuizAnswersBlock(model)}
            </section>
          )}

          {/* 9. TERMS & CONDITIONS AND DISCLAIMER */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              TERMS &amp; CONDITIONS AND DISCLAIMER
            </h3>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black">
              This IATX Edge / NSICGP (Netaji Subhas IISER Counselling Guide Premium) advisory report is generated from the quiz inputs provided in the app under the following advisory terms:
            </p>
            <ol className="space-y-2 pl-2 sm:pl-4 text-xs sm:text-[13.5px] leading-relaxed text-black">
              {model.termsClauses.map((clause, i) => (
                <li key={i} className="flex items-baseline gap-2.5">
                  <span className="w-6 shrink-0 tabular-nums text-right">{i + 1}.</span>
                  <span>{clause}</span>
                </li>
              ))}
            </ol>
            <p className="text-xs sm:text-[13.5px] leading-relaxed text-black pt-1">
              NSICGP is a guidance initiative intended to assist students in making informed decisions. Admission to any institution is determined solely by official counselling authorities and the student&apos;s eligibility, rank, category, verified documents, and choices.
            </p>
            <div className="space-y-2 pt-2 text-xs sm:text-[13.5px] leading-relaxed font-bold text-[#8B0000]">
              <p>{model.disclaimerHeading}</p>
              {model.disclaimerParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>

          {/* 10. IMPORTANT LINKS */}
          <section className="space-y-2.5 pt-2">
            <h3 className="text-lg sm:text-[22px] font-normal tracking-wide text-[#3B3838] uppercase">
              IMPORTANT LINKS
            </h3>
            <ul className="space-y-1.5 text-xs sm:text-[13.5px]">
              {model.importantLinks.map((link) => (
                <li key={link.label} className="break-words">
                  <strong className="text-black">{link.label}: </strong>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1D4ED8] underline break-all"
                  >
                    {link.url}
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Optional Admin Footer Custom Notice */}
          {model.customNotice?.position === 'footer' && (
            <div className="pt-2">
              <CustomAdminNoticeBox notice={model.customNotice} />
            </div>
          )}

          {/* Sheet Footer */}
          <div className="pt-4 mt-4 border-t border-[#ECEEF1] text-[11px] text-[#585C63]">
            Estimate, not a guarantee. Living in a state gives no admission advantage.
          </div>
        </article>
      </div>
    </div>
  );
}
