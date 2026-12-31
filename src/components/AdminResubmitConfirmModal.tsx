import { useEffect, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, X } from 'lucide-react';
import { buildAnswerDiffRows } from '../features/collegeDecider/resubmitUi';
import {
  getRequestTimestampMs,
  hasActiveWebsiteAccess,
  type CounsellingRequestRecord,
} from '../features/collegeDecider/workflowService';

export type AdminResubmitAction = 'allow' | 'decline' | 'revoke';

interface AdminResubmitConfirmModalProps {
  request: CounsellingRequestRecord;
  action: AdminResubmitAction;
  busy: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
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

export function AdminResubmitConfirmModal({
  request,
  action,
  busy,
  error,
  onCancel,
  onConfirm,
}: AdminResubmitConfirmModalProps) {
  const staged = request.pendingResubmitData ?? null;
  const isApproveStaged = action === 'allow' && Boolean(staged);
  const isAllowUnlockOnly = action === 'allow' && !staged;
  const hasLockedPdf = Boolean(request.fixedResult);
  const hasWebsiteAccess = hasActiveWebsiteAccess(request);

  const diffRows = useMemo(() => {
    if (!staged) return [];
    return buildAnswerDiffRows(
      {
        studentName: request.studentName,
        counsellingCode: request.counsellingCode,
        modeA: request.modeA,
        modeB: request.modeB,
        customOrderIds: request.customOrderIds,
      },
      {
        studentName: staged.studentName,
        counsellingCode: staged.counsellingCode,
        modeA: staged.modeA,
        modeB: staged.modeB,
        customOrderIds: staged.customOrderIds,
      }
    );
  }, [request, staged]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  const modeLabel = request.mode === 'after_exam' ? 'After Exam' : 'Before Exam';

  const headerClasses = isApproveStaged
    ? 'border-sky-400/45 bg-sky-950/35'
    : isAllowUnlockOnly
      ? 'border-amber-400/45 bg-amber-950/30'
      : 'border-rose-400/45 bg-rose-950/30';

  const confirmBtnClasses = isApproveStaged
    ? 'bg-sky-600 hover:bg-sky-500 text-white'
    : isAllowUnlockOnly
      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
      : 'bg-rose-600 hover:bg-rose-500 text-white';

  const confirmLabel = busy
    ? 'Applying...'
    : isApproveStaged
      ? 'Confirm & Apply Quiz Answers'
      : isAllowUnlockOnly
        ? 'Confirm & Unlock Editing'
        : action === 'decline'
          ? 'Confirm Decline'
          : 'Confirm Close Unlock';

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-resubmit-confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className={`w-full ${
          isApproveStaged ? 'max-w-3xl' : 'max-w-lg'
        } max-h-[90vh] flex flex-col rounded-2xl bg-[#111114] border overflow-hidden shadow-2xl ${
          isApproveStaged
            ? 'border-sky-400/45'
            : isAllowUnlockOnly
              ? 'border-amber-400/45'
              : 'border-rose-400/45'
        }`}
      >
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${headerClasses}`}>
          <div className="space-y-1 min-w-0">
            <h3
              id="admin-resubmit-confirm-title"
              className="text-base font-bold text-white flex items-center gap-2"
            >
              {isApproveStaged ? (
                <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
              ) : isAllowUnlockOnly ? (
                <RotateCcw className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isApproveStaged && 'Apply Resubmitted Quiz Answers?'}
                {isAllowUnlockOnly && 'Unlock Editing for Student?'}
                {action === 'decline' && 'Decline Resubmit Request?'}
                {action === 'revoke' && 'Close Edit Unlock?'}
              </span>
            </h3>
            <p className="text-xs text-zinc-300 break-words">
              {request.studentName || 'Unnamed Student'} · {modeLabel} · Current Rev #
              <span className="font-mono tabular-nums">{request.revisionNumber}</span>
              {request.counsellingCode ? ` · ${request.counsellingCode}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-label="Close popup"
            onClick={onCancel}
            className="p-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] text-zinc-200 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-zinc-200 leading-relaxed">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/15 border border-rose-400/45 px-3.5 py-2.5 text-xs text-rose-100 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300 mt-0.5" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </div>
          )}

          {isApproveStaged && staged && (
            <>
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/35 p-3.5 space-y-2 text-sky-100">
                <p className="font-bold text-sm text-white">
                  The student edited their quiz and sent new answers.
                </p>
                <p className="text-xs text-sky-100/90">
                  Resubmitted on <strong>{formatDateTime(staged.stagedAt)}</strong>. Clicking{' '}
                  <strong>Confirm &amp; Apply Quiz Answers</strong> will immediately:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-sky-100/90">
                  <li>
                    Save these quiz answers as <strong>Rev #{request.revisionNumber + 1}</strong>{' '}
                    and <strong>keep this request right here in your active tab</strong> so you can click <strong>Review &amp; Grant Access</strong> immediately (it will not jump back to Pending).
                  </li>
                  <li>Increment the student&apos;s counselling edit code (<strong>-ED-N</strong>).</li>
                  <li>Archive Rev #{request.revisionNumber} into the previous revision snapshot.</li>
                  {hasLockedPdf && (
                    <li>
                      Mark the existing locked PDF as <strong>Outdated</strong>
                      {hasWebsiteAccess ? ' and pause website PDF access until you re-grant it.' : '.'}
                    </li>
                  )}
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Before &amp; After Changed Fields
                  </p>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-sky-200">
                    {diffRows.length} {diffRows.length === 1 ? 'change' : 'changes'}
                  </span>
                </div>

                {diffRows.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-sky-400/25 bg-black/40">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-zinc-400">
                          <th className="py-2.5 px-3 font-semibold">Field</th>
                          <th className="py-2.5 px-3 font-semibold">Current Active (Rev #{request.revisionNumber})</th>
                          <th className="py-2.5 px-3 font-semibold text-sky-200">Staged New</th>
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
                            <td className="py-2 px-3 text-sky-100 font-semibold align-top break-words bg-sky-500/10">
                              {row.nextVal}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 text-zinc-300">
                    No field-level differences were detected between the active submission and the staged payload.
                  </div>
                )}
              </div>
            </>
          )}

          {isAllowUnlockOnly && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-4 space-y-2 text-amber-100">
              <p className="font-bold text-sm text-white">
                No new quiz answers were submitted yet.
              </p>
              <p className="text-xs text-amber-100/90">
                The student clicked <strong>Resubmit</strong> from outside without editing their quiz first. Clicking{' '}
                <strong>Confirm &amp; Unlock Editing</strong> will:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-amber-100/90">
                <li>
                  Keep their current <strong>Rev #{request.revisionNumber}</strong> active for now (nothing is changed or deleted).
                </li>
                <li>
                  Send them a <strong>red notification inside College Decider</strong> telling them editing is unlocked.
                </li>
                <li>Let them update their quiz answers and click <strong>Resubmit My Quiz Answers</strong> once.</li>
              </ul>
            </div>
          )}

          {action === 'decline' && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/35 p-4 space-y-1.5 text-rose-100">
              <p className="font-bold text-sm text-white">
                Decline this student&apos;s resubmit request?
              </p>
              <p className="text-xs text-rose-100/90">
                Their current <strong>Rev #{request.revisionNumber}</strong> stays active
                {staged ? ' and the staged answers will be discarded.' : '.'} Any website PDF access paused by this resubmit request <strong>stays disabled</strong> until you manually re-grant it in Review &amp; Lock.
              </p>
            </div>
          )}

          {action === 'revoke' && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/35 p-4 space-y-1.5 text-rose-100">
              <p className="font-bold text-sm text-white">
                Close the resubmit unlock window?
              </p>
              <p className="text-xs text-rose-100/90">
                The student will no longer be able to directly replace <strong>Rev #{request.revisionNumber}</strong> until allowed again. Any website PDF access paused by this resubmit request <strong>stays disabled</strong> until you manually re-grant it in Review &amp; Lock.
              </p>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-3.5 border-t border-white/[0.1] bg-black/35 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.14] text-xs font-semibold text-zinc-200 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors ${confirmBtnClasses}`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
