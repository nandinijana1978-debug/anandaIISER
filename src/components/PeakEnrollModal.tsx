import { useEffect, useRef, useState } from 'react';
import { ArrowRight, LockOpen, Sparkles, X } from 'lucide-react';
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

const NSICGP_POPUP_HANDOFF_KEY = 'iatx_open_nsicgp_support_modal';
let inMemoryNsicgpHandoff = false;

/**
 * Sets a one-shot flag so SubscriptionPage automatically opens the exact
 * NSICGP Counselling Support 2027 split-card popup right after navigating from
 * PeakEnrollModal's Enroll Now button.
 */
export function requestNsicgpSupportPopup(): void {
  inMemoryNsicgpHandoff = true;
  try {
    window.sessionStorage.setItem(NSICGP_POPUP_HANDOFF_KEY, '1');
  } catch {
    // Fallback to in-memory flag if sessionStorage is restricted
  }
}

/**
 * Reads and immediately clears the one-shot handoff flag so direct visits or
 * page refreshes on SubscriptionPage keep the popup closed.
 */
export function consumeNsicgpSupportPopupRequest(): boolean {
  let requested = inMemoryNsicgpHandoff;
  inMemoryNsicgpHandoff = false;
  try {
    if (window.sessionStorage.getItem(NSICGP_POPUP_HANDOFF_KEY) === '1') {
      requested = true;
    }
    window.sessionStorage.removeItem(NSICGP_POPUP_HANDOFF_KEY);
  } catch {
    // ignore storage access errors
  }
  return requested;
}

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

  const enrollConfig = config.enrollPopup;
  const perks = (enrollConfig.perks || [])
    .filter((p) => p.visible !== false)
    .sort((a, b) => a.order - b.order);

  const configuredStagger = enrollConfig.staggerDelayMs || 240;
  const desktopStaggerMs = Math.min(Math.max(configuredStagger, 180), 300);
  const mobileStaggerMs = 380;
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
    requestNsicgpSupportPopup();
    onClose();
    onNavigatePage('subscription');
  };

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="peak-enroll-title"
      className={`fixed inset-0 z-50 h-[100dvh] max-h-[100dvh] overflow-hidden bg-black/75 ${blurClass} px-3 py-2.5 sm:px-5 sm:py-3.5 lg:px-6 lg:py-4 flex flex-col items-center justify-between animate-in fade-in duration-200 select-none`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Top Floating Header & Close Button */}
      <div className="w-full max-w-5xl shrink-0 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1 sm:px-3.5 sm:py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10.5px] sm:text-xs font-semibold backdrop-blur-md shadow-sm min-w-0 truncate">
          <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Complete IISER Counselling Guidance · {resolvedPrice}</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-md shadow-lg shrink-0"
        >
          <X className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
        </button>
      </div>

      {/* Main Content: Unlocked Banner + Heading + Animated 5-Perk Cards */}
      <div className="w-full max-w-5xl my-auto py-1 sm:py-2 flex flex-col items-center gap-3 sm:gap-4 lg:gap-5 min-h-0">
        {/* Heading paired with Green Unlocked Padlock Banner */}
        <div className="w-full flex flex-row items-center justify-center gap-2.5 sm:gap-4 text-left max-w-3xl px-1">
          <div className="w-12 h-12 sm:w-16 sm:h-16 lg:w-[82px] lg:h-[82px] shrink-0 flex items-center justify-center">
            {!unlockedImgError ? (
              <img
                src={UNLOCKED_BANNER_SRC}
                alt="Unlocked NSICGP counselling access sticker"
                referrerPolicy="no-referrer"
                onError={() => setUnlockedImgError(true)}
                className="w-full h-full object-contain drop-shadow-[0_10px_20px_rgba(34,197,94,0.35)]"
              />
            ) : (
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
                <LockOpen className="w-6 h-6 sm:w-8 sm:h-8" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="space-y-0.5 sm:space-y-1 min-w-0 max-w-xl">
            <h2
              id="peak-enroll-title"
              className="font-display text-[17.5px] sm:text-2xl lg:text-[34px] font-extrabold tracking-tight text-white leading-[1.12] drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] [text-wrap:balance]"
            >
              {enrollConfig.heading || 'Join NSICGP Live Counselling'}
            </h2>
            <p className="text-[11px] sm:text-xs lg:text-[14px] text-zinc-300 drop-shadow leading-snug line-clamp-2">
              {enrollConfig.subheading ||
                'Get personalized choice-filling orders, verified documents review, and private community access across all admission rounds.'}
            </p>
          </div>
        </div>

        {/* Animated Perk Cards — Desktop: deck deal & 3D flip | Mobile: sequential notifications */}
        <div className="peak-perks-stage w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-2.5 lg:gap-3.5">
          {perks.map((perk: PeakPerkItem, idx: number) => {
            const assetUrl = resolvePerkAssetUrl(perk.imagePath);
            const mid = (perks.length - 1) / 2;
            const offsetFromCenter = mid - idx;
            const dealX = `${offsetFromCenter * 106}%`;
            const dealTilt = `${(idx - mid) * 4.5}deg`;
            const dealDelayMs = 140 + idx * desktopStaggerMs;
            const notifyDelayMs = 120 + idx * mobileStaggerMs;
            const isPreferenceOrderPerk =
              perk.id === 'perk-choice-pdf' || /preference\s*order/i.test(perk.title);

            return (
              <div
                key={perk.id}
                className="peak-perk-slot min-w-0"
                style={{
                  zIndex: perks.length - Math.abs(Math.round(offsetFromCenter)),
                  ['--deal-x' as string]: dealX,
                  ['--deal-tilt' as string]: dealTilt,
                  ['--deal-delay' as string]: `${dealDelayMs}ms`,
                  ['--notify-delay' as string]: `${notifyDelayMs}ms`,
                }}
              >
                <div className="peak-perk-sheen group relative h-full flex flex-row lg:flex-col items-center lg:items-stretch lg:justify-between gap-2.5 lg:gap-0 rounded-xl lg:rounded-2xl bg-[#0e0e13]/90 hover:bg-[#13131b]/95 border border-white/15 hover:border-emerald-400/50 px-2.5 py-2 sm:p-3 lg:p-3.5 text-left transition-[transform,background-color,border-color,box-shadow] duration-250 shadow-[0_10px_24px_-12px_rgba(0,0,0,0.9)] lg:hover:-translate-y-1.5 hover:shadow-[0_20px_36px_-16px_rgba(16,185,129,0.3)] backdrop-blur-xl min-w-0">
                  {/* Tiny thumbnail on mobile/tablet | Roomy showcase on desktop */}
                  <div className="w-10 h-10 sm:w-11 sm:h-11 lg:w-full lg:h-[112px] xl:h-[126px] shrink-0 rounded-lg lg:rounded-xl overflow-hidden bg-black/45 border border-white/10 flex items-center justify-center p-1 lg:p-2 lg:mb-3">
                    {assetUrl ? (
                      <img
                        src={assetUrl}
                        alt={perk.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 lg:w-7 lg:h-7 text-emerald-400" />
                    )}
                  </div>

                  {/* Perk Text (with expanded room for details) */}
                  <div className="flex-1 min-w-0 flex flex-col justify-center lg:justify-start gap-0.5 lg:gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[9.5px] lg:text-[10px] font-semibold text-emerald-400 uppercase tracking-wider leading-none shrink-0 tabular-nums">
                        <span className="hidden lg:inline">Perk </span>0{idx + 1}
                      </span>
                      <h3 className="lg:hidden font-display text-[13px] font-bold text-white leading-tight truncate">
                        {perk.title}
                      </h3>
                      {isPreferenceOrderPerk && (
                        <span className="lg:hidden inline-flex items-center px-1.5 py-0.5 rounded bg-[#1a38ff] text-white text-[8.5px] font-mono font-bold uppercase tracking-wide shrink-0 leading-none">
                          College Decider
                        </span>
                      )}
                    </div>

                    <h3 className="hidden lg:block font-display text-[15px] font-bold text-white leading-snug line-clamp-2">
                      {perk.title}
                    </h3>

                    {isPreferenceOrderPerk && (
                      <div className="hidden lg:block pt-0.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-[#1a38ff] text-white text-[9.5px] font-mono font-bold uppercase tracking-wider shadow-[0_2px_10px_rgba(26,56,255,0.4)] leading-none">
                          College Decider
                        </span>
                      </div>
                    )}

                    <p className="text-[10.5px] sm:text-[11px] lg:text-[12px] text-zinc-300/85 leading-[1.3] lg:leading-relaxed line-clamp-2 lg:line-clamp-4 lg:pt-0.5">
                      {perk.description}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Bottom Primary CTA: Large White ENROLL NOW Button */}
      <div className="w-full max-w-md shrink-0 pt-1.5 pb-0.5 sm:pt-2 sm:pb-1 flex flex-col items-center gap-1 sm:gap-1.5">
        <button
          id="peak-enroll-primary-btn"
          type="button"
          onClick={handleEnrollClick}
          className="group w-full py-2.5 sm:py-3.5 px-5 sm:px-7 rounded-full bg-white hover:bg-zinc-100 active:scale-[0.99] text-[#09090B] font-display text-sm sm:text-base lg:text-[17px] font-black tracking-tight shadow-[0_14px_34px_-10px_rgba(255,255,255,0.4)] flex items-center justify-center gap-2 sm:gap-2.5 transition-all cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-emerald-400"
        >
          <span>{enrollConfig.buttonLabel || 'ENROLL NOW'}</span>
          <span className="text-zinc-600 font-bold text-xs sm:text-sm tabular-nums">({resolvedPrice})</span>
          <ArrowRight className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
        <p className="text-[9.5px] sm:text-[11px] font-mono text-zinc-400 text-center leading-tight">
          One-time payment · Instant receipt &amp; batch onboarding instructions
        </p>
      </div>
    </div>
  );
}
