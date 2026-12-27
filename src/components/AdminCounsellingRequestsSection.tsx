import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { AdminRequestsCsvModal } from './AdminRequestsCsvModal';
import { buildDisplayRows, moveDisplayRow } from '../features/collegeDecider/displayRows';
import { PdfA4Preview } from '../features/collegeDecider/PdfA4Preview';
import { CURRENT_DECIDER_RULES_VERSION } from '../features/collegeDecider/programs';
import { downloadDeciderPdf } from '../features/collegeDecider/reportGenerator';
import { buildDeciderReportModel } from '../features/collegeDecider/reportModel';
import { evaluateCollegeDecider } from '../features/collegeDecider/scoring';
import { loadPremiumDeciderContent } from '../features/collegeDecider/storage';
import type {
  DeciderSessionState,
  PremiumDeciderContent,
} from '../features/collegeDecider/types';
import {
  adminBatchPurgeSentRequests,
  adminDeleteCounsellingRequest,
  adminGetCounsellingRequestById,
  adminListCounsellingRequests,
  adminSaveRequestCustomOrderAtomic,
  adminSetResubmitStateAtomic,
  adminTransitionRequestStatusAtomic,
  getRequestTimestampMs,
  loadCounsellingWorkflowConfig,
  StaleRevisionError,
  type CounsellingRequestRecord,
  type CounsellingRequestStatus,
} from '../features/collegeDecider/workflowService';

interface AdminCounsellingRequestsSectionProps {
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
  onPendingCountChange?: (count: number) => void;
}

type PurgeAgeFilter = '90d' | '180d' | '365d' | 'all';
type QueueTab = CounsellingRequestStatus | 'resubmit_requested';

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

function buildMailtoHref(email: string, code: string, name: string): string {
  const subject = `Your NSICGP 2027 Counselling Guide${code ? ` (${code})` : ''}`;
  const body = `Hi ${name || 'there'},\n\nPlease find your personalized IISER counselling suggestion PDF attached.\n\nCounselling Code: ${code || 'N/A'}\n\nBest wishes,\nAnand IISER / IATX Edge`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function toSyntheticSession(
  req: CounsellingRequestRecord,
  orderOverride: number[] | null | undefined
): DeciderSessionState {
  const effectiveOrder =
    orderOverride !== undefined
      ? orderOverride
      : req.adminCustomOrderIds ?? req.customOrderIds ?? null;
  return {
    mode: req.mode,
    modeA: req.modeA,
    modeB: req.modeB,
    customOrderIds: effectiveOrder,
    customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
    saveToCloudAgreed: true,
    helpfulFeedback: '',
    counsellingCode: req.counsellingCode,
    beforeExamCode: req.mode === 'before_exam' ? req.counsellingCode : undefined,
    afterExamCode: req.mode === 'after_exam' ? req.counsellingCode : undefined,
    updatedAtIso: new Date(getRequestTimestampMs(req.updatedAt) || Date.now()).toISOString(),
  };
}

function statusPillMeta(status: CounsellingRequestStatus): { label: string; className: string } {
  if (status === 'sent') {
    return {
      label: 'Sent',
      className: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
    };
  }
  if (status === 'in_review') {
    return {
      label: 'In Review',
      className: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
    };
  }
  return {
    label: 'Pending',
    className: 'bg-amber-500/15 border-amber-400/35 text-amber-200',
  };
}

export function AdminCounsellingRequestsSection({
  onNotify,
  onPendingCountChange,
}: AdminCounsellingRequestsSectionProps) {
  const [requests, setRequests] = useState<CounsellingRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<QueueTab>('pending');
  const [searchText, setSearchText] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reviewWindowText, setReviewWindowText] = useState('2 days');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [resubmitUpdatingId, setResubmitUpdatingId] = useState<string | null>(null);

  // Shared College Decider content for engine/PDF generation
  const [deciderContent, setDeciderContent] = useState<PremiumDeciderContent | null>(null);

  // Delete single request modal
  const [deleteTarget, setDeleteTarget] = useState<CounsellingRequestRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Retention / Export & Purge Sent Requests modal
  const [purgeModalOpen, setPurgeModalOpen] = useState(false);
  const [purgeAgeFilter, setPurgeAgeFilter] = useState<PurgeAgeFilter>('365d');
  const [exportedBackupIds, setExportedBackupIds] = useState<string[] | null>(null);
  const [purging, setPurging] = useState(false);

  // Full-width Admin Document Generator view state
  const [activeRequest, setActiveRequest] = useState<CounsellingRequestRecord | null>(null);
  const [loadedRevision, setLoadedRevision] = useState<number>(1);
  const [orderDraft, setOrderDraft] = useState<number[] | null | undefined>(undefined);
  const [orderDirty, setOrderDirty] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [reloadingRevision, setReloadingRevision] = useState(false);
  const [staleConflict, setStaleConflict] = useState<{
    expectedRevision: number;
    actualRevision: number;
    latestRecord: CounsellingRequestRecord;
  } | null>(null);

  // A4 Preview & PDF export inside generator
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, content, wfConfig] = await Promise.all([
        adminListCounsellingRequests(500),
        loadPremiumDeciderContent().catch(() => null),
        loadCounsellingWorkflowConfig(true).catch(() => null),
      ]);
      setRequests(list);
      setDeciderContent(content);
      if (wfConfig?.reviewWindowText) {
        setReviewWindowText(wfConfig.reviewWindowText);
      }
      onPendingCountChange?.(list.filter((r) => r.status === 'pending').length);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load counselling requests.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onPendingCountChange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    onPendingCountChange?.(requests.filter((r) => r.status === 'pending').length);
  }, [requests, onPendingCountChange]);

  const counts = useMemo(() => {
    let pending = 0;
    let in_review = 0;
    let sent = 0;
    let resubmit_requested = 0;
    for (const r of requests) {
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'in_review') in_review += 1;
      else sent += 1;
      if (r.resubmitState === 'requested') resubmit_requested += 1;
    }
    return { pending, in_review, sent, resubmit_requested };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusTab === 'resubmit_requested') {
        if (r.resubmitState !== 'requested') return false;
      } else if (r.status !== statusTab) {
        return false;
      }
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.studentEmail.toLowerCase().includes(q) ||
        r.counsellingCode.toLowerCase().includes(q) ||
        r.userId.toLowerCase().includes(q)
      );
    });
  }, [requests, statusTab, searchText]);

  const sentRequestsMatchingFilter = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      purgeAgeFilter === '90d'
        ? now - 90 * 86_400_000
        : purgeAgeFilter === '180d'
          ? now - 180 * 86_400_000
          : purgeAgeFilter === '365d'
            ? now - 365 * 86_400_000
            : Number.POSITIVE_INFINITY;
    return requests.filter((r) => {
      if (r.status !== 'sent') return false;
      if (purgeAgeFilter === 'all') return true;
      const ts = getRequestTimestampMs(r.sentAt || r.updatedAt || r.submittedAt);
      return ts > 0 && ts <= cutoffMs;
    });
  }, [requests, purgeAgeFilter]);

  const handleCopyEmail = async (email: string, key: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      onNotify('Could not copy email to clipboard.', 'err');
    }
  };

  const replaceRequestInList = (updated: CounsellingRequestRecord) => {
    setRequests((prev) => prev.map((r) => (r.requestId === updated.requestId ? updated : r)));
  };

  const handleSetResubmitState = async (
    req: CounsellingRequestRecord,
    nextState: 'allowed' | 'none'
  ) => {
    setResubmitUpdatingId(req.requestId);
    try {
      const expectedRev =
        activeRequest?.requestId === req.requestId ? loadedRevision : req.revisionNumber;
      const updated = await adminSetResubmitStateAtomic({
        requestId: req.requestId,
        expectedRevision: expectedRev,
        nextState,
      });
      replaceRequestInList(updated);
      if (activeRequest?.requestId === req.requestId) {
        setActiveRequest(updated);
        setLoadedRevision(updated.revisionNumber);
      }
      onNotify(
        nextState === 'allowed'
          ? `Allowed ${req.studentName || 'student'} to edit and resubmit.`
          : `Reset resubmit permission for ${req.studentName || 'student'}.`
      );
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        replaceRequestInList(err.latestRecord);
        if (activeRequest?.requestId === req.requestId) {
          setStaleConflict({
            expectedRevision: err.expectedRevision,
            actualRevision: err.actualRevision,
            latestRecord: err.latestRecord,
          });
        }
        onNotify(err.message, 'err');
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Could not update resubmit permission.',
          'err'
        );
      }
    } finally {
      setResubmitUpdatingId(null);
    }
  };

  const handleOpenGenerator = async (req: CounsellingRequestRecord) => {
    setStaleConflict(null);
    setPdfPreviewOpen(false);
    setPdfError(null);
    setActiveRequest(req);
    setLoadedRevision(req.revisionNumber);
    setOrderDraft(undefined);
    setOrderDirty(false);
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Auto-move Pending -> In Review atomically using the loaded revision guard
    if (req.status === 'pending') {
      setUpdatingStatus(true);
      try {
        const moved = await adminTransitionRequestStatusAtomic({
          requestId: req.requestId,
          expectedRevision: req.revisionNumber,
          nextStatus: 'in_review',
        });
        setActiveRequest(moved);
        setLoadedRevision(moved.revisionNumber);
        replaceRequestInList(moved);
      } catch (err) {
        if (err instanceof StaleRevisionError) {
          setStaleConflict({
            expectedRevision: err.expectedRevision,
            actualRevision: err.actualRevision,
            latestRecord: err.latestRecord,
          });
          replaceRequestInList(err.latestRecord);
        } else {
          onNotify(
            err instanceof Error ? err.message : 'Opened request, but could not switch status to In Review.',
            'err'
          );
        }
      } finally {
        setUpdatingStatus(false);
      }
    }
  };

  const handleReloadLatestRevision = async () => {
    if (!activeRequest) return;
    setReloadingRevision(true);
    try {
      const fresh = await adminGetCounsellingRequestById(activeRequest.requestId);
      if (!fresh) {
        onNotify('This request was deleted by the student.', 'err');
        setActiveRequest(null);
        setRequests((prev) => prev.filter((r) => r.requestId !== activeRequest.requestId));
        return;
      }
      setActiveRequest(fresh);
      setLoadedRevision(fresh.revisionNumber);
      setOrderDraft(undefined);
      setOrderDirty(false);
      setStaleConflict(null);
      setPdfPreviewOpen(false);
      replaceRequestInList(fresh);
      onNotify(`Reloaded latest answers (Revision #${fresh.revisionNumber}). Regenerate PDF before sending.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not reload latest revision.', 'err');
    } finally {
      setReloadingRevision(false);
    }
  };

  const syntheticSession = useMemo(() => {
    if (!activeRequest) return null;
    return toSyntheticSession(activeRequest, orderDraft);
  }, [activeRequest, orderDraft]);

  const evaluation = useMemo(() => {
    if (!syntheticSession) return null;
    return evaluateCollegeDecider({
      mode: syntheticSession.mode,
      modeA: syntheticSession.modeA,
      modeB: syntheticSession.modeB,
      tagMatrix: deciderContent?.tagMatrix,
      customOrderIds: syntheticSession.customOrderIds,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
    });
  }, [syntheticSession, deciderContent?.tagMatrix]);

  const displayRows = useMemo(() => {
    if (!evaluation || !syntheticSession) return [];
    return buildDisplayRows(evaluation.ordered, syntheticSession.modeA);
  }, [evaluation, syntheticSession]);

  const reportModel = useMemo(() => {
    if (!pdfPreviewOpen || !syntheticSession || !evaluation) return null;
    return buildDeciderReportModel({
      session: syntheticSession,
      evaluation,
      content: deciderContent,
    });
  }, [pdfPreviewOpen, syntheticSession, evaluation, deciderContent]);

  const handleMoveRow = (rowIndex: number, direction: -1 | 1) => {
    if (staleConflict) return;
    const nextIdx = rowIndex + direction;
    if (nextIdx < 0 || nextIdx >= displayRows.length) return;
    const nextOrder = moveDisplayRow(displayRows, rowIndex, direction);
    setOrderDraft(nextOrder);
    setOrderDirty(true);
  };

  const handleResetSuggestedOrder = () => {
    if (staleConflict) return;
    setOrderDraft(null);
    setOrderDirty(true);
  };

  const handleSaveAdjustedOrder = async () => {
    if (!activeRequest || staleConflict) return;
    setSavingOrder(true);
    try {
      const updated = await adminSaveRequestCustomOrderAtomic({
        requestId: activeRequest.requestId,
        expectedRevision: loadedRevision,
        adminCustomOrderIds: orderDraft === undefined ? activeRequest.adminCustomOrderIds : orderDraft,
      });
      setActiveRequest(updated);
      setLoadedRevision(updated.revisionNumber);
      setOrderDraft(undefined);
      setOrderDirty(false);
      replaceRequestInList(updated);
      onNotify('Saved adjusted preference order on this request.');
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({
          expectedRevision: err.expectedRevision,
          actualRevision: err.actualRevision,
          latestRecord: err.latestRecord,
        });
        replaceRequestInList(err.latestRecord);
        onNotify(err.message, 'err');
      } else {
        onNotify(err instanceof Error ? err.message : 'Failed to save adjusted order.', 'err');
      }
    } finally {
      setSavingOrder(false);
    }
  };

  const handleTransitionStatus = async (nextStatus: CounsellingRequestStatus) => {
    if (!activeRequest) return;
    if (staleConflict) {
      onNotify('Reload the latest revision before changing status.', 'err');
      return;
    }
    setUpdatingStatus(true);
    try {
      if (orderDirty) {
        await adminSaveRequestCustomOrderAtomic({
          requestId: activeRequest.requestId,
          expectedRevision: loadedRevision,
          adminCustomOrderIds: orderDraft === undefined ? activeRequest.adminCustomOrderIds : orderDraft,
        });
        setOrderDirty(false);
        setOrderDraft(undefined);
      }
      const updated = await adminTransitionRequestStatusAtomic({
        requestId: activeRequest.requestId,
        expectedRevision: loadedRevision,
        nextStatus,
      });
      setActiveRequest(updated);
      setLoadedRevision(updated.revisionNumber);
      replaceRequestInList(updated);
      onNotify(
        nextStatus === 'sent'
          ? 'Marked request as Sent.'
          : `Updated request status to ${statusPillMeta(nextStatus).label}.`
      );
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({
          expectedRevision: err.expectedRevision,
          actualRevision: err.actualRevision,
          latestRecord: err.latestRecord,
        });
        replaceRequestInList(err.latestRecord);
        onNotify(err.message, 'err');
      } else {
        onNotify(err instanceof Error ? err.message : 'Could not update request status.', 'err');
      }
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDownloadAdminPdf = async () => {
    if (!syntheticSession || !evaluation) return;
    setPdfGenerating(true);
    setPdfError(null);
    try {
      // Strictly local PDF generation — NEVER triggers Apps Script or Drive/Sheets writes!
      await downloadDeciderPdf({
        session: syntheticSession,
        evaluation,
        content: deciderContent,
      });
      onNotify(`Downloaded PDF for ${activeRequest?.studentName || 'student'} (no Drive/Sheets upload).`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate PDF.';
      setPdfError(msg);
      onNotify(msg, 'err');
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleConfirmDeleteRequest = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminDeleteCounsellingRequest(deleteTarget.requestId);
      setRequests((prev) => prev.filter((r) => r.requestId !== deleteTarget.requestId));
      if (activeRequest?.requestId === deleteTarget.requestId) {
        setActiveRequest(null);
        setPdfPreviewOpen(false);
      }
      setDeleteTarget(null);
      onNotify('Deleted counselling request.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete request.', 'err');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadSentBackupJson = () => {
    if (sentRequestsMatchingFilter.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      exportedAt: new Date().toISOString(),
      filter: purgeAgeFilter,
      count: sentRequestsMatchingFilter.length,
      requests: sentRequestsMatchingFilter,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `counselling-sent-requests-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportedBackupIds(sentRequestsMatchingFilter.map((r) => r.requestId));
    onNotify(`Downloaded backup JSON for ${sentRequestsMatchingFilter.length} Sent request(s).`);
  };

  const handleConfirmPurgeSent = async () => {
    if (!exportedBackupIds || exportedBackupIds.length === 0) return;
    setPurging(true);
    try {
      const res = await adminBatchPurgeSentRequests(exportedBackupIds);
      setPurgeModalOpen(false);
      setExportedBackupIds(null);
      await loadData();
      onNotify(
        `Purged ${res.deletedCount} Sent request(s)${res.skippedCount ? `, skipped ${res.skippedCount} (changed/missing)` : ''}${res.failedCount ? `, ${res.failedCount} failed` : ''}.`,
        res.failedCount === 0 ? 'ok' : 'err'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Purge failed.', 'err');
    } finally {
      setPurging(false);
    }
  };

  // --- FULL-WIDTH IN-APP ADMIN DOCUMENT GENERATOR VIEW ---
  if (activeRequest && syntheticSession && evaluation) {
    const activePill = statusPillMeta(activeRequest.status);

    if (pdfPreviewOpen && reportModel) {
      return (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#111114] border border-white/[0.12] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-300 flex flex-wrap items-center gap-2">
              <span className="font-semibold text-white">{activeRequest.studentName}</span>
              <span className="font-mono text-zinc-400">Rev #{loadedRevision}</span>
              <span className="font-mono text-emerald-300">{activeRequest.counsellingCode}</span>
              <span className="text-zinc-500">· Previewing exact A4 PDF (no Drive/Sheets upload)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={updatingStatus || Boolean(staleConflict)}
                onClick={() => void handleTransitionStatus('sent')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{updatingStatus ? 'Updating...' : 'Mark as Sent'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPdfPreviewOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/[0.14] text-xs font-semibold text-white cursor-pointer"
              >
                Back to Editor
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-3 sm:p-6">
            <PdfA4Preview
              model={reportModel}
              pdfGenerating={pdfGenerating}
              pdfError={pdfError}
              onBackToResults={() => setPdfPreviewOpen(false)}
              onPrint={() => window.print()}
              onDownloadPdf={() => void handleDownloadAdminPdf()}
            />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {/* Top Generator Control Bar */}
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveRequest(null);
                setPdfPreviewOpen(false);
                setStaleConflict(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Requests</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${activePill.className}`}>
                {activePill.label}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-mono text-zinc-200">
                Loaded Rev #{loadedRevision}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-semibold text-zinc-200">
                {activeRequest.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
              </span>
              {activeRequest.resubmitState === 'requested' && (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-[11px] font-bold text-amber-200">
                  Resubmit Requested
                </span>
              )}
              {activeRequest.resubmitState === 'allowed' && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-300">
                  Resubmit Allowed
                </span>
              )}
              <button
                type="button"
                disabled={reloadingRevision}
                onClick={() => void handleReloadLatestRevision()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reloadingRevision ? 'animate-spin' : ''}`} />
                <span>Refresh Request</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
            <div className="space-y-1 min-w-0">
              <h2 className="font-display text-xl font-bold text-white break-words">
                {activeRequest.studentName || 'Unnamed Student'}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                <span className="font-mono text-emerald-300 font-semibold">
                  {activeRequest.counsellingCode || 'NO_CODE'}
                </span>
                <span className="text-zinc-600">·</span>
                <span className="break-all">{activeRequest.studentEmail}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyEmail(activeRequest.studentEmail, `gen-${activeRequest.requestId}`)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-semibold text-white cursor-pointer"
                >
                  {copiedKey === `gen-${activeRequest.requestId}` ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedKey === `gen-${activeRequest.requestId}` ? 'Copied!' : 'Copy Email'}</span>
                </button>
                <a
                  href={buildMailtoHref(
                    activeRequest.studentEmail,
                    activeRequest.counsellingCode,
                    activeRequest.studentName
                  )}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/30 hover:bg-blue-500/25 text-[11px] font-semibold text-blue-200"
                >
                  <Mail className="w-3 h-3" />
                  <span>Open Email</span>
                </a>
              </div>
              <p className="text-[11px] text-zinc-500">
                Submitted: {formatDateTime(activeRequest.submittedAt)} · Last updated: {formatDateTime(activeRequest.updatedAt)}
                {activeRequest.sentAt ? ` · Sent: ${formatDateTime(activeRequest.sentAt)}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeRequest.resubmitState !== 'allowed' ? (
                <button
                  type="button"
                  disabled={resubmitUpdatingId === activeRequest.requestId || Boolean(staleConflict)}
                  onClick={() => void handleSetResubmitState(activeRequest, 'allowed')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-45"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {resubmitUpdatingId === activeRequest.requestId ? 'Updating...' : 'Allow Resubmit'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={resubmitUpdatingId === activeRequest.requestId || Boolean(staleConflict)}
                  onClick={() => void handleSetResubmitState(activeRequest, 'none')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.14] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
                >
                  <span>Lock Resubmit</span>
                </button>
              )}
              {activeRequest.resubmitState === 'requested' && (
                <button
                  type="button"
                  disabled={resubmitUpdatingId === activeRequest.requestId || Boolean(staleConflict)}
                  onClick={() => void handleSetResubmitState(activeRequest, 'none')}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-300 cursor-pointer disabled:opacity-45"
                >
                  Decline
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPdfError(null);
                  setPdfPreviewOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview PDF</span>
              </button>
              <button
                type="button"
                disabled={pdfGenerating}
                onClick={() => void handleDownloadAdminPdf()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{pdfGenerating ? 'Generating...' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                disabled={updatingStatus || Boolean(staleConflict)}
                onClick={() => void handleTransitionStatus('sent')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{activeRequest.status === 'sent' ? 'Sent ✓' : 'Mark as Sent'}</span>
              </button>
            </div>
          </div>

          {/* Stale Revision Conflict Warning Banner */}
          {staleConflict && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/15 border border-amber-400/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 text-xs text-amber-100">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-200">
                    Stale Revision Detected (Loaded Rev #{staleConflict.expectedRevision} → Latest Rev #{staleConflict.actualRevision})
                  </p>
                  <p className="leading-relaxed">
                    This student edited and resubmitted their quiz answers while you had this generator open. <strong>Mark as Sent</strong> and <strong>Save Adjusted Order</strong> are blocked so an outdated PDF is never marked sent.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={reloadingRevision}
                onClick={() => void handleReloadLatestRevision()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reloadingRevision ? 'animate-spin' : ''}`} />
                <span>Reload Latest Revision</span>
              </button>
            </div>
          )}

          {pdfError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/15 border border-red-400/35 px-3.5 py-2.5 text-xs text-red-200"
            >
              {pdfError}
            </div>
          )}
        </div>

        {/* Light A4-Friendly Preference Editor using EXACT existing engine */}
        <div className="rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] p-4 sm:p-6 text-[#0F171E] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE3E8] pb-3.5">
            <div className="space-y-0.5">
              <h3 className="font-display text-lg font-bold text-[#0F171E]">
                Preference Order Editor (Exact Shared Decider Engine)
              </h3>
              <p className="text-xs text-zinc-600">
                Move rows up or down to tailor this student&apos;s document, save your adjustment to this request, then Preview or Download PDF.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(staleConflict)}
                onClick={handleResetSuggestedOrder}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#DFE3E8] hover:border-zinc-400 text-xs font-semibold text-[#0F171E] cursor-pointer disabled:opacity-45"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Suggested</span>
              </button>
              <button
                type="button"
                disabled={savingOrder || !orderDirty || Boolean(staleConflict)}
                onClick={() => void handleSaveAdjustedOrder()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F171E] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-45"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingOrder ? 'Saving...' : orderDirty ? 'Save Adjusted Order*' : 'Order Saved'}</span>
              </button>
            </div>
          </div>

          {evaluation.notices.length > 0 && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 space-y-1 text-xs text-blue-900">
              <p className="font-bold">Engine Notices</p>
              <ul className="list-disc pl-5 space-y-0.5">
                {evaluation.notices.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Student Summary Snapshot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl bg-white border border-[#DFE3E8] p-3">
              <p className="text-zinc-500">Class 12 Maths</p>
              <p className="font-bold text-[#0F171E] mt-0.5">
                {activeRequest.modeA.hasClass12Maths === 'no' ? 'No (excluded Maths-only)' : 'Yes'}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-[#DFE3E8] p-3">
              <p className="text-zinc-500">Category</p>
              <p className="font-bold text-[#0F171E] mt-0.5">
                {activeRequest.modeB.category || 'Not specified'}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-[#DFE3E8] p-3">
              <p className="text-zinc-500">
                {activeRequest.mode === 'after_exam' ? 'Exam Marks / CRL' : 'Expected Marks'}
              </p>
              <p className="font-bold text-[#0F171E] mt-0.5 tabular-nums">
                {activeRequest.mode === 'after_exam'
                  ? `${activeRequest.modeB.marks || '—'} / 240${activeRequest.modeB.crlRank ? ` (CRL ${activeRequest.modeB.crlRank})` : ''}`
                  : `${activeRequest.modeA.expectedMarksBeforeExam || '—'} / 240`}
              </p>
            </div>
            <div className="rounded-xl bg-white border border-[#DFE3E8] p-3">
              <p className="text-zinc-500">Home State</p>
              <p className="font-bold text-[#0F171E] mt-0.5">
                {activeRequest.modeA.homeState || 'Not specified'}
              </p>
            </div>
          </div>

          {/* Preference Order Rows with Up / Down Reordering */}
          <div className="space-y-2">
            {displayRows.map((row, idx) => (
              <div
                key={row.key}
                className={`rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 ${
                  row.eligibleMaths
                    ? 'bg-white border-[#DFE3E8]'
                    : 'bg-red-50/70 border-red-200'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#0F171E] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {row.displayRank}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p
                      className={`text-sm font-semibold break-words ${
                        row.eligibleMaths ? 'text-[#0F171E]' : 'text-red-700'
                      }`}
                    >
                      {row.displayName}
                    </p>
                    <p className="text-[11px] text-zinc-600">
                      {row.state} · {row.region}
                      {!row.eligibleMaths
                        ? ' · Not eligible: needs Class 12 Maths'
                        : row.chanceSummary
                          ? ` · ${row.chanceSummary}`
                          : row.chanceLabel
                            ? ` · Chance: ${row.chanceLabel}`
                            : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || Boolean(staleConflict)}
                    aria-label={`Move ${row.displayName} up`}
                    onClick={() => handleMoveRow(idx, -1)}
                    className="p-2 rounded-lg bg-[#F4F5F7] border border-[#DFE3E8] hover:bg-zinc-200 text-[#0F171E] cursor-pointer disabled:opacity-35"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === displayRows.length - 1 || Boolean(staleConflict)}
                    aria-label={`Move ${row.displayName} down`}
                    onClick={() => handleMoveRow(idx, 1)}
                    className="p-2 rounded-lg bg-[#F4F5F7] border border-[#DFE3E8] hover:bg-zinc-200 text-[#0F171E] cursor-pointer disabled:opacity-35"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {activeRequest.modeB.notes && (
            <div className="rounded-xl bg-white border border-[#DFE3E8] p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#0F171E]">Student Notes / Questions</p>
              <p className="text-xs text-zinc-700 whitespace-pre-wrap leading-relaxed">
                {activeRequest.modeB.notes}
              </p>
            </div>
          )}

          {/* Status Revert Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DFE3E8]">
            <p className="text-[11px] text-zinc-600">
              Reminder: Download PDF and attach it manually in your email client. Clicking <strong>Download PDF</strong> here never writes to Google Drive or Sheets.
            </p>
            <div className="flex items-center gap-2">
              {activeRequest.status !== 'pending' && (
                <button
                  type="button"
                  disabled={updatingStatus || Boolean(staleConflict)}
                  onClick={() => void handleTransitionStatus('pending')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#DFE3E8] hover:border-zinc-400 text-[11px] font-semibold text-zinc-700 cursor-pointer disabled:opacity-45"
                >
                  Move back to Pending
                </button>
              )}
              {activeRequest.status === 'sent' && (
                <button
                  type="button"
                  disabled={updatingStatus || Boolean(staleConflict)}
                  onClick={() => void handleTransitionStatus('in_review')}
                  className="px-3 py-1.5 rounded-lg bg-white border border-[#DFE3E8] hover:border-zinc-400 text-[11px] font-semibold text-zinc-700 cursor-pointer disabled:opacity-45"
                >
                  Re-open as In Review
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- QUEUE VIEW ---
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Inbox className="w-5 h-5 text-amber-400" />
            <span>Counselling Approval Requests (System 2)</span>
          </h2>
          <p className="text-xs text-zinc-400">
            Review student quiz submissions, open the exact College Decider engine to adjust preference orders, preview/download PDFs locally, copy the student&apos;s email, and mark requests Sent once emailed manually.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 hover:bg-emerald-500/25 text-xs font-bold text-emerald-200 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Status Tabs & Search */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            {(
              [
                { id: 'pending', label: `Pending (${counts.pending})` },
                { id: 'in_review', label: `In Review (${counts.in_review})` },
                { id: 'sent', label: `Sent (${counts.sent})` },
                { id: 'resubmit_requested', label: `Resubmit Req. (${counts.resubmit_requested})` },
              ] as { id: QueueTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusTab(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  statusTab === t.id
                    ? t.id === 'resubmit_requested'
                      ? 'bg-amber-400 text-zinc-950'
                      : 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, email, code, UID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
            />
          </div>
        </div>

        {/* Annual Cycle Retention Bar (visible on Sent tab) */}
        {statusTab === 'sent' && (
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.1] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-zinc-300 max-w-2xl">
              <Archive className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-white">Annual cycle retention:</strong> Sent requests stay in Firestore until pruned. After an admission cycle ends, export older Sent requests as a local JSON backup and purge them to keep your database lightweight across years.
              </span>
            </div>
            <button
              type="button"
              disabled={counts.sent === 0}
              onClick={() => {
                setExportedBackupIds(null);
                setPurgeAgeFilter('365d');
                setPurgeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer disabled:opacity-45 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export &amp; Purge Sent Requests</span>
            </button>
          </div>
        )}

        {/* Request Cards */}
        {loading ? (
          <div className="py-12 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading counselling requests...</span>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] py-10 px-4 text-center space-y-1.5">
            <Clock className="w-5 h-5 text-zinc-500 mx-auto" />
            <p className="text-sm font-semibold text-zinc-300">
              {statusTab === 'resubmit_requested'
                ? 'No resubmit requests right now'
                : `No ${statusPillMeta(statusTab).label.toLowerCase()} requests`}
            </p>
            <p className="text-xs text-zinc-500">
              {statusTab === 'pending'
                ? 'When System 2 is active and a student clicks Submit Counselling Guide Request, it appears here.'
                : statusTab === 'resubmit_requested'
                  ? 'When a student clicks Request a Resubmit, it appears here for your approval.'
                  : 'No matching records in this tab right now.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => {
              const pill = statusPillMeta(req.status);
              const copyKey = `card-${req.requestId}`;
              return (
                <article
                  key={req.requestId}
                  className="rounded-2xl bg-black/30 border border-white/[0.1] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-white/20 transition-colors"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-white break-words">
                        {req.studentName || 'Unnamed Student'}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${pill.className}`}>
                        {pill.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-semibold text-zinc-300">
                        {req.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-200">
                        Rev #{req.revisionNumber}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-emerald-300">
                        {req.counsellingCode || 'NO_CODE'}
                      </span>
                      {req.resubmitState === 'requested' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-200">
                          Resubmit Requested
                        </span>
                      )}
                      {req.resubmitState === 'allowed' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                          Resubmit Allowed
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                      <span className="break-all">{req.studentEmail}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyEmail(req.studentEmail, copyKey)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] text-[10.5px] font-semibold text-white cursor-pointer"
                      >
                        {copiedKey === copyKey ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === copyKey ? 'Copied!' : 'Copy Email'}</span>
                      </button>
                      <a
                        href={buildMailtoHref(req.studentEmail, req.counsellingCode, req.studentName)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/30 hover:bg-blue-500/25 text-[10.5px] font-semibold text-blue-200"
                      >
                        <Mail className="w-3 h-3" />
                        <span>Mailto</span>
                      </a>
                    </div>

                    <p className="text-[11px] text-zinc-500">
                      Submitted: {formatDateTime(req.submittedAt)} · Updated: {formatDateTime(req.updatedAt)}
                      {req.sentAt ? ` · Sent: ${formatDateTime(req.sentAt)}` : ''}
                      {req.resubmitRequestedAt
                        ? ` · Resubmit Req.: ${formatDateTime(req.resubmitRequestedAt)}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.resubmitState !== 'allowed' ? (
                      <button
                        type="button"
                        disabled={resubmitUpdatingId === req.requestId}
                        onClick={() => void handleSetResubmitState(req, 'allowed')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-45"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {resubmitUpdatingId === req.requestId ? 'Updating...' : 'Allow Resubmit'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={resubmitUpdatingId === req.requestId}
                        onClick={() => void handleSetResubmitState(req, 'none')}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
                      >
                        Lock Resubmit
                      </button>
                    )}
                    {req.resubmitState === 'requested' && (
                      <button
                        type="button"
                        disabled={resubmitUpdatingId === req.requestId}
                        onClick={() => void handleSetResubmitState(req, 'none')}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-300 cursor-pointer disabled:opacity-45"
                      >
                        Decline
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleOpenGenerator(req)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Review &amp; Generate PDF</span>
                    </button>
                    <button
                      type="button"
                      title="Delete request"
                      onClick={() => setDeleteTarget(req)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-500/15 border border-red-400/30 hover:bg-red-500/25 text-xs font-semibold text-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirm Delete Request Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111114] border border-red-400/35 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-400" />
                <span>Delete counselling request?</span>
              </h4>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              This permanently removes this student&apos;s request snapshot from Firestore (helpful for privacy/removal requests). It does not delete their account or subscription.
            </p>
            <div className="rounded-xl bg-black/40 border border-white/[0.1] p-3 text-xs font-mono text-zinc-200 space-y-1">
              <p>Name: {deleteTarget.studentName || '—'}</p>
              <p>Email: {deleteTarget.studentEmail}</p>
              <p>Code: {deleteTarget.counsellingCode || '—'} (Rev #{deleteTarget.revisionNumber})</p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDeleteRequest()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export & Purge Sent Requests Modal */}
      {purgeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !purging) setPurgeModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#111114] border border-white/[0.14] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h4 className="text-base font-bold text-white flex items-center gap-2">
                <Archive className="w-4 h-4 text-emerald-400" />
                <span>Export &amp; Purge Sent Requests</span>
              </h4>
              <button
                type="button"
                disabled={purging}
                onClick={() => setPurgeModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Step 1 downloads a local JSON backup of matching <strong className="text-zinc-200">Sent</strong> requests. Step 2 unlocks after the backup downloads and deletes <strong className="text-zinc-200">only</strong> those exported records (Pending and In Review requests—or any student who resubmits right before purging—are always preserved).
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200 block">
                Select Sent requests to archive &amp; prune
              </label>
              <select
                value={purgeAgeFilter}
                disabled={purging}
                onChange={(e) => {
                  setPurgeAgeFilter(e.target.value as PurgeAgeFilter);
                  setExportedBackupIds(null);
                }}
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white"
              >
                <option value="90d">Older than 90 days</option>
                <option value="180d">Older than 6 months</option>
                <option value="365d">Older than 1 year (recommended annual cleanup)</option>
                <option value="all">All Sent requests ({counts.sent})</option>
              </select>
              <p className="text-[11px] text-zinc-400">
                Matching Sent records: <strong className="text-white">{sentRequestsMatchingFilter.length}</strong>
              </p>
            </div>

            {exportedBackupIds && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Backup downloaded for {exportedBackupIds.length} record(s). Purge is now unlocked.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={purging}
                onClick={() => setPurgeModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={purging || sentRequestsMatchingFilter.length === 0}
                onClick={handleDownloadSentBackupJson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                <Download className="w-3.5 h-3.5" />
                <span>1. Download JSON Backup</span>
              </button>
              <button
                type="button"
                disabled={purging || !exportedBackupIds || exportedBackupIds.length === 0}
                onClick={() => void handleConfirmPurgeSent()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {purging
                    ? 'Purging...'
                    : `2. Purge Exported (${exportedBackupIds?.length ?? 0})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Export CSV Large Modal */}
      <AdminRequestsCsvModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        reviewWindowText={reviewWindowText}
        onNotify={onNotify}
      />
    </div>
  );
}
