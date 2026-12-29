import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FolderOpen,
  History,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminDeleteArchiveFailure,
  adminDeleteUserRemoteArchives,
  adminGetArchivedPdf,
  adminListArchive,
  adminLoadArchiveFailures,
  adminRunPendingDeletionsNow,
  adminSaveArchiveConfig,
  adminSaveArchiveLinks,
  adminVerifyArchiveLink,
  extractGoogleResourceId,
  loadArchiveConfig,
  type ArchiveCategory,
  type ArchiveFailureRecord,
  type ArchiveSheetRow,
  type ArchiveVerifyResult,
  type LinkHistorySummary,
  type PendingDeletionRecord,
} from '../features/collegeDecider/archiveService';
import { adminDeleteStudentDeciderData } from '../features/collegeDecider/storage';
import {
  adminSaveCounsellingWorkflowConfig,
  DEFAULT_WORKFLOW_CONFIG,
  loadCounsellingWorkflowConfig,
  type CounsellingDeliveryMode,
} from '../features/collegeDecider/workflowService';
import { AdminCounsellingRequestsSection } from './AdminCounsellingRequestsSection';
import { AdminSystem3Directory } from '../features/collegeDecider/AdminSystem3Directory';

interface AdminCounsellingArchiveSectionProps {
  adminUid: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
  onOpenRequests?: () => void;
  onPendingCountChange?: (count: number) => void;
}

type ArchiveSubView = 'before_exam' | 'after_exam' | 'failures';

const DEFAULT_BEFORE_FOLDER_ID = '1vDSKnfKcc243SKcgZY9JK41ylDPWcVIR';
const DEFAULT_AFTER_FOLDER_ID = '1B3JfoZ31iECAuBL6ubBZS5C8Z9QLfRtw';
const DEFAULT_SPREADSHEET_ID = '1KYiQ_2E-rrtWdz7B2w2ctpYdXmDZZaH8plI6lkXmp5g';

function formatTimestamp(value: unknown): string {
  if (!value) return '—';
  let dt: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) dt = parsed;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: unknown }).toDate === 'function'
  ) {
    dt = (value as { toDate: () => Date }).toDate();
  } else if (value instanceof Date) {
    dt = value;
  }
  if (!dt || Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminCounsellingArchiveSection({
  adminUid,
  onNotify,
  onOpenRequests,
  onPendingCountChange,
}: AdminCounsellingArchiveSectionProps) {
  const [subView, setSubView] = useState<ArchiveSubView>('before_exam');
  const [rows, setRows] = useState<ArchiveSheetRow[]>([]);
  const [pendingDeletions, setPendingDeletions] = useState<PendingDeletionRecord[]>([]);
  const [failures, setFailures] = useState<ArchiveFailureRecord[]>([]);
  const [linksInfo, setLinksInfo] = useState<LinkHistorySummary | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // PDF viewer modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfModalTitle, setPdfModalTitle] = useState('');
  const [pdfModalFilename, setPdfModalFilename] = useState('counselling-report.pdf');
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfModalError, setPdfModalError] = useState<string | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);

  // User delete modal
  const [deleteTarget, setDeleteTarget] = useState<{
    userId: string;
    name: string;
    email: string;
  } | null>(null);
  const [deletingUid, setDeletingUid] = useState<string | null>(null);
  const [retryingQueue, setRetryingQueue] = useState(false);

  // Link settings state
  const [appsScriptUrl, setAppsScriptUrl] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);
  const [beforeFolderInput, setBeforeFolderInput] = useState(DEFAULT_BEFORE_FOLDER_ID);
  const [afterFolderInput, setAfterFolderInput] = useState(DEFAULT_AFTER_FOLDER_ID);
  const [sheetInput, setSheetInput] = useState(DEFAULT_SPREADSHEET_ID);
  const [verifyResults, setVerifyResults] = useState<
    Partial<Record<'before_folder' | 'after_folder' | 'sheet', ArchiveVerifyResult>>
  >({});
  const [verifyingKey, setVerifyingKey] = useState<string | null>(null);
  const [confirmSaveLinksOpen, setConfirmSaveLinksOpen] = useState(false);
  const [savingLinks, setSavingLinks] = useState(false);
  const [saveLinksError, setSaveLinksError] = useState<string | null>(null);

  // Global Delivery System (System 1 vs System 2) state
  const [savedDeliveryMode, setSavedDeliveryMode] = useState<CounsellingDeliveryMode>(
    DEFAULT_WORKFLOW_CONFIG.deliveryMode
  );
  const [deliveryModeDraft, setDeliveryModeDraft] = useState<CounsellingDeliveryMode>(
    DEFAULT_WORKFLOW_CONFIG.deliveryMode
  );
  const [savedReviewWindow, setSavedReviewWindow] = useState<string>(
    DEFAULT_WORKFLOW_CONFIG.reviewWindowText
  );
  const [reviewWindowDraft, setReviewWindowDraft] = useState<string>(
    DEFAULT_WORKFLOW_CONFIG.reviewWindowText
  );
  const [savingWorkflow, setSavingWorkflow] = useState(false);
  const [workflowFeedback, setWorkflowFeedback] = useState<{
    kind: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const [workflowLoaded, setWorkflowLoaded] = useState(false);
  const [activeSystemView, setActiveSystemView] = useState<CounsellingDeliveryMode | null>(null);

  const revokeActiveBlobUrl = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
    setPdfBlobUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      revokeActiveBlobUrl();
    };
  }, [revokeActiveBlobUrl]);

  const loadConfig = useCallback(async () => {
    try {
      const [cfg, wf] = await Promise.all([
        loadArchiveConfig(),
        loadCounsellingWorkflowConfig(true),
      ]);
      if (cfg?.appsScriptUrl) {
        setAppsScriptUrl(cfg.appsScriptUrl);
      }
      setSavedDeliveryMode(wf.deliveryMode);
      setDeliveryModeDraft(wf.deliveryMode);
      setSavedReviewWindow(wf.reviewWindowText);
      setReviewWindowDraft(wf.reviewWindowText);
      setActiveSystemView((prev) => prev ?? wf.deliveryMode);
    } finally {
      setWorkflowLoaded(true);
    }
  }, []);

  const handleSaveGlobalWorkflow = async () => {
    setSavingWorkflow(true);
    setWorkflowFeedback(null);
    try {
      const savedWf = await adminSaveCounsellingWorkflowConfig(adminUid, {
        deliveryMode: deliveryModeDraft,
        reviewWindowText: reviewWindowDraft,
      });
      setSavedDeliveryMode(savedWf.deliveryMode);
      setDeliveryModeDraft(savedWf.deliveryMode);
      setSavedReviewWindow(savedWf.reviewWindowText);
      setReviewWindowDraft(savedWf.reviewWindowText);

      let urlNote = '';
      if (deliveryModeDraft === 'apps_script' && appsScriptUrl.trim()) {
        try {
          const savedUrl = await adminSaveArchiveConfig(adminUid, appsScriptUrl);
          setAppsScriptUrl(savedUrl);
          urlNote = ' and saved Web App URL';
        } catch (urlErr) {
          const urlMsg = urlErr instanceof Error ? urlErr.message : 'Web App URL not updated.';
          setWorkflowFeedback({
            kind: 'err',
            msg: `Delivery mode saved, but Web App URL failed: ${urlMsg}`,
          });
          onNotify(`Delivery mode saved, but Web App URL failed: ${urlMsg}`, 'err');
          return;
        }
      }

      const modeName =
        savedWf.deliveryMode === 'admin_approval'
          ? 'System 2 (Low-Headache Admin Approval)'
          : savedWf.deliveryMode === 'system_3'
            ? 'System 3 (Compact Storage & Admin Directory)'
            : 'System 1 (Automatic Apps Script Archive)';
      const msg = `Active global system set to ${modeName}${urlNote}.`;
      setWorkflowFeedback({ kind: 'ok', msg });
      onNotify(msg, 'ok');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save global delivery system.';
      setWorkflowFeedback({ kind: 'err', msg });
      onNotify(msg, 'err');
    } finally {
      setSavingWorkflow(false);
    }
  };

  const loadFailures = useCallback(async () => {
    try {
      const list = await adminLoadArchiveFailures();
      setFailures(list);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load failure logs.', 'err');
    }
  }, [onNotify]);

  const loadArchive = useCallback(
    async (category: ArchiveCategory) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await adminListArchive({ category });
        setRows(res.rows);
        setPendingDeletions(res.pendingDeletions);
        setWarnings(res.warnings);
        if (res.links) {
          setLinksInfo(res.links);
          if (res.links.beforeFolderId) setBeforeFolderInput(res.links.beforeFolderId);
          if (res.links.afterFolderId) setAfterFolderInput(res.links.afterFolderId);
          if (res.links.spreadsheetId) setSheetInput(res.links.spreadsheetId);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not load archive rows.';
        setErrorMsg(msg);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (!workflowLoaded || activeSystemView !== 'apps_script') return;
    void loadFailures();
  }, [workflowLoaded, activeSystemView, loadFailures]);

  useEffect(() => {
    if (!workflowLoaded || activeSystemView !== 'apps_script') return;
    if (subView === 'before_exam' || subView === 'after_exam') {
      void loadArchive(subView);
    } else {
      void loadFailures();
    }
  }, [workflowLoaded, activeSystemView, subView, loadArchive, loadFailures]);

  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (dateFrom) {
        const rowDate = String(row.date || '').slice(0, 10);
        if (rowDate && rowDate < dateFrom) return false;
      }
      if (dateTo) {
        const rowDate = String(row.date || '').slice(0, 10);
        if (rowDate && rowDate > dateTo) return false;
      }
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.counselling_code.toLowerCase().includes(q) ||
        row.user_id.toLowerCase().includes(q) ||
        row.file_id.toLowerCase().includes(q)
      );
    });
  }, [rows, searchText, statusFilter, dateFrom, dateTo]);

  const uniqueStatuses = useMemo(() => {
    const s = new Set<string>();
    rows.forEach((r) => {
      if (r.status) s.add(r.status);
    });
    return Array.from(s).sort();
  }, [rows]);

  const handleOpenPdf = async (row: ArchiveSheetRow, downloadImmediately = false) => {
    if (!row.file_id) {
      onNotify('No Drive file ID is recorded for this row.', 'err');
      return;
    }
    const category: ArchiveCategory =
      row.mode === 'after_exam' || subView === 'after_exam' ? 'after_exam' : 'before_exam';
    revokeActiveBlobUrl();
    setPdfModalTitle(`${row.name || row.email} · ${row.counselling_code}`);
    setPdfModalFilename(`${row.counselling_code || 'counselling'}.pdf`);
    setPdfModalError(null);
    setPdfLoading(true);
    if (!downloadImmediately) {
      setPdfModalOpen(true);
    }

    try {
      const { blob, filename } = await adminGetArchivedPdf({
        category,
        driveFileId: row.file_id,
      });
      const blobUrl = URL.createObjectURL(blob);
      activeBlobUrlRef.current = blobUrl;
      setPdfModalFilename(filename);

      if (downloadImmediately) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => {
          URL.revokeObjectURL(blobUrl);
          if (activeBlobUrlRef.current === blobUrl) activeBlobUrlRef.current = null;
        }, 1500);
        onNotify(`Downloaded ${filename}.`);
      } else {
        setPdfBlobUrl(blobUrl);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to stream PDF.';
      if (downloadImmediately) {
        onNotify(msg, 'err');
      } else {
        setPdfModalError(msg);
      }
    } finally {
      setPdfLoading(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeletingUid(deleteTarget.userId);
    try {
      let firestoreOk = true;
      let firestoreErr = '';
      try {
        await adminDeleteStudentDeciderData(deleteTarget.userId);
      } catch (err) {
        firestoreOk = false;
        firestoreErr = err instanceof Error ? err.message : 'Firestore delete failed.';
      }

      const remoteRes = await adminDeleteUserRemoteArchives(deleteTarget.userId);

      const parts: string[] = [];
      parts.push(firestoreOk ? 'Firestore: deleted' : `Firestore: failed (${firestoreErr})`);
      parts.push(
        remoteRes.status === 'deleted'
          ? `Drive/Sheets: permanently deleted (${remoteRes.deletedFileCount} file(s), ${remoteRes.deletedRowCount} row(s))`
          : `Drive/Sheets: ${remoteRes.status} (${remoteRes.pendingFileCount} file(s) / ${remoteRes.pendingRowCount} row(s) pending${remoteRes.message ? ` — ${remoteRes.message}` : ''})`
      );

      onNotify(parts.join(' | '), firestoreOk && remoteRes.status === 'deleted' ? 'ok' : 'err');
      setDeleteTarget(null);
      if (subView === 'before_exam' || subView === 'after_exam') {
        void loadArchive(subView);
      }
    } finally {
      setDeletingUid(null);
    }
  };

  const handleRetryPendingDeletions = async () => {
    setRetryingQueue(true);
    try {
      const res = await adminRunPendingDeletionsNow();
      setPendingDeletions(res.pendingDeletions);
      onNotify(
        `Retried ${res.processed} pending deletion(s): ${res.resolved} resolved, ${res.remaining} remaining.`,
        res.remaining === 0 ? 'ok' : 'err'
      );
      if (subView === 'before_exam' || subView === 'after_exam') {
        void loadArchive(subView);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pending deletion retry failed.', 'err');
    } finally {
      setRetryingQueue(false);
    }
  };

  const handleDismissFailure = async (id: string) => {
    try {
      await adminDeleteArchiveFailure(id);
      setFailures((prev) => prev.filter((f) => f.id !== id));
      onNotify('Failure log removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete log entry.', 'err');
    }
  };

  const handleSaveWebhookUrl = async () => {
    setSavingUrl(true);
    try {
      const saved = await adminSaveArchiveConfig(adminUid, appsScriptUrl);
      setAppsScriptUrl(saved);
      onNotify('Saved Apps Script Web App URL in siteConfig/archiveConfig.');
      if (subView === 'before_exam' || subView === 'after_exam') {
        void loadArchive(subView);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save Web App URL.', 'err');
    } finally {
      setSavingUrl(false);
    }
  };

  const handleVerifyOne = async (targetType: 'before_folder' | 'after_folder' | 'sheet') => {
    const rawValue =
      targetType === 'before_folder'
        ? beforeFolderInput
        : targetType === 'after_folder'
          ? afterFolderInput
          : sheetInput;
    setVerifyingKey(targetType);
    try {
      const res = await adminVerifyArchiveLink({
        targetType,
        value: rawValue,
        overrideUrl: appsScriptUrl.trim() || undefined,
      });
      setVerifyResults((prev) => ({ ...prev, [targetType]: res }));
      if (res.ok) {
        onNotify(`Verified ${targetType}: ${res.name || res.parsedId}`);
      } else {
        onNotify(`Verification failed for ${targetType}: ${res.error || 'Unknown error'}`, 'err');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verification error.';
      setVerifyResults((prev) => ({
        ...prev,
        [targetType]: {
          ok: false,
          targetType,
          parsedId: extractGoogleResourceId(rawValue),
          error: msg,
        },
      }));
      onNotify(msg, 'err');
    } finally {
      setVerifyingKey(null);
    }
  };

  const handleVerifyAll = async () => {
    setVerifyingKey('all');
    try {
      await handleVerifyOne('before_folder');
      await handleVerifyOne('after_folder');
      await handleVerifyOne('sheet');
    } finally {
      setVerifyingKey(null);
    }
  };

  const handleConfirmSaveLinks = async () => {
    setSavingLinks(true);
    setSaveLinksError(null);
    try {
      const updatedLinks = await adminSaveArchiveLinks({
        beforeFolderId: beforeFolderInput,
        afterFolderId: afterFolderInput,
        spreadsheetId: sheetInput,
        overrideUrl: appsScriptUrl.trim() || undefined,
      });
      setLinksInfo(updatedLinks);
      setBeforeFolderInput(updatedLinks.beforeFolderId);
      setAfterFolderInput(updatedLinks.afterFolderId);
      setSheetInput(updatedLinks.spreadsheetId);
      setSaveLinksError(null);
      setConfirmSaveLinksOpen(false);
      onNotify('Saved archive destination links. Prior IDs were preserved in history for viewing, deletion, and purge.');
      if (subView === 'before_exam' || subView === 'after_exam') {
        void loadArchive(subView);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save destination links.';
      setSaveLinksError(msg);
      onNotify(msg, 'err');
    } finally {
      setSavingLinks(false);
    }
  };

  const parsedBefore = extractGoogleResourceId(beforeFolderInput);
  const parsedAfter = extractGoogleResourceId(afterFolderInput);
  const parsedSheet = extractGoogleResourceId(sheetInput);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-emerald-400" />
              <span>Counselling Archive &amp; Delivery Systems</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Manage the active delivery workflow and switch across all three historical student record archives (System 1, System 2, and System 3) from one child navigation bar.
            </p>
          </div>
          {activeSystemView === 'apps_script' && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                if (subView === 'before_exam' || subView === 'after_exam') {
                  void loadArchive(subView);
                } else {
                  void loadFailures();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh System 1</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Delivery System Switch (System 1 vs System 2) */}
      <section className="rounded-2xl bg-[#111114] border border-emerald-400/35 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-white">
                Global Delivery System (Both Quiz Modes)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  savedDeliveryMode === 'admin_approval'
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                    : savedDeliveryMode === 'system_3'
                      ? 'bg-purple-500/15 border-purple-400/35 text-purple-300'
                      : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                }`}
              >
                Active: {savedDeliveryMode === 'admin_approval' ? 'System 2 — Admin Approval (Default)' : savedDeliveryMode === 'system_3' ? 'System 3 — Compact Storage' : 'System 1 — Apps Script'}
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              One global switch controlling both Before Exam and After Exam. Switching to System 2 stops automatic Drive/Sheets uploads and routes every completed quiz to your manual Counselling Requests queue.
            </p>
          </div>
          {onOpenRequests && savedDeliveryMode === 'admin_approval' && (
            <button
              type="button"
              onClick={onOpenRequests}
              className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer shrink-0"
            >
              Open Counselling Requests
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label
            className={`rounded-xl border p-4 cursor-pointer transition-colors space-y-1.5 ${
              deliveryModeDraft === 'system_3'
                ? 'bg-purple-500/10 border-purple-400/50'
                : 'bg-black/30 border-white/[0.1] hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <input
                type="radio"
                name="counselling-delivery-mode"
                checked={deliveryModeDraft === 'system_3'}
                onChange={() => {
                  setDeliveryModeDraft('system_3');
                  setWorkflowFeedback(null);
                }}
                className="accent-purple-400"
              />
              <span className="text-sm font-bold text-white">
                System 3: Compact Storage &amp; Admin Directory
              </span>
            </div>
            <p className="text-xs text-zinc-400 pl-6 leading-relaxed">
              Students see instant results &amp; downloadable PDFs backed by tiny records in Firestore. Admin can view answers and regenerate PDFs instantly in the admin directory.
            </p>
          </label>

          <label
            className={`rounded-xl border p-4 cursor-pointer transition-colors space-y-1.5 ${
              deliveryModeDraft === 'apps_script'
                ? 'bg-sky-500/10 border-sky-400/50'
                : 'bg-black/30 border-white/[0.1] hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <input
                type="radio"
                name="counselling-delivery-mode"
                checked={deliveryModeDraft === 'apps_script'}
                onChange={() => {
                  setDeliveryModeDraft('apps_script');
                  setWorkflowFeedback(null);
                }}
                className="accent-sky-400"
              />
              <span className="text-sm font-bold text-white">
                System 1: Automatic Apps Script Archive
              </span>
            </div>
            <p className="text-xs text-zinc-400 pl-6 leading-relaxed">
              Students see their preference order and Download PDF immediately. Copies archive automatically to Google Drive &amp; Google Sheets via Apps Script.
            </p>
          </label>

          <label
            className={`rounded-xl border p-4 cursor-pointer transition-colors space-y-1.5 ${
              deliveryModeDraft === 'admin_approval'
                ? 'bg-emerald-500/10 border-emerald-400/50'
                : 'bg-black/30 border-white/[0.1] hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <input
                type="radio"
                name="counselling-delivery-mode"
                checked={deliveryModeDraft === 'admin_approval'}
                onChange={() => {
                  setDeliveryModeDraft('admin_approval');
                  setWorkflowFeedback(null);
                }}
                className="accent-emerald-400"
              />
              <span className="text-sm font-bold text-white">
                System 2: Low-Headache Admin Approval (Default)
              </span>
            </div>
            <p className="text-xs text-zinc-400 pl-6 leading-relaxed">
              Students submit a Counselling Guide Request instead of seeing direct results. You review in Counselling Requests, reorder rows, preview/download PDF, email manually, and mark Sent. Zero Apps Script/Drive dependency.
            </p>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="space-y-1 flex-1 max-w-sm">
            <label className="text-xs font-semibold text-zinc-200 block">
              Expected review window shown to students (System 2)
            </label>
            <input
              type="text"
              maxLength={80}
              value={reviewWindowDraft}
              onChange={(e) => {
                setReviewWindowDraft(e.target.value);
                setWorkflowFeedback(null);
              }}
              placeholder="e.g. 2 days"
              className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
            />
          </div>

          <button
            type="button"
            disabled={savingWorkflow}
            onClick={() => void handleSaveGlobalWorkflow()}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {savingWorkflow
                ? 'Saving System Settings...'
                : deliveryModeDraft !== savedDeliveryMode || reviewWindowDraft.trim() !== savedReviewWindow
                  ? 'Save Global System Settings*'
                  : 'Save Global System Settings'}
            </span>
          </button>
        </div>

        {workflowFeedback && (
          <div
            role={workflowFeedback.kind === 'err' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              workflowFeedback.kind === 'err'
                ? 'bg-red-500/15 border-red-400/35 text-red-200'
                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
            }`}
          >
            {workflowFeedback.kind === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{workflowFeedback.msg}</span>
          </div>
        )}
      </section>

      {/* Unified Child System Navigation (System 1, System 2, System 3) */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-white">
              Student Records Archive by Delivery System
            </h3>
            <p className="text-xs text-zinc-400">
              All three system windows remain available permanently so historical records from prior modes can always be opened on demand.
            </p>
          </div>

          <nav
            aria-label="System archive child navigation"
            className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/[0.1]"
          >
            {(
              [
                {
                  id: 'apps_script' as CounsellingDeliveryMode,
                  label: 'System 1: Apps Script Archive',
                },
                {
                  id: 'admin_approval' as CounsellingDeliveryMode,
                  label: 'System 2: Admin Approval Queue',
                },
                {
                  id: 'system_3' as CounsellingDeliveryMode,
                  label: 'System 3: Compact Directory',
                },
              ] as const
            ).map((sysTab) => {
              const isSelected = activeSystemView === sysTab.id;
              const isLiveGlobal = savedDeliveryMode === sysTab.id;
              return (
                <button
                  key={sysTab.id}
                  type="button"
                  onClick={() => setActiveSystemView(sysTab.id)}
                  aria-pressed={isSelected}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                    isSelected
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{sysTab.label}</span>
                  {isLiveGlobal && (
                    <span
                      className={`text-[10px] font-medium ${
                        isSelected ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    >
                      · Active
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {!workflowLoaded && (
          <div className="py-8 text-center text-xs text-zinc-400 flex items-center justify-center gap-2 border-t border-white/[0.08]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading active delivery system...</span>
          </div>
        )}
      </section>

      {/* System 2 Window: Admin Approval Queue */}
      {workflowLoaded && activeSystemView === 'admin_approval' && (
        <AdminCounsellingRequestsSection
          onNotify={onNotify}
          onPendingCountChange={onPendingCountChange}
        />
      )}

      {/* System 3 Window: Compact Records Directory */}
      {workflowLoaded && activeSystemView === 'system_3' && (
        <AdminSystem3Directory onNotify={onNotify} />
      )}

      {/* System 1 Window: Drive/Sheet Archive Viewer & Destination Link Settings */}
      {workflowLoaded && activeSystemView === 'apps_script' && (
      <>
      <div className="inline-flex items-center gap-2 rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-1.5 text-[11px] font-medium text-amber-200">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        <span>System 1 Provenance: Every archived PDF is a <strong>copy submitted by the student&apos;s browser</strong>.</span>
      </div>

      {/* Sub-Section A: Archive Viewer & Failures/Pending Queue */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            {(
              [
                { id: 'before_exam', label: 'Before Exam' },
                { id: 'after_exam', label: 'After Exam' },
                {
                  id: 'failures',
                  label: `Failures & Pending Deletions (${failures.length + pendingDeletions.length})`,
                },
              ] as { id: ArchiveSubView; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubView(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  subView === t.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {pendingDeletions.length > 0 && (
            <button
              type="button"
              disabled={retryingQueue}
              onClick={() => void handleRetryPendingDeletions()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${retryingQueue ? 'animate-spin' : ''}`} />
              <span>Retry Pending Deletions Now ({pendingDeletions.length})</span>
            </button>
          )}
        </div>

        {warnings.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-200 space-y-1">
            {warnings.map((w, i) => (
              <p key={i}>• {w}</p>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-red-500/10 border border-red-400/30 p-3 text-xs text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {(subView === 'before_exam' || subView === 'after_exam') && (
          <div className="space-y-4">
            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search name, email, code, UID..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white"
              >
                <option value="all">All statuses</option>
                {uniqueStatuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Date from"
                className="px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Date to"
                className="px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white"
              />
            </div>

            {/* 8-column Table */}
            <div className="overflow-x-auto rounded-xl border border-white/[0.1]">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-white/[0.04] text-zinc-400 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Mode</th>
                    <th className="px-3 py-2.5">Code</th>
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">User ID</th>
                    <th className="px-3 py-2.5">File ID</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-zinc-200">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-zinc-400">
                        <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                        Loading archive rows...
                      </td>
                    </tr>
                  ) : filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-zinc-500">
                        No archive records match the current view.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => (
                      <tr key={`${row.sheetId || 's'}-${row.rowIndex}-${row.file_id || idx}`} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 whitespace-nowrap text-zinc-300">{formatTimestamp(row.date)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px]">{row.mode}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[11px] text-emerald-300">{row.counselling_code}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{row.name || '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-zinc-300">{row.email || '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[10.5px] text-zinc-400 max-w-[140px] truncate" title={row.user_id}>
                          {row.user_id}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono text-[10.5px] text-zinc-400 max-w-[140px] truncate" title={row.file_id}>
                          {row.file_id || '—'}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              row.status.toLowerCase().includes('fail')
                                ? 'bg-red-500/15 text-red-300 border border-red-400/25'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                            }`}
                          >
                            {row.status || 'saved'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {row.file_id && (
                              <>
                                <button
                                  type="button"
                                  title="View PDF"
                                  onClick={() => void handleOpenPdf(row, false)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>View</span>
                                </button>
                                <button
                                  type="button"
                                  title="Download PDF"
                                  onClick={() => void handleOpenPdf(row, true)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-[11px] font-semibold text-white cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            {row.user_id && (
                              <button
                                type="button"
                                title="Delete all archives and College Decider data for this user"
                                onClick={() =>
                                  setDeleteTarget({
                                    userId: row.user_id,
                                    name: row.name,
                                    email: row.email,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-400/30 hover:bg-red-500/25 text-[11px] font-semibold text-red-200 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Delete User</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {subView === 'failures' && (
          <div className="space-y-5">
            {/* Pending deletions queue */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-400" />
                <span>Pending Deletions Queue ({pendingDeletions.length})</span>
              </h3>
              {pendingDeletions.length === 0 ? (
                <p className="text-xs text-zinc-500 rounded-xl bg-white/[0.02] border border-white/[0.08] p-3">
                  No pending deletions queued. All completed deletions removed Drive files permanently and cleared Sheet rows.
                </p>
              ) : (
                <div className="space-y-2">
                  {pendingDeletions.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 text-xs text-zinc-200 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-amber-200">User ID: {item.targetUserId}</span>
                        <span className="text-zinc-400">
                          Retries: {item.retryCount} · Requested: {formatTimestamp(item.requestedAt)}
                        </span>
                      </div>
                      <p className="text-zinc-300">
                        Pending files: {item.pendingFileIds.length} · Pending rows: {item.pendingSheetKeys.length}
                      </p>
                      {item.lastError && <p className="text-amber-200/90">Last error: {item.lastError}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Minimal archival failure logs (no retry button for missing PDFs) */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span>Archival Failure Log ({failures.length})</span>
              </h3>
              <p className="text-[11px] text-zinc-400">
                Failure logs are recorded when the student&apos;s browser could not finish uploading its PDF copy. Because the PDF is not retained on failure, no automatic upload retry is shown here.
              </p>
              {failures.length === 0 ? (
                <p className="text-xs text-zinc-500 rounded-xl bg-white/[0.02] border border-white/[0.08] p-3">
                  No archival failure logs recorded.
                </p>
              ) : (
                <div className="space-y-2">
                  {failures.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl bg-white/[0.03] border border-white/[0.09] p-3 text-xs flex flex-wrap items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-emerald-300">{f.counsellingCode || 'NO_CODE'}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[10px] font-mono text-zinc-300">
                            {f.mode}
                          </span>
                        </div>
                        <p className="text-zinc-300 break-words">{f.reason}</p>
                        <p className="text-[10.5px] text-zinc-500 font-mono">
                          UID: {f.userId} · {formatTimestamp(f.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDismissFailure(f.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-[11px] font-semibold text-zinc-200 cursor-pointer shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Sub-Section B: Archive Link Settings */}
      <section className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-5">
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-400" />
            <span>Archive Link Settings</span>
          </h3>
          <p className="text-xs text-zinc-400">
            Configure the deployed Apps Script Web App URL (stored in Firestore <code className="text-zinc-300">siteConfig/archiveConfig</code>) and update Drive folder / Google Sheet destination IDs with automatic history retention.
          </p>
        </div>

        {/* Apps Script Web App URL */}
        <div className="space-y-2 rounded-xl bg-black/30 border border-white/[0.08] p-4">
          <label className="text-xs font-semibold text-zinc-200 block">
            Apps Script Web App URL (<code className="text-zinc-400">https://script.google.com/macros/s/.../exec</code>)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={appsScriptUrl}
              onChange={(e) => setAppsScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-500"
            />
            <button
              type="button"
              disabled={savingUrl || !appsScriptUrl.trim()}
              onClick={() => void handleSaveWebhookUrl()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingUrl ? 'Saving...' : 'Save Web App URL'}</span>
            </button>
          </div>
        </div>

        {/* Destination IDs / URLs */}
        <div className="grid grid-cols-1 gap-3.5">
          {[
            {
              key: 'before_folder' as const,
              label: 'Before Exam Drive Folder (ID or URL)',
              value: beforeFolderInput,
              onChange: setBeforeFolderInput,
              parsed: parsedBefore,
              history: linksInfo?.beforeFolderHistory ?? [],
            },
            {
              key: 'after_folder' as const,
              label: 'After Exam Drive Folder (ID or URL)',
              value: afterFolderInput,
              onChange: setAfterFolderInput,
              parsed: parsedAfter,
              history: linksInfo?.afterFolderHistory ?? [],
            },
            {
              key: 'sheet' as const,
              label: 'Google Spreadsheet (ID or URL)',
              value: sheetInput,
              onChange: setSheetInput,
              parsed: parsedSheet,
              history: linksInfo?.sheetHistory ?? [],
            },
          ].map((field) => {
            const vr = verifyResults[field.key];
            return (
              <div key={field.key} className="rounded-xl bg-black/30 border border-white/[0.08] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-zinc-200">{field.label}</label>
                  <button
                    type="button"
                    disabled={verifyingKey !== null}
                    onClick={() => void handleVerifyOne(field.key)}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.07] border border-white/[0.12] hover:bg-white/[0.14] text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    {verifyingKey === field.key ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
                <input
                  type="text"
                  value={field.value}
                  onChange={(e) => {
                    field.onChange(e.target.value);
                    setVerifyResults((prev) => ({ ...prev, [field.key]: undefined }));
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/[0.12] text-xs font-mono text-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-400 font-mono">
                    Parsed ID: <span className="text-zinc-200">{field.parsed || 'invalid'}</span>
                  </span>
                  {vr && (
                    <span className={vr.ok ? 'text-emerald-300 flex items-center gap-1' : 'text-red-300 flex items-center gap-1'}>
                      {vr.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                      <span>{vr.ok ? vr.name || 'Accessible' : vr.error || 'Failed'}</span>
                    </span>
                  )}
                </div>
                {field.history.length > 0 && (
                  <p className="text-[10.5px] text-zinc-500 font-mono flex items-start gap-1.5 break-all">
                    <History className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>History IDs (covered by view/delete/purge): {field.history.join(', ')}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={verifyingKey !== null}
            onClick={() => void handleVerifyAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{verifyingKey === 'all' ? 'Verifying All...' : 'Verify All'}</span>
          </button>

          <button
            type="button"
            disabled={!parsedBefore || !parsedAfter || !parsedSheet}
            onClick={() => {
              setSaveLinksError(null);
              setConfirmSaveLinksOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-45"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Links</span>
          </button>
        </div>
      </section>
      </>
      )}

      {/* PDF Stream Viewer Modal */}
      {pdfModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-5xl h-[85vh] rounded-2xl bg-[#111114] border border-white/[0.14] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.1] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white truncate">{pdfModalTitle}</h4>
                <p className="text-[11px] text-amber-300">copy submitted by the student&apos;s browser</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {pdfBlobUrl && (
                  <a
                    href={pdfBlobUrl}
                    download={pdfModalFilename}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPdfModalOpen(false);
                    revokeActiveBlobUrl();
                  }}
                  className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-zinc-950 flex items-center justify-center">
              {pdfLoading ? (
                <div className="text-xs text-zinc-300 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Streaming PDF bytes from Drive...
                </div>
              ) : pdfModalError ? (
                <div className="p-6 text-xs text-red-300 text-center max-w-md space-y-2">
                  <AlertCircle className="w-5 h-5 mx-auto" />
                  <p>{pdfModalError}</p>
                </div>
              ) : pdfBlobUrl ? (
                <iframe src={pdfBlobUrl} title={pdfModalTitle} className="w-full h-full border-0" />
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete User Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111114] border border-red-400/35 p-5 space-y-4">
            <h4 className="text-base font-bold text-white flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-red-400" />
              <span>Permanently delete user archive?</span>
            </h4>
            <p className="text-xs text-zinc-300 leading-relaxed">
              This will delete College Decider Firestore records (answers, usage, consent), permanently delete Drive PDFs via Drive API v3 (<code className="text-zinc-200">Drive.Files.remove</code>), and remove matching Sheet rows across active and historical IDs for:
            </p>
            <div className="rounded-xl bg-black/40 border border-white/[0.1] p-3 text-xs font-mono text-zinc-200 space-y-1">
              <p>Name: {deleteTarget.name || '—'}</p>
              <p>Email: {deleteTarget.email || '—'}</p>
              <p>UID: {deleteTarget.userId}</p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={Boolean(deletingUid)}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingUid)}
                onClick={() => void handleConfirmDeleteUser()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {deletingUid ? 'Deleting...' : 'Confirm Permanent Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Save Links Modal */}
      {confirmSaveLinksOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingLinks) {
              setSaveLinksError(null);
              setConfirmSaveLinksOpen(false);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#111114] border border-white/[0.14] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h4 className="text-base font-bold text-white">Confirm Archive Destination Changes</h4>
              <button
                type="button"
                disabled={savingLinks}
                onClick={() => {
                  setSaveLinksError(null);
                  setConfirmSaveLinksOpen(false);
                }}
                aria-label="Close modal"
                className="p-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Previous folder and spreadsheet IDs are automatically kept in history so archive view, permanent deletion, and 12-month purge cover them all.
            </p>
            <div className="space-y-2.5 text-[11px] font-mono">
              <div className="rounded-xl bg-black/40 border border-white/[0.08] p-3">
                <p className="text-zinc-400">Before Exam Folder ID</p>
                <p className="text-zinc-500 truncate">Old: {linksInfo?.beforeFolderId || 'Default / Unloaded'}</p>
                <p className="text-emerald-300 truncate">New: {parsedBefore}</p>
              </div>
              <div className="rounded-xl bg-black/40 border border-white/[0.08] p-3">
                <p className="text-zinc-400">After Exam Folder ID</p>
                <p className="text-zinc-500 truncate">Old: {linksInfo?.afterFolderId || 'Default / Unloaded'}</p>
                <p className="text-emerald-300 truncate">New: {parsedAfter}</p>
              </div>
              <div className="rounded-xl bg-black/40 border border-white/[0.08] p-3">
                <p className="text-zinc-400">Google Spreadsheet ID</p>
                <p className="text-zinc-500 truncate">Old: {linksInfo?.spreadsheetId || 'Default / Unloaded'}</p>
                <p className="text-emerald-300 truncate">New: {parsedSheet}</p>
              </div>
            </div>
            {saveLinksError && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/15 border border-red-400/35 px-3 py-2.5 text-xs text-red-200 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words min-w-0">{saveLinksError}</span>
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={savingLinks}
                onClick={() => {
                  setSaveLinksError(null);
                  setConfirmSaveLinksOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
              >
                {saveLinksError ? 'Close' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={savingLinks}
                onClick={() => void handleConfirmSaveLinks()}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingLinks ? 'Saving...' : 'Confirm & Save Links'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
