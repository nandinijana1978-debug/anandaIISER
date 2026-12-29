import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  Database,
  Eye,
  Info,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import type { AdminUserRow } from '../../services/sparkAdmin';
import { DECIDER_PROGRAMS, TAG_LABELS } from './programs';
import {
  DEFAULT_ADMISSIONS_URL,
  DEFAULT_ELIGIBILITY_URL,
  DEFAULT_MIN_MARKS_GENERAL,
  DEFAULT_MIN_MARKS_RESERVED,
  DEFAULT_OTHER_INSTITUTES_NOTE,
  DEFAULT_SAF_GENERAL,
  DEFAULT_SAF_RESERVED,
  DEFAULT_TELEGRAM_URL,
  draftToCounsellingSettingsPatch,
  formatMinMarksLine,
  formatScheduleLine,
  getDefaultCounsellingNoticeLine,
  getDefaultEditableSettingsDraft,
  getEditableSettingsDraftFromContent,
  isEditableSettingsDraftDirty,
  resolveCounsellingSettings,
  resolveSettingsFromDraft,
  validateEditableSettingsDraft,
  type EditableCounsellingSettingsDraft,
} from './settings';
import {
  adminDeleteStudentDeciderData,
  adminLoadDeciderSubmissions,
  adminLoadDeciderUsage,
  adminMarkDeciderUsageSeen,
  adminSaveDeciderAccessConfig,
  adminSaveEditableSettings,
  adminSavePremiumDeciderContent,
  DEFAULT_ACCESS_CONFIG,
  loadDeciderAccessConfig,
  subscribePremiumDeciderContent,
} from './storage';
import {
  adminLoadDeciderCodeRecords,
  adminLoadDeciderModeCounters,
} from './counsellingCode';
import { adminDeleteUserRemoteArchives } from './archiveService';
import { AdminSystem3Directory } from './AdminSystem3Directory';
import type {
  DeciderAccessConfig,
  DeciderAccessMode,
  DeciderCodeRecord,
  DeciderModeCounters,
  DeciderSubmissionRecord,
  DeciderUsageRecord,
  PremiumDeciderContent,
  TagKey,
} from './types';

interface AdminCollegeDeciderSectionProps {
  adminUid: string;
  users: AdminUserRow[];
  onNotify: (msg: string) => void;
  pendingRequestsCount?: number;
  onOpenRequests?: () => void;
}

function formatContentErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Permission denied reading /collegeDeciderContent/main. Make sure you are signed in with the verified admin account (ajana2006@gmail.com) and Firestore rules are deployed.';
  }
  return raw || 'Could not load College Decider settings from Firestore.';
}

interface AdminGuideDetailsProps {
  title: string;
  summary?: string;
  points: { label: string; text: string }[];
  note?: string;
}

function AdminGuideDetails({ title, summary, points, note }: AdminGuideDetailsProps) {
  return (
    <details className="group rounded-xl bg-blue-500/[0.05] border border-blue-400/20 text-xs overflow-hidden">
      <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 cursor-pointer select-none list-none text-blue-200 hover:bg-blue-500/[0.08] transition-colors">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Info className="w-3.5 h-3.5 shrink-0 text-blue-300" />
          <span>{title}</span>
        </span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 text-blue-300 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="px-3.5 pb-3 pt-2 border-t border-blue-400/15 space-y-2 text-[11.5px] leading-relaxed text-zinc-300">
        {summary && <p className="text-zinc-200">{summary}</p>}
        <ul className="space-y-1.5 list-disc pl-4">
          {points.map((pt, idx) => (
            <li key={idx}>
              <strong className="text-white">{pt.label}:</strong> {pt.text}
            </li>
          ))}
        </ul>
        {note && (
          <p className="rounded-lg bg-amber-500/10 border border-amber-400/25 px-2.5 py-1.5 text-[11px] text-amber-100">
            {note}
          </p>
        )}
      </div>
    </details>
  );
}

function getStrengthToneClass(val: number): string {
  if (val >= 5) return 'border-emerald-400/50 bg-emerald-500/10 text-emerald-200';
  if (val === 4) return 'border-sky-400/45 bg-sky-500/10 text-sky-200';
  if (val === 3) return 'border-white/[0.12] bg-zinc-900 text-zinc-100';
  if (val === 2) return 'border-amber-400/45 bg-amber-500/10 text-amber-200';
  return 'border-rose-400/45 bg-rose-500/10 text-rose-200';
}

export function AdminCollegeDeciderSection({
  adminUid,
  users,
  onNotify,
  pendingRequestsCount = 0,
  onOpenRequests,
}: AdminCollegeDeciderSectionProps) {
  const [loading, setLoading] = useState(true);
  const [savingAccess, setSavingAccess] = useState(false);
  const [savingContent, setSavingContent] = useState(false);

  const [accessConfig, setAccessConfig] = useState<DeciderAccessConfig>(DEFAULT_ACCESS_CONFIG);
  const [userFilter, setUserFilter] = useState('');

  // Live Firestore document (single source of truth) vs drafts
  const [savedContent, setSavedContent] = useState<PremiumDeciderContent | null>(null);
  const [contentLoadState, setContentLoadState] = useState<'loading' | 'loaded' | 'missing' | 'error'>('loading');
  const [contentLoadError, setContentLoadError] = useState<string | null>(null);
  const [content, setContent] = useState<PremiumDeciderContent | null>(null);
  const [contentDirty, setContentDirty] = useState(false);

  // Top "Editable settings" panel draft state
  const [settingsDraft, setSettingsDraft] = useState<EditableCounsellingSettingsDraft>(() =>
    getEditableSettingsDraftFromContent(null)
  );
  const [settingsSaveState, setSettingsSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [settingsSaveMessage, setSettingsSaveMessage] = useState<string | null>(null);
  const [remoteUpdateNotice, setRemoteUpdateNotice] = useState(false);

  const settingsDirty = useMemo(
    () => isEditableSettingsDraftDirty(settingsDraft, savedContent),
    [settingsDraft, savedContent]
  );
  const settingsErrors = useMemo(
    () => validateEditableSettingsDraft(settingsDraft),
    [settingsDraft]
  );
  const hasSettingsErrors = Object.keys(settingsErrors).length > 0;

  const settingsDirtyRef = useRef(false);
  settingsDirtyRef.current = settingsDirty;
  const contentDirtyRef = useRef(false);
  contentDirtyRef.current = contentDirty;

  const [selectedCardId, setSelectedCardId] = useState<number>(1);
  const [strengthFilter, setStrengthFilter] = useState<'all' | 'bs_ms' | 'btech' | 'bs_econ'>('all');
  const [submissions, setSubmissions] = useState<DeciderSubmissionRecord[]>([]);
  const [subSearch, setSubSearch] = useState('');

  const [usageRecords, setUsageRecords] = useState<DeciderUsageRecord[]>([]);
  const [usageSearch, setUsageSearch] = useState('');
  const [codeRecords, setCodeRecords] = useState<DeciderCodeRecord[]>([]);
  const [modeCounters, setModeCounters] = useState<DeciderModeCounters>({
    beforeExamIssued: 0,
    afterExamIssued: 0,
  });
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [usageBusyUid, setUsageBusyUid] = useState<string | null>(null);

  const loadAllDeciderAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, subsList, usageList, codesList, counters] = await Promise.all([
        loadDeciderAccessConfig(true),
        adminLoadDeciderSubmissions(),
        adminLoadDeciderUsage(),
        adminLoadDeciderCodeRecords(),
        adminLoadDeciderModeCounters(),
      ]);
      setAccessConfig(cfg);
      setSubmissions(subsList);
      setUsageRecords(usageList);
      setCodeRecords(codesList);
      setModeCounters(counters);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load College Decider admin data.'
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadAllDeciderAdmin();
  }, [loadAllDeciderAdmin]);

  // Single live onSnapshot listener on /collegeDeciderContent/main
  useEffect(() => {
    setContentLoadState('loading');
    setContentLoadError(null);
    const unsubscribe = subscribePremiumDeciderContent(
      (liveContent, meta) => {
        setSavedContent(liveContent);
        setContentLoadState(meta.exists && liveContent ? 'loaded' : 'missing');
        setContentLoadError(null);

        if (!settingsDirtyRef.current) {
          setSettingsDraft(getEditableSettingsDraftFromContent(liveContent));
          setRemoteUpdateNotice(false);
        } else {
          setRemoteUpdateNotice(true);
        }

        if (!contentDirtyRef.current) {
          setContent(liveContent ? structuredClone(liveContent) : null);
        }
      },
      (err) => {
        setContentLoadState('error');
        setContentLoadError(formatContentErrorMessage(err));
      }
    );
    return () => {
      unsubscribe();
    };
  }, []);

  const updateSettingsField = <K extends keyof EditableCounsellingSettingsDraft>(
    key: K,
    value: EditableCounsellingSettingsDraft[K]
  ) => {
    setSettingsDraft((prev) => ({ ...prev, [key]: value }));
    if (settingsSaveState === 'saved' || settingsSaveState === 'error') {
      setSettingsSaveState('idle');
      setSettingsSaveMessage(null);
    }
  };

  const handleResetSettingsToDefault = () => {
    setSettingsDraft(getDefaultEditableSettingsDraft());
    setSettingsSaveState('idle');
    setSettingsSaveMessage('Default values loaded into the form. Click Save to publish them to students.');
  };

  const handleSaveEditableSettings = async () => {
    if (hasSettingsErrors) {
      setSettingsSaveState('error');
      setSettingsSaveMessage('Fix the highlighted fields before saving.');
      return;
    }
    setSettingsSaveState('saving');
    setSettingsSaveMessage(null);
    try {
      const patch = draftToCounsellingSettingsPatch(settingsDraft);
      const saved = await adminSaveEditableSettings(adminUid, patch, savedContent);
      setSavedContent(saved);
      setContentLoadState('loaded');
      setContentLoadError(null);
      setSettingsDraft(getEditableSettingsDraftFromContent(saved));
      setRemoteUpdateNotice(false);
      // Keep lower content editor synchronized on the 9 editable setting keys if open
      setContent((prev) =>
        prev
          ? {
              ...prev,
              counselling: {
                ...prev.counselling,
                safGeneral: saved.counselling.safGeneral,
                safReserved: saved.counselling.safReserved,
                minMarksGeneral: saved.counselling.minMarksGeneral,
                minMarksReserved: saved.counselling.minMarksReserved,
                eligibilityUrl: saved.counselling.eligibilityUrl,
                admissionsUrl: saved.counselling.admissionsUrl,
                telegramUrl: saved.counselling.telegramUrl,
                counsellingNoticeLine: saved.counselling.counsellingNoticeLine,
                otherInstitutesNote: saved.counselling.otherInstitutesNote,
                disableBeforeExam: saved.counselling.disableBeforeExam,
              },
            }
          : structuredClone(saved)
      );
      setSettingsSaveState('saved');
      setSettingsSaveMessage('Saved to Firestore. Students see these updates live on screen and in PDF downloads.');
      onNotify('Editable settings saved to Firestore.');
    } catch (err) {
      setSettingsSaveState('error');
      const msg = formatContentErrorMessage(err);
      setSettingsSaveMessage(msg);
      onNotify(msg);
    }
  };

  const updateContentDraft = (
    updater: (prev: PremiumDeciderContent) => PremiumDeciderContent
  ) => {
    setContentDirty(true);
    setContent((prev) => (prev ? updater(prev) : prev));
  };

  const handleSeedInitialContent = async () => {
    try {
      const mod = await import('./adminSeed');
      setContent(structuredClone(mod.INITIAL_PREMIUM_DECIDER_CONTENT));
      setContentDirty(true);
      onNotify(
        'Default 13 College Cards & Counselling Guide loaded into editor. Click Save Content to DB to publish to Firestore.'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Could not load default seed data. Please reload the page and try again.'
      );
    }
  };

  const handleSaveAccess = async () => {
    setSavingAccess(true);
    try {
      const saved = await adminSaveDeciderAccessConfig(
        adminUid,
        accessConfig.accessMode,
        accessConfig.allowedUserIds
      );
      setAccessConfig(saved);
      onNotify('College Decider access rules saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save access settings.');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleSaveContent = async () => {
    if (!content) return;
    setSavingContent(true);
    try {
      // Preserve the saved editable settings from Firestore so this save never overwrites the top panel
      const mergedCounselling = { ...content.counselling };
      if (savedContent) {
        const s = savedContent.counselling;
        const keys = [
          'safGeneral',
          'safReserved',
          'minMarksGeneral',
          'minMarksReserved',
          'eligibilityUrl',
          'admissionsUrl',
          'telegramUrl',
          'counsellingNoticeLine',
          'otherInstitutesNote',
          'disableBeforeExam',
        ] as const;
        for (const k of keys) {
          if (s[k] === undefined) {
            delete mergedCounselling[k];
          } else {
            (mergedCounselling as Record<string, unknown>)[k] = s[k];
          }
        }
      }
      const saved = await adminSavePremiumDeciderContent(adminUid, {
        ...content,
        counselling: mergedCounselling,
      });
      setSavedContent(saved);
      setContent(structuredClone(saved));
      setContentDirty(false);
      setContentLoadState('loaded');
      onNotify('Premium College Decider content & tag matrix published to Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save content.');
    } finally {
      setSavingContent(false);
    }
  };

  const savedResolvedSettings = useMemo(
    () => resolveCounsellingSettings(savedContent),
    [savedContent]
  );
  const previewResolvedSettings = useMemo(
    () => resolveSettingsFromDraft(savedContent, settingsDraft),
    [savedContent, settingsDraft]
  );
  const previewMinMarksLine = useMemo(
    () => formatMinMarksLine(previewResolvedSettings),
    [previewResolvedSettings]
  );
  const previewScheduleLine = useMemo(
    () => formatScheduleLine(previewResolvedSettings),
    [previewResolvedSettings]
  );
  const defaultNoticePlaceholder = useMemo(
    () => getDefaultCounsellingNoticeLine(settingsDraft.admissionsUrl.trim() || DEFAULT_ADMISSIONS_URL),
    [settingsDraft.admissionsUrl]
  );

  const filteredUsers = useMemo(() => {
    const q = userFilter.trim().toLowerCase();
    if (!q) return users.slice(0, 40);
    return users
      .filter(
        (u) =>
          u.email.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.uid.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [users, userFilter]);

  const codeRecordByUid = useMemo(() => {
    const map = new Map<string, DeciderCodeRecord>();
    for (const rec of codeRecords) {
      map.set(rec.userId, rec);
    }
    return map;
  }, [codeRecords]);

  const filteredSubmissions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    if (!q) return submissions;
    return submissions.filter((s) => {
      const rec = codeRecordByUid.get(s.ownerId);
      return (
        s.studentName.toLowerCase().includes(q) ||
        (s.counsellingCode && s.counsellingCode.toLowerCase().includes(q)) ||
        (s.beforeExamCode && s.beforeExamCode.toLowerCase().includes(q)) ||
        (s.afterExamCode && s.afterExamCode.toLowerCase().includes(q)) ||
        (rec?.beforeExamLatestCode && rec.beforeExamLatestCode.toLowerCase().includes(q)) ||
        (rec?.afterExamLatestCode && rec.afterExamLatestCode.toLowerCase().includes(q)) ||
        (rec?.legacyCode && rec.legacyCode.toLowerCase().includes(q)) ||
        s.homeState.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    });
  }, [submissions, subSearch, codeRecordByUid]);

  const filteredUsage = useMemo(() => {
    const q = usageSearch.trim().toLowerCase();
    if (!q) return usageRecords;
    return usageRecords.filter((u) => {
      const rec = codeRecordByUid.get(u.userId);
      return (
        u.studentName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q) ||
        (rec?.beforeExamLatestCode && rec.beforeExamLatestCode.toLowerCase().includes(q)) ||
        (rec?.afterExamLatestCode && rec.afterExamLatestCode.toLowerCase().includes(q)) ||
        (rec?.legacyCode && rec.legacyCode.toLowerCase().includes(q))
      );
    });
  }, [usageRecords, usageSearch, codeRecordByUid]);

  const unreadUsageCount = useMemo(
    () => usageRecords.filter((u) => !u.adminSeen).length,
    [usageRecords]
  );

  const formatUsageDate = (value: unknown): string => {
    if (!value) return 'Just now';
    let dt: Date | null = null;
    if (
      typeof value === 'object' &&
      value !== null &&
      'toDate' in value &&
      typeof (value as { toDate: unknown }).toDate === 'function'
    ) {
      dt = (value as { toDate: () => Date }).toDate();
    } else if (
      typeof value === 'object' &&
      value !== null &&
      'seconds' in value &&
      typeof (value as { seconds: unknown }).seconds === 'number'
    ) {
      dt = new Date((value as { seconds: number }).seconds * 1000);
    } else if (value instanceof Date) {
      dt = value;
    }
    if (!dt || Number.isNaN(dt.getTime())) return 'Recent';
    return dt.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleMarkUsageSeen = async (uid: string) => {
    setUsageBusyUid(uid);
    try {
      await adminMarkDeciderUsageSeen(uid);
      setUsageRecords((prev) =>
        prev.map((u) => (u.userId === uid ? { ...u, adminSeen: true } : u))
      );
      onNotify('Marked as seen.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not mark usage record as seen.');
    } finally {
      setUsageBusyUid(null);
    }
  };

  const handleConfirmDeleteDeciderData = async (record: DeciderUsageRecord) => {
    setUsageBusyUid(record.userId);
    try {
      let firestoreOk = true;
      let firestoreErr = '';
      try {
        await adminDeleteStudentDeciderData(record.userId);
      } catch (err) {
        firestoreOk = false;
        firestoreErr = err instanceof Error ? err.message : 'Firestore delete failed.';
      }
      const remoteRes = await adminDeleteUserRemoteArchives(record.userId);
      if (firestoreOk) {
        setUsageRecords((prev) => prev.filter((u) => u.userId !== record.userId));
        setSubmissions((prev) => prev.filter((s) => s.ownerId !== record.userId));
      }
      setConfirmDeleteUid(null);
      const parts = [
        firestoreOk ? 'Firestore: deleted' : `Firestore: failed (${firestoreErr})`,
        remoteRes.status === 'deleted'
          ? `Drive/Sheets: permanently deleted (${remoteRes.deletedFileCount} file(s), ${remoteRes.deletedRowCount} row(s))`
          : `Drive/Sheets: ${remoteRes.status} (${remoteRes.pendingFileCount} file(s) / ${remoteRes.pendingRowCount} row(s) pending${remoteRes.message ? ` — ${remoteRes.message}` : ''})`,
      ];
      onNotify(
        `Delete report for ${record.studentName || record.email} — ${parts.join(' | ')}. Account, subscription, and payments were kept intact.`
      );
    } finally {
      setUsageBusyUid(null);
    }
  };

  const activeCard = content?.programCards?.[selectedCardId];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>College Decider &amp; After-Exam Counselling</span>
            </h2>
            <p className="text-xs text-zinc-400">
              Control who can access the feature, publish protected college cards to Firestore, flip the Verified 2027 switch, and review student questionnaires.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAllDeciderAdmin()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <AdminGuideDetails
          title="Admin Guide: Quick Overview of This Page"
          summary="Each box below controls a different part of College Decider and has its own Save button so one edit does not accidentally overwrite another."
          points={[
            {
              label: 'Editable settings (top box)',
              text: 'Updates live fees, minimum Class 12 marks wording, official links, the counselling notice line, and the Section 8 other institutes note. Click Save inside that box.',
            },
            {
              label: 'Feature Access Control',
              text: 'Chooses which students can open College Decider. Click Save Access Rules inside that box.',
            },
            {
              label: 'Protected Database Content & Verified 2027 Switch',
              text: 'Controls the 2027 rules switch, Float/SAF text, College Cards, 0–3 Tag Scores, and the 0–5 Subject Strength Cards (badges & justification text only — never changes ranking order). Click Save Content to DB to publish.',
            },
            {
              label: 'Student Usage List & Submissions',
              text: 'Read-only views to see who used the tool and their submitted questionnaires. Deleting usage data never deletes a student account, subscription, or payment.',
            },
          ]}
        />
      </div>

      {pendingRequestsCount > 0 && onOpenRequests && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-100">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>{pendingRequestsCount}</strong> pending Counselling Guide Request{pendingRequestsCount === 1 ? '' : 's'} waiting for manual review &amp; PDF generation.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenRequests}
            className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
          >
            Open Counselling Requests
          </button>
        </div>
      )}

      {/* 0. EDITABLE SETTINGS (ALWAYS VISIBLE, OPEN BY DEFAULT, AT TOP) */}
      <section
        aria-labelledby="decider-editable-settings-heading"
        className="rounded-2xl bg-[#111114] border border-emerald-400/35 p-4 sm:p-5 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.1] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="decider-editable-settings-heading"
                className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Editable settings</span>
              </h3>
              {settingsDirty ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                  Unsaved changes
                </span>
              ) : settingsSaveState === 'saved' ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                  Saved
                </span>
              ) : null}
            </div>
            <p className="text-xs text-zinc-400">
              Changes saved here update the student screen, A4 preview, and PDF live from Firestore (<code className="text-zinc-300">/collegeDeciderContent/main</code>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleResetSettingsToDefault}
              disabled={settingsSaveState === 'saving'}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.14] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to default</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSaveEditableSettings()}
              disabled={
                settingsSaveState === 'saving' ||
                hasSettingsErrors ||
                contentLoadState === 'error' ||
                (!settingsDirty && contentLoadState === 'loaded')
              }
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-bold hover:bg-emerald-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{settingsSaveState === 'saving' ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Status / Loading / Error Banners */}
        {contentLoadState === 'loading' && (
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] px-3.5 py-2.5 text-xs text-zinc-300">
            Loading current saved values from Firestore...
          </div>
        )}
        {contentLoadState === 'missing' && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-200">
            No settings document exists in Firestore yet. The form is showing default fallbacks — clicking <strong>Save</strong> will create <code className="text-amber-100">/collegeDeciderContent/main</code> with the default 13 cards plus your values below.
          </div>
        )}
        {contentLoadState === 'error' && contentLoadError && (
          <div className="rounded-xl bg-red-500/10 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{contentLoadError}</span>
          </div>
        )}
        {remoteUpdateNotice && settingsDirty && (
          <div className="rounded-xl bg-blue-500/10 border border-blue-400/35 px-3.5 py-2.5 text-xs text-blue-200">
            Remote data updated — your unsaved edits were kept. Save when ready to publish your version.
          </div>
        )}
        {settingsSaveMessage && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              settingsSaveState === 'error'
                ? 'bg-red-500/10 border-red-400/40 text-red-200'
                : settingsSaveState === 'saved'
                ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.04] border-white/[0.12] text-zinc-200'
            }`}
          >
            {settingsSaveState === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : settingsSaveState === 'saved' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : null}
            <span>{settingsSaveMessage}</span>
          </div>
        )}

        {/* Fields + Live Student Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Editable Fields (4 open groups) */}
          <div className="xl:col-span-7 space-y-4">
            {/* Group 1: Fees */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                1. Fees (Seat Acceptance Fee)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="setting-saf-general" className="text-zinc-200 font-semibold block">
                    General / EWS / OBC-NCL / PwD / KM (₹)
                  </label>
                  <input
                    id="setting-saf-general"
                    type="text"
                    inputMode="numeric"
                    placeholder={String(DEFAULT_SAF_GENERAL)}
                    value={settingsDraft.safGeneral}
                    onChange={(e) => updateSettingsField('safGeneral', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white font-mono ${
                      settingsErrors.safGeneral ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.safGeneral && (
                    <p className="text-[11px] text-red-300">{settingsErrors.safGeneral}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90">
                    Saved:{' '}
                    {typeof savedContent?.counselling?.safGeneral === 'number'
                      ? `₹${savedResolvedSettings.safGeneral.toLocaleString('en-IN')}`
                      : `Default (₹${DEFAULT_SAF_GENERAL.toLocaleString('en-IN')})`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Screen counselling guide, A4 preview, and PDF SAF fee bullet.
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-saf-reserved" className="text-zinc-200 font-semibold block">
                    SC / ST (₹)
                  </label>
                  <input
                    id="setting-saf-reserved"
                    type="text"
                    inputMode="numeric"
                    placeholder={String(DEFAULT_SAF_RESERVED)}
                    value={settingsDraft.safReserved}
                    onChange={(e) => updateSettingsField('safReserved', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white font-mono ${
                      settingsErrors.safReserved ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.safReserved && (
                    <p className="text-[11px] text-red-300">{settingsErrors.safReserved}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90">
                    Saved:{' '}
                    {typeof savedContent?.counselling?.safReserved === 'number'
                      ? `₹${savedResolvedSettings.safReserved.toLocaleString('en-IN')}`
                      : `Default (₹${DEFAULT_SAF_RESERVED.toLocaleString('en-IN')})`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Screen counselling guide, A4 preview, and PDF SAF fee bullet.
                  </p>
                </div>
              </div>
            </div>

            {/* Group 2: Minimum Class 12 Marks */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  2. Minimum Class 12 marks (display text only)
                </h4>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Updates displayed wording only. Programme eligibility logic is unchanged.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="setting-marks-general" className="text-zinc-200 font-semibold block">
                    General / OBC-NCL / EWS (%)
                  </label>
                  <input
                    id="setting-marks-general"
                    type="text"
                    inputMode="numeric"
                    placeholder={String(DEFAULT_MIN_MARKS_GENERAL)}
                    value={settingsDraft.minMarksGeneral}
                    onChange={(e) => updateSettingsField('minMarksGeneral', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white font-mono ${
                      settingsErrors.minMarksGeneral ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.minMarksGeneral && (
                    <p className="text-[11px] text-red-300">{settingsErrors.minMarksGeneral}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90">
                    Saved:{' '}
                    {typeof savedContent?.counselling?.minMarksGeneral === 'number'
                      ? `${savedResolvedSettings.minMarksGeneral}%`
                      : `Default (${DEFAULT_MIN_MARKS_GENERAL}%)`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Screen notices, A4 preview, and PDF minimum marks line.
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-marks-reserved" className="text-zinc-200 font-semibold block">
                    SC / ST / PwD (%)
                  </label>
                  <input
                    id="setting-marks-reserved"
                    type="text"
                    inputMode="numeric"
                    placeholder={String(DEFAULT_MIN_MARKS_RESERVED)}
                    value={settingsDraft.minMarksReserved}
                    onChange={(e) => updateSettingsField('minMarksReserved', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white font-mono ${
                      settingsErrors.minMarksReserved ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.minMarksReserved && (
                    <p className="text-[11px] text-red-300">{settingsErrors.minMarksReserved}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90">
                    Saved:{' '}
                    {typeof savedContent?.counselling?.minMarksReserved === 'number'
                      ? `${savedResolvedSettings.minMarksReserved}%`
                      : `Default (${DEFAULT_MIN_MARKS_RESERVED}%)`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Screen notices, A4 preview, and PDF minimum marks line.
                  </p>
                </div>
              </div>
            </div>

            {/* Group 3: Links */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                3. Links
              </h4>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="setting-eligibility-url" className="text-zinc-200 font-semibold block">
                    Eligibility criteria link
                  </label>
                  <input
                    id="setting-eligibility-url"
                    type="url"
                    placeholder={DEFAULT_ELIGIBILITY_URL}
                    value={settingsDraft.eligibilityUrl}
                    onChange={(e) => updateSettingsField('eligibilityUrl', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white ${
                      settingsErrors.eligibilityUrl ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.eligibilityUrl && (
                    <p className="text-[11px] text-red-300">{settingsErrors.eligibilityUrl}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90 break-all">
                    Saved:{' '}
                    {savedContent?.counselling?.eligibilityUrl?.trim()
                      ? savedResolvedSettings.eligibilityUrl
                      : `Default (${DEFAULT_ELIGIBILITY_URL})`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Non-Maths warnings, minimum marks notice, and Important Links on screen/PDF.
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-admissions-url" className="text-zinc-200 font-semibold block">
                    Admissions portal link
                  </label>
                  <input
                    id="setting-admissions-url"
                    type="url"
                    placeholder={DEFAULT_ADMISSIONS_URL}
                    value={settingsDraft.admissionsUrl}
                    onChange={(e) => updateSettingsField('admissionsUrl', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white ${
                      settingsErrors.admissionsUrl ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.admissionsUrl && (
                    <p className="text-[11px] text-red-300">{settingsErrors.admissionsUrl}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90 break-all">
                    Saved:{' '}
                    {savedContent?.counselling?.admissionsUrl?.trim()
                      ? savedResolvedSettings.admissionsUrl
                      : `Default (${DEFAULT_ADMISSIONS_URL})`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Counselling notice, dates/schedule line, and Important Links on screen/PDF.
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-telegram-url" className="text-zinc-200 font-semibold block">
                    Telegram group link
                  </label>
                  <input
                    id="setting-telegram-url"
                    type="url"
                    placeholder={DEFAULT_TELEGRAM_URL}
                    value={settingsDraft.telegramUrl}
                    onChange={(e) => updateSettingsField('telegramUrl', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border px-3 py-2 text-white ${
                      settingsErrors.telegramUrl ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.telegramUrl && (
                    <p className="text-[11px] text-red-300">{settingsErrors.telegramUrl}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90 break-all">
                    Saved:{' '}
                    {savedContent?.counselling?.telegramUrl?.trim()
                      ? savedResolvedSettings.telegramUrl
                      : `Default (${DEFAULT_TELEGRAM_URL})`}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Important Links section on A4 preview and downloaded PDF.
                  </p>
                </div>
              </div>
            </div>

            {/* Group 4: Notices */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                4. Notices
              </h4>
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label htmlFor="setting-counselling-notice" className="text-zinc-200 font-semibold block">
                    Counselling notice line
                  </label>
                  <textarea
                    id="setting-counselling-notice"
                    rows={3}
                    placeholder={defaultNoticePlaceholder}
                    value={settingsDraft.counsellingNoticeLine}
                    onChange={(e) => updateSettingsField('counsellingNoticeLine', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border p-2.5 text-white ${
                      settingsErrors.counsellingNoticeLine ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.counsellingNoticeLine && (
                    <p className="text-[11px] text-red-300">{settingsErrors.counsellingNoticeLine}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90 break-words">
                    Saved:{' '}
                    {savedContent?.counselling?.counsellingNoticeLine?.trim()
                      ? savedResolvedSettings.counsellingNoticeLine
                      : 'Default counselling notice line'}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Float/Freeze screen banner, A4 preview, and PDF counselling section.
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="setting-other-institutes" className="text-zinc-200 font-semibold block">
                    Other institutes accepting IAT note
                  </label>
                  <textarea
                    id="setting-other-institutes"
                    rows={4}
                    placeholder={DEFAULT_OTHER_INSTITUTES_NOTE}
                    value={settingsDraft.otherInstitutesNote}
                    onChange={(e) => updateSettingsField('otherInstitutesNote', e.target.value)}
                    className={`w-full rounded-lg bg-black/50 border p-2.5 text-white ${
                      settingsErrors.otherInstitutesNote ? 'border-red-400' : 'border-white/[0.14]'
                    }`}
                  />
                  {settingsErrors.otherInstitutesNote && (
                    <p className="text-[11px] text-red-300">{settingsErrors.otherInstitutesNote}</p>
                  )}
                  <p className="text-[11px] text-emerald-300/90 break-words">
                    Saved:{' '}
                    {savedContent?.counselling?.otherInstitutesNote?.trim()
                      ? `${savedResolvedSettings.otherInstitutesNote.slice(0, 120)}${savedResolvedSettings.otherInstitutesNote.length > 120 ? '…' : ''}`
                      : 'Default other institutes note'}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Shown in: Section 8 (Clause 2) on A4 preview and downloaded PDF.
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-zinc-500">
                Leave any field blank to use its built-in default value automatically.
              </p>
            </div>
          </div>

          {/* Live Student Text Preview */}
          <aside className="xl:col-span-5 rounded-xl bg-white text-zinc-900 border border-zinc-200 p-4 space-y-3.5 text-xs shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
              <div className="flex items-center gap-1.5 font-bold text-zinc-900">
                <Eye className="w-4 h-4 text-zinc-700" />
                <span>What students see</span>
              </div>
              {settingsDirty ? (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10.5px] font-bold">
                  Not published yet
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10.5px] font-bold">
                  Live for students
                </span>
              )}
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Seat Acceptance Fee (SAF)
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-zinc-800">
                <li>
                  ₹{previewResolvedSettings.safGeneral.toLocaleString('en-IN')} for General / EWS / OBC-NCL / PwD / KM candidates
                </li>
                <li>
                  ₹{previewResolvedSettings.safReserved.toLocaleString('en-IN')} for SC / ST candidates
                </li>
              </ul>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Minimum Class 12 marks notice
              </div>
              <p className="text-[11.5px] text-zinc-800 leading-relaxed break-words">
                {previewMinMarksLine}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Ineligible programme warning (Non-Maths)
              </div>
              <p className="text-[11.5px] text-red-700 leading-relaxed break-words">
                Generally, without Class 12 Mathematics, admission to this programme is not possible, so no admission chance is shown and it is listed at the bottom. For more information, check the 2027 eligibility criteria here: {previewResolvedSettings.eligibilityUrl}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Counselling banner &amp; notice
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11.5px] text-amber-950 leading-relaxed break-words">
                {previewResolvedSettings.counsellingNoticeLine}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Dates / Schedule line
              </div>
              <p className="text-[11.5px] text-zinc-800 leading-relaxed break-words">
                {previewScheduleLine}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Other institutes note (PDF Section 8, Clause 2)
              </div>
              <p className="text-[11.5px] text-zinc-800 leading-relaxed break-words">
                {previewResolvedSettings.otherInstitutesNote}
              </p>
            </div>

            <div className="space-y-1 border-t border-zinc-200 pt-2.5">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                Important Links
              </div>
              <div className="space-y-1 text-[11px] text-blue-700 break-all">
                <div>Eligibility: {previewResolvedSettings.eligibilityUrl}</div>
                <div>Admissions: {previewResolvedSettings.admissionsUrl}</div>
                <div>Telegram: {previewResolvedSettings.telegramUrl}</div>
              </div>
            </div>
          </aside>
        </div>

        <AdminGuideDetails
          title="Admin Guide: How Editable Settings Affect Students"
          points={[
            {
              label: 'Fees (SAF)',
              text: 'Changes the rupee amounts shown in the counselling guide on screen, A4 preview, and downloaded PDF. PwD stays in the General group unless rules change.',
            },
            {
              label: 'Minimum Class 12 marks',
              text: 'Changes displayed wording only. It does NOT change who is eligible or how colleges are ordered.',
            },
            {
              label: 'Links',
              text: 'Updates clickable Eligibility, Admissions, and Telegram URLs across warnings, notices, and the PDF Important Links section.',
            },
            {
              label: 'Counselling notice line',
              text: 'This is the live notice students see in the Float/Freeze banner, A4 preview, and PDF when 2027 rules are not yet switched ON.',
            },
            {
              label: 'Other institutes note',
              text: 'Updates Section 8 (Clause 2) in the A4 preview and downloaded PDF.',
            },
            {
              label: 'Safe saving',
              text: 'Saving here never overwrites your College Cards, 0–3 Tag Scores, or 0–5 Subject Strength Cards. Leave any field blank to fall back to its built-in default.',
            },
          ]}
        />
      </section>

      {/* 0.5 MODE AVAILABILITY CONTROL (DISTINCT AMBER ACCENT THEME) */}
      <section
        aria-labelledby="decider-mode-control-heading"
        className="rounded-2xl bg-gradient-to-br from-[#1C160C] via-[#14120F] to-[#111114] border border-amber-500/40 p-4 sm:p-5 space-y-4 shadow-[0_18px_40px_-20px_rgba(245,158,11,0.2)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-amber-500/20 pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="decider-mode-control-heading"
                className="font-display text-base sm:text-lg font-bold text-amber-100 flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Student Mode Availability Control</span>
              </h3>
              {settingsDraft.disableBeforeExam ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                  Before Exam Disabled
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold">
                  All Modes Active (Default)
                </span>
              )}
            </div>
            <p className="text-xs text-amber-200/75">
              Control which quiz modes students can open on the College Decider entry screen (<code className="text-amber-100">&ldquo;Choose where you are right now&rdquo;</code>).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSaveEditableSettings()}
              disabled={
                settingsSaveState === 'saving' ||
                hasSettingsErrors ||
                contentLoadState === 'error' ||
                (!settingsDirty && contentLoadState === 'loaded')
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{settingsSaveState === 'saving' ? 'Saving...' : 'Save Mode Settings'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {/* Before Exam Mode Control Card */}
          <div
            className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
              settingsDraft.disableBeforeExam
                ? 'bg-amber-950/20 border-amber-500/40'
                : 'bg-black/40 border-white/[0.08]'
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-amber-300">
                  Mode A · Interest Quiz
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                    settingsDraft.disableBeforeExam
                      ? 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                      : 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                  }`}
                >
                  {settingsDraft.disableBeforeExam ? 'Disabled by Admin' : 'Enabled (Default)'}
                </span>
              </div>
              <h4 className="font-display text-base font-bold text-white">
                Before Exam Mode
              </h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                18 interest questions predicting the student&apos;s IISER preference order. When disabled, the Before Exam card appears dimmed with a &ldquo;Temporarily Closed by Admin&rdquo; badge, and student clicks are blocked.
              </p>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-300 font-medium">
                Student access:
              </span>
              <button
                type="button"
                onClick={() =>
                  updateSettingsField('disableBeforeExam', !settingsDraft.disableBeforeExam)
                }
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  settingsDraft.disableBeforeExam
                    ? 'bg-emerald-400 text-zinc-950 hover:bg-emerald-300'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/50'
                }`}
              >
                {settingsDraft.disableBeforeExam ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Re-enable Before Exam</span>
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5" />
                    <span>Disable Before Exam</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* After Exam Mode Status Card (Permanently Enabled) */}
          <div className="rounded-xl bg-black/40 border border-white/[0.08] p-4 flex flex-col justify-between gap-3.5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-blue-300">
                  Mode B · Counselling
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-[10.5px] font-bold inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Always Enabled (Protected)</span>
                </span>
              </div>
              <h4 className="font-display text-base font-bold text-white">
                After Exam Mode
              </h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Flagship after-exam counselling, exact marks, category ranking, chance labels, and downloadable PDF report. As specified, After Exam mode cannot be disabled by admin.
              </p>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs text-zinc-400">
              <span className="font-medium text-zinc-300">Protected Status:</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold font-mono text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Permanently Active</span>
              </span>
            </div>
          </div>
        </div>

        <p className="text-[11.5px] text-amber-200/80">
          Note: Click <strong>Save Mode Settings</strong> to publish this change to Firestore live.
        </p>
      </section>

      {/* 1. ACCESS CONTROL (DEFAULT: SUBSCRIBERS ONLY) */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-purple-300" />
              <span>Feature Access Control</span>
            </h3>
            <p className="text-xs text-zinc-400">
              By default strictly active verified subscribers can open College Decider and read premium cards.
            </p>
          </div>
          <button
            type="button"
            disabled={savingAccess}
            onClick={() => void handleSaveAccess()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingAccess ? 'Saving...' : 'Save Access Rules'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: 'subscribers_only',
                title: 'Subscribers Only (Default)',
                desc: 'Active verified non-suspended subscribers only.',
              },
              {
                id: 'subscribers_and_selected',
                title: 'Subscribers + Selected Users',
                desc: 'Subscribers plus specific user IDs toggled below.',
              },
              {
                id: 'all_verified',
                title: 'All Verified Users',
                desc: 'Open temporarily to every verified signed-in account.',
              },
            ] as { id: DeciderAccessMode; title: string; desc: string }[]
          ).map((opt) => {
            const active = accessConfig.accessMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccessConfig((prev) => ({ ...prev, accessMode: opt.id }))}
                className={`text-left rounded-xl p-3.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                    : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold flex items-center justify-between gap-2">
                  <span>{opt.title}</span>
                  {active && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </div>
                <p className="text-[11px] text-zinc-400 mt-1">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {accessConfig.accessMode === 'subscribers_and_selected' && (
          <div className="pt-2 space-y-3 border-t border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>
                  Selected Extra Users ({accessConfig.allowedUserIds.length} allowed)
                </span>
              </span>
              <input
                type="text"
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                placeholder="Filter users by email or name..."
                className="w-full sm:w-64 rounded-lg bg-black/40 border border-white/[0.12] px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
              {filteredUsers.map((u) => {
                const checked = accessConfig.allowedUserIds.includes(u.uid);
                return (
                  <label
                    key={u.uid}
                    className={`flex items-center gap-2 rounded-lg p-2 border text-xs cursor-pointer ${
                      checked
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-white'
                        : 'bg-white/[0.02] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setAccessConfig((prev) => ({
                          ...prev,
                          allowedUserIds: checked
                            ? prev.allowedUserIds.filter((id) => id !== u.uid)
                            : [...prev.allowedUserIds, u.uid],
                        }))
                      }
                      className="accent-emerald-400"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{u.displayName || 'Unnamed'}</div>
                      <div className="text-[10.5px] text-zinc-400 truncate">{u.email}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <AdminGuideDetails
          title="Admin Guide: Feature Access Control"
          points={[
            {
              label: 'Subscribers Only (Default)',
              text: 'Only active, verified, non-suspended NSICGP subscribers can open College Decider and download reports.',
            },
            {
              label: 'Subscribers + Selected Users',
              text: 'Lets you manually tick extra verified accounts below (useful for testing or special access) without changing their subscription.',
            },
            {
              label: 'All Verified Users',
              text: 'Opens the tool to every signed-in verified account. Use carefully if you want to keep it paid-only.',
            },
          ]}
          note="Remember to click Save Access Rules after changing the mode or ticking/unticking users."
        />
      </div>

      {/* 2. PREMIUM DATABASE CONTENT, 2027 SWITCH & TAG MATRIX */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-blue-300" />
              <span>Protected Database Content &amp; Verified 2027 Switch</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Stored securely in Firestore (`/collegeDeciderContent/main`) so non-subscribers cannot read it in code.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSeedInitialContent()}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.14] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
            >
              {content ? 'Reset / Load Default Seed' : 'Seed Initial 13 Cards & Guide'}
            </button>
            {content && (
              <button
                type="button"
                disabled={savingContent}
                onClick={() => void handleSaveContent()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-bold hover:bg-emerald-300 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingContent ? 'Publishing...' : 'Save Content to DB'}</span>
              </button>
            )}
          </div>
        </div>

        <AdminGuideDetails
          title="Admin Guide: Protected Database Content & Verified 2027 Switch"
          points={[
            {
              label: 'Verified for 2027 Rules Switch',
              text: 'When OFF, After-Exam students see the counselling notice line (from Editable settings at the top) and the Round Decision Guide (Float / Freeze / Reject / Withdraw) stays hidden. Turn ON only after 2027 official rules are checked.',
            },
            {
              label: 'Legacy Unverified Notice Text',
              text: 'Saved in the database for backwards compatibility, but students no longer read this box — edit the Counselling notice line in the top Editable settings panel instead.',
            },
            {
              label: 'Seat Acceptance Fee Note & Float Guide',
              text: 'Shown inside the After-Exam Round Decision Guide on screen only when the Verified for 2027 Rules Switch is ON.',
            },
            {
              label: 'Reset / Load Default Seed',
              text: 'Only loads built-in defaults into this editor on your screen. Nothing changes for students until you click Save Content to DB.',
            },
          ]}
          note="Saving here with Save Content to DB preserves the 9 fields from the top Editable settings panel so you will never accidentally overwrite them."
        />

        {!content ? (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-4 text-xs text-amber-200">
            No protected College Decider content document exists in Firestore yet. Click &ldquo;Seed Initial 13 Cards &amp; Guide&rdquo; and then &ldquo;Save Content to DB&rdquo; to publish it for subscribers.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Verified 2027 Switch + Deadlines + Fee Note */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="text-sm font-bold text-white block">
                      Verified for 2027 Rules Switch
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      When OFF, Mode B displays the counselling notice line and hides verdicts.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={content.verified2027}
                    onChange={(e) =>
                      updateContentDraft((prev) => ({
                        ...prev,
                        verified2027: e.target.checked,
                      }))
                    }
                    className="w-5 h-5 accent-emerald-400"
                  />
                </label>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-400 block">
                    Legacy Unverified Notice Text
                  </label>
                  <textarea
                    rows={2}
                    value={content.unverifiedBannerText}
                    onChange={(e) =>
                      updateContentDraft((prev) => ({
                        ...prev,
                        unverifiedBannerText: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-xs text-white"
                  />
                  <span className="text-[10.5px] text-zinc-500 block">
                    Students see the Counselling notice line from the Editable settings panel at the top.
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2.5">
                <label className="text-xs font-bold text-white block">
                  Seat Acceptance Fee Note &amp; Float Guide
                </label>
                <textarea
                  rows={2}
                  value={content.counselling.seatAcceptanceFeeNote}
                  onChange={(e) =>
                    updateContentDraft((prev) => ({
                      ...prev,
                      counselling: {
                        ...prev.counselling,
                        seatAcceptanceFeeNote: e.target.value,
                      },
                    }))
                  }
                  placeholder="Seat acceptance fee note"
                  className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={content.counselling.floatGuide}
                  onChange={(e) =>
                    updateContentDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, floatGuide: e.target.value },
                    }))
                  }
                  placeholder="Float guide"
                  className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="rounded-xl bg-emerald-500/[0.06] border border-emerald-400/25 px-4 py-3 text-xs text-emerald-100">
              Fees, minimum Class 12 marks, official links, counselling notice line, and other institutes note are edited in the <strong>Editable settings</strong> panel at the top of this page.
            </div>

            {/* Edit Individual College Card & Subject Tag Matrix (0-3) */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-bold text-white">
                  Edit College Card &amp; Tag Scores (0–3)
                </span>
                <select
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(Number(e.target.value))}
                  className="rounded-xl bg-black/60 border border-white/[0.15] px-3 py-2 text-xs font-semibold text-white"
                >
                  {DECIDER_PROGRAMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} · {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tag Matrix row for selected program */}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {TAG_LABELS.map(({ key, short }) => {
                  const val = content.tagMatrix?.[selectedCardId]?.[key] ?? 0;
                  return (
                    <div
                      key={key}
                      className="rounded-lg bg-black/40 border border-white/[0.1] p-2 text-center space-y-1"
                    >
                      <span className="text-[10px] font-mono text-zinc-400 block">{short}</span>
                      <select
                        value={val}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          updateContentDraft((prev) => {
                            const row = prev.tagMatrix[selectedCardId] ?? {
                              bio: 0,
                              che: 0,
                              phy: 0,
                              mat: 0,
                              env: 0,
                              cs: 0,
                              eng: 0,
                              eco: 0,
                            };
                            return {
                              ...prev,
                              tagMatrix: {
                                ...prev.tagMatrix,
                                [selectedCardId]: {
                                  ...row,
                                  [key]: num,
                                } as Record<TagKey, number>,
                              },
                            };
                          });
                        }}
                        className="w-full rounded bg-zinc-900 border border-white/10 text-xs font-bold text-white py-1 text-center"
                      >
                        {[0, 1, 2, 3].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>

              {activeCard && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="text-zinc-400 font-semibold block">What it offers</label>
                    <textarea
                      rows={2}
                      value={activeCard.whatItOffers}
                      onChange={(e) =>
                        updateContentDraft((prev) => ({
                          ...prev,
                          programCards: {
                            ...prev.programCards,
                            [selectedCardId]: {
                              ...activeCard,
                              whatItOffers: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-zinc-400 font-semibold block">Good for</label>
                    <textarea
                      rows={2}
                      value={activeCard.goodFor}
                      onChange={(e) =>
                        updateContentDraft((prev) => ({
                          ...prev,
                          programCards: {
                            ...prev.programCards,
                            [selectedCardId]: {
                              ...activeCard,
                              goodFor: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-zinc-400 font-semibold block">
                      Research areas (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={activeCard.researchAreas.join(', ')}
                      onChange={(e) =>
                        updateContentDraft((prev) => ({
                          ...prev,
                          programCards: {
                            ...prev.programCards,
                            [selectedCardId]: {
                              ...activeCard,
                              researchAreas: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            },
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-zinc-400 font-semibold block">
                      Check before choosing
                    </label>
                    <textarea
                      rows={2}
                      value={activeCard.checkBeforeChoosing}
                      onChange={(e) =>
                        updateContentDraft((prev) => ({
                          ...prev,
                          programCards: {
                            ...prev.programCards,
                            [selectedCardId]: {
                              ...activeCard,
                              checkBeforeChoosing: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-white"
                    />
                  </div>
                </div>
              )}

              <AdminGuideDetails
                title="Admin Guide: Edit College Card & Tag Scores (0–3)"
                summary="This box controls the descriptive text and subject-match wording for one college at a time."
                points={[
                  {
                    label: 'Tag Scores (0–3) do NOT change the ranking order',
                    text: 'They only control the subject-match explanation sentences inside the A4 preview and PDF (College-Specific Justification). 3 = strong match, 2 = supporting exposure, 1 = limited coverage, 0 = weak match. For secondary subjects, 2–3 counts as a good secondary fit while 0–1 says lightly represented.',
                  },
                  {
                    label: 'What the 8 tags stand for',
                    text: 'Bio = Biology, Chem = Chemistry, Physics = Physics, Maths = Mathematics, Earth = Earth & Climate, CS/Data = Coding & Data, Engg = Engineering, Econ = Economics.',
                  },
                  {
                    label: 'What it offers',
                    text: 'Shown on the student results screen (expanded card) AND in the A4 preview / PDF.',
                  },
                  {
                    label: 'Research areas (comma-separated)',
                    text: 'Shown as bullets on the student results screen, and as "Key areas: ..." (first 5 items) in the A4 preview / PDF.',
                  },
                  {
                    label: 'Good for',
                    text: 'Shown on the student results screen (expanded card) only. Not printed in the PDF justification paragraph.',
                  },
                  {
                    label: 'Check before choosing',
                    text: 'Shown on the student results screen AND in the A4 preview / PDF.',
                  },
                ]}
                note="Safe to edit: changing 0–3 Tag Scores will never break preference ordering, eligibility rules, or cutoffs. Click Save Content to DB after editing."
              />
            </div>

            {/* Per-College Subject Strength Cards (0–5) — Optional Gentle Algorithm Control */}
            {(() => {
              const nudgeConfig = content.counselling.subjectStrengthNudge ?? {
                enabled: false,
                scores: {},
              };
              const visiblePrograms = DECIDER_PROGRAMS.filter((p) =>
                strengthFilter === 'all' ? true : p.degreeGroup === strengthFilter
              );
              return (
                <div className="rounded-xl bg-emerald-500/[0.03] border border-emerald-400/25 p-4 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          Per-College Subject Strength Cards (0–5)
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold border bg-blue-500/15 border-blue-400/35 text-blue-200">
                          Justification &amp; Badges Only
                        </span>
                        {contentDirty && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10.5px] font-bold">
                            Unsaved changes
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">
                        Separate 0–5 card for each of the 13 programmes. <strong className="text-zinc-200">Does NOT change the preference order</strong> — only updates the College-Specific Justification wording and the green (1st priority) / blue (2nd priority) circles beside institute names on screen, preview, and PDF.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateContentDraft((prev) => ({
                            ...prev,
                            counselling: {
                              ...prev.counselling,
                              subjectStrengthNudge: {
                                enabled: prev.counselling.subjectStrengthNudge?.enabled ?? false,
                                scores: {},
                              },
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/[0.14] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset all to 3</span>
                      </button>

                      <button
                        type="button"
                        disabled={savingContent}
                        onClick={() => void handleSaveContent()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-400 text-zinc-950 text-xs font-bold hover:bg-emerald-300 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingContent ? 'Publishing...' : 'Save Content to DB'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter pills */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'All (13)' },
                          { id: 'bs_ms', label: 'BS-MS (8)' },
                          { id: 'btech', label: 'B.Tech (3)' },
                          { id: 'bs_econ', label: 'BS Econ (2)' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setStrengthFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors ${
                            strengthFilter === tab.id
                              ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                              : 'bg-white/[0.03] border-white/[0.1] text-zinc-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <span className="text-zinc-400">
                      0 Weak · 1–2 Limited · <strong className="text-zinc-200">3 Supporting (no circle)</strong> · 4–5 Strong (shows circle)
                    </span>
                  </div>

                  {/* 13 Separate College Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {visiblePrograms.map((prog) => {
                      const rowScores = nudgeConfig.scores?.[prog.id] ?? {};
                      const hasCustomValue = TAG_LABELS.some(
                        ({ key }) => typeof rowScores[key] === 'number' && rowScores[key] !== 3
                      );
                      const groupLabel =
                        prog.degreeGroup === 'bs_ms'
                          ? 'BS-MS'
                          : prog.degreeGroup === 'btech'
                            ? 'B.Tech'
                            : 'BS Econ';
                      return (
                        <div
                          key={prog.id}
                          className={`rounded-xl border p-3 space-y-2.5 ${
                            hasCustomValue
                              ? 'bg-black/50 border-emerald-400/35'
                              : 'bg-black/35 border-white/[0.1]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10.5px] font-mono text-zinc-400">
                                  #{prog.id}
                                </span>
                                <span className="text-xs font-bold text-white truncate">
                                  {prog.shortName}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] text-zinc-300 font-semibold">
                                  {groupLabel}
                                </span>
                                {prog.mathsRequired && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] text-amber-200 font-semibold">
                                    Maths req.
                                  </span>
                                )}
                                {hasCustomValue && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[10px] text-emerald-200 font-semibold">
                                    Edited
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!hasCustomValue}
                              onClick={() =>
                                updateContentDraft((prev) => {
                                  const prevNudge = prev.counselling.subjectStrengthNudge ?? {
                                    enabled: false,
                                    scores: {},
                                  };
                                  const nextScores = { ...prevNudge.scores };
                                  delete nextScores[prog.id];
                                  return {
                                    ...prev,
                                    counselling: {
                                      ...prev.counselling,
                                      subjectStrengthNudge: {
                                        ...prevNudge,
                                        scores: nextScores,
                                      },
                                    },
                                  };
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[10.5px] text-zinc-300 hover:bg-white/[0.12] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                            >
                              Reset
                            </button>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5">
                            {TAG_LABELS.map(({ key, short }) => {
                              const rawVal = rowScores[key];
                              const val =
                                typeof rawVal === 'number' && Number.isFinite(rawVal)
                                  ? Math.max(0, Math.min(5, Math.round(rawVal)))
                                  : 3;
                              return (
                                <label
                                  key={key}
                                  className="rounded-lg bg-white/[0.03] border border-white/[0.07] p-1.5 text-center space-y-1 cursor-pointer"
                                >
                                  <span className="text-[9.5px] font-mono text-zinc-400 block truncate">
                                    {short}
                                  </span>
                                  <select
                                    aria-label={`${prog.name} ${short} strength score`}
                                    value={val}
                                    onChange={(e) => {
                                      const nextNum = Number(e.target.value);
                                      updateContentDraft((prev) => {
                                        const prevNudge = prev.counselling.subjectStrengthNudge ?? {
                                          enabled: false,
                                          scores: {},
                                        };
                                        const nextRow = { ...(prevNudge.scores[prog.id] ?? {}) };
                                        if (nextNum === 3) {
                                          delete nextRow[key];
                                        } else {
                                          nextRow[key] = nextNum;
                                        }
                                        const nextScores = { ...prevNudge.scores };
                                        if (Object.keys(nextRow).length === 0) {
                                          delete nextScores[prog.id];
                                        } else {
                                          nextScores[prog.id] = nextRow;
                                        }
                                        return {
                                          ...prev,
                                          counselling: {
                                            ...prev.counselling,
                                            subjectStrengthNudge: {
                                              ...prevNudge,
                                              scores: nextScores,
                                            },
                                          },
                                        };
                                      });
                                    }}
                                    className={`w-full rounded border text-[11px] font-bold py-0.5 text-center ${getStrengthToneClass(val)}`}
                                  >
                                    {[0, 1, 2, 3, 4, 5].map((n) => (
                                      <option key={n} value={n} className="bg-zinc-900 text-white">
                                        {n}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <AdminGuideDetails
                    title="Admin Guide: How Per-College Subject Strength Cards (0–5) Work"
                    summary="These 0–5 cards NEVER change the ranking algorithm or preference order — all orders stay strictly on the default rules. They only affect the College-Specific Justification sentences and the small coloured circles beside institute names."
                    points={[
                      {
                        label: 'Green & Blue circles next to institute names',
                        text: 'On the student screen, A4 preview, and downloaded PDF (in both preference orders), a small GREEN circle marks an institute strong in the student’s 1st priority subject, and a small BLUE circle marks an institute strong in the student’s 2nd priority subject. Both appear only when the institute is strong in both.',
                      },
                      {
                        label: 'Subject codes inside the circles',
                        text: 'B = Biology, C = Chemistry, P = Physics, M = Maths, ES = Earth & Climate, CS = Coding & Data, E = Engineering, EC = Economics.',
                      },
                      {
                        label: 'How each 0–5 score behaves',
                        text: '4 or 5 = Strong (shows the green/blue circle AND strong match text in College-Specific Justification). 3 = Supporting coursework (no circle). 1–2 = Limited coverage (no circle). 0 = Weak match (no circle).',
                      },
                      {
                        label: 'When a score is left at default (unset)',
                        text: 'If you have not customized a college/subject here yet, the badge and justification automatically fall back to the 0–3 Tag Score above (where 3 = strong and shows the circle).',
                      },
                    ]}
                    note="Nothing here alters preference order, eligibility, explicit picks, or cutoffs. Click Save Content to DB after making edits."
                  />
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* 3. STUDENT USAGE LIST */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex flex-wrap items-center gap-2">
              <span>Student Usage List ({usageRecords.length})</span>
              {unreadUsageCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-zinc-950 text-[10.5px] font-bold">
                  {unreadUsageCount} new
                </span>
              )}
            </h3>
            <p className="text-xs text-zinc-400">
              Deleting removes only College Decider usage and saved answers/order. Account, subscription, and payment records are never affected.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={usageSearch}
              onChange={(e) => setUsageSearch(e.target.value)}
              placeholder="Search name, email, or BE/AE code..."
              className="w-full rounded-lg bg-black/40 border border-white/[0.12] pl-8 pr-3 py-1.5 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/25 px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-200/90">
                Before-Exam Codes Issued
              </p>
              <p className="text-[10.5px] font-mono text-zinc-400">Format: NSI27-BE-001</p>
            </div>
            <span className="text-2xl font-bold font-mono text-amber-200 tabular-nums">
              {modeCounters.beforeExamIssued}
            </span>
          </div>
          <div className="rounded-xl bg-purple-500/[0.08] border border-purple-400/25 px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-purple-200/90">
                After-Exam Codes Issued
              </p>
              <p className="text-[10.5px] font-mono text-zinc-400">Format: NSI27-AE-0001</p>
            </div>
            <span className="text-2xl font-bold font-mono text-purple-200 tabular-nums">
              {modeCounters.afterExamIssued}
            </span>
          </div>
        </div>

        {filteredUsage.length === 0 ? (
          <p className="text-xs text-zinc-400">No student usage records found yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredUsage.map((u) => {
              const isBusy = usageBusyUid === u.userId;
              const isConfirming = confirmDeleteUid === u.userId;
              return (
                <div
                  key={u.userId}
                  className={`rounded-xl border p-3.5 text-xs flex flex-wrap items-center justify-between gap-3 ${
                    u.adminSeen
                      ? 'bg-white/[0.03] border-white/[0.08]'
                      : 'bg-emerald-500/[0.07] border-emerald-400/35'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white truncate">
                        {u.studentName || 'Aspirant'}
                      </span>
                      {!u.adminSeen && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-400 text-zinc-950 text-[10px] font-bold uppercase">
                          new
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10.5px] text-zinc-200">
                        {u.usedCollegeDecider ? 'Used College Decider' : 'Pending'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                          u.pdfDownloaded
                            ? 'bg-blue-500/20 text-blue-200'
                            : 'bg-white/[0.06] text-zinc-400'
                        }`}
                      >
                        PDF: {u.pdfDownloaded ? 'Downloaded' : 'Not yet'}
                      </span>
                      {(() => {
                        const codeRec = codeRecordByUid.get(u.userId);
                        return (
                          <>
                            {codeRec?.beforeExamLatestCode && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[10.5px] font-mono text-amber-200">
                                BE: {codeRec.beforeExamLatestCode}
                              </span>
                            )}
                            {codeRec?.afterExamLatestCode && (
                              <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-[10.5px] font-mono text-purple-200">
                                AE: {codeRec.afterExamLatestCode}
                              </span>
                            )}
                            {codeRec?.legacyCode && (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10.5px] font-mono text-zinc-300">
                                Legacy: {codeRec.legacyCode}
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    <div className="text-[11px] text-zinc-400 break-all">
                      {u.email} · Last used: {formatUsageDate(u.lastUsedAt)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!u.adminSeen && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleMarkUsageSeen(u.userId)}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/[0.15] hover:bg-white/[0.16] text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        Mark seen
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDeleteDeciderData(u)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? 'Deleting...' : 'Confirm delete'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteUid(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.12] text-[11px] text-zinc-200 cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteUid(u.userId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-400/35 hover:bg-red-500/25 text-[11px] font-semibold text-red-200 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete data</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <AdminGuideDetails
          title="Admin Guide: Student Usage List"
          points={[
            {
              label: 'New badge & Mark seen',
              text: 'Highlights students who used College Decider recently. Clicking Mark seen only clears the green "new" badge for your admin view.',
            },
            {
              label: 'PDF status',
              text: 'Shows whether that student has clicked Download PDF at least once.',
            },
            {
              label: 'Delete data',
              text: 'Permanently removes only that student’s College Decider usage row, saved quiz answers, and saved preference order. Their account, subscription, and payment history are never touched.',
            },
          ]}
        />
      </div>

      {/* 4. SUBMITTED STUDENT QUESTIONNAIRES */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold text-white">
            Student Counselling Submissions ({submissions.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={subSearch}
              onChange={(e) => setSubSearch(e.target.value)}
              placeholder="Search name, code, state, category..."
              className="w-full rounded-lg bg-black/40 border border-white/[0.12] pl-8 pr-3 py-1.5 text-xs text-white"
            />
          </div>
        </div>

        {filteredSubmissions.length === 0 ? (
          <p className="text-xs text-zinc-400">No student counselling submissions found yet.</p>
        ) : (
          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {filteredSubmissions.map((sub) => {
              const top3Names = sub.finalOrderIds
                .slice(0, 3)
                .map((id) => DECIDER_PROGRAMS.find((p) => p.id === id)?.shortName || `#${id}`)
                .join(' → ');
              return (
                <div
                  key={sub.ownerId}
                  className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{sub.studentName || 'Unnamed'}</span>
                      {(() => {
                        const codeRec = codeRecordByUid.get(sub.ownerId);
                        const beCode = codeRec?.beforeExamLatestCode || sub.beforeExamCode;
                        const aeCode = codeRec?.afterExamLatestCode || sub.afterExamCode;
                        const legacyCode =
                          codeRec?.legacyCode ||
                          (sub.counsellingCode &&
                          sub.counsellingCode !== beCode &&
                          sub.counsellingCode !== aeCode
                            ? sub.counsellingCode
                            : undefined);
                        if (!beCode && !aeCode && !legacyCode) {
                          return (
                            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-[10.5px] font-mono text-purple-200">
                              Code: Not recorded
                            </span>
                          );
                        }
                        return (
                          <>
                            {beCode && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[10.5px] font-mono text-amber-200">
                                BE: {beCode}
                              </span>
                            )}
                            {aeCode && (
                              <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-[10.5px] font-mono text-purple-200">
                                AE: {aeCode}
                              </span>
                            )}
                            {legacyCode && (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10.5px] font-mono text-zinc-300">
                                Code: {legacyCode}
                              </span>
                            )}
                          </>
                        );
                      })()}
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10.5px] text-zinc-200">
                        {sub.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                      </span>
                      {sub.category && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-[10.5px] text-blue-200">
                          {sub.category}
                        </span>
                      )}
                      {sub.marks !== null && (
                        <span className="text-[11px] font-mono text-emerald-300">
                          Exam: {sub.marks}/240 {sub.crlRank ? `(CRL ${sub.crlRank})` : ''}
                        </span>
                      )}
                      {sub.expectedMarks !== null && (
                        <span className="text-[11px] font-mono text-sky-300">
                          Expected: {sub.expectedMarks}/240
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      {sub.homeState || 'State unset'} · Maths: {sub.hasClass12Maths ? 'Yes' : 'No'}
                    </span>
                  </div>

                  {top3Names && (
                    <div className="text-zinc-300">
                      <strong className="text-zinc-400">Your Top 3:</strong> {top3Names}
                    </div>
                  )}

                  {(sub.economicsInterest || sub.cdsPreference || sub.btechFallback) && (
                    <div className="flex flex-wrap gap-2 text-[11px] text-zinc-300">
                      {sub.economicsInterest && sub.economicsInterest !== 'skip' && (
                        <span className="px-2 py-0.5 rounded bg-white/[0.06]">
                          Econ: {sub.economicsInterest}
                        </span>
                      )}
                      {sub.cdsPreference && sub.cdsPreference !== 'skip' && (
                        <span className="px-2 py-0.5 rounded bg-white/[0.06]">
                          CDS: {sub.cdsPreference}
                        </span>
                      )}
                      {sub.btechFallback && sub.btechFallback !== 'skip' && (
                        <span className="px-2 py-0.5 rounded bg-white/[0.06]">
                          B.Tech fallback: {sub.btechFallback}
                        </span>
                      )}
                    </div>
                  )}

                  {sub.notes && (
                    <div className="rounded-lg bg-black/40 border border-white/[0.06] p-2 text-zinc-200">
                      <strong className="text-zinc-400">Note:</strong> {sub.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <AdminGuideDetails
          title="Admin Guide: Student Counselling Submissions"
          points={[
            {
              label: 'What appears here',
              text: 'Read-only list of students who agreed to save their quiz answers to the cloud. Shows their counselling code, mode (Before/After Exam), category, marks/rank, domicile state, Maths status, Top 3, and optional notes.',
            },
            {
              label: 'Searching',
              text: 'Search by student name, counselling code (for example NSI-XXXXXX), state, category, or words in their note.',
            },
          ]}
        />
      </div>

      <AdminSystem3Directory onNotify={onNotify} />
    </div>
  );
}
