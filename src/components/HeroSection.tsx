import { useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  Briefcase,
  Building2,
  Calculator,
  Check,
  Compass,
  Eye,
  GraduationCap,
  Layers,
  ListVideo,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CHANNEL,
  CHANNEL_STATS,
  HERO_HIGHLIGHTS,
  OTHER_VIDEOS,
} from '../data/channelData';
import {
  BRAND_INFO,
  INSTITUTES,
  type InstituteRecord,
  type PageId,
} from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import {
  DEFAULT_HERO_WIDE_CARDS_SETTINGS,
  getHeroInstitutePngOption,
  resolveHeroButtonCustomThemeMeta,
  resolveHeroInstitutePngUrl,
  sanitizeHeroWideCardsSettings,
  type HeroButtonCustomThemesMap,
  type HeroButtonsThemeId,
  type HeroHeadlineMode,
  type HeroInstitutePngId,
  type HeroWideCardsSettings,
} from '../services/heroButtonsTheme';
import { HeroWideCardsGrid } from './HeroWideCardsGrid';
import {
  DEFAULT_SNAPSHOT_QUICK_ACCESS,
  getTileGridFrWeight,
  normalizeTelegramUrl,
  resolveBottomButtonAppearance,
  resolveQuickTileAppearance,
  type SnapshotQuickAccessConfig,
  type SnapshotQuickAccessTargetPage,
  type SnapshotQuickTileConfig,
} from '../services/snapshotQuickAccess';
import {
  isSnapshotThemeActive,
  resolveSnapshotBackgroundStyle,
  type SnapshotThemeConfig,
} from '../services/snapshotTheme';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import { NoticeRibbon } from './NoticeRibbon';
import { SnapshotThemeOverlay } from './SnapshotThemeOverlay';
import {
  GreenUpArrowCircle,
  YouTubeLogo,
  YouTubeMonoIcon,
} from './YouTubeIcons';

interface HeroSectionProps {
  noticeCount: number;
  internshipCount: number;
  snapshotTheme?: SnapshotThemeConfig;
  quickAccessConfig?: SnapshotQuickAccessConfig;
  heroButtonsTheme?: HeroButtonsThemeId;
  heroButtonCustomThemes?: HeroButtonCustomThemesMap;
  heroWideCardsSettings?: HeroWideCardsSettings;
  heroInstitutePng?: HeroInstitutePngId;
  heroHeadlineMode?: HeroHeadlineMode;
  showHeroIiserLogos?: boolean;
  onOpenCounselling: () => void;
  onOpenCollegeSpace: () => void;
  onOpenInternshipHunt: () => void;
  onExploreVideos: () => void;
  onOpenNoticeBoard: () => void;
  onOpenOtherVideos: () => void;
  onOpenRankPredictor?: () => void;
  onOpenSubscription?: () => void;
  onNavigatePage?: (page: PageId) => void;
}

const HERO_IISER_INSTITUTES: InstituteRecord[] = INSTITUTES.filter(
  (inst) => inst.category === 'iiser'
);

function getInstituteHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function HeroIiserLogoCircle({
  institute,
  zIndex,
  sizeClass,
}: {
  institute: InstituteRecord;
  zIndex: number;
  sizeClass: string;
}) {
  const [srcIdx, setSrcIdx] = useState(0);
  const domain = getInstituteHost(institute.officialUrl);
  const candidates = [
    institute.logoUrl,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
  ];

  return (
    <a
      href={institute.officialUrl}
      target="_blank"
      rel="noopener noreferrer"
      style={{ zIndex }}
      title={institute.name}
      aria-label={`Open ${institute.name} official website`}
      className={`relative inline-flex items-center justify-center rounded-full bg-white ring-[2px] ring-[#09090B] overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 active:scale-105 hover:!z-30 p-1 shadow-[0_6px_16px_rgba(0,0,0,0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white focus-visible:!z-30 ${sizeClass}`}
    >
      {srcIdx < candidates.length ? (
        <img
          src={candidates[srcIdx]}
          alt={`${institute.name} logo`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setSrcIdx((prev) => prev + 1)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[8.5px] font-bold text-[#09090B] tracking-tight select-none">
          {institute.monogram}
        </span>
      )}
    </a>
  );
}

function HeroIiserLogosStack({
  sizeClass,
  overlapClass,
}: {
  sizeClass: string;
  overlapClass: string;
}) {
  return (
    <div
      className={`inline-flex flex-nowrap items-center shrink-0 ${overlapClass}`}
      aria-label="All 7 IISER institutes"
    >
      {HERO_IISER_INSTITUTES.map((inst, idx) => (
        <HeroIiserLogoCircle
          key={inst.id}
          institute={inst}
          zIndex={HERO_IISER_INSTITUTES.length - idx}
          sizeClass={sizeClass}
        />
      ))}
    </div>
  );
}

function CspAuroraBackdrop({
  idPrefix,
  watermarkText = 'CSP',
  watermarkClass = 'text-[44px] right-3 bottom-1 opacity-30',
}: {
  idPrefix: string;
  watermarkText?: string;
  watermarkClass?: string;
}) {
  const waveId = `${idPrefix}Wave`;
  const blueId = `${idPrefix}Blue`;
  const pinkId = `${idPrefix}Pink`;
  const orangeId = `${idPrefix}Orange`;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] bg-[#0b0b0d]"
    >
      {watermarkText && (
        <span
          className={`absolute font-display font-black tracking-[-0.06em] text-[#fafafa] leading-none select-none ${watermarkClass}`}
        >
          {watermarkText}
        </span>
      )}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <radialGradient id={blueId} cx="28%" cy="76%" r="54%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={pinkId} cx="62%" cy="84%" r="54%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={orangeId} cx="88%" cy="96%" r="45%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.96" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={waveId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.88" />
            <stop offset="38%" stopColor="#7c3aed" stopOpacity="0.88" />
            <stop offset="72%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.96" />
          </linearGradient>
        </defs>
        <path
          d="M-20 154 C 48 112, 100 118, 154 150 C 206 178, 262 122, 326 140 C 366 150, 392 132, 420 118 L420 265 L-20 265 Z"
          fill={`url(#${waveId})`}
          opacity="0.72"
          style={{ filter: 'blur(18px)' }}
        />
        <rect
          x="0"
          y="85"
          width="400"
          height="165"
          fill={`url(#${blueId})`}
          style={{ mixBlendMode: 'screen' }}
        />
        <rect x="0" y="102" width="400" height="148" fill={`url(#${pinkId})`} />
        <rect x="0" y="126" width="400" height="124" fill={`url(#${orangeId})`} />
        <path
          d="M-10 202 C 54 158, 112 220, 178 186 C 242 154, 294 208, 356 168 C 378 152, 396 158, 412 150 L412 260 L-10 260 Z"
          fill={`url(#${waveId})`}
          opacity="0.9"
          style={{ filter: 'blur(6px)' }}
        />
      </svg>
    </div>
  );
}

function HighlightIcon({ id }: { id: string }) {
  const boxClass =
    'w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center shrink-0 text-zinc-200';
  const iconClass = 'w-4 h-4 sm:w-5 sm:h-5';

  switch (id) {
    case 'views':
      return (
        <span className={boxClass}>
          <Eye className={iconClass} aria-hidden="true" />
        </span>
      );
    case 'subs':
      return (
        <span className={boxClass}>
          <Users className={iconClass} aria-hidden="true" />
        </span>
      );
    case 'nsicgp-mentored':
      return (
        <span className={boxClass}>
          <GraduationCap className={`${iconClass} text-emerald-400`} aria-hidden="true" />
        </span>
      );
    case 'nsicgp-admitted':
      return (
        <span className={boxClass}>
          <Award className={`${iconClass} text-emerald-400`} aria-hidden="true" />
        </span>
      );
    default:
      return (
        <span className={boxClass}>
          <Users className={iconClass} aria-hidden="true" />
        </span>
      );
  }
}

function SnapshotTileIcon({
  page,
  className = 'w-3.5 h-3.5',
  auroraAccent = false,
  lightSurface = false,
}: {
  page: SnapshotQuickAccessTargetPage;
  className?: string;
  auroraAccent?: boolean;
  lightSurface?: boolean;
}) {
  const neutralCls = lightSurface
    ? `${className} text-zinc-900 shrink-0`
    : `${className} text-zinc-200 shrink-0`;
  switch (page) {
    case 'internship-hunt':
      return (
        <Briefcase
          className={`${className} ${lightSurface ? 'text-zinc-900' : 'text-zinc-300'} shrink-0`}
          aria-hidden="true"
        />
      );
    case 'college-decider':
      return <Sparkles className={neutralCls} aria-hidden="true" />;
    case 'institutes':
      return <Building2 className={neutralCls} aria-hidden="true" />;
    case 'counselling':
      return <Check className={neutralCls} aria-hidden="true" />;
    case 'rank-predictor':
      return <Calculator className={neutralCls} aria-hidden="true" />;
    case 'notice-board':
      return <Bell className={neutralCls} aria-hidden="true" />;
    case 'subscription':
      return <Layers className={neutralCls} aria-hidden="true" />;
    case 'college-space':
    default:
      return (
        <Compass
          className={`${className} ${
            lightSurface
              ? 'text-zinc-900'
              : auroraAccent
                ? 'text-blue-200'
                : 'text-zinc-200'
          } shrink-0`}
          aria-hidden="true"
        />
      );
  }
}

export function HeroSection({
  noticeCount,
  internshipCount,
  snapshotTheme,
  quickAccessConfig = DEFAULT_SNAPSHOT_QUICK_ACCESS,
  heroButtonsTheme = 'status-badges',
  heroButtonCustomThemes,
  heroWideCardsSettings,
  heroInstitutePng = 'iisc',
  heroHeadlineMode = 'default',
  showHeroIiserLogos = true,
  onOpenCounselling,
  onOpenCollegeSpace,
  onOpenInternshipHunt,
  onExploreVideos,
  onOpenNoticeBoard,
  onOpenOtherVideos,
  onOpenRankPredictor,
  onOpenSubscription,
  onNavigatePage,
}: HeroSectionProps) {
  const [imgError, setImgError] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const { config: nsicgpConfig } = useNsicgpConfig();

  const { lifetime } = CHANNEL_STATS;
  const festiveActive = snapshotTheme ? isSnapshotThemeActive(snapshotTheme) : false;
  const festiveStyle =
    festiveActive && snapshotTheme ? resolveSnapshotBackgroundStyle(snapshotTheme) : undefined;
  const institutePngOpt = getHeroInstitutePngOption(heroInstitutePng);
  const institutePngUrl = resolveHeroInstitutePngUrl(heroInstitutePng);
  const isCustom5HeroTheme = heroButtonsTheme === 'custom-5-themes';
  const isFullWidthCardsTheme = heroButtonsTheme === 'full-width-cards';
  const wideSettings = sanitizeHeroWideCardsSettings(
    heroWideCardsSettings ?? DEFAULT_HERO_WIDE_CARDS_SETTINGS
  );
  const heroBtnMeta1 = resolveHeroButtonCustomThemeMeta('counselling', heroButtonCustomThemes);
  const heroBtnMeta2 = resolveHeroButtonCustomThemeMeta('rankPredictor', heroButtonCustomThemes);
  const heroBtnMeta3 = resolveHeroButtonCustomThemeMeta('collegeSpace', heroButtonCustomThemes);
  const heroBtnMeta4 = resolveHeroButtonCustomThemeMeta('videoGuides', heroButtonCustomThemes);
  const heroBtnMeta5 = resolveHeroButtonCustomThemeMeta('noticeBoard', heroButtonCustomThemes);
  const priceDropLabel =
    nsicgpConfig.discountPercent > 0
      ? `-${nsicgpConfig.discountPercent}% price drop`
      : 'Price Drop';

  const qaShape = quickAccessConfig.tilesShape ?? 'cards';
  const qaTile1 = quickAccessConfig.tile1;
  const qaTile2 = quickAccessConfig.tile2;
  const qaBottom = quickAccessConfig.bottom;
  const qaGridStyle =
    qaTile1.size !== qaTile2.size
      ? {
          gridTemplateColumns: `${getTileGridFrWeight(qaTile1.size)}fr ${getTileGridFrWeight(qaTile2.size)}fr`,
        }
      : undefined;

  const handleQuickTileNavigate = (target: SnapshotQuickAccessTargetPage) => {
    switch (target) {
      case 'internship-hunt':
        onOpenInternshipHunt();
        return;
      case 'college-space':
        onOpenCollegeSpace();
        return;
      case 'counselling':
        onOpenCounselling();
        return;
      case 'rank-predictor':
        if (onOpenRankPredictor) onOpenRankPredictor();
        else onNavigatePage?.('rank-predictor');
        return;
      case 'subscription':
        if (onOpenSubscription) onOpenSubscription();
        else onNavigatePage?.('subscription');
        return;
      case 'notice-board':
        onOpenNoticeBoard();
        return;
      case 'college-decider':
      case 'institutes':
        onNavigatePage?.(target);
        return;
    }
  };

  const renderMobileQuickTile = (tile: SnapshotQuickTileConfig, slotIndex: 1 | 2) => {
    const isDefaultAurora = slotIndex === 2 && tile.colorMode === 'default';
    const {
      style: customStyle,
      isLightSurface,
      shimmerShellClass,
      shimmerSheenClass,
    } = resolveQuickTileAppearance(tile);
    const showBadge = tile.targetPage === 'internship-hunt' && internshipCount > 0;

    if (qaShape === 'pill') {
      const badgeEl = showBadge ? (
        <>
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#09090B,0_2px_8px_rgba(239,68,68,0.6)] pointer-events-none"
          >
            {internshipCount}
          </span>
          <span className="sr-only"> ({internshipCount} open internships)</span>
        </>
      ) : null;

      const pillContainerClass = shimmerShellClass
        ? 'group relative z-10 overflow-hidden w-full rounded-full px-3.5 py-2.5 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all min-w-0'
        : customStyle
          ? 'group relative rounded-full px-3.5 py-2.5 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer border transition-all min-w-0'
          : isDefaultAurora
            ? 'group relative overflow-hidden rounded-full px-3.5 py-2.5 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_28px_-12px_rgba(139,92,246,0.5)] transition-all min-w-0'
            : 'group relative rounded-full px-3.5 py-2.5 min-h-[46px] flex items-center justify-between gap-2 text-left cursor-pointer border border-white/[0.16] bg-white/[0.06] hover:border-white/30 transition-all min-w-0';

      const pillButtonStyle = shimmerShellClass
        ? {
            ...customStyle,
            borderWidth: 0,
            borderStyle: 'none' as const,
            borderColor: 'transparent',
            boxShadow: 'none',
            borderRadius: '9999px',
          }
        : customStyle;

      const pillButton = (
        <button
          key={shimmerShellClass ? undefined : `mobile-qa-${slotIndex}`}
          type="button"
          style={pillButtonStyle}
          onClick={() => handleQuickTileNavigate(tile.targetPage)}
          className={pillContainerClass}
        >
          {!shimmerShellClass && badgeEl}
          {shimmerSheenClass && (
            <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
          )}
          {isDefaultAurora && (
            <CspAuroraBackdrop idPrefix="heroMobilePillCsp" watermarkClass="hidden" />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5 min-w-0">
            <SnapshotTileIcon
              page={tile.targetPage}
              className="w-4 h-4"
              auroraAccent={isDefaultAurora}
              lightSurface={isLightSurface}
            />
            <span
              className={`font-display text-[13px] font-bold truncate ${
                isLightSurface ? 'text-zinc-950' : 'text-white'
              }`}
            >
              {tile.title}
            </span>
          </span>
          <ArrowUpRight
            className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
              isLightSurface
                ? 'text-zinc-800'
                : isDefaultAurora
                  ? 'text-white/85'
                  : 'text-zinc-300 group-hover:text-white'
            }`}
            aria-hidden="true"
          />
        </button>
      );

      if (shimmerShellClass) {
        return (
          <div key={`mobile-qa-${slotIndex}`} className="relative min-w-0">
            {badgeEl}
            <div className={`${shimmerShellClass} w-full`} style={{ borderRadius: '9999px' }}>
              {pillButton}
            </div>
          </div>
        );
      }

      return pillButton;
    }

    const badgeEl = showBadge ? (
      <>
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#09090B,0_2px_8px_rgba(239,68,68,0.6)] pointer-events-none"
        >
          {internshipCount}
        </span>
        <span className="sr-only"> ({internshipCount} open internships)</span>
      </>
    ) : null;

    const sizeClasses =
      tile.size === 'sm'
        ? 'p-2.5 gap-1'
        : tile.size === 'lg'
          ? 'p-3.5 gap-2'
          : 'p-3 gap-1.5';
    const titleSizeClasses =
      tile.size === 'sm'
        ? 'text-[15px] leading-tight'
        : tile.size === 'lg'
          ? 'text-[22px] leading-tight'
          : slotIndex === 1 && tile.preset === 'default'
            ? 'text-xl leading-tight'
            : 'text-[17px] leading-tight';

    const containerClass = shimmerShellClass
      ? `group relative z-10 overflow-hidden w-full h-full flex flex-col justify-between text-left cursor-pointer transition-all min-w-0 ${sizeClasses}`
      : customStyle
        ? `group relative rounded-[14px] flex flex-col justify-between text-left cursor-pointer border transition-all min-w-0 ${sizeClasses}`
        : isDefaultAurora
          ? `group relative overflow-hidden rounded-[14px] flex flex-col justify-between text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_28px_-12px_rgba(139,92,246,0.5)] transition-all min-w-0 ${sizeClasses}`
          : `group relative mobile-glass-tile flex flex-col justify-between text-left cursor-pointer hover:border-white/25 transition-colors min-w-0 ${sizeClasses}`;

    const cardButtonStyle = shimmerShellClass
      ? {
          ...customStyle,
          borderWidth: 0,
          borderStyle: 'none' as const,
          borderColor: 'transparent',
          boxShadow: 'none',
          borderRadius: '12px',
        }
      : customStyle;

    const showMobileKicker =
      tile.preset !== 'default' ||
      (slotIndex === 1 && tile.kickerLabel !== 'Internships') ||
      (slotIndex === 2 && tile.kickerLabel !== 'Free Hub');

    const cardButton = (
      <button
        key={shimmerShellClass ? undefined : `mobile-qa-${slotIndex}`}
        type="button"
        style={cardButtonStyle}
        onClick={() => handleQuickTileNavigate(tile.targetPage)}
        className={containerClass}
      >
        {!shimmerShellClass && badgeEl}
        {shimmerSheenClass && (
          <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
        )}
        {isDefaultAurora && (
          <CspAuroraBackdrop
            idPrefix="heroMobileTileCsp"
            watermarkClass="text-[42px] right-2.5 bottom-1.5 opacity-25"
          />
        )}
        <div className="relative z-10 flex items-center justify-between gap-1 min-w-0 w-full">
          <span className="inline-flex items-center gap-1 min-w-0">
            <SnapshotTileIcon
              page={tile.targetPage}
              className="w-4 h-4"
              auroraAccent={isDefaultAurora}
              lightSurface={isLightSurface}
            />
            {showMobileKicker && (
              <span
                className={`font-mono text-[10px] font-semibold truncate ${
                  isLightSurface ? 'text-zinc-800' : 'text-white/85'
                }`}
              >
                {tile.kickerLabel}
              </span>
            )}
          </span>
          <ArrowUpRight
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
              isLightSurface
                ? 'text-zinc-800'
                : isDefaultAurora
                  ? 'text-white/80'
                  : 'text-zinc-300 group-hover:text-white'
            }`}
            aria-hidden="true"
          />
        </div>
        <span
          className={`relative z-10 font-display font-extrabold tracking-tight truncate w-full ${titleSizeClasses} ${
            isLightSurface ? 'text-zinc-950' : 'text-white drop-shadow-sm'
          }`}
        >
          {tile.title}
        </span>
        <span
          className={`relative z-10 text-[11px] leading-tight truncate w-full ${
            isLightSurface
              ? 'text-zinc-800/90 font-medium'
              : isDefaultAurora
                ? 'font-mono font-semibold text-white/85 drop-shadow-sm'
                : 'text-zinc-200/90'
          }`}
        >
          {tile.subtitle}
        </span>
      </button>
    );

    if (shimmerShellClass) {
      return (
        <div key={`mobile-qa-${slotIndex}`} className="relative h-full min-w-0">
          {badgeEl}
          <div className={`${shimmerShellClass} h-full w-full`} style={{ borderRadius: '14px' }}>
            {cardButton}
          </div>
        </div>
      );
    }

    return cardButton;
  };

  const renderDesktopQuickTile = (tile: SnapshotQuickTileConfig, slotIndex: 1 | 2) => {
    const isDefaultAurora = slotIndex === 2 && tile.colorMode === 'default';
    const {
      style: customStyle,
      isLightSurface,
      shimmerShellClass,
      shimmerSheenClass,
    } = resolveQuickTileAppearance(tile);
    const showBadge = tile.targetPage === 'internship-hunt' && internshipCount > 0;

    if (qaShape === 'pill') {
      const badgeEl = showBadge ? (
        <>
          <span
            aria-hidden="true"
            className="absolute -top-2 -right-1 z-20 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_2px_#0d0d11,0_2px_10px_rgba(239,68,68,0.65)] pointer-events-none"
          >
            {internshipCount}
          </span>
          <span className="sr-only"> ({internshipCount} open internships)</span>
        </>
      ) : null;

      const pillContainerClass = shimmerShellClass
        ? 'group relative z-10 overflow-hidden w-full rounded-full px-4 py-2.5 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer transition-all min-w-0'
        : customStyle
          ? 'group relative rounded-full px-4 py-2.5 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer border transition-all hover:-translate-y-0.5 min-w-0'
          : isDefaultAurora
            ? 'group relative overflow-hidden rounded-full px-4 py-2.5 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_16px_34px_-14px_rgba(139,92,246,0.52)] transition-all hover:-translate-y-0.5 min-w-0'
            : 'group relative rounded-full px-4 py-2.5 min-h-[48px] flex items-center justify-between gap-2 text-left cursor-pointer border border-white/[0.16] bg-white/[0.06] hover:border-white/30 transition-all hover:-translate-y-0.5 min-w-0';

      const pillButtonStyle = shimmerShellClass
        ? {
            ...customStyle,
            borderWidth: 0,
            borderStyle: 'none' as const,
            borderColor: 'transparent',
            boxShadow: 'none',
            borderRadius: '9999px',
          }
        : customStyle;

      const pillButton = (
        <button
          key={shimmerShellClass ? undefined : `desktop-qa-${slotIndex}`}
          type="button"
          style={pillButtonStyle}
          onClick={() => handleQuickTileNavigate(tile.targetPage)}
          className={pillContainerClass}
        >
          {!shimmerShellClass && badgeEl}
          {shimmerSheenClass && (
            <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
          )}
          {isDefaultAurora && (
            <CspAuroraBackdrop idPrefix="heroCardPillCsp" watermarkClass="hidden" />
          )}
          <span className="relative z-10 inline-flex items-center gap-2 min-w-0">
            <SnapshotTileIcon
              page={tile.targetPage}
              className="w-4 h-4"
              auroraAccent={isDefaultAurora}
              lightSurface={isLightSurface}
            />
            <span
              className={`font-display text-[13.5px] font-bold truncate ${
                isLightSurface ? 'text-zinc-950' : 'text-white'
              }`}
            >
              {tile.title}
            </span>
          </span>
          <ArrowUpRight
            className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
              isLightSurface
                ? 'text-zinc-800'
                : isDefaultAurora
                  ? 'text-white/85 group-hover:text-white'
                  : 'text-zinc-300 group-hover:text-white'
            }`}
            aria-hidden="true"
          />
        </button>
      );

      if (shimmerShellClass) {
        return (
          <div key={`desktop-qa-${slotIndex}`} className="relative min-w-0">
            {badgeEl}
            <div className={`${shimmerShellClass} w-full`} style={{ borderRadius: '9999px' }}>
              {pillButton}
            </div>
          </div>
        );
      }

      return pillButton;
    }

    const badgeEl = showBadge ? (
      <>
        <span
          aria-hidden="true"
          className="absolute -top-2 -right-2 z-20 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_2px_#0d0d11,0_2px_10px_rgba(239,68,68,0.65)] pointer-events-none"
        >
          {internshipCount}
        </span>
        <span className="sr-only"> ({internshipCount} open internships)</span>
      </>
    ) : null;

    const sizeClasses =
      tile.size === 'sm'
        ? 'p-2.5 gap-1.5'
        : tile.size === 'lg'
          ? 'p-3.5 sm:p-4 gap-2.5'
          : 'p-3 gap-2';
    const titleSizeClasses =
      tile.size === 'sm'
        ? 'text-[15px] leading-tight'
        : tile.size === 'lg'
          ? 'text-[23px] sm:text-[26px] leading-tight'
          : slotIndex === 1 && tile.preset === 'default'
            ? 'text-[25px] font-black leading-none pt-0.5'
            : 'text-[19px] font-bold leading-tight tracking-tight';

    const containerClass = shimmerShellClass
      ? `group relative z-10 overflow-hidden w-full h-full flex flex-col justify-between text-left cursor-pointer transition-all min-w-0 ${sizeClasses}`
      : customStyle
        ? `group relative rounded-[14px] flex flex-col justify-between text-left cursor-pointer border transition-all hover:-translate-y-0.5 min-w-0 ${sizeClasses}`
        : isDefaultAurora
          ? `group relative overflow-hidden rounded-[14px] flex flex-col justify-between text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_16px_34px_-14px_rgba(139,92,246,0.52)] transition-all hover:-translate-y-0.5 min-w-0 ${sizeClasses}`
          : `group relative glass-tile flex flex-col justify-between text-left cursor-pointer transition-all hover:border-white/25 hover:-translate-y-0.5 min-w-0 ${sizeClasses}`;

    const cardButtonStyle = shimmerShellClass
      ? {
          ...customStyle,
          borderWidth: 0,
          borderStyle: 'none' as const,
          borderColor: 'transparent',
          boxShadow: 'none',
          borderRadius: '12px',
        }
      : customStyle;

    const cardButton = (
      <button
        key={shimmerShellClass ? undefined : `desktop-qa-${slotIndex}`}
        type="button"
        style={cardButtonStyle}
        onClick={() => handleQuickTileNavigate(tile.targetPage)}
        className={containerClass}
      >
        {!shimmerShellClass && badgeEl}
        {shimmerSheenClass && (
          <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
        )}
        {isDefaultAurora && (
          <CspAuroraBackdrop
            idPrefix="heroCardTileCsp"
            watermarkClass="text-[48px] right-2.5 bottom-7 opacity-25"
          />
        )}

        <div className="relative z-10 space-y-1.5 w-full min-w-0">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] min-w-0 ${
                isLightSurface
                  ? 'font-semibold text-zinc-800'
                  : isDefaultAurora
                    ? 'font-semibold text-white/90'
                    : 'font-medium text-zinc-200'
              }`}
            >
              <SnapshotTileIcon
                page={tile.targetPage}
                className="w-3.5 h-3.5"
                auroraAccent={isDefaultAurora}
                lightSurface={isLightSurface}
              />
              <span className="truncate">{tile.kickerLabel}</span>
            </span>
            <ArrowUpRight
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                isLightSurface
                  ? 'text-zinc-800'
                  : isDefaultAurora
                    ? 'text-white/80 group-hover:text-white'
                    : 'text-zinc-400 group-hover:text-white'
              }`}
              aria-hidden="true"
            />
          </div>
          <span
            className={`font-display font-extrabold block truncate ${
              isLightSurface ? 'text-zinc-950' : isDefaultAurora ? 'text-white drop-shadow-sm' : 'text-white'
            } ${titleSizeClasses}`}
          >
            {tile.title}
          </span>
          <span
            className={`text-[11px] block leading-tight truncate ${
              isLightSurface
                ? 'text-zinc-800/90 font-medium'
                : isDefaultAurora
                  ? 'font-mono font-semibold text-white/85 drop-shadow-sm'
                  : 'text-zinc-200/90'
            }`}
          >
            {tile.subtitle}
          </span>
        </div>

        <div
          className={`relative z-10 pt-2 mt-0.5 border-t w-full flex items-center justify-between gap-1 text-[10.5px] font-mono font-semibold min-w-0 ${
            isLightSurface
              ? 'border-zinc-950/15 text-zinc-900'
              : isDefaultAurora
                ? 'border-white/[0.18] text-white drop-shadow-sm'
                : 'border-white/[0.12] text-zinc-200 group-hover:text-white'
          }`}
        >
          <span className="truncate">{tile.ctaLabel}</span>
          <ArrowRight
            className={`w-3 h-3 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
              isLightSurface
                ? 'text-zinc-900'
                : isDefaultAurora
                  ? 'text-white'
                  : 'text-zinc-300 group-hover:text-white'
            }`}
            aria-hidden="true"
          />
        </div>
      </button>
    );

    if (shimmerShellClass) {
      return (
        <div key={`desktop-qa-${slotIndex}`} className="relative h-full min-w-0">
          {badgeEl}
          <div className={`${shimmerShellClass} h-full w-full`} style={{ borderRadius: '14px' }}>
            {cardButton}
          </div>
        </div>
      );
    }

    return cardButton;
  };

  const renderBottomActionButton = (variant: 'mobile' | 'desktop') => {
    const telegramUrl = normalizeTelegramUrl(qaBottom.telegramUrl);
    const isTelegramLink = qaBottom.mode === 'telegram' && Boolean(telegramUrl);
    const {
      style: customStyle,
      isLightSurface,
      shimmerShellClass,
      shimmerSheenClass,
    } = resolveBottomButtonAppearance(qaBottom);
    const headline = qaBottom.label.trim()
      ? qaBottom.label
      : qaBottom.mode === 'telegram'
        ? 'Visit us on Telegram'
        : `Other Videos Archive (${OTHER_VIDEOS.length})`;
    const subtitle =
      qaBottom.subtitle.trim() ||
      (qaBottom.mode === 'telegram'
        ? 'Join our general Telegram group & live updates'
        : 'Titles, topics & direct YouTube links');

    const iconEl =
      qaBottom.mode === 'telegram' ? (
        <Send className="w-3.5 h-3.5" strokeWidth={2.3} aria-hidden="true" />
      ) : (
        <ListVideo className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
      );

    const actionStyle = shimmerShellClass
      ? {
          ...customStyle,
          borderWidth: 0,
          borderStyle: 'none' as const,
          borderColor: 'transparent',
          boxShadow: 'none',
          borderRadius: '9999px',
        }
      : customStyle;

    if (variant === 'mobile') {
      const mobileClass = `relative z-10 overflow-hidden w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left cursor-pointer min-h-[46px] transition-all ${
        shimmerShellClass
          ? 'rounded-full text-white'
          : !customStyle
            ? 'btn-quick-green-pill'
            : isLightSurface
              ? 'rounded-full border text-zinc-950'
              : 'rounded-full border text-white'
      }`;
      const mobileContent = (
        <>
          {shimmerSheenClass && (
            <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
          )}
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                isLightSurface ? 'bg-zinc-950 text-white' : 'bg-zinc-200/90 text-[#09090B]'
              }`}
            >
              {iconEl}
            </span>
            <span
              className={`text-xs font-semibold truncate ${
                isLightSurface ? 'text-zinc-950' : 'text-white'
              }`}
            >
              {headline}
            </span>
          </div>
          <ArrowUpRight
            className={`relative z-10 w-4 h-4 shrink-0 ${isLightSurface ? 'text-zinc-800' : 'text-zinc-200'}`}
            aria-hidden="true"
          />
        </>
      );

      const mobileEl = isTelegramLink ? (
        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={actionStyle}
          className={mobileClass}
        >
          {mobileContent}
        </a>
      ) : (
        <button
          type="button"
          style={actionStyle}
          onClick={onOpenOtherVideos}
          className={mobileClass}
        >
          {mobileContent}
        </button>
      );

      if (shimmerShellClass) {
        return (
          <div className={`${shimmerShellClass} w-full`} style={{ borderRadius: '9999px' }}>
            {mobileEl}
          </div>
        );
      }
      return mobileEl;
    }

    const desktopClass = `group relative z-10 overflow-hidden w-full px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer min-h-[48px] transition-all ${
      shimmerShellClass
        ? 'rounded-full text-white'
        : !customStyle
          ? 'btn-quick-green-pill'
          : isLightSurface
            ? 'rounded-full border text-zinc-950 hover:-translate-y-0.5'
            : 'rounded-full border text-white hover:-translate-y-0.5'
    }`;
    const desktopContent = (
      <>
        {shimmerSheenClass && (
          <span aria-hidden="true" className={`${shimmerSheenClass} z-0`} />
        )}
        <div className="relative z-10 flex items-center gap-3 min-w-0 text-left">
          <span
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(255,255,255,0.18)] ${
              isLightSurface ? 'bg-zinc-950 text-white' : 'bg-zinc-200/90 text-[#09090B]'
            }`}
          >
            {iconEl}
          </span>
          <div className="min-w-0">
            <span
              className={`text-[13.5px] font-semibold block leading-tight truncate ${
                isLightSurface ? 'text-zinc-950' : 'text-white'
              }`}
            >
              {headline}
            </span>
            <span
              className={`text-[10.5px] block truncate mt-0.5 ${
                isLightSurface ? 'text-zinc-800/90' : 'text-zinc-300/85'
              }`}
            >
              {subtitle}
            </span>
          </div>
        </div>
        <ArrowUpRight
          className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
            isLightSurface ? 'text-zinc-800' : 'text-zinc-200 group-hover:text-white'
          }`}
          aria-hidden="true"
        />
      </>
    );

    const desktopEl = isTelegramLink ? (
      <a
        href={telegramUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={actionStyle}
        className={desktopClass}
      >
        {desktopContent}
      </a>
    ) : (
      <button
        type="button"
        style={actionStyle}
        onClick={onOpenOtherVideos}
        className={desktopClass}
      >
        {desktopContent}
      </button>
    );

    if (shimmerShellClass) {
      return (
        <div className={`${shimmerShellClass} w-full`} style={{ borderRadius: '9999px' }}>
          {desktopEl}
        </div>
      );
    }
    return desktopEl;
  };


  return (
    <section
      id="top"
      className={`${THEME_CLASSES.heroSectionBg} border-b border-white/[0.06] overflow-x-clip`}
    >
      <div className={`${THEME_CLASSES.container} pt-6 pb-10 sm:pt-10 sm:pb-14 lg:pt-8 lg:pb-10 xl:pt-9 xl:pb-12`}>
        {/* Desktop compact top-aligned opening frame */}
        <div>
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 lg:gap-10 xl:gap-12 items-stretch lg:items-start">
            {/* Left Column: Hero Headline, Proof Stats & Floating Institute Cutout PNG */}
            <div className="lg:col-span-7 flex flex-col gap-4 sm:gap-5 lg:justify-between lg:h-full">
              <div className="arctic-top-zone space-y-3 sm:space-y-4 lg:space-y-4">
                {/* Quiet unboxed eyebrow line */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] sm:text-[13px] font-medium text-zinc-400 arctic-ink-muted">
                  <span className="arctic-avatar-ring w-6 h-6 rounded-full overflow-hidden border border-white/20 bg-zinc-900 flex items-center justify-center shrink-0">
                    {!imgError ? (
                      <img
                        src={CHANNEL.portraitUrl}
                        alt={`${CHANNEL.creatorName} portrait`}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="font-display text-[9px] font-bold text-white">
                        AJ
                      </span>
                    )}
                  </span>
                  <span className="text-zinc-100 font-semibold arctic-ink-strong">
                    {BRAND_INFO.platformName}
                    {BRAND_INFO.trademark}
                  </span>
                  <span aria-hidden="true" className="text-zinc-600 arctic-ink-subtle">·</span>
                  <span>{BRAND_INFO.byline}</span>
                  <span aria-hidden="true" className="text-zinc-600 arctic-ink-subtle hidden sm:inline">·</span>
                  <span className="hidden sm:inline">{CHANNEL.institution}</span>
                </div>

                {heroHeadlineMode === 'counselling-live' ? (
                  <div className="space-y-3">
                    <h1 className="font-display font-bold tracking-[-0.03em] text-[clamp(1.85rem,7vw,2.65rem)] lg:text-[clamp(2.2rem,3.35vw,3.35rem)] leading-[1.08] [text-wrap:balance]">
                      <span className="text-white block arctic-ink-strong">IAT 2027 Admission</span>
                      <span className="text-zinc-400 inline-flex flex-wrap items-center gap-x-2.5 gap-y-2 align-middle arctic-ink-accent">
                        <span>
                          Counselling Help is{' '}
                          <span className="text-emerald-400 arctic-ink-emerald">LIVE</span>
                        </span>
                        <span className="arctic-emerald-badge inline-flex items-center px-2.5 py-1 rounded-[6px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-[11px] sm:text-xs font-bold tracking-normal leading-none align-middle whitespace-nowrap shadow-[0_0_16px_rgba(16,185,129,0.22)]">
                          {priceDropLabel}
                        </span>
                        <button
                          type="button"
                          onClick={onOpenSubscription ?? onOpenCounselling}
                          className="arctic-primary-pill inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-white hover:bg-zinc-100 text-[#09090B] font-display text-xs sm:text-sm font-bold tracking-tight leading-none align-middle shadow-[0_8px_24px_-4px_rgba(255,255,255,0.35)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <span>Go to Subscription</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      </span>
                    </h1>

                    {/* Option 2: Compact stacked 7 IISER logos directly below headline (desktop & mobile tuned separately) */}
                    {showHeroIiserLogos && (
                      <>
                        {/* Mobile */}
                        <div className="flex sm:hidden items-center gap-2 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-[30px] h-[30px]"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[10.5px] font-medium text-zinc-400 whitespace-nowrap arctic-ink-muted">
                            All 7 IISERs
                          </span>
                        </div>
                        {/* Desktop / Tablet */}
                        <div className="hidden sm:flex items-center gap-2.5 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-[34px] h-[34px] lg:w-9 lg:h-9"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[11px] font-medium text-zinc-400 whitespace-nowrap arctic-ink-muted">
                            All 7 IISERs covered
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Mobile Compact Headline + Open Rank Predictor button on line 2 */}
                    <h1 className="lg:hidden font-display font-bold tracking-[-0.035em] text-[clamp(1.9rem,7.4vw,2.7rem)] leading-[1.08] [text-wrap:balance]">
                      <span className="text-white block arctic-ink-strong">From IAT/NEST to college life,</span>
                      <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-2 align-middle">
                        <span className="text-zinc-500 arctic-ink-accent">one student hub.</span>
                        {onOpenRankPredictor && (
                          <button
                            type="button"
                            onClick={onOpenRankPredictor}
                            className="arctic-primary-pill inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#09090B] border border-white/90 font-display text-xs font-bold tracking-tight leading-none align-middle shadow-[0_6px_18px_-4px_rgba(255,255,255,0.28)] transition-[background-color,box-shadow,backdrop-filter,border-color] duration-300 ease-out hover:bg-white/75 hover:backdrop-blur-md hover:border-white hover:shadow-[0_0_24px_rgba(255,255,255,0.45),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer whitespace-nowrap"
                          >
                            <span>Open Rank Predictor</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    </h1>

                    {/* Desktop Full Two-Tone Display Headline + Open Rank Predictor button on line 2 */}
                    <h1 className="hidden lg:block font-display font-bold tracking-[-0.03em] lg:text-[clamp(2.3rem,3.5vw,3.55rem)] lg:leading-[1.06] [text-wrap:balance]">
                      <span className="text-white block arctic-ink-strong">From IAT/NEST to college life,</span>
                      <span className="inline-flex flex-wrap items-center gap-x-3.5 gap-y-2 align-middle">
                        <span className="text-zinc-500 arctic-ink-accent">one student hub.</span>
                        {onOpenRankPredictor && (
                          <button
                            type="button"
                            onClick={onOpenRankPredictor}
                            className="arctic-primary-pill inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#09090B] border border-white/90 font-display text-sm font-bold tracking-tight leading-none align-middle shadow-[0_8px_22px_-6px_rgba(255,255,255,0.3)] transition-[background-color,box-shadow,backdrop-filter,border-color] duration-300 ease-out hover:bg-white/75 hover:backdrop-blur-md hover:border-white hover:shadow-[0_0_26px_rgba(255,255,255,0.48),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer whitespace-nowrap"
                          >
                            <span>Open Rank Predictor</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    </h1>

                    {/* Stacked 7 IISER logos placed on the row below the headline (0.85x–0.9x smaller on desktop) */}
                    {showHeroIiserLogos && (
                      <>
                        {/* Mobile */}
                        <div className="flex lg:hidden items-center gap-2.5 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-[32px] h-[32px]"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[10.5px] font-medium text-zinc-400 whitespace-nowrap arctic-ink-muted">
                            All 7 IISERs
                          </span>
                        </div>
                        {/* Desktop */}
                        <div className="hidden lg:flex items-center gap-2.5 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-9 h-9"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[11px] font-medium text-zinc-400 whitespace-nowrap arctic-ink-muted">
                            All 7 IISERs
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Supporting Line — focused on student guides */}
                <p className="text-[14.5px] sm:text-[15.5px] leading-[1.5] text-zinc-300 max-w-[56ch] arctic-ink-muted">
                  Practical student guides for IISER admissions, counselling, rank prediction, college life &amp; internships.
                </p>

                {/* Compact Proof & Offering Line — mentorship and guides first */}
                <p className="text-[13px] sm:text-[14px] leading-[1.5] text-zinc-400 max-w-[60ch] arctic-ink-muted">
                  <span className="font-display text-lg sm:text-[20px] font-bold text-emerald-400 tabular-nums tracking-tight align-baseline arctic-ink-emerald">
                    <AnimatedCounter valueStr="35+" />
                  </span>{' '}
                  mentored in NSICGP,{' '}
                  <span className="font-display text-lg sm:text-[20px] font-bold text-emerald-400 tabular-nums tracking-tight align-baseline arctic-ink-emerald">
                    <AnimatedCounter valueStr="20+" />
                  </span>{' '}
                  admitted into 7 IISERs
                  <span aria-hidden="true" className="mx-1.5 text-zinc-600 arctic-ink-subtle">·</span>
                  <strong className="text-emerald-400 font-semibold arctic-ink-emerald">Free</strong> 10-degree hub &amp; tools
                  <span aria-hidden="true" className="mx-1.5 text-zinc-600 arctic-ink-subtle hidden sm:inline">·</span>
                  <span className="hidden sm:inline">
                    <span className="text-zinc-300 font-semibold tabular-nums arctic-ink-strong">
                      <AnimatedCounter valueStr={lifetime.totalViewsShort} />
                    </span>{' '}
                    YouTube views
                  </span>
                </p>
              </div>

              {/* Floating Institute Cutout PNG — bottom edge tucks subtly behind the full-bleed white ribbon (12px / 16px / 20px) */}
              <div className="flex flex-col items-center lg:items-start pt-2 sm:pt-4 lg:pt-4">
                <img
                  src={institutePngUrl}
                  alt={`${institutePngOpt.label} — ${institutePngOpt.subtitle} illustration`}
                  referrerPolicy="no-referrer"
                  className={`pointer-events-none select-none relative z-0 ${institutePngOpt.sizeClass} max-w-[92%] h-auto -mb-3 sm:-mb-4 lg:-mb-5 drop-shadow-[0_14px_28px_rgba(0,0,0,0.78)]`}
                />
              </div>
            </div>

            {/* Desktop Right Column: Smoked Glassmorphic Platform & YouTube Card (clears ribbon top edge) */}
            <div className="hidden lg:flex lg:col-span-5 lg:items-start lg:pb-5">
              <div
                className="relative glass-profile-card w-full p-5 flex flex-col justify-between gap-3.5"
                style={festiveStyle}
              >
                {festiveActive && snapshotTheme && (
                  <SnapshotThemeOverlay
                    config={snapshotTheme}
                    idPrefix="heroDesktopXmas"
                  />
                )}
                {/* Top Meta Strip */}
                <div className="relative z-10 flex items-center justify-between gap-3 pb-2.5 border-b border-white/[0.07]">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300">
                    <YouTubeLogo className="w-5 h-3.5 shrink-0" />
                    <span>Platform &amp; Channel Snapshot</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-zinc-200 tabular-nums">
                    <AnimatedCounter valueStr={String(lifetime.publishedTotal)} /> published
                  </span>
                </div>

                {/* Rectangular Channel Branding Box, Channel Name, BIG White Subscriber Count */}
                <div className="relative z-10 flex flex-col items-center text-center py-0.5">
                  <div className="w-full max-w-[248px] aspect-[16/9] rounded-[10px] overflow-hidden border border-white/15 bg-zinc-900 shadow-[0_14px_28px_-14px_rgba(0,0,0,0.85)]">
                    {!bannerError ? (
                      <img
                        src={CHANNEL.snapshotBannerUrl}
                        alt="Anand IISERwallah channel branding banner"
                        referrerPolicy="no-referrer"
                        onError={() => setBannerError(true)}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                        <YouTubeLogo className="w-10 h-7" />
                      </div>
                    )}
                  </div>

                  <h2 className="mt-2.5 font-display text-lg xl:text-[19px] font-bold tracking-tight text-white leading-tight">
                    {CHANNEL.name}
                  </h2>
                  <p className="text-[12px] font-medium text-zinc-400 mt-0.5">
                    {CHANNEL.creatorName}
                  </p>

                  <div className="mt-3 flex items-center justify-center gap-2.5">
                    <span className="font-display text-[40px] xl:text-[46px] font-extrabold text-white tracking-[-0.03em] tabular-nums leading-none">
                      <AnimatedCounter valueStr={lifetime.netSubscribers} />
                    </span>
                    <GreenUpArrowCircle className="w-8 h-8 xl:w-9 xl:h-9 shrink-0" />
                  </div>
                  <p className="mt-1.5 text-[11.5px] font-mono text-zinc-400">
                    net subscribers
                    <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                    <span className="text-white font-semibold tabular-nums">
                      {lifetime.totalViews}
                    </span>{' '}
                    total views
                  </p>
                </div>

                {/* Quick Access Tiles */}
                <div className="relative z-10 pt-3 border-t border-white/[0.07] space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>Quick Access</span>
                    <span className="font-mono">Live</span>
                  </div>

                  <div
                    className="grid grid-cols-2 gap-2.5 items-stretch"
                    style={qaGridStyle}
                  >
                    {renderDesktopQuickTile(qaTile1, 1)}
                    {renderDesktopQuickTile(qaTile2, 2)}
                  </div>
                </div>

                {/* Quick Archive / Telegram Trigger */}
                {renderBottomActionButton('desktop')}
              </div>
            </div>
          </div>

          {/* Full-screen edge-to-edge matte black notice ribbon — sits in front of the institute cutout PNG (z-10) across all themes */}
          <div className="relative z-10 left-1/2 -translate-x-1/2 w-screen mb-4 sm:mb-5 lg:mb-6">
            <NoticeRibbon onOpenNoticeBoard={onOpenNoticeBoard} />
          </div>

          {/* Section Heading directly above the 5 quick tool access buttons */}
          <div className="relative z-10 py-3 sm:py-4 lg:py-5 mb-3 sm:mb-4 flex items-center">
            <h2 className="font-display text-[27px] sm:text-[34px] lg:text-[37px] font-bold tracking-[-0.025em] text-white leading-[1.15] inline-flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Quick Guidance Tools</span>
              <span className="text-zinc-400 font-semibold">(IISERs/IISc)</span>
              <ArrowRight
                className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 text-zinc-300 shrink-0"
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </h2>
          </div>

          {/* 5-Button Section (rendered immediately below the heading) */}
          {isFullWidthCardsTheme ? (
            <div className="w-full relative z-10 space-y-3">
              {/* Mobile / Tablet (< lg): 5 rectangular cards */}
              <div className="lg:hidden w-full bg-transparent border-0 shadow-none p-0">
                <HeroWideCardsGrid
                  layout="mobile"
                  settings={wideSettings}
                  noticeCount={noticeCount}
                  showRankPredictor={Boolean(onOpenRankPredictor)}
                  onOpenCounselling={onOpenCounselling}
                  onOpenRankPredictor={onOpenRankPredictor}
                  onOpenCollegeSpace={onOpenCollegeSpace}
                  onExploreVideos={onExploreVideos}
                  onOpenNoticeBoard={onOpenNoticeBoard}
                />
              </div>
              {/* Desktop (lg+): Full-width 5 rectangular cards */}
              <div className="hidden lg:block w-full bg-transparent border-0 shadow-none p-0">
                <HeroWideCardsGrid
                  layout="desktop"
                  settings={wideSettings}
                  noticeCount={noticeCount}
                  showRankPredictor={Boolean(onOpenRankPredictor)}
                  onOpenCounselling={onOpenCounselling}
                  onOpenRankPredictor={onOpenRankPredictor}
                  onOpenCollegeSpace={onOpenCollegeSpace}
                  onExploreVideos={onExploreVideos}
                  onOpenNoticeBoard={onOpenNoticeBoard}
                />
              </div>
              <div className="flex items-center justify-start gap-2 pl-1">
                <a
                  href={CHANNEL.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Anand IISERwallah on YouTube"
                  title="Watch on YouTube"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 bg-white/[0.05] lg:bg-transparent lg:border-transparent hover:border-white/25 hover:bg-white/[0.1] text-zinc-300 lg:text-zinc-400 hover:text-red-500 transition-colors"
                >
                  <YouTubeMonoIcon className="w-4 h-3" />
                </a>
              </div>
            </div>
          ) : (
            <div className="relative z-10 space-y-3">
              <div className="w-full sm:w-fit p-1.5 sm:p-2.5 rounded-[10px] sm:rounded-[12px] bg-[#0e0f13] border border-white/[0.1] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.95)] max-w-full flex flex-col gap-1.5 sm:gap-2.5">
                {/* Row 1: 2 bigger horizontal rectangular buttons (Counselling Help + Rank Predictor) */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2.5 w-full sm:w-auto">
                  {/* 1. Counselling Help */}
                  <button
                    type="button"
                    onClick={onOpenCounselling}
                    style={isCustom5HeroTheme ? heroBtnMeta1.style : undefined}
                    className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                      !onOpenRankPredictor ? 'col-span-2 sm:col-span-1' : ''
                    } ${
                      isCustom5HeroTheme
                        ? 'rounded-full hover:brightness-105'
                        : heroButtonsTheme === 'glow-pills'
                          ? 'hero-glow-pill hero-glow-pill--emerald rounded-full'
                          : heroButtonsTheme === 'status-badges'
                            ? 'rounded-[6px] bg-white text-[#09090B] border border-white/90 shadow-[0_4px_14px_rgba(255,255,255,0.18)] hover:bg-zinc-100 hover:shadow-[0_6px_20px_rgba(255,255,255,0.26)]'
                            : `rounded-[6px] ${THEME_CLASSES.heroSilverButton}`
                    }`}
                  >
                    {isCustom5HeroTheme ? (
                      <span
                        className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                          heroBtnMeta1.isLightSurface
                            ? 'bg-zinc-950 text-white'
                            : 'bg-white/15 text-white'
                        }`}
                      >
                        <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={3} aria-hidden="true" />
                      </span>
                    ) : heroButtonsTheme === 'glow-pills' ? (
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
                      className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                        isCustom5HeroTheme
                          ? `font-semibold ${heroBtnMeta1.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                          : heroButtonsTheme === 'glow-pills'
                            ? 'font-semibold text-[#f4f4f5]'
                            : 'font-bold text-[#09090B]'
                      }`}
                    >
                      Counselling Help
                    </span>
                  </button>

                  {/* 2. Rank Predictor */}
                  {onOpenRankPredictor && (
                    <button
                      type="button"
                      onClick={onOpenRankPredictor}
                      style={isCustom5HeroTheme ? heroBtnMeta2.style : undefined}
                      className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 ${
                        isCustom5HeroTheme
                          ? 'rounded-full hover:brightness-105'
                          : heroButtonsTheme === 'glow-pills'
                            ? 'hero-glow-pill hero-glow-pill--cyan rounded-full'
                            : heroButtonsTheme === 'status-badges'
                              ? 'rounded-[6px] bg-[#122416] text-[#34d399] border border-[#34d399]/30 hover:bg-[#183020] hover:border-[#34d399]/55 hover:text-[#4ade80] shadow-[0_4px_14px_rgba(16,185,129,0.15)]'
                              : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                      }`}
                    >
                      {isCustom5HeroTheme ? (
                        <span
                          className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                            heroBtnMeta2.isLightSurface
                              ? 'bg-zinc-950 text-white'
                              : 'bg-white/15 text-white'
                          }`}
                        >
                          <Calculator className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      ) : heroButtonsTheme === 'glow-pills' ? (
                        <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#67e8f9] text-[#04090b] flex items-center justify-center shrink-0">
                          <Calculator className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      ) : (
                        <Calculator
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                            heroButtonsTheme === 'status-badges'
                              ? 'text-[#34d399]'
                              : 'text-emerald-400'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                          isCustom5HeroTheme
                            ? `font-semibold ${heroBtnMeta2.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                            : heroButtonsTheme === 'glow-pills'
                              ? 'font-semibold text-[#f4f4f5]'
                              : heroButtonsTheme === 'status-badges'
                                ? 'font-bold text-[#34d399]'
                                : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
                        }`}
                      >
                        Rank Predictor
                      </span>
                    </button>
                  )}
                </div>

                {/* Row 2: 3 bigger horizontal rectangular buttons (College Space + Video Guides + Notice Board) */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2.5 w-full sm:w-auto">
                  {/* 3. College Space */}
                  <button
                    type="button"
                    onClick={onOpenCollegeSpace}
                    style={isCustom5HeroTheme ? heroBtnMeta3.style : undefined}
                    className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300 ${
                      isCustom5HeroTheme
                        ? 'rounded-full hover:brightness-105'
                        : heroButtonsTheme === 'glow-pills'
                          ? 'hero-glow-pill hero-glow-pill--violet rounded-full'
                          : heroButtonsTheme === 'status-badges'
                            ? 'rounded-[6px] bg-[#1b152e] text-[#c084fc] border border-[#c084fc]/30 hover:bg-[#251b40] hover:border-[#c084fc]/55 hover:text-[#d8b4fe] shadow-[0_4px_14px_rgba(192,132,252,0.15)]'
                            : `rounded-[6px] ${THEME_CLASSES.studioHalftoneSilverButton}`
                    }`}
                  >
                    {isCustom5HeroTheme ? (
                      <span
                        className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                          heroBtnMeta3.isLightSurface
                            ? 'bg-zinc-950 text-white'
                            : 'bg-white/15 text-white'
                        }`}
                      >
                        <Compass className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                      </span>
                    ) : heroButtonsTheme === 'glow-pills' ? (
                      <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#ddd6fe] text-[#110824] flex items-center justify-center shrink-0">
                        <Compass className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                      </span>
                    ) : (
                      <Compass
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                          heroButtonsTheme === 'status-badges'
                            ? 'text-[#c084fc]'
                            : 'text-zinc-200'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                        isCustom5HeroTheme
                          ? `font-semibold ${heroBtnMeta3.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                          : heroButtonsTheme === 'glow-pills'
                            ? 'font-semibold text-[#f4f4f5]'
                            : heroButtonsTheme === 'status-badges'
                              ? 'font-bold text-[#c084fc]'
                              : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
                      }`}
                    >
                      College Space
                    </span>
                    <ArrowRight
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                        isCustom5HeroTheme
                          ? heroBtnMeta3.isLightSurface
                            ? 'text-zinc-800'
                            : 'text-white/80'
                          : heroButtonsTheme === 'glow-pills'
                            ? 'text-[#ddd6fe]/80'
                            : heroButtonsTheme === 'status-badges'
                              ? 'text-[#c084fc]/70'
                              : 'text-zinc-200'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {/* 4. Video Guides with YouTube Logo */}
                  <button
                    type="button"
                    onClick={onExploreVideos}
                    style={isCustom5HeroTheme ? heroBtnMeta4.style : undefined}
                    className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400 ${
                      isCustom5HeroTheme
                        ? 'rounded-full hover:brightness-105'
                        : heroButtonsTheme === 'glow-pills'
                          ? 'hero-glow-pill hero-glow-pill--rose rounded-full'
                          : heroButtonsTheme === 'status-badges'
                            ? 'rounded-[6px] bg-[#261318] text-[#f87171] border border-[#f87171]/30 hover:bg-[#331820] hover:border-[#f87171]/55 hover:text-[#fca5a5] shadow-[0_4px_14px_rgba(248,113,113,0.15)]'
                            : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                    }`}
                  >
                    {isCustom5HeroTheme ? (
                      <span
                        className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                          heroBtnMeta4.isLightSurface ? 'bg-zinc-950' : 'bg-white/90'
                        }`}
                      >
                        <YouTubeLogo className="w-3 h-2" />
                      </span>
                    ) : heroButtonsTheme === 'glow-pills' ? (
                      <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#fda4af] flex items-center justify-center shrink-0">
                        <YouTubeLogo className="w-3 h-2" />
                      </span>
                    ) : (
                      <YouTubeLogo className="w-3.5 h-2.5 sm:w-4 sm:h-3 shrink-0" />
                    )}
                    <span
                      className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                        isCustom5HeroTheme
                          ? `font-semibold ${heroBtnMeta4.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                          : heroButtonsTheme === 'glow-pills'
                            ? 'font-semibold text-[#f4f4f5]'
                            : heroButtonsTheme === 'status-badges'
                              ? 'font-bold text-[#f87171]'
                              : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
                      }`}
                    >
                      Video Guides
                    </span>
                  </button>

                  {/* 5. Notice Board with Red Dot Notification System */}
                  <div className="relative col-span-2 sm:col-span-1 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={onOpenNoticeBoard}
                      style={isCustom5HeroTheme ? heroBtnMeta5.style : undefined}
                      className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400 ${
                        isCustom5HeroTheme
                          ? 'rounded-full hover:brightness-105'
                          : heroButtonsTheme === 'glow-pills'
                            ? 'hero-glow-pill hero-glow-pill--blue rounded-full'
                            : heroButtonsTheme === 'status-badges'
                              ? 'rounded-[6px] bg-[#101c33] text-[#60a5fa] border border-[#60a5fa]/30 hover:bg-[#162747] hover:border-[#60a5fa]/55 hover:text-[#93c5fd] shadow-[0_4px_14px_rgba(96,165,250,0.15)]'
                              : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                      }`}
                    >
                      {isCustom5HeroTheme ? (
                        <span
                          className={`w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full flex items-center justify-center shrink-0 ${
                            heroBtnMeta5.isLightSurface
                              ? 'bg-zinc-950 text-white'
                              : 'bg-white/15 text-white'
                          }`}
                        >
                          <Bell className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      ) : heroButtonsTheme === 'glow-pills' ? (
                        <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#bfdbfe] text-[#081226] flex items-center justify-center shrink-0">
                          <Bell className="w-3 h-3" strokeWidth={2.6} aria-hidden="true" />
                        </span>
                      ) : (
                        <Bell
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-300 group-hover:rotate-12 ${
                            heroButtonsTheme === 'status-badges'
                              ? 'text-[#60a5fa]'
                              : 'text-zinc-200'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                          isCustom5HeroTheme
                            ? `font-semibold ${heroBtnMeta5.isLightSurface ? 'text-zinc-950' : 'text-white'}`
                            : heroButtonsTheme === 'glow-pills'
                              ? 'font-semibold text-[#f4f4f5]'
                              : heroButtonsTheme === 'status-badges'
                                ? 'font-bold text-[#60a5fa]'
                                : `font-bold ${THEME_CLASSES.studioHalftoneSilverLabel}`
                        }`}
                      >
                        Notice Board
                      </span>
                      <ArrowUpRight
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                          isCustom5HeroTheme
                            ? heroBtnMeta5.isLightSurface
                              ? 'text-zinc-800'
                              : 'text-white/80'
                            : heroButtonsTheme === 'glow-pills'
                              ? 'text-[#bfdbfe]/80'
                              : heroButtonsTheme === 'status-badges'
                                ? 'text-[#60a5fa]/70'
                                : 'text-zinc-200'
                        }`}
                        aria-hidden="true"
                      />
                      {noticeCount > 0 && (
                        <span className="sr-only"> ({noticeCount} active notices)</span>
                      )}
                    </button>

                    {/* Red Dot Notification Counter Badge */}
                    {noticeCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 -right-1 z-20 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-[20px] px-1 rounded-full bg-red-500 text-white text-[10px] sm:text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#0e0f13,0_2px_8px_rgba(239,68,68,0.7)] pointer-events-none"
                      >
                        {noticeCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Minimal YouTube Icon Link */}
              <div className="flex items-center justify-start gap-2 pl-1">
                <a
                  href={CHANNEL.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Anand IISERwallah on YouTube"
                  title="Watch on YouTube"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 bg-white/[0.05] lg:bg-transparent lg:border-transparent hover:border-white/25 hover:bg-white/[0.1] text-zinc-300 lg:text-zinc-400 hover:text-red-500 transition-colors"
                >
                  <YouTubeMonoIcon className="w-4 h-3" />
                </a>
              </div>
            </div>
          )}

          {/* Mobile-Only Glassmorphic Channel Snapshot Card (keeps exact mobile vertical order below 5 buttons) */}
          <div
            className="mt-5 lg:hidden relative mobile-glass-card p-4 space-y-3.5"
            style={festiveStyle}
          >
            {festiveActive && snapshotTheme && (
              <SnapshotThemeOverlay
                config={snapshotTheme}
                compact
                idPrefix="heroMobileXmas"
              />
            )}
            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <div className="relative w-[124px] sm:w-[144px] aspect-[16/9] rounded-[10px] overflow-hidden border border-white/15 bg-zinc-900 shrink-0">
                {!bannerError ? (
                  <img
                    src={CHANNEL.snapshotBannerUrl}
                    alt="Anand IISERwallah channel branding banner"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                    <YouTubeLogo className="w-10 h-7" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <YouTubeLogo className="w-5 h-3.5 shrink-0" />
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                    {CHANNEL.name}
                  </h2>
                </div>
                <p className="text-[12.5px] font-medium text-zinc-400 truncate">
                  by {CHANNEL.creatorName}
                </p>
                <div className="flex flex-col items-start gap-0.5 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[30px] sm:text-[32px] font-bold text-white tabular-nums leading-none">
                      <AnimatedCounter valueStr={lifetime.netSubscribers} />
                    </span>
                    <GreenUpArrowCircle className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 leading-tight">
                    subscribers
                  </span>
                </div>
              </div>
            </div>

            <div
              className="relative z-10 grid grid-cols-2 gap-2.5 items-stretch"
              style={qaGridStyle}
            >
              {renderMobileQuickTile(qaTile1, 1)}
              {renderMobileQuickTile(qaTile2, 2)}
            </div>

            {renderBottomActionButton('mobile')}
          </div>
        </div>

        {/* Full-Width Lifetime KPI Strip — Stacked Vertical Cards (Desktop & Mobile) */}
        <div className="mt-7 sm:mt-14 lg:mt-0 pt-6 sm:pt-9 lg:py-12 border-t border-white/[0.06]">
          {(() => {
            const renderKpiArt = (id: string) => {
              const map: Record<
                string,
                { src: string; alt: string; fit: 'contain' | 'cover'; pos?: string }
              > = {
                'nsicgp-mentored': {
                  src: '/assets/aistudio/Bright_Classroom_Lecture_Scene__1__92ad65fd.png',
                  alt: 'Mentor guiding students in a classroom lecture',
                  fit: 'contain',
                  pos: 'object-center',
                },
                'nsicgp-admitted': {
                  src: '/assets/aistudio/Cheering_Graduate_with_Diploma__1__5dff88d1.png',
                  alt: 'Cheering graduate holding a diploma',
                  fit: 'contain',
                  pos: 'object-center',
                },
                views: {
                  src: '/assets/aistudio/Golden_Star_Award_Badge_Sticker__1__8d1b4f4a.png',
                  alt: 'Golden star award badge celebrating channel milestone',
                  fit: 'contain',
                  pos: 'object-center',
                },
              };
              const img = map[id] ?? map['nsicgp-mentored'];
              return (
                <img
                  src={img.src}
                  alt={img.alt}
                  loading="lazy"
                  decoding="async"
                  className={`w-full h-full ${img.fit === 'contain' ? 'object-contain drop-shadow-[0_12px_22px_rgba(0,0,0,0.45)]' : 'object-cover'} ${img.pos ?? 'object-center'}`}
                />
              );
            };

            const visibleKpis = HERO_HIGHLIGHTS.filter((h) => h.id !== 'subs');

            return (
              <>
                {/* MOBILE LAYOUT: Vertically stacked KPI cards (3 cards, no orphan half-row) */}
                <div className="sm:hidden space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span className="font-medium text-zinc-300">Mentorship &amp; Reach</span>
                    <span className="font-mono">Verified Snapshot</span>
                  </div>

                  {visibleKpis.map((item) => (
                    <div
                      key={item.id}
                      className="obsidian-card p-3.5 flex items-center gap-3.5"
                    >
                      <div className="w-[124px] aspect-[3/2] shrink-0">
                        {renderKpiArt(item.id)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="font-mono text-[10px] text-zinc-400 block">
                          {item.unit}
                        </span>
                        <span
                          className={`font-display text-[28px] font-extrabold tabular-nums tracking-tight leading-none block ${
                            item.id === 'views' ? 'text-white' : 'text-emerald-400'
                          }`}
                        >
                          {item.metric}
                        </span>
                        <h3 className="font-display text-[13.5px] font-bold text-white leading-snug pt-0.5">
                          {item.label}
                        </h3>
                        <p className="text-[11px] text-zinc-400 leading-snug">
                          {item.sublabel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* DESKTOP / TABLET LAYOUT: Horizontal 3-column row of vertical rectangle cards */}
                <div className="hidden sm:grid sm:grid-cols-3 gap-4 lg:gap-5 items-stretch">
                  {visibleKpis.map((item) => (
                    <div
                      key={item.id}
                      className="obsidian-card obsidian-card-interactive p-5 lg:p-6 flex flex-col"
                    >
                      <div className="w-full aspect-[3/2] shrink-0 flex items-center justify-center">
                        {renderKpiArt(item.id)}
                      </div>
                      <div className="mt-5 flex-1 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <HighlightIcon id={item.id} />
                          <span className="text-[11px] font-mono text-zinc-500">
                            {item.unit}
                          </span>
                        </div>
                        <span
                          className={`mt-1.5 font-display text-4xl xl:text-[44px] font-extrabold tabular-nums tracking-tight leading-none ${
                            item.id === 'views' ? 'text-white' : 'text-emerald-400'
                          }`}
                        >
                          {item.metric}
                        </span>
                        <h3 className="mt-1 font-display text-[17px] font-bold text-white leading-snug">
                          {item.label}
                        </h3>
                        <p className="text-[13px] text-zinc-400 leading-relaxed">
                          {item.sublabel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            );
          })()}

          <p className="mt-3 sm:mt-5 text-[10.5px] sm:text-[11.5px] font-mono text-zinc-500 leading-relaxed">
            {CHANNEL.dataNote}
            <span aria-hidden="true" className="mx-2 text-zinc-700">·</span>
            Content mix: {lifetime.publishedBreakdown.map((b) => `${b.count} ${b.label}`).join(' · ')}
          </p>
        </div>
      </div>
    </section>
  );
}
