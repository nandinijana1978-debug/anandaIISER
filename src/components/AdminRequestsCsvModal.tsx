import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Square,
  Table2,
  X,
} from 'lucide-react';
import {
  computeRequestSla,
  downloadCsvString,
  formatResubmitStateLabel,
  formatStatusLabel,
  generateRequestsCsv,
  parseReviewWindowDays,
  type GeneratedCsvResult,
} from '../features/collegeDecider/requestsCsvExport';
import { loadPremiumDeciderContent } from '../features/collegeDecider/storage';
import type { DeciderMode, PremiumDeciderContent } from '../features/collegeDecider/types';
import {
  adminListCounsellingRequests,
  getRequestTimestampMs,
  type CounsellingRequestRecord,
} from '../features/collegeDecider/workflowService';

interface AdminRequestsCsvModalProps {
  open: boolean;
  onClose: () => void;
  reviewWindowText: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

type ModalStatusFilter = 'all' | 'pending' | 'in_review' | 'sent' | 'resubmit_requested';
type ModalModeFilter = 'all' | 'before_exam' | 'after_exam';
type DatePreset = 'all' | 'today' | '7d' | '30d' | 'custom';
type DateField = 'submittedAt' | 'updatedAt';

function formatShortDate(value: unknown): string {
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

function getDateBounds(preset: DatePreset, fromStr: string, toStr: string): { fromMs: number; toMs: number } {
  const now = new Date();
  if (preset === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return { fromMs: start, toMs: Number.POSITIVE_INFINITY };
  }
  if (preset === '7d') {
    return { fromMs: Date.now() - 7 * 86_400_000, toMs: Number.POSITIVE_INFINITY };
  }
  if (preset === '30d') {
    return { fromMs: Date.now() - 30 * 86_400_000, toMs: Number.POSITIVE_INFINITY };
  }
  if (preset === 'custom') {
    const parsedFrom = fromStr ? new Date(`${fromStr}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY;
    const parsedTo = toStr ? new Date(`${toStr}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
    return {
      fromMs: Number.isNaN(parsedFrom) ? Number.NEGATIVE_INFINITY : parsedFrom,
      toMs: Number.isNaN(parsedTo) ? Number.POSITIVE_INFINITY : parsedTo,
    };
  }
  return { fromMs: Number.NEGATIVE_INFINITY, toMs: Number.POSITIVE_INFINITY };
}

function statusScopeText(filter: ModalStatusFilter, selectedCount: number, datePreset: DatePreset): string {
  if (selectedCount > 0) return `${selectedCount} selected row(s)`;
  const statusPart =
    filter === 'all'
      ? 'All statuses'
      : filter === 'resubmit_requested'
        ? 'Resubmit Requested'
        : filter === 'in_review'
          ? 'In Review'
          : filter === 'sent'
            ? 'Sent'
            : 'Pending';
  const datePart =
    datePreset === 'all'
      ? ''
      : datePreset === 'today'
        ? ' · Today'
        : datePreset === '7d'
          ? ' · Last 7d'
          : datePreset === '30d'
            ? ' · Last 30d'
            : ' · Custom dates';
  return `${statusPart}${datePart}`;
}

export function AdminRequestsCsvModal({
  open,
  onClose,
  reviewWindowText,
  onNotify,
}: AdminRequestsCsvModalProps) {
  const [requests, setRequests] = useState<CounsellingRequestRecord[]>([]);
  const [content, setContent] = useState<PremiumDeciderContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<ModalStatusFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModalModeFilter>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [dateField, setDateField] = useState<DateField>('submittedAt');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  const [generated, setGenerated] = useState<GeneratedCsvResult | null>(null);
  const [showAllPreviewRows, setShowAllPreviewRows] = useState(false);

  const slaDays = useMemo(() => parseReviewWindowDays(reviewWindowText), [reviewWindowText]);

  const fetchLive = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setGenerated(null);
    setShowAllPreviewRows(false);
    try {
      const [liveRows, deciderContent] = await Promise.all([
        adminListCounsellingRequests(500),
        loadPremiumDeciderContent().catch(() => null),
      ]);
      setRequests(liveRows);
      setContent(deciderContent);
      // Drop any previously checked IDs that no longer exist in Firestore
      const liveIdSet = new Set(liveRows.map((r) => r.requestId));
      setSelectedIds((prev) => {
        const next = new Set<string>();
        prev.forEach((id) => {
          if (liveIdSet.has(id)) next.add(id);
        });
        return next;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load live counselling requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setGenerated(null);
      setShowAllPreviewRows(false);
      return;
    }
    void fetchLive();
  }, [open, fetchLive]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const stats = useMemo(() => {
    let before = 0;
    let after = 0;
    let resubmitRequested = 0;
    let overdue = 0;
    for (const r of requests) {
      if (r.mode === 'before_exam') before += 1;
      else after += 1;
      if (r.resubmitState === 'requested') resubmitRequested += 1;
      if (computeRequestSla(r, slaDays).isOverdue) overdue += 1;
    }
    return { total: requests.length, before, after, resubmitRequested, overdue };
  }, [requests, slaDays]);

  const dateAndStatusFiltered = useMemo(() => {
    const { fromMs, toMs } = getDateBounds(datePreset, customFrom, customTo);
    return requests.filter((r) => {
      if (statusFilter === 'resubmit_requested') {
        if (r.resubmitState !== 'requested') return false;
      } else if (statusFilter !== 'all' && r.status !== statusFilter) {
        return false;
      }
      if (datePreset !== 'all') {
        const ts = getRequestTimestampMs(dateField === 'submittedAt' ? r.submittedAt : r.updatedAt);
        if (!ts || ts < fromMs || ts > toMs) return false;
      }
      return true;
    });
  }, [requests, statusFilter, datePreset, dateField, customFrom, customTo]);

  const visibleRows = useMemo(() => {
    if (modeFilter === 'all') return dateAndStatusFiltered;
    return dateAndStatusFiltered.filter((r) => r.mode === modeFilter);
  }, [dateAndStatusFiltered, modeFilter]);

  const beforeCandidates = useMemo(() => {
    if (selectedIds.size > 0) {
      return requests.filter((r) => r.mode === 'before_exam' && selectedIds.has(r.requestId));
    }
    return dateAndStatusFiltered.filter((r) => r.mode === 'before_exam');
  }, [requests, dateAndStatusFiltered, selectedIds]);

  const afterCandidates = useMemo(() => {
    if (selectedIds.size > 0) {
      return requests.filter((r) => r.mode === 'after_exam' && selectedIds.has(r.requestId));
    }
    return dateAndStatusFiltered.filter((r) => r.mode === 'after_exam');
  }, [requests, dateAndStatusFiltered, selectedIds]);

  const allVisibleChecked =
    visibleRows.length > 0 && visibleRows.every((r) => selectedIds.has(r.requestId));

  const clearStaged = () => {
    setGenerated(null);
    setShowAllPreviewRows(false);
  };

  const handleToggleRow = (id: string) => {
    clearStaged();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAllVisible = () => {
    clearStaged();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleChecked) {
        visibleRows.forEach((r) => next.delete(r.requestId));
      } else {
        visibleRows.forEach((r) => next.add(r.requestId));
      }
      return next;
    });
  };

  const handleGenerate = (mode: DeciderMode) => {
    const targetRows = mode === 'before_exam' ? beforeCandidates : afterCandidates;
    if (targetRows.length === 0) {
      onNotify(
        `No ${mode === 'before_exam' ? 'Before Exam' : 'After Exam'} requests match your current scope.`,
        'err'
      );
      return;
    }
    const result = generateRequestsCsv({
      requests: targetRows,
      mode,
      statusScopeLabel: statusScopeText(
        statusFilter,
        selectedIds.size > 0 ? targetRows.length : 0,
        datePreset
      ),
      content,
      reviewWindowText,
    });
    setGenerated(result);
    setShowAllPreviewRows(false);
  };

  const handleDownload = () => {
    if (!generated) return;
    downloadCsvString(generated.csvContent, generated.filename);
    onNotify(`Downloaded ${generated.filename} (${generated.rowCount} row(s)).`);
  };

  if (!open) return null;

  const previewSlice = generated
    ? showAllPreviewRows
      ? generated.previewRows
      : generated.previewRows.slice(0, 10)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Export Counselling Requests CSV"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#111114] border border-white/[0.14] flex flex-col overflow-hidden shadow-2xl">
        {/* Sticky Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.1] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
              <span>Export Counselling Requests CSV</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Live Firestore snapshot · Deleted requests disappear immediately · Separate Before/After Exam CSVs with 1..11 orders in single cells, SLA triage (&gt; {slaDays}d), and schema drift checks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchLive()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Live</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Export CSV modal"
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {/* Summary Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-xl bg-black/40 border border-white/[0.09] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Total Active</p>
              <p className="text-base font-mono font-bold text-white">{stats.total}</p>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/[0.09] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Before Exam</p>
              <p className="text-base font-mono font-bold text-zinc-100">{stats.before}</p>
            </div>
            <div className="rounded-xl bg-black/40 border border-white/[0.09] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">After Exam</p>
              <p className="text-base font-mono font-bold text-zinc-100">{stats.after}</p>
            </div>
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-amber-300/80">Resubmit Req.</p>
              <p className="text-base font-mono font-bold text-amber-200">{stats.resubmitRequested}</p>
            </div>
            <div className="rounded-xl bg-red-500/10 border border-red-400/25 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-red-300/80">Overdue (&gt;{slaDays}d)</p>
              <p className="text-base font-mono font-bold text-red-200">{stats.overdue}</p>
            </div>
          </div>

          {/* Filters Row */}
          <div className="rounded-xl bg-black/35 border border-white/[0.1] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Status chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-zinc-400 mr-1">Status:</span>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'in_review', label: 'In Review' },
                    { id: 'sent', label: 'Sent' },
                    { id: 'resubmit_requested', label: 'Resubmit Requested' },
                  ] as { id: ModalStatusFilter; label: string }[]
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(chip.id);
                      clearStaged();
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      statusFilter === chip.id
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Mode chips (preview table scope) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-zinc-400 mr-1">View Mode:</span>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'before_exam', label: 'Before Exam' },
                    { id: 'after_exam', label: 'After Exam' },
                  ] as { id: ModalModeFilter; label: string }[]
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setModeFilter(chip.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                      modeFilter === chip.id
                        ? 'bg-sky-400 text-zinc-950'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Date range row */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
              <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-[11px] font-semibold text-zinc-400">Date Range:</span>
              <select
                value={dateField}
                onChange={(e) => {
                  setDateField(e.target.value as DateField);
                  clearStaged();
                }}
                className="px-2 py-1 rounded-lg bg-[#18181d] border border-white/[0.12] text-[11px] text-white"
              >
                <option value="submittedAt">Submitted Date</option>
                <option value="updatedAt">Updated Date</option>
              </select>
              {(
                [
                  { id: 'all', label: 'All Dates' },
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: 'Last 7 Days' },
                  { id: '30d', label: 'Last 30 Days' },
                  { id: 'custom', label: 'Custom' },
                ] as { id: DatePreset; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(preset.id);
                    clearStaged();
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                    datePreset === preset.id
                      ? 'bg-emerald-400 text-zinc-950'
                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              {datePreset === 'custom' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => {
                      setCustomFrom(e.target.value);
                      clearStaged();
                    }}
                    className="px-2 py-1 rounded-lg bg-[#18181d] border border-white/[0.12] text-[11px] text-white"
                  />
                  <span className="text-[11px] text-zinc-500">to</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => {
                      setCustomTo(e.target.value);
                      clearStaged();
                    }}
                    className="px-2 py-1 rounded-lg bg-[#18181d] border border-white/[0.12] text-[11px] text-white"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Live Requests Table */}
          <div className="rounded-xl bg-black/35 border border-white/[0.1] overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={visibleRows.length === 0}
                  onClick={handleToggleAllVisible}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-zinc-200 cursor-pointer disabled:opacity-40"
                >
                  {allVisibleChecked ? (
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>{allVisibleChecked ? 'Uncheck Visible' : 'Select All Visible'}</span>
                </button>
                {selectedIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearStaged();
                      setSelectedIds(new Set());
                    }}
                    className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Clear Selection ({selectedIds.size})
                  </button>
                )}
              </div>
              <span className="text-[11px] text-zinc-400 font-mono">
                Showing {visibleRows.length} of {requests.length} active request(s)
                {selectedIds.size > 0 ? ` · Exporting checked rows only` : ''}
              </span>
            </div>

            {loading ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Fetching live requests from Firestore...</span>
              </div>
            ) : loadError ? (
              <div className="p-4 text-xs text-red-300 flex items-center justify-between gap-2">
                <span>{loadError}</span>
                <button
                  type="button"
                  onClick={() => void fetchLive()}
                  className="px-3 py-1 rounded-lg bg-red-500/20 border border-red-400/30 text-red-200 font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No requests match the selected Status, Mode, and Date Range filters.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-60 overflow-y-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="sticky top-0 bg-[#17171c] text-zinc-400 border-b border-white/[0.08]">
                    <tr>
                      <th className="py-2 pl-3 pr-2 w-8"></th>
                      <th className="py-2 px-2">Student</th>
                      <th className="py-2 px-2">Email</th>
                      <th className="py-2 px-2">Code</th>
                      <th className="py-2 px-2">Mode</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2">Resubmit Gate</th>
                      <th className="py-2 px-2">Days / SLA</th>
                      <th className="py-2 px-2">Rev</th>
                      <th className="py-2 px-2">Submitted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-zinc-200">
                    {visibleRows.map((req) => {
                      const checked = selectedIds.has(req.requestId);
                      const sla = computeRequestSla(req, slaDays);
                      return (
                        <tr
                          key={req.requestId}
                          onClick={() => handleToggleRow(req.requestId)}
                          className={`cursor-pointer transition-colors ${
                            checked ? 'bg-emerald-500/10' : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <td className="py-2 pl-3 pr-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleRow(req.requestId)}
                              onClick={(e) => e.stopPropagation()}
                              className="accent-emerald-400 cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-2 font-semibold text-white whitespace-nowrap">
                            {req.studentName || 'Unnamed'}
                          </td>
                          <td className="py-2 px-2 text-zinc-300 whitespace-nowrap">
                            {req.studentEmail}
                          </td>
                          <td className="py-2 px-2 font-mono text-emerald-300 whitespace-nowrap">
                            {req.counsellingCode || '—'}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {req.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                req.status === 'sent'
                                  ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                                  : req.status === 'in_review'
                                    ? 'bg-sky-500/15 border-sky-400/30 text-sky-300'
                                    : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                              }`}
                            >
                              {formatStatusLabel(req.status)}
                            </span>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                req.resubmitState === 'requested'
                                  ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                                  : req.resubmitState === 'allowed'
                                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                                    : 'bg-white/[0.05] border-white/[0.1] text-zinc-400'
                              }`}
                            >
                              {formatResubmitStateLabel(req.resubmitState)}
                            </span>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap font-mono">
                            <span
                              className={
                                sla.isOverdue
                                  ? 'text-red-300 font-bold'
                                  : req.status === 'sent'
                                    ? 'text-emerald-300'
                                    : 'text-zinc-300'
                              }
                            >
                              {sla.daysLabel}d · {sla.slaStatus}
                            </span>
                          </td>
                          <td className="py-2 px-2 font-mono text-zinc-300">#{req.revisionNumber}</td>
                          <td className="py-2 px-2 text-zinc-400 whitespace-nowrap">
                            {formatShortDate(req.submittedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pre-Download Generated CSV Preview Pane */}
          {generated && (
            <div className="rounded-xl bg-emerald-500/[0.06] border border-emerald-400/30 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                    <Table2 className="w-4 h-4 text-emerald-400" />
                    <span>
                      Ready to Download: {generated.mode === 'after_exam' ? 'After Exam' : 'Before Exam'} CSV
                    </span>
                  </p>
                  <p className="text-[11px] text-zinc-300 font-mono">
                    {generated.filename} · {generated.rowCount} row(s) · {generated.columnCount} col(s) · Scope: {generated.statusScopeLabel} · Overdue: {generated.overdueCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>

              {/* Schema-Version Drift / Missing Fields Warning Banner */}
              {generated.legacyRowCount > 0 && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      Schema / legacy field check: {generated.legacyRowCount} row(s) are from an older schema version or have missing quiz fields.
                    </p>
                    {generated.missingFieldsSummary.length > 0 && (
                      <p className="text-amber-100/90">
                        Missing fields detected:{' '}
                        {generated.missingFieldsSummary
                          .map((item) => `${item.field} (${item.count})`)
                          .join(', ')}
                        . See the <strong>Schema Version</strong> and <strong>Missing / Legacy Fields</strong> columns below.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Real Pre-Download Table Preview */}
              <div className="rounded-lg bg-black/50 border border-white/[0.1] overflow-hidden">
                <div className="px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-zinc-400">
                  <span>
                    Pre-download row preview ({previewSlice.length} of {generated.rowCount} row(s), scroll horizontally for all {generated.columnCount} columns)
                  </span>
                  {generated.rowCount > 10 && (
                    <button
                      type="button"
                      onClick={() => setShowAllPreviewRows((v) => !v)}
                      className="text-emerald-300 font-semibold hover:text-emerald-200 cursor-pointer"
                    >
                      {showAllPreviewRows ? 'Show first 10 rows' : `Show all ${generated.rowCount} rows`}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="text-left border-collapse text-[10.5px] whitespace-nowrap">
                    <thead className="sticky top-0 bg-[#18181f] text-zinc-300 border-b border-white/[0.1]">
                      <tr>
                        {generated.headers.map((header, idx) => (
                          <th key={`${header}-${idx}`} className="py-1.5 px-2.5 font-semibold border-r border-white/[0.06]">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-zinc-200">
                      {previewSlice.map((row, rIdx) => (
                        <tr key={`preview-${rIdx}`} className="align-top hover:bg-white/[0.03]">
                          {row.map((cell, cIdx) => {
                            const isPrefList =
                              generated.headers[cIdx].includes('Preference Order');
                            return (
                              <td
                                key={`cell-${rIdx}-${cIdx}`}
                                className={`py-1.5 px-2.5 border-r border-white/[0.05] ${
                                  isPrefList
                                    ? 'whitespace-pre-line min-w-[230px] max-w-[300px] font-mono text-[10px] leading-snug text-emerald-200/95'
                                    : 'max-w-[220px] truncate'
                                }`}
                                title={cell}
                              >
                                {cell || <span className="text-zinc-600">—</span>}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-white/[0.1] bg-[#0e0e11] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-zinc-400">
            Scope:{' '}
            <strong className="text-zinc-200">
              {statusScopeText(statusFilter, selectedIds.size, datePreset)}
            </strong>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading || beforeCandidates.length === 0}
              onClick={() => handleGenerate('before_exam')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Generate Before Exam CSV ({beforeCandidates.length})</span>
            </button>
            <button
              type="button"
              disabled={loading || afterCandidates.length === 0}
              onClick={() => handleGenerate('after_exam')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Generate After Exam CSV ({afterCandidates.length})</span>
            </button>
            {generated && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
