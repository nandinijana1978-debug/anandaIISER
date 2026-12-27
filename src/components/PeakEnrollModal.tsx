import { useEffect, useRef } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import {
  type PeakCounsellingConfig,
  type PeakPerkItem,
  resolvePerkAssetUrl,
} from '../services/peakCounselling';
import type { PageId } from '../data/iatxPortalData';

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
      {/* Top Floating Header & Close Button (No solid container box) */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 pt-1 sm:pt-4 pb-2 sm:pb-4">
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

      {/* Main Content: Floating Heading + Free-Floating Staggered Perk Cards */}
      <div className="w-full max-w-5xl my-auto py-1 sm:py-4 space-y-3 sm:space-y-8 flex flex-col items-center">
        {/* Floating Heading */}
        <div className="text-center space-y-1 sm:space-y-2 max-w-2xl px-2">
          <h2
            id="peak-enroll-title"
            className="font-display text-xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] [text-wrap:balance]"
          >
            {enrollConfig.heading || 'Join NSICGP Live Counselling'}
          </h2>
          <p className="text-xs sm:text-base text-zinc-300 drop-shadow max-w-xl mx-auto leading-snug sm:leading-relaxed">
            {enrollConfig.subheading ||
              'Get personalized choice-filling orders, verified documents review, and private community access across all admission rounds.'}
          </p>
        </div>

        {/* Floating Perk Cards: Compact horizontal full-width strips on mobile (< sm), original grid cards on sm+ desktop */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-4.5 pt-1 sm:pt-2">
          {perks.map((perk: PeakPerkItem, idx: number) => {
            const assetUrl = resolvePerkAssetUrl(perk.imagePath);
            const animDelayMs = idx * staggerDelay;

            return (
              <div
                key={perk.id}
                style={{
                  animationDelay: `${animDelayMs}ms`,
                  animationFillMode: 'both',
                }}
                className="group relative flex flex-row sm:flex-col items-center sm:items-stretch sm:justify-between gap-3 sm:gap-0 rounded-xl sm:rounded-2xl bg-[#0e0e13]/85 hover:bg-[#13131a]/95 border border-white/15 hover:border-emerald-400/40 p-2.5 sm:p-4 text-left transition-all duration-300 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.9)] hover:-translate-y-1 hover:shadow-[0_20px_40px_-16px_rgba(16,185,129,0.25)] animate-in fade-in slide-in-from-bottom-4 duration-300 backdrop-blur-xl"
              >
                {/* Floating sticker/image thumbnail: compact square left icon on mobile, full aspect-[4/3] top box on desktop */}
                <div className="w-12 h-12 shrink-0 sm:w-full sm:h-auto sm:aspect-[4/3] rounded-lg sm:rounded-xl overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center p-1 sm:p-2 sm:mb-3">
                  {assetUrl ? (
                    <img
                      src={assetUrl}
                      alt={perk.title}
                      loading="lazy"
                      className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <Sparkles className="w-6 h-6 sm:w-8 sm:h-8 text-emerald-400" />
                  )}
                </div>

                {/* Perk Text: horizontal row detail on mobile, stacked bottom on desktop */}
                <div className="space-y-0.5 sm:space-y-1 flex-1 min-w-0 flex flex-col justify-center sm:justify-end">
                  <div className="flex items-center gap-1.5 font-mono text-[9.5px] sm:text-[10.5px] font-semibold text-emerald-400 uppercase tracking-wider leading-none sm:leading-normal">
                    <span>Perk 0{idx + 1}</span>
                  </div>
                  <h3 className="font-display text-[13.5px] sm:text-base font-bold text-white leading-tight sm:leading-snug truncate sm:whitespace-normal">
                    {perk.title}
                  </h3>
                  <p className="text-[11px] sm:text-[12.5px] text-zinc-300/85 leading-snug sm:leading-relaxed sm:pt-0.5 line-clamp-2 sm:line-clamp-3">
                    {perk.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Bottom Primary CTA: Large White ENROLL NOW Button */}
      <div className="w-full max-w-md pt-3 pb-2 sm:pt-6 sm:pb-6 flex flex-col items-center gap-1.5 sm:gap-2">
        <button
          id="peak-enroll-primary-btn"
          type="button"
          onClick={handleEnrollClick}
          className="group w-full py-3.5 sm:py-4.5 px-6 sm:px-8 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.99] text-[#09090B] font-display text-sm sm:text-lg font-black tracking-tight shadow-[0_16px_40px_-10px_rgba(255,255,255,0.4)] flex items-center justify-center gap-2.5 sm:gap-3 transition-all cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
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
