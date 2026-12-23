import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Calculator,
  Check,
  Compass,
  Info,
  LayoutGrid,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  adminSaveHeroButtonsThemeConfig,
  type HeroButtonsThemeConfig,
  type HeroButtonsThemeId,
} from '../services/heroButtonsTheme';
import { THEME_CLASSES } from '../theme/cardTheme';
import { YouTubeLogo } from './YouTubeIcons';

interface AdminHeroButtonsSectionProps {
  adminUid: string;
  initialConfig: HeroButtonsThemeConfig;
  onConfigSaved: (saved: HeroButtonsThemeConfig) => void;
  onNotify: (msg: string) => void;
}

interface ThemeOption {
  id: HeroButtonsThemeId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  accentColor: string;
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'status-badges',
    name: 'Status Badges (Attached Image Theme)',
    badge: 'Default / New',
    tagline: 'Dark translucent status badges with rich accent tints',
    description:
      'Modeled after modern dark status badges: rich emerald, lavender, crimson, and sky blue translucent badges with crisp colored icons, alongside a pure white primary Counselling Help button. Staggered in 2 rows with medium 14px rounded corners.',
    accentColor: 'emerald',
  },
  {
    id: 'halftone-silver',
    name: 'Halftone Silver & Purple (Classic Theme)',
    badge: 'Classic',
    tagline: 'Obsidian halftone silver and studio purple metallic',
    description:
      'The original obsidian halftone silver and purple metallic button style, restructured into the same 5-button 2-row cluster with white Counselling Help button.',
    accentColor: 'indigo',
  },
];

export function AdminHeroButtonsSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
}: AdminHeroButtonsSectionProps) {
  const [selectedTheme, setSelectedTheme] = useState<HeroButtonsThemeId>(
    initialConfig.themeId || 'status-badges'
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await adminSaveHeroButtonsThemeConfig(adminUid, selectedTheme);
      onConfigSaved(saved);
      onNotify('Hero buttons theme saved successfully.');
    } catch {
      onNotify('Hero buttons theme preference cached locally.');
    } finally {
      setSaving(false);
    }
  };

  const isDirty = selectedTheme !== initialConfig.themeId;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-xs font-mono text-zinc-300">
            <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Homepage Hero CTA Customization</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            Hero Buttons Theme &amp; Stacking
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Control which visual styling to display on the 5 homepage hero buttons. Both options use the new 2-row staggered cluster layout with medium rounded corners.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-start sm:self-auto">
          {isDirty && (
            <button
              type="button"
              onClick={() => setSelectedTheme(initialConfig.themeId)}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-zinc-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-display text-xs sm:text-sm font-bold transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Theme Preference'}</span>
          </button>
        </div>
      </div>

      {/* Theme Choice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {THEME_OPTIONS.map((opt) => {
          const isSelected = selectedTheme === opt.id;
          const isLive = initialConfig.themeId === opt.id;

          return (
            <div
              key={opt.id}
              onClick={() => setSelectedTheme(opt.id)}
              className={`relative rounded-2xl p-5 sm:p-6 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-gradient-to-br from-emerald-950/30 via-zinc-900/80 to-zinc-950 border-emerald-400/50 shadow-[0_12px_32px_-12px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]'
                  : 'bg-zinc-900/60 hover:bg-zinc-900/90 border-white/[0.1] hover:border-white/[0.2]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold tracking-wide uppercase ${
                        isSelected
                          ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                          : 'bg-white/[0.06] text-zinc-400 border border-white/[0.08]'
                      }`}
                    >
                      {opt.badge}
                    </span>
                    {isLive && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white text-zinc-950">
                        Active on Site
                      </span>
                    )}
                  </div>

                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-emerald-400 bg-emerald-400 text-zinc-950'
                        : 'border-white/30 bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>

                <div className="space-y-1">
                  <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
                    {opt.name}
                  </h3>
                  <p className="text-xs text-zinc-300 font-medium">{opt.tagline}</p>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">{opt.description}</p>
              </div>

              {/* Mini Preview Chip Strip */}
              <div className="pt-3 border-t border-white/[0.08] flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] font-mono text-zinc-500 mr-1">Preview:</span>
                {opt.id === 'status-badges' ? (
                  <>
                    <span className="px-2 py-1 rounded-lg bg-white text-zinc-950 text-[10.5px] font-bold">
                      White
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#122416] text-[#34d399] border border-[#34d399]/30 text-[10.5px] font-bold">
                      Emerald
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#1b152e] text-[#c084fc] border border-[#c084fc]/30 text-[10.5px] font-bold">
                      Purple
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#261318] text-[#f87171] border border-[#f87171]/30 text-[10.5px] font-bold">
                      Red
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#101c33] text-[#60a5fa] border border-[#60a5fa]/30 text-[10.5px] font-bold">
                      Blue
                    </span>
                  </>
                ) : (
                  <>
                    <span className="px-2 py-1 rounded-lg bg-white text-zinc-950 text-[10.5px] font-bold">
                      White
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#18181b] text-zinc-200 border border-white/20 text-[10.5px] font-bold">
                      Obsidian
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#2e1065]/40 text-purple-200 border border-purple-400/30 text-[10.5px] font-bold">
                      Purple Studio
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-[#18181b] text-zinc-200 border border-white/20 text-[10.5px] font-bold">
                      Halftone
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Live Preview Box */}
      <div className="cs-card-obsidian p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Interactive Live Preview</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Exact appearance of the 5 stacked buttons on the homepage hero under the selected{' '}
              <strong className="text-zinc-200">
                {selectedTheme === 'status-badges' ? 'Status Badges' : 'Halftone Silver'}
              </strong>{' '}
              theme.
            </p>
          </div>
          <span className="text-[11px] font-mono text-zinc-400 bg-white/[0.04] px-2.5 py-1 rounded-md border border-white/[0.08]">
            Variable Widths · 14px Medium Radius
          </span>
        </div>

        {/* Live Buttons Dock Rendered in Selected Theme */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#08080b] border border-white/[0.08] flex items-center justify-start">
          <div className="w-full max-w-xl space-y-3">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
              Hero CTA Section Preview
            </span>

            {/* The 5 Stacked Buttons */}
            <div className="p-2 sm:p-2.5 rounded-[22px] bg-white/[0.02] border border-white/[0.08] shadow-[0_18px_40px_-22px_rgba(0,0,0,0.9)] max-w-fit flex flex-col gap-2 sm:gap-2.5">
              {/* Row 1: 2 buttons (Counselling Help + Rank Predictor) */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                {/* 1. Counselling Help (Always White) */}
                <button
                  type="button"
                  className={`group inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl cursor-pointer transition-all duration-200 select-none whitespace-nowrap ${
                    selectedTheme === 'status-badges'
                      ? 'bg-white text-[#09090B] border border-white/90 shadow-[0_4px_14px_rgba(255,255,255,0.18)] hover:bg-zinc-100'
                      : `${THEME_CLASSES.heroSilverButton} h-[38px] sm:h-[42px]`
                  }`}
                >
                  <Check
                    className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                    strokeWidth={2.8}
                    aria-hidden="true"
                  />
                  <span className="font-display text-[12.5px] sm:text-[13.5px] font-bold text-[#09090B] tracking-tight">
                    Counselling Help
                  </span>
                </button>

                {/* 2. Rank Predictor */}
                <button
                  type="button"
                  className={`group inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl cursor-pointer transition-all duration-200 select-none whitespace-nowrap ${
                    selectedTheme === 'status-badges'
                      ? 'bg-[#122416]/90 text-[#34d399] border border-[#34d399]/30 hover:bg-[#183020] hover:border-[#34d399]/55 hover:text-[#4ade80] shadow-[0_4px_14px_rgba(16,185,129,0.15)]'
                      : `${THEME_CLASSES.obsidianHalftoneSilverButton} h-[38px] sm:h-[42px]`
                  }`}
                >
                  <Calculator
                    className={`w-3.5 h-3.5 shrink-0 ${
                      selectedTheme === 'status-badges' ? 'text-[#34d399]' : 'text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-display text-[12.5px] sm:text-[13.5px] font-bold tracking-tight ${
                      selectedTheme === 'status-badges'
                        ? 'text-[#34d399]'
                        : THEME_CLASSES.studioHalftoneSilverLabel
                    }`}
                  >
                    Rank Predictor
                  </span>
                </button>
              </div>

              {/* Row 2: 3 buttons (College Space + Video Guides + Notice Board) */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                {/* 3. College Space */}
                <button
                  type="button"
                  className={`group inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl cursor-pointer transition-all duration-200 select-none whitespace-nowrap ${
                    selectedTheme === 'status-badges'
                      ? 'bg-[#1b152e]/90 text-[#c084fc] border border-[#c084fc]/30 hover:bg-[#251b40] hover:border-[#c084fc]/55 hover:text-[#d8b4fe] shadow-[0_4px_14px_rgba(192,132,252,0.15)]'
                      : `${THEME_CLASSES.studioHalftoneSilverButton} h-[38px] sm:h-[42px]`
                  }`}
                >
                  <Compass
                    className={`w-3.5 h-3.5 shrink-0 ${
                      selectedTheme === 'status-badges' ? 'text-[#c084fc]' : 'text-zinc-200'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-display text-[12.5px] sm:text-[13.5px] font-bold tracking-tight ${
                      selectedTheme === 'status-badges'
                        ? 'text-[#c084fc]'
                        : THEME_CLASSES.studioHalftoneSilverLabel
                    }`}
                  >
                    College Space
                  </span>
                  <ArrowRight
                    className={`w-3 h-3 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                      selectedTheme === 'status-badges' ? 'text-[#c084fc]/70' : 'text-zinc-200'
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* 4. Video Guides with YouTube Logo */}
                <button
                  type="button"
                  className={`group inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl cursor-pointer transition-all duration-200 select-none whitespace-nowrap ${
                    selectedTheme === 'status-badges'
                      ? 'bg-[#261318]/90 text-[#f87171] border border-[#f87171]/30 hover:bg-[#331820] hover:border-[#f87171]/55 hover:text-[#fca5a5] shadow-[0_4px_14px_rgba(248,113,113,0.15)]'
                      : `${THEME_CLASSES.obsidianHalftoneSilverButton} h-[38px] sm:h-[42px]`
                  }`}
                >
                  <YouTubeLogo className="w-3.5 h-2.5 sm:w-4 sm:h-3 shrink-0" />
                  <span
                    className={`font-display text-[12.5px] sm:text-[13.5px] font-bold tracking-tight ${
                      selectedTheme === 'status-badges'
                        ? 'text-[#f87171]'
                        : THEME_CLASSES.studioHalftoneSilverLabel
                    }`}
                  >
                    Video Guides
                  </span>
                </button>

                {/* 5. Notice Board with Red Dot Notification Counter */}
                <div className="relative">
                  <button
                    type="button"
                    className={`group inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl cursor-pointer transition-all duration-200 select-none whitespace-nowrap ${
                      selectedTheme === 'status-badges'
                        ? 'bg-[#101c33]/90 text-[#60a5fa] border border-[#60a5fa]/30 hover:bg-[#162747] hover:border-[#60a5fa]/55 hover:text-[#93c5fd] shadow-[0_4px_14px_rgba(96,165,250,0.15)]'
                        : `${THEME_CLASSES.obsidianHalftoneSilverButton} h-[38px] sm:h-[42px]`
                    }`}
                  >
                    <Bell
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-300 group-hover:rotate-12 ${
                        selectedTheme === 'status-badges' ? 'text-[#60a5fa]' : 'text-zinc-200'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`font-display text-[12.5px] sm:text-[13.5px] font-bold tracking-tight ${
                        selectedTheme === 'status-badges'
                          ? 'text-[#60a5fa]'
                          : THEME_CLASSES.studioHalftoneSilverLabel
                      }`}
                    >
                      Notice Board
                    </span>
                    <ArrowUpRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        selectedTheme === 'status-badges' ? 'text-[#60a5fa]/70' : 'text-zinc-200'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Red Dot Notification Counter Badge */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1 z-20 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-[20px] px-1 rounded-full bg-red-500 text-white text-[10px] sm:text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#09090B,0_2px_8px_rgba(239,68,68,0.7)] pointer-events-none"
                  >
                    3
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-zinc-400 bg-white/[0.03] p-3 rounded-xl border border-white/[0.06]">
          <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            The selected theme is saved in the site configuration document and will be applied instantly to all visitors on the homepage hero section.
          </p>
        </div>
      </div>
    </div>
  );
}
