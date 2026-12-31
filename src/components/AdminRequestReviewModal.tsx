import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  Loader2,
  Lock,
  Mail,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Send,
  Unlock,
  X,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { useFirebase } from './FirebaseProvider';
import {
  AdminResubmitConfirmModal,
  type AdminResubmitAction,
} from './AdminResubmitConfirmModal';
import {
  buildFixedResultSnapshot,
  buildReportModelFromFixedResult,
  COMPACT_ANSWERS_SCHEMA_VERSION,
  CUSTOM_NOTICE_MAX_BODY,
  CUSTOM_NOTICE_MAX_TITLE,
  encodeCompactAnswers,
  sanitizeCustomPdfNotice,
  type CustomPdfNotice,
  type CustomPdfNoticePosition,
} from '../features/collegeDecider/compactGuidanceCodec';
import { buildDisplayRows, moveDisplayRow } from '../features/collegeDecider/displayRows';
import { PdfA4Preview } from '../features/collegeDecider/PdfA4Preview';
import { CURRENT_DECIDER_RULES_VERSION } from '../features/collegeDecider/programs';
import { getAdminRequestStageTheme } from '../features/collegeDecider/resubmitUi';
import {
  downloadDeciderPdf,
  downloadDeciderPdfFromModel,
} from '../features/collegeDecider/reportGenerator';
import {
  buildDeciderReportModel,
  buildQuizAnswerRows,
} from '../features/collegeDecider/reportModel';
import { evaluateCollegeDecider } from '../features/collegeDecider/scoring';
import type {
  DeciderSessionState,
  PremiumDeciderContent,
} from '../features/collegeDecider/types';
import {
  adminFixRequestSettingsAtomic,
  adminGetCounsellingRequestById,
  adminResolveComplaintAtomic,
  adminRevokeWebsiteAccessAtomic,
  adminSetDeliveryMethodAtomic,
  adminSetResubmitStateAtomic,
  adminTransitionRequestStatusAtomic,
  adminUnlockRequestSettingsAtomic,
  adminUpdateCustomPdfNoticeAtomic,
  FixedLockConflictError,
  getRequestTimestampMs,
  hasActiveWebsiteAccess,
  hasAnyWebsiteAccessRecord,
  isFixedResultOutdated,
  isWebsiteAccessExpired,
  StaleRevisionError,
  type CounsellingRequestRecord,
} from '../features/collegeDecider/workflowService';

interface AdminRequestReviewModalProps {
  request: CounsellingRequestRecord;
  deciderContent: PremiumDeciderContent | null;
  onClose: () => void;
  onRequestUpdated: (updated: CounsellingRequestRecord) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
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

function toLocalDateInputValue(ms: number): string {
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function computeEndOfDayFromDateInput(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 23, 59, 59, 999);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function groupQuizRows(rows: [string, string][]): { title: string; items: [string, string][] }[] {
  const groups: { title: string; items: [string, string][] }[] = [
    { title: 'Eligibility & Subject Priorities', items: [] },
    { title: 'Track, Career & Preferences', items: [] },
    { title: 'Location & Campus', items: [] },
    { title: 'Exam Details & Ratings', items: [] },
  ];
  for (const row of rows) {
    const label = row[0];
    if (/^(Mode|A\.|B\.|C\.|G\.)/.test(label)) {
      groups[0].items.push(row);
    } else if (/^(D\.|E\.|F\.|J\.|K\.|L\.|Science vs|Degree|B\.Tech)/.test(label)) {
      groups[1].items.push(row);
    } else if (/^(Home State|Preferred Region|Campus|Weather|Distance|I\.|H\.|NIRF|Coding)/.test(label)) {
      groups[2].items.push(row);
    } else {
      groups[3].items.push(row);
    }
  }
  return groups.filter((g) => g.items.length > 0);
}

function buildSyntheticSession(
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

export function AdminRequestReviewModal({
  request,
  deciderContent,
  onClose,
  onRequestUpdated,
  onNotify,
}: AdminRequestReviewModalProps) {
  const { user } = useFirebase();
  const adminUid = user?.uid ?? '';
  const adminName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'Admin';

  const [req, setReq] = useState<CounsellingRequestRecord>(request);
  const [loadedRev, setLoadedRev] = useState<number>(request.revisionNumber);
  const [orderDraft, setOrderDraft] = useState<number[] | null | undefined>(undefined);
  const [orderDirty, setOrderDirty] = useState(false);
  const [mobilePane, setMobilePane] = useState<'details' | 'preview'>('details');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const reportActionError = (msg: string) => {
    setActionError(msg);
    onNotify(msg, 'err');
  };
  const [confirmState, setConfirmState] = useState<
    | null
    | { kind: 'close' }
    | { kind: 'unlock' }
    | { kind: 'revoke_website' }
    | { kind: 'switch_delivery'; next: 'email' | 'website' }
  >(null);
  const [staleConflict, setStaleConflict] = useState<{
    expected: number;
    actual: number;
  } | null>(null);
  const [resubmitConfirm, setResubmitConfirm] = useState<AdminResubmitAction | null>(null);
  const [resubmitConfirmError, setResubmitConfirmError] = useState<string | null>(null);

  const [expiryMode, setExpiryMode] = useState<'days' | 'date' | 'none'>(() =>
    request.websiteAccessExpiresAt ? 'date' : 'days'
  );
  const [expiryDays, setExpiryDays] = useState<string>('30');
  const [expiryDate, setExpiryDate] = useState<string>(() => {
    const existingMs = getRequestTimestampMs(request.websiteAccessExpiresAt);
    if (existingMs > Date.now()) return toLocalDateInputValue(existingMs);
    return toLocalDateInputValue(Date.now() + 30 * 86_400_000);
  });

  // Optional per-request custom PDF notice state (editable before OR after fixing)
  const [noticeEnabled, setNoticeEnabled] = useState<boolean>(
    Boolean(request.customPdfNotice?.enabled)
  );
  const [noticeTitle, setNoticeTitle] = useState<string>(
    request.customPdfNotice?.title ?? ''
  );
  const [noticeBody, setNoticeBody] = useState<string>(
    request.customPdfNotice?.body ?? ''
  );
  const [noticePosition, setNoticePosition] = useState<CustomPdfNoticePosition>(
    request.customPdfNotice?.position === 'footer' ? 'footer' : 'after_preferences'
  );
  const [includeVerifiedStamp, setIncludeVerifiedStamp] = useState<boolean>(
    Boolean(request.includeVerifiedStamp)
  );

  const isOutdated = isFixedResultOutdated(req);
  const isFixedCurrent = Boolean(req.fixedResult && !isOutdated);
  const hasWebsiteRecord = hasAnyWebsiteAccessRecord(req);
  const websiteExpired = hasWebsiteRecord && isWebsiteAccessExpired(req);
  const websiteActive = hasActiveWebsiteAccess(req);
  const stageTheme = getAdminRequestStageTheme(req);

  const resolvedExpiryPreview = useMemo<{ date: Date | null; error: string | null }>(() => {
    if (expiryMode === 'none') return { date: null, error: null };
    if (expiryMode === 'days') {
      const n = Math.floor(Number(expiryDays));
      if (!Number.isFinite(n) || n < 1 || n > 3650) {
        return { date: null, error: 'Enter between 1 and 3650 days.' };
      }
      const d = new Date();
      d.setDate(d.getDate() + n);
      d.setHours(23, 59, 59, 999);
      return { date: d, error: null };
    }
    const parsed = computeEndOfDayFromDateInput(expiryDate);
    if (!parsed) return { date: null, error: 'Pick a valid expiry date.' };
    if (parsed.getTime() <= Date.now()) {
      return { date: null, error: 'Chosen expiry date must be today or in the future.' };
    }
    return { date: parsed, error: null };
  }, [expiryMode, expiryDays, expiryDate]);

  const syntheticSession = useMemo(
    () => buildSyntheticSession(req, orderDraft),
    [req, orderDraft]
  );

  // Compute the engine's baseline suggested order (no customOrderIds) to highlight moved rows
  const baselineEvaluation = useMemo(
    () =>
      evaluateCollegeDecider({
        mode: syntheticSession.mode,
        modeA: syntheticSession.modeA,
        modeB: syntheticSession.modeB,
        tagMatrix: deciderContent?.tagMatrix,
        customOrderIds: null,
        customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
      }),
    [syntheticSession.mode, syntheticSession.modeA, syntheticSession.modeB, deciderContent?.tagMatrix]
  );

  const evaluation = useMemo(
    () =>
      evaluateCollegeDecider({
        mode: syntheticSession.mode,
        modeA: syntheticSession.modeA,
        modeB: syntheticSession.modeB,
        tagMatrix: deciderContent?.tagMatrix,
        customOrderIds: syntheticSession.customOrderIds,
        customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
      }),
    [syntheticSession, deciderContent?.tagMatrix]
  );

  const baselineIndexById = useMemo(() => {
    const map = new Map<number, number>();
    baselineEvaluation.suggestedOrderIds.forEach((id, idx) => map.set(id, idx));
    return map;
  }, [baselineEvaluation.suggestedOrderIds]);

  const displayRows = useMemo(
    () => buildDisplayRows(evaluation.ordered, syntheticSession.modeA),
    [evaluation.ordered, syntheticSession.modeA]
  );

  const groupedAnswers = useMemo(
    () => groupQuizRows(buildQuizAnswerRows(syntheticSession)),
    [syntheticSession]
  );

  const draftCustomNotice = useMemo<CustomPdfNotice | null>(() => {
    if (!noticeEnabled && !noticeTitle.trim() && !noticeBody.trim()) return null;
    return {
      enabled: noticeEnabled,
      title: noticeTitle.trim().slice(0, CUSTOM_NOTICE_MAX_TITLE),
      body: noticeBody.replace(/\r\n/g, '\n').trim().slice(0, CUSTOM_NOTICE_MAX_BODY),
      position: noticePosition,
    };
  }, [noticeEnabled, noticeTitle, noticeBody, noticePosition]);

  const savedCustomNotice = useMemo(
    () => sanitizeCustomPdfNotice(req.customPdfNotice),
    [req.customPdfNotice]
  );

  const noticeDirty = useMemo(() => {
    const a = sanitizeCustomPdfNotice(draftCustomNotice);
    const b = savedCustomNotice;
    return (
      Boolean(a?.enabled) !== Boolean(b?.enabled) ||
      (a?.title ?? '') !== (b?.title ?? '') ||
      (a?.body ?? '') !== (b?.body ?? '') ||
      (a?.position ?? 'after_preferences') !== (b?.position ?? 'after_preferences')
    );
  }, [draftCustomNotice, savedCustomNotice]);

  const stampDirty = includeVerifiedStamp !== Boolean(req.includeVerifiedStamp);
  const pdfOptionsDirty = noticeDirty || stampDirty;

  // Live preview: show fixed snapshot when currently locked & no unsaved draft edits, else live working order
  const previewModel = useMemo(() => {
    if (isFixedCurrent && !orderDraft && req.fixedResult) {
      return buildReportModelFromFixedResult({
        fixedResult: req.fixedResult,
        compactAnswers: req.compactAnswers,
        content: deciderContent,
        fallbackModeB: req.modeB,
        customPdfNotice: draftCustomNotice,
        includeVerifiedStamp,
      });
    }
    return buildDeciderReportModel({
      session: syntheticSession,
      evaluation,
      content: deciderContent,
      customPdfNotice: draftCustomNotice,
      includeVerifiedStamp,
    });
  }, [isFixedCurrent, orderDraft, req.fixedResult, req.compactAnswers, req.modeB, syntheticSession, evaluation, deciderContent, draftCustomNotice, includeVerifiedStamp]);

  const handleRequestClose = () => {
    if (orderDirty || pdfOptionsDirty) {
      setConfirmState({ kind: 'close' });
      return;
    }
    onClose();
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(req.studentEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      onNotify('Could not copy email.', 'err');
    }
  };

  const handleMoveRow = (rowIndex: number, direction: -1 | 1) => {
    if (staleConflict || isFixedCurrent) return;
    const nextIdx = rowIndex + direction;
    if (nextIdx < 0 || nextIdx >= displayRows.length) return;
    const nextOrder = moveDisplayRow(displayRows, rowIndex, direction);
    setOrderDraft(nextOrder);
    setOrderDirty(true);
  };

  const handleResetOrder = () => {
    if (staleConflict || isFixedCurrent) return;
    setOrderDraft(null);
    setOrderDirty(true);
  };

  const handleRefresh = async () => {
    setBusyAction('refresh');
    setActionError(null);
    try {
      const fresh = await adminGetCounsellingRequestById(req.requestId);
      if (!fresh) {
        onNotify('This request was deleted by the student.', 'err');
        onClose();
        return;
      }
      setReq(fresh);
      setLoadedRev(fresh.revisionNumber);
      setOrderDraft(undefined);
      setOrderDirty(false);
      setNoticeEnabled(Boolean(fresh.customPdfNotice?.enabled));
      setNoticeTitle(fresh.customPdfNotice?.title ?? '');
      setNoticeBody(fresh.customPdfNotice?.body ?? '');
      setNoticePosition(fresh.customPdfNotice?.position === 'footer' ? 'footer' : 'after_preferences');
      setIncludeVerifiedStamp(Boolean(fresh.includeVerifiedStamp));
      setStaleConflict(null);
      onRequestUpdated(fresh);
      onNotify(`Refreshed Rev #${fresh.revisionNumber}.`);
    } catch (err) {
      reportActionError(err instanceof Error ? err.message : 'Failed to refresh request.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFixSettings = async () => {
    if (busyAction || staleConflict) return;
    if (!adminUid) {
      reportActionError('Admin session is not signed in. Please refresh and sign in as admin.');
      return;
    }
    if (noticeEnabled && !noticeTitle.trim() && !noticeBody.trim()) {
      reportActionError('Enter a custom notice title or text, or untick the custom notice checkbox before fixing.');
      return;
    }
    setBusyAction('fix');
    setActionError(null);
    try {
      const compactAnswers = encodeCompactAnswers({
        mode: req.mode,
        modeA: req.modeA,
        modeB: req.modeB,
      });
      const snapshotData = buildFixedResultSnapshot({
        mode: req.mode,
        ordered: evaluation.ordered,
        modeA: req.modeA,
        modeB: req.modeB,
        revisionNumber: loadedRev,
        answersVersion: COMPACT_ANSWERS_SCHEMA_VERSION,
        counsellingCode: req.counsellingCode,
        studentName: req.studentName,
        lockedByUid: adminUid,
        lockedByName: adminName,
        lockedAt: null,
      });
      const { lockedAt: _ignored, ...fixedWithoutTs } = snapshotData;
      void _ignored;
      const effectiveOrder =
        orderDraft === undefined ? req.adminCustomOrderIds ?? req.customOrderIds : orderDraft;

      const updated = await adminFixRequestSettingsAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        adminCustomOrderIds: effectiveOrder,
        fixedResult: fixedWithoutTs,
        compactAnswers,
        customPdfNotice: draftCustomNotice,
        includeVerifiedStamp,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      setOrderDraft(undefined);
      setOrderDirty(false);
      onRequestUpdated(updated);
      onNotify(`Fixed settings for ${updated.studentName || 'student'} (Rev #${updated.revisionNumber}).`);
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
        reportActionError(err.message);
      } else if (err instanceof FixedLockConflictError) {
        reportActionError(err.message);
        await handleRefresh();
      } else {
        reportActionError(err instanceof Error ? err.message : 'Failed to fix settings.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveNoticeToFixed = async () => {
    if (busyAction || staleConflict) return;
    if (!adminUid) {
      reportActionError('Admin session is not signed in. Please refresh and sign in as admin.');
      return;
    }
    if (noticeEnabled && !noticeTitle.trim() && !noticeBody.trim()) {
      reportActionError('Enter a custom notice title or text, or untick the custom notice checkbox before saving.');
      return;
    }
    setBusyAction('save_notice');
    setActionError(null);
    try {
      const updated = await adminUpdateCustomPdfNoticeAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        customPdfNotice: draftCustomNotice,
        includeVerifiedStamp,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      onRequestUpdated(updated);
      onNotify('Saved PDF notice and stamp options to this student’s fixed PDF.');
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
      }
      reportActionError(err instanceof Error ? err.message : 'Could not save custom notice.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmUnlock = async () => {
    setConfirmState(null);
    if (!adminUid) {
      reportActionError('Admin session is not signed in. Please refresh and sign in as admin.');
      return;
    }
    setBusyAction('unlock');
    setActionError(null);
    try {
      const updated = await adminUnlockRequestSettingsAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        adminUid,
        adminName,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      onRequestUpdated(updated);
      onNotify('Unlocked settings. Website access has been paused until re-fixed.');
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
      }
      reportActionError(err instanceof Error ? err.message : 'Could not unlock settings.');
    } finally {
      setBusyAction(null);
    }
  };

  const applyDeliveryMethod = async (method: 'email' | 'website') => {
    setConfirmState(null);
    if (!adminUid) {
      reportActionError('Admin session is not signed in. Please refresh and sign in as admin.');
      return;
    }
    if (method === 'website' && resolvedExpiryPreview.error) {
      reportActionError(resolvedExpiryPreview.error);
      return;
    }
    setBusyAction(`delivery_${method}`);
    setActionError(null);
    try {
      const updated = await adminSetDeliveryMethodAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        method,
        adminUid,
        adminName,
        expiresAt: method === 'website' ? resolvedExpiryPreview.date : null,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      onRequestUpdated(updated);
      onNotify(
        method === 'website'
          ? resolvedExpiryPreview.date
            ? `Website access granted until ${formatDateTime(resolvedExpiryPreview.date)}!`
            : 'Website access granted (no expiry until revoked)!'
          : 'Delivery set to Send by Email.'
      );
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
      }
      reportActionError(err instanceof Error ? err.message : 'Could not update delivery choice.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeliveryClick = (method: 'email' | 'website') => {
    if (busyAction || staleConflict) return;
    if (method === 'website' && !isFixedCurrent) {
      reportActionError('Fix settings for this student first before granting website access.');
      return;
    }
    if (method === 'website' && resolvedExpiryPreview.error) {
      reportActionError(resolvedExpiryPreview.error);
      return;
    }
    const current = req.deliveryMethod ?? 'none';
    if (current === method && !(method === 'website' && websiteExpired)) return;
    if (current !== 'none' && current !== method && req.status !== 'sent') {
      setConfirmState({ kind: 'switch_delivery', next: method });
      return;
    }
    void applyDeliveryMethod(method);
  };

  const handleConfirmRevokeWebsite = async () => {
    setConfirmState(null);
    if (!adminUid) {
      reportActionError('Admin session is not signed in. Please refresh and sign in as admin.');
      return;
    }
    setBusyAction('revoke_web');
    setActionError(null);
    try {
      const updated = await adminRevokeWebsiteAccessAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        adminUid,
        adminName,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      onRequestUpdated(updated);
      onNotify('Website PDF access revoked.');
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
      }
      reportActionError(err instanceof Error ? err.message : 'Could not revoke website access.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkSent = async () => {
    if (busyAction || staleConflict) return;
    setBusyAction('sent');
    setActionError(null);
    try {
      const updated = await adminTransitionRequestStatusAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        nextStatus: 'sent',
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      onRequestUpdated(updated);
      onNotify('Marked request as Sent.');
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
      }
      reportActionError(err instanceof Error ? err.message : 'Could not mark as sent.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmResubmit = async () => {
    if (!resubmitConfirm || busyAction) return;
    const adminAction = resubmitConfirm;
    const nextState: 'allowed' | 'none' = adminAction === 'allow' ? 'allowed' : 'none';
    const hadStaged = Boolean(req.pendingResubmitData);
    setBusyAction(`resubmit_${adminAction}`);
    setResubmitConfirmError(null);
    setActionError(null);
    try {
      const updated = await adminSetResubmitStateAtomic({
        requestId: req.requestId,
        expectedRevision: loadedRev,
        nextState,
        adminAction,
      });
      setReq(updated);
      setLoadedRev(updated.revisionNumber);
      setOrderDraft(undefined);
      setOrderDirty(false);
      onRequestUpdated(updated);
      setResubmitConfirm(null);
      const studentLabel = req.studentName || 'student';
      if (adminAction === 'allow' && hadStaged && updated.resubmitOutcome === 'applied') {
        onNotify(
          `Applied ${studentLabel}'s resubmitted quiz answers as Rev #${updated.revisionNumber}${updated.counsellingCode ? ` (${updated.counsellingCode})` : ''}. Review and grant access right below.`
        );
      } else if (adminAction === 'allow') {
        onNotify(`Unlocked editing for ${studentLabel}. They can now edit their answers and resubmit.`);
      } else if (adminAction === 'decline') {
        onNotify(`Declined resubmit request for ${studentLabel}. Previous submission stays active and paused PDF access stays off.`);
      } else {
        onNotify(`Closed edit unlock for ${studentLabel}. Previous submission stays active and paused PDF access stays off.`);
      }
    } catch (err) {
      if (err instanceof StaleRevisionError) {
        setStaleConflict({ expected: err.expectedRevision, actual: err.actualRevision });
        setReq(err.latestRecord);
        onRequestUpdated(err.latestRecord);
        setResubmitConfirmError(err.message);
        reportActionError(err.message);
      } else {
        const msg =
          err instanceof Error ? err.message : 'Could not update resubmit permission.';
        setResubmitConfirmError(msg);
        reportActionError(msg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleResolveComplaint = async () => {
    if (busyAction) return;
    setBusyAction('resolve_complaint');
    setActionError(null);
    try {
      const updated = await adminResolveComplaintAtomic({
        requestId: req.requestId,
        adminName,
      });
      setReq(updated);
      onRequestUpdated(updated);
      onNotify('Complaint marked as resolved.');
    } catch (err) {
      reportActionError(err instanceof Error ? err.message : 'Could not resolve complaint.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    setBusyAction('pdf');
    setPdfError(null);
    try {
      if (isFixedCurrent && !orderDraft && req.fixedResult) {
        await downloadDeciderPdfFromModel(previewModel);
      } else {
        await downloadDeciderPdf({
          session: syntheticSession,
          evaluation,
          content: deciderContent,
          customPdfNotice: draftCustomNotice,
          includeVerifiedStamp,
        });
      }
      onNotify(`Downloaded PDF for ${req.studentName || 'student'}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF generation failed.';
      setPdfError(msg);
      onNotify(msg, 'err');
    } finally {
      setBusyAction(null);
    }
  };

  const marksDisplay =
    req.mode === 'after_exam'
      ? `${req.modeB.marks || '—'} / 240`
      : `${req.modeA.expectedMarksBeforeExam || '—'} / 240 (expected)`;

  const studentPrefLabel =
    req.studentDeliveryPref === 'email'
      ? 'Email preferred'
      : req.studentDeliveryPref === 'website'
        ? 'Website download preferred'
        : 'No preference recorded';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#09090B] text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Review ${req.studentName || 'student'} counselling request`}
    >
      {/* Top Bar */}
      <header className="shrink-0 border-b border-white/[0.12] bg-[#111114] px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex flex-wrap items-center gap-2">
          <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
            Review: {req.studentName || 'Unnamed Student'}
          </h2>
          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${stageTheme.originBadgeClass}`}>
            {stageTheme.originBadgeLabel}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-mono text-emerald-300">
            {req.counsellingCode || 'NO_CODE'}
          </span>
          {isFixedCurrent && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/40 text-[11px] font-bold text-blue-200">
              <Lock className="w-3 h-3" aria-hidden="true" />
              Fixed
            </span>
          )}
          {isOutdated && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-[11px] font-bold text-amber-200">
              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
              Lock Outdated
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busyAction === 'refresh'}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white/[0.07] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'refresh' ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleRequestClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white/[0.1] border border-white/[0.16] hover:bg-white/[0.18] text-xs font-bold text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Phone pane switcher */}
      <div className="lg:hidden shrink-0 flex gap-1.5 p-2 bg-[#111114] border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => setMobilePane('details')}
          className={`flex-1 py-2.5 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
            mobilePane === 'details' ? 'bg-white text-zinc-950' : 'bg-white/[0.06] text-zinc-300'
          }`}
        >
          Answers &amp; Controls
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 py-2.5 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer ${
            mobilePane === 'preview' ? 'bg-white text-zinc-950' : 'bg-white/[0.06] text-zinc-300'
          }`}
        >
          Live PDF Preview
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT PANE: Readable Q&A, Lock Controls, Delivery Choice, Order Reorder */}
        <section
          className={`${
            mobilePane === 'preview' ? 'hidden lg:block' : 'block'
          } lg:col-span-5 xl:col-span-5 overflow-y-auto p-3.5 sm:p-5 space-y-4 border-r border-white/[0.1] bg-[#0F1014]`}
        >
          {/* Inline action error banner (visible above modal backdrop) */}
          {actionError && (
            <div
              role="alert"
              className="rounded-xl bg-red-500/15 border border-red-400/45 p-3.5 text-xs text-red-100 flex items-start justify-between gap-2.5"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-300 mt-0.5" aria-hidden="true" />
                <p className="break-words leading-relaxed">{actionError}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setActionError(null)}
                className="p-1 rounded-md hover:bg-white/10 text-red-200 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Stale revision alert */}
          {staleConflict && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/15 border border-amber-400/45 p-3.5 text-xs text-amber-100 space-y-2"
            >
              <p className="font-bold">
                Newer revision detected (Rev #{staleConflict.expected} → #{staleConflict.actual}).
              </p>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                className="px-3 py-2 rounded-lg bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Reload Latest Revision
              </button>
            </div>
          )}

          {/* Outdated lock warning */}
          {isOutdated && req.fixedResult && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/15 border border-amber-400/45 p-3.5 text-xs text-amber-100 space-y-1"
            >
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Previous lock is outdated</span>
              </p>
              <p>
                Built from Rev #{req.fixedResult.builtFromRevision}, but student is now on Rev #{req.revisionNumber}. Website access is paused until you re-review and click <strong>FIX SETTINGS FOR THIS USER</strong>.
              </p>
            </div>
          )}

          {/* Open complaint callout */}
          {req.complaint && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
                req.complaint.status === 'open'
                  ? 'bg-red-500/15 border-red-400/45 text-red-100'
                  : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold flex items-center gap-1.5">
                  <MessageSquareWarning className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Student Complaint ({req.complaint.status === 'open' ? 'Open' : 'Resolved'})</span>
                </p>
                <span className="text-[11px] opacity-80">{formatDateTime(req.complaint.createdAt)}</span>
              </div>
              <p className="rounded-lg bg-black/30 px-3 py-2 text-[13px] leading-relaxed">
                {req.complaint.text}
              </p>
              {req.complaint.status === 'open' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction === 'resolve_complaint'}
                    onClick={() => void handleResolveComplaint()}
                    className="px-3 py-2 min-h-[38px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === 'resolve_complaint' ? 'Resolving...' : 'Mark Resolved'}
                  </button>
                  {isFixedCurrent && (
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => setConfirmState({ kind: 'unlock' })}
                      className="px-3 py-2 min-h-[38px] rounded-lg bg-white/[0.1] hover:bg-white/[0.18] text-white font-semibold cursor-pointer"
                    >
                      Unlock to Edit
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-[11px] opacity-80">
                  Resolved {formatDateTime(req.complaint.resolvedAt)} by {req.complaint.resolvedBy || 'Admin'}
                </p>
              )}
            </div>
          )}

          {/* Student Header Summary */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3.5 space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-zinc-400">Mode</p>
                <p className="font-semibold text-white">
                  {req.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                </p>
              </div>
              <div>
                <p className="text-zinc-400">Marks</p>
                <p className="font-semibold text-white tabular-nums">{marksDisplay}</p>
              </div>
              <div>
                <p className="text-zinc-400">Category</p>
                <p className="font-semibold text-white">{req.modeB.category || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-zinc-400">Student Preference</p>
                <p className="font-semibold text-sky-200">{studentPrefLabel}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
              <span className="text-zinc-300 break-all">{req.studentEmail}</span>
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-semibold text-white cursor-pointer shrink-0"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmail ? 'Copied!' : 'Copy Email'}</span>
              </button>
            </div>
          </div>

          {/* RESUBMIT STATUS & CONTROLS PANEL */}
          <div className={`rounded-xl border p-3.5 space-y-3 ${stageTheme.cardClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Resubmit Status &amp; Controls
              </h3>
              <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${stageTheme.originBadgeClass}`}>
                {stageTheme.originBadgeLabel}
              </span>
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed">
              <strong>Current stage:</strong> {stageTheme.stageLabel}
            </p>
            {req.resubmitState === 'requested' && (
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                {req.pendingResubmitData
                  ? 'The student edited their quiz and clicked Resubmit My Quiz Answers. Click Review & Apply Quiz Answers to inspect every changed field and apply them without leaving your active tab.'
                  : 'The student clicked Resubmit from outside WITHOUT editing their quiz yet. Clicking Unlock Editing for Student will show a popup before sending them a red notification to edit and resubmit.'}
              </p>
            )}
            {stageTheme.appliedNeedsReview && (
              <p className="text-[11px] text-violet-200 leading-relaxed">
                These newly resubmitted quiz answers are now active (Rev #{req.revisionNumber}). Review the preference order below, then lock and grant website PDF access if approved.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {req.resubmitState === 'allowed' ? (
                <button
                  type="button"
                  disabled={Boolean(busyAction) || Boolean(staleConflict)}
                  onClick={() => {
                    setResubmitConfirmError(null);
                    setResubmitConfirm('revoke');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-xs font-bold text-red-200 cursor-pointer disabled:opacity-45"
                >
                  <span>Close Unlock</span>
                </button>
              ) : stageTheme.showAllowButtonOnCard ? (
                <button
                  type="button"
                  disabled={Boolean(busyAction) || Boolean(staleConflict)}
                  onClick={() => {
                    setResubmitConfirmError(null);
                    setResubmitConfirm('allow');
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-45 ${stageTheme.allowButtonClass}`}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{stageTheme.allowButtonLabel}</span>
                </button>
              ) : null}
              {req.resubmitState === 'requested' && (
                <button
                  type="button"
                  disabled={Boolean(busyAction) || Boolean(staleConflict)}
                  onClick={() => {
                    setResubmitConfirmError(null);
                    setResubmitConfirm('decline');
                  }}
                  className="px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.15] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45"
                >
                  Decline Resubmit
                </button>
              )}
            </div>
          </div>

          {/* FIX / UNLOCK SETTINGS PANEL */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.12] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                1. Lock (&ldquo;Fix&rdquo;) Final Result
              </h3>
              {isFixedCurrent && (
                <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Fixed
                </span>
              )}
            </div>

            {/* Optional Per-User Custom PDF Notice (Before or After Fixing) */}
            <div className="rounded-xl bg-black/30 border border-white/[0.1] p-3 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={noticeEnabled}
                  disabled={Boolean(busyAction) || Boolean(staleConflict)}
                  onChange={(e) => setNoticeEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-white/30 bg-[#141418] text-blue-500 focus:ring-blue-500 cursor-pointer shrink-0"
                />
                <div className="space-y-0.5 min-w-0">
                  <span className="text-xs font-bold text-white block">
                    Include custom notice inside this user&apos;s PDF
                  </span>
                  <span className="text-[11px] text-zinc-400 block leading-snug">
                    Optional notice with custom title &amp; text shown after the preference orders or in the footer.
                  </span>
                </div>
              </label>

              {noticeEnabled && (
                <div className="space-y-2.5 pt-1 border-t border-white/[0.08]">
                  <div className="space-y-1">
                    <label
                      htmlFor={`custom-notice-title-${req.requestId}`}
                      className="text-[11px] font-semibold text-zinc-300 block"
                    >
                      Custom Notice Title
                    </label>
                    <input
                      id={`custom-notice-title-${req.requestId}`}
                      type="text"
                      maxLength={CUSTOM_NOTICE_MAX_TITLE}
                      value={noticeTitle}
                      onChange={(e) => setNoticeTitle(e.target.value)}
                      placeholder="e.g. Important Note From Mentor"
                      className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.16] text-xs text-white placeholder:text-zinc-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`custom-notice-body-${req.requestId}`}
                        className="text-[11px] font-semibold text-zinc-300"
                      >
                        Custom Notice Text
                      </label>
                      <span className="text-[10.5px] text-zinc-400 tabular-nums">
                        {noticeBody.length} / {CUSTOM_NOTICE_MAX_BODY}
                      </span>
                    </div>
                    <textarea
                      id={`custom-notice-body-${req.requestId}`}
                      rows={3}
                      maxLength={CUSTOM_NOTICE_MAX_BODY}
                      value={noticeBody}
                      onChange={(e) => setNoticeBody(e.target.value)}
                      placeholder="Write a short custom notice to display in this student's PDF..."
                      className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/[0.16] text-xs text-white placeholder:text-zinc-500 leading-relaxed"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-zinc-300">
                      Position Inside PDF
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setNoticePosition('after_preferences')}
                        className={`text-left px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                          noticePosition === 'after_preferences'
                            ? 'bg-blue-500/20 border-blue-400/55 text-blue-100 font-bold'
                            : 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.09]'
                        }`}
                      >
                        <span className="block">After Preference Orders</span>
                        <span className="block text-[10px] font-normal opacity-80 mt-0.5">
                          Before Freeze &amp; Float section
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoticePosition('footer')}
                        className={`text-left px-2.5 py-2 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                          noticePosition === 'footer'
                            ? 'bg-blue-500/20 border-blue-400/55 text-blue-100 font-bold'
                            : 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.09]'
                        }`}
                      >
                        <span className="block">PDF Footer</span>
                        <span className="block text-[10px] font-normal opacity-80 mt-0.5">
                          Bottom of the document
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Verified Stamp Option (right alongside Custom Notice, editable before or after fixing) */}
              <div className="pt-2 border-t border-white/[0.08]">
                <label className="flex items-center justify-between gap-2.5 cursor-pointer select-none">
                  <span className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={includeVerifiedStamp}
                      disabled={Boolean(busyAction) || Boolean(staleConflict)}
                      onChange={(e) => setIncludeVerifiedStamp(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-white/30 bg-[#141418] text-blue-500 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="space-y-0.5 min-w-0">
                      <span className="text-xs font-bold text-white block">
                        Include IATX Edge Verified Stamp on PDF
                      </span>
                      <span className="text-[11px] text-zinc-400 block leading-snug">
                        Places the circular verified seal in the top-right corner of the student&apos;s PDF.
                      </span>
                    </span>
                  </span>
                  <img
                    src={CHANNEL.verifiedSealUrl}
                    alt="IATX Edge Verified Seal preview"
                    className={`w-9 h-9 rounded-md bg-white p-0.5 object-contain shrink-0 transition-opacity ${
                      includeVerifiedStamp ? 'opacity-100 ring-2 ring-blue-400' : 'opacity-45'
                    }`}
                  />
                </label>
              </div>

              {isFixedCurrent && pdfOptionsDirty && (
                <button
                  type="button"
                  disabled={Boolean(busyAction) || Boolean(staleConflict)}
                  onClick={() => void handleSaveNoticeToFixed()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white cursor-pointer disabled:opacity-45"
                >
                  {busyAction === 'save_notice' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {busyAction === 'save_notice'
                      ? 'Saving PDF Options...'
                      : noticeDirty && stampDirty
                        ? 'Save Notice & Stamp to Fixed PDF'
                        : stampDirty
                          ? 'Save Stamp Setting to Fixed PDF'
                          : 'Save Notice to Fixed PDF'}
                  </span>
                </button>
              )}
            </div>

            {isFixedCurrent && req.fixedResult ? (
              <div className="space-y-2.5 text-xs">
                <p className="text-zinc-300 leading-relaxed">
                  Fixed on <strong className="text-white">{formatDateTime(req.fixedResult.lockedAt)}</strong> by{' '}
                  <strong className="text-white">{req.fixedResult.lockedByName}</strong> (from Rev #{req.fixedResult.builtFromRevision}). The student&apos;s PDF is locked to this snapshot.
                </p>
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => setConfirmState({ kind: 'unlock' })}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-xs font-bold text-red-200 cursor-pointer disabled:opacity-45"
                >
                  <Unlock className="w-4 h-4" aria-hidden="true" />
                  <span>Unlock Fixed Settings</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={Boolean(busyAction) || Boolean(staleConflict)}
                onClick={() => void handleFixSettings()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'fix' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {busyAction === 'fix' ? 'Fixing Settings...' : 'FIX SETTINGS FOR THIS USER'}
                </span>
              </button>
            )}
          </div>

          {/* PER-STUDENT DELIVERY CHOICE PANEL */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.12] p-3.5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
              2. Per-Student Delivery Method
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction) || Boolean(staleConflict)}
                onClick={() => handleDeliveryClick('email')}
                className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                  req.deliveryMethod === 'email'
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12]'
                }`}
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Send by email</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction) || Boolean(staleConflict) || !isFixedCurrent || Boolean(resolvedExpiryPreview.error)}
                title={!isFixedCurrent ? 'Fix settings for this student first' : undefined}
                onClick={() => handleDeliveryClick('website')}
                className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  websiteActive
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                    : websiteExpired
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/45 hover:bg-amber-500/30'
                      : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12]'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{websiteExpired ? 'Re-grant website access' : 'Give website access'}</span>
              </button>
            </div>

            {/* Website Access Duration / Expiry Selector */}
            {isFixedCurrent && (
              <div className="rounded-xl bg-black/30 border border-white/[0.1] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    <span>Website Access Duration</span>
                  </p>
                  {hasWebsiteRecord && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        websiteExpired
                          ? 'bg-red-500/15 border-red-400/35 text-red-200'
                          : req.websiteAccessExpiresAt
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                            : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                      }`}
                    >
                      {websiteExpired
                        ? `Expired ${formatDateTime(req.websiteAccessExpiresAt)}`
                        : req.websiteAccessExpiresAt
                          ? `Active until ${formatDateTime(req.websiteAccessExpiresAt)}`
                          : 'Active (no expiry)'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'days', label: 'For Days' },
                      { id: 'date', label: 'Pick Date' },
                      { id: 'none', label: 'No Expiry' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExpiryMode(opt.id)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        expiryMode === opt.id
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:bg-white/[0.1]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {expiryMode === 'days' && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        step={1}
                        value={expiryDays}
                        onChange={(e) => setExpiryDays(e.target.value)}
                        aria-label="Number of days for website access"
                        className="w-24 px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/[0.16] text-xs font-semibold text-white tabular-nums"
                      />
                      <span className="text-[11px] text-zinc-300">days from today</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[7, 15, 30, 60, 90, 180, 365].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setExpiryDays(String(preset))}
                          className={`px-2 py-1 rounded-md text-[10.5px] font-semibold border cursor-pointer ${
                            expiryDays === String(preset)
                              ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                              : 'bg-white/[0.04] border-white/[0.1] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {preset === 365 ? '1 year' : `${preset}d`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {expiryMode === 'date' && (
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400 block" htmlFor="website-access-expiry-date">
                      Select expiry date (student keeps access through 11:59 PM on this day)
                    </label>
                    <input
                      id="website-access-expiry-date"
                      type="date"
                      min={toLocalDateInputValue(Date.now())}
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#141418] border border-white/[0.16] text-xs font-semibold text-white"
                    />
                  </div>
                )}

                {resolvedExpiryPreview.error ? (
                  <p className="text-[11px] font-semibold text-red-300">{resolvedExpiryPreview.error}</p>
                ) : (
                  <p className="text-[11px] text-zinc-400">
                    {resolvedExpiryPreview.date ? (
                      <>
                        Access will remain valid until{' '}
                        <strong className="text-zinc-200">{formatDateTime(resolvedExpiryPreview.date)}</strong>
                      </>
                    ) : (
                      'Access will remain active until you revoke it or unlock settings.'
                    )}
                  </p>
                )}

                {websiteActive && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction) || Boolean(staleConflict) || Boolean(resolvedExpiryPreview.error)}
                    onClick={() => void applyDeliveryMethod('website')}
                    className="w-full py-2 min-h-[38px] rounded-lg bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 text-xs font-bold text-emerald-200 cursor-pointer disabled:opacity-45"
                  >
                    {busyAction === 'delivery_website' ? 'Saving Expiry...' : 'Update Access Expiry'}
                  </button>
                )}
              </div>
            )}

            {!isFixedCurrent && (
              <p className="text-[11px] text-amber-200/90">
                Website access stays disabled until you click <strong>FIX SETTINGS FOR THIS USER</strong> on the current revision.
              </p>
            )}

            {Boolean(req.websiteAccessUpdatedAt) && (
              <p className="text-[11px] text-zinc-400">
                Last delivery update: {formatDateTime(req.websiteAccessUpdatedAt)} by{' '}
                {req.websiteAccessUpdatedByName || 'Admin'}
              </p>
            )}

            {hasWebsiteRecord && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => setConfirmState({ kind: 'revoke_website' })}
                className="w-full py-2 min-h-[40px] rounded-xl bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-xs font-semibold text-red-200 cursor-pointer"
              >
                Revoke Website Access
              </button>
            )}

            <div className="flex flex-wrap gap-2 pt-1 border-t border-white/[0.08]">
              <button
                type="button"
                disabled={busyAction === 'pdf'}
                onClick={() => void handleDownloadPdf()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyAction === 'pdf' ? 'Generating...' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || Boolean(staleConflict)}
                onClick={() => void handleMarkSent()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{req.status === 'sent' ? 'Sent ✓' : 'Mark as Sent'}</span>
              </button>
            </div>
          </div>

          {/* PREFERENCE ORDER REORDER CONTROLS */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                Preference Order ({displayRows.length})
              </h3>
              {!isFixedCurrent && (
                <button
                  type="button"
                  onClick={handleResetOrder}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
            {isFixedCurrent && (
              <p className="text-[11px] text-zinc-400">
                Unlock settings above if you want to adjust this student&apos;s locked order.
              </p>
            )}
            <div className="space-y-1.5">
              {displayRows.map((row, idx) => {
                const primaryId = row.programIds[0];
                const origIdx = baselineIndexById.get(primaryId);
                const movedFromEngine =
                  typeof origIdx === 'number' &&
                  evaluation.ordered.findIndex((o) => o.program.id === primaryId) !== origIdx;
                return (
                  <div
                    key={row.key}
                    className={`rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 text-xs ${
                      movedFromEngine
                        ? 'bg-blue-500/15 border-blue-400/40'
                        : 'bg-black/30 border-white/[0.08]'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-white/[0.12] text-white font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {row.displayRank}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{row.displayName}</p>
                        {movedFromEngine && (
                          <span className="text-[10px] font-bold text-blue-300">
                            Changed from engine order
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0 || isFixedCurrent || Boolean(staleConflict)}
                        aria-label={`Move ${row.displayName} up`}
                        onClick={() => handleMoveRow(idx, -1)}
                        className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === displayRows.length - 1 || isFixedCurrent || Boolean(staleConflict)}
                        aria-label={`Move ${row.displayName} down`}
                        onClick={() => handleMoveRow(idx, 1)}
                        className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* GROUPED READABLE Q&A */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Submitted Quiz Answers
            </h3>
            {groupedAnswers.map((group) => (
              <div
                key={group.title}
                className="rounded-xl bg-white/[0.03] border border-white/[0.09] p-3.5 space-y-2"
              >
                <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                  {group.title}
                </p>
                <dl className="space-y-1.5 text-xs">
                  {group.items.map(([label, value]) => (
                    <div key={label} className="grid grid-cols-1 sm:grid-cols-5 gap-0.5 sm:gap-2">
                      <dt className="sm:col-span-2 text-zinc-400">{label}</dt>
                      <dd className="sm:col-span-3 font-medium text-white break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT PANE: LIVE PDF PREVIEW */}
        <section
          className={`${
            mobilePane === 'details' ? 'hidden lg:block' : 'block'
          } lg:col-span-7 xl:col-span-7 overflow-y-auto bg-[#F4F5F7] p-3 sm:p-5`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-700">
            <span className="font-semibold">
              {isFixedCurrent && !orderDraft
                ? 'Showing locked student PDF (rebuilt strictly from fixed snapshot)'
                : 'Live PDF preview of current working order'}
            </span>
          </div>
          <PdfA4Preview
            model={previewModel}
            pdfGenerating={busyAction === 'pdf'}
            pdfError={pdfError}
            onBackToResults={() => setMobilePane('details')}
            onPrint={() => window.print()}
            onDownloadPdf={() => void handleDownloadPdf()}
          />
        </section>
      </div>

      {/* Confirmation Dialogs */}
      {confirmState && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#141418] border border-white/[0.16] p-5 space-y-4">
            <h3 className="text-base font-bold text-white">
              {confirmState.kind === 'close' && 'Discard unsaved changes?'}
              {confirmState.kind === 'unlock' && 'Unlock fixed settings?'}
              {confirmState.kind === 'revoke_website' && 'Revoke website PDF access?'}
              {confirmState.kind === 'switch_delivery' && 'Switch delivery method?'}
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {confirmState.kind === 'close' &&
                'You have unsaved adjustments (preference order, custom notice, or stamp setting). Closing now will discard those draft edits.'}
              {confirmState.kind === 'unlock' &&
                'Unlocking removes the student’s locked snapshot and pauses website PDF access until you re-fix settings.'}
              {confirmState.kind === 'revoke_website' &&
                'The student will immediately lose the "My Guidance PDF" button and direct download access.'}
              {confirmState.kind === 'switch_delivery' &&
                `Switch this student’s delivery method to "${confirmState.next === 'website' ? 'Give website access' : 'Send by email'}"?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmState.kind === 'close') {
                    setConfirmState(null);
                    onClose();
                  } else if (confirmState.kind === 'unlock') {
                    void handleConfirmUnlock();
                  } else if (confirmState.kind === 'revoke_website') {
                    void handleConfirmRevokeWebsite();
                  } else if (confirmState.kind === 'switch_delivery') {
                    void applyDeliveryMethod(confirmState.next);
                  }
                }}
                className="px-4 py-2 min-h-[40px] rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {resubmitConfirm && (
        <AdminResubmitConfirmModal
          request={req}
          action={resubmitConfirm}
          busy={Boolean(busyAction && busyAction.startsWith('resubmit_'))}
          error={resubmitConfirmError}
          onCancel={() => {
            if (!busyAction?.startsWith('resubmit_')) {
              setResubmitConfirm(null);
              setResubmitConfirmError(null);
            }
          }}
          onConfirm={() => void handleConfirmResubmit()}
        />
      )}
    </div>
  );
}
