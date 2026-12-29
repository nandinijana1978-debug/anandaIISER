/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminDeleteDeciderRecord,
  adminListDeciderRecords,
  adminMarkDeciderRecordSeen,
  reconstructSessionFromSlot,
  type DeciderRecordDoc,
} from './system3Storage';
import { decodeDeciderAnswersCode } from './system3Codec';
import { evaluateCollegeDecider } from './scoring';
import { buildDeciderReportModel } from './reportModel';
import { buildDeciderPdf } from './reportGenerator';
import { loadPremiumDeciderContent } from './storage';
import type { PremiumDeciderContent, DeciderSessionState } from './types';
import { DECIDER_PROGRAMS, TAG_LABELS } from './programs';

interface AdminSystem3DirectoryProps {
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

export function AdminSystem3Directory({ onNotify }: AdminSystem3DirectoryProps) {
  const [rows, setRows] = useState<DeciderRecordDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [content, setContent] = useState<PremiumDeciderContent | null>(null);

  // Modals
  const [inspectSlot, setInspectSlot] = useState<{
    record: DeciderRecordDoc;
    mode: 'be' | 'ae';
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DeciderRecordDoc | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [pdfGenerating, setPdfGenerating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, loadedContent] = await Promise.all([
        adminListDeciderRecords(100),
        loadPremiumDeciderContent().catch(() => null),
      ]);
      setRows(listRes.rows);
      setContent(loadedContent);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load System 3 records.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRows = rows.filter((row) => {
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    const name = (row.name || '').toLowerCase();
    const email = (row.email || '').toLowerCase();
    const uid = (row.userId || '').toLowerCase();
    const beCode = (row.be?.counsellingCode || '').toLowerCase();
    const aeCode = (row.ae?.counsellingCode || '').toLowerCase();
    return name.includes(q) || email.includes(q) || uid.includes(q) || beCode.includes(q) || aeCode.includes(q);
  });

  const handleOpenAnswers = async (record: DeciderRecordDoc, mode: 'be' | 'ae') => {
    if (!record.seen) {
      await adminMarkDeciderRecordSeen(record.userId);
      setRows((prev) => prev.map((r) => (r.userId === record.userId ? { ...r, seen: true } : r)));
    }
    setInspectSlot({ record, mode });
  };

  const handleDownloadPdf = async (record: DeciderRecordDoc, mode: 'be' | 'ae') => {
    const slot = mode === 'be' ? record.be : record.ae;
    if (!slot) return;
    setPdfGenerating(true);
    try {
      const session = reconstructSessionFromSlot(record.userId, slot, record.email);
      const evaluation = evaluateCollegeDecider({
        mode: session.mode,
        modeA: session.modeA,
        modeB: session.modeB,
        tagMatrix: content?.tagMatrix,
        customOrderIds: session.customOrderIds,
        customOrderRulesVersion: session.customOrderRulesVersion,
      });
      const { pdf, filename } = await buildDeciderPdf({
        session,
        evaluation,
        content,
      });
      pdf.save(filename);
      onNotify('PDF downloaded successfully.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF generation failed.', 'err');
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminDeleteDeciderRecord(deleteTarget.userId);
      setRows((prev) => prev.filter((r) => r.userId !== deleteTarget.userId));
      onNotify(`Permanently deleted System 3 record for ${deleteTarget.name || deleteTarget.userId}.`);
      setDeleteTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete record.', 'err');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base font-bold text-white">
              System 3 Student Records Directory
            </h3>
            <span className="text-xs bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 px-2.5 py-0.5 rounded-full font-mono">
              {rows.length} records · Default Engine
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            Storage-efficient compact records in <code>deciderRecords/&#123;uid&#125;</code> (one tiny document per student holding BE &amp; AE slots).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search name, email, code..."
              className="w-full rounded-lg bg-black/40 border border-white/[0.12] pl-8 pr-3 py-1.5 text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-white/[0.08] text-zinc-400 font-mono text-[11px]">
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Student Name &amp; Email</th>
              <th className="py-2.5 px-3">Mode(s)</th>
              <th className="py-2.5 px-3">Counselling Codes</th>
              <th className="py-2.5 px-3">Last Updated</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {filteredRows.length === 0 && !loading && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-zinc-500">
                  No System 3 student records found.
                </td>
              </tr>
            )}

            {filteredRows.map((row) => {
              const hasBe = Boolean(row.be);
              const hasAe = Boolean(row.ae);
              const modeLabel = hasBe && hasAe ? 'Both (BE + AE)' : hasBe ? 'Before Exam' : hasAe ? 'After Exam' : 'None';
              
              let updatedAtStr = 'Recent';
              if (row.updatedAt && typeof (row.updatedAt as { toDate?: () => Date }).toDate === 'function') {
                updatedAtStr = (row.updatedAt as { toDate: () => Date }).toDate().toLocaleString();
              }

              return (
                <tr
                  key={row.userId}
                  className={`hover:bg-white/[0.03] transition-colors ${
                    !row.seen ? 'bg-amber-950/15' : ''
                  }`}
                >
                  <td className="py-2.5 px-3">
                    {row.seen ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
                        Seen
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                        New
                      </span>
                    )}
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white">{row.name || 'Unnamed Aspirant'}</div>
                    <div className="text-[11px] text-zinc-400 font-mono">{row.email || row.userId}</div>
                  </td>

                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 text-[10.5px]">
                      {modeLabel}
                    </span>
                  </td>

                  <td className="py-2.5 px-3 font-mono text-zinc-300 space-y-0.5">
                    {row.be && <div>BE: <strong className="text-white">{row.be.counsellingCode}</strong></div>}
                    {row.ae && <div>AE: <strong className="text-white">{row.ae.counsellingCode}</strong></div>}
                  </td>

                  <td className="py-2.5 px-3 text-zinc-400 font-mono text-[11px]">
                    {updatedAtStr}
                  </td>

                  <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                    {hasBe && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleOpenAnswers(row, 'be')}
                          className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          View BE Answers
                        </button>
                        <button
                          type="button"
                          disabled={pdfGenerating}
                          onClick={() => void handleDownloadPdf(row, 'be')}
                          className="px-2.5 py-1 rounded bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          BE PDF
                        </button>
                      </>
                    )}
                    {hasAe && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleOpenAnswers(row, 'ae')}
                          className="px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          View AE Answers
                        </button>
                        <button
                          type="button"
                          disabled={pdfGenerating}
                          onClick={() => void handleDownloadPdf(row, 'ae')}
                          className="px-2.5 py-1 rounded bg-white hover:bg-zinc-200 text-zinc-950 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          AE PDF
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(row)}
                      className="px-2.5 py-1 rounded bg-red-950/70 hover:bg-red-600 text-red-200 hover:text-white border border-red-800/70 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* INSPECT ANSWERS MODAL */}
      {inspectSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#18181B] rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-white/[0.12] max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  Student Survey Answers ({inspectSlot.mode === 'be' ? 'Before Exam' : 'After Exam'})
                </h3>
                <p className="text-xs text-zinc-400 font-mono">
                  Student: {inspectSlot.record.name} · Code: {inspectSlot.mode === 'be' ? inspectSlot.record.be?.counsellingCode : inspectSlot.record.ae?.counsellingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectSlot(null)}
                className="text-zinc-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {(() => {
              const slot = inspectSlot.mode === 'be' ? inspectSlot.record.be : inspectSlot.record.ae;
              if (!slot) return null;
              const decoded = decodeDeciderAnswersCode(slot.answersCode);
              const v = slot.variableValues;

              return (
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl bg-black/40 border border-white/[0.08] p-3 space-y-1.5">
                    <div className="flex justify-between"><span className="text-zinc-450 text-zinc-400">Student Name:</span> <strong className="text-white">{v.studentName || '—'}</strong></div>
                    <div className="flex justify-between"><span className="text-zinc-400">Category:</span> <strong className="text-white">{v.category || 'General'}</strong></div>
                    <div className="flex justify-between"><span className="text-zinc-400">Home State:</span> <strong className="text-white">{v.homeState || '—'}</strong></div>
                    {inspectSlot.mode === 'ae' && (
                      <>
                        <div className="flex justify-between"><span className="text-zinc-400">Exam Marks:</span> <strong className="text-emerald-300">{v.marks !== null ? `${v.marks}/240` : '—'}</strong></div>
                        <div className="flex justify-between"><span className="text-zinc-400">CRL Rank:</span> <strong className="text-white">{v.crlRank || '—'}</strong></div>
                      </>
                    )}
                    {inspectSlot.mode === 'be' && (
                      <div className="flex justify-between"><span className="text-zinc-400">Expected Marks:</span> <strong className="text-sky-300">{v.expectedMarks !== null ? `${v.expectedMarks}/240` : '—'}</strong></div>
                    )}
                    <div className="flex justify-between"><span className="text-zinc-400">Class 12 Maths:</span> <strong className="text-white">{decoded.hasClass12Maths === 'yes' ? 'Yes' : 'No'}</strong></div>
                    <div className="flex justify-between"><span className="text-zinc-400">Primary Subject:</span> <strong className="text-white">{decoded.primarySubject || '—'}</strong></div>
                    <div className="flex justify-between"><span className="text-zinc-400">Career Goal:</span> <strong className="text-white">{decoded.careerGoal || '—'}</strong></div>
                    <div className="flex justify-between"><span className="text-zinc-400">B.Tech Branch:</span> <strong className="text-white">{decoded.btechBranch || '—'}</strong></div>
                  </div>

                  {v.notes && (
                    <div className="rounded-xl bg-black/40 border border-white/[0.08] p-3 space-y-1">
                      <span className="font-bold text-zinc-300 block">Student Notes / Questions:</span>
                      <p className="text-zinc-200 whitespace-pre-wrap">{v.notes}</p>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectSlot(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#18181B] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-red-800/70 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-950 border border-red-700/80 text-red-400 flex items-center justify-center font-black shrink-0">
                !
              </div>
              <div>
                <h3 className="text-base font-black text-white">
                  Confirm Permanent Deletion
                </h3>
                <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                  You are about to delete the System 3 record for <strong>{deleteTarget.name || deleteTarget.userId}</strong>. Only the System 3 record is deleted. User accounts and payment records are untouched.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
