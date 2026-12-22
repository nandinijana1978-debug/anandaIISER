import { useEffect, useRef, useState } from 'react';
import { AnimatedCounter } from './AnimatedCounter';
import { useNsicgpConfig } from './NsicgpConfigProvider';

const sessionPriceAnimatedMap = new Map<string, number>();

interface AnimatedPriceCounterProps {
  className?: string;
  duration?: number;
  sessionKey?: string;
  enabled?: boolean;
  targetPrice?: number;
}

export function AnimatedPriceCounter({
  className = '',
  duration = 1800,
  sessionKey = 'nsicgp_price_139',
  enabled = true,
  targetPrice,
}: AnimatedPriceCounterProps) {
  const { config } = useNsicgpConfig();
  const endVal = targetPrice ?? config.priceInr;
  const targetLabel = `₹${endVal}`;
  const hasAnimatedForPrice = sessionPriceAnimatedMap.get(sessionKey) === endVal;
  const startVal = endVal < 299 ? 299 : endVal;

  const [displayPrice, setDisplayPrice] = useState(
    hasAnimatedForPrice || endVal >= 299 ? targetLabel : `₹${startVal}`
  );
  const elementRef = useRef<HTMLSpanElement>(null);
  const hasStartedRef = useRef(hasAnimatedForPrice);

  useEffect(() => {
    hasStartedRef.current = sessionPriceAnimatedMap.get(sessionKey) === endVal;

    if (sessionPriceAnimatedMap.get(sessionKey) === endVal || endVal >= 299) {
      sessionPriceAnimatedMap.set(sessionKey, endVal);
      setDisplayPrice(targetLabel);
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      sessionPriceAnimatedMap.set(sessionKey, endVal);
      setDisplayPrice(targetLabel);
      return;
    }

    if (!enabled) {
      setDisplayPrice(targetLabel);
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let rafId: number | null = null;
    let isCancelled = false;

    const runAnimation = () => {
      if (hasStartedRef.current || isCancelled) return;
      hasStartedRef.current = true;

      timeoutId = setTimeout(() => {
        if (isCancelled) return;
        const startTime = performance.now();

        const updatePrice = (currentTime: number) => {
          if (isCancelled) return;
          const elapsed = currentTime - startTime;
          const progress = Math.min(1, elapsed / duration);
          const easeProgress = 1 - Math.pow(1 - progress, 3);
          const currentVal = Math.round(startVal - (startVal - endVal) * easeProgress);

          if (progress < 1) {
            setDisplayPrice(`₹${currentVal}`);
            rafId = requestAnimationFrame(updatePrice);
          } else {
            sessionPriceAnimatedMap.set(sessionKey, endVal);
            setDisplayPrice(targetLabel);
          }
        };

        rafId = requestAnimationFrame(updatePrice);
      }, 100);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          entry.boundingClientRect.width > 0 &&
          entry.boundingClientRect.height > 0
        ) {
          runAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
      const rect = elementRef.current.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0
      ) {
        runAnimation();
        observer.disconnect();
      }
    }

    return () => {
      isCancelled = true;
      observer.disconnect();
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (sessionPriceAnimatedMap.get(sessionKey) !== endVal) {
        hasStartedRef.current = false;
      }
    };
  }, [duration, sessionKey, enabled, endVal, startVal, targetLabel]);

  return (
    <span ref={elementRef} className={`${className} text-[#fafafa]`}>
      {displayPrice}
    </span>
  );
}

interface PriceArtCardProps {
  compact?: boolean;
  size?: 'compact' | 'featured' | 'hero';
  duration?: number;
  priceSessionKey?: string;
  animateTrigger?: boolean;
}

/**
 * Pure CSS + SVG editorial price-as-artwork card.
 * Zero external raster assets — renders crisp at any DPI.
 */
export function PriceArtCard({
  compact = false,
  size,
  duration,
  priceSessionKey,
  animateTrigger,
}: PriceArtCardProps) {
  const { priceLabel } = useNsicgpConfig();
  const resolvedSize = size ?? (compact ? 'compact' : 'hero');
  const isCompactLike = resolvedSize !== 'hero';
  const filterId = isCompactLike ? `priceGrain-${resolvedSize}` : 'priceGrainHero';
  const waveGradId = isCompactLike ? `priceWave-${resolvedSize}` : 'priceWaveHero';
  const glowBlueId = isCompactLike ? `priceBlue-${resolvedSize}` : 'priceBlueHero';
  const glowPinkId = isCompactLike ? `pricePink-${resolvedSize}` : 'pricePinkHero';
  const glowOrangeId = isCompactLike ? `priceOrange-${resolvedSize}` : 'priceOrangeHero';

  const cardSizeClass =
    resolvedSize === 'featured'
      ? 'w-[204px] md:w-[252px] lg:w-[272px] aspect-[16/10] rounded-2xl'
      : resolvedSize === 'compact'
        ? 'w-[148px] aspect-[16/10] rounded-xl'
        : 'w-full aspect-[16/10]';

  const priceTextClass =
    resolvedSize === 'featured'
      ? 'text-[72px] md:text-[88px] lg:text-[94px] -translate-y-1.5'
      : resolvedSize === 'compact'
        ? 'text-[52px] -translate-y-1'
        : 'text-[clamp(6.4rem,16vw,10.6rem)] -translate-y-2 sm:-translate-y-3';

  return (
    <div
      className={`price-art-card select-none ${cardSizeClass}`}
      aria-label={`NSICGP Season 2 price card: ${priceLabel} one-time`}
    >
      {/* Monumental bold price artwork sitting behind the glowing aurora wave */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        aria-hidden="true"
      >
        <span
          className={`font-display font-black tracking-[-0.06em] leading-none tabular-nums ${priceTextClass}`}
        >
          <AnimatedPriceCounter
            duration={duration}
            sessionKey={priceSessionKey}
            enabled={animateTrigger}
          />
        </span>
      </div>

      {/* Rising SVG wave mesh + subtle noise grain */}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={glowBlueId} cx="36%" cy="62%" r="48%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={glowPinkId} cx="64%" cy="76%" r="52%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={glowOrangeId} cx="82%" cy="94%" r="42%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={waveGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.88" />
            <stop offset="38%" stopColor="#7c3aed" stopOpacity="0.88" />
            <stop offset="72%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.96" />
          </linearGradient>
          <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.09" />
            </feComponentTransfer>
          </filter>
        </defs>

        <path
          d="M-20 148 C 45 106, 98 112, 152 146 C 204 176, 260 116, 324 134 C 365 145, 392 126, 420 112 L420 265 L-20 265 Z"
          fill={`url(#${waveGradId})`}
          opacity="0.72"
          style={{ filter: 'blur(18px)' }}
        />
        <rect
          x="0"
          y="75"
          width="400"
          height="175"
          fill={`url(#${glowBlueId})`}
          style={{ mixBlendMode: 'screen' }}
        />
        <rect x="0" y="95" width="400" height="155" fill={`url(#${glowPinkId})`} />
        <rect x="0" y="120" width="400" height="130" fill={`url(#${glowOrangeId})`} />
        <path
          d="M-10 198 C 52 152, 110 218, 178 184 C 242 152, 294 206, 354 166 C 378 150, 396 156, 412 148 L412 260 L-10 260 Z"
          fill={`url(#${waveGradId})`}
          opacity="0.9"
          style={{ filter: 'blur(6px)' }}
        />
        <rect width="400" height="250" filter={`url(#${filterId})`} />
      </svg>

      {!compact && (
        <div className="absolute inset-x-0 bottom-0 px-5 py-4 flex items-end justify-between text-white/95">
          <span className="font-display text-sm font-bold tracking-tight drop-shadow">
            IATX Edge™
          </span>
          <span className="font-mono text-[11px] font-medium text-white/90 drop-shadow">
            NSICGP · 2027
          </span>
        </div>
      )}
    </div>
  );
}

const NSICGP_HERO_STATS = [
  {
    value: '35+',
    label: 'Students guided in Season 1 (2026)',
  },
  {
    value: '20+',
    label: 'Already studying across the 7 IISERs',
  },
  {
    value: '37',
    label: 'Verified cohort intake survey responses',
  },
];

/**
 * Wide dark-obsidian & rising aurora wave showcase card holding the 3 Season 1 track-record numbers.
 */
export function NsicgpStatsArtCard() {
  return (
    <div
      className="price-art-card w-full min-h-[245px] sm:aspect-[16/10] lg:aspect-[16/9] select-none flex flex-col justify-between"
      aria-label="NSICGP Season 1 outcomes: 35+ students guided, 20+ studying across the 7 IISERs, 37 verified cohort intake survey responses"
    >
      {/* Rising SVG wave mesh + subtle noise grain */}
      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="statsBlue" cx="32%" cy="66%" r="50%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.54" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="statsPink" cx="64%" cy="78%" r="52%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="statsCoral" cx="84%" cy="94%" r="44%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.96" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="statsWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.88" />
            <stop offset="38%" stopColor="#7c3aed" stopOpacity="0.88" />
            <stop offset="72%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.96" />
          </linearGradient>
          <filter id="statsGrainHero" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.09" />
            </feComponentTransfer>
          </filter>
        </defs>

        <path
          d="M-20 156 C 48 114, 102 122, 156 154 C 210 182, 266 126, 330 144 C 368 154, 394 136, 420 122 L420 265 L-20 265 Z"
          fill="url(#statsWave)"
          opacity="0.72"
          style={{ filter: 'blur(18px)' }}
        />
        <rect x="0" y="84" width="400" height="166" fill="url(#statsBlue)" style={{ mixBlendMode: 'screen' }} />
        <rect x="0" y="102" width="400" height="148" fill="url(#statsPink)" />
        <rect x="0" y="128" width="400" height="122" fill="url(#statsCoral)" />
        <path
          d="M-10 204 C 54 160, 114 222, 180 188 C 244 156, 296 210, 358 170 C 380 154, 398 160, 412 152 L412 260 L-10 260 Z"
          fill="url(#statsWave)"
          opacity="0.9"
          style={{ filter: 'blur(6px)' }}
        />
        <rect width="400" height="250" filter="url(#statsGrainHero)" />
      </svg>

      {/* Subtle readability scrim at top half so white captions stay crisp over the aurora glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b0b0d]/55 via-[#0b0b0d]/15 to-transparent"
      />

      {/* 3 Big Season 1 Track-Record Metrics */}
      <div className="relative z-10 flex-1 flex items-center px-3 sm:px-7 pt-6 sm:pt-8 pb-4">
        <div className="w-full grid grid-cols-3 divide-x divide-white/[0.16] text-center sm:text-left">
          {NSICGP_HERO_STATS.map((stat, idx) => (
            <div
              key={stat.value}
              className={
                idx === 0
                  ? 'px-2 sm:px-0 sm:pr-5'
                  : idx === 1
                    ? 'px-2 sm:px-5'
                    : 'px-2 sm:px-0 sm:pl-5'
              }
            >
              <p className="font-display font-black tracking-[-0.05em] text-[#fafafa] leading-none tabular-nums text-[clamp(2.2rem,8.5vw,4.6rem)] sm:text-[clamp(3rem,4.5vw,4.75rem)] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                <AnimatedCounter
                  valueStr={stat.value}
                  duration={1000}
                  sessionKey={`nsicgp_stat_${stat.value}`}
                />
              </p>
              <p className="mt-2 sm:mt-2.5 text-[11px] sm:text-[13px] font-medium text-white/95 leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom brand & season stamp */}
      <div className="relative z-10 px-5 py-3.5 sm:py-4 flex items-end justify-between text-white/95">
        <span className="font-display text-sm font-bold tracking-tight drop-shadow">
          IATX Edge™
        </span>
        <span className="font-mono text-[11px] font-medium text-white/90 drop-shadow">
          NSICGP · 2027
        </span>
      </div>
    </div>
  );
}

export type DeliverableShapeId = 'groups' | 'choice-pdf' | 'iiser-guides' | 'career-ml';

/**
 * Hand-crafted inline vector illustrations tailored to each specific NSICGP deliverable.
 * Keeps the dark matte lanyard card cohesive with crisp monochrome + blue/violet/coral highlights.
 */
export function DeliverableShape({ shape }: { shape: DeliverableShapeId }) {
  const uid = `dv-${shape}`;

  return (
    <svg
      viewBox="0 0 180 144"
      className="w-[164px] h-[132px] mx-auto transition-transform duration-300 ease-out group-hover:scale-[1.04]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-accent`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="52%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
        <linearGradient id={`${uid}-warm`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="55%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#fb923c" />
        </linearGradient>
        <linearGradient id={`${uid}-card`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#26262b" />
          <stop offset="100%" stopColor="#16161a" />
        </linearGradient>
      </defs>

      {/* 1. Telegram & Discord Separate Group Access */}
      {shape === 'groups' && (
        <g>
          {/* Back Discord-style server card */}
          <rect
            x="22"
            y="24"
            width="86"
            height="68"
            rx="12"
            fill={`url(#${uid}-card)`}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
          <rect x="34" y="37" width="12" height="12" rx="4" fill="#6366f1" />
          <text x="52" y="47" fill="#e4e4e7" fontSize="9.5" fontWeight="700" fontFamily="monospace">
            #discord
          </text>
          <rect x="34" y="57" width="52" height="5" rx="2.5" fill="rgba(255,255,255,0.16)" />
          <rect x="34" y="67" width="38" height="5" rx="2.5" fill="rgba(255,255,255,0.1)" />
          <circle cx="94" cy="70" r="3" fill="#a78bfa" />

          {/* Front Telegram-style channel card */}
          <rect
            x="66"
            y="54"
            width="92"
            height="68"
            rx="12"
            fill="#19191f"
            stroke={`url(#${uid}-accent)`}
            strokeWidth="1.5"
          />
          <circle cx="84" cy="74" r="9" fill={`url(#${uid}-accent)`} />
          <path
            d="M80 74.5 L87.5 70.8 L86 78 L83.4 75.8 Z"
            fill="#09090b"
          />
          <text x="99" y="77" fill="#ffffff" fontSize="9.5" fontWeight="700" fontFamily="monospace">
            telegram
          </text>
          <rect x="78" y="92" width="66" height="5.5" rx="2.75" fill="rgba(255,255,255,0.22)" />
          <rect x="78" y="103" width="46" height="5.5" rx="2.75" fill="rgba(255,255,255,0.12)" />

          {/* Subtle connector dot */}
          <path
            d="M110 28 C126 28, 134 36, 134 50"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <circle cx="110" cy="28" r="2.8" fill="#60a5fa" />
        </g>
      )}

      {/* 2. Choice Filling PDF (Ranked Preference Order Sheet) */}
      {shape === 'choice-pdf' && (
        <g>
          {/* Back sheet shadow */}
          <rect
            x="44"
            y="14"
            width="86"
            height="112"
            rx="10"
            fill="#121216"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
            transform="rotate(-5 87 70)"
          />
          {/* Main PDF sheet */}
          <rect
            x="49"
            y="16"
            width="88"
            height="112"
            rx="10"
            fill={`url(#${uid}-card)`}
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1.25"
          />
          {/* Corner badge */}
          <rect x="60" y="27" width="28" height="12" rx="4" fill={`url(#${uid}-warm)`} />
          <text x="74" y="36" textAnchor="middle" fill="#09090b" fontSize="7.5" fontWeight="800" fontFamily="monospace">
            PDF
          </text>
          <rect x="94" y="30" width="31" height="5" rx="2.5" fill="rgba(255,255,255,0.2)" />

          {/* Ranked row #1 */}
          <rect x="60" y="50" width="66" height="18" rx="5" fill="rgba(167,139,250,0.14)" stroke={`url(#${uid}-accent)`} strokeWidth="1" />
          <circle cx="70" cy="59" r="5" fill={`url(#${uid}-accent)`} />
          <text x="70" y="62" textAnchor="middle" fill="#09090b" fontSize="7" fontWeight="800">1</text>
          <rect x="80" y="56.5" width="38" height="5" rx="2.5" fill="#fafafa" opacity="0.88" />

          {/* Ranked row #2 */}
          <rect x="60" y="74" width="66" height="18" rx="5" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
          <circle cx="70" cy="83" r="5" fill="rgba(255,255,255,0.18)" />
          <text x="70" y="86" textAnchor="middle" fill="#fafafa" fontSize="7" fontWeight="700">2</text>
          <rect x="80" y="80.5" width="33" height="5" rx="2.5" fill="rgba(255,255,255,0.42)" />

          {/* Ranked row #3 */}
          <rect x="60" y="98" width="66" height="18" rx="5" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <circle cx="70" cy="107" r="5" fill="rgba(255,255,255,0.12)" />
          <text x="70" y="110" textAnchor="middle" fill="#d4d4d8" fontSize="7" fontWeight="700">3</text>
          <rect x="80" y="104.5" width="28" height="5" rx="2.5" fill="rgba(255,255,255,0.28)" />
        </g>
      )}

      {/* 3. Counselling Resources & IISER Guidance Materials */}
      {shape === 'iiser-guides' && (
        <g>
          {/* Open folder / stacked handbook */}
          <rect
            x="28"
            y="32"
            width="124"
            height="86"
            rx="12"
            fill={`url(#${uid}-card)`}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.25"
          />
          {/* Top folder tab */}
          <path
            d="M28 44 C28 37.4 33.4 32 40 32 L68 32 L76 42 L140 42 C146.6 42 152 47.4 152 54 L28 54 Z"
            fill="rgba(255,255,255,0.06)"
          />
          {/* Center spine divider */}
          <line x1="90" y1="46" x2="90" y2="108" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />

          {/* Left checklist */}
          <circle cx="46" cy="60" r="4" fill={`url(#${uid}-accent)`} />
          <rect x="55" y="57.5" width="26" height="5" rx="2.5" fill="rgba(255,255,255,0.75)" />
          <circle cx="46" cy="76" r="4" fill="rgba(255,255,255,0.16)" />
          <rect x="55" y="73.5" width="23" height="5" rx="2.5" fill="rgba(255,255,255,0.45)" />
          <circle cx="46" cy="92" r="4" fill="rgba(255,255,255,0.16)" />
          <rect x="55" y="89.5" width="20" height="5" rx="2.5" fill="rgba(255,255,255,0.3)" />

          {/* Right compass / 7 IISERs mark */}
          <circle cx="121" cy="75" r="21" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" strokeDasharray="3 3" />
          <circle cx="121" cy="75" r="14" fill="rgba(99,102,241,0.14)" stroke={`url(#${uid}-warm)`} strokeWidth="1.3" />
          <polygon points="121,62 125.5,75 121,88 116.5,75" fill={`url(#${uid}-warm)`} />
          <circle cx="121" cy="75" r="2.6" fill="#09090b" />
          <text x="121" y="108" textAnchor="middle" fill="rgba(255,255,255,0.62)" fontSize="7.5" fontWeight="700" fontFamily="monospace">
            7 IISERs
          </text>
        </g>
      )}

      {/* 4. Post-IISER Career Guidance + Free ML Group Access */}
      {shape === 'career-ml' && (
        <g>
          {/* Subtle grid backdrop */}
          <rect
            x="24"
            y="22"
            width="132"
            height="100"
            rx="12"
            fill={`url(#${uid}-card)`}
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.2"
          />
          <line x1="24" y1="55" x2="156" y2="55" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          <line x1="24" y1="88" x2="156" y2="88" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          <line x1="68" y1="22" x2="68" y2="122" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          <line x1="112" y1="22" x2="112" y2="122" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

          {/* ML network / career trajectory edges */}
          <line x1="48" y1="94" x2="78" y2="66" stroke="rgba(255,255,255,0.28)" strokeWidth="1.4" />
          <line x1="48" y1="94" x2="88" y2="96" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
          <line x1="78" y1="66" x2="112" y2="74" stroke={`url(#${uid}-accent)`} strokeWidth="1.6" />
          <line x1="88" y1="96" x2="112" y2="74" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
          <line x1="78" y1="66" x2="130" y2="42" stroke={`url(#${uid}-warm)`} strokeWidth="1.8" />
          <line x1="112" y1="74" x2="130" y2="42" stroke={`url(#${uid}-warm)`} strokeWidth="1.6" />

          {/* Nodes */}
          <circle cx="48" cy="94" r="6" fill="#27272a" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          <circle cx="88" cy="96" r="5" fill="#27272a" stroke="rgba(255,255,255,0.35)" strokeWidth="1.3" />
          <circle cx="78" cy="66" r="7" fill={`url(#${uid}-accent)`} />
          <circle cx="112" cy="74" r="6.5" fill="#18181b" stroke="#f472b6" strokeWidth="1.6" />
          <circle cx="130" cy="42" r="8.5" fill={`url(#${uid}-warm)`} />

          {/* Tiny ML label */}
          <rect x="34" y="32" width="38" height="14" rx="4" fill="rgba(255,255,255,0.08)" />
          <text x="53" y="42" textAnchor="middle" fill="#fafafa" fontSize="8" fontWeight="700" fontFamily="monospace">
            ML + AI
          </text>
        </g>
      )}
    </svg>
  );
}
