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
  Lock,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { AdminRequestReviewModal } from './AdminRequestReviewModal';
import { AdminRequestsCsvModal } from './AdminRequestsCsvModal';
import { buildDisplayRows, moveDisplayRow } from '../features/collegeDecider/displayRows';
import { PdfA4Preview } from '../features/collegeDecider/PdfA4Preview';
import {
  CURRENT_DECIDER_RULES_VERSION,
  DECIDER_PROGRAMS,
} from '../features/collegeDecider/programs';
import {
  downloadDeciderPdf,
  downloadDeciderPdfFromModel,
} from '../features/collegeDecider/reportGenerator';
import { buildDeciderReportModel } from '../features/collegeDecider/reportModel';
import { buildReportModelFromFixedResult } from '../features/collegeDecider/compactGuidanceCodec';
import { evaluateCollegeDecider } from '../features/collegeDecider/scoring';
import { loadPremiumDeciderContent } from '../features/collegeDecider/storage';
import type {
  DeciderSessionState,
  ModeAAnswers,
  ModeBAnswers,
  PremiumDeciderContent,
} from '../features/collegeDecider/types';
import { adminLoadDeciderCodeRecords } from '../features/collegeDecider/counsellingCode';
import {
  adminBatchPurgeSentRequests,
  adminDeleteCounsellingRequest,
  adminGetCounsellingRequestById,
  adminListCounsellingRequests,
  adminSaveRequestCustomOrderAtomic,
  adminSetResubmitStateAtomic,
  adminTransitionRequestStatusAtomic,
  auditCounsellingCodeMismatches,
  FixedLockConflictError,
  getRequestTimestampMs,
  hasActiveWebsiteAccess,
  hasAnyWebsiteAccessRecord,
  isFixedResultOutdated,
  isWebsiteAccessExpired,
  loadCounsellingWorkflowConfig,
  StaleRevisionError,
  type CodeMismatchAuditRow,
  type CounsellingRequestRecord,
  type CounsellingRequestStatus,
} from '../features/collegeDecider/workflowService';

interface AdminCounsellingRequestsSectionProps {
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
  onPendingCountChange?: (count: number) => void;
}

type PurgeAgeFilter = '90d' | '180d' | '365d' | 'all';
type InventoryMode = 'before_exam' | 'after_exam';
type QueueTab = CounsellingRequestStatus | 'resubmit_requested' | 'open_complaints';

interface ModeQueueCounts {
  total: number;
  pending: number;
  in_review: number;
  sent: number;
  resubmit_requested: number;
  open_complaints: number;
}

function emptyModeCounts(): ModeQueueCounts {
  return {
    total: 0,
    pending: 0,
    in_review: 0,
    sent: 0,
    resubmit_requested: 0,
    open_complaints: 0,
  };
}

interface DiffComparableSubmission {
  studentName: string;
  counsellingCode: string;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
}

interface AnswerDiffRow {
  field: string;
  previousVal: string;
  nextVal: string;
}

const PROGRAM_NAME_BY_ID = new Map(DECIDER_PROGRAMS.map((p) => [p.id, p.shortName || p.name]));

function formatVal(val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if (Array.isArray(val)) return val.length === 0 ? '—' : val.join(', ');
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

function formatProgramIdList(ids: number[] | null | undefined): string {
  if (!ids || ids.length === 0) return '—';
  return ids.map((id) => PROGRAM_NAME_BY_ID.get(id) ?? `#${id}`).join(' → ');
}

function formatRatingsMap(map: Record<string, number> | undefined | null): string {
  if (!map || typeof map !== 'object') return '—';
  const entries = Object.entries(map)
    .filter(([, v]) => typeof v === 'number')
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '—';
  return entries.map(([k, v]) => `${k.toUpperCase()}: ${v}`).join(', ');
}

function formatPickRatingsMap(map: Record<number, number> | undefined | null): string {
  if (!map || typeof map !== 'object') return '—';
  const entries = Object.entries(map)
    .filter(([, v]) => typeof v === 'number')
    .sort(([a], [b]) => Number(a) - Number(b));
  if (entries.length === 0) return '—';
  return entries
    .map(([id, v]) => `${PROGRAM_NAME_BY_ID.get(Number(id)) ?? `#${id}`}: ${v}`)
    .join(', ');
}

function buildAnswerDiffRows(
  prev: DiffComparableSubmission,
  next: DiffComparableSubmission
): AnswerDiffRow[] {
  const rows: AnswerDiffRow[] = [];
  const push = (field: string, a: string, b: string) => {
    if (a !== b) rows.push({ field, previousVal: a, nextVal: b });
  };
  push('Student Name', formatVal(prev.studentName), formatVal(next.studentName));
  push('Home State', formatVal(prev.modeA.homeState), formatVal(next.modeA.homeState));
  push('Class 12 Maths', formatVal(prev.modeA.hasClass12Maths), formatVal(next.modeA.hasClass12Maths));
  push('Primary Subject', formatVal(prev.modeA.primarySubject), formatVal(next.modeA.primarySubject));
  push(
    'Secondary Subjects',
    formatVal(prev.modeA.secondarySubjects),
    formatVal(next.modeA.secondarySubjects)
  );
  push('Career Goal', formatVal(prev.modeA.careerGoal), formatVal(next.modeA.careerGoal));
  push('B.Tech Branch', formatVal(prev.modeA.btechBranch), formatVal(next.modeA.btechBranch));
  push(
    'B.Tech Strictness',
    formatVal(prev.modeA.btechBranchStrict),
    formatVal(next.modeA.btechBranchStrict)
  );
  push('B.Tech Fallback', formatVal(prev.modeA.btechFallback), formatVal(next.modeA.btechFallback));
  push(
    'Science vs Branch',
    formatVal(prev.modeA.scienceVsBranchChoice),
    formatVal(next.modeA.scienceVsBranchChoice)
  );
  push('Matters More', formatVal(prev.modeA.mattersMore), formatVal(next.modeA.mattersMore));
  push(
    '1st Priority Strength',
    formatVal(prev.modeA.firstPriorityStrength),
    formatVal(next.modeA.firstPriorityStrength)
  );
  push(
    'Institute Importance',
    formatVal(prev.modeA.instituteImportance),
    formatVal(next.modeA.instituteImportance)
  );
  push(
    'Near Home Importance',
    formatVal(prev.modeA.nearHomeImportance),
    formatVal(next.modeA.nearHomeImportance)
  );
  push(
    'Economics Interest',
    formatVal(prev.modeA.economicsInterest),
    formatVal(next.modeA.economicsInterest)
  );
  push('CDS Preference', formatVal(prev.modeA.cdsPreference), formatVal(next.modeA.cdsPreference));
  push('Degree Track', formatVal(prev.modeA.degreeTrack), formatVal(next.modeA.degreeTrack));
  push('Coding Comfort', formatVal(prev.modeA.codingComfort), formatVal(next.modeA.codingComfort));
  push('Campus Setting', formatVal(prev.modeA.campusSetting), formatVal(next.modeA.campusSetting));
  push('Preferred Region', formatVal(prev.modeA.preferredRegion), formatVal(next.modeA.preferredRegion));
  push('Distance Pref', formatVal(prev.modeA.distancePref), formatVal(next.modeA.distancePref));
  push('Weather Pref', formatVal(prev.modeA.weatherPref), formatVal(next.modeA.weatherPref));
  push('NIRF Importance', formatVal(prev.modeA.nirfImportance), formatVal(next.modeA.nirfImportance));
  push('Campus Age Pref', formatVal(prev.modeA.campusAgePref), formatVal(next.modeA.campusAgePref));
  push(
    'Explicit Picks',
    formatProgramIdList(prev.modeA.explicitPicks),
    formatProgramIdList(next.modeA.explicitPicks)
  );
  push(
    'Explicit Pick Ratings',
    formatPickRatingsMap(prev.modeA.explicitPickRatings),
    formatPickRatingsMap(next.modeA.explicitPickRatings)
  );
  push(
    'Subject Interest Ratings',
    formatRatingsMap(prev.modeA.subjectInterestRatings as Record<string, number> | undefined),
    formatRatingsMap(next.modeA.subjectInterestRatings as Record<string, number> | undefined)
  );
  push(
    'Expected Marks (Before Exam)',
    formatVal(prev.modeA.expectedMarksBeforeExam),
    formatVal(next.modeA.expectedMarksBeforeExam)
  );
  push('Category', formatVal(prev.modeB.category), formatVal(next.modeB.category));
  push('Exam Marks', formatVal(prev.modeB.marks), formatVal(next.modeB.marks));
  push('CRL Rank', formatVal(prev.modeB.crlRank), formatVal(next.modeB.crlRank));
  push('Category Rank', formatVal(prev.modeB.categoryRank), formatVal(next.modeB.categoryRank));
  push(
    'Subject Ratings (Mode B)',
    formatRatingsMap(prev.modeB.ratings as Record<string, number>),
    formatRatingsMap(next.modeB.ratings as Record<string, number>)
  );
  push('Student Notes', formatVal(prev.modeB.notes), formatVal(next.modeB.notes));
  push(
    'Custom Preference Order',
    formatProgramIdList(prev.customOrderIds),
    formatProgramIdList(next.customOrderIds)
  );
  return rows;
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
  const [modeTab, setModeTab] = useState<InventoryMode>('before_exam');
  const [statusTab, setStatusTab] = useState<QueueTab>('pending');
  const [searchText, setSearchText] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [reviewWindowText, setReviewWindowText] = useState('2 days');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [resubmitUpdatingId, setResubmitUpdatingId] = useState<string | null>(null);
  const [showPrevSnapshot, setShowPrevSnapshot] = useState(false);

  // Read-only code mismatch audit panel state (no repair writes)
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditRows, setAuditRows] = useState<CodeMismatchAuditRow[]>([]);
  const [auditScannedCodes, setAuditScannedCodes] = useState(0);
  const [auditHitCap, setAuditHitCap] = useState(false);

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
  const [reviewTarget, setReviewTarget] = useState<CounsellingRequestRecord | null>(null);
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

  const countsByMode = useMemo(() => {
    const result: Record<InventoryMode, ModeQueueCounts> = {
      before_exam: emptyModeCounts(),
      after_exam: emptyModeCounts(),
    };
    for (const r of requests) {
      const bucket = r.mode === 'after_exam' ? result.after_exam : result.before_exam;
      bucket.total += 1;
      if (r.status === 'pending') bucket.pending += 1;
      else if (r.status === 'in_review') bucket.in_review += 1;
      else bucket.sent += 1;
      if (r.resubmitState === 'requested') bucket.resubmit_requested += 1;
      if (r.complaint?.status === 'open') bucket.open_complaints += 1;
    }
    return result;
  }, [requests]);

  const counts = countsByMode[modeTab];
  const activeModeLabel = modeTab === 'after_exam' ? 'After Exam' : 'Before Exam';

  const filteredRequests = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return requests.filter((r) => {
      if (r.mode !== modeTab) return false;
      if (statusTab === 'resubmit_requested') {
        if (r.resubmitState !== 'requested') return false;
      } else if (statusTab === 'open_complaints') {
        if (r.complaint?.status !== 'open') return false;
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
  }, [requests, modeTab, statusTab, searchText]);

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
      if (r.mode !== modeTab || r.status !== 'sent') return false;
      if (purgeAgeFilter === 'all') return true;
      const ts = getRequestTimestampMs(r.sentAt || r.updatedAt || r.submittedAt);
      return ts > 0 && ts <= cutoffMs;
    });
  }, [requests, modeTab, purgeAgeFilter]);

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
    adminAction: 'allow' | 'decline' | 'revoke'
  ) => {
    setResubmitUpdatingId(req.requestId);
    const nextState: 'allowed' | 'none' = adminAction === 'allow' ? 'allowed' : 'none';
    const hadStaged = Boolean(req.pendingResubmitData);
    try {
      const expectedRev =
        activeRequest?.requestId === req.requestId ? loadedRevision : req.revisionNumber;
      const updated = await adminSetResubmitStateAtomic({
        requestId: req.requestId,
        expectedRevision: expectedRev,
        nextState,
        adminAction,
      });
      replaceRequestInList(updated);
      if (activeRequest?.requestId === req.requestId) {
        setActiveRequest(updated);
        setLoadedRevision(updated.revisionNumber);
        setOrderDraft(updated.adminCustomOrderIds ?? updated.customOrderIds ?? undefined);
      }
      const studentLabel = req.studentName || 'student';
      if (adminAction === 'allow' && hadStaged && updated.resubmitOutcome === 'applied') {
        onNotify(
          `Approved & applied ${studentLabel}'s staged answers as Rev #${updated.revisionNumber}${updated.counsellingCode ? ` (${updated.counsellingCode})` : ''}.`
        );
      } else if (adminAction === 'allow') {
        onNotify(`Unlocked resubmit access for ${studentLabel}.`);
      } else if (adminAction === 'decline') {
        onNotify(`Declined resubmit request for ${studentLabel}. Previous submission stays active.`);
      } else {
        onNotify(`Revoked resubmit unlock for ${studentLabel}. Previous submission stays active.`);
      }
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

  const handleRunCodeMismatchAudit = async () => {
    setAuditLoading(true);
    setAuditOpen(true);
    try {
      const codeRecords = await adminLoadDeciderCodeRecords();
      const found = auditCounsellingCodeMismatches(requests, codeRecords);
      setAuditRows(found);
      setAuditScannedCodes(codeRecords.length);
      setAuditHitCap(codeRecords.length >= 250 || requests.length >= 500);
      onNotify(
        found.length === 0
          ? `Code audit complete: 0 mismatches found across ${requests.length} loaded request(s).`
          : `Code audit found ${found.length} mismatch(es) (read-only — no data changed).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to run code mismatch audit.', 'err');
    } finally {
      setAuditLoading(false);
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

  const isActiveOutdated = Boolean(activeRequest && isFixedResultOutdated(activeRequest));
  const isActiveLockedCurrent = Boolean(activeRequest?.fixedResult && !isActiveOutdated);

  const reportModel = useMemo(() => {
    if (!pdfPreviewOpen) return null;
    if (isActiveLockedCurrent && activeRequest?.fixedResult) {
      return buildReportModelFromFixedResult({
        fixedResult: activeRequest.fixedResult,
        compactAnswers: activeRequest.compactAnswers,
        content: deciderContent,
      });
    }
    if (!syntheticSession || !evaluation) return null;
    return buildDeciderReportModel({
      session: syntheticSession,
      evaluation,
      content: deciderContent,
    });
  }, [pdfPreviewOpen, isActiveLockedCurrent, activeRequest, syntheticSession, evaluation, deciderContent]);

  const handleMoveRow = (rowIndex: number, direction: -1 | 1) => {
    if (staleConflict || isActiveLockedCurrent) return;
    const nextIdx = rowIndex + direction;
    if (nextIdx < 0 || nextIdx >= displayRows.length) return;
    const nextOrder = moveDisplayRow(displayRows, rowIndex, direction);
    setOrderDraft(nextOrder);
    setOrderDirty(true);
  };

  const handleResetSuggestedOrder = () => {
    if (staleConflict || isActiveLockedCurrent) return;
    setOrderDraft(null);
    setOrderDirty(true);
  };

  const handleSaveAdjustedOrder = async () => {
    if (!activeRequest || staleConflict) return;
    if (isActiveLockedCurrent) {
      onNotify('Preference order is locked by Fixed Settings. Unlock in Review before editing.', 'err');
      return;
    }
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
      } else if (err instanceof FixedLockConflictError) {
        onNotify(err.message, 'err');
        void handleReloadLatestRevision();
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
      if (orderDirty && !isActiveLockedCurrent) {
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
      if (isActiveLockedCurrent && activeRequest?.fixedResult) {
        const lockedModel = buildReportModelFromFixedResult({
          fixedResult: activeRequest.fixedResult,
          compactAnswers: activeRequest.compactAnswers,
          content: deciderContent,
        });
        await downloadDeciderPdfFromModel(lockedModel);
      } else {
        await downloadDeciderPdf({
          session: syntheticSession,
          evaluation,
          content: deciderContent,
        });
      }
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
      mode: modeTab,
      filter: purgeAgeFilter,
      count: sentRequestsMatchingFilter.length,
      requests: sentRequestsMatchingFilter,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `counselling-${modeTab}-sent-requests-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setExportedBackupIds(sentRequestsMatchingFilter.map((r) => r.requestId));
    onNotify(`Downloaded backup JSON for ${sentRequestsMatchingFilter.length} ${activeModeLabel} Sent request(s).`);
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
              {isActiveLockedCurrent && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-[11px] font-bold text-blue-200">
                  <Lock className="w-3 h-3" />
                  <span>Fixed / Locked</span>
                </span>
              )}
              {isActiveOutdated && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/45 text-[11px] font-bold text-amber-200">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Lock Outdated</span>
                </span>
              )}
              {activeRequest.resubmitState === 'requested' && (
                <>
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-[11px] font-bold text-amber-200">
                    Resubmit Requested
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                      activeRequest.pendingResubmitData
                        ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                        : 'bg-white/[0.06] border-white/[0.12] text-zinc-300'
                    }`}
                  >
                    {activeRequest.pendingResubmitData
                      ? 'New Answers Attached'
                      : 'Unlock Requested'}
                  </span>
                </>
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
                  onClick={() => void handleSetResubmitState(activeRequest, 'allow')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-45"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {resubmitUpdatingId === activeRequest.requestId
                      ? 'Updating...'
                      : activeRequest.pendingResubmitData
                        ? 'Approve & Apply New Answers'
                        : 'Allow Resubmit'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={resubmitUpdatingId === activeRequest.requestId || Boolean(staleConflict)}
                  onClick={() => void handleSetResubmitState(activeRequest, 'revoke')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-xs font-semibold text-red-200 cursor-pointer disabled:opacity-45"
                >
                  <span>Revoke Unlock</span>
                </button>
              )}
              {activeRequest.resubmitState === 'requested' && (
                <button
                  type="button"
                  disabled={resubmitUpdatingId === activeRequest.requestId || Boolean(staleConflict)}
                  onClick={() => void handleSetResubmitState(activeRequest, 'decline')}
                  className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
                >
                  Decline Resubmit
                </button>
              )}
              <button
                type="button"
                onClick={() => setReviewTarget(activeRequest)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Review &amp; Lock</span>
              </button>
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

          {/* Side-by-Side Diff View for Staged Pending Answers */}
          {activeRequest.pendingResubmitData && (() => {
            const diffRows = buildAnswerDiffRows(
              {
                studentName: activeRequest.studentName,
                counsellingCode: activeRequest.counsellingCode,
                modeA: activeRequest.modeA,
                modeB: activeRequest.modeB,
                customOrderIds: activeRequest.customOrderIds,
              },
              {
                studentName: activeRequest.pendingResubmitData.studentName,
                counsellingCode: activeRequest.pendingResubmitData.counsellingCode,
                modeA: activeRequest.pendingResubmitData.modeA,
                modeB: activeRequest.pendingResubmitData.modeB,
                customOrderIds: activeRequest.pendingResubmitData.customOrderIds,
              }
            );
            return (
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-bold text-sky-100">
                      Staged Resubmit Changes — Review Before Approving
                    </h3>
                    <p className="text-[11.5px] text-sky-200/85">
                      Comparing active <strong>Rev #{activeRequest.revisionNumber}</strong> against the student&apos;s staged answers
                      {activeRequest.pendingResubmitData.stagedAt
                        ? ` (staged ${formatDateTime(activeRequest.pendingResubmitData.stagedAt)})`
                        : ''}
                      . Approving atomically promotes these answers as Rev #{activeRequest.revisionNumber + 1}.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-[11px] font-bold text-sky-100 tabular-nums">
                    {diffRows.length} {diffRows.length === 1 ? 'change' : 'changes'}
                  </span>
                </div>
                {diffRows.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-sky-400/25 bg-black/35">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                          <th className="py-2 px-3 font-semibold">Field</th>
                          <th className="py-2 px-3 font-semibold">Previous Active</th>
                          <th className="py-2 px-3 font-semibold text-sky-200">Staged New</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {diffRows.map((row) => (
                          <tr key={row.field}>
                            <td className="py-2 px-3 font-semibold text-zinc-200 align-top whitespace-nowrap">
                              {row.field}
                            </td>
                            <td className="py-2 px-3 text-zinc-400 align-top break-words">
                              {row.previousVal}
                            </td>
                            <td className="py-2 px-3 text-sky-100 font-medium align-top break-words bg-sky-500/10">
                              {row.nextVal}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-sky-200/80">
                    No field-level differences detected between the active submission and staged payload.
                  </p>
                )}
              </div>
            );
          })()}

          {/* Admin-only Single-Slot Previous Revision Snapshot */}
          {activeRequest.previousRevisionSnapshot && (() => {
            const prevSnap = activeRequest.previousRevisionSnapshot;
            const revDiffRows = buildAnswerDiffRows(
              {
                studentName: prevSnap.studentName,
                counsellingCode: prevSnap.counsellingCode,
                modeA: prevSnap.modeA,
                modeB: prevSnap.modeB,
                customOrderIds: prevSnap.customOrderIds,
              },
              {
                studentName: activeRequest.studentName,
                counsellingCode: activeRequest.counsellingCode,
                modeA: activeRequest.modeA,
                modeB: activeRequest.modeB,
                customOrderIds: activeRequest.customOrderIds,
              }
            );
            return (
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowPrevSnapshot((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <span className="text-xs font-semibold text-zinc-200">
                    Previous Revision Snapshot (Rev #{prevSnap.revisionNumber}) — {revDiffRows.length}{' '}
                    {revDiffRows.length === 1 ? 'field changed' : 'fields changed'} in current Rev #
                    {activeRequest.revisionNumber}
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-400">
                    {showPrevSnapshot ? 'Hide' : 'Inspect'}
                  </span>
                </button>
                {showPrevSnapshot && (
                  <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/30">
                    {revDiffRows.length > 0 ? (
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-zinc-400">
                            <th className="py-2 px-3 font-semibold">Field</th>
                            <th className="py-2 px-3 font-semibold">Rev #{prevSnap.revisionNumber}</th>
                            <th className="py-2 px-3 font-semibold text-emerald-300">
                              Current Rev #{activeRequest.revisionNumber}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {revDiffRows.map((row) => (
                            <tr key={row.field}>
                              <td className="py-2 px-3 font-semibold text-zinc-200 align-top whitespace-nowrap">
                                {row.field}
                              </td>
                              <td className="py-2 px-3 text-zinc-400 align-top break-words">
                                {row.previousVal}
                              </td>
                              <td className="py-2 px-3 text-emerald-200 font-medium align-top break-words">
                                {row.nextVal}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="p-3 text-xs text-zinc-400">
                        No field differences between Rev #{prevSnap.revisionNumber} and Rev #
                        {activeRequest.revisionNumber}.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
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
                disabled={Boolean(staleConflict) || isActiveLockedCurrent}
                onClick={handleResetSuggestedOrder}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#DFE3E8] hover:border-zinc-400 text-xs font-semibold text-[#0F171E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Suggested</span>
              </button>
              <button
                type="button"
                disabled={savingOrder || !orderDirty || Boolean(staleConflict) || isActiveLockedCurrent}
                onClick={() => void handleSaveAdjustedOrder()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F171E] hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isActiveLockedCurrent
                    ? 'Locked (Read-only)'
                    : savingOrder
                      ? 'Saving...'
                      : orderDirty
                        ? 'Save Adjusted Order*'
                        : 'Order Saved'}
                </span>
              </button>
            </div>
          </div>

          {isActiveLockedCurrent && activeRequest.fixedResult && (
            <div
              role="status"
              className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-950"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Fixed Settings Active (Rev #{activeRequest.fixedResult.builtFromRevision}):</strong>{' '}
                  Preview and Download PDF strictly use the locked snapshot. Order edits are blocked until you unlock this student in Review &amp; Lock.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(activeRequest)}
                className="px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Unlock / Manage in Review
              </button>
            </div>
          )}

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
                    disabled={idx === 0 || Boolean(staleConflict) || isActiveLockedCurrent}
                    aria-label={`Move ${row.displayName} up`}
                    onClick={() => handleMoveRow(idx, -1)}
                    className="p-2 rounded-lg bg-[#F4F5F7] border border-[#DFE3E8] hover:bg-zinc-200 text-[#0F171E] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === displayRows.length - 1 || Boolean(staleConflict) || isActiveLockedCurrent}
                    aria-label={`Move ${row.displayName} down`}
                    onClick={() => handleMoveRow(idx, 1)}
                    className="p-2 rounded-lg bg-[#F4F5F7] border border-[#DFE3E8] hover:bg-zinc-200 text-[#0F171E] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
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
            disabled={auditLoading || loading}
            onClick={() => void handleRunCodeMismatchAudit()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 hover:bg-amber-500/25 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-45"
          >
            {auditLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>Audit Code Mismatches</span>
          </button>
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

      {/* Read-only Counselling Code Mismatch Audit Panel */}
      {auditOpen && (
        <section className="rounded-2xl bg-[#111114] border border-amber-400/30 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Read-Only Code Mismatch Audit</span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Compared {requests.length} loaded request(s) against {auditScannedCodes} code registry doc(s). Strictly read-only — no repair writes performed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAuditOpen(false)}
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 cursor-pointer"
              aria-label="Close audit panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {auditHitCap && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3 py-2 text-xs text-amber-200">
              Query limit reached ({auditScannedCodes >= 250 ? 'collegeDeciderCodes capped at 250' : ''}{auditScannedCodes >= 250 && requests.length >= 500 ? ', ' : ''}{requests.length >= 500 ? 'counsellingRequests capped at 500' : ''}). Older records beyond this cap were not scanned.
            </div>
          )}

          {auditLoading ? (
            <div className="py-6 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Scanning loaded records for -ED-N mismatches...</span>
            </div>
          ) : auditRows.length === 0 ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200">
              No mismatches detected across the loaded requests and code registry records.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/30">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-zinc-400">
                    <th className="py-2 px-3 font-semibold">Student / Mode</th>
                    <th className="py-2 px-3 font-semibold">Rev</th>
                    <th className="py-2 px-3 font-semibold">Request Code</th>
                    <th className="py-2 px-3 font-semibold">Prev Snapshot</th>
                    <th className="py-2 px-3 font-semibold">Registry Latest</th>
                    <th className="py-2 px-3 font-semibold">Proposed Code</th>
                    <th className="py-2 px-3 font-semibold">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {auditRows.map((row) => (
                    <tr key={row.requestId}>
                      <td className="py-2 px-3 align-top">
                        <p className="font-semibold text-white">{row.studentName}</p>
                        <p className="text-[10.5px] text-zinc-500 font-mono">{row.requestId}</p>
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-zinc-200">
                        #{row.revisionNumber}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-amber-200">
                        {row.reqCode || '—'}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-zinc-400">
                        {row.prevCode || '—'}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-zinc-300">
                        {row.registryLatestCode || '—'}
                        {row.registryEditCount !== null ? ` (ed=${row.registryEditCount})` : ''}
                      </td>
                      <td className="py-2 px-3 align-top font-mono text-emerald-300">
                        {row.proposedLatestCode || '—'}
                      </td>
                      <td className="py-2 px-3 align-top text-zinc-300 max-w-xs break-words">
                        {row.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Separate Before Exam & After Exam Directories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" role="tablist" aria-label="Counselling inventory directories">
        {(
          [
            {
              mode: 'before_exam' as InventoryMode,
              title: 'Before Exam Inventory',
              subtitle: 'Expected marks & pre-exam guidance requests',
              accentActive: 'border-sky-400/60 bg-sky-500/12 shadow-[0_0_0_1px_rgba(56,189,248,0.22)]',
              badgeClass: 'bg-sky-500/20 border-sky-400/40 text-sky-200',
            },
            {
              mode: 'after_exam' as InventoryMode,
              title: 'After Exam Inventory',
              subtitle: 'Final exam marks / CRL rank guidance requests',
              accentActive: 'border-emerald-400/60 bg-emerald-500/12 shadow-[0_0_0_1px_rgba(52,211,153,0.22)]',
              badgeClass: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200',
            },
          ] as const
        ).map((dir) => {
          const dirCounts = countsByMode[dir.mode];
          const isActive = modeTab === dir.mode;
          return (
            <button
              key={dir.mode}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setModeTab(dir.mode);
                setExportedBackupIds(null);
              }}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer space-y-2.5 ${
                isActive
                  ? dir.accentActive
                  : 'bg-[#111114] border-white/[0.1] hover:border-white/25 hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-white flex items-center gap-2">
                    <span>{dir.title}</span>
                  </p>
                  <p className="text-[11.5px] text-zinc-400 mt-0.5">{dir.subtitle}</p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold tabular-nums shrink-0 ${dir.badgeClass}`}>
                  {dirCounts.total} total
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-white/[0.07] text-zinc-200">
                  Pending: {dirCounts.pending}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-zinc-300">
                  In Review: {dirCounts.in_review}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-zinc-300">
                  Sent: {dirCounts.sent}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md ${
                    dirCounts.resubmit_requested > 0
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  Resubmit: {dirCounts.resubmit_requested}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md ${
                    dirCounts.open_complaints > 0
                      ? 'bg-red-500/20 text-red-200'
                      : 'bg-white/[0.05] text-zinc-400'
                  }`}
                >
                  Complaints: {dirCounts.open_complaints}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Status Tabs & Search (scoped to active inventory directory) */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                modeTab === 'after_exam' ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-white">
              {activeModeLabel} Inventory Directory
            </h3>
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
              ({counts.total} {counts.total === 1 ? 'record' : 'records'})
            </span>
          </div>
          <p className="text-[11px] text-zinc-500">
            Showing only {activeModeLabel.toLowerCase()} requests in the tabs below
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            {(
              [
                { id: 'pending', label: `Pending (${counts.pending})` },
                { id: 'in_review', label: `In Review (${counts.in_review})` },
                { id: 'sent', label: `Sent (${counts.sent})` },
                { id: 'resubmit_requested', label: `Resubmit Req. (${counts.resubmit_requested})` },
                { id: 'open_complaints', label: `Open Complaints (${counts.open_complaints})` },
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
                      : t.id === 'open_complaints'
                        ? 'bg-red-500 text-white'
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
              placeholder={`Search ${activeModeLabel.toLowerCase()} name, email, code...`}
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
                <strong className="text-white">Annual cycle retention ({activeModeLabel}):</strong> Sent requests stay in Firestore until pruned. After an admission cycle ends, export older {activeModeLabel} Sent requests as a local JSON backup and purge them to keep your database lightweight across years.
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
              <span>Export &amp; Purge {activeModeLabel} Sent</span>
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
                ? `No ${activeModeLabel} resubmit requests right now`
                : statusTab === 'open_complaints'
                  ? `No ${activeModeLabel} open complaints right now`
                  : `No ${activeModeLabel} ${statusPillMeta(statusTab).label.toLowerCase()} requests`}
            </p>
            <p className="text-xs text-zinc-500">
              {statusTab === 'pending'
                ? `When System 2 is active and a student submits a ${activeModeLabel.toLowerCase()} request, it appears here.`
                : statusTab === 'resubmit_requested'
                  ? `When a student clicks Request a Resubmit in ${activeModeLabel}, it appears here for your approval.`
                  : statusTab === 'open_complaints'
                    ? `When a student with ${activeModeLabel.toLowerCase()} website PDF access sends a complaint, it appears here.`
                    : `No matching ${activeModeLabel.toLowerCase()} records in this tab right now.`}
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
                        <>
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-200">
                            Resubmit Requested
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                              req.pendingResubmitData
                                ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                                : 'bg-white/[0.06] border-white/[0.12] text-zinc-300'
                            }`}
                          >
                            {req.pendingResubmitData ? 'New Answers Attached' : 'Unlock Requested'}
                          </span>
                        </>
                      )}
                      {req.resubmitState === 'allowed' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                          Resubmit Allowed
                        </span>
                      )}
                      {req.fixedResult && isFixedResultOutdated(req) && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-200">
                          Outdated
                        </span>
                      )}
                      {req.fixedResult && !isFixedResultOutdated(req) && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/40 text-[10px] font-bold text-blue-200">
                          Fixed
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                          hasActiveWebsiteAccess(req)
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                            : hasAnyWebsiteAccessRecord(req) && isWebsiteAccessExpired(req)
                              ? 'bg-red-500/15 border-red-400/40 text-red-200'
                              : req.deliveryMethod === 'email'
                                ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                                : 'bg-white/[0.05] border-white/[0.12] text-zinc-400'
                        }`}
                      >
                        {hasActiveWebsiteAccess(req)
                          ? req.websiteAccessExpiresAt
                            ? `Website access until ${new Date(getRequestTimestampMs(req.websiteAccessExpiresAt)).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                            : 'Website access given'
                          : hasAnyWebsiteAccessRecord(req) && isWebsiteAccessExpired(req)
                            ? 'Website access expired'
                            : req.deliveryMethod === 'email'
                              ? 'Email'
                              : 'Not decided'}
                      </span>
                      {req.complaint?.status === 'open' && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/45 text-[10px] font-bold text-red-200">
                          Complaint open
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

                    {req.complaint?.status === 'open' && (
                      <p className="text-[11px] text-red-200 bg-red-500/10 border border-red-400/25 rounded-lg px-2.5 py-1.5">
                        <strong>Complaint:</strong> {req.complaint.text}
                      </p>
                    )}

                    <p className="text-[11px] text-zinc-500">
                      Submitted: {formatDateTime(req.submittedAt)} · Updated: {formatDateTime(req.updatedAt)}
                      {req.studentDeliveryPref && req.studentDeliveryPref !== 'none'
                        ? ` · Prefers: ${req.studentDeliveryPref === 'website' ? 'Website' : 'Email'}`
                        : ''}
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
                        onClick={() => void handleSetResubmitState(req, 'allow')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-45"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {resubmitUpdatingId === req.requestId
                            ? 'Updating...'
                            : req.pendingResubmitData
                              ? 'Approve & Apply'
                              : 'Allow Resubmit'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={resubmitUpdatingId === req.requestId}
                        onClick={() => void handleSetResubmitState(req, 'revoke')}
                        className="px-3 py-2 rounded-xl bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-xs font-semibold text-red-200 cursor-pointer disabled:opacity-45"
                      >
                        Revoke Unlock
                      </button>
                    )}
                    {req.resubmitState === 'requested' && (
                      <button
                        type="button"
                        disabled={resubmitUpdatingId === req.requestId}
                        onClick={() => void handleSetResubmitState(req, 'decline')}
                        className="px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
                      >
                        Decline Resubmit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setReviewTarget(req)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Review</span>
                    </button>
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
                <span>Export &amp; Purge {activeModeLabel} Sent Requests</span>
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
              Step 1 downloads a local JSON backup of matching <strong className="text-zinc-200">{activeModeLabel} Sent</strong> requests. Step 2 unlocks after the backup downloads and deletes <strong className="text-zinc-200">only</strong> those exported records (Pending and In Review requests—or any student who resubmits right before purging—are always preserved).
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200 block">
                Select {activeModeLabel} Sent requests to archive &amp; prune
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
                <option value="all">All {activeModeLabel} Sent requests ({counts.sent})</option>
              </select>
              <p className="text-[11px] text-zinc-400">
                Matching {activeModeLabel} Sent records: <strong className="text-white">{sentRequestsMatchingFilter.length}</strong>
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

      {/* Full-Page Student Review, Lock & Delivery Modal */}
      {reviewTarget && (
        <AdminRequestReviewModal
          request={reviewTarget}
          deciderContent={deciderContent}
          onClose={() => setReviewTarget(null)}
          onRequestUpdated={(updated) => {
            replaceRequestInList(updated);
            setReviewTarget(updated);
            setActiveRequest((prev) => {
              if (!prev || prev.requestId !== updated.requestId) return prev;
              setLoadedRevision(updated.revisionNumber);
              setOrderDraft(undefined);
              setOrderDirty(false);
              return updated;
            });
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
