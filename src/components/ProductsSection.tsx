import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Calculator } from 'lucide-react';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { loadActiveNotices, type NoticeRecord } from '../services/sparkAdmin';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';
import { useNsicgpConfig } from './NsicgpConfigProvider';

interface ProductsSectionProps {
  onNavigatePage: (page: PageId) => void;
}

/**
 * 1. NSICGP Card Art — inspired by dark canvas + monumental cropped type rising from an aurora wave.
 */
function NsicgpCardArt() {
  return (
    <div className="relative w-full aspect-[16/10] rounded-[18px] overflow-hidden bg-[#0e0e11] border border-white/[0.12] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.92)]">
      {/* Monumental cropped IISER typography */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
      >
        <span className="font-display font-black tracking-[-0.06em] text-[#fafafa] text-[clamp(4.2rem,7.8vw,6rem)] leading-none -translate-y-2 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-3 group-hover:scale-[1.03]">
          IISER
        </span>
      </div>

      {/* Luminous blue -> violet -> magenta -> coral rising mist */}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="prodNsicgpBlue" cx="32%" cy="66%" r="50%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodNsicgpPink" cx="62%" cy="80%" r="52%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodNsicgpCoral" cx="84%" cy="94%" r="42%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.96" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="prodNsicgpWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.9" />
            <stop offset="38%" stopColor="#8b5cf6" stopOpacity="0.9" />
            <stop offset="72%" stopColor="#ec4899" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.98" />
          </linearGradient>
        </defs>

        <path
          d="M-20 156 C 48 112, 102 124, 158 156 C 212 186, 270 120, 332 140 C 370 152, 394 134, 420 122 L420 265 L-20 265 Z"
          fill="url(#prodNsicgpWave)"
          opacity="0.72"
          style={{ filter: 'blur(16px)' }}
        />
        <rect x="0" y="78" width="400" height="172" fill="url(#prodNsicgpBlue)" style={{ mixBlendMode: 'screen' }} />
        <rect x="0" y="96" width="400" height="154" fill="url(#prodNsicgpPink)" />
        <rect x="0" y="122" width="400" height="128" fill="url(#prodNsicgpCoral)" />
        <path
          d="M-10 202 C 54 156, 114 220, 180 186 C 244 152, 298 208, 358 168 C 380 154, 398 158, 412 150 L412 260 L-10 260 Z"
          fill="url(#prodNsicgpWave)"
          opacity="0.92"
          style={{ filter: 'blur(5px)' }}
        />
      </svg>

      {/* Bottom micro mark */}
      <div className="relative z-10 h-full p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-white/80">
          <span className="font-mono text-[11px] font-medium">NSICGP</span>
          <ArrowUpRight
            className="w-4 h-4 text-white/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </div>
        <div className="flex items-end justify-between text-white drop-shadow">
          <span className="font-display text-xs font-bold tracking-tight">Season 2 · 2027</span>
          <span className="font-mono text-[11px] font-semibold">7 IISERs</span>
        </div>
      </div>
    </div>
  );
}

/**
 * 2. Subscriptions Card Art — cohesive dark obsidian poster card with bold ₹99 typography bridged by a glowing pass ribbon.
 */
function SubscriptionsCardArt({ priceInr, priceLabel }: { priceInr: number; priceLabel: string }) {
  return (
    <div className="relative w-full aspect-[16/10] rounded-[18px] overflow-hidden bg-[#0f0f13] border border-white/[0.12] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.92)]">
      {/* Subtle ambient glow behind the centerpiece */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(60% 60% at 50% 54%, rgba(139, 92, 246, 0.24) 0%, rgba(236, 72, 153, 0.12) 45%, transparent 74%)',
        }}
      />

      {/* Monumental dark-canvas typography + sculpted glowing pass ribbon (Row 2 Col 3 reference) */}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="prodSubRibbonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="36%" stopColor="#8b5cf6" />
            <stop offset="72%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#fb923c" />
          </linearGradient>
          <linearGradient id="prodSubStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#f9a8d4" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#fdba74" stopOpacity="0.9" />
          </linearGradient>
        </defs>

        {/* Horizontal slim ribbon rule behind center emblem */}
        <rect x="0" y="123" width="400" height="4" fill="url(#prodSubRibbonGrad)" opacity="0.28" />

        {/* Giant clean off-white display numeral split cleanly around center emblem */}
        <text
          x="18"
          y="163"
          fill="#fafafa"
          fontSize="118"
          fontWeight="900"
          letterSpacing="-6"
          fontFamily="Bricolage Grotesque, system-ui, sans-serif"
          className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-1"
        >
          ₹
        </text>
        <text
          x="382"
          y="163"
          textAnchor="end"
          fill="#fafafa"
          fontSize="118"
          fontWeight="900"
          letterSpacing="-6"
          fontFamily="Bricolage Grotesque, system-ui, sans-serif"
          className="transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
        >
          {priceInr}
        </text>

        {/* Center overlapping rounded gradient pass glyph */}
        <g
          transform="translate(172, 125) rotate(-8)"
          className="origin-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-0 group-hover:scale-105"
        >
          <rect
            x="-48"
            y="-33"
            width="96"
            height="66"
            rx="16"
            fill="url(#prodSubRibbonGrad)"
            stroke="url(#prodSubStroke)"
            strokeWidth="1.5"
          />
          <line x1="-30" y1="-8" x2="26" y2="-8" stroke="#09090b" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
          <line x1="-30" y1="8" x2="10" y2="8" stroke="#09090b" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
          <circle cx="26" cy="10" r="8" fill="#fafafa" fillOpacity="0.92" />
        </g>
      </svg>

      {/* Clean corner labels matching sibling dark cards */}
      <div className="relative z-10 h-full p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-white/80">
          <span className="font-mono text-[11px] font-medium">Overview</span>
          <ArrowUpRight
            className="w-4 h-4 text-white/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </div>
        <div className="flex items-end justify-between text-white">
          <span className="font-display text-xs font-bold tracking-tight text-zinc-200">
            Free vs. Paid Guide
          </span>
          <span className="font-mono text-[11px] font-semibold text-white">
            ₹0 · {priceLabel}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * 3. Institutes Directory Card Art — inspired by dark matte edge bleeding into bold diagonal aurora + crisp left headline.
 */
function InstitutesCardArt() {
  return (
    <div className="relative w-full aspect-[16/10] rounded-[18px] overflow-hidden bg-[#101014] border border-white/[0.12] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.92)]">
      {/* Right-side sweeping aurora bloom */}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="prodInstBlue" cx="82%" cy="18%" r="58%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodInstPink" cx="76%" cy="68%" r="56%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.96" />
            <stop offset="55%" stopColor="#a855f7" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodInstCoral" cx="92%" cy="94%" r="48%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="250" fill="url(#prodInstBlue)" />
        <rect width="400" height="250" fill="url(#prodInstPink)" />
        <rect width="400" height="250" fill="url(#prodInstCoral)" />
      </svg>

      {/* Left-aligned editorial display copy */}
      <div className="relative z-10 h-full p-5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="font-display font-bold text-white leading-[1.03] tracking-[-0.03em] text-[22px] sm:text-[23px] max-w-[11ch] drop-shadow-sm">
            12 Premier Campuses
          </div>
          <ArrowUpRight
            className="w-4 h-4 text-white/90 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </div>

        <div className="flex items-end justify-between text-white">
          <span className="font-mono text-[10.5px] text-white/85">
            IISER · IISc · IIT
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight leading-none drop-shadow">
            Free
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * 4. College Space Card Art — inspired by full-bleed luminous aurora backdrop with crisp sculpted center emblem.
 */
function CollegeSpaceCardArt() {
  return (
    <div className="relative w-full aspect-[16/10] rounded-[18px] overflow-hidden bg-[#1b1433] border border-white/[0.15] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.92)]">
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="prodCsBg1" cx="18%" cy="18%" r="65%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="60%" stopColor="#6366f1" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodCsBg2" cx="62%" cy="56%" r="68%">
            <stop offset="0%" stopColor="#ec4899" />
            <stop offset="55%" stopColor="#d946ef" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#d946ef" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodCsBg3" cx="50%" cy="108%" r="72%">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="52%" stopColor="#f97316" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="prodCsBloom" cx="50%" cy="46%" r="36%">
            <stop offset="0%" stopColor="#fff7fb" stopOpacity="0.98" />
            <stop offset="58%" stopColor="#f9a8d4" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0.2" />
          </radialGradient>
        </defs>

        <rect width="400" height="250" fill="#2563eb" />
        <rect width="400" height="250" fill="url(#prodCsBg1)" />
        <rect width="400" height="250" fill="url(#prodCsBg2)" />
        <rect width="400" height="250" fill="url(#prodCsBg3)" />

        {/* Soft sculpted 8-petal star emblem reminiscent of reference bottom-right card */}
        <g
          transform="translate(200, 114)"
          className="origin-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-12 group-hover:scale-105"
        >
          <circle cx="0" cy="-24" r="24" fill="url(#prodCsBloom)" />
          <circle cx="17" cy="-17" r="24" fill="url(#prodCsBloom)" />
          <circle cx="24" cy="0" r="24" fill="url(#prodCsBloom)" />
          <circle cx="17" cy="17" r="24" fill="url(#prodCsBloom)" />
          <circle cx="0" cy="24" r="24" fill="url(#prodCsBloom)" />
          <circle cx="-17" cy="17" r="24" fill="url(#prodCsBloom)" />
          <circle cx="-24" cy="0" r="24" fill="url(#prodCsBloom)" />
          <circle cx="-17" cy="-17" r="24" fill="url(#prodCsBloom)" />
          {/* Crisp cutout numeral 10 */}
          <text
            x="0"
            y="14"
            textAnchor="middle"
            fill="#a21caf"
            fontSize="40"
            fontWeight="900"
            fontFamily="Bricolage Grotesque, system-ui, sans-serif"
          >
            10
          </text>
        </g>
      </svg>

      <div className="relative z-10 h-full p-4 flex flex-col justify-between">
        <div className="flex items-center justify-between text-white/90">
          <span className="font-mono text-[11px] font-medium">10 Degrees</span>
          <ArrowUpRight
            className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden="true"
          />
        </div>
        <div className="flex items-end justify-between text-white drop-shadow">
          <span className="font-display text-xs font-bold tracking-tight">CGPA · Tools</span>
          <span className="font-display text-lg font-extrabold tracking-tight leading-none">
            Free
          </span>
        </div>
      </div>
    </div>
  );
}

interface ProductShowcaseItem {
  id: string;
  page: PageId;
  title: string;
  subtitle: string;
  meta: string;
  art: React.ReactNode;
}

export function ProductsSection({ onNavigatePage }: ProductsSectionProps) {
  const { config, priceLabel } = useNsicgpConfig();
  const [notices, setNotices] = useState<NoticeRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const active = await loadActiveNotices();
        if (!cancelled) {
          setNotices(active);
        }
      } catch {
        // Keep fallback ribbon notice silently if Firestore is temporarily unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const baseTitles =
    notices.length > 0
      ? notices
          .map((n) => ({ id: n.id, text: n.title.trim() }))
          .filter((item) => item.text.length > 0)
      : [
          {
            id: 'notice-board-default',
            text: 'Notice Board · Latest IISER, IAT & NEST announcements',
          },
        ];

  const repeatPerTrack = Math.max(1, Math.ceil(8 / baseTitles.length));
  const singleTrackItems = Array.from({ length: repeatPerTrack }, (_, cycleIdx) =>
    baseTitles.map((item) => ({
      key: `${cycleIdx}-${item.id}`,
      text: item.text,
    }))
  ).flat();

  const trackSpeedClass =
    singleTrackItems.length > 14
      ? 'notice-ribbon-track--long'
      : singleTrackItems.length > 9
        ? 'notice-ribbon-track--medium'
        : '';

  const items: ProductShowcaseItem[] = [
    {
      id: 'nsicgp',
      page: 'counselling',
      title: 'Counselling & NSICGP Guide',
      subtitle:
        `Free IAT & NEST checklists included, plus NSICGP — Season 2 advance booking is open at ${priceLabel}. Counselling begins 7 June 2027.`,
      meta: 'Free & Paid Guide',
      art: <NsicgpCardArt />,
    },
    {
      id: 'subscription',
      page: 'subscription',
      title: 'Free vs. Paid Guide',
      subtitle:
        'See clearly what is 100% free across IATX Edge™ vs. what is inside the paid NSICGP counselling guide.',
      meta: 'Compare Offerings',
      art: <SubscriptionsCardArt priceInr={config.priceInr} priceLabel={priceLabel} />,
    },
    {
      id: 'institutes',
      page: 'institutes',
      title: 'Institutes Directory',
      subtitle:
        'Free campus explorer — all 7 IISERs, IISc Bangalore, CMI, IACS Kolkata, IIT Madras & IIT Guwahati.',
      meta: 'Free Directory',
      art: <InstitutesCardArt />,
    },
    {
      id: 'college-space',
      page: 'college-space',
      title: 'College Space',
      subtitle:
        '100% free for all 10 degrees — curated practice sites, roadmaps, lab tools, job boards & CGPA calculator.',
      meta: 'Open Free Hub',
      art: <CollegeSpaceCardArt />,
    },
  ];

  return (
    <>
      <div
        aria-label="Latest Notice Board Updates"
        className="notice-ribbon-marquee w-full h-[38px] sm:h-[42px] bg-[#FFFFFF] text-[#000000] rounded-none overflow-hidden border-y border-black select-none"
      >
        <div className={`notice-ribbon-track h-full ${trackSpeedClass}`}>
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1}
              className="flex h-full shrink-0 items-stretch"
            >
              {singleTrackItems.map((item) => (
                <button
                  key={`${dupIndex}-${item.key}`}
                  type="button"
                  tabIndex={dupIndex === 1 ? -1 : 0}
                  onClick={() => onNavigatePage('notice-board')}
                  className="flex-none shrink-0 min-w-[240px] sm:min-w-[280px] h-full px-5 rounded-none border-r border-black bg-[#FFFFFF] text-[#000000] hover:bg-zinc-100 inline-flex items-center justify-center whitespace-nowrap font-sans text-xs sm:text-[13px] font-semibold tracking-tight cursor-pointer transition-colors"
                >
                  {item.text}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section
        id="products"
        className="py-14 sm:py-18 bg-[#09090B] border-b border-white/[0.06]"
      >
      <div className={THEME_CLASSES.container}>
        {/* Highlighted Section: Plan your 2027 admission */}
        <div className="mb-10 sm:mb-12">
          <div className="rounded-[32px] p-[9px] bg-[#E5E6E8] border border-[#D4D6DA] shadow-[inset_0_2px_4px_rgba(255,255,255,0.85),0_22px_50px_-20px_rgba(0,0,0,0.55)]">
            <div className="relative rounded-[24px] p-5 sm:p-7 bg-white border border-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_14px_rgba(0,0,0,0.06)]">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6">
                <div className="space-y-1.5 max-w-2xl">
                  <span className="font-sans text-[13px] sm:text-[14px] font-semibold tracking-[-0.01em] text-[#A2A5AC] block">
                    Plan your 2027 admission
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#222326] tracking-[-0.03em] flex items-center gap-2.5 flex-wrap">
                    <span>Know your target marks</span>
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-gradient-to-br from-[#F0ECFB] via-[#E8EDF9] to-[#DCE4F4] border-2 border-white shadow-[0_6px_14px_-4px_rgba(0,0,0,0.22)] rotate-6 shrink-0"
                    >
                      <Calculator className="w-4 h-4 text-[#222326]" strokeWidth={2.2} />
                    </span>
                  </h3>
                  <p className="text-sm sm:text-[15px] font-medium text-[#8E929B] leading-relaxed">
                    Pick any IISER programme and your category to see the target marks, or enter your test marks to estimate your standing across all 13 programmes.
                  </p>
                </div>

                <div className="shrink-0 pt-4 border-t border-[#ECEEF1] md:pt-0 md:border-t-0">
                  <button
                    type="button"
                    onClick={() => onNavigatePage('rank-predictor')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#141416] hover:bg-black text-white font-display text-sm font-bold tracking-tight shadow-[0_10px_22px_-10px_rgba(0,0,0,0.5)] transition-all cursor-pointer group/btn"
                  >
                    <Calculator className="w-4 h-4 text-zinc-200" aria-hidden="true" />
                    <span>Open Rank Predictor</span>
                    <ArrowRight className="w-4 h-4 text-zinc-400 group-hover/btn:text-white group-hover/btn:translate-x-0.5 transition-all" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Reveal variant="editorial">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8 sm:mb-10">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] text-white">
                Explore {BRAND_INFO.platformName}
                {BRAND_INFO.trademark} Tools &amp; Programs
              </h2>
              <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed">
                Everything built on{' '}
                <span className="text-zinc-200 font-medium">
                  {BRAND_INFO.platformName}
                  {BRAND_INFO.trademark}
                </span>{' '}
                to guide students from IAT/NEST exam counselling to college graduation — by{' '}
                {BRAND_INFO.byline.replace(/^by\s+/i, '')}.
              </p>
            </div>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-start">
          {items.map((item, idx) => (
            <Reveal key={item.id} delay={idx * 60} variant="scale" className="h-full">
              <button
                type="button"
                onClick={() => onNavigatePage(item.page)}
                className="group w-full h-full flex flex-col text-left cursor-pointer rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1"
              >
                {item.art}

                <div className="mt-4 px-0.5 flex flex-col gap-1.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[17.5px] font-bold text-white tracking-tight leading-snug group-hover:text-zinc-100">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-[13px] text-zinc-400 leading-relaxed">
                    {item.subtitle}
                  </p>
                  <span className="mt-auto pt-1.5 inline-flex items-center gap-1 text-xs font-mono font-medium text-zinc-300 group-hover:text-white transition-colors">
                    <span>{item.meta}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
    </>
  );
}
