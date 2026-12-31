import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Table2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  clonePredictorDataset,
  computePredictorDatasetDiff,
  createDefault2027Dataset,
  parseCsvIntoDataset,
  serializeTableToCsv,
  validateMarksRankPoints,
  validatePastRankToken,
  validatePredictorDataset,
  validateRangeToken,
  type PredictorTableDatasetKey,
  type RankPredictorDataset,
} from '../data/rankPredictorCsv';
import {
  SUPPORTED_PREDICTOR_CATEGORIES,
  type PastGeneralRecord,
  type SupportedPredictorCategory,
} from '../data/rankPredictorData';
import {
  adminRollbackRankPredictorConfig,
  adminSaveRankPredictorConfig,
  createDefault2027Record,
  loadRankPredictorConfig,
  RankPredictorVersionConflictError,
  type RankPredictorConfigRecord,
} from '../services/rankPredictorConfig';

interface AdminRankPredictorSectionProps {
  adminUid: string;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

const TABLE_TABS: {
  id: PredictorTableDatasetKey;
  label: string;
  shortDesc: string;
}[] = [
  {
    id: 'targetMarks',
    label: 'Target Marks',
    shortDesc: '13 programmes × 5 categories (0–240 marks ranges)',
  },
  {
    id: 'closingRank',
    label: 'Closing Ranks',
    shortDesc: '13 programmes × 5 categories (Overall CRL rank ranges, optional *)',
  },
  {
    id: 'pastGeneral',
    label: 'Past General',
    shortDesc: '2024 & 2025 category ranks + 2026 CRL & marks',
  },
  {
    id: 'marksRankPoints',
    label: 'Marks-to-Rank',
    shortDesc: 'Calibration curve points (marks falling -> rank rising)',
  },
];

function tableLabel(table: PredictorTableDatasetKey): string {
  return TABLE_TABS.find((t) => t.id === table)?.label ?? table;
}

function formatEndpointBottomText(marks: number, rank: number): string {
  if (marks === 74 && rank === 45108) {
    return 'Likely beyond rank 45,000';
  }
  return `Likely beyond rank ${rank.toLocaleString('en-IN')}`;
}

export function AdminRankPredictorSection({
  adminUid,
  onNotify,
}: AdminRankPredictorSectionProps) {
  const [loading, setLoading] = useState(true);
  const [loadNotice, setLoadNotice] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<RankPredictorConfigRecord>(() =>
    createDefault2027Record()
  );
  const [draft, setDraft] = useState<RankPredictorDataset>(() => createDefault2027Dataset());
  const [activeTable, setActiveTable] = useState<PredictorTableDatasetKey>('targetMarks');

  // Comma-separated editor state (collapsed by default)
  const [csvExpanded, setCsvExpanded] = useState(false);
  const [csvIncludeLabels, setCsvIncludeLabels] = useState(true);
  const [csvText, setCsvText] = useState(() =>
    serializeTableToCsv(createDefault2027Dataset(), 'targetMarks', true)
  );
  const [csvDirty, setCsvDirty] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{
    kind: 'ok' | 'err';
    msg: string;
    details?: string[];
  } | null>(null);
  const [copiedCsv, setCopiedCsv] = useState(false);

  // Validation, diff modal, rollback modal, conflict & save flags
  const [showValidationBanner, setShowValidationBanner] = useState(false);
  const [diffModalOpen, setDiffModalOpen] = useState(false);
  const [rollbackConfirmOpen, setRollbackConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [conflictState, setConflictState] = useState<{
    expectedVersion: number;
    actualVersion: number;
    latestRecord: RankPredictorConfigRecord;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setLoadNotice(null);
    setConflictState(null);
    try {
      const rec = await loadRankPredictorConfig();
      setSavedRecord(rec);
      const nextDraft = clonePredictorDataset(rec);
      setDraft(nextDraft);
      setCsvText(serializeTableToCsv(nextDraft, activeTable, csvIncludeLabels));
      setCsvDirty(false);
      setCsvFeedback(null);
      if (rec.source === 'default') {
        setLoadNotice(
          'No remote document published yet — showing the built-in 2027 predicted baseline.'
        );
      }
    } catch (err) {
      const fallback = createDefault2027Record();
      setSavedRecord(fallback);
      const nextDraft = createDefault2027Dataset();
      setDraft(nextDraft);
      setCsvText(serializeTableToCsv(nextDraft, activeTable, csvIncludeLabels));
      setCsvDirty(false);
      setLoadNotice(
        err instanceof Error
          ? `${err.message} — fell back to 2027 defaults.`
          : 'Failed to load remote config; fell back to 2027 defaults.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeTable, csvIncludeLabels]);

  useEffect(() => {
    void loadConfig();
    // Load once on mount; manual reload or save refreshes state cleanly
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep CSV text synced when switching table tabs or label format if user hasn't typed unsynced edits
  useEffect(() => {
    if (!csvDirty) {
      setCsvText(serializeTableToCsv(draft, activeTable, csvIncludeLabels));
    }
  }, [draft, activeTable, csvIncludeLabels, csvDirty]);

  const diffFromSaved = useMemo(
    () => computePredictorDatasetDiff(savedRecord, draft),
    [savedRecord, draft]
  );

  const diffFromDefault2027 = useMemo(() => {
    const def = createDefault2027Dataset();
    return computePredictorDatasetDiff(def, draft);
  }, [draft]);

  const validation = useMemo(() => validatePredictorDataset(draft), [draft]);

  const sortedPreviewCurve = useMemo(
    () => [...draft.marksRankPoints].sort((a, b) => b.marks - a.marks),
    [draft.marksRankPoints]
  );
  const topEndpoint = sortedPreviewCurve[0];
  const bottomEndpoint = sortedPreviewCurve[sortedPreviewCurve.length - 1];

  const changesByTable = useMemo(() => {
    const counts: Record<PredictorTableDatasetKey, number> = {
      targetMarks: 0,
      closingRank: 0,
      pastGeneral: 0,
      marksRankPoints: 0,
    };
    for (const item of diffFromSaved.items) {
      counts[item.table] += 1;
    }
    return counts;
  }, [diffFromSaved.items]);

  const rollbackDiff = useMemo(() => {
    if (!savedRecord.previousVersion) return null;
    return computePredictorDatasetDiff(savedRecord, savedRecord.previousVersion);
  }, [savedRecord]);

  const syncCsvToDraft = (nextDraft: RankPredictorDataset, table = activeTable, labels = csvIncludeLabels) => {
    setCsvText(serializeTableToCsv(nextDraft, table, labels));
    setCsvDirty(false);
    setCsvFeedback(null);
  };

  const handleSwitchTableTab = (nextTable: PredictorTableDatasetKey) => {
    setActiveTable(nextTable);
    setCsvText(serializeTableToCsv(draft, nextTable, csvIncludeLabels));
    setCsvDirty(false);
    setCsvFeedback(null);
  };

  const handleToggleCsvLabels = (includeLabels: boolean) => {
    setCsvIncludeLabels(includeLabels);
    setCsvText(serializeTableToCsv(draft, activeTable, includeLabels));
    setCsvDirty(false);
    setCsvFeedback(null);
  };

  const handleTargetOrClosingChange = (
    progIndex: number,
    table: 'targetMarks' | 'closingRank',
    category: SupportedPredictorCategory,
    value: string
  ) => {
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      next.programs[progIndex][table][category] = value;
      return next;
    });
    setCsvDirty(false);
  };

  const handlePastGeneralChange = (
    progIndex: number,
    field: keyof PastGeneralRecord,
    value: string
  ) => {
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      next.programs[progIndex].pastGeneral[field] = value;
      return next;
    });
    setCsvDirty(false);
  };

  const handleCurvePointChange = (
    pointIndex: number,
    field: 'marks' | 'rank',
    rawVal: string
  ) => {
    const clean = rawVal.replace(/,/g, '').trim();
    const parsed = clean === '' ? NaN : Number(clean);
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      next.marksRankPoints[pointIndex] = {
        ...next.marksRankPoints[pointIndex],
        [field]: Number.isFinite(parsed) ? parsed : 0,
      };
      return next;
    });
    setCsvDirty(false);
  };

  const handleAddCurvePoint = () => {
    if (draft.marksRankPoints.length >= 60) {
      onNotify('Maximum 60 calibration points allowed.', 'err');
      return;
    }
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      const sorted = [...next.marksRankPoints].sort((a, b) => b.marks - a.marks);
      const last = sorted[sorted.length - 1] ?? { marks: 74, rank: 45108 };
      const nextMarks = Math.max(0, Math.round((last.marks - 4) * 2) / 2);
      const nextRank = Math.min(500000, last.rank + 3000);
      next.marksRankPoints.push({ marks: nextMarks, rank: nextRank });
      return next;
    });
    setCsvDirty(false);
  };

  const handleRemoveCurvePoint = (pointIndex: number) => {
    if (draft.marksRankPoints.length <= 2) {
      onNotify('At least 2 calibration points are required.', 'err');
      return;
    }
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      next.marksRankPoints.splice(pointIndex, 1);
      return next;
    });
    setCsvDirty(false);
  };

  const handleSortCurvePointsDesc = () => {
    setDraft((prev) => {
      const next = clonePredictorDataset(prev);
      next.marksRankPoints.sort((a, b) => b.marks - a.marks);
      return next;
    });
    setCsvDirty(false);
  };

  const handleAdaptCsvToTable = () => {
    const result = parseCsvIntoDataset(csvText, activeTable, draft);
    if (!result.ok || !result.dataset) {
      setCsvFeedback({
        kind: 'err',
        msg: 'Could not adapt CSV into the table. Fix the lines below and try again.',
        details: result.errors.slice(0, 8),
      });
      onNotify(result.errors[0] || 'CSV parsing failed.', 'err');
      return;
    }

    setDraft(result.dataset);
    setCsvText(serializeTableToCsv(result.dataset, activeTable, csvIncludeLabels));
    setCsvDirty(false);
    setShowValidationBanner(false);
    const summaryMsg =
      result.updatedCellsCount === 0
        ? 'CSV parsed cleanly — values already match the current table.'
        : `Adapted ${result.updatedRowsCount} row(s) (${result.updatedCellsCount} cell(s)) into the ${tableLabel(
            activeTable
          )} table preview. Click "Review Diff & Save" to publish live.`;
    setCsvFeedback({
      kind: 'ok',
      msg: summaryMsg,
    });
    onNotify(`Adapted ${result.updatedCellsCount} cell(s) into ${tableLabel(activeTable)} preview.`);
  };

  const handleCopyCsv = async () => {
    try {
      await navigator.clipboard.writeText(csvText);
      setCopiedCsv(true);
      window.setTimeout(() => setCopiedCsv(false), 1800);
    } catch {
      onNotify('Unable to copy CSV text to clipboard.', 'err');
    }
  };

  const handleRevertToLastSaved = () => {
    const reverted = clonePredictorDataset(savedRecord);
    setDraft(reverted);
    syncCsvToDraft(reverted);
    setShowValidationBanner(false);
    setConflictState(null);
    onNotify('Reverted draft edits back to the last saved configuration.');
  };

  const handleResetToDefault2027 = () => {
    const def = createDefault2027Dataset();
    setDraft(def);
    syncCsvToDraft(def);
    setShowValidationBanner(false);
    onNotify(
      'Loaded Default 2027 Predicted Values into draft. Review diff and save to publish live.'
    );
  };

  const handleOpenSaveDiff = () => {
    if (csvDirty) {
      onNotify(
        'You have unadapted edits inside the Comma-Separated editor — click "Adapt with Table" first or reset the text box.',
        'err'
      );
      setCsvExpanded(true);
      return;
    }
    if (!validation.ok) {
      setShowValidationBanner(true);
      onNotify(validation.errors[0] || 'Fix validation errors before saving.', 'err');
      return;
    }
    setShowValidationBanner(false);
    setDiffModalOpen(true);
  };

  const handleConfirmSave = async () => {
    if (!validation.ok) {
      setShowValidationBanner(true);
      setDiffModalOpen(false);
      return;
    }
    setSaving(true);
    setConflictState(null);
    try {
      const saved = await adminSaveRankPredictorConfig({
        adminUid,
        draft,
        expectedVersion: savedRecord.version,
      });
      setSavedRecord(saved);
      const nextDraft = clonePredictorDataset(saved);
      setDraft(nextDraft);
      syncCsvToDraft(nextDraft);
      setDiffModalOpen(false);
      setLoadNotice(null);
      onNotify(
        `Saved Rank Predictor config v${saved.version} live (${saved.seasonLabel}). Public Rank Predictor updates immediately.`
      );
    } catch (err) {
      if (err instanceof RankPredictorVersionConflictError) {
        setConflictState({
          expectedVersion: err.expectedVersion,
          actualVersion: err.actualVersion,
          latestRecord: err.latestRecord,
        });
        setDiffModalOpen(false);
        onNotify(err.message, 'err');
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Failed to save Rank Predictor configuration.',
          'err'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAcceptLatestAfterConflict = () => {
    if (!conflictState) return;
    const latest = conflictState.latestRecord;
    setSavedRecord(latest);
    const nextDraft = clonePredictorDataset(latest);
    setDraft(nextDraft);
    syncCsvToDraft(nextDraft);
    setConflictState(null);
    setShowValidationBanner(false);
    onNotify(`Reloaded remote config v${latest.version}.`);
  };

  const handleConfirmRollback = async () => {
    if (!savedRecord.previousVersion) return;
    setRollingBack(true);
    setConflictState(null);
    try {
      const restored = await adminRollbackRankPredictorConfig({
        adminUid,
        currentRecord: savedRecord,
      });
      setSavedRecord(restored);
      const nextDraft = clonePredictorDataset(restored);
      setDraft(nextDraft);
      syncCsvToDraft(nextDraft);
      setRollbackConfirmOpen(false);
      onNotify(
        `Rolled back Rank Predictor config to previous snapshot (published as v${restored.version}).`
      );
    } catch (err) {
      if (err instanceof RankPredictorVersionConflictError) {
        setConflictState({
          expectedVersion: err.expectedVersion,
          actualVersion: err.actualVersion,
          latestRecord: err.latestRecord,
        });
        setRollbackConfirmOpen(false);
        onNotify(err.message, 'err');
      } else {
        onNotify(
          err instanceof Error ? err.message : 'Failed to roll back Rank Predictor config.',
          'err'
        );
      }
    } finally {
      setRollingBack(false);
    }
  };

  const canSave = diffFromSaved.totalChanges > 0 || savedRecord.version === 0;
  const curveErrors = useMemo(
    () => validateMarksRankPoints(draft.marksRankPoints),
    [draft.marksRankPoints]
  );

  return (
    <div className="space-y-4">
      {/* Main Header & Controls Card */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Table2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Rank Predictor Reference Tables &amp; CSV</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.12] font-mono text-[11px] text-zinc-200">
                {savedRecord.version > 0 ? `v${savedRecord.version} · Live` : 'Default 2027 Baseline'}
              </span>
              {diffFromSaved.totalChanges > 0 && (
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[11px] font-semibold text-amber-200">
                  {diffFromSaved.totalChanges} unsaved change{diffFromSaved.totalChanges === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-3xl">
              Edit reference cutoffs, closing ranks, past-year ranks, and the marks-to-rank curve each admission year without modifying code. Public Rank Predictor and unsubmitted previews update immediately on save; fixed and already-submitted College Decider reports keep their stored values unchanged.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 rounded-xl bg-black/40 border border-white/[0.12] px-2.5 py-1.5">
              <label htmlFor="rp-season-label" className="text-[11px] font-mono text-zinc-400 whitespace-nowrap">
                Exam Year:
              </label>
              <input
                id="rp-season-label"
                type="text"
                maxLength={32}
                value={draft.seasonLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...clonePredictorDataset(prev),
                    seasonLabel: e.target.value,
                  }))
                }
                className="w-20 bg-transparent text-xs font-bold text-white focus:outline-none tabular-nums"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadConfig()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.1] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Reload Remote</span>
            </button>
          </div>
        </div>

        {/* Recovery & Publish Toolbar */}
        <div className="pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={diffFromSaved.totalChanges === 0 || saving || rollingBack}
              onClick={handleRevertToLastSaved}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.1] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Revert to Last Saved</span>
            </button>

            <button
              type="button"
              disabled={diffFromDefault2027.totalChanges === 0 || saving || rollingBack}
              onClick={handleResetToDefault2027}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default 2027 Predicted Values</span>
            </button>

            {savedRecord.previousVersion && (
              <button
                type="button"
                disabled={saving || rollingBack}
                onClick={() => setRollbackConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-400/35 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" />
                <span>
                  Rollback to Previous (v{savedRecord.previousVersion.version})
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={!canSave || saving || rollingBack || loading}
            onClick={handleOpenSaveDiff}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? 'Publishing…'
                : diffFromSaved.totalChanges > 0
                  ? `Review Diff & Save (${diffFromSaved.totalChanges})`
                  : savedRecord.version === 0
                    ? 'Review & Publish Baseline'
                    : 'No Changes to Save'}
            </span>
          </button>
        </div>

        {/* Notices / Conflict / Validation Errors */}
        {loadNotice && (
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] px-3.5 py-2.5 text-xs text-zinc-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-zinc-400 shrink-0" />
            <span>{loadNotice}</span>
          </div>
        )}

        {conflictState && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/15 border border-red-400/40 p-3.5 text-xs text-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="font-bold text-red-200">
                Save Blocked — Concurrent Edit Conflict (Expected v{conflictState.expectedVersion}, Live is v{conflictState.actualVersion})
              </p>
              <p className="text-red-200/85">
                Another administrator published a newer configuration while you were editing. Reload the latest version so changes are not overwritten.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAcceptLatestAfterConflict}
              className="px-3.5 py-2 rounded-lg bg-white text-zinc-950 font-bold text-xs hover:bg-zinc-200 cursor-pointer shrink-0 whitespace-nowrap"
            >
              Load Latest v{conflictState.actualVersion}
            </button>
          </div>
        )}

        {showValidationBanner && !validation.ok && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/15 border border-red-400/40 p-3.5 space-y-1.5 text-xs text-red-100"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-red-200 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Cannot save — {validation.errors.length} validation issue(s) found</span>
              </p>
              <button
                type="button"
                onClick={() => setShowValidationBanner(false)}
                className="text-red-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11.5px] text-red-200/90 max-h-40 overflow-y-auto">
              {validation.errors.slice(0, 12).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
              {validation.errors.length > 12 && (
                <li>…and {validation.errors.length - 12} more error(s).</li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* Dataset Switcher Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABLE_TABS.map((t) => {
          const active = activeTable === t.id;
          const count = changesByTable[t.id];
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSwitchTableTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                active
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-[#111114] text-zinc-300 border-white/[0.12] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <span>{t.label}</span>
              {count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                    active ? 'bg-amber-500 text-zinc-950' : 'bg-amber-500/25 text-amber-200'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Editable Table Card */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              {TABLE_TABS.find((t) => t.id === activeTable)?.label}
            </h3>
            <p className="text-[11.5px] text-zinc-400">
              {TABLE_TABS.find((t) => t.id === activeTable)?.shortDesc}
            </p>
          </div>
          {activeTable === 'marksRankPoints' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSortCurvePointsDesc}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
              >
                Sort Marks High → Low
              </button>
              <button
                type="button"
                onClick={handleAddCurvePoint}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Point</span>
              </button>
            </div>
          )}
        </div>

        {/* TARGET MARKS OR CLOSING RANK TABLE (13 × 5) */}
        {(activeTable === 'targetMarks' || activeTable === 'closingRank') && (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[780px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.12] text-left text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  <th className="py-2 pr-2 w-10">#</th>
                  <th className="py-2 pr-3 min-w-[210px]">Programme</th>
                  {SUPPORTED_PREDICTOR_CATEGORIES.map((cat) => (
                    <th key={cat} className="py-2 px-1.5 min-w-[110px]">
                      {cat}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {draft.programs.map((prog, pIdx) => {
                  const savedProg = savedRecord.programs[pIdx];
                  return (
                    <tr key={prog.id} className="hover:bg-white/[0.02]">
                      <td className="py-2 pr-2 font-mono text-zinc-500 tabular-nums">
                        {prog.id}
                      </td>
                      <td className="py-2 pr-3 font-medium text-zinc-200">
                        <div>{prog.name}</div>
                        <div className="text-[10px] text-zinc-500">{prog.degreeType}</div>
                      </td>
                      {SUPPORTED_PREDICTOR_CATEGORIES.map((cat) => {
                        const val =
                          activeTable === 'targetMarks'
                            ? prog.targetMarks[cat]
                            : prog.closingRank[cat];
                        const savedVal =
                          activeTable === 'targetMarks'
                            ? savedProg?.targetMarks[cat]
                            : savedProg?.closingRank[cat];
                        const isModified = val !== savedVal;
                        const cellCheck = validateRangeToken(val, {
                          minAllowed: activeTable === 'targetMarks' ? 0 : 1,
                          maxAllowed: activeTable === 'targetMarks' ? 240 : 500000,
                          allowAsterisk: activeTable === 'closingRank',
                        });

                        return (
                          <td key={cat} className="py-1.5 px-1.5">
                            <input
                              type="text"
                              aria-label={`${prog.name} ${cat} ${activeTable}`}
                              value={val}
                              onChange={(e) =>
                                handleTargetOrClosingChange(pIdx, activeTable, cat, e.target.value)
                              }
                              className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-xs tabular-nums text-white bg-black/50 border focus:outline-none ${
                                !cellCheck.ok
                                  ? 'border-red-400 bg-red-500/10'
                                  : isModified
                                    ? 'border-amber-400/70 bg-amber-500/10'
                                    : 'border-white/[0.12] focus:border-white/50'
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAST GENERAL TABLE (13 × 4) */}
        {activeTable === 'pastGeneral' && (
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[740px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.12] text-left text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  <th className="py-2 pr-2 w-10">#</th>
                  <th className="py-2 pr-3 min-w-[220px]">Programme</th>
                  <th className="py-2 px-1.5">2024 Cat. Rank</th>
                  <th className="py-2 px-1.5">2025 Cat. Rank</th>
                  <th className="py-2 px-1.5">2026 Overall CRL</th>
                  <th className="py-2 px-1.5">2026 Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {draft.programs.map((prog, pIdx) => {
                  const savedPast = savedRecord.programs[pIdx]?.pastGeneral;
                  const fields: {
                    key: keyof PastGeneralRecord;
                    label: string;
                    isMarksRange: boolean;
                  }[] = [
                    { key: 'rank2024', label: '2024 Category Rank', isMarksRange: false },
                    { key: 'rank2025', label: '2025 Category Rank', isMarksRange: false },
                    { key: 'rank2026', label: '2026 Overall CRL', isMarksRange: false },
                    { key: 'marks2026', label: '2026 Marks', isMarksRange: true },
                  ];

                  return (
                    <tr key={prog.id} className="hover:bg-white/[0.02]">
                      <td className="py-2 pr-2 font-mono text-zinc-500 tabular-nums">{prog.id}</td>
                      <td className="py-2 pr-3 font-medium text-zinc-200">{prog.name}</td>
                      {fields.map((f) => {
                        const val = prog.pastGeneral[f.key];
                        const isModified = val !== savedPast?.[f.key];
                        const check = f.isMarksRange
                          ? validateRangeToken(val, {
                              minAllowed: 0,
                              maxAllowed: 240,
                              allowAsterisk: false,
                              allowDash: true,
                            })
                          : validatePastRankToken(val);

                        return (
                          <td key={f.key} className="py-1.5 px-1.5">
                            <input
                              type="text"
                              aria-label={`${prog.name} ${f.label}`}
                              value={val}
                              onChange={(e) =>
                                handlePastGeneralChange(pIdx, f.key, e.target.value)
                              }
                              className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-xs tabular-nums text-white bg-black/50 border focus:outline-none ${
                                !check.ok
                                  ? 'border-red-400 bg-red-500/10'
                                  : isModified
                                    ? 'border-amber-400/70 bg-amber-500/10'
                                    : 'border-white/[0.12] focus:border-white/50'
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* MARKS-TO-RANK CALIBRATION CURVE */}
        {activeTable === 'marksRankPoints' && (
          <div className="space-y-3">
            {topEndpoint && bottomEndpoint && (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.09] px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-zinc-400">Top Endpoint (&gt; {topEndpoint.marks} marks): </span>
                  <strong className="text-emerald-300 font-mono">
                    Likely better than rank {topEndpoint.rank.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span className="text-zinc-400">Bottom Endpoint (&lt; {bottomEndpoint.marks} marks): </span>
                  <strong className="text-amber-300 font-mono">
                    {formatEndpointBottomText(bottomEndpoint.marks, bottomEndpoint.rank)}
                  </strong>
                </div>
              </div>
            )}

            {curveErrors.length > 0 && (
              <div className="rounded-xl bg-red-500/15 border border-red-400/35 px-3.5 py-2.5 text-xs text-red-200 space-y-0.5">
                {curveErrors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            )}

            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full min-w-[460px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/[0.12] text-left text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    <th className="py-2 pr-2 w-12">Point</th>
                    <th className="py-2 px-2">Marks (0–240)</th>
                    <th className="py-2 px-2">Approx. Overall CRL</th>
                    <th className="py-2 pl-2 text-right w-20">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {draft.marksRankPoints.map((pt, idx) => {
                    const savedPt = savedRecord.marksRankPoints[idx];
                    const marksChanged = !savedPt || savedPt.marks !== pt.marks;
                    const rankChanged = !savedPt || savedPt.rank !== pt.rank;
                    return (
                      <tr key={idx} className="hover:bg-white/[0.02]">
                        <td className="py-1.5 pr-2 font-mono text-zinc-500 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={240}
                            aria-label={`Calibration point ${idx + 1} marks`}
                            value={pt.marks}
                            onChange={(e) => handleCurvePointChange(idx, 'marks', e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-xs tabular-nums text-white bg-black/50 border focus:outline-none ${
                              marksChanged
                                ? 'border-amber-400/70 bg-amber-500/10'
                                : 'border-white/[0.12] focus:border-white/50'
                            }`}
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            step="1"
                            min={1}
                            max={500000}
                            aria-label={`Calibration point ${idx + 1} rank`}
                            value={pt.rank}
                            onChange={(e) => handleCurvePointChange(idx, 'rank', e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-lg font-mono text-xs tabular-nums text-white bg-black/50 border focus:outline-none ${
                              rankChanged
                                ? 'border-amber-400/70 bg-amber-500/10'
                                : 'border-white/[0.12] focus:border-white/50'
                            }`}
                          />
                        </td>
                        <td className="py-1.5 pl-2 text-right">
                          <button
                            type="button"
                            disabled={draft.marksRankPoints.length <= 2}
                            onClick={() => handleRemoveCurvePoint(idx)}
                            className="p-1.5 rounded-lg text-red-300 hover:bg-red-500/15 disabled:opacity-35 cursor-pointer"
                            aria-label={`Remove calibration point ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Collapsed Comma-Separated Form Disclosure */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] overflow-hidden">
        <button
          type="button"
          aria-expanded={csvExpanded}
          onClick={() => setCsvExpanded((prev) => !prev)}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="font-display text-sm font-bold text-white block">
                Comma-Separated Form — {tableLabel(activeTable)}
              </span>
              <span className="text-[11px] text-zinc-400 block truncate">
                Paste numbers-only rows or labeled CSV (handles quotes, tabs, en-dashes &amp; commas like 45,108), then click Adapt with Table.
              </span>
            </div>
          </div>
          <span className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center text-zinc-200 shrink-0">
            {csvExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {csvExpanded && (
          <div className="border-t border-white/[0.08] p-4 sm:p-5 space-y-3 bg-black/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-black/50 border border-white/[0.12] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleToggleCsvLabels(true)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    csvIncludeLabels
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Full Labeled CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleCsvLabels(false)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    !csvIncludeLabels
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Numbers Only (Paste Grid)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => syncCsvToDraft(draft)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync from Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCsv()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
                >
                  {copiedCsv ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCsv ? 'Copied' : 'Copy CSV'}</span>
                </button>
              </div>
            </div>

            <textarea
              rows={14}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setCsvDirty(true);
                setCsvFeedback(null);
              }}
              spellCheck={false}
              aria-label={`Comma-separated editor for ${tableLabel(activeTable)}`}
              className="w-full rounded-xl bg-[#09090B] border border-white/[0.14] p-3.5 font-mono text-xs text-zinc-100 leading-relaxed focus:outline-none focus:border-sky-400/70"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-zinc-400">
                Supports pasting just numbers (preserving fixed rows &amp; columns) or full labeled CSV/TSV exported from Excel/Sheets.
              </p>
              <button
                type="button"
                onClick={handleAdaptCsvToTable}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-400 text-zinc-950 text-xs font-bold hover:bg-sky-300 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Adapt with Table</span>
              </button>
            </div>

            {csvFeedback && (
              <div
                role={csvFeedback.kind === 'err' ? 'alert' : 'status'}
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  csvFeedback.kind === 'err'
                    ? 'bg-red-500/15 border-red-400/40 text-red-100'
                    : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                }`}
              >
                <p className="font-semibold">{csvFeedback.msg}</p>
                {csvFeedback.details && csvFeedback.details.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-red-200">
                    {csvFeedback.details.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pre-Save Diff Preview Modal */}
      {diffModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rp-diff-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-3xl w-full rounded-2xl bg-[#111114] border border-white/[0.14] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-white/[0.1] flex items-center justify-between gap-3">
              <div>
                <h3 id="rp-diff-title" className="font-display text-base sm:text-lg font-bold text-white">
                  Review Changes Before Publishing Live
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Publishing v{savedRecord.version + 1} updates Rank Predictor immediately; previous snapshot is kept for 1-click rollback.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDiffModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Close diff preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              {diffFromSaved.seasonLabelChanged && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-200">Exam Year / Season Label</span>
                  <div className="font-mono flex items-center gap-2">
                    <span className="text-zinc-400">{diffFromSaved.seasonBefore}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                    <span className="text-emerald-300 font-bold">{diffFromSaved.seasonAfter}</span>
                  </div>
                </div>
              )}

              {diffFromSaved.items.length === 0 && !diffFromSaved.seasonLabelChanged ? (
                <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-4 text-zinc-300">
                  No cell changes from currently loaded values — publishing will initialize the Firestore document at v1 with the 2027 predicted baseline.
                </div>
              ) : (
                <div className="rounded-xl border border-white/[0.1] overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-white/[0.04] border-b border-white/[0.08] text-left text-[11px] font-mono uppercase text-zinc-400">
                        <th className="py-2 px-3">Table</th>
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Column</th>
                        <th className="py-2 px-3">Before</th>
                        <th className="py-2 px-3">After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {diffFromSaved.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 text-zinc-400 whitespace-nowrap">
                            {tableLabel(item.table)}
                          </td>
                          <td className="py-2 px-3 text-zinc-200 font-medium">
                            {item.rowLabel}
                          </td>
                          <td className="py-2 px-3 text-zinc-300 whitespace-nowrap">
                            {item.columnLabel}
                          </td>
                          <td className="py-2 px-3 font-mono text-red-300/90 tabular-nums whitespace-nowrap">
                            {item.before}
                          </td>
                          <td className="py-2 px-3 font-mono text-emerald-300 font-semibold tabular-nums whitespace-nowrap">
                            {item.after}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/[0.1] bg-black/30 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDiffModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmSave()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-bold hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Publishing…' : 'Confirm & Publish Live'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rollback Confirmation Modal */}
      {rollbackConfirmOpen && savedRecord.previousVersion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rp-rollback-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-2xl bg-[#111114] border border-white/[0.14] shadow-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 id="rp-rollback-title" className="font-display text-base font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-sky-400" />
                <span>Rollback to Previous Published Version</span>
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This restores the stored snapshot from{' '}
                <strong className="text-zinc-200">
                  v{savedRecord.previousVersion.version} ({savedRecord.previousVersion.seasonLabel})
                </strong>{' '}
                and publishes it live as v{savedRecord.version + 1} ({rollbackDiff?.totalChanges ?? 0} difference(s)).
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={rollingBack}
                onClick={() => setRollbackConfirmOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rollingBack}
                onClick={() => void handleConfirmRollback()}
                className="px-4 py-2 rounded-xl bg-sky-400 text-zinc-950 text-xs font-bold hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
              >
                {rollingBack ? 'Rolling Back…' : 'Confirm Rollback'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
