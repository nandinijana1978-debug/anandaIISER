import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Briefcase,
  Check,
  Compass,
  GraduationCap,
  Home,
  Layers,
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { PageId } from '../data/iatxPortalData';
import { useFirebase } from './FirebaseProvider';
import {
  adminSaveNavbarConfig,
  type CareerGate,
  DEFAULT_CAREER_GATE,
  DEFAULT_NAVBAR_ITEMS,
  getNavTargetLabel,
  loadNavbarConfig,
  NavItemConfig,
  SWAPPABLE_SLOT_TARGET_LABELS,
} from '../services/navbarConfig';
import { isCareerGateActive } from '../services/career';

interface AdminNavbarSectionProps {
  onSaved?: () => void;
  onError?: (err: string) => void;
}

const PAGE_ICONS: Record<string, typeof Home> = {
  home: Home,
  counselling: Compass,
  institutes: GraduationCap,
  'internship-hunt': Briefcase,
  'notice-board': Bell,
  'college-space': BookOpen,
  subscription: Sparkles,
  'rank-predictor': Target,
  'college-decider': ShieldCheck,
};

export function AdminNavbarSection({ onSaved, onError }: AdminNavbarSectionProps) {
  const { user } = useFirebase();
  const [items, setItems] = useState<NavItemConfig[]>(DEFAULT_NAVBAR_ITEMS);
  const [initialItems, setInitialItems] = useState<NavItemConfig[]>(DEFAULT_NAVBAR_ITEMS);
  const [careerGate, setCareerGate] = useState<CareerGate>(DEFAULT_CAREER_GATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Load existing configuration on mount
  useEffect(() => {
    let active = true;
    const fetchConfig = async () => {
      setLoading(true);
      try {
        const config = await loadNavbarConfig();
        if (active) {
          setItems(config.items);
          setInitialItems(config.items);
          setCareerGate(config.careerGate || DEFAULT_CAREER_GATE);
        }
      } catch (err) {
        if (active) {
          onError?.(err instanceof Error ? err.message : 'Failed to load navigation configuration');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchConfig();
    return () => {
      active = false;
    };
  }, [onError]);

  // Check if current draft differs from saved configuration
  const hasChanges = useMemo(() => {
    if (items.length !== initialItems.length) return true;
    return items.some((item, idx) => {
      const orig = initialItems[idx];
      return (
        !orig ||
        item.slotId !== orig.slotId ||
        item.targetPage !== orig.targetPage
      );
    });
  }, [items, initialItems]);

  // Number of swapped buttons
  const swappedCount = useMemo(() => {
    return items.filter((item) => {
      const def = DEFAULT_NAVBAR_ITEMS.find((d) => d.slotId === item.slotId);
      return def && item.targetPage !== def.targetPage;
    }).length;
  }, [items]);

  // Move item up in the navigation order
  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setSaveSuccess(false);
  };

  // Move item down in the navigation order
  const handleMoveDown = (index: number) => {
    if (index >= items.length - 1) return;
    setItems((prev) => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
    setSaveSuccess(false);
  };

  // Change target page for an allowed swappable slot
  const handleTargetChange = (slotId: string, newTarget: PageId) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.slotId !== slotId) return item;
        return {
          ...item,
          targetPage: newTarget,
          label: getNavTargetLabel(newTarget, item.label),
        };
      })
    );
    setSaveSuccess(false);
  };

  // Reset to default out-of-the-box navigation
  const handleResetToDefault = () => {
    setItems(DEFAULT_NAVBAR_ITEMS);
    setSaveSuccess(false);
  };

  // Discard changes and revert to last saved state
  const handleDiscard = () => {
    setItems(initialItems);
    setSaveSuccess(false);
  };

  // Save changes to Firestore and localStorage
  const handleSave = async () => {
    if (!user) {
      onError?.('You must be signed in as administrator to save navigation bar settings.');
      return;
    }

    setSaving(true);
    setSaveSuccess(false);
    try {
      const updated = await adminSaveNavbarConfig(user.uid, items, careerGate);
      setItems(updated.items);
      setInitialItems(updated.items);
      setSaveSuccess(true);
      onSaved?.();
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Unable to save navigation configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-zinc-900/60 border border-white/[0.08] text-center">
        <RefreshCw className="w-6 h-6 mx-auto animate-spin text-zinc-400 mb-2" />
        <p className="text-xs text-zinc-400">Loading navigation bar settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-white/[0.05] to-white/[0.02] border border-white/[0.08] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-blue-500/10 border border-blue-500/25 text-blue-400 text-[11px] font-semibold uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5" />
              <span>Navbar Structural Controls</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Navigation Bar Architecture
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-3xl leading-relaxed">
              Reorder menu links and replace three allowed buttons (<span className="text-zinc-200 font-medium">Institutes</span>,{' '}
              <span className="text-zinc-200 font-medium">Internship Hunt</span>, and{' '}
              <span className="text-zinc-200 font-medium">College Space</span>) with conversion entry buttons (<span className="text-amber-300 font-medium">Rank Predictor</span> or{' '}
              <span className="text-amber-300 font-medium">College Decider</span>). Changes persist live across desktop and mobile.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] border border-white/[0.08] text-zinc-300">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span className="tabular-nums font-semibold">{items.length}</span> Active Items
            </span>
            {swappedCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300">
                <Target className="w-3.5 h-3.5" />
                <span className="tabular-nums">{swappedCount}</span> Swapped
              </span>
            )}
          </div>
        </div>

        {/* Live Preview Strip */}
        <div className="mt-5 pt-5 border-t border-white/[0.08]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 uppercase tracking-wide">
              <LayoutGrid className="w-3.5 h-3.5 text-zinc-400" />
              Live Header Mockup (Active Order)
            </span>
            <span className="text-[11px] text-zinc-400">Desktop & Mobile Navigation Order</span>
          </div>

          <div className="p-3 rounded-xl bg-[#09090B]/90 border border-white/[0.1] overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 min-w-max">
              <div className="px-2.5 py-1 text-xs font-bold text-white tracking-wider border-r border-white/10 pr-3 mr-1">
                IATX
              </div>
              {items.map((item, idx) => {
                const Icon = PAGE_ICONS[item.targetPage] || Home;
                const def = DEFAULT_NAVBAR_ITEMS.find((d) => d.slotId === item.slotId);
                const isSwapped = def && item.targetPage !== def.targetPage;

                return (
                  <div
                    key={item.slotId}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      isSwapped
                        ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                        : 'bg-white/[0.06] border-white/[0.12] text-zinc-200'
                    }`}
                  >
                    <span className="text-[10px] text-zinc-400 font-mono tabular-nums">#{idx + 1}</span>
                    <Icon className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{item.label}</span>
                    {isSwapped && (
                      <span className="text-[10px] font-semibold text-amber-300/90">(Swapped)</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Order & Swap Table */}
      <div className="rounded-2xl bg-zinc-950/80 border border-white/[0.08] overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
          <div>
            <h3 className="text-sm font-semibold text-white">Navigation Sequence & Slot Replacements</h3>
            <p className="text-xs text-zinc-400">
              Use Move Up and Move Down to reorder links. Select replacement buttons for allowed swappable slots.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetToDefault}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 bg-white/[0.04] border border-white/[0.1] hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Defaults</span>
          </button>
        </div>

        <div className="divide-y divide-white/[0.06]">
          {items.map((item, index) => {
            const Icon = PAGE_ICONS[item.targetPage] || Home;
            const def = DEFAULT_NAVBAR_ITEMS.find((d) => d.slotId === item.slotId);
            const isSwapped = def && item.targetPage !== def.targetPage;
            const isFirst = index === 0;
            const isLast = index === items.length - 1;

            return (
              <div
                key={item.slotId}
                className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isSwapped ? 'bg-amber-950/10' : 'hover:bg-white/[0.015]'
                }`}
              >
                {/* Left: Position & Item Info */}
                <div className="flex items-center gap-3 min-w-[240px]">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/[0.1] text-zinc-300 font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                    {index + 1}
                  </div>

                  <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center shrink-0 text-zinc-300">
                    <Icon className="w-4 h-4" />
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{item.label}</span>
                      {item.isSwappable ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                          <Check className="w-3 h-3" />
                          <span>Swappable Slot</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-medium bg-white/[0.04] border border-white/[0.08] text-zinc-400">
                          Fixed Route
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      Base slot ID:{' '}
                      <code className="text-zinc-300 font-mono text-[11px] bg-black/40 px-1.5 py-0.5 rounded">
                        {item.slotId}
                      </code>
                      {isSwapped && def && (
                        <span className="text-amber-400 font-medium ml-2">
                          (Swapped from original {def.label})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Middle: Slot Replacement Dropdown (if swappable) */}
                <div className="flex items-center gap-3">
                  {item.isSwappable ? (
                    <div className="w-full md:w-auto">
                      <label className="block text-[11px] font-medium text-zinc-400 uppercase tracking-wider mb-1 md:hidden">
                        Replacement Option
                      </label>
                      <select
                        value={item.targetPage}
                        onChange={(e) => handleTargetChange(item.slotId, e.target.value as PageId)}
                        className="w-full md:w-60 bg-zinc-900 border border-white/[0.16] hover:border-white/30 text-white rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer transition-colors"
                      >
                        <option value={item.slotId}>
                          Default ({SWAPPABLE_SLOT_TARGET_LABELS[item.slotId] || item.slotId})
                        </option>
                        {item.slotId === 'college-space' && (
                          <option value="career" disabled={!isCareerGateActive(careerGate)}>
                            {isCareerGateActive(careerGate)
                              ? 'Career (Entry to /career — Live)'
                              : 'Career (Enable in Career tab first)'}
                          </option>
                        )}
                        <option value="rank-predictor">
                          Rank Predictor (Entry to /rank-predictor)
                        </option>
                        <option value="college-decider">
                          College Decider (Entry to /college-decider)
                        </option>
                      </select>
                      {item.slotId === 'college-space' && !isCareerGateActive(careerGate) && (
                        <p className="mt-1 text-[10.5px] text-zinc-500">
                          Career can replace College Space only while enabled and unexpired in the Career tab.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-400 italic">
                      Locked to route <code className="text-zinc-300 font-mono font-normal">/{item.targetPage}</code>
                    </div>
                  )}
                </div>

                {/* Right: Reorder Up / Down Controls */}
                <div className="flex items-center gap-1.5 self-end md:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveUp(index)}
                    disabled={isFirst}
                    title="Move higher in navigation bar"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.04] border border-white/[0.1] text-zinc-200 hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>Up</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMoveDown(index)}
                    disabled={isLast}
                    title="Move lower in navigation bar"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.04] border border-white/[0.1] text-zinc-200 hover:bg-white/[0.1] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>Down</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-white/[0.02] border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            {saveSuccess ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                <Check className="w-4 h-4" />
                <span>Saved live to Firebase Firestore! Active on mobile and desktop.</span>
              </span>
            ) : hasChanges ? (
              <span className="text-amber-400 font-medium">
                Unsaved changes. Click Save Navigation Settings to apply to live visitors.
              </span>
            ) : (
              <span className="text-zinc-400">
                Navigation configuration is up to date and synced.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            {hasChanges && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 border border-white/[0.1] transition-colors cursor-pointer disabled:opacity-50"
              >
                Discard
              </button>
            )}

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !hasChanges}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving to Firebase...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Navigation Settings</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
