import { useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  Briefcase,
  Calculator,
  Check,
  Compass,
  Eye,
  GraduationCap,
  ListVideo,
  Users,
} from 'lucide-react';
import {
  CHANNEL,
  CHANNEL_STATS,
  HERO_HIGHLIGHTS,
  OTHER_VIDEOS,
} from '../data/channelData';
import { BRAND_INFO, INSTITUTES, type InstituteRecord } from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import {
  getHeroInstitutePngOption,
  resolveHeroInstitutePngUrl,
  type HeroButtonsThemeId,
  type HeroHeadlineMode,
  type HeroInstitutePngId,
} from '../services/heroButtonsTheme';
import {
  isSnapshotThemeActive,
  resolveSnapshotBackgroundStyle,
  type SnapshotThemeConfig,
} from '../services/snapshotTheme';
import { useNsicgpConfig } from './NsicgpConfigProvider';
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
  heroButtonsTheme?: HeroButtonsThemeId;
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

export function HeroSection({
  noticeCount,
  internshipCount,
  snapshotTheme,
  heroButtonsTheme = 'status-badges',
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
  const priceDropLabel =
    nsicgpConfig.discountPercent > 0
      ? `-${nsicgpConfig.discountPercent}% price drop`
      : 'Price Drop';

  return (
    <section
      id="top"
      className={`${THEME_CLASSES.heroSectionBg} border-b border-white/[0.06]`}
    >
      <div className={`${THEME_CLASSES.container} pt-6 pb-10 sm:pt-10 sm:pb-14 lg:pt-0 lg:pb-0`}>
        {/* Desktop viewport-fitted opening frame */}
        <div className="lg:min-h-[calc(100svh-74px)] lg:flex lg:items-center lg:py-6 xl:py-8">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 lg:gap-10 xl:gap-12 items-stretch lg:items-center">
            {/* Mobile-Only Glassmorphic Channel Snapshot Card */}
            <div
              className="order-2 lg:hidden relative mobile-glass-card p-4 space-y-3.5"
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

              <div className="relative z-10 grid grid-cols-2 gap-2.5 items-stretch">
                <button
                  type="button"
                  onClick={onOpenInternshipHunt}
                  className="group relative mobile-glass-tile flex flex-col justify-between gap-1.5 p-3 text-left cursor-pointer hover:border-white/25 transition-colors"
                >
                  {internshipCount > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute -top-1.5 -right-1.5 z-20 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_1.5px_#09090B,0_2px_8px_rgba(239,68,68,0.6)] pointer-events-none"
                      >
                        {internshipCount}
                      </span>
                      <span className="sr-only"> ({internshipCount} open internships)</span>
                    </>
                  )}
                  <div className="flex items-center justify-between">
                    <Briefcase className="w-4 h-4 text-zinc-200 shrink-0" aria-hidden="true" />
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                  </div>
                  <span className="font-display text-xl font-extrabold tracking-tight text-white leading-tight">
                    IN-HUNT
                  </span>
                  <span className="text-[11px] text-zinc-300 leading-tight">
                    See open internships
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenCollegeSpace}
                  className="group relative overflow-hidden rounded-[14px] flex flex-col gap-1.5 p-3 text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_28px_-12px_rgba(139,92,246,0.5)] transition-all"
                >
                  <CspAuroraBackdrop
                    idPrefix="heroMobileTileCsp"
                    watermarkClass="text-[42px] right-2.5 bottom-1.5 opacity-25"
                  />
                  <div className="relative z-10 flex items-center justify-between">
                    <Compass className="w-4 h-4 text-blue-200 shrink-0" aria-hidden="true" />
                    <ArrowUpRight className="w-3.5 h-3.5 text-white/80 shrink-0" aria-hidden="true" />
                  </div>
                  <span className="relative z-10 font-display text-[17px] font-bold text-white leading-tight drop-shadow-sm">
                    College Space
                  </span>
                  <span className="relative z-10 text-[11px] font-mono font-semibold text-white/85 leading-tight drop-shadow-sm">
                    CSP · Free Hub
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenOtherVideos}
                className="relative z-10 btn-quick-green-pill w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left cursor-pointer min-h-[46px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-zinc-200/90 text-[#09090B] flex items-center justify-center shrink-0">
                    <ListVideo className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold text-white truncate">
                    Other Videos Archive ({OTHER_VIDEOS.length})
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-300 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Left Column: Hero Headline, Proof Stats & Pushed-Down Button Dock with IISER Sticker */}
            <div className="order-1 lg:order-none lg:col-span-7 flex flex-col justify-center gap-4 sm:gap-5 lg:gap-5">
              <div className="space-y-3 sm:space-y-4 lg:space-y-4">
                {/* Quiet unboxed eyebrow line */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] sm:text-[13px] font-medium text-zinc-400">
                  <span className="w-6 h-6 rounded-full overflow-hidden border border-white/20 bg-zinc-900 flex items-center justify-center shrink-0">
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
                  <span className="text-zinc-100 font-semibold">
                    {BRAND_INFO.platformName}
                    {BRAND_INFO.trademark}
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span>{BRAND_INFO.byline}</span>
                  <span aria-hidden="true" className="text-zinc-600 hidden sm:inline">·</span>
                  <span className="hidden sm:inline">{CHANNEL.institution}</span>
                </div>

                {heroHeadlineMode === 'counselling-live' ? (
                  <div className="space-y-3">
                    <h1 className="font-display font-bold tracking-[-0.03em] text-[clamp(1.85rem,7vw,2.65rem)] lg:text-[clamp(2.2rem,3.35vw,3.35rem)] leading-[1.08] [text-wrap:balance]">
                      <span className="text-white block">IAT 2027 Admission</span>
                      <span className="text-zinc-400 inline-flex flex-wrap items-center gap-x-2.5 gap-y-2 align-middle">
                        <span>
                          Counselling Help is{' '}
                          <span className="text-emerald-400">LIVE</span>
                        </span>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-[11px] sm:text-xs font-bold tracking-normal leading-none align-middle whitespace-nowrap shadow-[0_0_16px_rgba(16,185,129,0.22)]">
                          {priceDropLabel}
                        </span>
                        <button
                          type="button"
                          onClick={onOpenSubscription ?? onOpenCounselling}
                          className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full bg-white hover:bg-zinc-100 text-[#09090B] font-display text-xs sm:text-sm font-bold tracking-tight leading-none align-middle shadow-[0_8px_24px_-4px_rgba(255,255,255,0.35)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer whitespace-nowrap"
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
                          <span className="font-mono text-[10.5px] font-medium text-zinc-400 whitespace-nowrap">
                            All 7 IISERs
                          </span>
                        </div>
                        {/* Desktop / Tablet */}
                        <div className="hidden sm:flex items-center gap-2.5 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-[34px] h-[34px] lg:w-9 lg:h-9"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[11px] font-medium text-zinc-400 whitespace-nowrap">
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
                      <span className="text-white block">From IAT/NEST to college life,</span>
                      <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-2 align-middle">
                        <span className="text-zinc-500">one student hub.</span>
                        {onOpenRankPredictor && (
                          <button
                            type="button"
                            onClick={onOpenRankPredictor}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#09090B] border border-white/90 font-display text-xs font-bold tracking-tight leading-none align-middle shadow-[0_6px_18px_-4px_rgba(255,255,255,0.28)] transition-[background-color,box-shadow,backdrop-filter,border-color] duration-300 ease-out hover:bg-white/75 hover:backdrop-blur-md hover:border-white hover:shadow-[0_0_24px_rgba(255,255,255,0.45),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer whitespace-nowrap"
                          >
                            <span>Open Rank Predictor</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    </h1>

                    {/* Desktop Full Two-Tone Display Headline + Open Rank Predictor button on line 2 */}
                    <h1 className="hidden lg:block font-display font-bold tracking-[-0.03em] lg:text-[clamp(2.3rem,3.5vw,3.55rem)] lg:leading-[1.06] [text-wrap:balance]">
                      <span className="text-white block">From IAT/NEST to college life,</span>
                      <span className="inline-flex flex-wrap items-center gap-x-3.5 gap-y-2 align-middle">
                        <span className="text-zinc-500">one student hub.</span>
                        {onOpenRankPredictor && (
                          <button
                            type="button"
                            onClick={onOpenRankPredictor}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-[#09090B] border border-white/90 font-display text-sm font-bold tracking-tight leading-none align-middle shadow-[0_8px_22px_-6px_rgba(255,255,255,0.3)] transition-[background-color,box-shadow,backdrop-filter,border-color] duration-300 ease-out hover:bg-white/75 hover:backdrop-blur-md hover:border-white hover:shadow-[0_0_26px_rgba(255,255,255,0.48),inset_0_1px_0_rgba(255,255,255,0.95)] cursor-pointer whitespace-nowrap"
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
                          <span className="font-mono text-[10.5px] font-medium text-zinc-400 whitespace-nowrap">
                            All 7 IISERs
                          </span>
                        </div>
                        {/* Desktop */}
                        <div className="hidden lg:flex items-center gap-2.5 pt-0.5">
                          <HeroIiserLogosStack
                            sizeClass="w-9 h-9"
                            overlapClass="-space-x-2"
                          />
                          <span className="font-mono text-[11px] font-medium text-zinc-400 whitespace-nowrap">
                            All 7 IISERs
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* Supporting Line — focused on student guides */}
                <p className="text-[14.5px] sm:text-[15.5px] leading-[1.5] text-zinc-300 max-w-[56ch]">
                  Practical student guides for IISER admissions, counselling, rank prediction, college life &amp; internships.
                </p>

                {/* Compact Proof & Offering Line — mentorship and guides first */}
                <p className="text-[13px] sm:text-[14px] leading-[1.5] text-zinc-400 max-w-[60ch]">
                  <span className="font-display text-lg sm:text-[20px] font-bold text-emerald-400 tabular-nums tracking-tight align-baseline">
                    <AnimatedCounter valueStr="35+" />
                  </span>{' '}
                  mentored in NSICGP,{' '}
                  <span className="font-display text-lg sm:text-[20px] font-bold text-emerald-400 tabular-nums tracking-tight align-baseline">
                    <AnimatedCounter valueStr="20+" />
                  </span>{' '}
                  admitted into 7 IISERs
                  <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
                  <strong className="text-emerald-400 font-semibold">Free</strong> 10-degree hub &amp; tools
                  <span aria-hidden="true" className="mx-1.5 text-zinc-600 hidden sm:inline">·</span>
                  <span className="hidden sm:inline">
                    <span className="text-zinc-300 font-semibold tabular-nums">
                      <AnimatedCounter valueStr={lifetime.totalViewsShort} />
                    </span>{' '}
                    YouTube views
                  </span>
                </p>
              </div>

              {/* Pushed-Downward 5-Button Dock with Separate IISER Complex Sticker Emerging Behind */}
              <div className="pt-2 sm:pt-6 lg:pt-8 space-y-3">
                <div className="relative flex flex-col items-center w-full sm:w-fit max-w-full">
                  {/* Cartoon Institute Sticker Illustration Emerging Behind Top Edge of Dock */}
                  <img
                    src={institutePngUrl}
                    alt={`${institutePngOpt.label} — ${institutePngOpt.subtitle} illustration`}
                    referrerPolicy="no-referrer"
                    className={`pointer-events-none select-none relative z-0 ${institutePngOpt.sizeClass} max-w-[92%] h-auto ${institutePngOpt.overlapClass} drop-shadow-[0_14px_28px_rgba(0,0,0,0.78)]`}
                  />

                  {/* Solid dark button dock container */}
                  <div className="relative z-10 w-full sm:w-fit p-1.5 sm:p-2.5 rounded-[10px] sm:rounded-[12px] bg-[#0e0f13] border border-white/[0.1] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.95)] max-w-full flex flex-col gap-1.5 sm:gap-2.5">
                    {/* Row 1: 2 bigger horizontal rectangular buttons (Counselling Help + Rank Predictor) */}
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2.5 w-full sm:w-auto">
                      {/* 1. Counselling Help */}
                      <button
                        type="button"
                        onClick={onOpenCounselling}
                        className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                          !onOpenRankPredictor ? 'col-span-2 sm:col-span-1' : ''
                        } ${
                          heroButtonsTheme === 'glow-pills'
                            ? 'hero-glow-pill hero-glow-pill--emerald rounded-full'
                            : heroButtonsTheme === 'status-badges'
                              ? 'rounded-[6px] bg-white text-[#09090B] border border-white/90 shadow-[0_4px_14px_rgba(255,255,255,0.18)] hover:bg-zinc-100 hover:shadow-[0_6px_20px_rgba(255,255,255,0.26)]'
                              : `rounded-[6px] ${THEME_CLASSES.heroSilverButton}`
                        }`}
                      >
                        {heroButtonsTheme === 'glow-pills' ? (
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
                            heroButtonsTheme === 'glow-pills'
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
                          className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-400 ${
                            heroButtonsTheme === 'glow-pills'
                              ? 'hero-glow-pill hero-glow-pill--cyan rounded-full'
                              : heroButtonsTheme === 'status-badges'
                                ? 'rounded-[6px] bg-[#122416] text-[#34d399] border border-[#34d399]/30 hover:bg-[#183020] hover:border-[#34d399]/55 hover:text-[#4ade80] shadow-[0_4px_14px_rgba(16,185,129,0.15)]'
                                : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                          }`}
                        >
                          {heroButtonsTheme === 'glow-pills' ? (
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
                              heroButtonsTheme === 'glow-pills'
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
                        className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-300 ${
                          heroButtonsTheme === 'glow-pills'
                            ? 'hero-glow-pill hero-glow-pill--violet rounded-full'
                            : heroButtonsTheme === 'status-badges'
                              ? 'rounded-[6px] bg-[#1b152e] text-[#c084fc] border border-[#c084fc]/30 hover:bg-[#251b40] hover:border-[#c084fc]/55 hover:text-[#d8b4fe] shadow-[0_4px_14px_rgba(192,132,252,0.15)]'
                              : `rounded-[6px] ${THEME_CLASSES.studioHalftoneSilverButton}`
                        }`}
                      >
                        {heroButtonsTheme === 'glow-pills' ? (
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
                            heroButtonsTheme === 'glow-pills'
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
                            heroButtonsTheme === 'glow-pills'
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
                        className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-400 ${
                          heroButtonsTheme === 'glow-pills'
                            ? 'hero-glow-pill hero-glow-pill--rose rounded-full'
                            : heroButtonsTheme === 'status-badges'
                              ? 'rounded-[6px] bg-[#261318] text-[#f87171] border border-[#f87171]/30 hover:bg-[#331820] hover:border-[#f87171]/55 hover:text-[#fca5a5] shadow-[0_4px_14px_rgba(248,113,113,0.15)]'
                              : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                        }`}
                      >
                        {heroButtonsTheme === 'glow-pills' ? (
                          <span className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px] rounded-full bg-[#fda4af] flex items-center justify-center shrink-0">
                            <YouTubeLogo className="w-3 h-2" />
                          </span>
                        ) : (
                          <YouTubeLogo className="w-3.5 h-2.5 sm:w-4 sm:h-3 shrink-0" />
                        )}
                        <span
                          className={`font-display text-[12.5px] sm:text-[14.5px] tracking-tight ${
                            heroButtonsTheme === 'glow-pills'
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
                          className={`group inline-flex w-full sm:w-auto items-center justify-center gap-1.5 sm:gap-2.5 px-3 sm:px-6 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[48px] cursor-pointer transition-all duration-200 select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400 ${
                            heroButtonsTheme === 'glow-pills'
                              ? 'hero-glow-pill hero-glow-pill--blue rounded-full'
                              : heroButtonsTheme === 'status-badges'
                                ? 'rounded-[6px] bg-[#101c33] text-[#60a5fa] border border-[#60a5fa]/30 hover:bg-[#162747] hover:border-[#60a5fa]/55 hover:text-[#93c5fd] shadow-[0_4px_14px_rgba(96,165,250,0.15)]'
                                : `rounded-[6px] ${THEME_CLASSES.obsidianHalftoneSilverButton}`
                          }`}
                        >
                          {heroButtonsTheme === 'glow-pills' ? (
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
                              heroButtonsTheme === 'glow-pills'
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
                              heroButtonsTheme === 'glow-pills'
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
            </div>

            {/* Desktop Right Column: Smoked Glassmorphic Platform & YouTube Card */}
            <div className="hidden lg:flex lg:col-span-5">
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

                  <div className="grid grid-cols-2 gap-2.5 items-stretch">
                    {/* IN-HUNT Internship Hunt Tile */}
                    <button
                      type="button"
                      onClick={onOpenInternshipHunt}
                      className="group relative glass-tile p-3 flex flex-col justify-between gap-2 text-left cursor-pointer transition-all hover:border-white/25 hover:-translate-y-0.5"
                    >
                      {internshipCount > 0 && (
                        <>
                          <span
                            aria-hidden="true"
                            className="absolute -top-2 -right-2 z-20 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_2px_#0d0d11,0_2px_10px_rgba(239,68,68,0.65)] pointer-events-none"
                          >
                            {internshipCount}
                          </span>
                          <span className="sr-only"> ({internshipCount} open internships)</span>
                        </>
                      )}

                      <div className="space-y-1.5 w-full">
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-medium text-zinc-200">
                            <Briefcase className="w-3.5 h-3.5 text-zinc-300 shrink-0" aria-hidden="true" />
                            <span>Internships</span>
                          </span>
                          <ArrowUpRight
                            className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </div>
                        <span className="font-display text-[25px] font-black tracking-tight text-white block leading-none pt-0.5">
                          IN-HUNT
                        </span>
                        <span className="text-[11px] text-zinc-300 block leading-tight">
                          See open internships
                        </span>
                      </div>

                      <div className="pt-2 mt-0.5 border-t border-white/[0.08] w-full flex items-center justify-between gap-1 text-[10.5px] font-mono text-zinc-300 group-hover:text-white font-semibold">
                        <span>Explore Listings</span>
                        <ArrowRight
                          className="w-3 h-3 text-zinc-400 group-hover:text-white transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </button>

                    {/* College Space Access Tile with Aurora Border & Background Highlight */}
                    <button
                      type="button"
                      onClick={onOpenCollegeSpace}
                      className="group relative overflow-hidden rounded-[14px] p-3 flex flex-col justify-between gap-2 text-left cursor-pointer border border-white/25 hover:border-pink-300/60 ring-1 ring-inset ring-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_16px_34px_-14px_rgba(139,92,246,0.52)] transition-all hover:-translate-y-0.5"
                    >
                      <CspAuroraBackdrop
                        idPrefix="heroCardTileCsp"
                        watermarkClass="text-[48px] right-2.5 bottom-7 opacity-25"
                      />

                      <div className="relative z-10 space-y-1.5 w-full">
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold text-white/90">
                            <Compass className="w-3.5 h-3.5 text-blue-200 shrink-0" aria-hidden="true" />
                            <span>Free Hub</span>
                          </span>
                          <ArrowUpRight
                            className="w-3.5 h-3.5 text-white/80 group-hover:text-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </div>
                        <span className="font-display text-[19px] font-bold text-white block leading-tight tracking-tight drop-shadow-sm">
                          College Space
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-white/85 block leading-tight drop-shadow-sm">
                          CSP · Workspace
                        </span>
                      </div>

                      <div className="relative z-10 pt-2 mt-0.5 border-t border-white/[0.18] w-full flex items-center justify-between gap-1 text-[10.5px] font-mono text-white font-semibold drop-shadow-sm">
                        <span>Open Resource Hub</span>
                        <ArrowRight
                          className="w-3 h-3 text-white transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </div>
                </div>

                {/* Glassmorphic Quick Archive Trigger */}
                <button
                  type="button"
                  onClick={onOpenOtherVideos}
                  className="group relative z-10 btn-quick-green-pill w-full px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer min-h-[48px]"
                >
                  <div className="flex items-center gap-3 min-w-0 text-left">
                    <span className="w-7 h-7 rounded-full bg-zinc-200/90 text-[#09090B] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(255,255,255,0.18)]">
                      <ListVideo className="w-3.5 h-3.5" strokeWidth={2.4} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-[13.5px] font-semibold text-white block leading-tight">
                        Other Videos Archive ({OTHER_VIDEOS.length})
                      </span>
                      <span className="text-[10.5px] text-zinc-300/85 block truncate mt-0.5">
                        Titles, topics &amp; direct YouTube links
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight
                    className="w-4 h-4 text-zinc-300 group-hover:text-white shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Lifetime KPI Strip — Distinct Desktop Bento vs. Mobile Stacked Layouts */}
        <div className="mt-7 sm:mt-14 lg:mt-0 pt-6 sm:pt-9 lg:py-12 border-t border-white/[0.06]">
          {(() => {
            const renderKpiArt = (id: string) => {
              const map: Record<string, { src: string; alt: string; pos?: string }> = {
                'nsicgp-mentored': {
                  src: '/assets/aistudio/image_262f1b2b.png',
                  alt: 'Mentor guiding a group of students',
                  pos: 'object-center',
                },
                'nsicgp-admitted': {
                  src: '/assets/aistudio/image_56b1f967.png',
                  alt: 'Graduating student holding a degree scroll',
                  pos: 'object-top',
                },
                views: {
                  src: '/assets/aistudio/image_7f5294be.png',
                  alt: 'Gold achievement medal with star',
                  pos: 'object-center',
                },
                subs: {
                  src: '/assets/aistudio/image_a5d2bf59.png',
                  alt: 'Happy group of college students',
                  pos: 'object-top',
                },
              };
              const img = map[id] ?? map['nsicgp-mentored'];
              return (
                <img
                  src={img.src}
                  alt={img.alt}
                  loading="lazy"
                  decoding="async"
                  className={`w-full h-full object-cover ${img.pos ?? 'object-center'}`}
                />
              );
            };

            const mentorshipItems = HERO_HIGHLIGHTS.filter(
              (h) => h.id === 'nsicgp-mentored' || h.id === 'nsicgp-admitted'
            );
            const reachItems = HERO_HIGHLIGHTS.filter(
              (h) => h.id === 'views' || h.id === 'subs'
            );

            return (
              <>
                {/* MOBILE LAYOUT: Vertical mentorship rows + 2-column YouTube reach pair (all 4 immediately visible, zero sideways swipe) */}
                <div className="sm:hidden space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span className="font-medium text-zinc-300">Mentorship &amp; Reach</span>
                    <span className="font-mono">Verified Snapshot</span>
                  </div>

                  {mentorshipItems.map((item) => (
                    <div
                      key={item.id}
                      className="obsidian-card p-3.5 flex items-center gap-3.5"
                    >
                      <div className="w-[116px] aspect-[16/10] shrink-0 rounded-xl overflow-hidden border border-white/[0.1] bg-[#16171C]">
                        {renderKpiArt(item.id)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="font-mono text-[10px] text-zinc-400 block">
                          {item.unit}
                        </span>
                        <span className="font-display text-[30px] font-extrabold text-emerald-400 tabular-nums tracking-tight leading-none block">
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

                  <div className="grid grid-cols-2 gap-2.5">
                    {reachItems.map((item) => (
                      <div
                        key={item.id}
                        className="obsidian-card p-3 flex flex-col justify-between gap-2"
                      >
                        <div className="w-full aspect-[16/10] rounded-lg overflow-hidden border border-white/[0.1] bg-[#16171C]">
                          {renderKpiArt(item.id)}
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1">
                            <span className="font-display text-xl font-bold text-white tabular-nums tracking-tight leading-none">
                              {item.metric}
                            </span>
                            {item.id === 'subs' && (
                              <GreenUpArrowCircle className="w-4 h-4 shrink-0" />
                            )}
                          </div>
                          <h3 className="font-display text-xs font-semibold text-zinc-200 leading-snug">
                            {item.label}
                          </h3>
                          <span className="text-[10px] font-mono text-zinc-500 block">
                            {item.unit}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* DESKTOP / TABLET LAYOUT: Asymmetric 2-tier editorial Bento grid */}
                <div className="hidden sm:block space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    {mentorshipItems.map((item) => (
                      <div
                        key={item.id}
                        className="obsidian-card obsidian-card-interactive p-6 flex items-center justify-between gap-6"
                      >
                        <div className="w-[184px] xl:w-[216px] aspect-[16/10] shrink-0 rounded-2xl overflow-hidden border border-white/[0.1] bg-[#16171C] shadow-[0_14px_30px_-16px_rgba(0,0,0,0.8)]">
                          {renderKpiArt(item.id)}
                        </div>
                        <div className="min-w-0 flex-1 flex flex-col justify-center gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <HighlightIcon id={item.id} />
                            <span className="text-[11px] font-mono text-zinc-500">
                              {item.unit}
                            </span>
                          </div>
                          <span className="font-display text-4xl xl:text-[44px] font-extrabold text-emerald-400 tabular-nums tracking-tight leading-none">
                            {item.metric}
                          </span>
                          <h3 className="font-display text-base font-bold text-white leading-snug">
                            {item.label}
                          </h3>
                          <p className="text-[13px] text-zinc-400 leading-relaxed">
                            {item.sublabel}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {reachItems.map((item) => (
                      <div
                        key={item.id}
                        className="obsidian-card obsidian-card-interactive p-5 flex items-center justify-between gap-5"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                            <HighlightIcon id={item.id} />
                            <span>{item.unit}</span>
                          </div>
                          <div className="flex items-center gap-2 pt-0.5">
                            <span className="font-display text-3xl font-bold text-white tabular-nums tracking-tight leading-none">
                              {item.metric}
                            </span>
                            {item.id === 'subs' && (
                              <GreenUpArrowCircle className="w-6 h-6 shrink-0" />
                            )}
                          </div>
                          <h3 className="font-display text-sm font-semibold text-zinc-200 leading-snug">
                            {item.label}
                          </h3>
                          <p className="text-xs text-zinc-400 leading-relaxed">
                            {item.sublabel}
                          </p>
                        </div>
                        <div className="w-[144px] xl:w-[164px] aspect-[16/10] shrink-0 rounded-xl overflow-hidden border border-white/[0.1] bg-[#16171C] shadow-[0_12px_26px_-16px_rgba(0,0,0,0.8)]">
                          {renderKpiArt(item.id)}
                        </div>
                      </div>
                    ))}
                  </div>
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
