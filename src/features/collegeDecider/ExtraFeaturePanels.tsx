import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  FileCheck2,
  Filter,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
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
/* 2. Alternate Career Guidance (Starter Placeholder — FREE)                 */
/* ========================================================================= */

type CareerTrack = 'all' | 'research' | 'tech' | 'engineering' | 'life_policy';

interface CareerPathItem {
  id: string;
  track: Exclude<CareerTrack, 'all'>;
  trackLabel: string;
  title: string;
  summary: string;
  degrees: string;
  entryRoutes: string;
  sampleRoles: string;
  considerations: string;
}

const CAREER_TRACK_TABS: { id: CareerTrack; label: string }[] = [
  { id: 'all', label: 'All Paths' },
  { id: 'research', label: 'Research & Academia' },
  { id: 'tech', label: 'Data & AI' },
  { id: 'engineering', label: 'Engineering & Design' },
  { id: 'life_policy', label: 'Bio, Law & Policy' },
];

const STARTER_CAREER_PATHS: CareerPathItem[] = [
  {
    id: 'path-data-ai',
    track: 'tech',
    trackLabel: 'Data & AI',
    title: 'Data Science, Quantitative Analytics & Applied AI',
    summary:
      'Strong math, statistics, and scientific computing habits transfer smoothly into machine learning, product analytics, and applied research roles.',
    degrees: 'BS Data Science, B.Stat/B.Math (ISI), BS Economics, Integrated M.Sc. Mathematics',
    entryRoutes: 'ISI / CMI exams, CUET, JEE Main, online diplomas & project portfolios',
    sampleRoles: 'Data Scientist · ML Engineer · Research Analyst · Quant Associate',
    considerations:
      'Build real coding projects in Python and statistics early, regardless of which undergraduate institute you join.',
  },
  {
    id: 'path-biotech',
    track: 'life_policy',
    trackLabel: 'Bio, Law & Policy',
    title: 'Biotechnology, Bioinformatics & Clinical Research',
    summary:
      'Combine biology with computation or lab science to contribute to genomics, diagnostics, pharmaceutical R&D, or medical devices.',
    degrees: 'B.Tech Biotechnology, BS/B.Sc. Life Sciences, M.Sc. Bioinformatics, B.Pharm',
    entryRoutes: 'CUET, state biotech programs, GATE-BT / GAT-B for postgraduate specialisation',
    sampleRoles: 'Bioinformatics Analyst · Clinical Research Coordinator · R&D Associate',
    considerations:
      'Wet-lab exposure and summer internships matter heavily when targeting top research labs or biotech firms.',
  },
  {
    id: 'path-pure-alt',
    track: 'research',
    trackLabel: 'Research & Academia',
    title: 'Alternative Basic Science Institutes & Integrated Degrees',
    summary:
      'IISERs are not the only strong route for pure science—several central universities and autonomous institutes offer vibrant research cultures.',
    degrees: 'Integrated M.Sc. (NISER, CEBS, Central Universities), B.Sc. (Hons) Research',
    entryRoutes: 'NEST, CUET-UG, IACS UPST, ISI / CMI entrance exams',
    sampleRoles: 'Doctoral Fellow · Lab Scientist · University Faculty · Research Associate',
    considerations:
      'Compare faculty research areas, lab infrastructure, and summer fellowship flexibility rather than brand names alone.',
  },
  {
    id: 'path-engineering-alt',
    track: 'engineering',
    trackLabel: 'Engineering & Design',
    title: 'Applied Engineering, Robotics & Interdisciplinary Design',
    summary:
      'Ideal if you enjoy building prototypes, systems, and human-centered products alongside core physics and mathematics.',
    degrees: 'B.Tech (CS / ECE / Mechanical / Energy), B.Des, Computational Physics',
    entryRoutes: 'JEE Main, COMEDK / state CETs, UCEED / NID for design',
    sampleRoles: 'Hardware Engineer · Product Designer · Robotics Engineer · Systems Architect',
    considerations:
      'Hands-on clubs, hackathons, and maker portfolios often differentiate candidates much more than exam ranks.',
  },
  {
    id: 'path-scicomm',
    track: 'research',
    trackLabel: 'Research & Academia',
    title: 'Science Communication, EdTech & Technical Writing',
    summary:
      'Translate complex scientific ideas into clear educational media, journalism, documentaries, or curriculum systems.',
    degrees: 'Any B.Sc./BS degree paired with writing, media, or journalism specialisation',
    entryRoutes: 'Direct campus experience, editorial fellowships, digital content portfolios',
    sampleRoles: 'Curriculum Designer · Science Journalist · Educational Content Lead',
    considerations:
      'Start publishing concise explanations or visual notes during college to demonstrate clarity and audience sense.',
  },
  {
    id: 'path-policy-law',
    track: 'life_policy',
    trackLabel: 'Bio, Law & Policy',
    title: 'Science Policy, Intellectual Property & Patent Law',
    summary:
      'Work at the intersection of science, regulation, climate policy, and technology patents advising startups, institutes, and governments.',
    degrees: 'B.Sc./B.Tech + LLB (IP Law), Master’s in Public Policy, Environmental Studies',
    entryRoutes: 'CLAT/NLSAT, CUET-PG, policy fellowships, Indian Patent Agent Exam',
    sampleRoles: 'Patent Analyst · Climate Policy Associate · Regulatory Affairs Specialist',
    considerations:
      'A science undergraduate background is a major advantage when qualifying as a technical patent or policy specialist.',
  },
];

export function AlternateCareerGuidancePanel() {
  const [activeTrack, setActiveTrack] = useState<CareerTrack>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(STARTER_CAREER_PATHS[0].id);
  const [heroImgError, setHeroImgError] = useState(false);

  const filteredPaths = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STARTER_CAREER_PATHS.filter((path) => {
      if (activeTrack !== 'all' && path.track !== activeTrack) return false;
      if (!q) return true;
      return (
        path.title.toLowerCase().includes(q) ||
        path.summary.toLowerCase().includes(q) ||
        path.degrees.toLowerCase().includes(q) ||
        path.sampleRoles.toLowerCase().includes(q)
      );
    });
  }, [activeTrack, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header with responsive crossroads illustration */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-mono font-bold uppercase tracking-wider text-[#065F46]">
              FREE
            </span>
            <span className="text-[12px] font-medium text-[#64748B]">
              Sample guide · Curated updates coming soon
            </span>
          </div>
          <h2 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#0F171E] leading-tight flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[#059669] shrink-0" aria-hidden="true" />
            <span>Alternate Career Guidance</span>
          </h2>
          <p className="text-[13.5px] sm:text-[14px] text-[#475569] leading-relaxed max-w-2xl">
            Explore realistic, high-growth degree and career options alongside or beyond the IISER BS-MS track.
          </p>
        </div>

        {!heroImgError && (
          <div className="shrink-0 flex items-center justify-center sm:justify-end">
            <img
              src={publicAsset('assets/aistudio/Career_Paths_Crossroads_Sticker__1__3c50fce0.png')}
              alt="Student weighing alternate career paths across coding, data, chemistry, and research"
              onError={() => setHeroImgError(true)}
              className="w-[168px] sm:w-[176px] md:w-[210px] max-w-full h-auto object-contain select-none pointer-events-none"
            />
          </div>
        )}
      </div>

      {/* Placeholder Disclaimer Note */}
      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-[12.5px] text-[#065F46] leading-relaxed flex items-start gap-2.5">
        <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" aria-hidden="true" />
        <span>
          This is an initial starter overview of alternate career directions. Detailed mentor notes, exam comparisons, and custom links will be refined shortly.
        </span>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-[#64748B] mr-0.5 shrink-0" aria-hidden="true" />
          {CAREER_TRACK_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTrack(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                activeTrack === tab.id
                  ? 'bg-[#0F171E] text-white'
                  : 'bg-[#F8FAFC] hover:bg-[#E2E8F0] border border-[#CBD5E1] text-[#334155]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className="relative flex items-center w-full md:w-60 shrink-0">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter careers or roles..."
            className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-[#CBD5E1] text-[13px] text-[#0F171E] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
          />
        </label>
      </div>

      {/* Pathway Cards */}
      {filteredPaths.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center text-[14px] text-[#475569]">
          No career paths match your current filter. Try clearing the search box.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPaths.map((path) => {
            const isOpen = expandedId === path.id;
            return (
              <div
                key={path.id}
                className="rounded-2xl bg-white border border-[#E2E8F0] overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.03)] transition-colors hover:border-[#CBD5E1]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? null : path.id)}
                  className="w-full px-4 sm:px-5 py-4 flex items-start justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="inline-block font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#059669]">
                      {path.trackLabel}
                    </span>
                    <h3 className="font-display text-[16px] sm:text-[17px] font-bold text-[#0F171E] leading-snug">
                      {path.title}
                    </h3>
                    <p className="text-[13px] text-[#475569] leading-relaxed">
                      {path.summary}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0F171E]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#F1F5F9] grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
                      <div className="rounded-xl bg-[#F8FAFC] p-3 space-y-0.5">
                        <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                          Common Degrees
                        </p>
                        <p className="text-[#0F171E] leading-relaxed">{path.degrees}</p>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] p-3 space-y-0.5">
                        <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                          Entry Routes
                        </p>
                        <p className="text-[#0F171E] leading-relaxed">{path.entryRoutes}</p>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] p-3 space-y-0.5">
                        <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                          Sample Roles
                        </p>
                        <p className="text-[#0F171E] leading-relaxed">{path.sampleRoles}</p>
                      </div>
                      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]/70 p-3 space-y-0.5 flex items-start gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-[#059669] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5">
                          <p className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#065F46]">
                            What to Consider
                          </p>
                          <p className="text-[#064E3B] leading-relaxed">
                            {path.considerations}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle footer tip */}
      <div className="flex items-center gap-2 text-[12px] text-[#64748B] pt-1">
        <ArrowRight className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
        <span>
          Combine this overview with your IAT Rank Predictor targets and College Decider preference order when planning backups.
        </span>
      </div>
    </div>
  );
}
