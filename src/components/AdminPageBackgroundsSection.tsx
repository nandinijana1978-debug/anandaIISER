import { useEffect, useState } from 'react';
import {
  Check,
  Layers,
  Monitor,
  MoveVertical,
  Pin,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  adminSavePageBackgroundThemeConfig,
  DEFAULT_PAGE_BACKGROUND_THEME,
  getPageBackgroundThemeMeta,
  PAGE_BACKGROUND_THEMES,
  type PageBackgroundAttachmentMode,
  type PageBackgroundThemeConfig,
  type PageBackgroundThemeId,
} from '../services/pageBackgroundTheme';

interface AdminPageBackgroundsSectionProps {
  adminUid: string;
  initialConfig: PageBackgroundThemeConfig;
  onConfigSaved: (saved: PageBackgroundThemeConfig) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

const TARGET_PAGES = [
  { id: 'home', label: 'Home Hero' },
  { id: 'counselling', label: 'Counselling' },
  { id: 'notice-board', label: 'Notice Board' },
  { id: 'subscription', label: 'Subscription' },
] as const;

const ATTACHMENT_OPTIONS: {
  id: PageBackgroundAttachmentMode;
  title: string;
  badge: string;
  description: string;
  icon: typeof MoveVertical;
}[] = [
  {
    id: 'scroll',
    title: 'Scrollable Background',
    badge: 'Default',
    description:
      'Background moves naturally together with the page headings, cards, and sections as visitors scroll down.',
    icon: MoveVertical,
  },
  {
    id: 'fixed',
    title: 'Fixed Background',
    badge: 'Viewport Pinned',
    description:
      'The background stays pinned to the screen ("viewport") while text, cards, and other elements slide over it.',
    icon: Pin,
  },
];

const SOPABOX_MINI_BG_STYLE = {
  backgroundImage:
    'linear-gradient(to bottom, rgba(2,2,3,0.05) 0%, rgba(2,2,3,0.45) 68%, #020203 100%), radial-gradient(54% 84px at 0% 0%, rgba(255,255,255,0.16) 0%, rgba(212,216,222,0.07) 48%, transparent 82%), radial-gradient(46% 72px at 96% 8%, rgba(0,0,0,0.88) 0%, transparent 80%), url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27224%27 height=%27168%27 viewBox=%270 0 576 432%27 fill=%27none%27%3E%3Cdefs%3E%3ClinearGradient id=%27g1%27 x1=%270%27 y1=%270%27 x2=%270%27 y2=%271%27%3E%3Cstop offset=%270%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.015%27/%3E%3Cstop offset=%27100%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.078%27/%3E%3C/linearGradient%3E%3ClinearGradient id=%27g2%27 x1=%270%27 y1=%270%27 x2=%270%27 y2=%271%27%3E%3Cstop offset=%270%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.052%27/%3E%3Cstop offset=%27100%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.015%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x=%2772%27 y=%270%27 width=%2772%27 height=%2772%27 fill=%27url(%23g2)%27/%3E%3Crect x=%27360%27 y=%270%27 width=%2772%27 height=%2772%27 fill=%27url(%23g1)%27/%3E%3Crect x=%270%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23g1)%27/%3E%3Crect x=%27288%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23g2)%27/%3E%3Crect x=%27432%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23g1)%27/%3E%3Crect x=%2772%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23g2)%27/%3E%3Crect x=%27216%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23g1)%27/%3E%3Crect x=%27504%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23g2)%27/%3E%3Crect x=%27144%27 y=%27216%27 width=%2772%27 height=%2772%27 fill=%27url(%23g1)%27/%3E%3Crect x=%27432%27 y=%27216%27 width=%2772%27 height=%2772%27 fill=%27url(%23g2)%27/%3E%3Cpath d=%27M72 0v432M144 0v432M216 0v432M288 0v432M360 0v432M432 0v432M504 0v432M576 0v432M0 72h576M0 144h576M0 216h576M0 288h576M0 360h576M0 432h576%27 stroke=%27%23ffffff%27 stroke-opacity=%270.065%27 stroke-width=%272.2%27/%3E%3C/svg%3E")',
  backgroundSize: '100% 100%, 100% 100%, 100% 100%, 224px 168px',
  backgroundColor: '#050506',
};

const SOPABOX_PREVIEW_BG_STYLE = {
  backgroundImage:
    'linear-gradient(to bottom, rgba(2,2,3,0.04) 0%, rgba(2,2,3,0.48) 70%, #020203 100%), radial-gradient(50% 150px at 0% 0%, rgba(255,255,255,0.145) 0%, rgba(212,216,222,0.068) 44%, transparent 78%), radial-gradient(46% 140px at 96% 10%, rgba(0,0,0,0.86) 0%, transparent 82%), radial-gradient(28% 90px at 78% 58%, rgba(255,255,255,0.042) 0%, transparent 72%), url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27360%27 height=%27270%27 viewBox=%270 0 576 432%27 fill=%27none%27%3E%3Cdefs%3E%3ClinearGradient id=%27p1%27 x1=%270%27 y1=%270%27 x2=%270%27 y2=%271%27%3E%3Cstop offset=%270%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.012%27/%3E%3Cstop offset=%27100%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.072%27/%3E%3C/linearGradient%3E%3ClinearGradient id=%27p2%27 x1=%270%27 y1=%270%27 x2=%270%27 y2=%271%27%3E%3Cstop offset=%270%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.046%27/%3E%3Cstop offset=%27100%25%27 stop-color=%27%23ffffff%27 stop-opacity=%270.014%27/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect x=%2772%27 y=%270%27 width=%2772%27 height=%2772%27 fill=%27url(%23p2)%27/%3E%3Crect x=%27216%27 y=%270%27 width=%2772%27 height=%2772%27 fill=%27%23000000%27 fill-opacity=%270.34%27/%3E%3Crect x=%27360%27 y=%270%27 width=%2772%27 height=%2772%27 fill=%27url(%23p1)%27/%3E%3Crect x=%270%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23p1)%27/%3E%3Crect x=%27288%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23p2)%27/%3E%3Crect x=%27432%27 y=%2772%27 width=%2772%27 height=%2772%27 fill=%27url(%23p1)%27/%3E%3Crect x=%2772%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23p2)%27/%3E%3Crect x=%27216%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23p1)%27/%3E%3Crect x=%27504%27 y=%27144%27 width=%2772%27 height=%2772%27 fill=%27url(%23p2)%27/%3E%3Crect x=%27144%27 y=%27216%27 width=%2772%27 height=%2772%27 fill=%27url(%23p1)%27/%3E%3Crect x=%27432%27 y=%27216%27 width=%2772%27 height=%2772%27 fill=%27url(%23p2)%27/%3E%3Cpath d=%27M72 0v432M144 0v432M216 0v432M288 0v432M360 0v432M432 0v432M504 0v432M576 0v432M0 72h576M0 144h576M0 216h576M0 288h576M0 360h576M0 432h576%27 stroke=%27%23ffffff%27 stroke-opacity=%270.056%27 stroke-width=%271.5%27/%3E%3C/svg%3E")',
  backgroundSize: '100% 100%, 100% 100%, 100% 100%, 100% 100%, 360px 270px',
  backgroundColor: '#050506',
};

const ARCTIC_MINI_BG_STYLE = {
  backgroundImage:
    'radial-gradient(68% 72px at 50% 108px, rgba(104, 149, 255, 0.42) 0%, rgba(44, 86, 214, 0.25) 55%, transparent 100%), linear-gradient(to bottom, #f8fbff 0%, #dbe8ff 38%, #3660d8 72%, #040920 100%)',
};

const ARCTIC_PREVIEW_BG_STYLE = {
  backgroundImage:
    'radial-gradient(65% 150px at 50% 210px, rgba(104, 149, 255, 0.36) 0%, rgba(44, 86, 214, 0.22) 55%, transparent 100%), linear-gradient(to bottom, #f8fbff 0px, #eaf1ff 92px, #cfe0ff 155px, #416ae0 225px, #040920 100%)',
};

export function AdminPageBackgroundsSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminPageBackgroundsSectionProps) {
  const liveAttachmentMode: PageBackgroundAttachmentMode =
    initialConfig.attachmentMode ?? 'scroll';

  const [selectedThemeId, setSelectedThemeId] = useState<PageBackgroundThemeId>(
    initialConfig.themeId
  );
  const [selectedAttachmentMode, setSelectedAttachmentMode] =
    useState<PageBackgroundAttachmentMode>(liveAttachmentMode);
  const [previewPage, setPreviewPage] =
    useState<(typeof TARGET_PAGES)[number]['id']>('home');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedThemeId(initialConfig.themeId);
    setSelectedAttachmentMode(initialConfig.attachmentMode ?? 'scroll');
  }, [initialConfig.themeId, initialConfig.attachmentMode]);

  const activeLiveMeta = getPageBackgroundThemeMeta(initialConfig.themeId);
  const selectedMeta = getPageBackgroundThemeMeta(selectedThemeId);
  const hasUnsavedChanges =
    selectedThemeId !== initialConfig.themeId ||
    selectedAttachmentMode !== liveAttachmentMode;
  const isDefaultSelection =
    selectedThemeId === DEFAULT_PAGE_BACKGROUND_THEME.themeId &&
    selectedAttachmentMode === DEFAULT_PAGE_BACKGROUND_THEME.attachmentMode;

  const handleSave = async (
    themeToSave: PageBackgroundThemeId = selectedThemeId,
    attachmentToSave: PageBackgroundAttachmentMode = selectedAttachmentMode
  ) => {
    setSaving(true);
    try {
      const saved = await adminSavePageBackgroundThemeConfig(
        adminUid,
        themeToSave,
        attachmentToSave
      );
      setSelectedThemeId(saved.themeId);
      setSelectedAttachmentMode(saved.attachmentMode);
      onConfigSaved(saved);
      const savedMeta = getPageBackgroundThemeMeta(saved.themeId);
      const modeLabel =
        saved.attachmentMode === 'fixed' ? 'Fixed Background' : 'Scrollable Background';
      onNotify(
        `Saved "${savedMeta.name}" (${modeLabel}) across website backgrounds.`,
        'ok'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not save page background settings.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  const previewBackdropStyle =
    selectedThemeId === 'arctic-zenith-abyss'
      ? ARCTIC_PREVIEW_BG_STYLE
      : selectedThemeId === 'sopabox'
        ? SOPABOX_PREVIEW_BG_STYLE
        : undefined;

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-2xl admin-glass-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Shared Page Background Themes
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/25 text-[10.5px] font-semibold text-emerald-300">
              Live: {activeLiveMeta.name} ·{' '}
              {liveAttachmentMode === 'fixed' ? 'Fixed Background' : 'Scrollable'}
            </span>
          </div>
          <p className="text-xs text-[#a4a9b8] leading-relaxed">
            Background-only theme &amp; scroll-behavior switch applied across{' '}
            <strong className="text-slate-100">Home</strong>,{' '}
            <strong className="text-slate-100">Counselling</strong>,{' '}
            <strong className="text-slate-100">Notice Board</strong>,{' '}
            <strong className="text-slate-100">Subscription</strong>, and dark grid backdrops. Zero page objects, layouts, or cards are modified.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isDefaultSelection && (
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void handleSave(
                  DEFAULT_PAGE_BACKGROUND_THEME.themeId,
                  DEFAULT_PAGE_BACKGROUND_THEME.attachmentMode
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.11] text-xs font-medium text-slate-200 hover:bg-white/[0.10] disabled:opacity-50 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Default</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || !hasUnsavedChanges}
            onClick={() => void handleSave(selectedThemeId, selectedAttachmentMode)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 disabled:opacity-45 cursor-pointer transition-colors shadow-sm"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {saving
                ? 'Saving…'
                : hasUnsavedChanges
                  ? 'Save & Publish Background'
                  : 'Saved Live'}
            </span>
          </button>
        </div>
      </div>

      {/* Explicit Website Background Scroll Behavior Option (Scrollable vs Fixed Viewport) */}
      <div className="rounded-2xl admin-glass-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Pin className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-bold text-white">
                Whole Website Background Behavior
              </h3>
            </div>
            <p className="text-xs text-[#a4a9b8]">
              Applies to whichever background theme is active. Select an option explicitly and click{' '}
              <strong className="text-slate-100">Save &amp; Publish Background</strong> above to update the live site.
            </p>
          </div>
          <span className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.09] text-[11px] font-mono text-indigo-200 shrink-0">
            Selected: {selectedAttachmentMode === 'fixed' ? 'Fixed Background' : 'Scrollable'}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Website background scroll behavior"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {ATTACHMENT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selectedAttachmentMode === opt.id;
            const isLive = liveAttachmentMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedAttachmentMode(opt.id)}
                className={`text-left rounded-xl p-3.5 sm:p-4 border transition-all cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? 'border-indigo-300/60 bg-indigo-400/[0.11] shadow-[0_0_0_1px_rgba(165,180,252,0.28),0_14px_30px_-18px_rgba(99,102,241,0.45)]'
                    : 'border-white/[0.09] bg-white/[0.025] hover:border-white/25 hover:bg-white/[0.045]'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    isSelected
                      ? 'bg-indigo-300 border-indigo-200 text-zinc-950'
                      : 'bg-white/[0.05] border-white/[0.1] text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white">
                      {opt.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.09] text-[10px] font-mono text-[#a4a9b8]">
                        {opt.badge}
                      </span>
                      {isLive && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-semibold text-emerald-200">
                          Live
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#8e93a4] leading-relaxed">
                    {opt.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Theme Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PAGE_BACKGROUND_THEMES.map((theme) => {
          const isSelected = selectedThemeId === theme.id;
          const isLive = initialConfig.themeId === theme.id;
          const isLightTopSwatch = theme.id === 'arctic-zenith-abyss';
          const isSopaboxSwatch = theme.id === 'sopabox';
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => setSelectedThemeId(theme.id)}
              className={`text-left rounded-2xl overflow-hidden border transition-all cursor-pointer group ${
                isSelected
                  ? 'border-indigo-300/55 bg-white/[0.07] shadow-[0_0_0_1px_rgba(165,180,252,0.28),0_18px_36px_-22px_rgba(99,102,241,0.45)]'
                  : 'border-white/[0.09] admin-glass-card hover:border-white/25'
              }`}
            >
              {/* Authentic Mini CSS Theme Swatch Canvas */}
              <div
                data-page-bg-theme={theme.id}
                className="relative h-36 sm:h-40 w-full overflow-hidden border-b border-white/[0.08]"
              >
                <div
                  className="w-full h-full bg-obsidian-grid relative"
                  style={
                    isLightTopSwatch
                      ? ARCTIC_MINI_BG_STYLE
                      : isSopaboxSwatch
                        ? SOPABOX_MINI_BG_STYLE
                        : undefined
                  }
                >
                  {/* Mock translucent navbar bar inside preview */}
                  <div
                    className={`h-6 w-full border-b flex items-center justify-between px-3 ${
                      isLightTopSwatch
                        ? 'bg-white/70 border-[#dce6fb]/85 backdrop-blur-md'
                        : theme.id === 'obsidian-default'
                          ? 'bg-[#09090B]/88 border-white/[0.08]'
                          : theme.id === 'sopabox'
                            ? 'bg-[#0b0c10]/78 border-white/[0.12] backdrop-blur-md'
                            : 'bg-black/85 border-white/[0.08]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-10 rounded-full ${
                        isLightTopSwatch ? 'bg-[#080d1e]/75' : 'bg-white/35'
                      }`}
                    />
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-5 rounded-full ${
                          isLightTopSwatch ? 'bg-[#080d1e]/40' : 'bg-white/25'
                        }`}
                      />
                      <span
                        className={`h-1.5 w-5 rounded-full ${
                          isLightTopSwatch ? 'bg-[#080d1e]/40' : 'bg-white/25'
                        }`}
                      />
                      <span
                        className={`h-1.5 w-5 rounded-full ${
                          isLightTopSwatch ? 'bg-[#080d1e]/40' : 'bg-white/25'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Minimal wireframe content hints so backdrop color/contrast stands out */}
                  <div className="p-3.5 space-y-2">
                    <span
                      className={`block h-2 w-24 rounded-full ${
                        isLightTopSwatch ? 'bg-[#080d1e]/85' : 'bg-white/60'
                      }`}
                    />
                    <span
                      className={`block h-1.5 w-40 rounded-full ${
                        isLightTopSwatch ? 'bg-[#1d4ed8]/65' : 'bg-white/25'
                      }`}
                    />
                    <div className="pt-1 flex items-center gap-1.5">
                      <span
                        className={`h-4 w-14 rounded-full ${
                          isLightTopSwatch ? 'bg-[#080d1e]' : 'bg-white/85'
                        }`}
                      />
                      <span
                        className={`h-4 w-14 rounded-full border ${
                          isLightTopSwatch
                            ? 'bg-[#080d1e]/10 border-[#080d1e]/25'
                            : 'bg-white/15 border-white/20'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Status / Active tags */}
                  <div className="absolute top-8 right-2.5 flex items-center gap-1.5">
                    {isLive && (
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold backdrop-blur-md ${
                          isLightTopSwatch
                            ? 'bg-emerald-600/15 border-emerald-700/35 text-emerald-900'
                            : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        }`}
                      >
                        Live
                      </span>
                    )}
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center border backdrop-blur-md transition-colors ${
                        isSelected
                          ? 'bg-indigo-300 border-indigo-200 text-zinc-950'
                          : 'bg-black/45 border-white/20 text-transparent group-hover:border-white/40'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Metadata & Palette Stops */}
              <div className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white group-hover:text-indigo-200 transition-colors">
                    {theme.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.09] text-[10px] font-mono text-[#a4a9b8]">
                    {theme.badge}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-indigo-200/85">{theme.tagline}</p>
                <p className="text-xs text-[#8e93a4] leading-relaxed">{theme.description}</p>
                <div className="pt-1 flex items-center gap-1.5">
                  {theme.swatches.map((hex, idx) => (
                    <span
                      key={`${hex}-${idx}`}
                      title={hex}
                      className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="text-[10.5px] font-mono text-[#7b8091] ml-1">
                    {theme.swatches.join(' · ')}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Large Context Preview (Scrollable inside box to verify Fixed vs Scrollable live!) */}
      <div className="rounded-2xl admin-glass-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Monitor className="w-4 h-4 text-indigo-300" aria-hidden="true" />
            <h3 className="text-sm font-bold text-white">
              Live Backdrop &amp; Navbar Preview ({selectedMeta.name})
            </h3>
            <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[10.5px] font-mono text-indigo-200">
              {selectedAttachmentMode === 'fixed'
                ? 'Fixed Viewport (scroll box to test)'
                : 'Scrollable (scroll box to test)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TARGET_PAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreviewPage(p.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  previewPage === p.id
                    ? 'bg-white/[0.14] text-white border-white/25'
                    : 'bg-white/[0.04] text-[#a4a9b8] border-white/[0.08] hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div
          data-page-bg-theme={selectedThemeId}
          className="relative h-[300px] rounded-2xl overflow-hidden border border-white/[0.1] bg-[#09090b]"
        >
          {/* Fixed viewport layer inside preview when Fixed Background is selected */}
          {selectedAttachmentMode === 'fixed' && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none bg-obsidian-grid"
              style={previewBackdropStyle}
            />
          )}

          {/* Scrollable Preview Content Container */}
          <div
            className={`relative z-10 h-full overflow-y-auto ${
              selectedAttachmentMode === 'scroll' ? 'bg-obsidian-grid' : ''
            }`}
            style={
              selectedAttachmentMode === 'scroll'
                ? { ...previewBackdropStyle, minHeight: '100%' }
                : undefined
            }
          >
            {/* Frosted Adaptive Sticky Navbar Preview Strip */}
            <div
              className={`sticky top-0 z-20 px-4 sm:px-6 h-12 border-b flex items-center justify-between ${
                selectedThemeId === 'arctic-zenith-abyss'
                  ? 'bg-white/65 border-[#dce6fb]/90 backdrop-blur-2xl'
                  : selectedThemeId === 'obsidian-default'
                    ? 'bg-[#09090B]/88 border-white/[0.08] backdrop-blur-xl'
                    : selectedThemeId === 'sopabox'
                      ? 'bg-[#0b0c10]/78 border-white/[0.12] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'bg-black/82 border-white/[0.08] backdrop-blur-2xl'
              }`}
            >
              <span
                className={`relative z-10 text-xs font-display font-bold ${
                  selectedThemeId === 'arctic-zenith-abyss' ? 'text-[#080d1e]' : 'text-white'
                }`}
              >
                IATX Edge™
              </span>
              <div
                className={`relative z-10 hidden sm:flex items-center gap-4 text-[11px] ${
                  selectedThemeId === 'arctic-zenith-abyss' ? 'text-slate-700' : 'text-zinc-300'
                }`}
              >
                <span>Home</span>
                <span>Counselling</span>
                <span>Notices</span>
                <span>Subscription</span>
              </div>
              <span
                className={`relative z-10 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  selectedThemeId === 'arctic-zenith-abyss'
                    ? 'bg-[#080d1e] text-white'
                    : 'bg-white text-zinc-950'
                }`}
              >
                Sign In
              </span>
            </div>

            {/* Simulated Scrollable Page Stage (tall enough to test scrolling live) */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="arctic-top-zone space-y-2 max-w-md">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-zinc-400 arctic-ink-muted">
                    {previewPage === 'home'
                      ? 'Home Hero Grid Backdrop'
                      : previewPage === 'counselling'
                        ? 'Counselling Page Backdrop'
                        : previewPage === 'notice-board'
                          ? 'Notice Board Page Backdrop'
                          : 'Subscription Page Backdrop'}
                  </p>
                  <p className="font-display text-xl sm:text-2xl font-bold text-white arctic-ink-strong">
                    {previewPage === 'home'
                      ? 'From IAT/NEST to college life, '
                      : previewPage === 'counselling'
                        ? 'NSICGP Personalized Counselling & Checklist Hub'
                        : previewPage === 'notice-board'
                          ? 'IISER Notices & Official Updates'
                          : 'Free Resources vs. NSICGP Paid Guide'}
                    {previewPage === 'home' && (
                      <span className="text-zinc-400 arctic-ink-accent">one student hub.</span>
                    )}
                  </p>
                  <p className="text-xs text-zinc-300/80 leading-relaxed arctic-ink-muted">
                    {selectedAttachmentMode === 'fixed'
                      ? 'Fixed mode active: scroll down inside this preview frame to see text and cards glide over the pinned background.'
                      : 'Scrollable mode active: scroll down inside this preview frame to see the background move together with content.'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#111114]/88 border border-white/[0.12] backdrop-blur-md p-3.5 sm:w-56 shrink-0 space-y-1.5 shadow-lg">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-200">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {selectedAttachmentMode === 'fixed' ? 'Viewport Pinned' : 'Standard Scroll'}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    High-contrast ink and frosted glass adapt cleanly over {selectedMeta.name}.
                  </p>
                </div>
              </div>

              {/* Second row of cards to make scroll preview genuinely scrollable */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="rounded-xl bg-[#111114]/86 border border-white/[0.1] backdrop-blur-md p-4 space-y-1">
                  <p className="text-xs font-bold text-white">Counselling &amp; Rank Predictor</p>
                  <p className="text-[11px] text-zinc-400">
                    Scroll inside this box to verify how floating cards glide across the{' '}
                    {selectedAttachmentMode === 'fixed' ? 'pinned viewport backdrop' : 'scrolling backdrop'}.
                  </p>
                </div>
                <div className="rounded-xl bg-[#111114]/86 border border-white/[0.1] backdrop-blur-md p-4 space-y-1">
                  <p className="text-xs font-bold text-white">Zero Layout Disruption</p>
                  <p className="text-[11px] text-zinc-400">
                    Cards, buttons, and typography remain sharp while the background stays{' '}
                    {selectedAttachmentMode === 'fixed' ? 'fixed in place' : 'anchored to document flow'}.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
