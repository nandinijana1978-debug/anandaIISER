import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Info,
  Layers,
  Lock,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  type HeroActionButtonConfig,
  type PeakCounsellingConfig,
  type PeakExamTabUpdate,
  type PeakImportantRound,
  type PeakPerkItem,
  adminPublishPeakCounsellingConfig,
  adminSavePeakCounsellingDraft,
  DEFAULT_PEAK_COUNSELLING_CONFIG,
  DEFAULT_PEAK_PERKS,
  getAlmightyPeakPreset,
  resolveNestEoiStatus,
  resolvePerkAssetUrl,
  resolvePlaceholders,
  NSICGP_STATS_CARD_THEME_OPTIONS,
  sanitizeNsicgpStatsCardTheme,
} from '../services/peakCounselling';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import { PeakEnrollModal } from './PeakEnrollModal';
import { AnimatedPriceCounter, NsicgpStatsArtCard } from './CounsellingArtwork';

interface AdminPeakCounsellingSectionProps {
  adminUid: string;
  initialConfig: PeakCounsellingConfig;
  onConfigSaved: (saved: PeakCounsellingConfig) => void;
  onNotify: (msg: string) => void;
}

export function AdminPeakCounsellingSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminPeakCounsellingSectionProps) {
  const { config: nsicgpConfig, priceLabel } = useNsicgpConfig();

  // Working draft state
  const [draft, setDraft] = useState<PeakCounsellingConfig>(() =>
    JSON.parse(JSON.stringify(initialConfig || DEFAULT_PEAK_COUNSELLING_CONFIG))
  );

  // Original snapshot for dirty tracking
  const [cleanSnapshot, setCleanSnapshot] = useState<string>(() =>
    JSON.stringify(initialConfig || DEFAULT_PEAK_COUNSELLING_CONFIG)
  );

  const [saving, setSaving] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>('none');
  const [previewViewMode, setPreviewViewMode] = useState<'peak' | 'default'>('peak');
  const [openSection, setOpenSection] = useState<string>('hero-left');

  // Interactive Live Test Modals
  const [testEnrollModalOpen, setTestEnrollModalOpen] = useState(false);
  const [testDatesModalOpen, setTestDatesModalOpen] = useState(false);

  const isDirty = JSON.stringify(draft) !== cleanSnapshot;

  // 1-Click Almighty Button
  const handleApplyAlmightyPreset = () => {
    const updated = getAlmightyPeakPreset(draft);
    setDraft(updated);
    onNotify('⚡ Almighty Peak Counselling preset applied! Review the manual dates below.');
  };

  // Save Draft
  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await adminSavePeakCounsellingDraft(draft);
      setCleanSnapshot(JSON.stringify(draft));
      onNotify('Draft saved successfully.');
    } catch {
      onNotify('Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  // Publish
  const handlePublish = async () => {
    setSaving(true);
    try {
      const published = await adminPublishPeakCounsellingConfig(adminUid, draft);
      setCleanSnapshot(JSON.stringify(draft));
      onConfigSaved(published);
      setPublishConfirmOpen(false);
      onNotify('🚀 Peak Counselling settings published successfully to live visitors!');
    } catch {
      onNotify('Failed to publish settings.');
    } finally {
      setSaving(false);
    }
  };

  // Discard
  const handleDiscard = () => {
    setDraft(JSON.parse(cleanSnapshot));
    onNotify('Draft changes discarded.');
  };

  // Restore Previous Version
  const handleRestorePrevious = () => {
    if (draft.previousVersion) {
      setDraft(draft.previousVersion as PeakCounsellingConfig);
      onNotify('Restored previous published version into draft.');
    } else {
      onNotify('No previous version available in history.');
    }
  };

  // Reset entire configuration
  const handleResetAllToDefault = () => {
    if (window.confirm('Reset all Peak Counselling settings to factory Default?')) {
      setDraft(JSON.parse(JSON.stringify(DEFAULT_PEAK_COUNSELLING_CONFIG)));
      onNotify('Reset all settings to default.');
    }
  };

  // Functional test handler for all interactive buttons in preview cards
  const handleTestButtonAction = (
    action: string,
    label: string,
    externalUrl?: string
  ) => {
    switch (action) {
      case 'enroll_popup':
        setTestEnrollModalOpen(true);
        onNotify(`⚡ Testing Action [${label}]: Opened Floating Perk-Card Enroll Modal!`);
        break;
      case 'scroll_cards':
        onNotify(`📜 Testing Action [${label}]: In live mode, smoothly scrolls to Free Checklists & Guides.`);
        break;
      case 'booking_modal':
        onNotify(`📝 Testing Action [${label}]: In live mode, opens Season 2 Pre-Booking Modal.`);
        break;
      case 'subscription':
        onNotify(`💳 Testing Action [${label}]: In live mode, navigates to Subscription page (/subscription).`);
        break;
      case 'external':
        if (externalUrl) {
          window.open(externalUrl, '_blank');
        } else {
          onNotify(`🌐 Testing Action [${label}]: Opens external URL.`);
        }
        break;
      default:
        onNotify(`Testing Action [${label}]: ${action}`);
        break;
    }
  };

  // Compute live NEST status
  const nestEoiStatus = resolveNestEoiStatus(draft.cardsPriority?.nestEoiWindow);

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Controls */}
      <div className="rounded-2xl bg-[#111116] border border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-emerald-400 font-bold">
                Admin Control Panel
              </span>
              <span className="text-xs text-zinc-500">· Peak Counselling Controls &amp; Live Previews</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Peak Counselling Control
            </h2>
            <p className="text-sm text-zinc-400 max-w-2xl">
              Fine-tune the high-conversion Peak Counselling view with real-time interactive previews for every control, instant testing of all button triggers, and automatic IST scheduling.
            </p>
          </div>

          {/* Almighty 1-Click Button & Test Modal Trigger */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTestEnrollModalOpen(true);
                onNotify('Launched Floating Perk Popup Test Modal!');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs border border-white/15 transition-all cursor-pointer"
            >
              <Eye className="w-4 h-4 text-emerald-400" />
              <span>Test Floating Popup</span>
            </button>

            <button
              type="button"
              onClick={handleApplyAlmightyPreset}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 active:scale-95 text-zinc-950 font-display font-bold text-sm shadow-[0_4px_20px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
            >
              <Zap className="w-4 h-4 fill-zinc-950" />
              <span>⚡ Apply Peak Counselling Preset</span>
            </button>
          </div>
        </div>

        {/* Global View Switch + Save/Publish Row */}
        <div className="pt-4 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs font-mono font-bold text-zinc-400 uppercase tracking-wider">
              Active Master View:
            </span>
            <div className="inline-flex rounded-xl bg-[#09090d] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDraft({ ...draft, activeView: 'default' });
                  onNotify('Switched master view to Default (Untouched)');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  draft.activeView === 'default'
                    ? 'bg-zinc-200 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Default View (Untouched)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft({ ...draft, activeView: 'peak' });
                  onNotify('Switched master view to Peak View (Live Mode)');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  draft.activeView === 'peak'
                    ? 'bg-emerald-500 text-zinc-950 font-extrabold shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Peak View (Live Mode)
              </button>
            </div>

            {/* Scheduled badge indicator */}
            {draft.schedule.enabled && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-mono">
                <Clock className="w-3.5 h-3.5" />
                <span>IST Schedule Active</span>
              </span>
            )}

            {isDirty && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[11px] font-mono">
                ● Unsaved Changes
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPreviewViewMode('desktop' === previewMode ? previewViewMode : 'peak');
                setPreviewMode('desktop');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5 text-emerald-400" />
              <span>Preview Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewViewMode('mobile' === previewMode ? previewViewMode : 'peak');
                setPreviewMode('mobile');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Preview Mobile</span>
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || !isDirty}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              onClick={() => setPublishConfirmOpen(true)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-zinc-100 text-[#09090b] font-bold text-xs transition-colors cursor-pointer shadow-md"
            >
              <Send className="w-3.5 h-3.5 text-zinc-950" />
              <span>Publish Live</span>
            </button>
          </div>
        </div>

        {/* Secondary Restore / Discard Tools */}
        <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
          {isDirty && (
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer underline underline-offset-2"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Discard unsaved edits</span>
            </button>
          )}
          {Boolean(draft.previousVersion) && (
            <button
              type="button"
              onClick={handleRestorePrevious}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer underline underline-offset-2"
            >
              <span>Restore previous published snapshot</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleResetAllToDefault}
            className="inline-flex items-center gap-1 text-zinc-500 hover:text-red-400 cursor-pointer ml-auto"
          >
            <Trash2 className="w-3 h-3" />
            <span>Reset All to Factory Defaults</span>
          </button>
        </div>
      </div>

      {/* Manual Checklist Card */}
      <div className="rounded-2xl bg-[#0e0e13] border border-amber-500/25 p-5 space-y-3 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.15)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </span>
            <h3 className="font-display text-base font-bold text-white">
              Manual Dates &amp; Sensitive Schedule Checklist
            </h3>
          </div>
          <span className="text-xs font-mono text-zinc-400">
            Check sensitive fields before live publishing
          </span>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed">
          The <strong>Almighty Peak Setup</strong> button automatically pre-configures all page copy, visual styles, tools placement, and popup triggers. Only the official exam dates below need manual review:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] text-zinc-400 uppercase">1. NEST EOI Window</p>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  nestEoiStatus.status === 'Open'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : nestEoiStatus.status === 'Upcoming'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-zinc-500/20 text-zinc-400'
                }`}
              >
                {nestEoiStatus.label}
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-200">
              {draft.cardsPriority.nestEoiWindow.startIsoIst ? 'Dates Configured' : 'Needs Dates'}
            </p>
            <p className="text-[11px] text-zinc-500">Auto-sets card badge to Upcoming / Open / Closed</p>
          </div>

          <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] text-zinc-400 uppercase">2. Important Dates Rounds</p>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                {draft.cardsPriority.importantDates?.rounds?.length || 0} rounds
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-200">In-App Schedule Modal</p>
            <button
              type="button"
              onClick={() => setTestDatesModalOpen(true)}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer underline underline-offset-2 inline-flex items-center gap-1"
            >
              <span>Test open schedule modal</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] text-zinc-400 uppercase">3. Urgent Announcement Bar</p>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  draft.announcementBar.enabled
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-zinc-700/50 text-zinc-400'
                }`}
              >
                {draft.announcementBar.enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <p className="text-xs font-bold text-zinc-200">
              {draft.announcementBar.enabled ? 'Top Alert Active' : 'Hidden by default'}
            </p>
            <p className="text-[11px] text-zinc-500">High-priority banner pinned to top of page</p>
          </div>
        </div>
      </div>

      {/* Accordion Sections for granular control WITH LIVE PREVIEWS */}
      <div className="space-y-4">
        {/* ========================================================================= */}
        {/* SECTION 1: IST Schedule & Urgent Announcement Bar */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'schedule' ? '' : 'schedule')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  1. Automatic IST Scheduling &amp; Urgent Announcement Bar
                </h3>
                <p className="text-xs text-zinc-400">
                  Top-of-page alert banner with color schemes and optional automated date-window transition.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">
                {draft.announcementBar.enabled ? '● Announcement ON' : '○ Announcement OFF'}
              </span>
              {openSection === 'schedule' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'schedule' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Announcement Bar */}
              <div className="rounded-xl border border-white/15 bg-black/60 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: Announcement Bar</span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    ColorScheme: {draft.announcementBar.colorScheme}
                  </span>
                </div>

                {draft.announcementBar.enabled ? (
                  <div
                    className={`w-full py-2.5 px-4 rounded-lg text-center text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                      draft.announcementBar.colorScheme === 'amber'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
                        : draft.announcementBar.colorScheme === 'crimson'
                        ? 'bg-red-500/20 text-red-200 border border-red-400/40 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
                        : draft.announcementBar.colorScheme === 'blue'
                        ? 'bg-blue-500/20 text-blue-200 border border-blue-400/40 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                        : draft.announcementBar.colorScheme === 'purple'
                        ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>{resolvePlaceholders(draft.announcementBar.text, nsicgpConfig)}</span>
                    {draft.announcementBar.linkUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          handleTestButtonAction('external', 'Details Link', draft.announcementBar.linkUrl)
                        }
                        className="underline underline-offset-2 ml-1 font-bold inline-flex items-center gap-0.5 hover:opacity-80 cursor-pointer"
                      >
                        <span>Details</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="p-3 rounded-lg border border-dashed border-white/10 text-center text-xs text-zinc-500">
                    Urgent Announcement Bar is currently <strong>disabled</strong>. Enable below to display.
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.announcementBar.enabled}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        announcementBar: {
                          ...draft.announcementBar,
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 rounded border-zinc-700 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                  />
                  <span className="text-sm font-semibold text-white">
                    Show Urgent Announcement Bar (Pinned to top of Counselling Page)
                  </span>
                </label>

                {draft.announcementBar.enabled && (
                  <div className="space-y-3 pl-6 border-l-2 border-emerald-500/30">
                    <div className="space-y-1">
                      <label className="text-xs font-mono text-zinc-400">
                        Alert Text (supports &#123;price&#125;, &#123;buttonLabel&#125;):
                      </label>
                      <input
                        type="text"
                        value={draft.announcementBar.text}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            announcementBar: {
                              ...draft.announcementBar,
                              text: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-mono text-zinc-400">Link URL (Optional):</label>
                        <input
                          type="text"
                          value={draft.announcementBar.linkUrl}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              announcementBar: {
                                ...draft.announcementBar,
                                linkUrl: e.target.value,
                              },
                            })
                          }
                          placeholder="https://www.iiseradmission.in"
                          className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-mono text-zinc-400">Color Theme:</label>
                        <select
                          value={draft.announcementBar.colorScheme}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              announcementBar: {
                                ...draft.announcementBar,
                                colorScheme: e.target.value as any,
                              },
                            })
                          }
                          className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white cursor-pointer"
                        >
                          <option value="emerald">Emerald Live Glow (Recommended)</option>
                          <option value="amber">Amber Urgent Attention</option>
                          <option value="crimson">Crimson Final Deadline</option>
                          <option value="blue">Blue Official Portal</option>
                          <option value="purple">Purple Cohort Announcement</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Scheduling toggle */}
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.schedule.enabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          schedule: { ...draft.schedule, enabled: e.target.checked },
                        })
                      }
                      className="w-4 h-4 rounded border-zinc-700 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                    />
                    <span className="text-sm font-semibold text-white">
                      Enable Automatic IST Schedule Transition
                    </span>
                  </label>

                  {draft.schedule.enabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 pl-6 border-l-2 border-blue-500/30">
                      <div className="space-y-1">
                        <label className="text-xs font-mono text-zinc-400">
                          Auto-Activate Peak View Start (IST):
                        </label>
                        <input
                          type="text"
                          value={draft.schedule.startIsoIst}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              schedule: { ...draft.schedule, startIsoIst: e.target.value },
                            })
                          }
                          placeholder="2027-06-01T00:00:00+05:30"
                          className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-mono text-zinc-400">
                          Auto-Revert to Default End (IST):
                        </label>
                        <input
                          type="text"
                          value={draft.schedule.endIsoIst}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              schedule: { ...draft.schedule, endIsoIst: e.target.value },
                            })
                          }
                          placeholder="2027-08-15T23:59:59+05:30"
                          className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: Hero Section Left (Copy, Price Strip & Action Buttons) */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'hero-left' ? '' : 'hero-left')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  2. Hero Section (Pitch Copy, Live Pricing Strip &amp; 3 Action Buttons)
                </h3>
                <p className="text-xs text-zinc-400">
                  Headline, subtitle with placeholder resolution, live pricing counter, and 3 functional hero buttons.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">
                {draft.hero.buttons.filter((b) => b.visible).length} Buttons Active
              </span>
              {openSection === 'hero-left' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'hero-left' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Hero Column with WORKING Action Buttons */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: Hero Section Pitch &amp; Buttons</span>
                  </span>
                  <span className="text-[11px] text-zinc-400">Click any button below to test its live action</span>
                </div>

                <div className="space-y-4 max-w-2xl">
                  {/* Status pill */}
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 text-xs font-bold shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Live Counselling Season Active</span>
                  </div>

                  {/* Headline */}
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
                    {draft.hero.headline || 'NSICGP Counselling Help Program'}
                  </h1>

                  {/* Subtitle with resolved placeholders */}
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    {resolvePlaceholders(draft.hero.subtitle, nsicgpConfig)}
                  </p>

                  {/* Price & Timing Strip */}
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5 text-xs text-zinc-400 pt-1">
                    <span>
                      <strong className="font-display text-lg font-bold text-white mr-1">
                        ₹{nsicgpConfig.priceInr || 139}
                      </strong>
                      {resolvePlaceholders(draft.hero.priceTimingStrip.priceLabelText, nsicgpConfig)}
                    </span>
                    <span className="text-zinc-700">·</span>
                    <span>{resolvePlaceholders(draft.hero.priceTimingStrip.badge1, nsicgpConfig)}</span>
                    <span className="text-zinc-700">·</span>
                    <span>{resolvePlaceholders(draft.hero.priceTimingStrip.badge2, nsicgpConfig)}</span>
                  </div>

                  {/* Rendered Live Buttons with authentic styles AND CLICKABLE ACTIONS */}
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    {draft.hero.buttons
                      .filter((b) => b.visible)
                      .sort((a, b) => a.order - b.order)
                      .map((btn) => {
                        const isPrimaryGreen = btn.style === 'primary-green';
                        const isMutedOutline = btn.style === 'muted-outline';
                        const isCompactSubtle = btn.style === 'compact-subtle';
                        const isAmberGlass = btn.style === 'amber-glass';
                        const isCyanGlass = btn.style === 'cyan-glass';
                        const isShimmerEmerald = btn.style === 'shimmer-emerald';
                        const isShimmerWhite = btn.style === 'shimmer-white';

                        const btnCls = isPrimaryGreen
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-display font-black px-6 py-2.5 rounded-full shadow-[0_0_20px_rgba(52,211,153,0.4)] text-xs'
                          : isMutedOutline
                          ? 'border border-white/10 bg-white/[0.04] text-zinc-300 opacity-75 hover:opacity-100 px-4 py-2 rounded-xl text-xs font-semibold'
                          : isCompactSubtle
                          ? 'border border-white/10 bg-black/40 text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg text-[11px] font-medium'
                          : isAmberGlass
                          ? 'border border-amber-400/30 bg-amber-500/10 text-amber-200 px-4 py-2 rounded-xl text-xs font-semibold'
                          : isCyanGlass
                          ? 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-200 px-4 py-2 rounded-xl text-xs font-semibold'
                          : isShimmerEmerald
                          ? 'btn-shimmer-action border-emerald-400/35 px-4 py-2 rounded-xl text-xs font-semibold'
                          : isShimmerWhite
                          ? 'btn-shimmer-action px-4 py-2 rounded-xl text-xs font-semibold'
                          : 'border border-white/20 bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-xl text-xs font-semibold';

                        return (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() =>
                              handleTestButtonAction(
                                btn.action,
                                resolvePlaceholders(btn.label, nsicgpConfig),
                                btn.externalUrl
                              )
                            }
                            className={`${btnCls} inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all`}
                            title={`Click to test: triggers action "${btn.action}"`}
                          >
                            {btn.action === 'enroll_popup' ? (
                              <Sparkles
                                className={`w-3.5 h-3.5 ${isPrimaryGreen ? 'text-zinc-950' : 'text-emerald-400'}`}
                              />
                            ) : btn.action === 'scroll_cards' ? (
                              <FileText className="w-3.5 h-3.5 text-zinc-300" />
                            ) : (
                              <Zap className="w-3.5 h-3.5 text-zinc-300" />
                            )}
                            <span>{resolvePlaceholders(btn.label, nsicgpConfig)}</span>
                            {isPrimaryGreen && <ArrowRight className="w-3.5 h-3.5 text-zinc-950" />}
                            <span className="text-[10px] opacity-75 font-mono ml-0.5 px-1 py-0.2 rounded bg-black/30">
                              [{btn.action}]
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">Headline:</label>
                  <input
                    type="text"
                    value={draft.hero.headline}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        hero: { ...draft.hero, headline: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono text-zinc-400">
                      Subtitle (Click placeholders to insert):
                    </label>
                    <div className="flex items-center gap-1.5">
                      {['{price}', '{buttonLabel}', '{startDate}'].map((ph) => (
                        <button
                          key={ph}
                          type="button"
                          onClick={() => {
                            setDraft({
                              ...draft,
                              hero: { ...draft.hero, subtitle: draft.hero.subtitle + ' ' + ph },
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono text-emerald-300 cursor-pointer"
                        >
                          + {ph}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={draft.hero.subtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        hero: { ...draft.hero, subtitle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white leading-relaxed"
                  />
                </div>

                {/* Price & Timing Strip Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Price Label Text:</label>
                    <input
                      type="text"
                      value={draft.hero.priceTimingStrip.priceLabelText}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          hero: {
                            ...draft.hero,
                            priceTimingStrip: {
                              ...draft.hero.priceTimingStrip,
                              priceLabelText: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Badge 1:</label>
                    <input
                      type="text"
                      value={draft.hero.priceTimingStrip.badge1}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          hero: {
                            ...draft.hero,
                            priceTimingStrip: {
                              ...draft.hero.priceTimingStrip,
                              badge1: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Badge 2:</label>
                    <input
                      type="text"
                      value={draft.hero.priceTimingStrip.badge2}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          hero: {
                            ...draft.hero,
                            priceTimingStrip: {
                              ...draft.hero.priceTimingStrip,
                              badge2: e.target.value,
                            },
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>

                {/* 3 Hero Action Buttons Config */}
                <div className="pt-3 border-t border-white/10 space-y-4">
                  {/* Primary CTA Mode Quick-Swap Bar (Season 2 Booking ↔ Enroll Now) */}
                  <div className="rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/25 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          <span className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
                            ⚡ Quick CTA Mode Swap
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-white">
                          Season 2 Booking ↔ Green "Enroll Now" Button Swap
                        </h4>
                        <p className="text-xs text-zinc-400">
                          In Peak mode, replace Season 2 Booking with the vibrant Green Enroll Now button (bold black text) which triggers the 5-perk modal, sets Free Guides to low opacity, and sets Free vs Paid to compact subtle.
                        </p>
                      </div>

                      <div className="inline-flex rounded-xl bg-black/60 p-1 border border-white/10 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const btns = [...draft.hero.buttons];
                            const b2Idx = btns.findIndex((b) => b.id === 'enroll-primary');
                            if (b2Idx !== -1) {
                              btns[b2Idx] = {
                                ...btns[b2Idx],
                                label: 'Enroll Now',
                                style: 'primary-green',
                                action: 'enroll_popup',
                                visible: true,
                              };
                            }
                            const b1Idx = btns.findIndex((b) => b.id === 'free-checklists');
                            if (b1Idx !== -1) {
                              btns[b1Idx] = {
                                ...btns[b1Idx],
                                style: 'muted-outline',
                                visible: true,
                              };
                            }
                            const b3Idx = btns.findIndex((b) => b.id === 'free-vs-paid');
                            if (b3Idx !== -1) {
                              btns[b3Idx] = {
                                ...btns[b3Idx],
                                style: 'compact-subtle',
                                visible: true,
                              };
                            }
                            setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            onNotify('⚡ Swapped to "Enroll Now" Mode: Green button with bold black text + Less Opacity Free Guides + Compact Free vs Paid.');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            draft.hero.buttons.some((b) => b.id === 'enroll-primary' && b.action === 'enroll_popup')
                              ? 'bg-emerald-400 text-zinc-950 font-black shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          ⚡ Enroll Now Mode (Green &amp; Bold Black)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const btns = [...draft.hero.buttons];
                            const b2Idx = btns.findIndex((b) => b.id === 'enroll-primary');
                            if (b2Idx !== -1) {
                              btns[b2Idx] = {
                                ...btns[b2Idx],
                                label: 'Season 2 Booking',
                                style: 'shimmer-white',
                                action: 'booking_modal',
                                visible: true,
                              };
                            }
                            const b1Idx = btns.findIndex((b) => b.id === 'free-checklists');
                            if (b1Idx !== -1) {
                              btns[b1Idx] = {
                                ...btns[b1Idx],
                                style: 'shimmer-emerald',
                                visible: true,
                              };
                            }
                            const b3Idx = btns.findIndex((b) => b.id === 'free-vs-paid');
                            if (b3Idx !== -1) {
                              btns[b3Idx] = {
                                ...btns[b3Idx],
                                style: 'primary-green',
                                visible: true,
                              };
                            }
                            setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            onNotify('📅 Swapped to Season 2 Booking Mode (Pre-booking popup CTA).');
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            draft.hero.buttons.some((b) => b.id === 'enroll-primary' && b.action === 'booking_modal')
                              ? 'bg-zinc-200 text-zinc-950 font-bold shadow-sm'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          📅 Season 2 Booking Mode
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs font-mono font-bold text-zinc-300 uppercase">
                      Individual Hero Buttons Configuration:
                    </p>
                    <span className="text-[11px] text-zinc-500">
                      Configure button colors, styles, labels &amp; student click actions
                    </span>
                  </div>

                  {draft.hero.buttons.map((btn, idx) => (
                    <div
                      key={btn.id}
                      className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="font-mono text-xs text-emerald-400 font-bold">
                            {btn.id}
                          </span>
                          {btn.id === 'enroll-primary' && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                              {btn.action === 'enroll_popup' ? '⚡ Swapped to Enroll Now' : '📅 Season 2 Booking'}
                            </span>
                          )}
                          {btn.id === 'free-checklists' && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-700/50 text-zinc-300">
                              Color &amp; Opacity Editable
                            </span>
                          )}
                          {btn.id === 'free-vs-paid' && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-700/50 text-zinc-300">
                              Compact &amp; Less Important
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              handleTestButtonAction(
                                btn.action,
                                resolvePlaceholders(btn.label, nsicgpConfig),
                                btn.externalUrl
                              )
                            }
                            className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-emerald-300 font-medium cursor-pointer inline-flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-emerald-300" />
                            <span>Test Button Click</span>
                          </button>

                          <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={btn.visible}
                              onChange={(e) => {
                                const btns = [...draft.hero.buttons];
                                btns[idx].visible = e.target.checked;
                                setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                              }}
                              className="w-3.5 h-3.5 rounded cursor-pointer"
                            />
                            <span>Visible</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Label:</label>
                          <input
                            type="text"
                            value={btn.label}
                            onChange={(e) => {
                              const btns = [...draft.hero.buttons];
                              btns[idx].label = e.target.value;
                              setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Color &amp; Visual Style:</label>
                          <select
                            value={btn.style}
                            onChange={(e) => {
                              const btns = [...draft.hero.buttons];
                              btns[idx].style = e.target.value as any;
                              setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white cursor-pointer"
                          >
                            <option value="primary-green">Green Background + Bold Black Text (Highest Conversion)</option>
                            <option value="muted-outline">Less Opacity / Subtle Dark Border (Peak Recommended for Free Guides)</option>
                            <option value="compact-subtle">Compact Subtle / Less Important (Peak Recommended for Free vs Paid)</option>
                            <option value="shimmer-emerald">Shimmer Emerald Border</option>
                            <option value="shimmer-white">Shimmer Neutral White</option>
                            <option value="amber-glass">Warm Amber Subtle Glass</option>
                            <option value="cyan-glass">Cyan Subtle Glass</option>
                            <option value="dark-outline">Dark Outline Neutral</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Trigger Action:</label>
                          <select
                            value={btn.action}
                            onChange={(e) => {
                              const btns = [...draft.hero.buttons];
                              btns[idx].action = e.target.value as any;
                              setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white cursor-pointer"
                          >
                            <option value="enroll_popup">Open Floating Perk-Card Enroll Popup</option>
                            <option value="scroll_cards">Scroll to Free Checklists &amp; Guides</option>
                            <option value="subscription">Go to Subscription Page (/subscription)</option>
                            <option value="booking_modal">Open Season 2 Pre-Booking Modal</option>
                            <option value="external">Open External Link</option>
                            <option value="none">None / Disabled</option>
                          </select>
                        </div>
                      </div>

                      {btn.action === 'external' && (
                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">External URL:</label>
                          <input
                            type="text"
                            value={btn.externalUrl || ''}
                            onChange={(e) => {
                              const btns = [...draft.hero.buttons];
                              btns[idx].externalUrl = e.target.value;
                              setDraft({ ...draft, hero: { ...draft.hero, buttons: btns } });
                            }}
                            placeholder="https://..."
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white font-mono"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 3: IAT Rank Predictor & College Decider Banner */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'tools' ? '' : 'tools')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <Compass className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  3. IAT Rank Predictor &amp; College Decider Banner
                </h3>
                <p className="text-xs text-zinc-400">
                  Elevate the core free decision tools directly below the Hero headline during peak season.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">
                {draft.toolsBanner.position === 'hero' ? 'Elevated to Hero' : 'Below Cards'}
              </span>
              {openSection === 'tools' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'tools' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Tools Banner */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: Tools Banner</span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400">
                    Position: {draft.toolsBanner.position === 'hero' ? 'Directly Below Hero' : 'Below Cards'}
                  </span>
                </div>

                {draft.toolsBanner.visible ? (
                  <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Compass className="w-4 h-4 text-emerald-400" />
                        <h4 className="font-display text-base font-bold text-white">
                          {draft.toolsBanner.title || 'IAT Counselling & Admission Tools'}
                        </h4>
                      </div>
                      <p className="text-xs text-zinc-400 max-w-xl">
                        {draft.toolsBanner.subtitle ||
                          'Check your projected exam rank and build a personalized IISER choice-filling preference order.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleTestButtonAction('rank_predictor', 'IAT Rank Predictor')
                        }
                        className="btn-shimmer-action px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer active:scale-95"
                      >
                        IAT Rank Predictor
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleTestButtonAction('college_decider', 'College Decider')
                        }
                        className="btn-quick-green-pill px-4 py-2.5 text-xs font-bold cursor-pointer active:scale-95"
                      >
                        College Decider
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg border border-dashed border-white/10 text-center text-xs text-zinc-500">
                    Tools Banner is currently <strong>hidden</strong>.
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Banner Position:</label>
                    <select
                      value={draft.toolsBanner.position}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          toolsBanner: {
                            ...draft.toolsBanner,
                            position: e.target.value as any,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white cursor-pointer"
                    >
                      <option value="hero">Directly Below Hero Buttons (Peak Recommended)</option>
                      <option value="below_cards">Below Program Overview &amp; Cards (Default)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Visibility:</label>
                    <select
                      value={draft.toolsBanner.visible ? 'yes' : 'no'}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          toolsBanner: {
                            ...draft.toolsBanner,
                            visible: e.target.value === 'yes',
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white cursor-pointer"
                    >
                      <option value="yes">Visible</option>
                      <option value="no">Hidden</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">Banner Title:</label>
                  <input
                    type="text"
                    value={draft.toolsBanner.title}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        toolsBanner: { ...draft.toolsBanner, title: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">Banner Subtitle:</label>
                  <input
                    type="text"
                    value={draft.toolsBanner.subtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        toolsBanner: { ...draft.toolsBanner, subtitle: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 4: Floating Perk-Card Enroll Popup */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'popup' ? '' : 'popup')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <Layers className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  4. Floating Perk-Card Enroll Popup
                </h3>
                <p className="text-xs text-zinc-400">
                  Configure the 5 floating perk cards, backdrop blur strength, and single large ENROLL NOW CTA.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">
                {draft.enrollPopup.perks.filter((p) => p.visible).length} Perks Active
              </span>
              {openSection === 'popup' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'popup' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Floating Perk Cards with Test Launch Button */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Live Preview: Floating Perk Popup Elements</span>
                    </span>
                    <p className="text-xs text-zinc-400">
                      Blur Strength: <strong>{draft.enrollPopup.blurStrength}</strong> · Delay: <strong>{draft.enrollPopup.staggerDelayMs || 250}ms</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setTestEnrollModalOpen(true);
                      onNotify('Launched Floating Perk Popup Live Test!');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-zinc-950 font-bold text-xs shadow-md cursor-pointer active:scale-95 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-zinc-950" />
                    <span>Launch Live Modal Test</span>
                  </button>
                </div>

                {/* Cards Visual Preview */}
                <div className="space-y-2 pt-2">
                  <div className="text-center pb-2">
                    <h3 className="font-display text-lg font-bold text-white">
                      {draft.enrollPopup.heading || 'NSICGP Counselling Starter Package'}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {draft.enrollPopup.subheading || 'Get everything you need for IISER choice-filling.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {draft.enrollPopup.perks
                      .filter((p) => p.visible)
                      .sort((a, b) => a.order - b.order)
                      .map((perk, idx) => (
                        <div
                          key={perk.id}
                          className="rounded-xl bg-[#141419] border border-white/15 p-3 flex items-start gap-3 shadow-lg"
                        >
                          <img
                            src={resolvePerkAssetUrl(perk.imagePath)}
                            alt={perk.title}
                            className="w-10 h-10 object-contain shrink-0 rounded-lg bg-black/40 p-1"
                          />
                          <div className="space-y-0.5 overflow-hidden">
                            <div className="flex items-center gap-1.5">
                              <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <h5 className="font-display text-xs font-bold text-white truncate">
                                {perk.title}
                              </h5>
                            </div>
                            <p className="text-[11px] text-zinc-400 line-clamp-2">
                              {resolvePlaceholders(perk.description, nsicgpConfig)}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* Single large ENROLL NOW button preview */}
                  <div className="pt-3 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setTestEnrollModalOpen(true);
                        onNotify('Testing Enroll CTA Click!');
                      }}
                      className="px-8 py-3 rounded-full bg-white text-zinc-950 font-display font-extrabold text-sm tracking-wide shadow-[0_0_25px_rgba(255,255,255,0.4)] hover:bg-zinc-100 cursor-pointer active:scale-95 inline-flex items-center gap-2"
                    >
                      <span>{draft.enrollPopup.buttonLabel || 'ENROLL NOW'}</span>
                      <ArrowRight className="w-4 h-4 text-zinc-950" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Modal Heading:</label>
                    <input
                      type="text"
                      value={draft.enrollPopup.heading}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enrollPopup: { ...draft.enrollPopup, heading: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">CTA Button Label:</label>
                    <input
                      type="text"
                      value={draft.enrollPopup.buttonLabel}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enrollPopup: { ...draft.enrollPopup, buttonLabel: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Backdrop Blur Strength:</label>
                    <select
                      value={draft.enrollPopup.blurStrength}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          enrollPopup: {
                            ...draft.enrollPopup,
                            blurStrength: e.target.value as any,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white cursor-pointer"
                    >
                      <option value="sm">Soft Blur (sm)</option>
                      <option value="md">Medium Blur (md - Recommended)</option>
                      <option value="lg">Heavy Blur (lg)</option>
                      <option value="xl">Ultra Blur (xl)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">Modal Subheading:</label>
                  <input
                    type="text"
                    value={draft.enrollPopup.subheading || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        enrollPopup: { ...draft.enrollPopup, subheading: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>

                {/* 5 Real Perk Cards Config */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-mono font-bold text-zinc-300 uppercase">
                      5 Real Program Perks:
                    </p>
                    <span className="text-[11px] text-zinc-500">
                      Reorder, toggle, or edit perk wording
                    </span>
                  </div>

                  {draft.enrollPopup.perks.map((perk, pIdx) => (
                    <div
                      key={perk.id}
                      className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <img
                            src={resolvePerkAssetUrl(perk.imagePath)}
                            alt={perk.title}
                            className="w-6 h-6 object-contain rounded"
                          />
                          <span className="font-mono text-xs text-emerald-400 font-bold">
                            Perk {pIdx + 1}: {perk.id}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          {pIdx > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const perks = [...draft.enrollPopup.perks];
                                const temp = perks[pIdx - 1];
                                perks[pIdx - 1] = perks[pIdx];
                                perks[pIdx] = temp;
                                setDraft({ ...draft, enrollPopup: { ...draft.enrollPopup, perks } });
                              }}
                              className="p-1 rounded bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {pIdx < draft.enrollPopup.perks.length - 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const perks = [...draft.enrollPopup.perks];
                                const temp = perks[pIdx + 1];
                                perks[pIdx + 1] = perks[pIdx];
                                perks[pIdx] = temp;
                                setDraft({ ...draft, enrollPopup: { ...draft.enrollPopup, perks } });
                              }}
                              className="p-1 rounded bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={perk.visible}
                              onChange={(e) => {
                                const updated = [...draft.enrollPopup.perks];
                                updated[pIdx].visible = e.target.checked;
                                setDraft({
                                  ...draft,
                                  enrollPopup: { ...draft.enrollPopup, perks: updated },
                                });
                              }}
                              className="w-3.5 h-3.5 rounded cursor-pointer"
                            />
                            <span>Visible</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Title:</label>
                          <input
                            type="text"
                            value={perk.title}
                            onChange={(e) => {
                              const updated = [...draft.enrollPopup.perks];
                              updated[pIdx].title = e.target.value;
                              setDraft({
                                ...draft,
                                enrollPopup: { ...draft.enrollPopup, perks: updated },
                              });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Description:</label>
                          <input
                            type="text"
                            value={perk.description}
                            onChange={(e) => {
                              const updated = [...draft.enrollPopup.perks];
                              updated[pIdx].description = e.target.value;
                              setDraft({
                                ...draft,
                                enrollPopup: { ...draft.enrollPopup, perks: updated },
                              });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 5: Cards Priority, NEST EOI Window & Important Dates Schedule */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'cards' ? '' : 'cards')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  5. Cards Priority, NEST EOI Window &amp; Important Dates
                </h3>
                <p className="text-xs text-zinc-400">
                  Control the resource cards order, live NEST registration status badge, and in-app admission rounds schedule.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">NEST: {nestEoiStatus.status}</span>
              {openSection === 'cards' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'cards' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: NEST Status & Important Dates */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: NEST EOI Status &amp; In-App Rounds Schedule</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTestDatesModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Test Open Schedule Modal</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* NEST Card simulation */}
                  <div className="p-4 rounded-xl bg-[#141419] border border-white/15 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-zinc-400 uppercase">NEST EOI Card Preview</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          nestEoiStatus.status === 'Open'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/40'
                            : nestEoiStatus.status === 'Upcoming'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                            : 'bg-zinc-700/50 text-zinc-400 border border-zinc-600'
                        }`}
                      >
                        ● {nestEoiStatus.label}
                      </span>
                    </div>
                    <h5 className="font-display text-sm font-bold text-white">
                      NEST Expression of Interest (EOI)
                    </h5>
                    <p className="text-xs text-zinc-400">
                      Window: {draft.cardsPriority.nestEoiWindow.startIsoIst || 'Not set'} to{' '}
                      {draft.cardsPriority.nestEoiWindow.endIsoIst || 'Not set'}
                    </p>
                  </div>

                  {/* Important Dates simulation */}
                  <div className="p-4 rounded-xl bg-[#141419] border border-white/15 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-zinc-400 uppercase">Important Dates Card</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        {draft.cardsPriority.importantDates?.rounds?.length || 0} Rounds Configured
                      </span>
                    </div>
                    <h5 className="font-display text-sm font-bold text-white">
                      IISER Counselling Rounds Schedule
                    </h5>
                    <p className="text-xs text-zinc-400">
                      Clicking this card on the Counselling page opens the in-app interactive schedule modal.
                    </p>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-5">
                {/* NEST EOI Window dates */}
                <div className="space-y-2">
                  <h4 className="text-xs font-mono font-bold text-zinc-300 uppercase">
                    NEST EOI Window Dates (ISO IST):
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Window Start (IST):</label>
                      <input
                        type="text"
                        value={draft.cardsPriority.nestEoiWindow.startIsoIst}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            cardsPriority: {
                              ...draft.cardsPriority,
                              nestEoiWindow: {
                                ...draft.cardsPriority.nestEoiWindow,
                                startIsoIst: e.target.value,
                              },
                            },
                          })
                        }
                        placeholder="2027-07-05T09:00:00+05:30"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Window End (IST):</label>
                      <input
                        type="text"
                        value={draft.cardsPriority.nestEoiWindow.endIsoIst}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            cardsPriority: {
                              ...draft.cardsPriority,
                              nestEoiWindow: {
                                ...draft.cardsPriority.nestEoiWindow,
                                endIsoIst: e.target.value,
                              },
                            },
                          })
                        }
                        placeholder="2027-07-15T18:00:00+05:30"
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Important Dates Rounds editor */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-mono font-bold text-zinc-300 uppercase">
                      In-App Schedule Rounds:
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        const rounds = draft.cardsPriority.importantDates?.rounds || [];
                        const nextId = `r${rounds.length + 1}`;
                        const newRound: PeakImportantRound = {
                          id: nextId,
                          name: `Round ${rounds.length + 1} Seat Allocation`,
                          startIsoIst: '2027-07-28T10:00:00+05:30',
                          endIsoIst: '2027-08-01T17:00:00+05:30',
                          note: 'Seat acceptance fee (SAF) & Float option deadline.',
                        };
                        setDraft({
                          ...draft,
                          cardsPriority: {
                            ...draft.cardsPriority,
                            importantDates: {
                              ...draft.cardsPriority.importantDates,
                              rounds: [...rounds, newRound],
                            },
                          },
                        });
                        onNotify('Added new round to Important Dates schedule.');
                      }}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Round</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(draft.cardsPriority.importantDates?.rounds || []).map((rnd, rIdx) => (
                      <div
                        key={rnd.id}
                        className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-emerald-400 font-bold">
                            Round {rIdx + 1}: {rnd.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const rounds = (draft.cardsPriority.importantDates?.rounds || []).filter(
                                (_, idx) => idx !== rIdx
                              );
                              setDraft({
                                ...draft,
                                cardsPriority: {
                                  ...draft.cardsPriority,
                                  importantDates: {
                                    ...draft.cardsPriority.importantDates,
                                    rounds,
                                  },
                                },
                              });
                            }}
                            className="p-1 rounded text-zinc-500 hover:text-red-400 cursor-pointer"
                            title="Remove Round"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-mono text-zinc-400">Round Title:</label>
                            <input
                              type="text"
                              value={rnd.name}
                              onChange={(e) => {
                                const rounds = [...(draft.cardsPriority.importantDates?.rounds || [])];
                                rounds[rIdx].name = e.target.value;
                                setDraft({
                                  ...draft,
                                  cardsPriority: {
                                    ...draft.cardsPriority,
                                    importantDates: { ...draft.cardsPriority.importantDates, rounds },
                                  },
                                });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-mono text-zinc-400">Start (IST):</label>
                            <input
                              type="text"
                              value={rnd.startIsoIst}
                              onChange={(e) => {
                                const rounds = [...(draft.cardsPriority.importantDates?.rounds || [])];
                                rounds[rIdx].startIsoIst = e.target.value;
                                setDraft({
                                  ...draft,
                                  cardsPriority: {
                                    ...draft.cardsPriority,
                                    importantDates: { ...draft.cardsPriority.importantDates, rounds },
                                  },
                                });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white font-mono"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-mono text-zinc-400">End (IST):</label>
                            <input
                              type="text"
                              value={rnd.endIsoIst}
                              onChange={(e) => {
                                const rounds = [...(draft.cardsPriority.importantDates?.rounds || [])];
                                rounds[rIdx].endIsoIst = e.target.value;
                                setDraft({
                                  ...draft,
                                  cardsPriority: {
                                    ...draft.cardsPriority,
                                    importantDates: { ...draft.cardsPriority.importantDates, rounds },
                                  },
                                });
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white font-mono"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-mono text-zinc-400">Note / Student Instructions:</label>
                          <input
                            type="text"
                            value={rnd.note}
                            onChange={(e) => {
                              const rounds = [...(draft.cardsPriority.importantDates?.rounds || [])];
                              rounds[rIdx].note = e.target.value;
                              setDraft({
                                ...draft,
                                cardsPriority: {
                                  ...draft.cardsPriority,
                                  importantDates: { ...draft.cardsPriority.importantDates, rounds },
                                },
                              });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 6: Hero Right Column (Dual Status Cards & Program Mentor) */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'hero-right' ? '' : 'hero-right')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  6. Hero Right Column (Dual Status Cards &amp; Mentor Profile)
                </h3>
                <p className="text-xs text-zinc-400">
                  Season 1 vs Season 2 status badges, mentoring statistics, and mentor profile pitch.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">Track Record Cards</span>
              {openSection === 'hero-right' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'hero-right' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Big Stats Card + Background Theme Switcher */}
              <div className="rounded-xl border border-emerald-500/20 bg-black/80 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Stats Card Background Theme (35+ / 20+ / 37 Card)</span>
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Background design only · layout &amp; numbers stay unchanged
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {NSICGP_STATS_CARD_THEME_OPTIONS.map((opt) => {
                    const activeTheme = sanitizeNsicgpStatsCardTheme(draft.heroRight.statsCardTheme);
                    const selected = activeTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statsCardTheme: opt.id,
                            },
                          })
                        }
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? opt.id === 'matte-obsidian-green-shimmer'
                              ? 'bg-emerald-500/15 border-emerald-400/60 shadow-[0_0_0_1px_rgba(52,211,153,0.3)]'
                              : opt.id === 'frosted-glass'
                                ? 'bg-white/15 border-white/50 shadow-[0_0_0_1px_rgba(255,255,255,0.25)]'
                                : 'bg-zinc-800 border-zinc-400/60'
                            : 'bg-zinc-950/70 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white leading-tight">
                            {opt.label}
                          </span>
                          {selected && (
                            <span className="text-[10px] font-mono uppercase text-emerald-300 font-bold shrink-0">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Live card preview matching Counselling page */}
                <div className="pt-2 max-w-xl mx-auto">
                  <NsicgpStatsArtCard
                    theme={sanitizeNsicgpStatsCardTheme(draft.heroRight.statsCardTheme)}
                  />
                </div>
                <p className="text-[11px] text-zinc-400 text-center">
                  Save Draft or Publish Live at the top to apply this background theme on the Counselling page.
                </p>
              </div>

              {/* LIVE PREVIEW: Dual Status Cards */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: Right Hero Column</span>
                  </span>
                  <span className="text-[11px] text-zinc-400">Click Season 2 card to test action</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                  {/* Status card left */}
                  <div className="p-4 rounded-xl bg-[#15151b] border border-white/10 space-y-1">
                    <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wide">
                      {draft.heroRight.statusCardLeft.heading}
                    </span>
                    <p className="text-xs font-semibold text-zinc-200">
                      {draft.heroRight.statusCardLeft.subtext}
                    </p>
                  </div>

                  {/* Status card right (clickable) */}
                  <button
                    type="button"
                    onClick={() =>
                      handleTestButtonAction(
                        draft.heroRight.statusCardRight.action || 'booking_modal',
                        draft.heroRight.statusCardRight.heading
                      )
                    }
                    className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-left space-y-1 hover:bg-emerald-500/15 cursor-pointer active:scale-95 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wide font-bold">
                        {draft.heroRight.statusCardRight.heading}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                    <p className="text-xs font-semibold text-white">
                      {draft.heroRight.statusCardRight.subtext}
                    </p>
                  </button>
                </div>

                {/* Mentor Card Preview */}
                <div className="p-4 rounded-xl bg-[#141419] border border-white/10 space-y-2 max-w-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">
                      {draft.heroRight.mentor.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold">
                      {draft.heroRight.mentor.mentoringCount} mentored
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {draft.heroRight.mentor.bio}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 p-3 rounded-xl bg-black/40 border border-white/10">
                    <h5 className="text-xs font-mono font-bold text-zinc-300 uppercase">Status Card Left:</h5>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Heading:</label>
                      <input
                        type="text"
                        value={draft.heroRight.statusCardLeft.heading}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statusCardLeft: {
                                ...draft.heroRight.statusCardLeft,
                                heading: e.target.value,
                              },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Subtext:</label>
                      <input
                        type="text"
                        value={draft.heroRight.statusCardLeft.subtext}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statusCardLeft: {
                                ...draft.heroRight.statusCardLeft,
                                subtext: e.target.value,
                              },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 p-3 rounded-xl bg-black/40 border border-white/10">
                    <h5 className="text-xs font-mono font-bold text-zinc-300 uppercase">Status Card Right:</h5>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Heading:</label>
                      <input
                        type="text"
                        value={draft.heroRight.statusCardRight.heading}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statusCardRight: {
                                ...draft.heroRight.statusCardRight,
                                heading: e.target.value,
                              },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Subtext:</label>
                      <input
                        type="text"
                        value={draft.heroRight.statusCardRight.subtext}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statusCardRight: {
                                ...draft.heroRight.statusCardRight,
                                subtext: e.target.value,
                              },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-zinc-400">Click Action:</label>
                      <select
                        value={draft.heroRight.statusCardRight.action || 'booking_modal'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              statusCardRight: {
                                ...draft.heroRight.statusCardRight,
                                action: e.target.value as any,
                              },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-white cursor-pointer"
                      >
                        <option value="booking_modal">Open Season 2 Pre-Booking Modal</option>
                        <option value="enroll_popup">Open Floating Perk-Card Popup</option>
                        <option value="subscription">Go to Subscription Page</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Mentor fields */}
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-mono text-zinc-400">Mentor Title:</label>
                      <input
                        type="text"
                        value={draft.heroRight.mentor.title}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              mentor: { ...draft.heroRight.mentor, title: e.target.value },
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-mono text-zinc-400">Mentoring Count Label:</label>
                      <input
                        type="text"
                        value={draft.heroRight.mentor.mentoringCount}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            heroRight: {
                              ...draft.heroRight,
                              mentor: { ...draft.heroRight.mentor, mentoringCount: e.target.value },
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-zinc-400">Mentor Bio / Credentials:</label>
                    <textarea
                      rows={2}
                      value={draft.heroRight.mentor.bio}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          heroRight: {
                            ...draft.heroRight,
                            mentor: { ...draft.heroRight.mentor, bio: e.target.value },
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* SECTION 7: Pass 001 Community & Availability Text */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-[#111116] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSection(openSection === 'pass001' ? '' : 'pass001')}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-white/[0.02]"
          >
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  7. Pass 001 Community Delivery &amp; Availability
                </h3>
                <p className="text-xs text-zinc-400">
                  Configure batch access vs immediate email links for Telegram/Discord, and the program overview copy.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
              <span className="hidden sm:inline">
                {draft.programDropdown.pass001ImmediateDelivery ? 'Immediate Access' : 'Cohort Batch Access'}
              </span>
              {openSection === 'pass001' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          {openSection === 'pass001' && (
            <div className="p-4 sm:p-5 border-t border-white/10 space-y-6 bg-[#0d0d10]">
              {/* LIVE PREVIEW: Pass 001 Community Access wording */}
              <div className="rounded-xl border border-white/15 bg-black/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview: Pass 001 Community Delivery Policy</span>
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300">
                    {draft.programDropdown.pass001ImmediateDelivery ? 'Instant Invite' : 'Cohort Batch Access'}
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-[#141419] border border-white/10 text-xs text-zinc-300 space-y-2">
                  <p className="font-bold text-white">Community Access Delivery Rule:</p>
                  <p className="leading-relaxed">
                    {draft.programDropdown.pass001ImmediateDelivery
                      ? '⚡ Instant Access: Community group invites and material links are emailed immediately upon payment verification.'
                      : '🛡️ Cohort Batch Access: Telegram & Discord invites are distributed in a verified batch as soon as the official counselling cohort opens.'}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="space-y-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.programDropdown.pass001ImmediateDelivery}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        programDropdown: {
                          ...draft.programDropdown,
                          pass001ImmediateDelivery: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 rounded border-zinc-700 text-emerald-500 focus:ring-emerald-400 cursor-pointer"
                  />
                  <span className="text-sm font-semibold text-white">
                    Deliver Community Links Immediately (Unchecked = Batch access when cohort officially opens)
                  </span>
                </label>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">
                    What You Get Subtitle (supports &#123;price&#125;):
                  </label>
                  <input
                    type="text"
                    value={draft.programDropdown.whatYouGetSubtitle}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        programDropdown: {
                          ...draft.programDropdown,
                          whatYouGetSubtitle: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-400">
                    Availability &amp; Enrolment Overview Text:
                  </label>
                  <textarea
                    rows={3}
                    value={draft.programDropdown.availabilityText}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        programDropdown: {
                          ...draft.programDropdown,
                          availabilityText: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Publishing */}
      {publishConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="rounded-2xl bg-[#14141a] border border-white/20 p-6 max-w-md w-full space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-emerald-400" />
              <span>Publish Peak Counselling Settings?</span>
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              This will publish the current draft to all live visitors. Active view will be set to{' '}
              <strong className="text-emerald-400 uppercase font-mono">{draft.activeView}</strong>.
            </p>
            <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-1 text-xs text-zinc-400">
              <div className="flex justify-between">
                <span>Urgent Banner:</span>
                <span className="text-white font-bold">{draft.announcementBar.enabled ? 'Enabled' : 'Disabled'}</span>
              </div>
              <div className="flex justify-between">
                <span>IST Schedule:</span>
                <span className="text-white font-bold">{draft.schedule.enabled ? 'Active Window' : 'Manual Master'}</span>
              </div>
              <div className="flex justify-between">
                <span>Tools Position:</span>
                <span className="text-white font-bold">{draft.toolsBanner.position}</span>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPublishConfirmOpen(false)}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Confirm &amp; Publish Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Device Previews Modal (Desktop & Mobile) WITH FULL WORKING BUTTONS */}
      {/* ========================================================================= */}
      {previewMode !== 'none' && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-6xl flex items-center justify-between pb-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-white text-sm font-bold">
                {previewMode === 'desktop' ? (
                  <>
                    <Monitor className="w-4 h-4 text-emerald-400" />
                    <span>Desktop Live Simulation</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                    <span>Mobile 375px Live Simulation</span>
                  </>
                )}
              </div>

              {/* In-preview view mode toggle */}
              <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewViewMode('default')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewViewMode === 'default'
                      ? 'bg-zinc-200 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Default View
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewMode('peak')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    previewViewMode === 'peak'
                      ? 'bg-emerald-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Peak View
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPreviewMode('none')}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className={`overflow-y-auto rounded-2xl border border-white/20 bg-[#09090b] shadow-2xl transition-all ${
              previewMode === 'desktop' ? 'w-full h-[84vh] p-6' : 'w-[375px] h-[84vh] p-4'
            }`}
          >
            <div className="space-y-6">
              {/* Preview Announcement Bar */}
              {draft.announcementBar.enabled && previewViewMode === 'peak' && (
                <div
                  className={`p-2.5 rounded-lg text-xs text-center font-bold flex items-center justify-center gap-2 ${
                    draft.announcementBar.colorScheme === 'amber'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                      : draft.announcementBar.colorScheme === 'crimson'
                      ? 'bg-red-500/20 text-red-200 border border-red-400/30'
                      : draft.announcementBar.colorScheme === 'blue'
                      ? 'bg-blue-500/20 text-blue-200 border border-blue-400/30'
                      : draft.announcementBar.colorScheme === 'purple'
                      ? 'bg-purple-500/20 text-purple-200 border border-purple-400/30'
                      : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{resolvePlaceholders(draft.announcementBar.text, nsicgpConfig)}</span>
                  {draft.announcementBar.linkUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        handleTestButtonAction('external', 'Details Link', draft.announcementBar.linkUrl)
                      }
                      className="underline ml-1 cursor-pointer font-bold inline-flex items-center gap-0.5"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Preview Hero Left */}
              <div className="space-y-3">
                {previewViewMode === 'peak' ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Live Counselling Season Active</span>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-500 font-mono">Default View Simulation</span>
                )}

                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white">
                  {previewViewMode === 'peak'
                    ? draft.hero.headline
                    : 'NSICGP Counselling Help Program'}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {previewViewMode === 'peak'
                    ? resolvePlaceholders(draft.hero.subtitle, nsicgpConfig)
                    : `Free IAT & NEST checklists and official portal shortcuts are open below for everyone. For the separate paid NSICGP Starter Package, Season 2 advance booking is open at ${priceLabel}. Counselling begins 7 June 2027.`}
                </p>

                {/* Live Functional Buttons inside preview */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  {previewViewMode === 'peak' ? (
                    draft.hero.buttons
                      .filter((b) => b.visible)
                      .sort((a, b) => a.order - b.order)
                      .map((btn) => (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() =>
                            handleTestButtonAction(
                              btn.action,
                              resolvePlaceholders(btn.label, nsicgpConfig),
                              btn.externalUrl
                            )
                          }
                          className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer active:scale-95 transition-transform ${
                            btn.style === 'primary-green'
                              ? 'bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-display font-black px-6 py-2.5 rounded-full shadow-[0_0_20px_rgba(52,211,153,0.4)]'
                              : btn.style === 'muted-outline'
                              ? 'border border-white/10 bg-white/[0.04] text-zinc-300 opacity-75 hover:opacity-100'
                              : btn.style === 'compact-subtle'
                              ? 'border border-white/10 bg-black/40 text-zinc-400 hover:text-white px-3 py-1.5 text-[11px]'
                              : btn.style === 'amber-glass'
                              ? 'border border-amber-400/30 bg-amber-500/10 text-amber-200'
                              : btn.style === 'cyan-glass'
                              ? 'border border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                              : btn.style === 'shimmer-emerald'
                              ? 'btn-shimmer-action border-emerald-400/35'
                              : btn.style === 'shimmer-white'
                              ? 'btn-shimmer-action'
                              : 'bg-white/10 text-white border border-white/20'
                          }`}
                        >
                          {resolvePlaceholders(btn.label, nsicgpConfig)}
                        </button>
                      ))
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleTestButtonAction('booking_modal', 'Season 2 advance booking')
                        }
                        className="btn-quick-green-pill px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        Season 2 advance booking · {priceLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleTestButtonAction('scroll_cards', 'Free Checklists')
                        }
                        className="btn-shimmer-action px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                      >
                        Free Checklists &amp; Shortcuts
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Preview Tools Banner */}
              {draft.toolsBanner.visible && (
                <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-white">
                      {draft.toolsBanner.title}
                    </h4>
                    <p className="text-[11px] text-zinc-400">{draft.toolsBanner.subtitle}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleTestButtonAction('rank_predictor', 'IAT Rank Predictor')}
                      className="px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-xs font-bold cursor-pointer active:scale-95"
                    >
                      IAT Rank Predictor
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTestButtonAction('college_decider', 'College Decider')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-bold cursor-pointer active:scale-95"
                    >
                      College Decider
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Interactive In-Admin Test Modals */}
      {/* ========================================================================= */}
      {/* 1. PeakEnrollModal Live Test */}
      <PeakEnrollModal
        isOpen={testEnrollModalOpen}
        onClose={() => setTestEnrollModalOpen(false)}
        onNavigatePage={(page) => {
          onNotify(`✅ Test Enroll CTA: Successfully triggered navigation to [${page}] page!`);
        }}
        config={draft}
        resolvedPrice={priceLabel || '₹139'}
      />

      {/* 2. Important Dates Modal Live Test */}
      {testDatesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setTestDatesModalOpen(false)}
        >
          <div
            className="rounded-2xl bg-[#121217] border border-white/20 max-w-lg w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <span>IISER Counselling Rounds Schedule (Test View)</span>
              </h3>
              <button
                type="button"
                onClick={() => setTestDatesModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {(draft.cardsPriority.importantDates?.rounds || []).map((rnd) => (
                <div key={rnd.id} className="p-3.5 rounded-xl bg-black/50 border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{rnd.name}</span>
                  </div>
                  <p className="text-xs text-zinc-300">{rnd.note}</p>
                  <p className="text-[11px] font-mono text-zinc-500 pt-1">
                    Window: {rnd.startIsoIst ? rnd.startIsoIst.slice(0, 10) : ''} to{' '}
                    {rnd.endIsoIst ? rnd.endIsoIst.slice(0, 10) : ''}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <a
                href="https://www.iiseradmission.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
              >
                <span>Official Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setTestDatesModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-white text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
