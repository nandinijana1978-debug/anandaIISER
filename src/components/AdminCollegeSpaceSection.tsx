import { useEffect, useState } from 'react';
import {
  Check,
  GraduationCap,
  Image as ImageIcon,
  Info,
  RotateCcw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import { publicAsset } from '../data/channelData';
import { DEGREE_PROGRAMS } from '../data/collegeSpaceData';
import {
  adminSaveCollegeSpaceConfig,
  COLLEGE_SPACE_CUTOUT_OPTIONS,
  COLLEGE_SPACE_DEGREE_IDS,
  DEFAULT_COLLEGE_SPACE_CONFIG,
  DEFAULT_COLLEGE_SPACE_DEGREE_THEMES,
  getCollegeSpaceCutoutOption,
  resolveCollegeSpaceCutoutUrl,
  sanitizeCollegeSpaceDegreeThemes,
  type CollegeSpaceCutoutPngId,
  type CollegeSpaceDegreeCardThemeId,
  type CollegeSpaceDegreeId,
  type CollegeSpaceDegreeThemesMap,
  type CollegeSpaceSiteConfig,
} from '../services/collegeSpaceConfig';

interface AdminCollegeSpaceSectionProps {
  adminUid: string;
  initialConfig: CollegeSpaceSiteConfig;
  onConfigSaved: (saved: CollegeSpaceSiteConfig) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
}

const DEGREE_THEME_OPTIONS: {
  id: CollegeSpaceDegreeCardThemeId;
  label: string;
  shortLabel: string;
}[] = [
  {
    id: 'purple-halftone',
    label: 'Purple Halftone',
    shortLabel: 'Purple',
  },
  {
    id: 'silver-halftone',
    label: 'Silver Halftone',
    shortLabel: 'Silver',
  },
  {
    id: 'obsidian-blue-shimmer',
    label: 'Obsidian Blue Shimmer',
    shortLabel: 'Obsidian Shimmer',
  },
];

export function AdminCollegeSpaceSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminCollegeSpaceSectionProps) {
  const [selectedCutout, setSelectedCutout] = useState<CollegeSpaceCutoutPngId>(
    initialConfig.heroCutoutPng || DEFAULT_COLLEGE_SPACE_CONFIG.heroCutoutPng
  );
  const [selectedThemes, setSelectedThemes] = useState<CollegeSpaceDegreeThemesMap>(
    sanitizeCollegeSpaceDegreeThemes(initialConfig.degreeCardThemes)
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSelectedCutout(
      initialConfig.heroCutoutPng || DEFAULT_COLLEGE_SPACE_CONFIG.heroCutoutPng
    );
    setSelectedThemes(sanitizeCollegeSpaceDegreeThemes(initialConfig.degreeCardThemes));
  }, [initialConfig.heroCutoutPng, initialConfig.degreeCardThemes]);

  const normalizedInitialThemes = sanitizeCollegeSpaceDegreeThemes(
    initialConfig.degreeCardThemes
  );
  const normalizedInitialCutout =
    initialConfig.heroCutoutPng || DEFAULT_COLLEGE_SPACE_CONFIG.heroCutoutPng;

  const isDirty =
    selectedCutout !== normalizedInitialCutout ||
    COLLEGE_SPACE_DEGREE_IDS.some(
      (id) => selectedThemes[id] !== normalizedInitialThemes[id]
    );

  const handleSetDegreeTheme = (
    degreeId: CollegeSpaceDegreeId,
    themeId: CollegeSpaceDegreeCardThemeId
  ) => {
    setSelectedThemes((prev) => ({
      ...prev,
      [degreeId]: themeId,
    }));
  };

  const handleApplyAllTheme = (
    mode: 'default-mixed' | CollegeSpaceDegreeCardThemeId
  ) => {
    if (mode === 'default-mixed') {
      setSelectedThemes({ ...DEFAULT_COLLEGE_SPACE_DEGREE_THEMES });
      return;
    }
    const next = { ...DEFAULT_COLLEGE_SPACE_DEGREE_THEMES };
    for (const id of COLLEGE_SPACE_DEGREE_IDS) {
      next[id] = mode;
    }
    setSelectedThemes(next);
  };

  const handleReset = () => {
    setSelectedCutout(normalizedInitialCutout);
    setSelectedThemes(normalizedInitialThemes);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await adminSaveCollegeSpaceConfig(adminUid, {
        heroCutoutPng: selectedCutout,
        degreeCardThemes: selectedThemes,
      });
      onConfigSaved(saved);
      onNotify(
        `Saved College Space: ${getCollegeSpaceCutoutOption(saved.heroCutoutPng).label} & degree card themes updated.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/permission|insufficient/i.test(msg)) {
        onNotify(
          'Firestore rejected saving College Space settings (PERMISSION_DENIED) — ensure updated firestore.rules are deployed, then try again.',
          'err'
        );
      } else {
        onNotify(
          `Could not save College Space settings${msg ? `: ${msg}` : '. Please check your connection and try again.'}`,
          'err'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const previewCutoutUrl = resolveCollegeSpaceCutoutUrl(selectedCutout);
  const previewCutoutOpt = getCollegeSpaceCutoutOption(selectedCutout);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-xs font-mono text-zinc-300">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>College Space Hub Appearance</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            College Space Cutout PNG &amp; Degree Card Themes
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Choose the sticker beside the <strong className="text-zinc-200">College Space Resource Hub</strong> headline and set individual themes for all 10 Browse by Degree cards.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Draft</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-display text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors shadow-[0_0_24px_-4px_rgba(16,185,129,0.5)]"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save College Space'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Cutout PNG Selection */}
      <div className="cs-card-obsidian p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>1. Cutout PNG Beside Headline</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Centered headline on desktop with the selected sticker tucked cleanly to the right of “College Space Resource Hub”.
            </p>
          </div>
          <span className="self-start sm:self-auto px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[11px] font-mono text-zinc-300">
            Selected: {previewCutoutOpt.label}
          </span>
        </div>

        {/* Mini Headline Preview */}
        <div className="rounded-2xl bg-[#070709] border border-white/[0.08] px-4 py-6 flex items-center justify-center">
          <div className="inline-flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-5 text-center md:text-left">
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              College Space Resource Hub
            </span>
            {previewCutoutUrl ? (
              <img
                src={previewCutoutUrl}
                alt={previewCutoutOpt.label}
                className="w-20 sm:w-24 h-auto object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)] shrink-0"
              />
            ) : (
              <span className="px-2.5 py-1 rounded-md border border-dashed border-white/[0.2] text-[11px] font-mono text-zinc-500">
                Sticker hidden
              </span>
            )}
          </div>
        </div>

        {/* Cutout Options Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {COLLEGE_SPACE_CUTOUT_OPTIONS.map((opt) => {
            const picked = selectedCutout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedCutout(opt.id)}
                className={`group text-left rounded-xl p-3 border transition-all cursor-pointer flex flex-col gap-2.5 ${
                  picked
                    ? 'bg-emerald-500/[0.08] border-emerald-400/70 ring-1 ring-emerald-400/40'
                    : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.05] hover:border-white/[0.16]'
                }`}
              >
                <div className="relative h-24 rounded-lg bg-[#09090d] border border-white/[0.06] flex items-center justify-center p-2 overflow-hidden">
                  {opt.assetPath ? (
                    <img
                      src={publicAsset(opt.assetPath)}
                      alt={opt.label}
                      loading="lazy"
                      className="max-h-20 w-auto object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-zinc-500">
                      <X className="w-6 h-6" aria-hidden="true" />
                      <span className="text-[10px] font-mono uppercase">None</span>
                    </div>
                  )}
                  {picked && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-400 text-zinc-950 flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white truncate">
                      {opt.label}
                    </span>
                    {opt.isDefault && (
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.08] text-[9.5px] font-mono text-zinc-300 shrink-0">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 line-clamp-2 leading-snug">
                    {opt.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Browse by Degree Cards Themes */}
      <div className="cs-card-obsidian p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>2. Browse by Degree — Per-Card Themes (10 Degrees)</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Override any degree card independently between Purple Halftone, Silver Halftone, or Obsidian Blue Shimmer. Default mixed colors stay active unless saved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleApplyAllTheme('default-mixed')}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 cursor-pointer transition-colors"
            >
              Restore Default Mixed
            </button>
            <button
              type="button"
              onClick={() => handleApplyAllTheme('obsidian-blue-shimmer')}
              className="px-2.5 py-1.5 rounded-lg bg-[#1a38ff]/20 hover:bg-[#1a38ff]/30 border border-[#1a38ff]/50 text-[11px] font-semibold text-blue-200 cursor-pointer transition-colors"
            >
              All Obsidian Shimmer
            </button>
            <button
              type="button"
              onClick={() => handleApplyAllTheme('silver-halftone')}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 cursor-pointer transition-colors"
            >
              All Silver
            </button>
            <button
              type="button"
              onClick={() => handleApplyAllTheme('purple-halftone')}
              className="px-2.5 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/40 text-[11px] font-semibold text-violet-200 cursor-pointer transition-colors"
            >
              All Purple
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {DEGREE_PROGRAMS.map((degree) => {
            const degreeId = degree.id as CollegeSpaceDegreeId;
            const activeTheme = selectedThemes[degreeId] ?? 'silver-halftone';
            const defaultTheme =
              DEFAULT_COLLEGE_SPACE_DEGREE_THEMES[degreeId] ?? 'silver-halftone';

            return (
              <div
                key={degree.id}
                className="rounded-xl bg-[#09090d] border border-white/[0.09] p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-zinc-500">
                        {degree.code}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] text-[10px] font-medium text-zinc-300">
                        {degree.group}
                      </span>
                      {activeTheme === defaultTheme && (
                        <span className="text-[10px] font-mono text-zinc-500">
                          (Default)
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-sm font-bold text-white leading-snug truncate">
                      {degree.name}
                    </h4>
                  </div>

                  {/* Mini Live Surface Swatch */}
                  <div className="shrink-0">
                    {activeTheme === 'obsidian-blue-shimmer' ? (
                      <div
                        className="bento-decider-shell w-14 h-9"
                        style={{ borderRadius: '8px' }}
                        title="Obsidian Blue Shimmer"
                      >
                        <div
                          className="relative z-10 w-full h-full flex items-center justify-center overflow-hidden"
                          style={{
                            borderRadius: '7px',
                            background:
                              'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
                          }}
                        >
                          <div className="bento-decider-sheen" aria-hidden="true" />
                          <span className="relative z-10 font-mono text-[10px] font-bold text-blue-300">
                            {degree.code}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`w-14 h-9 rounded-lg flex items-center justify-center ${
                          activeTheme === 'purple-halftone'
                            ? 'cs-card-studio'
                            : 'cs-card-obsidian'
                        }`}
                        title={
                          activeTheme === 'purple-halftone'
                            ? 'Purple Halftone'
                            : 'Silver Halftone'
                        }
                      >
                        <span className="font-mono text-[10px] font-bold text-white">
                          {degree.code}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3-Way Segmented Selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  {DEGREE_THEME_OPTIONS.map((opt) => {
                    const isPicked = activeTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSetDegreeTheme(degreeId, opt.id)}
                        className={`px-2 py-2 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1 ${
                          isPicked
                            ? opt.id === 'obsidian-blue-shimmer'
                              ? 'bg-[#1a38ff] text-white border-[#1a38ff] shadow-[0_0_16px_-4px_rgba(26,56,255,0.75)]'
                              : opt.id === 'purple-halftone'
                                ? 'bg-violet-500/25 text-white border-violet-400/70'
                                : 'bg-white text-zinc-950 border-white'
                            : 'bg-white/[0.03] text-zinc-400 border-white/[0.08] hover:bg-white/[0.08] hover:text-zinc-200'
                        }`}
                      >
                        {isPicked && <Check className="w-3 h-3 shrink-0 stroke-[3]" aria-hidden="true" />}
                        <span className="truncate">{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 text-xs text-zinc-400 bg-white/[0.03] p-3 rounded-xl border border-white/[0.06]">
          <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Changes take effect immediately across the College Space page once you click <strong className="text-zinc-200">Save College Space</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
