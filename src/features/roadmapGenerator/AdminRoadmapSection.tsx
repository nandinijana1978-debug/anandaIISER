/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useMemo } from 'react';
import { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore';
import {
  adminDeleteRoadmaps,
  adminListRoadmaps,
  adminMarkRoadmapSeen,
  loadRoadmapConfig,
  saveRoadmapConfig,
} from './storage';
import {
  RoadmapFeatureConfig,
  StudentRoadmapRecord,
} from './types';
import { DEFAULT_ROADMAP_FEATURE_CONFIG } from './syllabusContent';
import {
  generateRoadmap,
  hydrateQuizAnswers,
} from './engine';
import { RoadmapA4Sheet } from './RoadmapA4Sheet';
import { downloadRoadmapPdf } from './roadmapPdfGenerator';

interface AdminRoadmapSectionProps {
  adminEmail: string;
  onNotify?: (msg: string, type: 'ok' | 'err') => void;
}

export const AdminRoadmapSection: React.FC<AdminRoadmapSectionProps> = ({
  adminEmail,
  onNotify,
}) => {
  const [config, setConfig] = useState<RoadmapFeatureConfig>(DEFAULT_ROADMAP_FEATURE_CONFIG);
  const [configLoading, setConfigLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);

  // Student list pagination
  const [records, setRecords] = useState<StudentRoadmapRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  // Inspection modals & deletion confirmation state
  const [inspectAnswersRecord, setInspectAnswersRecord] = useState<StudentRoadmapRecord | null>(null);
  const [inspectSheetRecord, setInspectSheetRecord] = useState<StudentRoadmapRecord | null>(null);
  const [datesPanelOpen, setDatesPanelOpen] = useState(false);

  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [pendingDeleteTargets, setPendingDeleteTargets] = useState<StudentRoadmapRecord[]>([]);
  const [deletingSaving, setDeletingSaving] = useState(false);
  const [adminPdfGenerating, setAdminPdfGenerating] = useState(false);

  // Load config on mount
  const refreshConfig = async () => {
    setConfigLoading(true);
    const loaded = await loadRoadmapConfig();
    setConfig(loaded);
    setConfigLoading(false);
  };

  useEffect(() => {
    refreshConfig();
    loadStudentRoadmaps(true);
  }, []);

  const loadStudentRoadmaps = async (isFirstPage = false) => {
    setRecordsLoading(true);
    const result = await adminListRoadmaps(25, isFirstPage ? null : lastDoc);
    setRecords(result.records);
    setLastDoc(result.lastDoc);
    setHasMore(result.hasMore);
    setSelectedUids([]);
    if (isFirstPage) {
      setPageNumber(1);
    }
    setRecordsLoading(false);
  };

  const toggleRowSelection = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const allCurrentSelected =
    records.length > 0 && records.every((rec) => selectedUids.includes(rec.uid));

  const toggleSelectAllOnPage = () => {
    if (allCurrentSelected) {
      setSelectedUids([]);
    } else {
      setSelectedUids(records.map((rec) => rec.uid));
    }
  };

  const handleRequestDeleteRow = (record: StudentRoadmapRecord) => {
    setPendingDeleteTargets([record]);
  };

  const handleRequestDeleteSelected = () => {
    const targets = records.filter((rec) => selectedUids.includes(rec.uid));
    if (targets.length === 0) return;
    setPendingDeleteTargets(targets);
  };

  const handleConfirmDeleteAndSave = async () => {
    if (pendingDeleteTargets.length === 0 || deletingSaving) return;
    setDeletingSaving(true);
    const uidsToDelete = pendingDeleteTargets.map((r) => r.uid);
    const res = await adminDeleteRoadmaps(uidsToDelete);
    setDeletingSaving(false);

    if (res.deleted.length > 0) {
      const deletedSet = new Set(res.deleted);
      setRecords((prev) => prev.filter((r) => !deletedSet.has(r.uid)));
      setSelectedUids((prev) => prev.filter((id) => !deletedSet.has(id)));
      if (inspectAnswersRecord && deletedSet.has(inspectAnswersRecord.uid)) {
        setInspectAnswersRecord(null);
      }
      if (inspectSheetRecord && deletedSet.has(inspectSheetRecord.uid)) {
        setInspectSheetRecord(null);
      }
    }

    setPendingDeleteTargets([]);

    if (res.ok) {
      onNotify?.(
        `Deleted ${res.deleted.length} student roadmap ${
          res.deleted.length === 1 ? 'entry' : 'entries'
        } and saved changes.`,
        'ok'
      );
    } else {
      onNotify?.(
        res.error ||
          `Deleted ${res.deleted.length} entries; ${res.failed.length} failed to delete.`,
        'err'
      );
    }
  };

  const handleToggleFeature = async (enabled: boolean) => {
    const nextConfig: RoadmapFeatureConfig = {
      ...config,
      enabled,
    };
    setConfig(nextConfig);
    setConfigSaving(true);
    const res = await saveRoadmapConfig(nextConfig, adminEmail);
    setConfigSaving(false);
    if (res.ok) {
      onNotify?.(`Roadmap navigation switch set to ${enabled ? 'ENABLED' : 'DISABLED'}.`, 'ok');
    } else {
      onNotify?.(res.error || 'Failed to update feature switch.', 'err');
      // Revert local state
      setConfig((prev) => ({ ...prev, enabled: !enabled }));
    }
  };

  const handleSaveDatesAndSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfigSaving(true);
    const res = await saveRoadmapConfig(config, adminEmail);
    setConfigSaving(false);
    if (res.ok) {
      onNotify?.('Roadmap exam dates and config saved successfully.', 'ok');
    } else {
      onNotify?.(res.error || 'Failed to save config.', 'err');
    }
  };

  const handleOpenSheetModal = async (record: StudentRoadmapRecord) => {
    setInspectSheetRecord(record);
    if (!record.seen) {
      // Mark seen in Firestore
      await adminMarkRoadmapSeen(record.uid);
      // Update local record
      setRecords((prev) =>
        prev.map((r) => (r.uid === record.uid ? { ...r, seen: true } : r))
      );
    }
  };

  // Human-readable interpretation of answers code + extended v2 payload
  const parsedAnswersInfo = useMemo(() => {
    if (!inspectAnswersRecord || !inspectAnswersRecord.a) return null;
    const p = hydrateQuizAnswers(inspectAnswersRecord.a, inspectAnswersRecord.p);

    const trackName =
      p.examTrack === 1
        ? 'IAT Only'
        : p.examTrack === 2
        ? 'IAT + JEE Main'
        : p.examTrack === 3
        ? 'IAT + JEE Main + JEE Advanced'
        : 'IAT + NEET (Legacy)';

    const subNameMap = {
      physics: 'Physics',
      chemistry: 'Chemistry',
      maths: 'Mathematics',
      biology: 'Biology',
    } as const;
    const weakList =
      p.weakSubjects && p.weakSubjects.length > 0
        ? p.weakSubjects.map((s) => subNameMap[s]).join(', ')
        : 'None / Fairly Even';

    const formatMap = {
      'two-per-day': '2 Subjects / Day',
      'two-plus-recall': '2 Main + 1 Recall Block',
      'all-four': 'All 4 Subjects Daily',
    } as const;

    const struggleMap = {
      1: 'Conceptual Clarity',
      2: 'Speed & Time',
      3: 'Accuracy / Silly Mistakes',
      4: 'Consistency',
    };

    const rows = [
      { label: 'Exam Track', val: trackName },
      { label: 'Plan Length', val: `${p.planLengthMonths} Months` },
      { label: 'Student Status', val: p.studentStatus === 1 ? 'Class 12' : 'Dropper' },
      { label: 'Stream Studied', val: p.subjectsStudied === 1 ? 'PCM' : p.subjectsStudied === 2 ? 'PCB' : 'PCMB' },
      { label: 'Weak Subject(s)', val: weakList },
      {
        label: 'Current → Target Daily',
        val: `${p.currentDailyHours ?? 5}h → ${(p.targetDailyHours ?? 10) === 11 ? '11h (Intensive)' : `${p.targetDailyHours ?? 10}h / day`}`,
      },
      { label: 'Study Days / Week', val: `${p.studyDaysPerWeek ?? 6} days/wk` },
      { label: 'Preferred Daily Format', val: formatMap[p.preferredFormat ?? 'two-per-day'] },
      { label: 'Mock Experience', val: p.mockExperience === 1 ? 'None (0)' : p.mockExperience === 2 ? 'A few (1–5)' : 'Regular (6+)' },
      { label: 'Main Struggle', val: struggleMap[p.biggestStruggle] },
      { label: 'Weekly Rest / Buffer', val: p.restDay === 1 ? 'None' : p.restDay === 2 ? 'Sunday' : 'Saturday' },
    ];

    if (p.boardExamStart && p.boardExamEnd) {
      rows.push({ label: 'Board Exam Window', val: `${p.boardExamStart} to ${p.boardExamEnd}` });
    }
    if (p.customExamDates?.iatDate) {
      rows.push({ label: 'Custom IAT Date', val: p.customExamDates.iatDate });
    }
    return rows;
  }, [inspectAnswersRecord]);

  const seasonLabel = (config.seasonLabel || '2027').trim() || '2027';

  // Generated model for inspecting sheet
  const inspectSheetModel = useMemo(() => {
    if (!inspectSheetRecord || !inspectSheetRecord.a) return null;
    return generateRoadmap(
      inspectSheetRecord.v || 1,
      inspectSheetRecord.a,
      inspectSheetRecord.d || `${seasonLabel}-01-05`,
      config,
      inspectSheetRecord.p,
      inspectSheetRecord.refId
    );
  }, [inspectSheetRecord, config, seasonLabel]);

  return (
    <div className="space-y-6 text-zinc-100 font-sans">
      {/* =================================================================== */}
      {/* 1. MASTER FEATURE TOGGLE CARD */}
      {/* =================================================================== */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded">
                Navigation &amp; Access Control
              </span>
              <span className="text-xs text-zinc-500 font-mono">
                config/roadmapFeature
              </span>
            </div>
            <h3 className="text-lg font-black text-white mt-1">
              Personalized Roadmap Generator
            </h3>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              When <strong>OFF</strong>, roadmap entry cards in Rank Predictor / College Decider and the direct route are hidden from students (showing &quot;Not available yet&quot;). Admin preview remains active. When <strong>ON</strong>, all verified students can access the questionnaire.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-semibold text-zinc-300">
              {config.enabled ? 'Enabled' : 'Disabled'}
            </span>
            <button
              type="button"
              disabled={configLoading || configSaving}
              onClick={() => handleToggleFeature(!config.enabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                config.enabled ? 'bg-emerald-500' : 'bg-zinc-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  config.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div>
            Last updated by: <strong className="text-zinc-200">{config.updatedBy || 'System Default'}</strong>
            {config.updatedAt && (
              <span className="ml-2 text-zinc-500">
                ({new Date(config.updatedAt).toLocaleString()})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDatesPanelOpen(!datesPanelOpen)}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition-colors"
          >
            {datesPanelOpen ? '▲ Close Dates & Syllabus Settings' : '▼ Edit Exam Dates & Syllabus Flags'}
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 2. EXAM DATES & CONTENT VERSION SETTINGS */}
      {/* =================================================================== */}
      {datesPanelOpen && (
        <form
          onSubmit={handleSaveDatesAndSettings}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">
              Seasonal Exam Dates &amp; Official Notes Editor
            </h4>
            <span className="text-xs text-zinc-500">
              Live updates for all future generated plans
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Season Year */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                Admission Season / Cycle Year
              </label>
              <input
                type="text"
                maxLength={8}
                value={config.seasonLabel}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    seasonLabel: e.target.value.replace(/[^0-9A-Za-z-]/g, ''),
                  }))
                }
                placeholder="e.g. 2027 or 2028"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100 font-mono"
              />
              <span className="text-[11px] text-zinc-500 mt-1 block">
                Updates roadmap titles, PDF headers, and the RG-NSI-&lt;YY&gt; reference prefix automatically.
              </span>
            </div>

            {/* Mock Sprint Days */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                IAT Mock Sprint Window (Days Before IAT)
              </label>
              <input
                type="number"
                min={7}
                max={45}
                value={config.examDates.mockSprintDays ?? 21}
                onChange={(e) => {
                  const val = Math.max(7, Math.min(45, Number(e.target.value) || 21));
                  setConfig((prev) => ({
                    ...prev,
                    examDates: { ...prev.examDates, mockSprintDays: val },
                  }));
                }}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100 font-mono"
              />
              <span className="text-[11px] text-zinc-500 mt-1 block">
                Controls the final Mock Sprint timeline band and chapter plan mock rows (7–45 days).
              </span>
            </div>

            {/* Default Class 12 Board Exam Window */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block font-bold text-zinc-300">
                  Default Class 12 Board Exam Window (Optional)
                </label>
                {(config.examDates.defaultBoardStart || config.examDates.defaultBoardEnd) && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        examDates: {
                          ...prev.examDates,
                          defaultBoardStart: '',
                          defaultBoardEnd: '',
                        },
                      }))
                    }
                    className="text-[11px] text-zinc-400 hover:text-white underline cursor-pointer"
                  >
                    Clear Default Boards
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="date"
                  value={config.examDates.defaultBoardStart || ''}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, defaultBoardStart: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
                <input
                  type="date"
                  value={config.examDates.defaultBoardEnd || ''}
                  min={config.examDates.defaultBoardStart || undefined}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, defaultBoardEnd: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
              </div>
              <span className="text-[11px] text-zinc-500 mt-1 block">
                Synced automatically for Class 12 students unless they enter custom board dates.
              </span>
            </div>

            {/* IAT Exam */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                IAT {seasonLabel} Exam Date (YYYY-MM-DD)
              </label>
              <input
                type="date"
                value={config.examDates.iatDate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    examDates: { ...prev.examDates, iatDate: e.target.value },
                  }))
                }
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
              />
              <label className="mt-2 flex items-center gap-2 cursor-pointer text-zinc-400">
                <input
                  type="checkbox"
                  checked={config.examDates.iatSyllabusPending}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, iatSyllabusPending: e.target.checked },
                    }))
                  }
                  className="rounded bg-zinc-800 border-zinc-700"
                />
                <span>IAT {seasonLabel} Official Syllabus Pending Notification</span>
              </label>
            </div>

            {/* Content Version Label */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                Content Version Label
              </label>
              <input
                type="text"
                value={config.contentVersionLabel}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, contentVersionLabel: e.target.value }))
                }
                placeholder="e.g. Content v2 · Updated Dec 2026"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
              />
              <span className="text-[11px] text-zinc-500 mt-1 block">
                Printed on the A4 &amp; PDF footer.
              </span>
            </div>

            {/* JEE Main S1 */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                JEE Main {seasonLabel} Session 1 (Start &amp; End)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={config.examDates.jeeMainS1Start}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeMainS1Start: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
                <input
                  type="date"
                  value={config.examDates.jeeMainS1End}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeMainS1End: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
              </div>
            </div>

            {/* JEE Main S2 */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                JEE Main {seasonLabel} Session 2 (Start &amp; End)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={config.examDates.jeeMainS2Start}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeMainS2Start: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
                <input
                  type="date"
                  value={config.examDates.jeeMainS2End}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeMainS2End: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
              </div>
            </div>

            {/* JEE Advanced */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                JEE Advanced {seasonLabel} Date &amp; Organizer
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={config.examDates.jeeAdvDate}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeAdvDate: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
                <input
                  type="text"
                  value={config.examDates.jeeAdvOrganizer}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, jeeAdvOrganizer: e.target.value },
                    }))
                  }
                  placeholder="e.g. IIT Delhi"
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
              </div>
            </div>

            {/* NEET UG */}
            <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800">
              <label className="block font-bold text-zinc-300 mb-1">
                NEET UG {seasonLabel} Date &amp; Status
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={config.examDates.neetDate}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      examDates: { ...prev.examDates, neetDate: e.target.value },
                    }))
                  }
                  className="bg-zinc-900 border border-zinc-700 rounded-lg p-2 text-zinc-100"
                />
                <label className="flex items-center gap-2 cursor-pointer text-zinc-400">
                  <input
                    type="checkbox"
                    checked={config.examDates.neetProvisional}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        examDates: { ...prev.examDates, neetProvisional: e.target.checked },
                      }))
                    }
                    className="rounded bg-zinc-800 border-zinc-700"
                  />
                  <span>Provisional Date</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={configSaving}
              className="px-5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-900 font-bold text-xs transition-colors shadow-sm"
            >
              {configSaving ? 'Saving...' : 'Save Dates & Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* =================================================================== */}
      {/* 3. STUDENT ROADMAPS LIST (25 PER PAGE) */}
      {/* =================================================================== */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">
                Student Roadmaps Directory
              </h3>
              <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full font-mono">
                {records.length} shown · 25/page
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Minimal Firestore documents (&lt; 150 bytes each) stored in <code>roadmaps/&#123;uid&#125;</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedUids.length > 0 && (
              <button
                type="button"
                onClick={handleRequestDeleteSelected}
                disabled={deletingSaving}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Delete Selected &amp; Save ({selectedUids.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => loadStudentRoadmaps(true)}
              disabled={recordsLoading}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              {recordsLoading ? 'Loading...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 font-mono text-[11px]">
                <th className="py-2.5 px-2 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all roadmaps on this page"
                    checked={allCurrentSelected}
                    onChange={toggleSelectAllOnPage}
                    disabled={records.length === 0}
                    className="rounded bg-zinc-800 border-zinc-700 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Reference ID</th>
                <th className="py-2.5 px-3">Student</th>
                <th className="py-2.5 px-3">Answers Code</th>
                <th className="py-2.5 px-3">Start Date</th>
                <th className="py-2.5 px-3">Generated At</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {records.length === 0 && !recordsLoading && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-zinc-500">
                    No student roadmaps submitted yet.
                  </td>
                </tr>
              )}

              {records.map((rec) => {
                // Parse timestamp if available
                let dateStr = 'Recent';
                if (rec.t && typeof (rec.t as { toDate?: () => Date }).toDate === 'function') {
                  dateStr = (rec.t as { toDate: () => Date }).toDate().toLocaleString();
                }
                const isSelected = selectedUids.includes(rec.uid);
                const finalRefId = rec.refId || (rec.a ? `Legacy #${rec.a}` : 'Legacy');
                const editNum = typeof rec.ed === 'number' ? rec.ed : 0;

                return (
                  <tr
                    key={rec.uid}
                    className={`hover:bg-zinc-800/40 transition-colors ${
                      isSelected ? 'bg-red-950/20' : !rec.seen ? 'bg-amber-950/20' : ''
                    }`}
                  >
                    <td className="py-2.5 px-2">
                      <input
                        type="checkbox"
                        aria-label={`Select roadmap ${rec.uid}`}
                        checked={isSelected}
                        onChange={() => toggleRowSelection(rec.uid)}
                        className="rounded bg-zinc-800 border-zinc-700 cursor-pointer"
                      />
                    </td>

                    <td className="py-2.5 px-3">
                      {rec.seen ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-500" />
                          Seen
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                          Unread
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 font-mono">
                      <div className="font-bold text-emerald-300 tracking-wide whitespace-nowrap">
                        {finalRefId}
                      </div>
                      <div className="mt-0.5">
                        {!rec.refId ? (
                          <span className="inline-block text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                            Legacy
                          </span>
                        ) : editNum > 0 ? (
                          <span className="inline-block text-[10px] px-1.5 py-0.2 rounded bg-blue-950 text-blue-300 border border-blue-800">
                            Edit #{editNum}
                          </span>
                        ) : (
                          <span className="inline-block text-[10px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                            Original
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-zinc-100 truncate max-w-[140px]">
                        {rec.name || 'Student'}
                      </div>
                      <span className="font-mono text-[10.5px] text-zinc-500 truncate block max-w-[140px]" title={rec.uid}>
                        {rec.uid}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold text-white tracking-wide">
                      {rec.a || '—'}
                    </td>

                    <td className="py-2.5 px-3 text-zinc-300 font-mono">
                      {rec.d || '—'}
                    </td>

                    <td className="py-2.5 px-3 text-zinc-400 font-mono text-[11px]">
                      {dateStr}
                    </td>

                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectAnswersRecord(rec)}
                        className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        View Answers
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSheetModal(rec)}
                        className="px-2.5 py-1 rounded bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        View Sheet
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestDeleteRow(rec)}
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

        {/* Pagination bar */}
        <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <span>Page {pageNumber}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber === 1 || recordsLoading}
              onClick={() => {
                setPageNumber(1);
                loadStudentRoadmaps(true);
              }}
              className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 disabled:opacity-40 transition-colors"
            >
              First Page
            </button>
            <button
              type="button"
              disabled={!hasMore || recordsLoading}
              onClick={() => {
                setPageNumber((p) => p + 1);
                loadStudentRoadmaps(false);
              }}
              className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 disabled:opacity-40 transition-colors"
            >
              Next Page →
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 4. VIEW ANSWERS MODAL */}
      {/* =================================================================== */}
      {inspectAnswersRecord && parsedAnswersInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-zinc-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-zinc-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Student Survey Answers
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">
                  Ref: {inspectAnswersRecord.refId || `Legacy #${inspectAnswersRecord.a}`}
                  {typeof inspectAnswersRecord.ed === 'number' && inspectAnswersRecord.ed > 0
                    ? ` (Edit #${inspectAnswersRecord.ed})`
                    : ''}
                  {' · '}
                  {inspectAnswersRecord.name || inspectAnswersRecord.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectAnswersRecord(null)}
                className="text-zinc-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {parsedAnswersInfo.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-1.5 border-b border-zinc-800/60"
                >
                  <span className="text-zinc-400">{item.label}</span>
                  <span className="font-bold text-zinc-100">{item.val}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectAnswersRecord(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 5. VIEW A4 SHEET MODAL */}
      {/* =================================================================== */}
      {inspectSheetRecord && inspectSheetModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-zinc-900 rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl border border-zinc-800 max-h-[96vh] flex flex-col justify-between overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3 mb-4 shrink-0">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Generated A4 Sheet Preview (Admin Mode)
                </h3>
                <span className="text-xs text-zinc-400 font-mono">
                  Ref: {inspectSheetRecord.refId || `Legacy #${inspectSheetRecord.a}`} · {inspectSheetRecord.name || inspectSheetRecord.uid} · Marked Seen
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={adminPdfGenerating}
                  onClick={async () => {
                    if (adminPdfGenerating) return;
                    setAdminPdfGenerating(true);
                    try {
                      await downloadRoadmapPdf({
                        model: inspectSheetModel,
                        studentName: inspectSheetRecord.name || `Student (${inspectSheetRecord.uid.slice(0, 10)}...)`,
                      });
                    } catch (err) {
                      onNotify?.(
                        err instanceof Error ? err.message : 'PDF download failed.',
                        'err'
                      );
                    } finally {
                      setAdminPdfGenerating(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-bold transition-colors cursor-pointer"
                >
                  {adminPdfGenerating ? 'Generating...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Print Sheet
                </button>
                <button
                  type="button"
                  onClick={() => setInspectSheetRecord(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* A4 Sheet Component */}
            <div className="overflow-y-auto flex-1 flex justify-center py-2">
              <RoadmapA4Sheet
                model={inspectSheetModel}
                studentName={inspectSheetRecord.name || `Student (${inspectSheetRecord.uid.slice(0, 10)}...)`}
              />
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 6. CONFIRM DELETE STUDENT ROADMAP MODAL */}
      {/* =================================================================== */}
      {pendingDeleteTargets.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-roadmap-dialog-title"
        >
          <div className="bg-zinc-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-red-800/70">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-950 border border-red-700/80 text-red-400 flex items-center justify-center font-black shrink-0">
                !
              </div>
              <div>
                <h3 id="delete-roadmap-dialog-title" className="text-base font-black text-white">
                  Confirm Permanent Deletion
                </h3>
                <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                  You are about to delete{' '}
                  <strong>
                    {pendingDeleteTargets.length === 1
                      ? '1 student roadmap entry'
                      : `${pendingDeleteTargets.length} student roadmap entries`}
                  </strong>{' '}
                  from Firestore and save immediately. This cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-4 max-h-40 overflow-y-auto rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-1.5 text-[11px] font-mono">
              {pendingDeleteTargets.map((target) => (
                <div key={target.uid} className="flex items-center justify-between gap-2 text-zinc-300">
                  <span className="truncate" title={target.uid}>
                    {target.name ? `${target.name} (${target.uid.slice(0, 8)}...)` : target.uid}
                  </span>
                  <span className="text-zinc-400 shrink-0">
                    {target.refId || `#${target.a || '—'}`} · {target.d || '—'}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingSaving}
                onClick={() => setPendingDeleteTargets([])}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingSaving}
                onClick={handleConfirmDeleteAndSave}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm"
              >
                {deletingSaving ? 'Deleting & Saving...' : 'Confirm Delete & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
