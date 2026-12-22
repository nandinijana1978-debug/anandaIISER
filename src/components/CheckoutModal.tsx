import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { trackEvent } from '../services/analytics';
import { useFirebase } from './FirebaseProvider';
import { useNsicgpConfig } from './NsicgpConfigProvider';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CheckoutModal({ isOpen, onClose }: CheckoutModalProps) {
  const { user } = useFirebase();
  const { config, priceLabel, buttonLabel } = useNsicgpConfig();
  const [openedForm, setOpenedForm] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setOpenedForm(false);
    void trackEvent('begin_checkout', {
      product_id: PAYMENT_CONFIG.product.id,
      value: config.priceInr,
      currency: PAYMENT_CONFIG.product.currency,
      method: 'google_form',
      mode: PAYMENT_CONFIG.mode,
    });
  }, [isOpen, config.priceInr]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Advance Booking for NSICGP Counselling Support 2027"
    >
      <div className="relative w-full max-w-lg home-halftone-card home-halftone-purple notice-halftone-border-purple border shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close registration dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/35 hover:bg-black/55 border border-white/15 flex items-center justify-center text-zinc-200 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-8 space-y-1.5">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-purple-200 font-semibold">
            {PAYMENT_CONFIG.product.seasonLabel}
          </p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
            {PAYMENT_CONFIG.product.name}
          </h2>
          <p className="text-xs text-zinc-200/90 flex flex-wrap items-center gap-2">
            <span>
              One-time fee:{' '}
              <strong className="text-white font-display text-sm tabular-nums">
                {priceLabel}
              </strong>{' '}
              ({PAYMENT_CONFIG.product.currency})
            </span>
            {config.showDiscountBadge && config.discountPercent > 0 && (
              <span className="nsicgp-discount-pill px-2.5 py-0.5 text-[11px] font-bold">
                {config.discountPercent}% OFF
              </span>
            )}
          </p>
          <p className="text-xs text-purple-100/90 inline-flex items-center gap-1.5 pt-0.5">
            <CalendarClock className="w-3.5 h-3.5 shrink-0 text-purple-200" aria-hidden="true" />
            <span>{PAYMENT_CONFIG.product.timingNotice}</span>
          </p>
        </div>

        <div className="home-halftone-divider pt-3.5 space-y-2">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-purple-200/85">
            What We Offer in Counselling Support
          </p>
          <ul className="space-y-1.5 text-xs text-zinc-100/90">
            {PAYMENT_CONFIG.product.offerings.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-300" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2.5 pt-1">
          <a
            href={PAYMENT_CONFIG.googleFormUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpenedForm(true);
              void trackEvent('google_form_redirect_click', {
                product_id: PAYMENT_CONFIG.product.id,
              });
            }}
            className="btn-nsicgp-black-glass w-full py-3 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <span>{buttonLabel} via Google Form</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>

          {openedForm && (
            <p
              role="status"
              className="rounded-lg bg-black/35 border border-white/15 px-3 py-2 text-[11.5px] text-zinc-100 leading-relaxed"
            >
              Google Form opened in a new tab. Enter{' '}
              <strong>{user?.email || 'your IATX Edge email'}</strong> in the form — after manual verification, the admin upgrades your account to unlock the Aurora Subscriber Pass in{' '}
              <code>/my-account</code>.
            </p>
          )}
        </div>

        <div className="home-halftone-divider pt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/30 border border-white/10 text-[11px] font-medium text-zinc-400 opacity-70 cursor-not-allowed"
          >
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Other Payment Methods (Locked)</span>
          </button>

          <span className="inline-flex items-center gap-1 text-[11px] text-purple-100/80">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Manual verification</span>
          </span>
        </div>

        <p className="text-[10.5px] font-mono text-zinc-300/70 text-center flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>No card numbers, UPI PINs, or banking credentials are stored on IATX Edge™.</span>
        </p>
      </div>
    </div>
  );
}
