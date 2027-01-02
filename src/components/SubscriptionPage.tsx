import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Copy,
  CreditCard,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { PAYMENT_CONFIG, isPaymentConfigPlaceholder } from '../config/paymentConfig';
import {
  BRAND_INFO,
  PageId,
  SUBSCRIPTION_FAQS,
  SUBSCRIPTION_PLANS,
  SubscriptionPlan,
} from '../data/iatxPortalData';
import { requestCollegeDeciderSection } from '../features/collegeDecider/ExtraFeaturePanels';
import { trackEvent } from '../services/analytics';
import { loadUserPayments, type UserPaymentRecord } from '../services/support';
import { THEME_CLASSES } from '../theme/cardTheme';
import { CheckoutModal } from './CheckoutModal';
import { useFirebase } from './FirebaseProvider';
import { useNsicgpConfig, type NsicgpButtonMode } from './NsicgpConfigProvider';
import { NsicgpTermsAccordion } from './NsicgpTermsAccordion';
import { consumeNsicgpSupportPopupRequest } from './PeakEnrollModal';

interface SubscriptionPageProps {
  onNavigatePage: (page: PageId) => void;
}

const bentoCardStyle: React.CSSProperties = {
  background: 'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'rgba(255, 255, 255, 0.11)',
  borderRadius: '16px',
  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 14px 30px -16px rgba(0, 0, 0, 0.88)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  minHeight: '138px',
};

const DISPLAY_NAME_MAP: Record<SubscriptionPlan['id'], string> = {
  free: 'IATX Edge Free Access',
  nsicgp: 'NSICGP Paid Guide',
};

const SHORT_LABEL_MAP: Record<SubscriptionPlan['id'], string> = {
  free: 'Free',
  nsicgp: 'Paid Guide',
};

const FORMAT_MAP: Record<SubscriptionPlan['id'], string> = {
  free: '10 Degrees, Directory & Checklists',
  nsicgp: 'Telegram, Discord, PDFs & ML Group',
};

const STARTER_DELIVERABLES = [
  'Telegram & Discord Separate group access',
  'Counselling resources',
  'Choice filling PDF',
  'IISER guidance materials',
  'Post-IISER career guidance resources + Free ML Group Access',
];

type SubscriptionSidebarTab = 'paid' | 'free';

interface FreeResourceCardItem {
  id: string;
  page: PageId;
  title: string;
  subline: string;
  description: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
  imageFit: 'contain' | 'cover';
  imagePosition?: 'center' | 'top';
}

interface FreeResourceSectionGroup {
  id: string;
  title: string;
  subtitle: string;
  icon: 'compass' | 'graduation' | 'book';
  cards: FreeResourceCardItem[];
}

const FREE_RESOURCE_SECTIONS: FreeResourceSectionGroup[] = [
  {
    id: 'campuses-notices-videos',
    title: 'Campuses, Notices & Video Guides',
    subtitle: '12 IISER & Science Campuses directory, official alerts, and video walkthroughs.',
    icon: 'graduation',
    cards: [
      {
        id: 'free-institutes',
        page: 'institutes',
        title: 'Institutes Directory',
        subline: '12 Campuses · Cutoffs, Fees & Seats',
        description:
          'Compare all 7 IISERs, IISc Bangalore, CMI, IACS Kolkata, IIT Madras, and IIT Guwahati in one place.',
        ctaLabel: 'Browse 12 Institutes',
        imageSrc: '/assets/aistudio/image_428480ec.png',
        imageAlt: 'Institutes Directory map pin across India',
        imageFit: 'cover',
      },
      {
        id: 'free-notice-board',
        page: 'notice-board',
        title: 'Admission Notice Board',
        subline: 'IAT, NEST & JEE Live Alerts',
        description:
          'Stay updated on preference-locking windows, NEST EOI reminders, and central category certificate rules.',
        ctaLabel: 'View Notice Board',
        imageSrc: '/assets/aistudio/Festive_IISER_Administrative_Complex_Cutout_c71fe2e6.png',
        imageAlt: 'Admission Notice Board campus landmark',
        imageFit: 'contain',
      },
      {
        id: 'free-video-library',
        page: 'home',
        title: '143+ Anand IISERwallah Guides',
        subline: 'Strategy, PCB/PCM & Campus Tours',
        description:
          'Free YouTube video guides covering mock analysis, subject balancing, and post-IISER academic pathways.',
        ctaLabel: 'Browse Video Guides',
        imageSrc: '/assets/aistudio/Virtual_Classroom_Growth_Sticker__1__0801579f.png',
        imageAlt: 'Anand IISERwallah video guides library',
        imageFit: 'contain',
      },
    ],
  },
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

interface NsicgpSupportSplitCardProps {
  variant: 'inline' | 'modal';
  buttonMode: NsicgpButtonMode;
  priceLabel: string;
  buttonLabel: string;
  discountPercent: number;
  showDiscountBadge: boolean;
  isSubscribed: boolean;
  isDemoMode: boolean;
  isSignedIn: boolean;
  userEmail: string | null;
  userEmailVerified: boolean;
  copiedLink: boolean;
  payments: UserPaymentRecord[];
  onStartPurchase: () => void;
  onOpenCollegeSpace: () => void;
  onCopyLink: () => void;
  onCloseModal?: () => void;
}

/**
 * Shared NSICGP Counselling Support 2027 split card (silver halftone left |
 * deep dark Heavy Price Drop right). Rendered both inline on SubscriptionPage
 * and inside the auto-opening popup modal so design, buttons, and admin-synced
 * values always remain 100% identical.
 */
function NsicgpSupportSplitCard({
  variant,
  buttonMode,
  priceLabel,
  buttonLabel,
  discountPercent,
  showDiscountBadge,
  isSubscribed,
  isDemoMode,
  isSignedIn,
  userEmail,
  userEmailVerified,
  copiedLink,
  payments,
  onStartPurchase,
  onOpenCollegeSpace,
  onCopyLink,
  onCloseModal,
}: NsicgpSupportSplitCardProps) {
  const [nsicgpDetailsOpen, setNsicgpDetailsOpen] = useState(false);
  const isModal = variant === 'modal';

  const statusNote = isSubscribed ? (
    <div className="flex items-start gap-2 text-[11.5px] sm:text-xs text-emerald-300 leading-relaxed">
      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        <strong>Active Verified Subscription:</strong> Your {PAYMENT_CONFIG.product.shortName} access is unlocked for this account.
      </span>
    </div>
  ) : (
    <div className="flex items-start gap-2 text-[11.5px] sm:text-xs text-zinc-300/80 leading-relaxed">
      <Lock className="w-3.5 h-3.5 shrink-0 text-emerald-400/80 mt-0.5" aria-hidden="true" />
      <span>
        {isSignedIn
          ? userEmailVerified
            ? `Signed in as ${userEmail}. Paid counselling unlocks after manual verification of your Google Form submission.`
            : `Signed in as ${userEmail} (email unverified). Verify your email to proceed.`
          : 'Login required to subscribe via Google Form. Free tools require zero login.'}
      </span>
    </div>
  );

  return (
    <div className="obsidian-supra-green-shimmer-shell rounded-[28px] w-full">
      <div className="relative rounded-[26px] overflow-hidden bg-[#070709] w-full z-10">
        <span aria-hidden="true" className="obsidian-supra-green-shimmer-sheen z-0 pointer-events-none" />

        {isModal && onCloseModal && (
          <button
            type="button"
            onClick={onCloseModal}
            aria-label="Close NSICGP Counselling Support popup"
            className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-black/65 hover:bg-black/90 active:scale-95 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-md shadow-lg"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch relative z-10">
        {/* LEFT HALF — Refined Silver Halftone Surface */}
        <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-[#23262e] via-[#15171d] to-[#0e1014] lg:border-r lg:border-white/[0.08] p-5 sm:p-7 flex flex-col justify-between">
          {/* Subtle brushed silver halftone pattern */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60 bg-[radial-gradient(rgba(228,228,231,0.16)_1px,transparent_1.15px)] [background-size:10px_10px] [mask-image:radial-gradient(ellipse_85%_80%_at_18%_12%,#000_0%,rgba(0,0,0,0.45)_52%,transparent_100%)]"
          />
          {/* Delicate metallic top highlight + emerald rim kiss */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_55%_at_10%_0%,rgba(255,255,255,0.09),transparent_65%),radial-gradient(ellipse_55%_45%_at_95%_100%,rgba(16,185,129,0.12),transparent_70%)]"
          />

          <div className="relative z-10 space-y-4">
            {/* Heading Block */}
            <div className={isModal ? 'pr-10 lg:pr-0' : ''}>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-2">
                <span className="font-mono text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-300">
                  {buttonMode === 'book_now'
                    ? '2027 Booking Open Now'
                    : '2027 Advance Booking Open'}
                </span>
                <span className="text-zinc-500" aria-hidden="true">·</span>
                <span className="font-mono text-[10.5px] sm:text-[11px] text-zinc-300/80">
                  Counselling begins 7 June 2027
                </span>
              </div>
              <h2
                id={isModal ? 'nsicgp-support-modal-title' : undefined}
                className="font-display text-xl sm:text-[26px] font-bold text-white leading-[1.15] tracking-[-0.025em]"
              >
                NSICGP Counselling Support 2027
              </h2>
              <p className={`${isModal ? 'block' : 'hidden md:block'} mt-2 text-[13px] sm:text-[13.5px] text-zinc-300/85 leading-relaxed max-w-lg`}>
                {buttonMode === 'book_now'
                  ? `Season 2 booking is open at ${priceLabel}.`
                  : `Season 2 advance booking is open at ${priceLabel}.`}{' '}
                One-time support via Google Form with everything included below:
              </p>
            </div>

            {/* Mobile Compact Price-Drop Strip (keeps the sticker & big price right on mobile) */}
            <div className="lg:hidden rounded-2xl bg-[#070709] border border-emerald-500/35 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-emerald-400 font-semibold">
                  Price Dropped · One-Time
                </p>
                <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                  <span className="font-display text-[34px] font-black text-white leading-none tracking-[-0.04em] tabular-nums">
                    {priceLabel}
                  </span>
                  {showDiscountBadge && discountPercent > 0 && (
                    <span className="font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
                      {discountPercent}% OFF
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-zinc-400 font-mono">
                  Season 2 · No recurring fees
                </p>
              </div>
              <img
                src="/assets/aistudio/Heavy_Price_Drop_Sale_Illustration__1__c45ae5bb.png"
                alt="Heavy price drop on NSICGP Season 2"
                className="w-28 sm:w-36 h-auto object-contain shrink-0 drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
              />
            </div>

            {/* Active subscriber status on mobile (inline mode only; modal shows full status footer) */}
            {!isModal && isSubscribed && (
              <div className="md:hidden flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Active Verified Subscription unlocked.</span>
              </div>
            )}

            {/* Deliverables List (Always shown on desktop; also always shown inside the popup modal on mobile) */}
            <div className={`${isModal ? 'block' : 'hidden md:block'} space-y-3 pt-1`}>
              <ul className="space-y-2 text-[12.5px] sm:text-[13px] text-zinc-100/90">
                {STARTER_DELIVERABLES.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 w-4 h-4 rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 text-emerald-300" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="text-[11.5px] sm:text-xs text-zinc-400 leading-relaxed pt-0.5">
                College Space degrees, CGPA calculator, and the 12-campus directory stay 100% free and open now.
              </p>
            </div>

            {/* Primary Action Row */}
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                id={isModal ? 'nsicgp-modal-primary-btn' : undefined}
                onClick={onStartPurchase}
                className="btn-nsicgp-white-price inline-flex w-full sm:w-auto items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 text-sm sm:text-[15.5px] font-bold group cursor-pointer whitespace-nowrap"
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

              {showDiscountBadge && discountPercent > 0 && (
                <button
                  type="button"
                  onClick={onStartPurchase}
                  className="nsicgp-discount-pill px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 tabular-nums"
                >
                  <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{discountPercent}% OFF</span>
                </button>
              )}

              {!isModal && (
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
              )}
            </div>

            {/* Secondary Links Row (Desktop always; both mobile & desktop in modal mode) */}
            <div className={`${isModal ? 'flex' : 'hidden md:flex'} flex-wrap items-center gap-2`}>
              <button
                type="button"
                onClick={onOpenCollegeSpace}
                className="btn-quick-green-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
              >
                <span>Open Free College Space</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onCopyLink}
                className="btn-outline-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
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

            {/* Inline mobile-only collapsible Read details drawer */}
            {!isModal && (
              <div
                id="nsicgp-mobile-details"
                className={`md:hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                  nsicgpDetailsOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="pt-3 mt-1 border-t border-white/[0.1] space-y-3">
                    <p className="text-[13px] text-zinc-300/85 leading-relaxed">
                      {buttonMode === 'book_now'
                        ? `Season 2 booking is open at ${priceLabel}.`
                        : `Season 2 advance booking is open at ${priceLabel}.`}{' '}
                      Counselling begins 7 June 2027. One-time support via Google Form includes:
                    </p>

                    <ul className="space-y-1.5 text-[12.5px] text-zinc-100/90">
                      {STARTER_DELIVERABLES.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                            <Check className="w-2 h-2 text-emerald-300" strokeWidth={3} aria-hidden="true" />
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                      Looking for College Space degrees, CGPA calculator, or the 12-campus directory? All of those are 100% free and open now.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={onOpenCollegeSpace}
                        className="btn-quick-green-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium cursor-pointer"
                      >
                        <span>Free College Space</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={onCopyLink}
                        className="btn-outline-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium cursor-pointer"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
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

                    <div className="pt-3 border-t border-white/[0.1] space-y-2">
                      {statusNote}
                      {isDemoMode && (
                        <span className="inline-block font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          MANUAL FORM · Placeholder Link
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Terms & Conditions expandable drawer (Desktop always; mobile+desktop in modal mode) */}
            <div className={isModal ? 'block' : 'hidden md:block'}>
              <NsicgpTermsAccordion compact />
            </div>
          </div>

          {/* Footer Gate Inside Left Half (Desktop always; mobile+desktop in modal mode) */}
          <div className={`${isModal ? 'flex' : 'hidden md:flex'} relative z-10 mt-5 pt-4 border-t border-white/[0.1] flex-col gap-2`}>
            {statusNote}
            {isDemoMode && (
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-amber-300">
                MANUAL FORM · Placeholder Link
              </span>
            )}
          </div>

          {!isModal && payments.length > 0 && (
            <div className="relative z-10 mt-3 rounded-xl bg-black/35 border border-white/[0.1] p-3 space-y-1.5 backdrop-blur-sm">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-300">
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

        {/* RIGHT HALF — Deep Dark Price-Drop Showcase (Desktop) */}
        <div className={`hidden lg:flex lg:col-span-5 relative flex-col justify-between bg-[#070709] p-6 xl:p-7 overflow-hidden`}>
          {/* Very subtle emerald ambient rim strictly behind sticker */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_28%,rgba(16,185,129,0.14),transparent_72%)]"
          />

          {/* Top Editorial Tagline */}
          <div className={`relative z-10 flex items-center justify-between text-[11px] font-mono text-zinc-400 ${isModal ? 'pr-10' : ''}`}>
            <span className="uppercase tracking-[0.12em] text-emerald-400 font-semibold">
              Heavy Price Drop
            </span>
            <span>Season 2 · 2027</span>
          </div>

          {/* Heavy Price Drop Sticker Artwork */}
          <div className="relative z-10 my-4 flex items-center justify-center">
            <img
              src="/assets/aistudio/Heavy_Price_Drop_Sale_Illustration__1__c45ae5bb.png"
              alt="Heavy price drop illustration for NSICGP Season 2"
              className="w-full max-w-[300px] h-auto object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.75)]"
            />
          </div>

          {/* Editorial Luxury Price Block */}
          <div className="relative z-10 pt-5 border-t border-white/[0.08] space-y-2.5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-400">
                  One-time counselling fee
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-[54px] xl:text-[60px] font-black leading-[0.9] tracking-[-0.045em] text-white tabular-nums">
                    {priceLabel}
                  </span>
                </div>
              </div>

              {showDiscountBadge && discountPercent > 0 && (
                <div className="text-right pb-1 shrink-0">
                  <span className="inline-block font-mono text-xs font-bold text-emerald-300 border border-emerald-500/40 bg-emerald-500/10 rounded-lg px-2.5 py-1 tabular-nums">
                    {discountPercent}% OFF
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
              <span>No recurring billing</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>7 June 2027</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);
}

export function SubscriptionPage({ onNavigatePage }: SubscriptionPageProps) {
  const [activeSection, setActiveSection] = useState<SubscriptionSidebarTab>('paid');
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlan['id']>('nsicgp');
  const [openFaqId, setOpenFaqId] = useState<string | null>(SUBSCRIPTION_FAQS[0].id);
  const [copiedLink, setCopiedLink] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [payments, setPayments] = useState<UserPaymentRecord[]>([]);
  const supportModalRef = useRef<HTMLDivElement>(null);

  const { user, hasActiveSubscription, openAuthModal } = useFirebase();
  const { config, priceLabel, buttonLabel } = useNsicgpConfig();
  const isSubscribed = hasActiveSubscription(PAYMENT_CONFIG.product.id);
  const isDemoMode = isPaymentConfigPlaceholder();

  const dynamicPlans = SUBSCRIPTION_PLANS.map((plan) =>
    plan.isPaid ? { ...plan, price: priceLabel } : plan
  );
  const selectedPlan =
    dynamicPlans.find((plan) => plan.id === selectedPlanId) ?? dynamicPlans[1] ?? dynamicPlans[0];
  const totalFreeCardsCount =
    FREE_RESOURCE_SECTIONS.reduce((sum, group) => sum + group.cards.length, 0) + 5;

  const handleSelectSidebarTab = (tab: SubscriptionSidebarTab) => {
    setActiveSection(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Consume one-shot handoff flag strictly when arriving from PeakEnrollModal's white Enroll Now button
  useEffect(() => {
    if (consumeNsicgpSupportPopupRequest()) {
      setSupportModalOpen(true);
    }
  }, []);

  // Body scroll lock, Escape dismissal, and focus trap while the auto-opened support popup is visible
  useEffect(() => {
    if (!supportModalOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSupportModalOpen(false);
        return;
      }
      if (e.key === 'Tab' && supportModalRef.current) {
        const focusable = supportModalRef.current.querySelectorAll<HTMLElement>(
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
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      supportModalRef.current?.querySelector<HTMLElement>('#nsicgp-modal-primary-btn')?.focus();
    }, 60);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [supportModalOpen]);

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
    // Dismiss the support popup first so auth/checkout modals never visually stack
    setSupportModalOpen(false);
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

  const handleOpenCollegeSpace = () => {
    setSupportModalOpen(false);
    onNavigatePage('college-space');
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
    <div className="min-h-screen bg-obsidian-grid relative overflow-x-clip">
      {/* FIXED LEFT SIDEBAR (Desktop only, unscrollable, scoped strictly to Subscription page) */}
      <aside
        aria-label="Subscription sections"
        className="hidden [@media(min-width:1024px)_and_(min-height:500px)]:flex fixed top-16 left-0 bottom-0 z-20 w-[248px] flex-col justify-between overflow-hidden border-r border-white/[0.08] bg-[#09090B]/95 backdrop-blur-xl px-4 py-6"
      >
        <div className="space-y-6">
          <div className="px-2 space-y-1">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-zinc-500">
              Subscription Portal
            </p>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-white">
              Plans &amp; Resources
            </h2>
          </div>

          <nav aria-label="Choose Paid Subscriptions or Free Resources" className="space-y-2.5">
            {activeSection === 'paid' ? (
              <div className="bento-decider-shell rounded-xl w-full">
                <button
                  type="button"
                  onClick={() => handleSelectSidebarTab('paid')}
                  aria-current="page"
                  className="relative z-10 w-full rounded-[10px] overflow-hidden bg-[#0c0d14] p-3 text-left transition-all cursor-pointer flex items-start gap-3 border border-blue-500/30"
                >
                  <span aria-hidden="true" className="bento-decider-sheen z-0 pointer-events-none" />
                  <span className="relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400 border border-blue-400/35 shadow-[0_0_12px_rgba(59,130,246,0.35)]">
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="relative z-10 min-w-0">
                    <span className="block font-display text-[13.5px] font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
                      Paid Subscriptions
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-blue-200/90">
                      NSICGP Guide · {priceLabel}
                    </span>
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('paid')}
                className="w-full rounded-xl p-3 text-left transition-all cursor-pointer border border-white/[0.07] bg-[#0c0d12] text-zinc-400 hover:text-zinc-200 hover:bg-[#14151d] hover:border-white/[0.14] flex items-start gap-3 shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-400">
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-[13.5px] font-semibold leading-tight text-zinc-300">
                    Paid Subscriptions
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-zinc-500">
                    NSICGP Guide · {priceLabel}
                  </span>
                </span>
              </button>
            )}

            {activeSection === 'free' ? (
              <div className="bento-decider-shell rounded-xl w-full">
                <button
                  type="button"
                  onClick={() => handleSelectSidebarTab('free')}
                  aria-current="page"
                  className="relative z-10 w-full rounded-[10px] overflow-hidden bg-[#0c0d14] p-3 text-left transition-all cursor-pointer flex items-start gap-3 border border-blue-500/30"
                >
                  <span aria-hidden="true" className="bento-decider-sheen z-0 pointer-events-none" />
                  <span className="relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400 border border-blue-400/35 shadow-[0_0_12px_rgba(59,130,246,0.35)]">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="relative z-10 min-w-0">
                    <span className="block font-display text-[13.5px] font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
                      Free Resources
                    </span>
                    <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-blue-200/90">
                      {totalFreeCardsCount} Free Tools · ₹0 Always
                    </span>
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('free')}
                className="w-full rounded-xl p-3 text-left transition-all cursor-pointer border border-white/[0.07] bg-[#0c0d12] text-zinc-400 hover:text-zinc-200 hover:bg-[#14151d] hover:border-white/[0.14] flex items-start gap-3 shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-400">
                  <Layers className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-[13.5px] font-semibold leading-tight text-zinc-300">
                    Free Resources
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] tabular-nums text-zinc-500">
                    {totalFreeCardsCount} Free Tools · ₹0
                  </span>
                </span>
              </button>
            )}
          </nav>
        </div>

        {/* Concise fixed bottom summary inside unscrollable sidebar */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0d12] p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {activeSection === 'paid'
                ? isSubscribed
                  ? 'NSICGP Active'
                  : 'Season 2 Booking Open'
                : 'Zero Login Required'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {activeSection === 'paid'
              ? `One-time ${priceLabel} pass via Google Form. Counselling starts 7 June 2027.`
              : 'Every calculator, directory, roadmap, and checklist below stays 100% free.'}
          </p>
        </div>
      </aside>

      {/* RIGHT SCROLLABLE PAGE CONTENT */}
      <div className="min-w-0 [@media(min-width:1024px)_and_(min-height:500px)]:ml-[248px]">
        {/* Sleek Minimalist Corner Header */}
        <section className="arctic-top-section arctic-top-zone border-b border-white/[0.06] bg-white/[0.01]">
          <div className={`${THEME_CLASSES.container} py-2 sm:py-2.5`}>
            {activeSection === 'paid' ? (
              <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                      Paid Subscription
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="font-mono text-[10.5px] text-zinc-400">
                      Season 2 ({priceLabel} one-time)
                    </span>
                  </div>
                  <h1 className="font-display text-sm sm:text-base font-bold text-white tracking-tight leading-tight">
                    NSICGP Paid Guide &amp; Counselling
                  </h1>
                </div>
                <p className="text-[11px] sm:text-xs text-zinc-400 leading-tight sm:text-right">
                  By {BRAND_INFO.creatorName} ({BRAND_INFO.creatorInstitution}) · Telegram/Discord, choice PDF &amp; career group
                </p>
              </div>
            ) : (
              <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                      Free Resources
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="font-mono text-[10.5px] text-zinc-400">
                      {totalFreeCardsCount} Tools · ₹0 Always
                    </span>
                  </div>
                  <h1 className="font-display text-sm sm:text-base font-bold text-white tracking-tight leading-tight">
                    Free Resources &amp; Platform Tools
                  </h1>
                </div>
                <p className="text-[11px] sm:text-xs text-zinc-400 leading-tight sm:text-right">
                  Zero login or payment required across all free tools
                </p>
              </div>
            )}

            {/* Mobile & Tablet Switcher (< 1024px) */}
            <div className="mt-2 [@media(min-width:1024px)_and_(min-height:500px)]:hidden max-w-md mx-auto grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0c0d12] border border-white/[0.1]">
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('paid')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeSection === 'paid'
                    ? 'relative overflow-hidden bg-gradient-to-r from-blue-950 via-[#101322] to-blue-950 text-white border border-blue-400/50 shadow-[0_0_16px_rgba(59,130,246,0.35)]'
                    : 'bg-[#0c0d12] text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                <span>Paid ({priceLabel})</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectSidebarTab('free')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeSection === 'free'
                    ? 'relative overflow-hidden bg-gradient-to-r from-blue-950 via-[#101322] to-blue-950 text-white border border-blue-400/50 shadow-[0_0_16px_rgba(59,130,246,0.35)]'
                    : 'bg-[#0c0d12] text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                <span>Free Resources</span>
              </button>
            </div>
          </div>
        </section>

        {activeSection === 'paid' ? (
          <>
            {/* PAID SUBSCRIPTIONS: NSICGP Main Content with minimal top padding so card sits high */}
            <section className={`${THEME_CLASSES.container} pt-3 pb-8 sm:pt-4 sm:pb-12`}>
              <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {/* First Box (Top): NSICGP Paid Guide — Unified Split Card */}
                <div className="md:col-span-12">
                  <NsicgpSupportSplitCard
                    variant="inline"
                    buttonMode={config.buttonMode}
                    priceLabel={priceLabel}
                    buttonLabel={buttonLabel}
                    discountPercent={config.discountPercent}
                    showDiscountBadge={config.showDiscountBadge}
                    isSubscribed={isSubscribed}
                    isDemoMode={isDemoMode}
                    isSignedIn={Boolean(user)}
                    userEmail={user?.email ?? null}
                    userEmailVerified={Boolean(user?.emailVerified)}
                    copiedLink={copiedLink}
                    payments={payments}
                    onStartPurchase={handleStartPurchase}
                    onOpenCollegeSpace={handleOpenCollegeSpace}
                    onCopyLink={handleCopyLink}
                  />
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
                        onClick={() => handleSelectSidebarTab('free')}
                        className="btn-shimmer-action w-full py-3 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 group cursor-pointer"
                      >
                        <span>Browse All Free Cards</span>
                        <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="font-display text-xs font-bold text-white">
                        Looking for Free Cards &amp; Tools?
                      </p>
                      <p className="text-[11.5px] text-zinc-400 leading-snug">
                        Switch to Free Resources to browse all {totalFreeCardsCount} free tools.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSidebarTab('free')}
                      className="btn-outline-pill px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      Open Free
                    </button>
                  </div>
                </div>

                {/* DESKTOP BENTO GRID (md and above) */}
                <div className="hidden md:contents">
                  {/* Left Column */}
                  <div className="md:col-span-6 flex flex-col gap-4">
                    {/* Card 1: Free Core Platform Summary */}
                    <div className="bento-dark-card rounded-2xl p-5 text-center flex flex-col items-center">
                      <DarkCrownGlyph />
                      <h2 className="mt-3 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-white">
                        Free Forever Core Tools
                      </h2>
                      <p className="mt-1.5 text-[13px] text-zinc-400 leading-relaxed max-w-xs">
                        All <strong className="text-zinc-200">10 College Space degrees</strong>, the{' '}
                        <strong className="text-zinc-200">12-campus directory</strong>, and IAT/NEST checklists require zero payment.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSelectSidebarTab('free')}
                        className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 group"
                      >
                        <Sparkles
                          className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-12"
                          aria-hidden="true"
                        />
                        <span>Browse All Free Cards</span>
                      </button>
                    </div>

                    {/* Card 3: Free vs Paid Guide Radio Switcher */}
                    <div className="bento-dark-card rounded-2xl p-5">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h3 className="font-display text-sm font-bold text-white">
                          NSICGP Paid vs. Free Access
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
                                  {plan.isPaid ? 'Advance Booking Open' : 'Open Now'}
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
                          onClick={() => handleSelectSidebarTab('free')}
                          className="btn-quick-green-pill mt-4 w-full py-2.5 px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                        >
                          <span>Open Free Resources Section</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="md:col-span-6 flex flex-col gap-4">
                    {/* Card 2: Compact NSICGP vs Free Toggle Card */}
                    <div className="bento-dark-toggle-card rounded-2xl p-5">
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.06] border border-white/[0.08]">
                        {(['nsicgp', 'free'] as const).map((tierId) => {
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
                          / {selectedPlan.isPaid ? 'one-time · begins 7 June 2027' : 'no signup or payment'}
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
                          onClick={() => handleSelectSidebarTab('free')}
                          className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                        >
                          <span>View Free Resource Cards</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
                        * No recurring subscriptions. Season 2 advance booking is open at {priceLabel} via Google Form; counselling begins 7 June 2027.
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
                          onClick={() => handleSelectSidebarTab('free')}
                          className="btn-shimmer-action mt-4 w-full py-2.5 px-4 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 group cursor-pointer"
                        >
                          <span>Open Free Resources</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      )}

                      <p className="mt-2 text-center text-[11px] text-zinc-500">
                        {selectedPlan.isPaid
                          ? `Season 2 advance booking is open at ${priceLabel}. Counselling begins 7 June 2027.`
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

            {/* Compact Frequently Asked Questions (Paid & Comparison) */}
            <section className={`${THEME_CLASSES.container} pb-14 sm:pb-20`}>
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="text-center space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Frequently Asked Questions
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400">
                    Clear answers on NSICGP booking &amp; free tools.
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
          </>
        ) : (
          /* FREE RESOURCES TAB: Sectioned Free Cards Matching Platform Sections */
          <section className={`${THEME_CLASSES.container} pt-3.5 pb-10 sm:pt-4 sm:pb-12 space-y-10 sm:space-y-12`}>
            <div className="max-w-5xl mx-auto space-y-10 sm:space-y-12">
              {/* EXCLUSIVE Counselling Features: Exact 3 FREE cards mirrored from CounsellingHelpPage */}
              <div className="space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px] uppercase tracking-wider font-semibold">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>100% Free · Exclusive Tools</span>
                    </div>
                    <h2 className="arctic-top-heading font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
                      EXCLUSIVE Counselling Features
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Flagship interactive tools mirrored directly from our Exclusive Counselling suite.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">
                    3 resources
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
                  {/* 1. Free IAT/JEE Roadmap Generator (LIVE + Bigger FREE tag) */}
                  <button
                    type="button"
                    onClick={() => onNavigatePage('roadmap-generator')}
                    style={bentoCardStyle}
                    className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                    >
                      <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                    </span>

                    <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-20 sm:pr-24">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-emerald-400 text-zinc-950 font-display text-[13px] sm:text-[14px] font-black uppercase tracking-wider leading-none shadow-[0_2px_10px_rgba(52,211,153,0.4)]">
                          FREE
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                          LIVE
                        </span>
                      </div>
                      <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                        IAT/JEE Roadmap Generator
                      </span>
                      <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                        Build a personalized study roadmap for IAT &amp; JEE prep at zero cost.
                      </span>
                    </div>

                    <img
                      src="/assets/aistudio/Neoclassical_University_Hall_Sticker__1__32d368f6.png"
                      alt="University hall illustration"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[96px] sm:w-[108px] h-auto -bottom-3 -right-2"
                    />
                  </button>

                  {/* 2. FREE IAT-27 Rank Predictor */}
                  <button
                    type="button"
                    onClick={() => onNavigatePage('rank-predictor')}
                    style={bentoCardStyle}
                    className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                    >
                      <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                    </span>

                    <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                          FREE
                        </span>
                      </div>
                      <span className="font-display font-bold tracking-tight block text-[19px] sm:text-[20px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                        IAT-27 Rank Predictor
                      </span>
                      <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                        Estimate your IAT 2027 rank &amp; safe IISER campus targets from marks.
                      </span>
                    </div>

                    <img
                      src="/assets/aistudio/Rank_Predictor_Achievement_Analytics__1__f35e37d8.png"
                      alt="Rank predictor leaderboard and upward growth sticker"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[124px] sm:w-[138px] h-auto -bottom-2.5 right-2.5"
                    />
                  </button>

                  {/* 3. Alternate Career Guidance */}
                  <button
                    type="button"
                    onClick={() => {
                      requestCollegeDeciderSection('alternate_careers');
                      onNavigatePage('college-decider');
                    }}
                    style={bentoCardStyle}
                    className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                    >
                      <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                    </span>

                    <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                          FREE
                        </span>
                      </div>
                      <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                        Alternate Career Guidance
                      </span>
                      <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                        Explore strong science, tech, biotech, and policy degree backups beyond IISER.
                      </span>
                    </div>

                    <img
                      src="/assets/aistudio/Career_Paths_Crossroads_Sticker__1__3c50fce0.png"
                      alt="Student at career paths crossroads illustration"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[132px] sm:w-[148px] h-auto -bottom-2 -right-2"
                    />
                  </button>
                </div>
              </div>

              {/* Secondary Section: College Tools (College Space + Internship Hunt in similar bento theme) */}
              <div className="space-y-4 sm:space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px] uppercase tracking-wider font-semibold">
                      <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>100% Free · Degree &amp; Research</span>
                    </div>
                    <h2 className="arctic-top-heading font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
                      College Tools
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Curated undergraduate degree workspaces and selected research &amp; industry internship openings.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">
                    2 resources
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
                  {/* 1. College Space (Obsidian Green Shimmer Theme) */}
                  <div
                    className="obsidian-supra-green-shimmer-shell h-full w-full overflow-hidden"
                    style={{ borderRadius: '16px' }}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigatePage('college-space')}
                      style={{
                        ...bentoCardStyle,
                        borderWidth: 0,
                        borderStyle: 'none',
                        borderColor: 'transparent',
                        borderRadius: '14px',
                      }}
                      className="group relative z-10 overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:brightness-[1.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      <span aria-hidden="true" className="obsidian-supra-green-shimmer-sheen z-0 pointer-events-none" />

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                      >
                        <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                      </span>

                      <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                            FREE
                          </span>
                        </div>
                        <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                          College Space
                        </span>
                        <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-300 line-clamp-2">
                          Degree workspace directory with roadmaps, lab tools &amp; SGPA/CGPA calculator.
                        </span>
                      </div>

                      <img
                        src="/assets/aistudio/image__3__38b2241e.png"
                        alt="College Space campus and student illustration"
                        referrerPolicy="no-referrer"
                        className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[138px] sm:w-[156px] h-auto -bottom-2.5 right-1"
                      />
                    </button>
                  </div>

                  {/* 2. Internship Hunt */}
                  <button
                    type="button"
                    onClick={() => onNavigatePage('internship-hunt')}
                    style={bentoCardStyle}
                    className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                    >
                      <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                    </span>

                    <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                          FREE
                        </span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-purple-500/15 border border-purple-400/35 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-purple-300">
                          RESEARCH &amp; INDUSTRY
                        </span>
                      </div>
                      <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                        Internship Hunt
                      </span>
                      <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                        Selected listed internship openings in research and industry.
                      </span>
                    </div>

                    <img
                      src="/assets/aistudio/fg_8e535b5a.png"
                      alt="Student searching internships illustration"
                      referrerPolicy="no-referrer"
                      className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[138px] sm:w-[156px] h-auto -bottom-2.5 right-1"
                    />
                  </button>
                </div>
              </div>

              {FREE_RESOURCE_SECTIONS.map((group) => {
                const SectionIcon =
                  group.icon === 'compass'
                    ? Compass
                    : group.icon === 'graduation'
                      ? GraduationCap
                      : BookOpen;

                return (
                  <div key={group.id} className="space-y-4 sm:space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.08] pb-3.5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-emerald-400 font-mono text-[11px] uppercase tracking-wider font-semibold">
                          <SectionIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>100% Free · ₹0 Always</span>
                        </div>
                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
                          {group.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-400">{group.subtitle}</p>
                      </div>
                      <span className="font-mono text-xs text-zinc-500 tabular-nums">
                        {group.cards.length} {group.cards.length === 1 ? 'resource' : 'resources'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                      {group.cards.map((card) => (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => onNavigatePage(card.page)}
                          className="group w-full h-full p-3 flex flex-row sm:flex-col items-stretch gap-3 sm:gap-0 text-left cursor-pointer rounded-[12px] bg-gradient-to-b from-[#23252C] via-[#121318] to-[#050507] hover:from-[#2B2E38] hover:via-[#16181F] hover:to-[#07070A] border border-zinc-600/45 hover:border-zinc-500/70 shadow-[0_20px_42px_-16px_rgba(0,0,0,0.9)] hover:-translate-y-1 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                        >
                          <div className="relative w-[106px] sm:w-full self-stretch sm:self-auto min-h-[104px] sm:min-h-0 sm:aspect-[16/9] rounded-[8px] overflow-hidden bg-[#101116] border border-zinc-700/40 shrink-0">
                            <img
                              src={card.imageSrc}
                              alt={card.imageAlt}
                              loading="lazy"
                              decoding="async"
                              className={`w-full h-full ${
                                card.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                              } ${
                                card.imagePosition === 'top' ? 'object-top' : 'object-center'
                              } transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]`}
                            />
                          </div>

                          <div className="pt-0.5 sm:pt-3.5 px-0.5 flex flex-col flex-1 min-w-0 justify-between">
                            <div className="min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-display text-[14.5px] sm:text-[15.5px] font-bold text-white tracking-tight leading-snug">
                                  {card.title}
                                </h3>
                                <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                                  Free
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] sm:text-[11.5px] font-medium text-zinc-400 leading-tight">
                                {card.subline}
                              </p>
                              <p className="mt-2 text-[11.5px] sm:text-[12.5px] text-zinc-300/90 leading-relaxed line-clamp-3 sm:line-clamp-none">
                                {card.description}
                              </p>
                            </div>

                            <div className="mt-3 sm:mt-4">
                              <span className="w-full py-2 sm:py-2.5 px-3 rounded-[8px] bg-white text-black group-hover:bg-zinc-200 font-display text-[12px] sm:text-[13px] font-bold tracking-tight flex items-center justify-center gap-1.5 transition-colors">
                                <span>{card.ctaLabel}</span>
                                <ArrowRight
                                  className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Bottom CTA back to Paid Subscriptions (NSICGP) */}
              <div className="bento-dark-card rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-emerald-500/25">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-semibold">
                    <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Optional Seasonal Upgrade · Starts 7 June 2027</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                    Want the NSICGP Paid Guide ({priceLabel})?
                  </h3>
                  <p className="text-xs sm:text-[13px] text-zinc-400 max-w-2xl">
                    Switch back to Paid Subscriptions for Season 2 Telegram/Discord cohort access, structured choice-filling PDF, and career guidance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectSidebarTab('paid')}
                  className="btn-shimmer-action shrink-0 px-5 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Go to Paid Subscriptions</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Auto-opening NSICGP Counselling Support 2027 Popup (triggered strictly from PeakEnrollModal) */}
      {supportModalOpen && (
        <div
          ref={supportModalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="nsicgp-support-modal-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md p-3 sm:p-6 flex items-start sm:items-center justify-center animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSupportModalOpen(false);
            }
          }}
        >
          <div className="w-full max-w-4xl my-auto animate-in zoom-in-95 fade-in duration-200">
            <NsicgpSupportSplitCard
              variant="modal"
              buttonMode={config.buttonMode}
              priceLabel={priceLabel}
              buttonLabel={buttonLabel}
              discountPercent={config.discountPercent}
              showDiscountBadge={config.showDiscountBadge}
              isSubscribed={isSubscribed}
              isDemoMode={isDemoMode}
              isSignedIn={Boolean(user)}
              userEmail={user?.email ?? null}
              userEmailVerified={Boolean(user?.emailVerified)}
              copiedLink={copiedLink}
              payments={payments}
              onStartPurchase={handleStartPurchase}
              onOpenCollegeSpace={handleOpenCollegeSpace}
              onCopyLink={handleCopyLink}
              onCloseModal={() => setSupportModalOpen(false)}
            />
          </div>
        </div>
      )}

      <CheckoutModal isOpen={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
}
