import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Calculator, LockOpen, Sparkles, X } from 'lucide-react';
import {
  type PeakCounsellingConfig,
  type PeakPerkItem,
  resolvePerkAssetUrl,
} from '../services/peakCounselling';
import type { PageId } from '../data/iatxPortalData';
import { publicAsset } from '../data/channelData';

const UNLOCKED_BANNER_SRC = publicAsset(
  'assets/aistudio/Cheerful_Unlocked_Padlock_Sticker__1__b2199c4a.png'
);
const RANK_PREDICTOR_THUMB_SRC = publicAsset(
  'assets/aistudio/Rank_Predictor_Achievement_Analytics__1__f35e37d8.png'
);

interface PeakEnrollModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigatePage: (page: PageId) => void;
  config: PeakCounsellingConfig;
  resolvedPrice: string;
}

export function PeakEnrollModal({
  isOpen,
  onClose,
  onNavigatePage,
  config,
  resolvedPrice,
}: PeakEnrollModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [unlockedImgError, setUnlockedImgError] = useState(false);
  const [rankImgError, setRankImgError] = useState(false);

  const enrollConfig = config.enrollPopup;
  const perks = (enrollConfig.perks || [])
    .filter((p) => p.visible !== false)
    .sort((a, b) => a.order - b.order);

  const staggerDelay = enrollConfig.staggerDelayMs || 250;
  const blurClass =
    enrollConfig.blurStrength === 'sm'
      ? 'backdrop-blur-sm'
      : enrollConfig.blurStrength === 'lg'
        ? 'backdrop-blur-lg'
        : enrollConfig.blurStrength === 'xl'
          ? 'backdrop-blur-xl'
          : 'backdrop-blur-md';

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      // Tab trap
      if (e.key === 'Tab' && modalRef.current) {
        const focusable = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    // Initial focus on enroll button
    const timer = setTimeout(() => {
      const primaryBtn = modalRef.current?.querySelector<HTMLElement>('#peak-enroll-primary-btn');
      primaryBtn?.focus();
    }, 50);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleEnrollClick = () => {
    onClose();
    onNavigatePage('subscription');
  };

  const handleRankPredictorClick = () => {
    onClose();
    onNavigatePage('rank-predictor');
  };

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="peak-enroll-title"
      className={`fixed inset-0 z-50 overflow-y-auto bg-black/75 ${blurClass} p-4 sm:p-6 lg:p-8 flex flex-col items-center justify-between min-h-screen animate-in fade-in duration-200 select-none`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Top Floating Header & Close Button */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 pt-1 sm:pt-3 pb-2 sm:pb-3">
        <div className="flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] sm:text-xs font-semibold backdrop-blur-md shadow-sm">
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Complete IISER Counselling Guidance · {resolvedPrice}</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-md shadow-lg shrink-0"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      {/* Main Content: Unlocked Banner + Heading + Staggered Perk Cards + Rank Predictor Box */}
      <div className="w-full max-w-5xl my-auto py-1 sm:py-3 space-y-3 sm:space-y-6 flex flex-col items-center">
        {/* Heading paired with Green Unlocked Padlock Banner */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-5 text-center sm:text-left max-w-3xl px-2">
          <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center">
            {!unlockedImgError ? (
              <img
                src={UNLOCKED_BANNER_SRC}
                alt="Unlocked NSICGP counselling access sticker"
                referrerPolicy="no-referrer"
                onError={() => setUnlockedImgError(true)}
                className="w-full h-full object-contain drop-shadow-[0_12px_26px_rgba(34,197,94,0.35)]"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
                <LockOpen className="w-10 h-10" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="space-y-1 sm:space-y-2 max-w-xl">
            <h2
              id="peak-enroll-title"
              className="font-display text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] [text-wrap:balance]"
            >
              {enrollConfig.heading || 'Join NSICGP Live Counselling'}
            </h2>
            <p className="text-xs sm:text-[15px] text-zinc-300 drop-shadow leading-snug sm:leading-relaxed">
              {enrollConfig.subheading ||
                'Get personalized choice-filling orders, verified documents review, and private community access across all admission rounds.'}
            </p>
          </div>
        </div>

        {/* Floating Perk Cards */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-4 pt-1">
          {perks.map((perk: PeakPerkItem, idx: number) => {
            const assetUrl = resolvePerkAssetUrl(perk.imagePath);
            const animDelayMs = idx * staggerDelay;
            const isPreferenceOrderPerk =
              perk.id === 'perk-choice-pdf' || /preference\s*order/i.test(perk.title);

            return (
              <div
                key={perk.id}
                style={{
                  animationDelay: `${animDelayMs}ms`,
                  animationFillMode: 'both',
                }}
                className="group relative flex flex-row sm:flex-col items-center sm:items-stretch sm:justify-between gap-3 sm:gap-0 rounded-xl sm:rounded-2xl bg-[#0e0e13]/85 hover:bg-[#13131a]/95 border border-white/15 hover:border-emerald-400/40 p-2.5 sm:p-4 text-left transition-all duration-300 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.9)] hover:-translate-y-1 hover:shadow-[0_20px_40px_-16px_rgba(16,185,129,0.25)] animate-in fade-in slide-in-from-bottom-4 duration-300 backdrop-blur-xl"
              >
                {/* Floating sticker/image thumbnail */}
                <div className="w-12 h-12 shrink-0 sm:w-full sm:h-auto sm:aspect-[4/3] rounded-lg sm:rounded-xl overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center p-1 sm:p-2 sm:mb-3">
                  {assetUrl ? (
                    <img
                      src={assetUrl}
                      alt={perk.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-emerald-400" />
                  )}
                </div>

                {/* Perk Text */}
                <div className="space-y-0.5 sm:space-y-1 flex-1 min-w-0 flex flex-col justify-center sm:justify-end">
                  <div className="flex items-center gap-1.5 font-mono text-[9.5px] sm:text-[10.5px] font-semibold text-emerald-400 uppercase tracking-wider leading-none sm:leading-normal">
                    <span>Perk 0{idx + 1}</span>
                  </div>
                  <h3 className="font-display text-[13.5px] sm:text-base font-bold text-white leading-tight sm:leading-snug truncate sm:whitespace-normal">
                    {perk.title}
                  </h3>
                  {isPreferenceOrderPerk && (
                    <div className="pt-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-[#1a38ff] text-white text-[10px] font-mono font-bold uppercase tracking-wider shadow-[0_2px_10px_rgba(26,56,255,0.4)]">
                        College Decider
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] sm:text-[12.5px] text-zinc-300/85 leading-snug sm:leading-relaxed sm:pt-0.5 line-clamp-2 sm:line-clamp-3">
                    {perk.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Free IAT-27 Rank Predictor Companion Box */}
        <button
          type="button"
          onClick={handleRankPredictorClick}
          className="group w-full max-w-2xl rounded-xl sm:rounded-2xl bg-[#11131a]/90 hover:bg-[#171a24] border border-white/15 hover:border-emerald-400/45 px-3.5 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between gap-3 sm:gap-4 text-left transition-all duration-200 cursor-pointer backdrop-blur-xl shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center p-1 overflow-hidden">
              {!rankImgError ? (
                <img
                  src={RANK_PREDICTOR_THUMB_SRC}
                  alt="IAT-27 Rank Predictor analytics"
                  referrerPolicy="no-referrer"
                  onError={() => setRankImgError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Calculator className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm sm:text-[15px] font-bold text-white leading-tight">
                  IAT-27 Rank Predictor
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300 leading-none">
                  FREE
                </span>
              </div>
              <p className="text-[11.5px] sm:text-xs text-zinc-400 leading-snug truncate sm:whitespace-normal">
                Estimate your expected IAT 2027 rank &amp; safe IISER campus targets before choosing preferences.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-semibold text-white shrink-0 whitespace-nowrap group-hover:text-emerald-300 transition-colors">
            <span className="hidden sm:inline">Open Free Tool</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Floating Bottom Primary CTA: Large White ENROLL NOW Button */}
      <div className="w-full max-w-md pt-3 pb-2 sm:pt-4 sm:pb-4 flex flex-col items-center gap-1.5 sm:gap-2">
        <button
          id="peak-enroll-primary-btn"
          type="button"
          onClick={handleEnrollClick}
          className="group w-full py-3.5 sm:py-4 px-6 sm:px-8 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.99] text-[#09090B] font-display text-sm sm:text-lg font-black tracking-tight shadow-[0_16px_40px_-10px_rgba(255,255,255,0.4)] flex items-center justify-center gap-2.5 sm:gap-3 transition-all cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
        >
          <span>{enrollConfig.buttonLabel || 'ENROLL NOW'}</span>
          <span className="text-zinc-600 font-bold text-xs sm:text-sm">({resolvedPrice})</span>
          <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
        <p className="text-[10.5px] sm:text-[11.5px] font-mono text-zinc-400 text-center">
          One-time payment · Instant receipt &amp; batch onboarding instructions
        </p>
      </div>
    </div>
  );
}
