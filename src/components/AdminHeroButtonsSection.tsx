import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Calculator,
  Check,
  Compass,
  Eye,
  Info,
  LayoutGrid,
  Monitor,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import {
  adminSaveHeroButtonsThemeConfig,
  DEFAULT_HERO_BUTTON_CUSTOM_THEMES,
  DEFAULT_HERO_WIDE_CARDS_SETTINGS,
  DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
  getHeroInstitutePngOption,
  HERO_BUTTON_SLOT_META,
  HERO_INSTITUTE_PNG_OPTIONS,
  HERO_WIDE_CARD_SURFACE_THEMES,
  HOME_TOOLS_SHOWCASE_CARD_META,
  resolveHeroButtonCustomThemeMeta,
  resolveHeroInstitutePngUrl,
  sanitizeHeroButtonCustomThemes,
  sanitizeHeroWideCardsSettings,
  sanitizeHomeToolsShowcaseThemes,
  type HeroButtonCustomThemesMap,
  type HeroButtonSlotKey,
  type HeroButtonsThemeConfig,
  type HeroButtonsThemeId,
  type HeroHeadlineMode,
  type HeroInstitutePngId,
  type HeroWideCardsSettings,
  type HeroWideCardSurfaceThemeId,
  type HomeToolsCardKey,
  type HomeToolsCardThemeId,
  type HomeToolsShowcaseThemesMap,
} from '../services/heroButtonsTheme';
import {
  adminSaveToolsShowcaseThemesConfig,
  DEFAULT_TOOLS_SHOWCASE_CONFIG,
  type ToolsShowcaseSiteConfig,
} from '../services/toolsShowcaseTheme';
import {
  SNAPSHOT_AUTO_GRADIENT_THEMES,
  type SnapshotAutoGradientThemeId,
} from '../services/snapshotQuickAccess';
import { INSTITUTES } from '../data/iatxPortalData';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import { THEME_CLASSES } from '../theme/cardTheme';
import { HeroWideCardsGrid } from './HeroWideCardsGrid';
import { YouTubeLogo } from './YouTubeIcons';

const ADMIN_IISER_LOGOS = INSTITUTES.filter((inst) => inst.category === 'iiser');

function MiniIiserLogoStrip() {
  return (
    <div className="inline-flex flex-nowrap items-center -space-x-1.5 shrink-0" aria-label="7 IISER logos">
      {ADMIN_IISER_LOGOS.map((inst, idx) => (
        <span
          key={inst.id}
          style={{ zIndex: ADMIN_IISER_LOGOS.length - idx }}
          className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-white ring-[1.5px] ring-[#09090d] overflow-hidden p-0.5 shrink-0"
        >
          <img
            src={inst.logoUrl}
            alt={inst.shortName}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </span>
      ))}
    </div>
  );
}

interface AdminHeroButtonsSectionProps {
  adminUid: string;
  initialConfig: HeroButtonsThemeConfig;
  initialToolsShowcase?: ToolsShowcaseSiteConfig;
  onConfigSaved: (saved: HeroButtonsThemeConfig) => void;
  onToolsShowcaseSaved?: (saved: ToolsShowcaseSiteConfig) => void;
  onNotify: (msg: string, kind?: 'ok' | 'err') => void;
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
      'Rich emerald, lavender, crimson, and sky blue translucent buttons alongside a pure white primary Counselling Help button in a compact 2-row horizontal rectangular dock.',
    accentColor: 'emerald',
  },
  {
    id: 'halftone-silver',
    name: 'Halftone Silver & Purple (Classic Theme)',
    badge: 'Classic',
    tagline: 'Obsidian halftone silver and studio purple metallic',
    description:
      'The original obsidian halftone silver and purple metallic button style, structured into the same 5-button 2-row cluster with white Counselling Help button.',
    accentColor: 'indigo',
  },
  {
    id: 'glow-pills',
    name: 'Glow Pills (Attached Image Theme)',
    badge: 'Theme 3',
    tagline: 'Rounded dark pills with vivid right-lit neon edge glow',
    description:
      'Pitch-dark capsule pills with crisp solid pastel icon circles and luminous emerald, cyan, violet, rose, and blue right-edge glows inspired by your attached image.',
    accentColor: 'cyan',
  },
  {
    id: 'custom-5-themes',
    name: '5 Gradient Capsule Themes (Per-Button)',
    badge: 'Theme 4',
    tagline: 'Select a separate gradient theme for each of the 5 buttons',
    description:
      'Borrows the 5 gradient themes (Frost Sky Aura, Neon Spectrum Rim, Pastel Mint Orchid, Cosmic Nebula Glass, Smoked Dusk Mist) to style each hero button independently.',
    accentColor: 'violet',
  },
  {
    id: 'full-width-cards',
    name: 'Full-Width Bento Cards (Theme 5)',
    badge: 'New Theme 5',
    tagline: 'Full desktop width (3 + 2 rows), invisible box, <=8px radius & custom copy',
    description:
      'Spans full desktop width under the institute PNG with an invisible container, Frost Sky + Matte Dark Bento styling by default (320×130px, 8px radius), custom per-card themes, descriptions, and pixel controls.',
    accentColor: 'emerald',
  },
];

function getThemeLabel(id: HeroButtonsThemeId): string {
  if (id === 'status-badges') return 'Status Badges';
  if (id === 'glow-pills') return 'Glow Pills';
  if (id === 'custom-5-themes') return '5 Gradient Capsule Themes';
  if (id === 'full-width-cards') return 'Full-Width Cards';
  return 'Halftone Silver';
}

function HeroButtonsDockPreview({
  themeId,
  institutePng,
  customThemes,
  wideCardsSettings,
  mobileMode = false,
}: {
  themeId: HeroButtonsThemeId;
  institutePng: HeroInstitutePngId;
  customThemes?: HeroButtonCustomThemesMap;
  wideCardsSettings?: HeroWideCardsSettings;
  mobileMode?: boolean;
}) {
  const opt = getHeroInstitutePngOption(institutePng);
  const url = resolveHeroInstitutePngUrl(institutePng);
  const isCustom5 = themeId === 'custom-5-themes';
  const isWideCards = themeId === 'full-width-cards';
  const resolvedWide = sanitizeHeroWideCardsSettings(wideCardsSettings);
  const meta1 = resolveHeroButtonCustomThemeMeta('counselling', customThemes);
  const meta2 = resolveHeroButtonCustomThemeMeta('rankPredictor', customThemes);
  const meta3 = resolveHeroButtonCustomThemeMeta('collegeSpace', customThemes);
  const meta4 = resolveHeroButtonCustomThemeMeta('videoGuides', customThemes);
  const meta5 = resolveHeroButtonCustomThemeMeta('noticeBoard', customThemes);

  if (isWideCards) {
    return (
      <div
        className={`relative flex flex-col ${
          mobileMode ? 'w-full max-w-[356px] mx-auto items-center' : 'w-full items-start'
        }`}
      >
        <img
          src={url}
          alt={`${opt.label} — ${opt.subtitle}`}
          referrerPolicy="no-referrer"
          className={`pointer-events-none select-none relative z-0 max-w-[92%] h-auto drop-shadow-[0_14px_28px_rgba(0,0,0,0.78)] ${
            mobileMode
              ? institutePng === 'iiser-tvm'
                ? 'w-[260px] -mb-5'
                : institutePng === 'iiser-tvm-festive'
                  ? 'w-[260px] -mb-2'
                  : 'w-[250px] -mb-2'
              : `${opt.sizeClass} ${opt.overlapClass}`
          }`}
        />

        <div className="relative z-10 w-full bg-transparent border-0 shadow-none p-0">
          <HeroWideCardsGrid
            layout={mobileMode ? 'mobile' : 'desktop'}
            settings={resolvedWide}
            noticeCount={3}
            showRankPredictor
            interactive={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center ${
        mobileMode ? 'w-full max-w-[356px] mx-auto' : 'w-fit max-w-full'
      }`}
    >
      <img
        src={url}
        alt={`${opt.label} — ${opt.subtitle}`}
        referrerPolicy="no-referrer"
        className={`pointer-events-none select-none relative z-0 max-w-[92%] h-auto drop-shadow-[0_14px_28px_rgba(0,0,0,0.78)] ${
          mobileMode
            ? institutePng === 'iiser-tvm'
              ? 'w-[260px] -mb-5'
              : institutePng === 'iiser-tvm-festive'
                ? 'w-[260px] -mb-2'
                : 'w-[250px] -mb-2'
            : `${opt.sizeClass} ${opt.overlapClass}`
        }`}
      />

      <div
        className={`relative z-10 rounded-[10px] sm:rounded-[12px] bg-[#0e0f13] border border-white/[0.1] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.95)] max-w-full flex flex-col ${
          mobileMode ? 'w-full p-1.5 gap-1.5' : 'w-fit p-2 sm:p-2.5 gap-2 sm:gap-2.5'
        }`}
      >
        {/* Row 1: Counselling Help + Rank Predictor */}
        <div
          className={
            mobileMode
              ? 'grid grid-cols-2 items-stretch gap-1.5 w-full'
              : 'flex flex-wrap items-center gap-2 sm:gap-2.5'
          }
        >
          <button
            type="button"
            style={isCustom5 ? meta1.style : undefined}
            className={`group inline-flex items-center justify-center cursor-default select-none whitespace-nowrap ${
              mobileMode
                ? 'w-full gap-1.5 px-3 py-2.5 min-h-[44px]'
                : 'gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px]'
            } ${
              isCustom5
                ? 'rounded-full'
                : themeId === 'glow-pills'
                  ? 'hero-glow-pill hero-glow-pill--emerald rounded-full'
                  : themeId === 'status-badges'
                    ? 'rounded-[6px] bg-white text-[#09090B] border border-white/90 shadow-[0_4px_14px_rgba(255,255,255,0.18)]'
                    : `rounded-[6px] ${THEME_CLASSES.heroSilverButton}`
            }`}
          >
            {isCustom5 ? (
              <span
                className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                  meta1.isLightSurface ? 'bg-zinc-950 text-white' : 'bg-white/15 text-white'
                }`}
              >
                <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            ) : themeId === 'glow-pills' ? (
              <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#86efac] text-[#050806] flex items-center justify-center shrink-0">
                <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            ) : (
              <Check
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0"
                strokeWidth={2.8}
                aria-hidden="true"
              />
            )}
            <span
              className={`font-display tracking-tight ${
                isCustom5
                  ? `font-semibold ${meta1.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                  : themeId === 'glow-pills'
                    ? 'font-semibold text-[#f4f4f5]'
                    : 'font-bold text-[#09090B]'
              } ${mobileMode ? 'text-[12.5px]' : 'text-[13.5px] sm:text-[14.5px]'}`}
            >
              Counselling Help
            </span>
          </button>

          <button
            type="button"
            style={isCustom5 ? meta2.style : undefined}
            className={`group inline-flex items-center justify-center cursor-default select-none whitespace-nowrap ${
              mobileMode
                ? 'w-full gap-1.5 px-3 py-2.5 min-h-[44px]'
                : 'gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px]'
            } ${
              isCustom5
                ? 'rounded-full'
                : themeId === 'glow-pills'
                  ? 'hero-glow-pill hero-glow-pill--cyan rounded-full'
                  : themeId === 'status-badges'
                    ? 'rounded-[6px] bg-[#122416] text-[#34d399] border border-[#34d399]/30 shadow-[0_4px_14px_rgba(16,185,129,0.15)]'
                    : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
            }`}
          >
            {isCustom5 ? (
              <span
                className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                  meta2.isLightSurface ? 'bg-zinc-950 text-white' : 'bg-white/15 text-white'
                }`}
              >
                <Calculator className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
              </span>
            ) : themeId === 'glow-pills' ? (
              <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#67e8f9] text-[#04090b] flex items-center justify-center shrink-0">
                <Calculator className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
              </span>
            ) : (
              <Calculator
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  themeId === 'status-badges' ? 'text-[#34d399]' : 'text-emerald-400'
                }`}
                aria-hidden="true"
              />
            )}
            <span
              className={`font-display tracking-tight ${
                mobileMode ? 'text-[12.5px]' : 'text-[13.5px] sm:text-[14.5px]'
              } ${
                isCustom5
                  ? `font-semibold ${meta2.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                  : themeId === 'glow-pills'
                    ? 'font-semibold text-[#f4f4f5]'
                    : themeId === 'status-badges'
                      ? 'font-bold text-[#34d399]'
                      : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
              }`}
            >
              Rank Predictor
            </span>
          </button>
        </div>

        {/* Row 2: College Space + Video Guides + Notice Board */}
        <div
          className={
            mobileMode
              ? 'grid grid-cols-2 items-stretch gap-1.5 w-full'
              : 'flex flex-wrap items-center gap-2 sm:gap-2.5'
          }
        >
          <button
            type="button"
            style={isCustom5 ? meta3.style : undefined}
            className={`group inline-flex items-center justify-center cursor-default select-none whitespace-nowrap ${
              mobileMode
                ? 'w-full gap-1.5 px-3 py-2.5 min-h-[44px]'
                : 'gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px]'
            } ${
              isCustom5
                ? 'rounded-full'
                : themeId === 'glow-pills'
                  ? 'hero-glow-pill hero-glow-pill--violet rounded-full'
                  : themeId === 'status-badges'
                    ? 'rounded-[6px] bg-[#1b152e] text-[#c084fc] border border-[#c084fc]/30 shadow-[0_4px_14px_rgba(192,132,252,0.15)]'
                    : `rounded-[6px] ${THEME_CLASSES.studioHalftoneSilverButton}`
            }`}
          >
            {isCustom5 ? (
              <span
                className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                  meta3.isLightSurface ? 'bg-zinc-950 text-white' : 'bg-white/15 text-white'
                }`}
              >
                <Compass className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
              </span>
            ) : themeId === 'glow-pills' ? (
              <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#ddd6fe] text-[#110824] flex items-center justify-center shrink-0">
                <Compass className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
              </span>
            ) : (
              <Compass
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  themeId === 'status-badges' ? 'text-[#c084fc]' : 'text-zinc-200'
                }`}
                aria-hidden="true"
              />
            )}
            <span
              className={`font-display tracking-tight ${
                mobileMode ? 'text-[12.5px]' : 'text-[13.5px] sm:text-[14.5px]'
              } ${
                isCustom5
                  ? `font-semibold ${meta3.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                  : themeId === 'glow-pills'
                    ? 'font-semibold text-[#f4f4f5]'
                    : themeId === 'status-badges'
                      ? 'font-bold text-[#c084fc]'
                      : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
              }`}
            >
              College Space
            </span>
            <ArrowRight
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                isCustom5
                  ? meta3.isLightSurface
                    ? 'text-zinc-800'
                    : 'text-white/80'
                  : themeId === 'glow-pills'
                    ? 'text-[#ddd6fe]/80'
                    : themeId === 'status-badges'
                      ? 'text-[#c084fc]/70'
                      : 'text-zinc-200'
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            style={isCustom5 ? meta4.style : undefined}
            className={`group inline-flex items-center justify-center cursor-default select-none whitespace-nowrap ${
              mobileMode
                ? 'w-full gap-1.5 px-3 py-2.5 min-h-[44px]'
                : 'gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px]'
            } ${
              isCustom5
                ? 'rounded-full'
                : themeId === 'glow-pills'
                  ? 'hero-glow-pill hero-glow-pill--rose rounded-full'
                  : themeId === 'status-badges'
                    ? 'rounded-[6px] bg-[#261318] text-[#f87171] border border-[#f87171]/30 shadow-[0_4px_14px_rgba(248,113,113,0.15)]'
                    : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
            }`}
          >
            {isCustom5 ? (
              <span
                className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                  meta4.isLightSurface ? 'bg-zinc-950' : 'bg-white/90'
                }`}
              >
                <YouTubeLogo className="w-3 h-2" />
              </span>
            ) : themeId === 'glow-pills' ? (
              <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#fda4af] flex items-center justify-center shrink-0">
                <YouTubeLogo className="w-3 h-2" />
              </span>
            ) : (
              <YouTubeLogo className="w-3.5 h-2.5 sm:w-4 sm:h-3 shrink-0" />
            )}
            <span
              className={`font-display tracking-tight ${
                mobileMode ? 'text-[12.5px]' : 'text-[13.5px] sm:text-[14.5px]'
              } ${
                isCustom5
                  ? `font-semibold ${meta4.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                  : themeId === 'glow-pills'
                    ? 'font-semibold text-[#f4f4f5]'
                    : themeId === 'status-badges'
                      ? 'font-bold text-[#f87171]'
                      : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
              }`}
            >
              Video Guides
            </span>
          </button>

          <div className={mobileMode ? 'relative col-span-2 w-full' : 'relative'}>
            <button
              type="button"
              style={isCustom5 ? meta5.style : undefined}
              className={`group inline-flex items-center justify-center cursor-default select-none whitespace-nowrap ${
                mobileMode
                  ? 'w-full gap-1.5 px-3 py-2.5 min-h-[44px]'
                  : 'gap-2.5 px-5 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px]'
              } ${
                isCustom5
                  ? 'rounded-full'
                  : themeId === 'glow-pills'
                    ? 'hero-glow-pill hero-glow-pill--blue rounded-full'
                    : themeId === 'status-badges'
                      ? 'rounded-[6px] bg-[#101c33] text-[#60a5fa] border border-[#60a5fa]/30 shadow-[0_4px_14px_rgba(96,165,250,0.15)]'
                      : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
              }`}
            >
              {isCustom5 ? (
                <span
                  className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                    meta5.isLightSurface ? 'bg-zinc-950 text-white' : 'bg-white/15 text-white'
                  }`}
                >
                  <Bell className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                </span>
              ) : themeId === 'glow-pills' ? (
                <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#bfdbfe] text-[#081226] flex items-center justify-center shrink-0">
                  <Bell className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                </span>
              ) : (
                <Bell
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                    themeId === 'status-badges' ? 'text-[#60a5fa]' : 'text-zinc-200'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`font-display tracking-tight ${
                  mobileMode ? 'text-[12.5px]' : 'text-[13.5px] sm:text-[14.5px]'
                } ${
                  isCustom5
                    ? `font-semibold ${meta5.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                    : themeId === 'glow-pills'
                      ? 'font-semibold text-[#f4f4f5]'
                      : themeId === 'status-badges'
                        ? 'font-bold text-[#60a5fa]'
                        : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
                }`}
              >
                Notice Board
              </span>
              <ArrowUpRight
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                  isCustom5
                    ? meta5.isLightSurface
                      ? 'text-zinc-800'
                      : 'text-white/80'
                    : themeId === 'glow-pills'
                      ? 'text-[#bfdbfe]/80'
                      : themeId === 'status-badges'
                        ? 'text-[#60a5fa]/70'
                        : 'text-zinc-200'
                }`}
                aria-hidden="true"
              />
            </button>
            <span
              aria-hidden="true"
              className="absolute -top-1.5 -right-1 z-20 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-[20px] px-1 rounded-full bg-red-500 text-white text-[10px] sm:text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#0e0f13,0_2px_8px_rgba(239,68,68,0.7)] pointer-events-none"
            >
              3
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminHeroButtonsSection({
  adminUid,
  initialConfig,
  initialToolsShowcase = DEFAULT_TOOLS_SHOWCASE_CONFIG,
  onConfigSaved,
  onToolsShowcaseSaved,
  onNotify,
}: AdminHeroButtonsSectionProps) {
  const initialInstitute: HeroInstitutePngId = initialConfig.institutePng || 'iisc';
  const initialHeadline: HeroHeadlineMode = initialConfig.headlineMode || 'default';
  const initialShowLogos: boolean =
    typeof initialConfig.showHeadlineIiserLogos === 'boolean'
      ? initialConfig.showHeadlineIiserLogos
      : true;
  const { config: nsicgpConfig } = useNsicgpConfig();

  const initialCustomThemes = sanitizeHeroButtonCustomThemes(initialConfig.buttonCustomThemes);
  const initialWideCards = sanitizeHeroWideCardsSettings(initialConfig.wideCardsSettings);
  const initialToolsThemes = sanitizeHomeToolsShowcaseThemes(
    initialToolsShowcase?.themes ?? initialConfig.toolsShowcaseThemes
  );
  const [selectedTheme, setSelectedTheme] = useState<HeroButtonsThemeId>(
    initialConfig.themeId || 'status-badges'
  );
  const [selectedInstitutePng, setSelectedInstitutePng] =
    useState<HeroInstitutePngId>(initialInstitute);
  const [selectedHeadlineMode, setSelectedHeadlineMode] =
    useState<HeroHeadlineMode>(initialHeadline);
  const [selectedShowLogos, setSelectedShowLogos] = useState<boolean>(initialShowLogos);
  const [selectedCustomThemes, setSelectedCustomThemes] =
    useState<HeroButtonCustomThemesMap>(initialCustomThemes);
  const [selectedWideCards, setSelectedWideCards] =
    useState<HeroWideCardsSettings>(initialWideCards);
  const [selectedToolsThemes, setSelectedToolsThemes] =
    useState<HomeToolsShowcaseThemesMap>(initialToolsThemes);
  const [saving, setSaving] = useState(false);
  const [savingTools, setSavingTools] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMobile, setPreviewMobile] = useState(false);

  // Sync draft state when loaded config refreshes from Firestore
  useEffect(() => {
    setSelectedTheme(initialConfig.themeId || 'status-badges');
    setSelectedInstitutePng(initialConfig.institutePng || 'iisc');
    setSelectedHeadlineMode(initialConfig.headlineMode || 'default');
    setSelectedShowLogos(
      typeof initialConfig.showHeadlineIiserLogos === 'boolean'
        ? initialConfig.showHeadlineIiserLogos
        : true
    );
    setSelectedCustomThemes(sanitizeHeroButtonCustomThemes(initialConfig.buttonCustomThemes));
    setSelectedWideCards(sanitizeHeroWideCardsSettings(initialConfig.wideCardsSettings));
    setSelectedToolsThemes(
      sanitizeHomeToolsShowcaseThemes(
        initialToolsShowcase?.themes ?? initialConfig.toolsShowcaseThemes
      )
    );
  }, [
    initialConfig.themeId,
    initialConfig.institutePng,
    initialConfig.headlineMode,
    initialConfig.showHeadlineIiserLogos,
    initialConfig.buttonCustomThemes,
    initialConfig.wideCardsSettings,
    initialConfig.toolsShowcaseThemes,
    initialToolsShowcase?.themes,
  ]);

  // Allow closing preview modal with Escape
  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  const handleSelectSlotTheme = (
    slot: HeroButtonSlotKey,
    themeId: SnapshotAutoGradientThemeId
  ) => {
    setSelectedCustomThemes((prev) => ({ ...prev, [slot]: themeId }));
  };

  const handleWideCardFieldChange = (
    slot: HeroButtonSlotKey,
    patch: Partial<{
      title: string;
      description: string;
      surfaceTheme: HeroWideCardSurfaceThemeId;
    }>
  ) => {
    setSelectedWideCards((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [slot]: {
          ...prev.cards[slot],
          ...patch,
        },
      },
    }));
  };

  const handleApplyWidePreset = (
    preset: 'theme5-default' | 'attached-dark' | 'mixed-monochrome' | 'all-frosted'
  ) => {
    setSelectedWideCards((prev) => {
      const nextCards = { ...prev.cards };
      if (preset === 'theme5-default') {
        HERO_BUTTON_SLOT_META.forEach((s) => {
          nextCards[s.key] = {
            ...nextCards[s.key],
            surfaceTheme: s.key === 'counselling' ? 'obsidian-blue-shimmer' : 'obsidian-bento',
          };
        });
      } else if (preset === 'attached-dark') {
        HERO_BUTTON_SLOT_META.forEach((s) => {
          nextCards[s.key] = { ...nextCards[s.key], surfaceTheme: 'obsidian-bento' };
        });
      } else if (preset === 'all-frosted') {
        HERO_BUTTON_SLOT_META.forEach((s) => {
          nextCards[s.key] = { ...nextCards[s.key], surfaceTheme: 'frosted-glass' };
        });
      } else {
        const map: Record<HeroButtonSlotKey, HeroWideCardSurfaceThemeId> = {
          counselling: 'light-gray',
          rankPredictor: 'frosted-glass',
          collegeSpace: 'black-to-gray',
          videoGuides: 'frosted-glass',
          noticeBoard: 'black-to-gray',
        };
        HERO_BUTTON_SLOT_META.forEach((s) => {
          nextCards[s.key] = { ...nextCards[s.key], surfaceTheme: map[s.key] };
        });
      }
      return { ...prev, cards: nextCards };
    });
  };

  const handleSelectToolsTheme = (
    cardKey: HomeToolsCardKey,
    themeId: HomeToolsCardThemeId
  ) => {
    setSelectedToolsThemes((prev) => ({
      ...prev,
      [cardKey]: themeId,
    }));
  };

  const handleSaveToolsThemes = async () => {
    setSavingTools(true);
    const sanitizedTools = sanitizeHomeToolsShowcaseThemes(selectedToolsThemes);
    setSelectedToolsThemes(sanitizedTools);
    try {
      const savedTools = await adminSaveToolsShowcaseThemesConfig(adminUid, sanitizedTools);
      onToolsShowcaseSaved?.(savedTools);
      const shimmerCount = Object.values(savedTools.themes).filter(
        (v) => v === 'obsidian-blue-shimmer'
      ).length;
      onNotify(
        shimmerCount > 0
          ? `Saved Explore Tools & Programs card themes (${shimmerCount} Obsidian Blue Shimmer).`
          : 'Saved Explore Tools & Programs card themes (All Default).'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/permission|insufficient/i.test(msg)) {
        onNotify(
          'Firestore rejected saving card themes (PERMISSION_DENIED) — ensure updated firestore.rules are deployed, then save again.',
          'err'
        );
      } else {
        onNotify(
          `Could not save card themes${msg ? `: ${msg}` : '. Please check your connection and try again.'}`,
          'err'
        );
      }
    } finally {
      setSavingTools(false);
    }
  };

  const customThemesDirty = HERO_BUTTON_SLOT_META.some(
    (s) =>
      selectedCustomThemes[s.key] !==
      (initialCustomThemes[s.key] ?? DEFAULT_HERO_BUTTON_CUSTOM_THEMES[s.key])
  );

  const wideCardsDirty =
    selectedWideCards.cardHeightPx !== initialWideCards.cardHeightPx ||
    selectedWideCards.cardMinWidthPx !== initialWideCards.cardMinWidthPx ||
    selectedWideCards.borderRadiusPx !== initialWideCards.borderRadiusPx ||
    HERO_BUTTON_SLOT_META.some((s) => {
      const cur = selectedWideCards.cards[s.key];
      const orig = initialWideCards.cards[s.key];
      return (
        cur.title !== orig.title ||
        cur.description !== orig.description ||
        cur.surfaceTheme !== orig.surfaceTheme
      );
    });

  const toolsThemesDirty = HOME_TOOLS_SHOWCASE_CARD_META.some(
    (c) =>
      selectedToolsThemes[c.key] !==
      (initialToolsThemes[c.key] ?? DEFAULT_HOME_TOOLS_SHOWCASE_THEMES[c.key])
  );

  const heroSettingsDirty =
    selectedTheme !== initialConfig.themeId ||
    selectedInstitutePng !== initialInstitute ||
    selectedHeadlineMode !== initialHeadline ||
    selectedShowLogos !== initialShowLogos ||
    customThemesDirty ||
    wideCardsDirty;

  const isDirty = heroSettingsDirty || toolsThemesDirty;

  const handleSave = async () => {
    setSaving(true);
    const sanitizedWide = sanitizeHeroWideCardsSettings(selectedWideCards);
    const sanitizedTools = sanitizeHomeToolsShowcaseThemes(selectedToolsThemes);
    setSelectedWideCards(sanitizedWide);
    setSelectedToolsThemes(sanitizedTools);
    try {
      const shouldSaveHero = heroSettingsDirty || !toolsThemesDirty;
      let savedHero: HeroButtonsThemeConfig | null = null;
      if (shouldSaveHero) {
        savedHero = await adminSaveHeroButtonsThemeConfig(
          adminUid,
          selectedTheme,
          selectedInstitutePng,
          selectedHeadlineMode,
          selectedShowLogos,
          selectedCustomThemes,
          sanitizedWide
        );
        onConfigSaved(savedHero);
      }

      if (toolsThemesDirty) {
        const savedTools = await adminSaveToolsShowcaseThemesConfig(adminUid, sanitizedTools);
        onToolsShowcaseSaved?.(savedTools);
      }

      if (savedHero && toolsThemesDirty) {
        onNotify(
          `Saved: ${savedHero.headlineMode === 'counselling-live' ? 'Counselling LIVE' : 'Default'} headline, ${getThemeLabel(savedHero.themeId)} theme & Tools card themes.`
        );
      } else if (savedHero) {
        onNotify(
          `Saved: ${savedHero.headlineMode === 'counselling-live' ? 'Counselling LIVE' : 'Default'} headline (${
            savedHero.showHeadlineIiserLogos ? '7 logos ON' : '7 logos OFF'
          }), ${getThemeLabel(savedHero.themeId)} theme & ${
            getHeroInstitutePngOption(savedHero.institutePng).label
          }.`
        );
      } else {
        onNotify('Saved Explore Tools & Programs card themes!');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/permission|insufficient/i.test(msg)) {
        onNotify(
          'Firestore rejected saving this theme (PERMISSION_DENIED) — ensure updated firestore.rules are deployed, then save again.',
          'err'
        );
      } else {
        onNotify(
          `Could not save hero settings to Firestore${msg ? `: ${msg}` : '. Please check your connection and try again.'}`,
          'err'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setSelectedTheme(initialConfig.themeId || 'status-badges');
    setSelectedInstitutePng(initialConfig.institutePng || 'iisc');
    setSelectedHeadlineMode(initialConfig.headlineMode || 'default');
    setSelectedShowLogos(initialShowLogos);
    setSelectedCustomThemes(initialCustomThemes);
    setSelectedWideCards(initialWideCards);
    setSelectedToolsThemes(initialToolsThemes);
  };

  const selectedPngOpt = getHeroInstitutePngOption(selectedInstitutePng);
  const priceDropPreview =
    nsicgpConfig.discountPercent > 0
      ? `-${nsicgpConfig.discountPercent}% price drop`
      : 'Price Drop';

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
            Hero Buttons &amp; Institute Cutout PNG
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Choose which button theme and floating institute cutout PNG appear on the homepage 5-button box. Preview in a popup before saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="px-3.5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.16] text-xs font-semibold text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span>Preview Container</span>
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-zinc-300 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-display text-xs sm:text-sm font-bold transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Homepage Headline Text Selector */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
              Homepage Headline Text
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={selectedShowLogos}
              onClick={() => setSelectedShowLogos((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                selectedShowLogos
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-white/[0.05] border-white/[0.12] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  selectedShowLogos ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              <span>7 IISER Logos: {selectedShowLogos ? 'ON' : 'OFF'}</span>
            </button>
            <span className="text-[11px] font-mono text-zinc-400">
              Selected:{' '}
              <strong className="text-zinc-200">
                {selectedHeadlineMode === 'counselling-live'
                  ? 'Counselling Help is LIVE'
                  : 'Default Headline'}
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Option 1: Default Headline */}
          <div
            onClick={() => setSelectedHeadlineMode('default')}
            className={`relative rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
              selectedHeadlineMode === 'default'
                ? 'bg-gradient-to-br from-emerald-950/30 via-zinc-900/85 to-zinc-950 border-emerald-400/50 shadow-[0_12px_32px_-12px_rgba(16,185,129,0.3),inset_0_1px_0_rgba(255,255,255,0.12)]'
                : 'bg-zinc-900/60 hover:bg-zinc-900/90 border-white/[0.1] hover:border-white/[0.2]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold tracking-wide uppercase ${
                    selectedHeadlineMode === 'default'
                      ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-white/[0.06] text-zinc-400 border border-white/[0.08]'
                  }`}
                >
                  Default
                </span>
                {initialHeadline === 'default' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white text-zinc-950">
                    Active on Site
                  </span>
                )}
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  selectedHeadlineMode === 'default'
                    ? 'border-emerald-400 bg-emerald-400 text-zinc-950'
                    : 'border-white/30 bg-transparent'
                }`}
              >
                {selectedHeadlineMode === 'default' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            </div>

            <div className="rounded-xl bg-[#09090d] border border-white/[0.07] p-4 space-y-1.5">
              <p className="font-display text-lg font-bold tracking-tight text-white leading-tight">
                From IAT/NEST to college life,
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-lg font-bold tracking-tight text-zinc-500 leading-tight">
                  one student hub.
                </p>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#09090B] font-display text-[11px] font-bold leading-none whitespace-nowrap">
                  <span>Open Rank Predictor</span>
                  <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                </span>
              </div>
              {selectedShowLogos && (
                <div className="flex items-center gap-2 pt-1">
                  <MiniIiserLogoStrip />
                  <span className="font-mono text-[10px] text-zinc-400">All 7 IISERs</span>
                </div>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Standard evergreen homepage headline with a highlighted white Open Rank Predictor button and compact 7 IISER logos row below.
            </p>
          </div>

          {/* Option 2: IAT 2027 Admission Counselling Help is LIVE */}
          <div
            onClick={() => setSelectedHeadlineMode('counselling-live')}
            className={`relative rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
              selectedHeadlineMode === 'counselling-live'
                ? 'bg-gradient-to-br from-emerald-950/30 via-zinc-900/85 to-zinc-950 border-emerald-400/50 shadow-[0_12px_32px_-12px_rgba(16,185,129,0.3),inset_0_1px_0_rgba(255,255,255,0.12)]'
                : 'bg-zinc-900/60 hover:bg-zinc-900/90 border-white/[0.1] hover:border-white/[0.2]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold tracking-wide uppercase ${
                    selectedHeadlineMode === 'counselling-live'
                      ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/35'
                      : 'bg-white/[0.06] text-zinc-400 border border-white/[0.08]'
                  }`}
                >
                  Live Campaign
                </span>
                {initialHeadline === 'counselling-live' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white text-zinc-950">
                    Active on Site
                  </span>
                )}
              </div>
              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  selectedHeadlineMode === 'counselling-live'
                    ? 'border-emerald-400 bg-emerald-400 text-zinc-950'
                    : 'border-white/30 bg-transparent'
                }`}
              >
                {selectedHeadlineMode === 'counselling-live' && (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#09090d] border border-white/[0.07] p-4 space-y-1.5">
              <p className="font-display text-lg font-bold tracking-tight text-white leading-tight">
                IAT 2027 Admission
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-400 leading-tight">
                  Counselling Help is <span className="text-emerald-400">LIVE</span>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-[10.5px] font-bold leading-none whitespace-nowrap">
                  {priceDropPreview}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#09090B] font-display text-[11px] font-bold leading-none whitespace-nowrap">
                  <span>Go to Subscription</span>
                  <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                </span>
              </div>
              {selectedShowLogos && (
                <div className="flex items-center gap-2 pt-1">
                  <MiniIiserLogoStrip />
                  <span className="font-mono text-[10px] text-zinc-400">All 7 IISERs</span>
                </div>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Shows the green price-drop tag (pulls your live % from NSICGP Pricing) and a highlighted white button linking to the Subscription page.
            </p>
          </div>
        </div>
      </div>

      {/* Institute Cutout PNG Selector */}
      <div className="space-y-3 pt-2 border-t border-white/[0.06]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
              Floating Institute Cutout PNG
            </h3>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            Selected: <strong className="text-zinc-200">{selectedPngOpt.label}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {HERO_INSTITUTE_PNG_OPTIONS.map((opt) => {
            const isSelected = selectedInstitutePng === opt.id;
            const isLive = initialInstitute === opt.id;

            return (
              <div
                key={opt.id}
                onClick={() => setSelectedInstitutePng(opt.id)}
                className={`relative rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'bg-gradient-to-br from-blue-950/35 via-zinc-900/85 to-zinc-950 border-blue-400/50 shadow-[0_12px_32px_-12px_rgba(59,130,246,0.32),inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'bg-zinc-900/60 hover:bg-zinc-900/90 border-white/[0.1] hover:border-white/[0.2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold tracking-wide uppercase ${
                        isSelected
                          ? 'bg-blue-400/20 text-blue-300 border border-blue-400/35'
                          : 'bg-white/[0.06] text-zinc-400 border border-white/[0.08]'
                      }`}
                    >
                      {opt.isDefault ? 'Default' : 'Alternate'}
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
                        ? 'border-blue-400 bg-blue-400 text-zinc-950'
                        : 'border-white/30 bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </div>

                {/* Cutout Thumbnail Preview */}
                <div className="h-[132px] sm:h-[148px] rounded-xl bg-[#09090d] border border-white/[0.07] flex items-end justify-center px-3 pt-3 overflow-hidden">
                  <img
                    src={resolveHeroInstitutePngUrl(opt.id)}
                    alt={`${opt.label} — ${opt.subtitle}`}
                    referrerPolicy="no-referrer"
                    className="max-h-full w-auto object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.75)]"
                  />
                </div>

                <div className="space-y-1">
                  <h4 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
                    {opt.label}
                  </h4>
                  <p className="text-xs text-zinc-300 font-medium">{opt.subtitle}</p>
                  <p className="text-xs text-zinc-400 leading-relaxed pt-0.5">
                    {opt.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Button Theme Choice Cards */}
      <div className="space-y-3 pt-2 border-t border-white/[0.06]">
        <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
          Button Color Theme
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {THEME_OPTIONS.map((opt) => {
            const isSelected = selectedTheme === opt.id;
            const isLive = initialConfig.themeId === opt.id;

            return (
              <div
                key={opt.id}
                onClick={() => setSelectedTheme(opt.id)}
                className={`relative rounded-2xl p-5 border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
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
                    <h4 className="font-display text-base font-bold text-white tracking-tight">
                      {opt.name}
                    </h4>
                    <p className="text-xs text-zinc-300 font-medium">{opt.tagline}</p>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed">{opt.description}</p>
                </div>

                {/* Mini Preview Chip Strip */}
                <div className="pt-3 border-t border-white/[0.08] flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-mono text-zinc-500 mr-1">Preview:</span>
                  {opt.id === 'status-badges' ? (
                    <>
                      <span className="px-2 py-1 rounded-[5px] bg-white text-zinc-950 text-[10.5px] font-bold">
                        White
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#122416] text-[#34d399] border border-[#34d399]/30 text-[10.5px] font-bold">
                        Emerald
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#1b152e] text-[#c084fc] border border-[#c084fc]/30 text-[10.5px] font-bold">
                        Purple
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#261318] text-[#f87171] border border-[#f87171]/30 text-[10.5px] font-bold">
                        Red
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#101c33] text-[#60a5fa] border border-[#60a5fa]/30 text-[10.5px] font-bold">
                        Blue
                      </span>
                    </>
                  ) : opt.id === 'glow-pills' ? (
                    <>
                      <span className="hero-glow-pill hero-glow-pill--emerald px-2 py-0.5 text-[10px] font-semibold">
                        Done
                      </span>
                      <span className="hero-glow-pill hero-glow-pill--cyan px-2 py-0.5 text-[10px] font-semibold">
                        Cyan
                      </span>
                      <span className="hero-glow-pill hero-glow-pill--violet px-2 py-0.5 text-[10px] font-semibold">
                        Violet
                      </span>
                      <span className="hero-glow-pill hero-glow-pill--rose px-2 py-0.5 text-[10px] font-semibold">
                        Rose
                      </span>
                      <span className="hero-glow-pill hero-glow-pill--blue px-2 py-0.5 text-[10px] font-semibold">
                        Blue
                      </span>
                    </>
                  ) : opt.id === 'custom-5-themes' ? (
                    <>
                      {SNAPSHOT_AUTO_GRADIENT_THEMES.map((t) => (
                        <span
                          key={t.id}
                          style={t.style}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            t.isLightSurface ? 'text-zinc-950' : 'text-white'
                          }`}
                        >
                          {t.label.split(' ')[0]}
                        </span>
                      ))}
                    </>
                  ) : opt.id === 'full-width-cards' ? (
                    <>
                      <span className="px-2 py-1 rounded-[5px] bg-[#141519] text-white border border-white/15 text-[10px] font-semibold">
                        Matte Dark
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-white/10 text-white border border-white/20 text-[10px] font-semibold">
                        Frosted
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-zinc-200 text-zinc-950 text-[10px] font-bold">
                        Light Gray
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-gradient-to-r from-zinc-950 to-zinc-400 text-white border border-white/20 text-[10px] font-semibold">
                        Black→Gray
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="px-2 py-1 rounded-[5px] bg-white text-zinc-950 text-[10.5px] font-bold">
                        White
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#18181b] text-zinc-200 border border-white/20 text-[10.5px] font-bold">
                        Obsidian
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#2e1065]/40 text-purple-200 border border-purple-400/30 text-[10.5px] font-bold">
                        Purple Studio
                      </span>
                      <span className="px-2 py-1 rounded-[5px] bg-[#18181b] text-zinc-200 border border-white/20 text-[10.5px] font-bold">
                        Halftone
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Per-Button Theme Assignment Panel (shown when 4th theme is active) */}
        {selectedTheme === 'custom-5-themes' && (
          <div className="rounded-2xl bg-[#0e0f13] border border-violet-400/35 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div>
                <h4 className="font-display text-sm sm:text-base font-bold text-white">
                  Choose a Theme for Each Hero Button Separately
                </h4>
                <p className="text-xs text-zinc-400">
                  Pick any of the 5 gradient capsule themes independently for each of the 5 buttons below.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {HERO_BUTTON_SLOT_META.map((slot) => {
                const picked = selectedCustomThemes[slot.key];
                return (
                  <div
                    key={slot.key}
                    className="rounded-xl bg-[#09090d] border border-white/[0.08] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
                  >
                    <span className="font-display text-xs sm:text-sm font-bold text-zinc-100 shrink-0 min-w-[165px]">
                      {slot.label}
                    </span>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 flex-1">
                      {SNAPSHOT_AUTO_GRADIENT_THEMES.map((theme) => {
                        const isPicked = picked === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => handleSelectSlotTheme(slot.key, theme.id)}
                            title={theme.label}
                            style={theme.style}
                            className={`rounded-full px-2.5 py-1.5 text-[11px] font-bold flex items-center justify-between gap-1 cursor-pointer transition-all ${
                              isPicked
                                ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#09090d] scale-[1.02]'
                                : 'opacity-80 hover:opacity-100'
                            } ${theme.isLightSurface ? 'text-zinc-950' : 'text-white'}`}
                          >
                            <span className="truncate">{theme.label.split(' ')[0]}</span>
                            {isPicked && <Check className="w-3 h-3 shrink-0 stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {/* Full-Width Rectangular Bento Cards Studio (shown when 5th theme is selected) */}
        {selectedTheme === 'full-width-cards' && (
          <div className="rounded-2xl bg-[#0e0f13] border border-emerald-400/35 p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <h4 className="font-display text-sm sm:text-base font-bold text-white">
                    Theme 5: Full-Width Bento Cards Studio
                  </h4>
                </div>
                <p className="text-xs text-zinc-400">
                  Outer container becomes invisible across full desktop width (3 buttons row 1 + 2 buttons row 2 by default). Customize size, max 8px corner radius, descriptions, and surface theme per button.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSelectedWideCards(
                    sanitizeHeroWideCardsSettings(DEFAULT_HERO_WIDE_CARDS_SETTINGS)
                  )
                }
                className="self-start sm:self-auto px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Theme 5 Defaults</span>
              </button>
            </div>

            {/* Quick Style Presets for all 5 cards */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-zinc-400 mr-1">Quick Surface Preset:</span>
              <button
                type="button"
                onClick={() => handleApplyWidePreset('theme5-default')}
                className="px-3 py-1.5 rounded-lg bg-[#1a38ff]/25 hover:bg-[#1a38ff]/40 border border-[#1a38ff]/60 text-[11.5px] font-semibold text-blue-100 cursor-pointer transition-colors"
              >
                Blue Shimmer + Matte Dark (Default)
              </button>
              <button
                type="button"
                onClick={() => handleApplyWidePreset('attached-dark')}
                className="px-3 py-1.5 rounded-lg bg-[#16171b] hover:bg-[#1f2127] border border-white/15 text-[11.5px] font-semibold text-white cursor-pointer transition-colors"
              >
                All Matte Dark Bento
              </button>
              <button
                type="button"
                onClick={() => handleApplyWidePreset('mixed-monochrome')}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11.5px] font-semibold text-zinc-200 cursor-pointer transition-colors"
              >
                Mixed Light Gray / Frosted / Black→Gray
              </button>
              <button
                type="button"
                onClick={() => handleApplyWidePreset('all-frosted')}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-[11.5px] font-semibold text-zinc-200 cursor-pointer transition-colors"
              >
                All Frosted Glass
              </button>
            </div>

            {/* Global Dimensions & Radius Sliders */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#09090d] border border-white/[0.08] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wide-card-height-slider"
                    className="text-xs font-semibold text-zinc-200"
                  >
                    Card Height
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/30 font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
                    {selectedWideCards.cardHeightPx}px
                  </span>
                </div>
                <input
                  id="wide-card-height-slider"
                  type="range"
                  min={80}
                  max={150}
                  step={2}
                  value={selectedWideCards.cardHeightPx}
                  onChange={(e) =>
                    setSelectedWideCards((prev) => ({
                      ...prev,
                      cardHeightPx: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] font-mono text-zinc-500 tabular-nums">
                  <span>80px</span>
                  <span className="text-zinc-300">130px (default)</span>
                  <span>150px</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#09090d] border border-white/[0.08] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wide-card-width-slider"
                    className="text-xs font-semibold text-zinc-200"
                  >
                    Desktop Card Width
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-400/30 font-mono text-[11px] font-bold text-blue-300 tabular-nums">
                    {selectedWideCards.cardMinWidthPx}px
                  </span>
                </div>
                <input
                  id="wide-card-width-slider"
                  type="range"
                  min={200}
                  max={420}
                  step={5}
                  value={selectedWideCards.cardMinWidthPx}
                  onChange={(e) =>
                    setSelectedWideCards((prev) => ({
                      ...prev,
                      cardMinWidthPx: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] font-mono text-zinc-500 tabular-nums">
                  <span>≤235px: 5-row</span>
                  <span className="text-zinc-300">320px default (3+2)</span>
                  <span>420px</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#09090d] border border-white/[0.08] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wide-card-radius-slider"
                    className="text-xs font-semibold text-zinc-200"
                  >
                    Corner Border Radius (Max 8px)
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/15 border border-violet-400/30 font-mono text-[11px] font-bold text-violet-300 tabular-nums">
                    {selectedWideCards.borderRadiusPx}px
                  </span>
                </div>
                <input
                  id="wide-card-radius-slider"
                  type="range"
                  min={0}
                  max={8}
                  step={1}
                  value={selectedWideCards.borderRadiusPx}
                  onChange={(e) =>
                    setSelectedWideCards((prev) => ({
                      ...prev,
                      borderRadiusPx: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-violet-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10.5px] font-mono text-zinc-500 tabular-nums">
                  <span>0px (sharp)</span>
                  <span>6px</span>
                  <span>8px (max)</span>
                </div>
              </div>
            </div>

            {/* Per-Button Content & Surface Theme Editors */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {HERO_BUTTON_SLOT_META.map((slot, index) => {
                const cardCfg = selectedWideCards.cards[slot.key];
                return (
                  <div
                    key={slot.key}
                    className={`rounded-xl bg-[#09090d] border border-white/[0.09] p-4 space-y-3.5 ${
                      index === 4 ? 'lg:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-2.5">
                      <span className="font-display text-xs sm:text-sm font-bold text-white">
                        {slot.label}
                      </span>
                      <span className="text-[10.5px] font-mono text-zinc-400">
                        Row {index < 3 ? '1' : '2'} in 3+2 mode
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor={`wide-title-${slot.key}`}
                          className="block text-[11px] font-medium text-zinc-300"
                        >
                          Card Title
                        </label>
                        <input
                          id={`wide-title-${slot.key}`}
                          type="text"
                          maxLength={40}
                          value={cardCfg.title}
                          onChange={(e) =>
                            handleWideCardFieldChange(slot.key, { title: e.target.value })
                          }
                          placeholder="Button title"
                          className="w-full px-3 py-2 rounded-lg bg-[#121318] border border-white/[0.12] focus:border-emerald-400/60 focus:outline-none text-xs text-white placeholder:text-zinc-500"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`wide-desc-${slot.key}`}
                          className="block text-[11px] font-medium text-zinc-300"
                        >
                          What This Button Does (Description)
                        </label>
                        <input
                          id={`wide-desc-${slot.key}`}
                          type="text"
                          maxLength={140}
                          value={cardCfg.description}
                          onChange={(e) =>
                            handleWideCardFieldChange(slot.key, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Short explanation shown inside the card..."
                          className="w-full px-3 py-2 rounded-lg bg-[#121318] border border-white/[0.12] focus:border-emerald-400/60 focus:outline-none text-xs text-white placeholder:text-zinc-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium text-zinc-300">
                        Card Surface Theme
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {HERO_WIDE_CARD_SURFACE_THEMES.map((theme) => {
                          const isPicked = cardCfg.surfaceTheme === theme.id;
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              onClick={() =>
                                handleWideCardFieldChange(slot.key, {
                                  surfaceTheme: theme.id,
                                })
                              }
                              title={theme.tagline}
                              style={{
                                ...theme.style,
                                borderRadius: `${selectedWideCards.borderRadiusPx}px`,
                              }}
                              className={`min-h-[38px] px-2.5 py-1.5 text-[11px] font-semibold flex items-center justify-between gap-1.5 cursor-pointer transition-all ${
                                isPicked
                                  ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#09090d]'
                                  : 'opacity-80 hover:opacity-100'
                              } ${theme.isLightSurface ? 'text-zinc-950' : 'text-white'}`}
                            >
                              <span className="truncate">{theme.label}</span>
                              {isPicked && <Check className="w-3.5 h-3.5 shrink-0 stroke-[3]" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Home Page "Explore IATx-EDGE Tools & Programs" 5 Card Themes */}
      <div className="cs-card-obsidian p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>Explore IATx-EDGE Tools &amp; Programs — Card Themes</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Choose whether each of the 5 homepage feature cards keeps its current default dark metallic surface or switches to Obsidian Blue Shimmer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedToolsThemes({ ...DEFAULT_HOME_TOOLS_SHOWCASE_THEMES })}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-semibold text-zinc-200 cursor-pointer transition-colors"
            >
              Reset All to Default
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedToolsThemes({
                  nsicgp: 'obsidian-blue-shimmer',
                  subscription: 'obsidian-blue-shimmer',
                  institutes: 'obsidian-blue-shimmer',
                  'college-space': 'obsidian-blue-shimmer',
                  'rank-predictor': 'obsidian-blue-shimmer',
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#1a38ff]/20 hover:bg-[#1a38ff]/30 border border-[#1a38ff]/50 text-[11px] font-semibold text-blue-200 cursor-pointer transition-colors"
            >
              All Obsidian Shimmer
            </button>
            <button
              type="button"
              onClick={handleSaveToolsThemes}
              disabled={savingTools || saving}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-display text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-[0_0_16px_-4px_rgba(16,185,129,0.55)]"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingTools ? 'Saving...' : 'Save Card Themes'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {HOME_TOOLS_SHOWCASE_CARD_META.map((card, idx) => {
            const activeTheme = selectedToolsThemes[card.key] ?? 'default';
            return (
              <div
                key={card.key}
                className="rounded-xl bg-[#09090d] border border-white/[0.09] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-zinc-500">
                        0{idx + 1}
                      </span>
                      <span className="font-display text-sm font-bold text-white truncate">
                        {card.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {card.subline}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectToolsTheme(card.key, 'default')}
                    className={`min-h-[40px] px-3 py-2 rounded-[9px] text-[11.5px] font-semibold bg-gradient-to-b from-[#23252C] via-[#121318] to-[#050507] border flex items-center justify-between gap-1.5 cursor-pointer transition-all ${
                      activeTheme === 'default'
                        ? 'border-emerald-400 ring-2 ring-emerald-400/50 text-white'
                        : 'border-zinc-700/60 text-zinc-300 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <span className="truncate">Current Default</span>
                    {activeTheme === 'default' && (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 stroke-[3]" aria-hidden="true" />
                    )}
                  </button>

                  {activeTheme === 'obsidian-blue-shimmer' ? (
                    <div className="bento-decider-shell" style={{ borderRadius: '9px' }}>
                      <button
                        type="button"
                        onClick={() => handleSelectToolsTheme(card.key, 'obsidian-blue-shimmer')}
                        style={{
                          borderRadius: '8px',
                          background:
                            'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
                        }}
                        className="relative z-10 w-full min-h-[38px] px-3 py-2 text-[11.5px] font-semibold text-white flex items-center justify-between gap-1.5 overflow-hidden cursor-pointer"
                      >
                        <div className="bento-decider-sheen" aria-hidden="true" />
                        <span className="relative z-10 truncate">Obsidian Blue Shimmer</span>
                        <Check className="relative z-10 w-3.5 h-3.5 text-blue-400 shrink-0 stroke-[3]" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectToolsTheme(card.key, 'obsidian-blue-shimmer')}
                      style={{
                        background:
                          'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-[9px] text-[11.5px] font-semibold border border-[#1a38ff]/45 text-zinc-200 hover:border-[#1a38ff]/80 hover:text-white flex items-center justify-between gap-1.5 cursor-pointer transition-all"
                    >
                      <span className="truncate">Obsidian Blue Shimmer</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inline Live Preview Box */}
      <div className="cs-card-obsidian p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="space-y-0.5">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Interactive Live Preview</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Showing <strong className="text-zinc-200">{selectedPngOpt.label}</strong> above the{' '}
              <strong className="text-zinc-200">
                {getThemeLabel(selectedTheme)}
              </strong>{' '}
              5-button box.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11.5px] font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span>Open Preview Popup</span>
          </button>
        </div>

        <div
          className={`p-5 sm:p-8 rounded-2xl bg-[#08080b] border border-white/[0.08] flex items-center overflow-x-auto ${
            selectedTheme === 'full-width-cards' ? 'justify-stretch' : 'justify-center sm:justify-start'
          }`}
        >
          <HeroButtonsDockPreview
            themeId={selectedTheme}
            institutePng={selectedInstitutePng}
            customThemes={selectedCustomThemes}
            wideCardsSettings={selectedWideCards}
          />
        </div>

        <div className="flex items-start gap-2.5 text-xs text-zinc-400 bg-white/[0.03] p-3 rounded-xl border border-white/[0.06]">
          <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Both the button theme and selected institute cutout PNG are saved to Firestore and stay active for all visitors until you change and save them again.
          </p>
        </div>
      </div>

      {/* Preview Popup Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-preview-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className={`w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-[#101015] border border-white/[0.12] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.95)] flex flex-col ${
              selectedTheme === 'full-width-cards' && !previewMobile ? 'max-w-5xl' : 'max-w-3xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08]">
              <div className="min-w-0">
                <h3
                  id="hero-preview-modal-title"
                  className="font-display text-base sm:text-lg font-bold text-white truncate"
                >
                  Button Container &amp; Institute PNG Preview
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5 truncate">
                  {selectedPngOpt.label} · {getThemeLabel(selectedTheme)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close preview popup"
                className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Controls: PNG Switch + Viewport Switch */}
            <div className="px-5 py-3 bg-white/[0.02] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {HERO_INSTITUTE_PNG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedInstitutePng(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      selectedInstitutePng === opt.id
                        ? 'bg-blue-500 text-white'
                        : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] border border-white/[0.08]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMobile(false)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    !previewMobile
                      ? 'bg-white text-zinc-950 font-semibold'
                      : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMobile(true)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    previewMobile
                      ? 'bg-white text-zinc-950 font-semibold'
                      : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            {/* Modal Stage */}
            <div className="px-4 py-8 sm:px-8 sm:py-10 bg-[#09090B] flex items-center justify-center overflow-x-auto">
              <HeroButtonsDockPreview
                themeId={selectedTheme}
                institutePng={selectedInstitutePng}
                customThemes={selectedCustomThemes}
                wideCardsSettings={selectedWideCards}
                mobileMode={previewMobile}
              />
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-400">
                {isDirty ? 'Unsaved changes selected.' : 'Matches the live homepage.'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleSave();
                    setPreviewOpen(false);
                  }}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-display text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save & Apply'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
