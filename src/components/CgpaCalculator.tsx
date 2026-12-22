import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Info, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import { loadCgpaSheet, sanitizeCgpaSheet, saveCgpaSheet } from '../services/userSync';

type CalcTab = 'sgpa' | 'cgpa' | 'percentage';

interface SubjectRow {
  id: number;
  name: string;
  credits: string;
  gradePoint: string;
}

interface SemesterRow {
  id: number;
  label: string;
  sgpa: string;
  credits: string;
}

const INITIAL_SUBJECTS: SubjectRow[] = [
  { id: 1, name: 'Subject 1', credits: '4', gradePoint: '9' },
  { id: 2, name: 'Subject 2', credits: '4', gradePoint: '8' },
  { id: 3, name: 'Subject 3', credits: '3', gradePoint: '9' },
  { id: 4, name: 'Subject 4', credits: '3', gradePoint: '10' },
];

const INITIAL_SEMESTERS: SemesterRow[] = [
  { id: 1, label: 'Semester 1', sgpa: '8.4', credits: '20' },
  { id: 2, label: 'Semester 2', sgpa: '8.8', credits: '20' },
];

export function CgpaCalculator() {
  const [activeTab, setActiveTab] = useState<CalcTab>('sgpa');
  const [subjects, setSubjects] = useState<SubjectRow[]>(INITIAL_SUBJECTS);
  const [semesters, setSemesters] = useState<SemesterRow[]>(INITIAL_SEMESTERS);
  const [scaleMax, setScaleMax] = useState('10');

  // Configurable CGPA -> Percentage formula: (CGPA - offset) * multiplier
  const [cgpaInput, setCgpaInput] = useState('8.5');
  const [offset, setOffset] = useState('0.5');
  const [multiplier, setMultiplier] = useState('10');

  const { user, authReady, profileReady } = useFirebase();
  const uid = user?.uid ?? null;
  const sheetDocExistsRef = useRef(false);
  const sheetLoadedUidRef = useRef<string | null>(null);
  const lastSyncedSheetRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!authReady || !uid || !profileReady) {
      if (!uid) {
        sheetLoadedUidRef.current = null;
        sheetDocExistsRef.current = false;
        lastSyncedSheetRef.current = '';
      }
      return;
    }
    if (sheetLoadedUidRef.current === uid) return;

    let cancelled = false;
    (async () => {
      try {
        const remote = await loadCgpaSheet(uid);
        if (cancelled) return;
        sheetLoadedUidRef.current = uid;
        if (remote) {
          sheetDocExistsRef.current = true;
          lastSyncedSheetRef.current = JSON.stringify(remote);
          setScaleMax(remote.scaleMax);
          setCgpaInput(remote.cgpaInput);
          setOffset(remote.offset);
          setMultiplier(remote.multiplier);
          if (remote.subjects.length > 0) setSubjects(remote.subjects);
          if (remote.semesters.length > 0) setSemesters(remote.semesters);
        } else {
          sheetDocExistsRef.current = false;
          // Mark default baseline so we only write after the user edits something
          lastSyncedSheetRef.current = JSON.stringify(
            sanitizeCgpaSheet({
              scaleMax: '10',
              cgpaInput: '8.5',
              offset: '0.5',
              multiplier: '10',
              subjects: INITIAL_SUBJECTS,
              semesters: INITIAL_SEMESTERS,
            })
          );
        }
      } catch (err) {
        console.error('Failed to load CGPA sheet:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, profileReady]);

  useEffect(() => {
    if (!authReady || !uid || !profileReady || sheetLoadedUidRef.current !== uid) {
      return;
    }
    const sanitized = sanitizeCgpaSheet({
      scaleMax,
      cgpaInput,
      offset,
      multiplier,
      subjects,
      semesters,
    });
    const nextJson = JSON.stringify(sanitized);
    if (nextJson === lastSyncedSheetRef.current) return;

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(async () => {
      try {
        await saveCgpaSheet(uid, sanitized, sheetDocExistsRef.current);
        sheetDocExistsRef.current = true;
        lastSyncedSheetRef.current = nextJson;
      } catch (err) {
        console.error('Failed to sync CGPA sheet:', err);
      }
    }, 1200);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [authReady, uid, profileReady, scaleMax, cgpaInput, offset, multiplier, subjects, semesters]);

  const sgpaResult = useMemo(() => {
    let totalCredits = 0;
    let weightedSum = 0;
    for (const row of subjects) {
      const c = parseFloat(row.credits);
      const g = parseFloat(row.gradePoint);
      if (!Number.isNaN(c) && !Number.isNaN(g) && c > 0 && g >= 0) {
        totalCredits += c;
        weightedSum += c * g;
      }
    }
    return {
      totalCredits,
      sgpa: totalCredits > 0 ? weightedSum / totalCredits : 0,
    };
  }, [subjects]);

  const cgpaResult = useMemo(() => {
    let totalCredits = 0;
    let weightedSum = 0;
    let simpleSum = 0;
    let validCount = 0;
    let allHaveCredits = true;

    for (const row of semesters) {
      const s = parseFloat(row.sgpa);
      const c = parseFloat(row.credits);
      if (!Number.isNaN(s) && s >= 0) {
        simpleSum += s;
        validCount += 1;
        if (!Number.isNaN(c) && c > 0) {
          totalCredits += c;
          weightedSum += s * c;
        } else {
          allHaveCredits = false;
        }
      }
    }

    const useWeighted = allHaveCredits && totalCredits > 0;
    return {
      validCount,
      totalCredits,
      mode: useWeighted ? 'Credit-weighted' : 'Simple average',
      cgpa: useWeighted
        ? weightedSum / totalCredits
        : validCount > 0
          ? simpleSum / validCount
          : 0,
    };
  }, [semesters]);

  const percentageResult = useMemo(() => {
    const cgpaVal = parseFloat(cgpaInput);
    const offVal = parseFloat(offset);
    const multVal = parseFloat(multiplier);
    if (Number.isNaN(cgpaVal) || Number.isNaN(offVal) || Number.isNaN(multVal)) {
      return null;
    }
    const pct = (cgpaVal - offVal) * multVal;
    return Math.max(0, Math.min(100, pct));
  }, [cgpaInput, offset, multiplier]);

  const addSubject = () => {
    const nextId = subjects.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    setSubjects((prev) => [
      ...prev,
      { id: nextId, name: `Subject ${prev.length + 1}`, credits: '3', gradePoint: '8' },
    ]);
  };

  const removeSubject = (id: number) => {
    if (subjects.length <= 1) return;
    setSubjects((prev) => prev.filter((r) => r.id !== id));
  };

  const addSemester = () => {
    const nextId = semesters.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    setSemesters((prev) => [
      ...prev,
      { id: nextId, label: `Semester ${prev.length + 1}`, sgpa: '', credits: '20' },
    ]);
  };

  const removeSemester = (id: number) => {
    if (semesters.length <= 1) return;
    setSemesters((prev) => prev.filter((r) => r.id !== id));
  };

  const resetCurrentTab = () => {
    if (activeTab === 'sgpa') setSubjects(INITIAL_SUBJECTS);
    if (activeTab === 'cgpa') setSemesters(INITIAL_SEMESTERS);
    if (activeTab === 'percentage') {
      setCgpaInput('8.5');
      setOffset('0.5');
      setMultiplier('10');
    }
  };

  return (
    <div className="cs-card-obsidian p-4 sm:p-5 font-sans">
      <div className="relative z-10">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.12] flex items-center justify-center shrink-0 text-zinc-100">
              <Calculator className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h4 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                CGPA / SGPA Calculator
              </h4>
              <p className="text-[11px] sm:text-[11.5px] text-zinc-400 mt-0.5">
                {uid
                  ? 'Synced privately to your account across devices — configurable scale.'
                  : 'Works offline in your browser — sign in to sync across devices.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetCurrentTab}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label="Calculator modes"
          className="grid grid-cols-3 gap-1.5 p-1 bg-white/[0.03] border border-white/[0.08] rounded-lg mt-4"
        >
        {(
          [
            { id: 'sgpa', label: 'SGPA Calculator', mobileLabel: 'SGPA' },
            { id: 'cgpa', label: 'CGPA Calculator', mobileLabel: 'CGPA' },
            { id: 'percentage', label: 'CGPA to %', mobileLabel: 'CGPA to %' },
          ] as { id: CalcTab; label: string; mobileLabel: string }[]
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 sm:px-4 py-2.5 rounded-md text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer text-center ${
                active
                  ? 'bg-white text-[#09090b]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="sm:hidden">{tab.mobileLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SGPA */}
      {activeTab === 'sgpa' && (
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-mono text-zinc-400">
                Enter credits &amp; grade point per subject
              </p>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-400">
                <span>Scale</span>
                <input
                  type="number"
                  min="4"
                  max="10"
                  step="1"
                  value={scaleMax}
                  onChange={(e) => setScaleMax(e.target.value)}
                  className="w-14 px-2 py-1 rounded-md bg-[#09090b] border border-white/[0.14] text-white text-xs font-mono text-center focus:outline-none focus:border-blue-400"
                />
              </label>
            </div>

            <div className="space-y-2.5">
              {subjects.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-12 gap-2 items-center bg-[#16161b] border border-white/[0.08] rounded-lg p-2.5"
                >
                  <input
                    type="text"
                    value={row.name}
                    aria-label={`Subject ${idx + 1} name`}
                    onChange={(e) =>
                      setSubjects((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r))
                      )
                    }
                    placeholder={`Subject ${idx + 1}`}
                    className="col-span-5 sm:col-span-6 px-2.5 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={row.credits}
                    aria-label={`Subject ${idx + 1} credits`}
                    onChange={(e) =>
                      setSubjects((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, credits: e.target.value } : r))
                      )
                    }
                    placeholder="Credits"
                    className="col-span-3 sm:col-span-2 px-2 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm font-mono text-white text-center placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                  />
                  <input
                    type="number"
                    min="0"
                    max={parseFloat(scaleMax) || 10}
                    step="0.1"
                    value={row.gradePoint}
                    aria-label={`Subject ${idx + 1} grade point`}
                    onChange={(e) =>
                      setSubjects((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, gradePoint: e.target.value } : r
                        )
                      )
                    }
                    placeholder="GP"
                    className="col-span-3 px-2 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm font-mono text-white text-center placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                  />
                  <button
                    type="button"
                    onClick={() => removeSubject(row.id)}
                    disabled={subjects.length <= 1}
                    aria-label={`Remove ${row.name}`}
                    className="col-span-1 h-9 rounded-md flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden sm:grid grid-cols-12 gap-2 px-2.5 text-[11px] font-mono text-zinc-500">
              <span className="col-span-6">Course / Subject</span>
              <span className="col-span-2 text-center">Credits</span>
              <span className="col-span-3 text-center">Grade Point</span>
              <span className="col-span-1" />
            </div>

            <button
              type="button"
              onClick={addSubject}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Subject</span>
            </button>
          </div>

          <div className="lg:col-span-4 rounded-lg bg-white/[0.03] border border-white/[0.1] p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-zinc-400">Calculated SGPA</p>
              <p className="mt-2 font-display text-5xl font-black tracking-tight text-white tabular-nums">
                {sgpaResult.sgpa.toFixed(2)}
              </p>
              <p className="mt-1 font-mono text-xs text-zinc-500">
                out of {parseFloat(scaleMax) || 10} · {sgpaResult.totalCredits} total credits
              </p>
            </div>
            <div className="pt-3 border-t border-white/[0.08] text-xs text-zinc-400 leading-relaxed">
              Formula: <code className="font-mono text-zinc-200">Σ(Credit × Grade Point) / ΣCredit</code>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CGPA */}
      {activeTab === 'cgpa' && (
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-mono text-zinc-400">
              Add semesters with SGPA (leave credits blank for a simple average)
            </p>

            <div className="space-y-2.5">
              {semesters.map((row, idx) => (
                <div
                  key={row.id}
                  className="grid grid-cols-12 gap-2 items-center bg-[#16161b] border border-white/[0.08] rounded-lg p-2.5"
                >
                  <input
                    type="text"
                    value={row.label}
                    aria-label={`Semester ${idx + 1} label`}
                    onChange={(e) =>
                      setSemesters((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, label: e.target.value } : r))
                      )
                    }
                    className="col-span-5 sm:col-span-6 px-2.5 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm text-white focus:outline-none focus:border-blue-400"
                  />
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.01"
                    value={row.sgpa}
                    aria-label={`Semester ${idx + 1} SGPA`}
                    onChange={(e) =>
                      setSemesters((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, sgpa: e.target.value } : r))
                      )
                    }
                    placeholder="SGPA"
                    className="col-span-3 px-2 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm font-mono text-white text-center placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                  />
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={row.credits}
                    aria-label={`Semester ${idx + 1} credits`}
                    onChange={(e) =>
                      setSemesters((prev) =>
                        prev.map((r) => (r.id === row.id ? { ...r, credits: e.target.value } : r))
                      )
                    }
                    placeholder="Credits"
                    className="col-span-3 sm:col-span-2 px-2 py-2 rounded-md bg-[#0b0b0e] border border-white/[0.1] text-sm font-mono text-white text-center placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                  />
                  <button
                    type="button"
                    onClick={() => removeSemester(row.id)}
                    disabled={semesters.length <= 1}
                    aria-label={`Remove ${row.label}`}
                    className="col-span-1 h-9 rounded-md flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden sm:grid grid-cols-12 gap-2 px-2.5 text-[11px] font-mono text-zinc-500">
              <span className="col-span-6">Semester</span>
              <span className="col-span-3 text-center">SGPA</span>
              <span className="col-span-2 text-center">Credits (opt.)</span>
              <span className="col-span-1" />
            </div>

            <button
              type="button"
              onClick={addSemester}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-sm font-medium text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Semester</span>
            </button>
          </div>

          <div className="lg:col-span-4 rounded-lg bg-white/[0.03] border border-white/[0.1] p-5 flex flex-col justify-between gap-4">
            <div>
              <p className="font-mono text-xs text-zinc-400">Calculated CGPA</p>
              <p className="mt-2 font-display text-5xl font-black tracking-tight text-white tabular-nums">
                {cgpaResult.cgpa.toFixed(2)}
              </p>
              <p className="mt-1 font-mono text-xs text-zinc-500">
                {cgpaResult.mode} · {cgpaResult.validCount} sem(s)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCgpaInput(cgpaResult.cgpa.toFixed(2));
                setActiveTab('percentage');
              }}
              className="cs-btn-silver w-full py-2.5 px-3 text-xs font-semibold cursor-pointer"
            >
              Convert {cgpaResult.cgpa.toFixed(2)} to Percentage →
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: CGPA -> Percentage */}
      {activeTab === 'percentage' && (
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs font-mono text-zinc-400">Your CGPA</span>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  value={cgpaInput}
                  onChange={(e) => setCgpaInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0b0b0e] border border-white/[0.14] text-base font-mono text-white focus:outline-none focus:border-blue-400"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-mono text-zinc-400">Offset (default 0.5)</span>
                <input
                  type="number"
                  step="0.05"
                  value={offset}
                  onChange={(e) => setOffset(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0b0b0e] border border-white/[0.14] text-base font-mono text-white focus:outline-none focus:border-blue-400"
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-mono text-zinc-400">Multiplier (default 10)</span>
                <input
                  type="number"
                  step="0.1"
                  value={multiplier}
                  onChange={(e) => setMultiplier(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0b0b0e] border border-white/[0.14] text-base font-mono text-white focus:outline-none focus:border-blue-400"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setOffset('0.5');
                  setMultiplier('10');
                }}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-zinc-200 cursor-pointer transition-colors"
              >
                (CGPA - 0.5) × 10
              </button>
              <button
                type="button"
                onClick={() => {
                  setOffset('0');
                  setMultiplier('9.5');
                }}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-zinc-200 cursor-pointer transition-colors"
              >
                CGPA × 9.5 (CBSE)
              </button>
              <button
                type="button"
                onClick={() => {
                  setOffset('0');
                  setMultiplier('10');
                }}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-zinc-200 cursor-pointer transition-colors"
              >
                CGPA × 10
              </button>
              <button
                type="button"
                onClick={() => {
                  setOffset('0.75');
                  setMultiplier('10');
                }}
                className="px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-mono text-zinc-200 cursor-pointer transition-colors"
              >
                (CGPA - 0.75) × 10
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 rounded-lg bg-white/[0.03] border border-white/[0.1] p-5">
            <p className="font-mono text-xs text-zinc-400">Estimated Percentage</p>
            <p className="mt-2 font-display text-5xl font-black tracking-tight text-white tabular-nums">
              {percentageResult !== null ? `${percentageResult.toFixed(1)}%` : '—'}
            </p>
            <p className="mt-2 font-mono text-xs text-zinc-500">
              Formula: ({cgpaInput || 'CGPA'} − {offset || '0'}) × {multiplier || '10'}
            </p>
          </div>
        </div>
      )}

        {/* Disclaimer */}
        <div className="mt-5 pt-4 border-t border-white/[0.08] flex items-start gap-2.5 text-xs text-zinc-400 leading-relaxed">
          <Info className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Default estimate uses <code className="font-mono text-zinc-200">% = (CGPA - 0.5) × 10</code>{' '}
            for the 10-point scale used by many Indian universities. Exact SGPA, CGPA, and percentage conversion formulas vary by university — always confirm the official formula with your institution before submitting applications.
          </p>
        </div>
      </div>
    </div>
  );
}
