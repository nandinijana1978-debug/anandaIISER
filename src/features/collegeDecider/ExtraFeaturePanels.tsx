import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Check,
  Download,
  ExternalLink,
  FileCheck2,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { CHANNEL, publicAsset } from '../../data/channelData';
import {
  areDoxSelectionsComplete,
  buildDoxChecklistModel,
  DOX_CATEGORY_OPTIONS,
  DOX_DROPPER_YEAR_OPTIONS,
  DOX_EMPTY_SELECTIONS,
  DOX_STATUS_OPTIONS,
  type DoxCategory,
  type DoxDropperYears,
  type DoxSelections,
  type DoxStatus,
} from './doxChecklistContent';
import { downloadDoxChecklistPdf } from './doxChecklistPdf';
import {
  ALT_EMPTY_SELECTIONS,
  ALT_INTEREST_OPTIONS,
  ALT_STAGE_OPTIONS,
  buildAltPathsModel,
  type AltPathInterest,
  type AltPathSelections,
  type AltPathStage,
} from './alternatePathsContent';
import { downloadAltPathsPdf } from './alternatePathsPdf';

export type CollegeDeciderExtraSection = 'dox_documents' | 'alternate_careers';

const HANDOFF_STORAGE_KEY = 'iatx_college_decider_section';
let inMemorySectionHandoff: CollegeDeciderExtraSection | null = null;

/**
 * Queues a one-shot section handoff so opening College Decider from a
 * Counselling page feature card jumps straight to DOX Document List or
 * Alternate Career Guidance without affecting normal visits.
 */
export function requestCollegeDeciderSection(section: CollegeDeciderExtraSection): void {
  inMemorySectionHandoff = section;
  try {
    window.sessionStorage.setItem(HANDOFF_STORAGE_KEY, section);
  } catch {
    // Fallback to in-memory handoff when storage is restricted
  }
}

/**
 * Reads and immediately clears the one-shot section handoff request.
 */
export function consumeCollegeDeciderSectionRequest(): CollegeDeciderExtraSection | null {
  let section: CollegeDeciderExtraSection | null = inMemorySectionHandoff;
  inMemorySectionHandoff = null;
  try {
    const stored = window.sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (stored === 'dox_documents' || stored === 'alternate_careers') {
      section = stored;
    }
    window.sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
  return section;
}

/* ========================================================================= */
/* 1. DOX - Document List for IISER (3-Question Checklist — Subscriber Only) */
/* ========================================================================= */

const DOX_SELECTIONS_STORAGE_KEY = 'iatx_dox_selections_v1';

function readSavedDoxSelections(): DoxSelections {
  try {
    const raw = window.localStorage.getItem(DOX_SELECTIONS_STORAGE_KEY);
    if (!raw) return { ...DOX_EMPTY_SELECTIONS };
    const parsed = JSON.parse(raw) as Partial<DoxSelections>;
    const validCategories: DoxCategory[] = ['General', 'OBC-NCL', 'EWS', 'SC', 'ST'];
    const validStatuses: DoxStatus[] = ['Fresher', 'Dropper'];
    const validYears: DoxDropperYears[] = ['1 year', '2 years', '3 or more years'];

    const category =
      parsed.category && validCategories.includes(parsed.category)
        ? parsed.category
        : null;
    const status =
      parsed.status && validStatuses.includes(parsed.status) ? parsed.status : null;
    const dropperYears =
      status === 'Dropper' &&
      parsed.dropperYears &&
      validYears.includes(parsed.dropperYears)
        ? parsed.dropperYears
        : null;

    return {
      category,
      hasPwd: Boolean(parsed.hasPwd),
      isKashmiriMigrant: Boolean(parsed.isKashmiriMigrant),
      status,
      dropperYears,
    };
  } catch {
    return { ...DOX_EMPTY_SELECTIONS };
  }
}

function writeSavedDoxSelections(selections: DoxSelections): void {
  try {
    window.localStorage.setItem(DOX_SELECTIONS_STORAGE_KEY, JSON.stringify(selections));
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

export function DoxDocumentListPanel() {
  const [selections, setSelections] = useState<DoxSelections>(() =>
    readSavedDoxSelections()
  );
  const [brandImgFailed, setBrandImgFailed] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<Date>(() => new Date());

  const updateSelections = (updater: (prev: DoxSelections) => DoxSelections) => {
    setPdfError(null);
    setGeneratedAt(new Date());
    setSelections((prev) => {
      const next = updater(prev);
      writeSavedDoxSelections(next);
      return next;
    });
  };

  const handleReset = () => {
    setPdfError(null);
    setGeneratedAt(new Date());
    setSelections({ ...DOX_EMPTY_SELECTIONS });
    try {
      window.localStorage.removeItem(DOX_SELECTIONS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const isComplete = areDoxSelectionsComplete(selections);

  const model = useMemo(() => {
    if (!isComplete) return null;
    return buildDoxChecklistModel(selections, generatedAt);
  }, [isComplete, selections, generatedAt]);

  const handleDownloadPdf = async () => {
    if (!model || pdfGenerating) return;
    setPdfError(null);
    setPdfGenerating(true);
    try {
      await downloadDoxChecklistPdf(model);
    } catch {
      setPdfError(
        'Could not generate the PDF right now. Please try the Print / Save PDF button to save your checklist from the preview.'
      );
    } finally {
      setPdfGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Header (hidden when printing) */}
      <div className="decider-no-print flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-[#1a38ff] text-white text-[10.5px] font-mono font-bold uppercase tracking-wider">
              Subscriber Only
            </span>
          </div>
          <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#0F171E] leading-tight flex items-center gap-2.5">
            <FileCheck2 className="w-6 h-6 text-[#1D4ED8] shrink-0" aria-hidden="true" />
            <span>DOX – Document List for IISER</span>
          </h2>
          <p className="text-[14px] text-[#475569] leading-relaxed max-w-2xl">
            Answer three quick questions to preview and download your personalised IISER Counselling Document Checklist PDF.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] text-[14px] font-semibold cursor-pointer transition-colors self-start shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Part 1: Three Quick Questions Only (hidden when printing) */}
      <div className="decider-no-print space-y-5">
        {/* Question 1: Category + Optional PwD & KM checkboxes */}
        <fieldset className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3.5">
          <legend className="px-1 text-[15px] font-bold text-[#0F171E]">
            1. What is your category?
          </legend>

          <div
            role="radiogroup"
            aria-label="Category"
            className="grid grid-cols-2 sm:grid-cols-5 gap-2.5"
          >
            {DOX_CATEGORY_OPTIONS.map((opt) => {
              const selected = selections.category === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    updateSelections((prev) => ({
                      ...prev,
                      category: opt.value,
                    }))
                  }
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-[14px] font-semibold text-left sm:text-center flex flex-col items-start sm:items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    selected
                      ? 'bg-[#0F171E] text-white border-[#0F171E]'
                      : 'bg-white text-[#0F171E] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <span className="text-[11px] font-normal text-white/90 inline-flex items-center gap-1">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0F171E] flex items-center gap-3 cursor-pointer text-[14px] text-[#0F171E] font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1D4ED8]">
              <input
                type="checkbox"
                checked={selections.hasPwd}
                onChange={(e) =>
                  updateSelections((prev) => ({
                    ...prev,
                    hasPwd: e.target.checked,
                  }))
                }
                className="w-5 h-5 accent-[#0F171E] shrink-0 cursor-pointer"
              />
              <span className="leading-snug">
                I also have a PwD certificate
                {selections.hasPwd && (
                  <span className="ml-1.5 text-[12px] font-bold text-[#0F171E]">(Selected)</span>
                )}
              </span>
            </label>

            <label className="min-h-[48px] px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] hover:border-[#0F171E] flex items-center gap-3 cursor-pointer text-[14px] text-[#0F171E] font-medium transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1D4ED8]">
              <input
                type="checkbox"
                checked={selections.isKashmiriMigrant}
                onChange={(e) =>
                  updateSelections((prev) => ({
                    ...prev,
                    isKashmiriMigrant: e.target.checked,
                  }))
                }
                className="w-5 h-5 accent-[#0F171E] shrink-0 cursor-pointer"
              />
              <span className="leading-snug">
                I am a Kashmiri Migrant (KM) candidate
                {selections.isKashmiriMigrant && (
                  <span className="ml-1.5 text-[12px] font-bold text-[#0F171E]">(Selected)</span>
                )}
              </span>
            </label>
          </div>
        </fieldset>

        {/* Question 2: Status (Fresher / Dropper) */}
        <fieldset className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <legend className="px-1 text-[15px] font-bold text-[#0F171E]">
            2. What is your status?
          </legend>

          <div
            role="radiogroup"
            aria-label="Admission status"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          >
            {DOX_STATUS_OPTIONS.map((opt) => {
              const selected = selections.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    updateSelections((prev) => ({
                      ...prev,
                      status: opt.value,
                      dropperYears: opt.value === 'Dropper' ? prev.dropperYears : null,
                    }))
                  }
                  className={`min-h-[60px] px-4 py-3 rounded-xl border text-left flex flex-col justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    selected
                      ? 'bg-[#0F171E] text-white border-[#0F171E]'
                      : 'bg-white text-[#0F171E] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span className="text-[15px] font-bold inline-flex items-center gap-2">
                    <span>{opt.label}</span>
                    {selected && (
                      <span className="text-[11px] font-normal text-white/90 inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Selected
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[13px] leading-snug ${
                      selected ? 'text-white/85' : 'text-[#475569]'
                    }`}
                  >
                    {opt.helper}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Question 3: Only shown if Dropper */}
        {selections.status === 'Dropper' && (
          <fieldset className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
            <legend className="px-1 text-[15px] font-bold text-[#0F171E]">
              3. How many years of gap after Class 12?
            </legend>

            <div
              role="radiogroup"
              aria-label="Number of gap years"
              className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            >
              {DOX_DROPPER_YEAR_OPTIONS.map((opt) => {
                const selected = selections.dropperYears === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() =>
                      updateSelections((prev) => ({
                        ...prev,
                        dropperYears: opt.value,
                      }))
                    }
                    className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-[14px] font-semibold flex flex-col items-start sm:items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                      selected
                        ? 'bg-[#0F171E] text-white border-[#0F171E]'
                        : 'bg-white text-[#0F171E] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {selected && (
                      <span className="text-[11px] font-normal text-white/90 inline-flex items-center gap-1">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <p className="text-[13px] text-[#475569]">
          Nothing you select here is saved to our servers.
        </p>
      </div>

      {/* Empty State Before Required Selections Are Given */}
      {!model && (
        <div
          role="status"
          className="decider-no-print rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] px-5 py-10 text-center space-y-2"
        >
          <p className="text-[16px] font-semibold text-[#0F171E]">
            Choose your options to see your checklist.
          </p>
          <p className="text-[14px] text-[#475569]">
            Select your category and status{selections.status === 'Dropper' ? ' (plus gap years)' : ''} above to preview and download your A4 PDF.
          </p>
        </div>
      )}

      {/* Part 2 & 3: Live A4 Preview + Download PDF (reusing existing preview/print styling & jsPDF engine) */}
      {model && (
        <div className="decider-a4-print-root flex flex-col gap-4 pt-2 border-t border-[#E2E8F0]">
          {/* Action Toolbar (hidden when printing) */}
          <div className="decider-no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[13px] sm:text-sm text-[#334155] font-medium break-words">
                A4 Checklist Preview ·{' '}
                <strong className="text-[#0F171E] break-all">{model.filename}</strong>
              </p>
              <p className="text-[12px] text-[#64748B]">
                Generated locally on your device · {model.cycleLabel} · {model.versionLabel}
              </p>
            </div>

            <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-[14px] font-semibold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Print / Save PDF</span>
              </button>

              <button
                type="button"
                disabled={pdfGenerating}
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-60 text-white text-[14px] font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
              </button>
            </div>
          </div>

          {pdfError && (
            <div
              role="alert"
              className="decider-no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-[13.5px] text-red-900"
            >
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{pdfError}</span>
            </div>
          )}

          {/* A4 Sheet Preview (matches existing PdfA4Preview styling; B&W printable) */}
          <div className="bg-[#F4F5F7] rounded-2xl p-1.5 sm:p-5 print:bg-white print:p-0 print:rounded-none overflow-x-hidden">
            <article
              aria-label="IISER Counselling Document Checklist A4 Preview"
              className="decider-a4-sheet relative bg-white text-black max-w-[794px] mx-auto border border-[#D4D4D8] shadow-[0_14px_38px_-22px_rgba(15,23,42,0.18)] px-4 py-5 sm:px-12 sm:py-10 print:border-0 print:shadow-none print:px-0 print:py-0 space-y-5"
            >
              {/* Letterhead (matches source PDF NSICGP Doc GUIDE1 + College Decider verified stamp badge) */}
              <div className="flex items-start justify-between gap-2.5 sm:gap-4 pb-3 border-b border-[#D4D4D8]">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-md overflow-hidden border border-[#D4D4D8] bg-[#F8F9FA] flex items-center justify-center shrink-0">
                  {!brandImgFailed ? (
                    <img
                      src={CHANNEL.mentorAvatarUrl}
                      alt={model.brandTopRight}
                      referrerPolicy="no-referrer"
                      onError={() => setBrandImgFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <img
                      src={publicAsset('pwa-192x192.png')}
                      alt={model.brandTopRight}
                      onError={() => setBrandImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 min-w-0 sm:shrink-0">
                  <div className="text-right leading-tight">
                    <div className="text-[13px] sm:text-sm font-semibold text-black">
                      {model.brandTopRight}
                    </div>
                    <div className="text-[10px] sm:text-[10.5px] font-bold tracking-wide text-[#3B3838] mt-0.5 uppercase">
                      {model.brandSubLabel}
                    </div>
                    <div className="text-[10px] text-[#52525B] mt-0.5">
                      {model.cycleLabel} · {model.versionLabel}
                    </div>
                  </div>
                  {model.includeVerifiedStamp && (
                    <img
                      src={CHANNEL.verifiedSealUrl}
                      alt="IATX Edge NSICGP IISER Counseling Stamp"
                      className="w-12 h-12 sm:w-[70px] sm:h-[70px] object-contain mix-blend-multiply -rotate-3 select-none pointer-events-none shrink-0"
                    />
                  )}
                </div>
              </div>

              {/* Centered Wordmark & Title Block */}
              <div className="text-center space-y-1.5 pt-1">
                <p className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-black">
                  {model.brandWordmarkMain}{' '}
                  <span className="italic font-normal text-[#949494]">
                    {model.brandWordmarkSuffix}
                  </span>
                </p>
                <p className="text-[10.5px] sm:text-[11.5px] tracking-[0.04em] uppercase text-black">
                  {model.brandFullName}
                </p>
                <h3 className="font-display text-xl sm:text-[26px] font-bold text-black pt-2 leading-tight">
                  {model.title}
                </h3>
                <p className="text-[13.5px] sm:text-[15px] font-bold text-[#2D2D2D]">
                  {model.subtitle}
                </p>
              </div>

              {/* "Your selections" Summary Box */}
              <div className="rounded-lg border border-[#8A8A8A] bg-[#FAFAFA] px-4 py-3.5 space-y-1.5 text-[13.5px] sm:text-[14px]">
                <p className="font-bold text-black">Your selections</p>
                <div className="space-y-1 text-black">
                  {model.selectionSummaryLines.map((row) => (
                    <p key={row.label} className="break-words">
                      <strong>{row.label}:</strong> {row.value}
                    </p>
                  ))}
                </div>
                <p className="pt-1.5 border-t border-[#E4E4E7] text-[12px] text-[#3F3F46]">
                  Generated on {model.generatedDateLabel} · {model.versionLabel} · Content last checked: {model.lastCheckedDate}
                </p>
              </div>

              {/* Sections 1–8 */}
              {model.sections.map((section) => {
                const isNotRequired = section.id === 'section-6';
                const isBullet = section.listStyle === 'bullet';
                return (
                  <section key={section.id} className="space-y-3 pt-1">
                    <h4 className="font-display text-[17px] sm:text-[20px] font-bold pb-1 border-b border-[#D4D4D8] break-after-avoid leading-snug">
                      {section.headingSegments.map((seg, sIdx) => (
                        <span
                          key={sIdx}
                          className={
                            seg.accent === 'green'
                              ? 'text-[#16A34A]'
                              : seg.accent === 'red'
                                ? 'text-[#B91C1C]'
                                : 'text-[#2D2D2D]'
                          }
                        >
                          {seg.text}
                        </span>
                      ))}
                    </h4>

                    {section.intro && (
                      <p className="text-[13.5px] sm:text-[14px] text-[#262626] leading-relaxed">
                        {section.intro}
                      </p>
                    )}

                    {section.smallTextNote && (
                      <p className="text-[12.5px] sm:text-[13px] italic text-[#3F3F46]">
                        {section.smallTextNote}
                      </p>
                    )}

                    {section.plainParagraphs &&
                      section.plainParagraphs.map((p, idx) => (
                        <p
                          key={idx}
                          className="text-[13.5px] sm:text-[14px] text-black leading-relaxed"
                        >
                          {p}
                        </p>
                      ))}

                    {/* Numbered or bullet lists — NO checkboxes */}
                    {section.items && section.items.length > 0 && (
                      isBullet ? (
                        <ul className="list-disc pl-5 sm:pl-6 space-y-1.5">
                          {section.items.map((item) => (
                            <li
                              key={item.id}
                              className={`break-inside-avoid text-black leading-snug ${
                                isNotRequired
                                  ? 'text-[12.5px] sm:text-[13px]'
                                  : 'text-[13.5px] sm:text-[14px]'
                              }`}
                            >
                              <span className="break-words">{item.text}</span>
                              {item.subtext && (
                                <p className="text-[12px] italic text-[#3F3F46] leading-snug mt-0.5">
                                  {item.subtext}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <ol className="space-y-2 pl-0.5">
                          {section.items.map((item, idx) => (
                            <li
                              key={item.id}
                              className="flex items-baseline gap-2.5 break-inside-avoid text-[13.5px] sm:text-[14px] text-black leading-snug"
                            >
                              <span className="w-5 shrink-0 text-right tabular-nums text-black font-medium">
                                {idx + 1}.
                              </span>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <span className="break-words">{item.text}</span>
                                {item.subtext && (
                                  <p className="text-[12.5px] italic text-[#3F3F46] leading-snug">
                                    {item.subtext}
                                  </p>
                                )}
                              </div>
                            </li>
                          ))}
                        </ol>
                      )
                    )}

                    {section.formatGuidance && (
                      <div className="rounded-lg border border-[#94A3B8] bg-[#F8FAFC] px-4 py-3 space-y-2 text-[12.5px] sm:text-[13px] text-black leading-relaxed break-inside-avoid">
                        <p className="font-bold">{section.formatGuidance.summary}</p>
                        <p className="text-[#27272A]">{section.formatGuidance.sizeNote}</p>
                        <p className="break-words">
                          <strong>Suggested digital file names:</strong>{' '}
                          <span className="font-mono text-[12px]">
                            {section.formatGuidance.suggestedFilenames.join(', ')}
                          </span>
                        </p>
                        <p className="italic text-[#3F3F46]">
                          {section.formatGuidance.filenameNote}
                        </p>
                      </div>
                    )}

                    {/* Step-by-step Physical Verification blocks */}
                    {section.verificationSteps && section.verificationSteps.length > 0 && (
                      <div className="space-y-3">
                        {section.verificationSteps.map((step) => (
                          <div
                            key={step.stepNumber}
                            className="rounded-md border border-[#A0AEC0] border-l-4 border-l-[#16A34A] bg-[#F9FAFB] px-3.5 py-3 space-y-1.5 break-inside-avoid"
                          >
                            <h5 className="text-[13.5px] sm:text-[14.5px] font-bold text-black leading-snug">
                              {step.stepNumber}: {step.title}
                            </h5>
                            {step.note && (
                              <p className="text-[12px] italic text-[#4B5563] leading-snug">
                                {step.note}
                              </p>
                            )}
                            <ul className="list-disc pl-5 space-y-1 text-[12.5px] sm:text-[13.5px] text-[#18181B] leading-snug marker:text-[#16A34A]">
                              {step.items.map((entry, eIdx) => (
                                <li key={eIdx} className="break-words">
                                  {entry}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    )}

                    {section.highlightedAdvice && (
                      <div
                        role="note"
                        className={`rounded-md px-3.5 py-2.5 text-[13px] sm:text-[13.5px] leading-relaxed break-inside-avoid ${
                          section.highlightedAdvice.tone === 'yellow'
                            ? 'border border-[#A16207] border-l-4 border-l-[#B91C1C] bg-[#FEF08A] text-[#B91C1C] font-bold'
                            : 'border border-black border-l-4 bg-[#F4F4F5] text-black'
                        }`}
                      >
                        <strong>
                          {section.highlightedAdvice.label === 'NB'
                            ? 'NB : '
                            : `${section.highlightedAdvice.label}: `}
                        </strong>
                        {section.highlightedAdvice.text}
                      </div>
                    )}

                    {section.notices &&
                      section.notices.map((notice, nIdx) => {
                        const isYellow = notice.tone === 'yellow';
                        const isImportant = notice.label === 'IMPORTANT';
                        const prefix = notice.label === 'NB' ? 'NB : ' : `${notice.label}: `;
                        return (
                          <div
                            key={nIdx}
                            role="note"
                            className={`rounded-md px-3.5 py-2.5 text-[13px] sm:text-[13.5px] leading-relaxed break-inside-avoid ${
                              isYellow
                                ? 'border border-[#A16207] border-l-4 border-l-[#B91C1C] bg-[#FEF08A] text-[#B91C1C] font-bold'
                                : isImportant
                                  ? 'border border-black border-l-4 bg-[#F4F4F5] text-black'
                                  : 'border border-[#71717A] bg-[#FAFAFA] text-black'
                            }`}
                          >
                            <strong>{prefix}</strong>
                            {notice.text}
                          </div>
                        );
                      })}

                    {section.officialLinks &&
                      section.officialLinks.map((link) => (
                        <div key={link.url} className="space-y-1 text-[13.5px] sm:text-[14px]">
                          <p className="break-words">
                            <strong>{link.label}:</strong>{' '}
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline text-[#1D4ED8] inline-flex items-center gap-1 break-all"
                            >
                              <span>{link.url}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </a>
                          </p>
                          <p className="text-[#27272A] leading-relaxed">{link.guidance}</p>
                        </div>
                      ))}

                    {section.doubleCheckSteps && (
                      <div className="space-y-1.5 text-[13.5px] sm:text-[14px] text-black">
                        <p className="font-bold">How to double-check:</p>
                        <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                          {section.doubleCheckSteps.map((step, sIdx) => (
                            <li key={sIdx} className="break-words">
                              {step}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {section.overrideLine && (
                      <p className="text-[13px] sm:text-[13.5px] font-bold text-black leading-snug">
                        {section.overrideLine}
                      </p>
                    )}
                  </section>
                );
              })}

              {/* Closing Motivational Banner (mirrors Page 2 of NSICGP Doc GUIDE1) */}
              <div className="py-3 text-center break-inside-avoid">
                <p className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-[#B91C1C]">
                  {model.closingCheerLine}
                </p>
              </div>

              {/* Boxed Disclaimer (always shown, never removed) */}
              <section
                aria-label="Disclaimer"
                className="rounded-lg border-2 border-black bg-[#F4F4F5] px-4 py-4 space-y-2.5 text-[12.5px] sm:text-[13px] text-black leading-relaxed break-inside-avoid"
              >
                <h4 className="font-display text-[14.5px] sm:text-[15.5px] font-bold uppercase tracking-wide text-black">
                  {model.disclaimer.heading}
                </h4>
                {model.disclaimer.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                <p className="font-bold pt-1">{model.disclaimer.privacyLine}</p>
              </section>

              {/* Document Footer */}
              <div className="pt-3 border-t border-[#D4D4D8] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#52525B]">
                <span>
                  NSICGP / {model.brandTopRight} · {model.title}
                </span>
                <span>{model.cycleLabel}</span>
              </div>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================================= */
/* 2. Alternate Career Paths / Backup Plans (Evergreen PDF — FREE)           */
/* ========================================================================= */

export function AlternateCareerGuidancePanel() {
  const [selections, setSelections] = useState<AltPathSelections>(() => ({
    ...ALT_EMPTY_SELECTIONS,
  }));
  const [generatedAt, setGeneratedAt] = useState<Date>(() => new Date());
  const [heroImgError, setHeroImgError] = useState(false);
  const [brandImgFailed, setBrandImgFailed] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const updateSelections = (updater: (prev: AltPathSelections) => AltPathSelections) => {
    setPdfError(null);
    setGeneratedAt(new Date());
    setSelections(updater);
  };

  const handleReset = () => {
    setPdfError(null);
    setGeneratedAt(new Date());
    setSelections({ ...ALT_EMPTY_SELECTIONS });
  };

  const model = useMemo(() => buildAltPathsModel(selections, generatedAt), [
    selections,
    generatedAt,
  ]);

  const isFocusInterest =
    selections.interest === 'research_science' ||
    selections.interest === 'engineering_tech';

  const handleDownloadPdf = async () => {
    if (pdfGenerating) return;
    setPdfError(null);
    setPdfGenerating(true);
    try {
      await downloadAltPathsPdf(model, selections.interest);
    } catch {
      setPdfError(
        'Could not generate the PDF right now. Please use the Print / Save as PDF button to save your guide from the preview.'
      );
    } finally {
      setPdfGenerating(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Screen Header with responsive crossroads illustration (hidden when printing) */}
      <div className="decider-no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-mono font-bold uppercase tracking-wider text-[#065F46]">
              FREE
            </span>
          </div>
          <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#0F171E] leading-tight flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[#059669] shrink-0" aria-hidden="true" />
            <span>Alternate Career Paths &amp; Backup Plans</span>
          </h2>
          <p className="text-[14px] text-[#475569] leading-relaxed max-w-2xl">
            Optionally choose your stage and interest to tailor the live preview, then download your A4 Backup Guidance PDF.
          </p>
        </div>

        <div className="shrink-0 flex flex-col sm:flex-row items-center gap-3">
          {!heroImgError && (
            <img
              src={publicAsset('assets/aistudio/Career_Paths_Crossroads_Sticker__1__3c50fce0.png')}
              alt="Student weighing alternate career paths across coding, data, chemistry, and research"
              onError={() => setHeroImgError(true)}
              className="w-[144px] sm:w-[152px] md:w-[176px] max-w-full h-auto object-contain select-none pointer-events-none"
            />
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] text-[14px] font-semibold cursor-pointer transition-colors self-stretch sm:self-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Two optional choices only — no personal details, no server storage */}
      <div className="decider-no-print space-y-4">
        <fieldset className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <legend className="px-1 text-[15px] font-bold text-[#0F171E]">
            1. Where are you now? <span className="text-[13px] font-normal text-[#475569]">(Optional)</span>
          </legend>
          <div
            role="radiogroup"
            aria-label="Where are you now"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            {ALT_STAGE_OPTIONS.map((opt) => {
              const selected = selections.stage === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    updateSelections((prev) => ({
                      ...prev,
                      stage: prev.stage === opt.value ? null : (opt.value as AltPathStage),
                    }))
                  }
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-[14px] font-semibold flex flex-col items-start sm:items-center justify-center gap-0.5 text-left sm:text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    selected
                      ? 'bg-[#0F171E] text-white border-[#0F171E]'
                      : 'bg-white text-[#0F171E] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <span className="text-[11px] font-normal text-white/90 inline-flex items-center gap-1">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-3">
          <legend className="px-1 text-[15px] font-bold text-[#0F171E]">
            2. What interests you most? <span className="text-[13px] font-normal text-[#475569]">(Optional)</span>
          </legend>
          <div
            role="radiogroup"
            aria-label="What interests you most"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            {ALT_INTEREST_OPTIONS.map((opt) => {
              const selected = selections.interest === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    updateSelections((prev) => ({
                      ...prev,
                      interest:
                        prev.interest === opt.value ? null : (opt.value as AltPathInterest),
                    }))
                  }
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-[14px] font-semibold flex flex-col items-start sm:items-center justify-center gap-0.5 text-left sm:text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    selected
                      ? 'bg-[#0F171E] text-white border-[#0F171E]'
                      : 'bg-white text-[#0F171E] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <span className="text-[11px] font-normal text-white/90 inline-flex items-center gap-1">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Selected
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <p className="text-[14px] text-[#475569]">
          Nothing you select here is saved to our servers.
        </p>
      </div>

      {/* Live A4 Preview + Action Toolbar (reusing existing preview/print styling & jsPDF engine) */}
      <div className="decider-a4-print-root flex flex-col gap-4 pt-2 border-t border-[#E2E8F0]">
        <div className="decider-no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[14px] text-[#334155] font-medium break-words">
              A4 Guide Preview ·{' '}
              <strong className="text-[#0F171E] break-all">{model.filename}</strong>
            </p>
            <p className="text-[13px] text-[#64748B]">
              Generated locally on your device · No personal data required
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-[14px] font-semibold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>

            <button
              type="button"
              disabled={pdfGenerating}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-60 text-white text-[14px] font-bold cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>

        {pdfError && (
          <div
            role="alert"
            className="decider-no-print rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-[14px] text-red-900"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-1" aria-hidden="true" />
            <span>{pdfError}</span>
          </div>
        )}

        {/* A4 Sheet Preview (NO round badge or seal; readable at 360px+) */}
        <div className="bg-[#F4F5F7] rounded-2xl p-1.5 sm:p-5 print:bg-white print:p-0 print:rounded-none overflow-x-hidden">
          <article
            aria-label="Alternate Career Paths: Backup Guidance A4 Preview"
            className="decider-a4-sheet relative bg-white text-black max-w-[794px] mx-auto border border-[#D4D4D8] shadow-[0_14px_38px_-22px_rgba(15,23,42,0.18)] px-3.5 py-5 sm:px-12 sm:py-10 print:border-0 print:shadow-none print:px-0 print:py-0 space-y-5 overflow-x-hidden"
          >
            {/* Header (matching checklist PDF style — NO round seal/badge) */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#D4D4D8]">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-md overflow-hidden border border-[#D4D4D8] bg-[#F8F9FA] flex items-center justify-center shrink-0">
                {!brandImgFailed ? (
                  <img
                    src={CHANNEL.mentorAvatarUrl}
                    alt={model.brandTopRight}
                    referrerPolicy="no-referrer"
                    onError={() => setBrandImgFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <img
                    src={publicAsset('pwa-192x192.png')}
                    alt={model.brandTopRight}
                    onError={() => setBrandImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="text-right leading-tight">
                <div className="text-[14px] font-semibold text-black">{model.brandTopRight}</div>
                <div className="text-[11px] font-bold tracking-wide text-[#3B3838] mt-0.5 uppercase">
                  {model.brandSubLabel}
                </div>
              </div>
            </div>

            {/* Centered Wordmark & Title Block */}
            <div className="text-center space-y-1.5 pt-1">
              <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-black">
                {model.brandWordmarkMain}{' '}
                <span className="italic font-normal text-[#8C8C8C]">
                  {model.brandWordmarkSuffix}
                </span>
              </p>
              <p className="text-[11px] tracking-[0.04em] uppercase text-black">
                {model.brandFullName}
              </p>
              <h3 className="font-display text-[20px] sm:text-[26px] font-bold text-black pt-2 leading-tight">
                {model.title}
              </h3>
              <p className="text-[14px] sm:text-[15px] text-[#262626]">{model.subtitle}</p>
            </div>

            {/* "Your selections" Box + Generated on <date> */}
            <div className="rounded-lg border border-[#8A8A8A] bg-[#FAFAFA] px-4 py-3.5 space-y-1.5 text-[14px]">
              <p className="font-bold text-black">Your selections</p>
              <div className="space-y-1 text-black">
                {model.selectionSummaryLines.map((row) => (
                  <p key={row.label} className="break-words">
                    <strong>{row.label}:</strong> {row.value}
                  </p>
                ))}
              </div>
              <p className="pt-1.5 border-t border-[#E4E4E7] text-[12.5px] text-[#3F3F46]">
                Generated on {model.generatedDateLabel}
              </p>
            </div>

            {/* Top Notice Box */}
            <div
              role="note"
              className="rounded-md border border-black border-l-4 bg-[#F3F4F6] px-3.5 py-2.5 text-[14px] text-black leading-relaxed break-inside-avoid"
            >
              <strong>{model.topNotice.label}: </strong>
              {model.topNotice.text}
            </div>

            {/* Section 1: How to use this guide */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                1. {model.section1.heading}
              </h4>
              <div className="space-y-2 text-[14px] text-black leading-relaxed">
                {model.section1.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              <div
                role="note"
                className="rounded-md border border-[#71717A] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] text-black leading-relaxed break-inside-avoid"
              >
                <strong>Note: </strong>
                {model.section1.nameChangeNote}
              </div>
            </section>

            {/* Section 2: Where you are now */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                2. {model.section2.heading}
              </h4>
              {model.section2.intro && (
                <p className="text-[14px] text-[#262626] leading-relaxed">{model.section2.intro}</p>
              )}
              <div className="space-y-2.5">
                {model.section2.blocks.map((block) => (
                  <div
                    key={block.id}
                    className="rounded-md border border-[#94A3B8] border-l-4 border-l-[#16A34A] bg-[#F9FAFB] px-3.5 py-3 space-y-1 break-inside-avoid"
                  >
                    <h5 className="text-[14.5px] font-bold text-black">{block.heading}</h5>
                    <p className="text-[14px] text-[#262626] leading-relaxed">{block.body}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Section 3: Main paths to consider */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                3. {model.section3.heading}
              </h4>
              <p className="text-[14px] text-[#262626] leading-relaxed">{model.section3.intro}</p>
              <div className="space-y-3">
                {model.section3.paths.map((path) => {
                  const matchesInterest =
                    isFocusInterest &&
                    selections.interest !== 'not_sure' &&
                    selections.interest !== null &&
                    path.interests.includes(selections.interest);
                  return (
                    <div
                      key={path.id}
                      className={`rounded-md px-3.5 py-3 space-y-1.5 text-[14px] leading-relaxed break-inside-avoid ${
                        matchesInterest
                          ? 'border border-[#15803D] border-l-4 border-l-[#16A34A] bg-[#F3F9F5]'
                          : 'border border-[#94A3B8] bg-[#FAFAFB]'
                      }`}
                    >
                      <h5 className="text-[15px] font-bold text-black leading-snug">
                        {path.number}. {path.title}
                      </h5>
                      {matchesInterest && (
                        <p className="text-[12.5px] italic font-medium text-[#15803D]">
                          Matches your selected interest
                        </p>
                      )}
                      <p className="text-[#262626]">
                        <strong className="text-black">What it is:</strong> {path.whatItIs}
                      </p>
                      <p className="text-[#262626]">
                        <strong className="text-black">Who it may suit:</strong> {path.whoItSuits}
                      </p>
                      <p className="text-[#262626]">
                        <strong className="text-black">Things to check:</strong> {path.thingsToCheck}
                      </p>
                      <p className="text-[#262626]">
                        <strong className="text-black">Pros:</strong> {path.pros}
                      </p>
                      <p className="text-[#262626]">
                        <strong className="text-black">Cons:</strong> {path.cons}
                      </p>
                      <p className="text-[13.5px] italic text-black pt-0.5">{path.closingNote}</p>
                    </div>
                  );
                })}
              </div>
              <p className="text-[14px] font-bold text-black">{model.section3.verifyLine}</p>
            </section>

            {/* Section 4: Long-term routes */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                4. {model.section4.heading}
              </h4>
              <ul className="list-disc pl-5 space-y-1.5 text-[14px] text-black leading-relaxed">
                {model.section4.bullets.map((b, idx) => (
                  <li key={idx} className="break-words">
                    {b}
                  </li>
                ))}
              </ul>
              <div
                role="note"
                className="rounded-md border border-[#71717A] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] text-black leading-relaxed break-inside-avoid"
              >
                <strong>Note: </strong>
                {model.section4.changeNote}
              </div>
              <p className="text-[14px] font-bold text-black">{model.section4.verifyLine}</p>
            </section>

            {/* Section 5: Low-cost and funding options */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                5. {model.section5.heading}
              </h4>
              <ul className="list-disc pl-5 space-y-1.5 text-[14px] text-black leading-relaxed">
                {model.section5.bullets.map((b, idx) => (
                  <li key={idx} className="break-words">
                    {b}
                  </li>
                ))}
              </ul>
              <div
                role="note"
                className="rounded-md border border-[#71717A] bg-[#FAFAFA] px-3.5 py-2.5 text-[14px] text-black leading-relaxed break-inside-avoid"
              >
                <strong>Note: </strong>
                {model.section5.portalAdvice}
              </div>
              <p className="text-[14px] font-bold text-black">{model.section5.verifyLine}</p>
            </section>

            {/* Section 6: Blank Plan A / B / C table (responsive stacked cards on mobile to avoid sideways scroll) */}
            <section className="space-y-3 pt-1 break-inside-avoid-page">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                6. {model.section6.heading}
              </h4>
              <p className="text-[14px] text-[#262626] leading-relaxed">
                {model.section6.compareSentence}
              </p>

              {/* Desktop & Print A4 fill-in table */}
              <div className="hidden sm:block print:block">
                <table className="w-full border-collapse table-fixed text-[13.5px] text-black">
                  <thead>
                    <tr className="bg-[#EBEEF2]">
                      <th className="w-[24%] border border-[#282828] px-2.5 py-2 text-left font-bold">
                        Criteria
                      </th>
                      {model.section6.columns.map((col) => (
                        <th
                          key={col}
                          className="w-[25.33%] border border-[#282828] px-2.5 py-2 text-center font-bold"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {model.section6.criteriaRows.map((criteria) => (
                      <tr key={criteria}>
                        <td className="border border-[#414141] bg-[#FAFAFB] px-2.5 py-2 font-bold align-top">
                          {criteria}
                        </td>
                        {model.section6.columns.map((col) => (
                          <td
                            key={col}
                            aria-label={`${criteria} for ${col}`}
                            className="border border-[#414141] bg-white h-12"
                          />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked blank boxes (zero horizontal scrolling at 360px/390px) */}
              <div className="sm:hidden print:hidden space-y-2.5">
                {model.section6.criteriaRows.map((criteria) => (
                  <div
                    key={criteria}
                    className="rounded-md border border-[#414141] overflow-hidden"
                  >
                    <div className="bg-[#EBEEF2] px-3 py-1.5 text-[14px] font-bold text-black border-b border-[#414141]">
                      {criteria}
                    </div>
                    <div className="divide-y divide-[#D4D4D8] bg-white">
                      {model.section6.columns.map((col) => (
                        <div key={col} className="px-3 py-2 min-h-[44px]">
                          <span className="text-[12px] font-semibold text-[#52525B]">{col}:</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[14px] font-bold text-black">{model.section6.verifyLine}</p>
            </section>

            {/* Section 7: Important notices */}
            <section className="space-y-2.5 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                7. {model.section7.heading}
              </h4>
              {model.section7.notices.map((notice, nIdx) => {
                const isImportant = notice.label === 'Important';
                return (
                  <div
                    key={nIdx}
                    role="note"
                    className={`rounded-md px-3.5 py-2.5 text-[14px] leading-relaxed break-inside-avoid ${
                      isImportant
                        ? 'border border-black border-l-4 bg-[#F3F4F6] text-black'
                        : 'border border-[#71717A] bg-[#FAFAFA] text-black'
                    }`}
                  >
                    <strong>{notice.label}: </strong>
                    {notice.text}
                  </div>
                );
              })}
            </section>

            {/* Section 8: Official Links and How to Verify */}
            <section className="space-y-3 pt-1">
              <h4 className="font-display text-[17px] sm:text-[19px] font-bold text-black pb-1 border-b border-[#2D2D2D] break-after-avoid">
                8. {model.section8.heading}
              </h4>
              <p className="text-[14px] text-[#262626] leading-relaxed">
                {model.section8.linksIntro}
              </p>
              <ul className="space-y-1.5 text-[14px] text-black">
                {model.section8.officialLinks.map((link) => (
                  <li key={link.url} className="break-words">
                    <strong>{link.label}: </strong>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline text-[#1D4ED8] inline-flex items-center gap-1 break-all"
                    >
                      <span>{link.url}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
              <p className="text-[14px] text-[#262626] leading-relaxed">
                {model.section8.otherPortalsGuidance}
              </p>
              <div className="space-y-1.5 text-[14px] text-black">
                <p className="font-bold">How to double-check:</p>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  {model.section8.doubleCheckSteps.map((step, sIdx) => (
                    <li key={sIdx} className="break-words">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            {/* Section 9: Boxed Disclaimer (never removed) */}
            <section
              aria-label="Disclaimer"
              className="rounded-lg border-2 border-black bg-[#F4F4F5] px-4 py-4 space-y-2.5 text-[13.5px] sm:text-[14px] text-black leading-relaxed break-inside-avoid"
            >
              <h4 className="font-display text-[15px] sm:text-[16px] font-bold uppercase tracking-wide text-black">
                9. {model.disclaimer.heading}
              </h4>
              {model.disclaimer.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
              <p className="font-bold pt-1">{model.disclaimer.privacyLine}</p>
            </section>

            {/* Footer */}
            <div className="pt-3 border-t border-[#D4D4D8] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#52525B]">
              <span>
                NSICGP / {model.brandTopRight} · {model.title}
              </span>
              <span>Evergreen Guidance</span>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
