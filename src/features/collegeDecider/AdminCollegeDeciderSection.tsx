import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { AdminUserRow } from '../../services/sparkAdmin';
import { DECIDER_PROGRAMS, TAG_LABELS } from './programs';
import {
  adminLoadDeciderSubmissions,
  adminSaveDeciderAccessConfig,
  adminSavePremiumDeciderContent,
  DEFAULT_ACCESS_CONFIG,
  loadDeciderAccessConfig,
  loadPremiumDeciderContent,
} from './storage';
import type {
  DeciderAccessConfig,
  DeciderAccessMode,
  DeciderSubmissionRecord,
  PremiumDeciderContent,
  TagKey,
} from './types';

interface AdminCollegeDeciderSectionProps {
  adminUid: string;
  users: AdminUserRow[];
  onNotify: (msg: string) => void;
}

export function AdminCollegeDeciderSection({
  adminUid,
  users,
  onNotify,
}: AdminCollegeDeciderSectionProps) {
  const [loading, setLoading] = useState(true);
  const [savingAccess, setSavingAccess] = useState(false);
  const [savingContent, setSavingContent] = useState(false);

  const [accessConfig, setAccessConfig] = useState<DeciderAccessConfig>(DEFAULT_ACCESS_CONFIG);
  const [userFilter, setUserFilter] = useState('');

  const [content, setContent] = useState<PremiumDeciderContent | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<number>(1);
  const [submissions, setSubmissions] = useState<DeciderSubmissionRecord[]>([]);
  const [subSearch, setSubSearch] = useState('');

  const loadAllDeciderAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, loadedContent, subsList] = await Promise.all([
        loadDeciderAccessConfig(true),
        loadPremiumDeciderContent(true),
        adminLoadDeciderSubmissions(),
      ]);
      setAccessConfig(cfg);
      setContent(loadedContent);
      setSubmissions(subsList);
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

  const handleSeedInitialContent = async () => {
    try {
      const mod = await import('./adminSeed');
      setContent(structuredClone(mod.INITIAL_PREMIUM_DECIDER_CONTENT));
      onNotify(
        'Default 13 College Cards & Counselling Guide loaded into editor. Click Save Content to publish to Firestore.'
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
      const saved = await adminSavePremiumDeciderContent(adminUid, content);
      setContent(saved);
      onNotify('Premium College Decider content & tag matrix published to Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save content.');
    } finally {
      setSavingContent(false);
    }
  };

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

  const filteredSubmissions = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    if (!q) return submissions;
    return submissions.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.homeState.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
    );
  }, [submissions, subSearch]);

  const activeCard = content?.programCards?.[selectedCardId];

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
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
                      When OFF, Mode B displays &ldquo;2027 rules not yet confirmed&rdquo; and hides verdicts.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={content.verified2027}
                    onChange={(e) =>
                      setContent((prev) =>
                        prev ? { ...prev, verified2027: e.target.checked } : prev
                      )
                    }
                    className="w-5 h-5 accent-emerald-400"
                  />
                </label>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-zinc-400 block">
                    Unverified Notice Text
                  </label>
                  <textarea
                    rows={2}
                    value={content.unverifiedBannerText}
                    onChange={(e) =>
                      setContent((prev) =>
                        prev ? { ...prev, unverifiedBannerText: e.target.value } : prev
                      )
                    }
                    className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-xs text-white"
                  />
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
                    setContent((prev) =>
                      prev
                        ? {
                            ...prev,
                            counselling: {
                              ...prev.counselling,
                              seatAcceptanceFeeNote: e.target.value,
                            },
                          }
                        : prev
                    )
                  }
                  placeholder="Seat acceptance fee note"
                  className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2 text-xs text-white"
                />
                <textarea
                  rows={2}
                  value={content.counselling.floatGuide}
                  onChange={(e) =>
                    setContent((prev) =>
                      prev
                        ? {
                            ...prev,
                            counselling: { ...prev.counselling, floatGuide: e.target.value },
                          }
                        : prev
                    )
                  }
                  placeholder="Float guide"
                  className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2 text-xs text-white"
                />
              </div>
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
                          setContent((prev) => {
                            if (!prev) return prev;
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
                        setContent((prev) =>
                          prev
                            ? {
                                ...prev,
                                programCards: {
                                  ...prev.programCards,
                                  [selectedCardId]: {
                                    ...activeCard,
                                    whatItOffers: e.target.value,
                                  },
                                },
                              }
                            : prev
                        )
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
                        setContent((prev) =>
                          prev
                            ? {
                                ...prev,
                                programCards: {
                                  ...prev.programCards,
                                  [selectedCardId]: {
                                    ...activeCard,
                                    goodFor: e.target.value,
                                  },
                                },
                              }
                            : prev
                        )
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
                        setContent((prev) =>
                          prev
                            ? {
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
                              }
                            : prev
                        )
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
                        setContent((prev) =>
                          prev
                            ? {
                                ...prev,
                                programCards: {
                                  ...prev.programCards,
                                  [selectedCardId]: {
                                    ...activeCard,
                                    checkBeforeChoosing: e.target.value,
                                  },
                                },
                              }
                            : prev
                        )
                      }
                      className="w-full rounded-lg bg-black/40 border border-white/[0.12] p-2.5 text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3. SUBMITTED STUDENT QUESTIONNAIRES */}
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
              placeholder="Search name, state, category..."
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
                      <strong className="text-zinc-400">Predicted Top 3:</strong> {top3Names}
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
      </div>
    </div>
  );
}
