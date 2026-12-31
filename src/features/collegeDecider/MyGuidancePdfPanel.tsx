import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  Lock,
  MessageSquareWarning,
  PauseCircle,
  Send,
} from 'lucide-react';
import {
  buildReportModelFromFixedResult,
  COMPLAINT_MAX_CHARS,
  COMPLAINT_MAX_WORDS,
  countWords,
  validateComplaintText,
} from './compactGuidanceCodec';
import { PdfA4Preview } from './PdfA4Preview';
import { downloadDeciderPdfFromModel } from './reportGenerator';
import type { DeciderMode, PremiumDeciderContent } from './types';
import {
  getRequestTimestampMs,
  isFixedResultOutdated,
  isWebsiteAccessExpired,
  isWebsiteAccessPausedForResubmit,
  studentSubmitComplaint,
  type CounsellingRequestRecord,
} from './workflowService';

interface MyGuidancePdfPanelProps {
  userId: string;
  beforeExamRequest: CounsellingRequestRecord | null;
  afterExamRequest: CounsellingRequestRecord | null;
  initialMode?: DeciderMode;
  content: PremiumDeciderContent | null;
  onRequestUpdated: (updated: CounsellingRequestRecord) => void;
}

function formatDateTime(value: unknown): string {
  const ms = getRequestTimestampMs(value);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(value: unknown): string {
  const ms = getRequestTimestampMs(value);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildModelFor(
  req: CounsellingRequestRecord | null,
  content: PremiumDeciderContent | null
) {
  if (!req?.fixedResult) return null;
  return buildReportModelFromFixedResult({
    fixedResult: req.fixedResult,
    compactAnswers: req.compactAnswers,
    content,
    fallbackModeB: req.modeB,
    customPdfNotice: req.customPdfNotice ?? null,
    includeVerifiedStamp: Boolean(req.includeVerifiedStamp),
  });
}

export function MyGuidancePdfPanel({
  userId,
  beforeExamRequest,
  afterExamRequest,
  initialMode,
  content,
  onRequestUpdated,
}: MyGuidancePdfPanelProps) {
  const isModeReady = (req: CounsellingRequestRecord | null): boolean =>
    Boolean(req?.fixedResult && !isWebsiteAccessPausedForResubmit(req) && !isWebsiteAccessExpired(req));

  const pickInitialMode = (): DeciderMode => {
    if (initialMode === 'after_exam' && afterExamRequest?.fixedResult) return 'after_exam';
    if (initialMode === 'before_exam' && beforeExamRequest?.fixedResult) return 'before_exam';
    if (isModeReady(afterExamRequest)) return 'after_exam';
    if (isModeReady(beforeExamRequest)) return 'before_exam';
    if (afterExamRequest?.fixedResult) return 'after_exam';
    return 'before_exam';
  };

  const [selectedMode, setSelectedMode] = useState<DeciderMode>(pickInitialMode);
  const [pdfGeneratingMode, setPdfGeneratingMode] = useState<DeciderMode | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<DeciderMode | null>(null);

  const [complaintDraft, setComplaintDraft] = useState('');
  const [complaintBusy, setComplaintBusy] = useState(false);
  const [complaintError, setComplaintError] = useState<string | null>(null);
  const [complaintSuccess, setComplaintSuccess] = useState<string | null>(null);

  // Clear per-mode complaint feedback when switching between Before Exam & After Exam
  useEffect(() => {
    setComplaintDraft('');
    setComplaintError(null);
    setComplaintSuccess(null);
    setPdfError(null);
  }, [selectedMode]);

  const beforeModel = useMemo(
    () => buildModelFor(beforeExamRequest, content),
    [beforeExamRequest, content]
  );
  const afterModel = useMemo(
    () => buildModelFor(afterExamRequest, content),
    [afterExamRequest, content]
  );

  const activeRequest = selectedMode === 'after_exam' ? afterExamRequest : beforeExamRequest;
  const activeModel = selectedMode === 'after_exam' ? afterModel : beforeModel;
  const activePaused = Boolean(activeRequest && isWebsiteAccessPausedForResubmit(activeRequest));
  const activeExpired = Boolean(activeRequest && !activePaused && isWebsiteAccessExpired(activeRequest));
  const activeBlocked = activePaused || activeExpired;

  const previewModel =
    previewMode === 'after_exam'
      ? !isWebsiteAccessPausedForResubmit(afterExamRequest)
        ? afterModel
        : null
      : previewMode === 'before_exam'
        ? !isWebsiteAccessPausedForResubmit(beforeExamRequest)
          ? beforeModel
          : null
        : null;

  const pausedMessageFor = (req: CounsellingRequestRecord): string => {
    const modeName = req.mode === 'after_exam' ? 'After Exam' : 'Before Exam';
    if (req.resubmitState === 'requested') {
      return req.pendingResubmitData
        ? `Website PDF access for your ${modeName} guidance is paused because you submitted updated answers for admin review. You cannot download the old PDF until the admin approves your changes and re-grants access.`
        : `Website PDF access for your ${modeName} guidance is paused while your resubmit request is waiting for admin review. You cannot download the old PDF until the admin reviews your request and re-grants access.`;
    }
    if (req.resubmitState === 'allowed') {
      return `Website PDF access for your ${modeName} guidance is paused while your resubmit window is unlocked. Edit your answers and resubmit so the admin can review and re-grant your updated PDF.`;
    }
    if (req.resubmitOutcome === 'declined') {
      return `Website PDF access for your ${modeName} guidance remained paused after the resubmit request was declined. It stays disabled until the admin manually re-grants access.`;
    }
    if (req.resubmitOutcome === 'revoked') {
      return `Website PDF access for your ${modeName} guidance remained paused after the resubmit unlock was withdrawn. It stays disabled until the admin manually re-grants access.`;
    }
    if (isFixedResultOutdated(req)) {
      return `Website PDF access for your ${modeName} guidance is paused because your submission was updated to Revision #${req.revisionNumber}. Wait for the admin to re-fix your new order and re-grant access.`;
    }
    return `Website PDF access for your ${modeName} guidance is currently paused until the admin manually re-grants access.`;
  };

  const handleDownloadForMode = async (mode: DeciderMode) => {
    const targetReq = mode === 'after_exam' ? afterExamRequest : beforeExamRequest;
    const targetModel = mode === 'after_exam' ? afterModel : beforeModel;
    if (!targetReq || !targetModel) return;
    if (isWebsiteAccessPausedForResubmit(targetReq)) {
      setPdfError(
        `Website PDF access for ${mode === 'after_exam' ? 'After Exam' : 'Before Exam'} guidance is paused until the admin reviews your resubmit request and re-grants access.`
      );
      return;
    }
    if (isWebsiteAccessExpired(targetReq)) {
      setPdfError(`Website access for ${mode === 'after_exam' ? 'After Exam' : 'Before Exam'} guidance has expired.`);
      return;
    }
    setPdfGeneratingMode(mode);
    setPdfError(null);
    try {
      await downloadDeciderPdfFromModel(targetModel);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Could not generate your PDF.');
    } finally {
      setPdfGeneratingMode(null);
    }
  };

  if (previewMode && previewModel) {
    return (
      <div className="space-y-4">
        <PdfA4Preview
          model={previewModel}
          pdfGenerating={pdfGeneratingMode === previewMode}
          pdfError={pdfError}
          onBackToResults={() => setPreviewMode(null)}
          onPrint={() => window.print()}
          onDownloadPdf={() => void handleDownloadForMode(previewMode)}
        />
      </div>
    );
  }

  const wordCount = countWords(complaintDraft);
  const charCount = complaintDraft.length;
  const hasOpenComplaint = activeRequest?.complaint?.status === 'open';
  const isOverLimit = wordCount > COMPLAINT_MAX_WORDS || charCount > COMPLAINT_MAX_CHARS;

  const handleSubmitComplaint = async () => {
    if (!activeRequest || activeBlocked) return;
    setComplaintError(null);
    setComplaintSuccess(null);
    const check = validateComplaintText(complaintDraft);
    if (!check.ok) {
      setComplaintError(check.error);
      return;
    }
    setComplaintBusy(true);
    try {
      const saved = await studentSubmitComplaint({
        userId,
        mode: activeRequest.mode,
        text: complaintDraft,
      });
      setComplaintDraft('');
      setComplaintSuccess('Your short note has been sent to the admin.');
      onRequestUpdated({ ...activeRequest, complaint: saved });
    } catch (err) {
      setComplaintError(err instanceof Error ? err.message : 'Could not submit your complaint.');
    } finally {
      setComplaintBusy(false);
    }
  };

  const renderSplitCard = (mode: DeciderMode) => {
    const req = mode === 'after_exam' ? afterExamRequest : beforeExamRequest;
    const model = mode === 'after_exam' ? afterModel : beforeModel;
    const isSelected = selectedMode === mode;
    const isAfter = mode === 'after_exam';
    const title = isAfter ? 'After Exam Guidance' : 'Before Exam Guidance';
    const subtitle = isAfter
      ? 'Final exam marks / CRL rank guidance from admin'
      : 'Expected marks & pre-exam guidance from admin';
    const paused = Boolean(req && isWebsiteAccessPausedForResubmit(req));
    const expired = Boolean(req && !paused && isWebsiteAccessExpired(req));
    const available = Boolean(req?.fixedResult && model && !paused && !expired);
    const accentRing = paused
      ? isSelected
        ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/45'
        : 'border-amber-300 bg-amber-50/25 hover:border-amber-500'
      : isAfter
        ? isSelected
          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/40'
          : 'border-[#CBD5E1] bg-white hover:border-emerald-400'
        : isSelected
          ? 'border-sky-600 ring-2 ring-sky-500/20 bg-sky-50/40'
          : 'border-[#CBD5E1] bg-white hover:border-sky-400';

    return (
      <article
        key={mode}
        className={`rounded-3xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all shadow-[0_10px_28px_-22px_rgba(15,23,42,0.22)] ${accentRing}`}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <h3 className="font-display text-lg font-bold text-[#0F171E]">{title}</h3>
              <p className="text-xs text-[#475569]">{subtitle}</p>
            </div>
            {available ? (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  isAfter
                    ? 'bg-emerald-600 text-white'
                    : 'bg-sky-700 text-white'
                }`}
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                Ready
              </span>
            ) : paused ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold shrink-0">
                <PauseCircle className="w-3 h-3" aria-hidden="true" />
                Paused
              </span>
            ) : expired ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 border border-red-200 text-red-800 text-[11px] font-bold shrink-0">
                <CalendarClock className="w-3 h-3" aria-hidden="true" />
                Expired
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-semibold shrink-0">
                Not Granted Yet
              </span>
            )}
          </div>

          {req?.fixedResult ? (
            <div className="rounded-2xl bg-white/85 border border-[#E2E8F0] p-3 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#64748B]">Code</span>
                <span className="font-mono font-bold text-[#0F171E] break-all">
                  {req.fixedResult.counsellingCode || 'FIXED'} (Rev #{req.fixedResult.builtFromRevision})
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#64748B]">Reviewed</span>
                <span className="font-semibold text-[#0F171E]">
                  {formatShortDate(req.fixedResult.lockedAt)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#64748B]">Website Access</span>
                <span
                  className={`font-bold ${
                    paused
                      ? 'text-amber-800'
                      : expired
                        ? 'text-red-700'
                        : req.websiteAccessExpiresAt
                          ? 'text-emerald-700'
                          : 'text-[#0F171E]'
                  }`}
                >
                  {paused
                    ? 'Paused (resubmit active)'
                    : expired
                      ? `Expired ${formatShortDate(req.websiteAccessExpiresAt)}`
                      : req.websiteAccessExpiresAt
                        ? `Valid until ${formatShortDate(req.websiteAccessExpiresAt)}`
                        : 'Active (no expiry)'}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-3.5 text-xs text-[#475569] leading-relaxed">
              Once the admin locks and grants website access for your{' '}
              <strong>{isAfter ? 'After Exam' : 'Before Exam'}</strong> guidance, it will appear right here permanently without affecting the other section.
            </div>
          )}
        </div>

        {/* Dedicated Sub-Buttons for This Mode */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={!req?.fixedResult}
            onClick={() => setSelectedMode(mode)}
            className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] sm:min-h-[42px] rounded-full text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
              isSelected && req?.fixedResult
                ? 'bg-[#0F171E] text-white'
                : 'bg-white border border-[#CBD5E1] text-[#0F171E] hover:border-[#0F171E]'
            }`}
          >
            <span>{isSelected && req?.fixedResult ? 'Viewing Below' : 'Open Details'}</span>
          </button>

          {available && (
            <>
              <button
                type="button"
                disabled={pdfGeneratingMode === mode}
                onClick={() => void handleDownloadForMode(mode)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] sm:min-h-[42px] rounded-full bg-[#0F171E] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pdfGeneratingMode === mode ? 'Saving...' : 'PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedMode(mode);
                  setPreviewMode(mode);
                }}
                className="inline-flex items-center justify-center gap-1 px-3 min-w-[44px] min-h-[44px] sm:min-h-[42px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-xs font-semibold cursor-pointer"
                aria-label={`Preview ${title} A4 PDF`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Top Split Heading */}
      <div className="space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F171E] leading-tight">
          My Guidance PDF
        </h2>
        <p className="text-sm text-[#475569]">
          Your <strong>Before Exam</strong> and <strong>After Exam</strong> guidance are kept completely separate. Receiving one never removes or replaces the other.
        </p>
      </div>

      {/* Left / Right Split Cards for Before Exam & After Exam */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderSplitCard('before_exam')}
        {renderSplitCard('after_exam')}
      </div>

      {pdfError && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-800 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{pdfError}</span>
        </div>
      )}

      {/* Selected Mode Detail View */}
      {!activeRequest?.fixedResult || !activeModel ? (
        <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 text-center space-y-2">
          <Lock className="w-6 h-6 text-slate-500 mx-auto" aria-hidden="true" />
          <h3 className="font-display text-xl font-bold text-[#0F171E]">
            {selectedMode === 'after_exam' ? 'After Exam' : 'Before Exam'} Guidance PDF is not available yet
          </h3>
          <p className="text-sm text-[#475569]">
            Once the admin finalizes your preference order and enables website access, you can download it here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header Summary Card */}
          <section className="rounded-3xl bg-white/95 border border-[#CBD5E1] shadow-[0_14px_34px_-22px_rgba(15,23,42,0.2)] p-4 sm:p-7 space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    activePaused
                      ? 'bg-amber-100 border border-amber-300 text-amber-900'
                      : activeExpired
                        ? 'bg-red-100 border border-red-200 text-red-800'
                        : 'bg-[#0F171E] text-white'
                  }`}
                >
                  {activePaused ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Website Access Paused</span>
                    </>
                  ) : activeExpired ? (
                    <>
                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Website Access Expired</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-blue-200" aria-hidden="true" />
                      <span>Fixed &amp; Ready</span>
                    </>
                  )}
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-tight">
                  {activeRequest.mode === 'after_exam' ? 'After Exam' : 'Before Exam'} Guidance PDF
                </h3>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {activePaused ? (
                    <>
                      Download access to your previous locked guide (Revision #{activeRequest.fixedResult.builtFromRevision}) has been paused so you do not use an outdated PDF while your resubmit is handled.
                    </>
                  ) : (
                    <>
                      Your preference order was reviewed and locked by the admin on{' '}
                      <strong className="text-[#0F171E]">{formatDateTime(activeRequest.fixedResult.lockedAt)}</strong>{' '}
                      (Revision #{activeRequest.fixedResult.builtFromRevision}). This PDF is built strictly from that locked snapshot, so it will not change later.
                    </>
                  )}
                </p>
              </div>
            </div>

            {activePaused && (
              <div
                role="alert"
                className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5 leading-relaxed"
              >
                <PauseCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <p>{pausedMessageFor(activeRequest)}</p>
              </div>
            )}

            {activeExpired && (
              <div
                role="alert"
                className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs sm:text-sm text-red-900 flex items-start gap-2.5"
              >
                <CalendarClock className="w-4 h-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                <p>
                  Website download access for this{' '}
                  <strong>{activeRequest.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}</strong>{' '}
                  guidance expired on <strong>{formatDateTime(activeRequest.websiteAccessExpiresAt)}</strong>. Please contact the admin if you need access extended.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 text-xs">
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[#64748B]">Counselling Code</p>
                <p className="font-mono font-bold text-[#0F171E] mt-0.5 break-all">
                  {activeRequest.fixedResult.counsellingCode || 'FIXED'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[#64748B]">Category</p>
                <p className="font-bold text-[#0F171E] mt-0.5">{activeModel.category || '—'}</p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[#64748B]">
                  {activeRequest.mode === 'after_exam' ? 'Marks' : 'Expected Marks'}
                </p>
                <p className="font-bold text-[#0F171E] mt-0.5 tabular-nums">
                  {activeRequest.mode === 'after_exam'
                    ? activeRequest.fixedResult.marks !== null
                      ? `${activeRequest.fixedResult.marks} / 240`
                      : '—'
                    : activeRequest.fixedResult.expectedMarks !== null
                      ? `${activeRequest.fixedResult.expectedMarks} / 240`
                      : '—'}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[#64748B]">Access Validity</p>
                <p
                  className={`font-bold mt-0.5 ${
                    activePaused
                      ? 'text-amber-800'
                      : activeExpired
                        ? 'text-red-700'
                        : 'text-[#0F171E]'
                  }`}
                >
                  {activePaused
                    ? 'Paused'
                    : activeRequest.websiteAccessExpiresAt
                      ? formatShortDate(activeRequest.websiteAccessExpiresAt)
                      : 'No expiry'}
                </p>
              </div>
            </div>

            {!activeBlocked && (
              <div className="flex flex-col min-[420px]:flex-row min-[420px]:flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={pdfGeneratingMode === selectedMode}
                  onClick={() => void handleDownloadForMode(selectedMode)}
                  className="w-full min-[420px]:w-auto min-[420px]:flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-full bg-[#0F171E] hover:bg-[#1E293B] text-white text-sm font-bold cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{pdfGeneratingMode === selectedMode ? 'Generating PDF...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPreviewMode(selectedMode)}
                  className="w-full min-[420px]:w-auto min-[420px]:flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-sm font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Preview A4 PDF</span>
                </button>
              </div>
            )}
          </section>

          {/* Locked Preference Order List (hidden if paused or expired) */}
          {!activeBlocked && (
            <section className="rounded-3xl bg-white/95 border border-[#E2E8F0] p-4 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-[#0F171E]">
                  {activeModel.mainOrderTitle} ({activeModel.mainOrderItems.length})
                </h3>
                <p className="text-xs sm:text-sm text-[#475569]">
                  This order is locked after admin review and cannot be rearranged here. If you spot a genuine mistake, send a short note below.
                </p>
              </div>

              <ol className="space-y-2">
                {activeModel.mainOrderItems.map((item) => (
                  <li
                    key={item.isGroupedBtech ? `btech-${item.rank}` : item.programId}
                    className={`rounded-2xl border px-3 py-2.5 sm:px-3.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm ${
                      item.eligibleMaths
                        ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                        : 'bg-red-50/60 border-red-200'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="w-7 h-7 rounded-full bg-[#0F171E] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {item.rank}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <span
                          className={`font-semibold break-words block ${
                            item.eligibleMaths ? 'text-[#0F171E]' : 'text-red-700'
                          }`}
                        >
                          {item.programName}
                        </span>
                        {item.portalNote && item.eligibleMaths && (
                          <span className="text-[11px] italic text-[#475569] block">
                            {item.portalNote}
                          </span>
                        )}
                      </div>
                    </div>
                    {!item.eligibleMaths ? (
                      <span className="self-start sm:self-center ml-10 sm:ml-0 shrink-0 px-2.5 py-1 rounded-full bg-red-100 border border-red-200 text-xs font-bold text-red-700">
                        Needs Class 12 Maths
                      </span>
                    ) : (
                      (item.chanceSummary || item.chanceLabel) && (
                        <span className="self-start sm:self-center ml-10 sm:ml-0 shrink-0 px-2.5 py-1 rounded-full bg-white border border-[#CBD5E1] text-xs font-bold text-[#334155]">
                          {item.chanceSummary || item.chanceLabel}
                        </span>
                      )
                    )}
                  </li>
                ))}
              </ol>

              {activeModel.alternativeView && (
                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <div className="space-y-1">
                    <h4 className="font-display text-base font-bold text-[#0F171E]">
                      Alternative Preference Order — According to {activeModel.alternativeView.subjectLabel} ({activeModel.alternativeView.items.length})
                    </h4>
                    <p className="text-xs text-[#475569]">
                      Reference order for your second priority subject ({activeModel.alternativeView.subjectLabel}), keeping your Maths eligibility and locked chances intact.
                    </p>
                  </div>
                  <ol className="space-y-1.5">
                    {activeModel.alternativeView.items.map((item) => (
                      <li
                        key={item.isGroupedBtech ? `alt-btech-${item.rank}` : `alt-${item.programId}`}
                        className={`rounded-xl border px-3 py-2.5 sm:py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-xs sm:text-sm ${
                          item.eligibleMaths
                            ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                            : 'bg-red-50/60 border-red-200'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-slate-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5 sm:mt-0">
                            {item.rank}
                          </span>
                          <span
                            className={`font-medium break-words ${
                              item.eligibleMaths ? 'text-[#0F171E]' : 'text-red-700'
                            }`}
                          >
                            {item.programName}
                          </span>
                        </div>
                        {!item.eligibleMaths ? (
                          <span className="self-start sm:self-center ml-8 sm:ml-0 shrink-0 px-2 py-0.5 rounded-full bg-red-100 border border-red-200 text-[11px] font-bold text-red-700">
                            Needs Class 12 Maths
                          </span>
                        ) : (
                          (item.chanceSummary || item.chanceLabel) && (
                            <span className="self-start sm:self-center ml-8 sm:ml-0 shrink-0 px-2 py-0.5 rounded-full bg-white border border-[#CBD5E1] text-[11px] font-semibold text-[#334155]">
                              {item.chanceSummary || item.chanceLabel}
                            </span>
                          )
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </section>
          )}

          {/* Short Complaint Form (max 30 words / 200 chars, 1 open at a time) */}
          {!activeBlocked && (
            <section className="rounded-3xl bg-white/95 border border-[#E2E8F0] p-4 sm:p-6 space-y-3.5">
              <div className="flex items-start gap-2.5">
                <MessageSquareWarning
                  className="w-5 h-5 text-[#0F171E] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <h3 className="font-display text-lg font-bold text-[#0F171E]">
                    Report an Issue With This {activeRequest.mode === 'after_exam' ? 'After Exam' : 'Before Exam'} Guide
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Send one short note (up to {COMPLAINT_MAX_WORDS} words / {COMPLAINT_MAX_CHARS} characters). You can have one open complaint at a time.
                  </p>
                </div>
              </div>

              {activeRequest.complaint && (
                <div
                  className={`rounded-2xl border p-4 space-y-1.5 text-sm ${
                    activeRequest.complaint.status === 'open'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-xs uppercase tracking-wide">
                      {activeRequest.complaint.status === 'open' ? (
                        <>
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                          Status: Sent (waiting for admin)
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Status: Resolved
                        </>
                      )}
                    </span>
                    <span className="text-xs opacity-80">{formatDateTime(activeRequest.complaint.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed">{activeRequest.complaint.text}</p>
                  {activeRequest.complaint.status === 'resolved' && Boolean(activeRequest.complaint.resolvedAt) && (
                    <p className="text-xs opacity-80">
                      Resolved on {formatDateTime(activeRequest.complaint.resolvedAt)}
                    </p>
                  )}
                </div>
              )}

              {complaintSuccess && (
                <p className="text-sm font-semibold text-emerald-700" role="status">
                  {complaintSuccess}
                </p>
              )}

              {complaintError && (
                <p className="text-sm font-semibold text-red-700" role="alert">
                  {complaintError}
                </p>
              )}

              {!hasOpenComplaint && (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor={`student-complaint-input-${activeRequest.mode}`}
                      className="block text-sm font-semibold text-[#0F171E] mb-1.5"
                    >
                      Your short note
                    </label>
                    <textarea
                      id={`student-complaint-input-${activeRequest.mode}`}
                      rows={3}
                      value={complaintDraft}
                      maxLength={COMPLAINT_MAX_CHARS}
                      onChange={(e) => {
                        setComplaintDraft(e.target.value);
                        setComplaintError(null);
                      }}
                      placeholder="Example: My category or home state in the locked PDF looks wrong."
                      className="w-full rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3 text-[16px] text-[#0F171E] placeholder:text-[#64748B] focus:outline-2 focus:outline-offset-0 focus:outline-[#1D4ED8]"
                    />
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={wordCount > COMPLAINT_MAX_WORDS ? 'font-bold text-red-700' : 'text-[#475569]'}>
                        {wordCount} / {COMPLAINT_MAX_WORDS} words
                      </span>
                      <span className={charCount > COMPLAINT_MAX_CHARS ? 'font-bold text-red-700' : 'text-[#64748B]'}>
                        {charCount} / {COMPLAINT_MAX_CHARS} characters
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={complaintBusy || isOverLimit || !complaintDraft.trim()}
                    onClick={() => void handleSubmitComplaint()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-[#1E293B] text-white text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{complaintBusy ? 'Sending...' : 'Send Complaint'}</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
