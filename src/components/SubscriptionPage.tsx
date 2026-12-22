import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  FileText,
  Layers,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { PAYMENT_CONFIG, isPaymentConfigPlaceholder } from '../config/paymentConfig';
import { CHANNEL } from '../data/channelData';
import {
  BRAND_INFO,
  PageId,
  SUBSCRIPTION_FAQS,
  SUBSCRIPTION_PLANS,
  SubscriptionPlan,
} from '../data/iatxPortalData';
import { trackEvent } from '../services/analytics';
import { loadUserPayments, type UserPaymentRecord } from '../services/support';
import { THEME_CLASSES } from '../theme/cardTheme';
import { CheckoutModal } from './CheckoutModal';
import { PriceArtCard } from './CounsellingArtwork';
import { useFirebase } from './FirebaseProvider';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import { NsicgpTermsAccordion } from './NsicgpTermsAccordion';

interface SubscriptionPageProps {
  onNavigatePage: (page: PageId) => void;
}

const DISPLAY_NAME_MAP: Record<SubscriptionPlan['id'], string> = {
  free: 'IATX Edge Free Access',
  nsicgp: 'NSICGP Paid Guide',
};

const SHORT_LABEL_MAP: Record<SubscriptionPlan['id'], string> = {
  free: 'Free',
  nsicgp: 'Paid Guide',
};

const FORMAT_MAP: Record<SubscriptionPlan['id'], string> = {
  free: '9 Degrees, Directory & Checklists',
  nsicgp: 'Telegram, Discord, PDFs & ML Group',
};

const STARTER_DELIVERABLES = [
  'Telegram & Discord Separate group access',
  'Counselling resources',
  'Choice filling PDF',
  'IISER guidance materials',
  'Post-IISER career guidance resources + Free ML Group Access',
];

function DarkCrownGlyph() {
  return (
    <svg viewBox="0 0 64 52" className="w-10 h-9 mx-auto" aria-hidden="true">
      <defs>
        <linearGradient id="darkCrownFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fafafa" />
          <stop offset="50%" stopColor="#a1a1aa" />
          <stop offset="100%" stopColor="#52525b" />
        </linearGradient>
      </defs>
      <path
        d="M11 40L6 13l15 11L32 6l11 18 15-11-5 27H11z"
        fill="url(#darkCrownFill)"
        stroke="#27272a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M13 40h38v4.5a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V40z"
        fill="#a1a1aa"
        stroke="#27272a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DarkFlowerBadgeGlyph() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="darkBadgeFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="55%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
      </defs>
      <path
        d="M24 4c3 0 5.1 2.7 5.5 5.6 2.8-1.1 6-.3 7.5 2.1s.8 5.6-1.4 7.7c2.9.8 5 3.3 4.8 6.2-.2 2.9-2.7 5.1-5.6 5.5 1.1 2.8.3 6-2.1 7.5s-5.6.8-7.7-1.4c-.8 2.9-3.3 5-6.2 4.8-2.9-.2-5.1-2.7-5.5-5.6-2.8 1.1-6 .3-7.5-2.1s-.8-5.6 1.4-7.7c-2.9-.8-5-3.3-4.8-6.2.2-2.9 2.7-5.1 5.6-5.5-1.1-2.8-.3-6 2.1-7.5s5.6-.8 7.7 1.4C18.6 6.1 21.1 4 24 4z"
        fill="url(#darkBadgeFill)"
        stroke="#27272a"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="24" r="5.5" fill="#18181b" stroke="#52525b" strokeWidth="1.2" />
    </svg>
  );
}

export function SubscriptionPage({ onNavigatePage }: SubscriptionPageProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('free');
  const [openFaqId, setOpenFaqId] = useState<string | null>(SUBSCRIPTION_FAQS[0].id);
  const [copiedLink, setCopiedLink] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payments, setPayments] = useState<UserPaymentRecord[]>([]);
  const [nsicgpDetailsOpen, setNsicgpDetailsOpen] = useState(false);

  const { user, hasActiveSubscription, openAuthModal } = useFirebase();
  const { config, priceLabel, buttonLabel } = useNsicgpConfig();
  const isSubscribed = hasActiveSubscription(PAYMENT_CONFIG.product.id);
  const isDemoMode = isPaymentConfigPlaceholder();

  const dynamicPlans = SUBSCRIPTION_PLANS.map((plan) =>
    plan.isPaid ? { ...plan, price: priceLabel } : plan
  );
  const selectedPlan =
    dynamicPlans.find((plan) => plan.id === selectedPlanId) ?? dynamicPlans[0];

  const nsicgpAlertMailto = `mailto:${CHANNEL.email}?subject=NSICGP%20Season%202%20(2027)%20Opening%20Update`;

  useEffect(() => {
    if (!user) {
      setPayments([]);
      return;
    }
    let cancelled = false;
    loadUserPayments(user.uid)
      .then((rows) => {
        if (!cancelled) setPayments(rows);
      })
      .catch(() => {
        if (!cancelled) setPayments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleStartPurchase = () => {
    void trackEvent('subscription_cta_click', {
      product_id: PAYMENT_CONFIG.product.id,
      signed_in: Boolean(user),
      demo_mode: isDemoMode,
    });
    if (!user) {
      openAuthModal(
        'login',
        'Please sign in or create an account before purchasing the NSICGP Paid Guide. All free tools stay open without login.',
        () => setCheckoutOpen(true)
      );
      return;
    }
    if (!user.emailVerified) {
      openAuthModal(
        'login',
        'Please verify your email address before purchasing a paid subscription.',
        () => setCheckoutOpen(true)
      );
      return;
    }
    setCheckoutOpen(true);
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#subscription`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian-grid">
      {/* Compact Monochrome Page Hero */}
      <section className="border-b border-white/[0.06]">
        <div className={`${THEME_CLASSES.container} pt-9 pb-7 sm:pt-12 sm:pb-9`}>
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-white [text-wrap:balance]">
              Free Resources vs. NSICGP Paid Guide
            </h1>
            <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed max-w-xl mx-auto">
              All 10 College Space degrees, the 12-campus directory, and IAT/NEST checklists are completely free — only the seasonal NSICGP guide ({priceLabel}) is paid, by {BRAND_INFO.creatorName}.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <section className={`${THEME_CLASSES.container} py-8 sm:py-11`}>
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* First Box (Top): NSICGP Paid Guide Starter Package Status Card */}
          <div className="md:col-span-12 nsicgp-halftone-glass p-4 sm:p-6">
            <div className="relative z-10">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 sm:gap-6">
                <div className="space-y-3 max-w-xl w-full min-w-0">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1.5">
                      <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider text-purple-200">
                        {config.buttonMode === 'book_now'
                          ? '2027 Booking Open Now'
                          : '2027 Advance Booking Open'}
                      </span>
                      <span className="text-purple-300/40" aria-hidden="true">·</span>
                      <span className="font-mono text-[10.5px] sm:text-[11px] text-purple-100/75">
                        Starts 7 June 2027 (after exam)
                      </span>
                    </div>
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-snug">
                      NSICGP Counselling Support 2027 — {priceLabel}
                    </h2>
                    {/* Always visible on desktop; revealed inside Read details on mobile */}
                    <p className="hidden md:block mt-1.5 text-[13.5px] text-purple-100/75 leading-relaxed">
                      Season 2 booking is open via Google Form. The program begins only after the examination ends (7 June 2027). One-time {priceLabel} counselling support includes:
                    </p>
                  </div>

                  {/* Always visible compact status confirmation for active subscribers on mobile */}
                  {isSubscribed && (
                    <div className="md:hidden flex items-center gap-2 text-xs text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Active Verified Subscription unlocked.</span>
                    </div>
                  )}

                  {/* Desktop full deliverables & free-tools note */}
                  <div className="hidden md:block space-y-3">
                    <ul className="space-y-1.5 text-[13px] text-zinc-100/90">
                      {STARTER_DELIVERABLES.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-300 shrink-0 mt-1.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <p className="text-xs text-purple-100/60 leading-relaxed">
                      Looking for College Space degrees, CGPA calculator, or the 12-campus directory? All of those are 100% free and open now.
                    </p>
                  </div>

                  {/* Primary action row: large crisp white CTA (black text, green price only) */}
                  <div className="pt-1 md:pt-1.5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartPurchase}
                      className="btn-nsicgp-white-price inline-flex w-full sm:w-auto items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 sm:py-4 text-sm sm:text-base font-bold group cursor-pointer whitespace-nowrap"
                    >
                      <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 text-[#09090b]" aria-hidden="true" />
                      {isSubscribed ? (
                        <span className="text-[#09090b]">Subscription Active</span>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-[#09090b]">{buttonLabel}</span>
                          <span className="text-emerald-600 font-extrabold tabular-nums">
                            {priceLabel}
                          </span>
                        </span>
                      )}
                    </button>

                    {config.showDiscountBadge && config.discountPercent > 0 && (
                      <button
                        type="button"
                        onClick={handleStartPurchase}
                        className="nsicgp-discount-pill px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{config.discountPercent}% OFF</span>
                      </button>
                    )}

                    <button
                      type="button"
                      aria-expanded={nsicgpDetailsOpen}
                      aria-controls="nsicgp-mobile-details"
                      onClick={() => setNsicgpDetailsOpen((prev) => !prev)}
                      className="md:hidden nsicgp-details-toggle inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>{nsicgpDetailsOpen ? 'Hide details' : 'Read details'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                          nsicgpDetailsOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <a
                      href={nsicgpAlertMailto}
                      className="hidden md:inline-flex btn-outline-pill items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Opening Alert</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onNavigatePage('college-space')}
                      className="hidden md:inline-flex btn-quick-green-pill items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      <span>Open Free College Space</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="hidden md:inline-flex btn-outline-pill items-center gap-1.5 px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Mobile-only collapsible Read details drawer */}
                  <div
                    id="nsicgp-mobile-details"
                    className={`md:hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                      nsicgpDetailsOpen
                        ? 'grid-rows-[1fr] opacity-100'
                        : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="pt-3 mt-1 border-t nsicgp-halftone-divider space-y-3">
                        <p className="text-[13px] text-purple-100/80 leading-relaxed">
                          Season 2 booking is open via Google Form. The program begins only after the examination ends (7 June 2027). One-time {priceLabel} counselling support includes:
                        </p>

                        <ul className="space-y-1.5 text-[12.5px] text-zinc-100/90">
                          {STARTER_DELIVERABLES.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-purple-300 shrink-0 mt-1.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="text-[11.5px] text-purple-100/65 leading-relaxed">
                          Looking for College Space degrees, CGPA calculator, or the 12-campus directory? All of those are 100% free and open now.
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <a
                            href={nsicgpAlertMailto}
                            className="btn-outline-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium"
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Opening Alert</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => onNavigatePage('college-space')}
                            className="btn-quick-green-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium cursor-pointer"
                          >
                            <span>Free College Space</span>
                            <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyLink}
                            className="btn-outline-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium cursor-pointer"
                          >
                            {copiedLink ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy Link</span>
                              </>
                            )}
                          </button>
                        </div>

                        <NsicgpTermsAccordion compact />

                        <div className="pt-3 border-t nsicgp-halftone-divider space-y-2">
                          {isSubscribed ? (
                            <div className="flex items-start gap-2 text-[11.5px] text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                <strong>Active Verified Subscription:</strong> Your {PAYMENT_CONFIG.product.shortName} access is unlocked for this account.
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-start gap-2 text-[11.5px] text-purple-100/75">
                              <Lock className="w-3.5 h-3.5 shrink-0 text-purple-300/70 mt-0.5" aria-hidden="true" />
                              <span>
                                {user
                                  ? user.emailVerified
                                    ? `Signed in as ${user.email}. Paid counselling unlocks after manual verification of your Google Form submission.`
                                    : `Signed in as ${user.email} (email unverified). Verify your email to proceed.`
                                  : 'Login required to subscribe via Google Form. Free tools require zero login.'}
                              </span>
                            </div>
                          )}
                          {isDemoMode && (
                            <span className="inline-block font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                              MANUAL FORM · Placeholder Link
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Terms & Conditions (always visible, unchanged position) */}
                  <div className="hidden md:block">
                    <NsicgpTermsAccordion compact />
                  </div>
                </div>

                {/* Right: Larger Pure CSS/SVG Price-as-Artwork Card (desktop & tablet only) */}
                <div className="hidden sm:block shrink-0 self-start sm:self-center">
                  <PriceArtCard size="featured" />
                </div>
              </div>

              {/* Desktop Protected Paid Access Status / Verified Subscription Gate */}
              <div className="hidden md:flex mt-5 pt-4 border-t nsicgp-halftone-divider flex-row items-center justify-between gap-3">
                {isSubscribed ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Active Verified Subscription:</strong> Your {PAYMENT_CONFIG.product.shortName} access is unlocked for this account.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-purple-100/75">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-purple-300/75" aria-hidden="true" />
                    <span>
                      {user
                        ? user.emailVerified
                          ? `Signed in as ${user.email}. Paid counselling unlocks after manual verification of your Google Form submission.`
                          : `Signed in as ${user.email} (email unverified). Verify your email to proceed.`
                        : 'Login required to subscribe via Google Form. Free tools require zero login.'}
                    </span>
                  </div>
                )}
                {isDemoMode && (
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-amber-300 shrink-0">
                    MANUAL FORM · Placeholder Link
                  </span>
                )}
              </div>

              {payments.length > 0 && (
                <div className="mt-3 rounded-xl bg-white/[0.04] border border-purple-200/15 p-3 space-y-1.5 backdrop-blur-sm">
                  <p className="font-mono text-[10.5px] uppercase tracking-wider text-purple-100/75">
                    Your Payment History ({payments.length})
                  </p>
                  <div className="space-y-1">
                    {payments.slice(0, 5).map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-zinc-200"
                      >
                        <span className="font-mono break-all">{p.providerOrderId || p.id}</span>
                        <span>
                          ₹{p.amount} {p.currency} ·{' '}
                          <strong
                            className={
                              p.status === 'verified' ? 'text-emerald-400' : 'text-amber-300'
                            }
                          >
                            {p.status}
                          </strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* MOBILE UNIFIED OFFERING COMPARISON (< md) */}
          <div className="md:hidden col-span-1 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]">
              {dynamicPlans.map((plan) => {
                const isActive = selectedPlanId === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                      isActive
                        ? 'bg-white text-[#09090b] shadow-sm font-bold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <span>{SHORT_LABEL_MAP[plan.id]}</span>{' '}
                    <span className="font-mono text-[10.5px] opacity-85">({plan.price})</span>
                  </button>
                );
              })}
            </div>

            <div className="bento-dark-card rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`font-mono text-[10.5px] uppercase tracking-wider font-semibold ${
                      selectedPlan.isPaid ? 'text-zinc-300' : 'text-emerald-400'
                    }`}
                  >
                    {selectedPlan.availability}
                  </span>
                  <h3 className="font-display text-xl font-bold text-white leading-tight mt-0.5">
                    {DISPLAY_NAME_MAP[selectedPlan.id]}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">{selectedPlan.audience}</p>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-display text-[26px] font-black text-white tabular-nums leading-none block">
                    {selectedPlan.price}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-mono">
                    {selectedPlan.duration.toLowerCase()}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Included in {SHORT_LABEL_MAP[selectedPlan.id]}
                </p>
                <ul className="space-y-2">
                  {selectedPlan.features.map((feat, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-2 text-xs leading-snug ${
                        feat.included ? 'text-zinc-200' : 'text-zinc-500'
                      }`}
                    >
                      {feat.included ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <X className="w-3.5 h-3.5 text-zinc-600 shrink-0 mt-0.5" />
                      )}
                      <span className={!feat.included ? 'line-through decoration-zinc-600' : ''}>
                        {feat.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedPlan.isPaid ? (
                <button
                  type="button"
                  onClick={handleStartPurchase}
                  className="btn-shimmer-action w-full py-3 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 group cursor-pointer"
                >
                  <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isDemoMode ? 'Preview Checkout (DEMO)' : 'Purchase Paid Guide'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigatePage('college-space')}
                  className="btn-shimmer-action w-full py-3 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 group cursor-pointer"
                >
                  <span>{selectedPlan.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="font-display text-xs font-bold text-white">
                  9 Degrees &amp; Checklists Are Free
                </p>
                <p className="text-[11.5px] text-zinc-400 leading-snug">
                  Start with free counselling guides &amp; Season 1 proof.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePage('counselling')}
                className="btn-outline-pill px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
              >
                View Free
              </button>
            </div>
          </div>

          {/* DESKTOP BENTO GRID (md and above) */}
          <div className="hidden md:contents">
            {/* Left Column (Cards 1 & 3) */}
            <div className="md:col-span-6 flex flex-col gap-4">
              {/* Card 1: Free Core Platform Summary */}
              <div className="bento-dark-card rounded-2xl p-5 text-center flex flex-col items-center">
                <DarkCrownGlyph />
                <h2 className="mt-3 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-white">
                  Free Forever Core Tools
                </h2>
                <p className="mt-1.5 text-[13px] text-zinc-400 leading-relaxed max-w-xs">
                  All <strong className="text-zinc-200">9 College Space degrees</strong>, the{' '}
                  <strong className="text-zinc-200">12-campus directory</strong>, and IAT/NEST checklists require zero payment.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigatePage('counselling')}
                  className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 group"
                >
                  <Sparkles
                    className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-12"
                    aria-hidden="true"
                  />
                  <span>Explore Free Counselling Guides</span>
                </button>
              </div>

              {/* Card 3: Free vs Paid Guide Radio Switcher */}
              <div className="bento-dark-card rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    Free vs. Paid Guide
                  </h3>
                  <span className="font-mono text-[10.5px] text-zinc-500">
                    Transparent Access
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Compare free offerings and paid NSICGP guide"
                  className="divide-y divide-white/[0.08] border-t border-b border-white/[0.08]"
                >
                  {dynamicPlans.map((plan) => {
                    const isActive = selectedPlanId === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        onClick={() => setSelectedPlanId(plan.id)}
                        className="w-full py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer group"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-full border-[1.5px] flex items-center justify-center shrink-0 transition-colors ${
                              isActive
                                ? 'border-white'
                                : 'border-zinc-600 group-hover:border-zinc-400'
                            }`}
                          >
                            {isActive && <span className="w-2 h-2 rounded-full bg-white" />}
                          </span>
                          <span
                            className={`text-[13.5px] truncate ${
                              isActive
                                ? 'font-semibold text-white'
                                : 'font-medium text-zinc-400 group-hover:text-zinc-200'
                            }`}
                          >
                            {DISPLAY_NAME_MAP[plan.id]}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                            {plan.isPaid ? 'Closed · June 2027' : 'Open Now'}
                          </span>
                        </span>
                        <span
                          className={`font-display text-sm font-bold tabular-nums shrink-0 ${
                            isActive ? 'text-white' : 'text-zinc-400'
                          }`}
                        >
                          {plan.price}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3.5 space-y-2 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-zinc-400 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        Includes: <strong className="text-zinc-200">{FORMAT_MAP[selectedPlan.id]}</strong>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigatePage('counselling')}
                      className="text-zinc-200 hover:text-white underline underline-offset-2 font-medium shrink-0 cursor-pointer text-[11.5px]"
                    >
                      Season 1 Proof
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <Layers className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                    <span>
                      Status: <strong className="text-zinc-200">{selectedPlan.availability}</strong>
                    </span>
                  </div>
                </div>

                {selectedPlan.isPaid ? (
                  <button
                    type="button"
                    onClick={handleStartPurchase}
                    className="btn-quick-green-pill mt-4 w-full py-2.5 px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isDemoMode ? 'Preview Checkout (DEMO)' : 'Proceed to Checkout'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigatePage('college-space')}
                    className="btn-quick-green-pill mt-4 w-full py-2.5 px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <span>Open College Space · Free</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Right Column (Cards 2 & 4) */}
            <div className="md:col-span-6 flex flex-col gap-4">
              {/* Card 2: Compact Free vs Paid Toggle Card */}
              <div className="bento-dark-toggle-card rounded-2xl p-5">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.06] border border-white/[0.08]">
                  {(['free', 'nsicgp'] as const).map((tierId) => {
                    const active = selectedPlanId === tierId;
                    return (
                      <button
                        key={tierId}
                        type="button"
                        onClick={() => setSelectedPlanId(tierId)}
                        className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-zinc-800 text-white shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {tierId === 'free' ? 'Free Access ₹0' : `NSICGP Guide ${priceLabel}`}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3.5 flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-3xl font-bold text-white tabular-nums tracking-tight leading-none">
                    {selectedPlan.price}
                  </span>
                  <span className="text-xs text-zinc-400">
                    / {selectedPlan.isPaid ? 'one-time · opens 7 June 2027' : 'no signup or payment'}
                  </span>
                </div>

                {selectedPlan.isPaid ? (
                  <button
                    type="button"
                    onClick={handleStartPurchase}
                    className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isDemoMode ? 'Preview Checkout (DEMO)' : 'Proceed to Checkout'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigatePage('college-space')}
                    className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <span>Start Free in College Space</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                )}

                <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
                  * No recurring subscriptions. Free tools work immediately; online payment for NSICGP is inactive until Season 2 opens.
                </p>
              </div>

              {/* Card 4: Featured Selected Offering Card */}
              <div className="bento-dark-card rounded-2xl p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <DarkFlowerBadgeGlyph />
                  <span className="font-mono text-[11px] font-medium text-zinc-400 pt-1">
                    {selectedPlan.availability}
                  </span>
                </div>

                <div className="mt-3">
                  <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-white leading-tight">
                    {DISPLAY_NAME_MAP[selectedPlan.id]}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] text-zinc-400">
                    {selectedPlan.audience}
                  </p>
                </div>

                <div className="mt-3.5 pb-3.5 border-b border-white/[0.08] flex items-baseline gap-1.5 flex-wrap">
                  <span className="font-display text-3xl font-bold text-white tabular-nums leading-none tracking-tight">
                    {selectedPlan.price}
                  </span>
                  <span className="text-[12.5px] text-zinc-400">
                    / {selectedPlan.duration.toLowerCase()}
                  </span>
                </div>

                <ul className="mt-3.5 space-y-2 flex-1">
                  {selectedPlan.features.map((feat, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-2 text-[12.5px] leading-snug ${
                        feat.included ? 'text-zinc-200' : 'text-zinc-500'
                      }`}
                    >
                      {feat.included ? (
                        <Plus
                          className="w-3.5 h-3.5 text-zinc-200 shrink-0 mt-0.5"
                          strokeWidth={2.5}
                          aria-hidden="true"
                        />
                      ) : (
                        <X
                          className="w-3.5 h-3.5 text-zinc-600 shrink-0 mt-0.5"
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      )}
                      <span className={!feat.included ? 'line-through decoration-zinc-600' : ''}>
                        {feat.label}
                      </span>
                    </li>
                  ))}
                </ul>

                {selectedPlan.isPaid ? (
                  <button
                    type="button"
                    onClick={handleStartPurchase}
                    className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{isDemoMode ? 'Preview Checkout (DEMO)' : 'Proceed to Checkout'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigatePage('college-space')}
                    className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                  >
                    <span>{selectedPlan.ctaLabel}</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                )}

                <p className="mt-2 text-center text-[11px] text-zinc-500">
                  {selectedPlan.isPaid
                    ? 'Season 1 closed · No active checkout right now.'
                    : 'All 10 degrees & institute tools are unlocked immediately.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Direct trust bar */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
            <span>Free tools open now · Paid guide seasonal</span>
          </span>
          <span>
            By {BRAND_INFO.creatorName} ({BRAND_INFO.creatorInstitution})
          </span>
          <button
            type="button"
            onClick={() => onNavigatePage('counselling')}
            className="text-zinc-300 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            See Season 1 Proof &amp; Checklists
          </button>
        </div>
      </section>

      {/* Quick 3-Card Direct Access Strip */}
      <section className={`hidden sm:block ${THEME_CLASSES.container} pb-10 sm:pb-12`}>
        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bento-dark-card rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  College Space (9 Degrees)
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Curriculum, CGPA calc &amp; jobs
                </p>
              </div>
              <span className="font-display text-lg font-bold text-emerald-400 tabular-nums shrink-0">
                Free
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('college-space')}
              className="mt-auto w-full py-2 px-3 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors bg-white text-zinc-950 hover:bg-zinc-200 cursor-pointer"
            >
              <span>Open College Space</span>
              <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="bento-dark-card rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Institutes Directory
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  12 IISER, IISc, IACS, IIT &amp; CMI pages
                </p>
              </div>
              <span className="font-display text-lg font-bold text-emerald-400 tabular-nums shrink-0">
                Free
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('institutes')}
              className="mt-auto w-full py-2 px-3 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors bg-white/[0.07] text-white border border-white/[0.12] hover:bg-white/[0.14] cursor-pointer"
            >
              <span>Browse 12 Institutes</span>
              <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="bento-dark-card rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  NSICGP Paid Guide
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Season 1 closed · Opens 7 June 2027
                </p>
              </div>
              <span className="font-display text-lg font-bold text-white tabular-nums shrink-0">
                {priceLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('counselling')}
              className="mt-auto w-full py-2 px-3 rounded-lg text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors bg-white/[0.07] text-white border border-white/[0.12] hover:bg-white/[0.14] cursor-pointer"
            >
              <span>View Proof &amp; Free Checklists</span>
              <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Compact Frequently Asked Questions */}
      <section className={`${THEME_CLASSES.container} pb-14 sm:pb-20`}>
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="text-center space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Clear answers on what is free vs. paid.
            </p>
          </div>

          <div className="space-y-2.5">
            {SUBSCRIPTION_FAQS.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id} className="bento-dark-card rounded-xl overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <span className="font-display text-sm sm:text-[15px] font-semibold text-white">
                      {faq.question.replace(/₹139/g, priceLabel)}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-white' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-4 pb-3.5 text-xs sm:text-[13px] text-zinc-400 leading-relaxed border-t border-white/[0.06] pt-2.5">
                        {faq.answer.replace(/₹139/g, priceLabel)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <CheckoutModal isOpen={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}
