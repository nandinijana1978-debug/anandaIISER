import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Bell,
  BellOff,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FolderKanban,
  Lock,
  Mail,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { PageId } from '../data/iatxPortalData';
import {
  formatFirestoreDate,
  loadMyPaymentClaims,
  loadStudentAnnouncements,
  loadStudentResources,
  submitPaymentClaim,
  type AnnouncementEntry,
  type PaymentClaimRecord,
  type PaymentMethod,
  type ResourceEntry,
} from '../services/sparkAdmin';
import {
  isResourcePopupMuted,
  loadMySharedResourceCards,
  setResourcePopupMuted,
  type SharedResourceCard,
} from '../services/sharedResourceCards';
import { submitEnquiry, submitFeedback, type FeedbackCategory } from '../services/support';
import {
  canAccessCollegeDecider,
  DEFAULT_ACCESS_CONFIG,
  loadDeciderAccessConfig,
} from '../features/collegeDecider/storage';
import type { DeciderAccessConfig } from '../features/collegeDecider/types';
import {
  loadMyCounsellingRequest,
  type CounsellingRequestRecord,
} from '../features/collegeDecider/workflowService';
import {
  buildStudentAnnouncementEvents,
  buildStudentCounsellingAlerts,
  buildStudentSubAlerts,
  getUnreadEvents,
  markChannelEventsSeen,
  markEventIdsSeen,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../services/localNotifications';
import { RedCountBadge } from './RedCountBadge';
import { THEME_CLASSES } from '../theme/cardTheme';
import { isSubscriptionUnexpired, useFirebase } from './FirebaseProvider';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import {
  SharedResourceCardView,
  getResourceCardSpanClass,
} from './SharedResourceCardView';
import { PWAInstallButton } from './PWAInstallButton';
import { MyCertificatesSection } from './MyCertificatesSection';

interface StudentDashboardPageProps {
  onNavigatePage: (page: PageId) => void;
  onSharedResourceCountChange?: (count: number) => void;
  scrollToSectionId?: string | null;
  onScrolledToSection?: () => void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  active: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
  approved: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
  pending: 'bg-amber-500/15 border-amber-400/30 text-amber-200',
  expired: 'bg-zinc-500/20 border-zinc-400/30 text-zinc-300',
  rejected: 'bg-red-500/15 border-red-400/30 text-red-200',
  suspended: 'bg-red-500/15 border-red-400/30 text-red-200',
};

export function StudentDashboardPage({
  onNavigatePage,
  onSharedResourceCountChange,
  scrollToSectionId,
  onScrolledToSection,
}: StudentDashboardPageProps) {
  const {
    user,
    authReady,
    profileReady,
    subscriptionsLoaded,
    accountStatus,
    careerCertUnread,
    clearCareerCertUnread,
    isAdmin,
    subscriptions,
    hasActiveSubscription,
    openAuthModal,
    resendVerificationEmail,
    refreshUserVerification,
    refreshSubscriptions,
    authBusy,
  } = useFirebase();
  const { config, priceLabel, buttonLabel } = useNsicgpConfig();

  const [claims, setClaims] = useState<PaymentClaimRecord[]>([]);
  const [resources, setResources] = useState<ResourceEntry[]>([]);
  const [sharedCards, setSharedCards] = useState<SharedResourceCard[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementEntry[]>([]);
  const [counsellingReqs, setCounsellingReqs] = useState<(CounsellingRequestRecord | null)[]>([]);
  const [notifTick, setNotifTick] = useState(0);
  const [deciderAccessConfig, setDeciderAccessConfig] =
    useState<DeciderAccessConfig>(DEFAULT_ACCESS_CONFIG);
  const [deciderAccessLoaded, setDeciderAccessLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [popupMuted, setPopupMuted] = useState(false);

  // Payment claim form
  const [claimMethod, setClaimMethod] = useState<PaymentMethod>('google_form');
  const [claimRef, setClaimRef] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [claimStatus, setClaimStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [claimSubmitting, setClaimSubmitting] = useState(false);

  // Support / Feedback form
  const [supportType, setSupportType] = useState<'enquiry' | 'feedback'>('enquiry');
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>('counselling');
  const [supportMsg, setSupportMsg] = useState('');
  const [supportStatus, setSupportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [supportBusy, setSupportBusy] = useState(false);

  const isSubscribed = hasActiveSubscription(PAYMENT_CONFIG.product.id);
  const isEligibleForDecider = canAccessCollegeDecider({
    authReady,
    profileReady,
    subscriptionsLoaded,
    accessLoaded: deciderAccessLoaded,
    user: user ? { uid: user.uid, emailVerified: user.emailVerified } : null,
    accountStatus,
    isSubscriber: isSubscribed,
    isAdmin,
    accessConfig: deciderAccessConfig,
  });
  const activeSub = subscriptions.find((s) => s.productId === PAYMENT_CONFIG.product.id);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const latestSubs = await refreshSubscriptions();
      const latestSubscribed =
        Boolean(user.emailVerified) &&
        accountStatus !== 'suspended' &&
        latestSubs.some(
          (sub) =>
            sub.productId === PAYMENT_CONFIG.product.id &&
            sub.status === 'active' &&
            isSubscriptionUnexpired(sub.expiryDate)
        );
      const [claimRows, resRows, annRows, sharedCardRows, accessCfg, beforeReq, afterReq] =
        await Promise.all([
          loadMyPaymentClaims(user.uid).catch(() => []),
          loadStudentResources(latestSubscribed).catch(() => []),
          loadStudentAnnouncements(latestSubscribed).catch(() => []),
          loadMySharedResourceCards(user.uid, latestSubscribed).catch(() => []),
          loadDeciderAccessConfig(true).catch(() => ({ ...DEFAULT_ACCESS_CONFIG })),
          loadMyCounsellingRequest(user.uid, 'before_exam').catch(() => null),
          loadMyCounsellingRequest(user.uid, 'after_exam').catch(() => null),
        ]);
      setClaims(claimRows);
      setResources(resRows);
      setAnnouncements(annRows);
      setSharedCards(sharedCardRows);
      setDeciderAccessConfig(accessCfg);
      setCounsellingReqs([beforeReq, afterReq]);
      setDeciderAccessLoaded(true);
      onSharedResourceCountChange?.(sharedCardRows.length);
    } finally {
      setLoading(false);
    }
  }, [user, accountStatus, refreshSubscriptions, onSharedResourceCountChange]);

  useEffect(() => {
    if (authReady && user) {
      void loadData();
    }
  }, [authReady, user, isSubscribed, loadData]);

  useEffect(() => {
    setPopupMuted(user ? isResourcePopupMuted(user.uid) : false);
  }, [user]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;
    const onNotif = () => setNotifTick((t) => t + 1);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotif);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotif);
  }, [user]);

  const unreadCounsellingAlerts = (() => {
    if (!user) return [];
    void notifTick;
    const all = buildStudentCounsellingAlerts(counsellingReqs, user.email);
    const unreadIds = new Set(
      getUnreadEvents(user.uid, 'student_counselling', all, false).map((e) => e.id)
    );
    return all.filter((a) => unreadIds.has(a.id));
  })();

  const unreadSubAlerts = (() => {
    if (!user) return [];
    void notifTick;
    const all = buildStudentSubAlerts(subscriptions);
    const unreadIds = new Set(
      getUnreadEvents(user.uid, 'student_sub', all, false).map((e) => e.id)
    );
    return all.filter((a) => unreadIds.has(a.id));
  })();

  const unreadAnnEvents = (() => {
    if (!user) return [];
    void notifTick;
    return getUnreadEvents(
      user.uid,
      'student_announcements',
      buildStudentAnnouncementEvents(announcements),
      true
    );
  })();

  const oneTimeBanners = [...unreadCounsellingAlerts, ...unreadSubAlerts];

  const handleTogglePopupMute = () => {
    if (!user) return;
    const next = !popupMuted;
    setResourcePopupMuted(user.uid, next);
    setPopupMuted(next);
  };

  const handleCopyUid = async () => {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;
    setClaimStatus(null);
    setClaimSubmitting(true);
    try {
      await submitPaymentClaim({
        userId: user.uid,
        userEmail: user.email,
        method: claimMethod,
        referenceId: claimRef,
        note: claimNote,
      });
      setClaimRef('');
      setClaimNote('');
      setClaimStatus({
        type: 'ok',
        text: 'Reference submitted as PENDING. Access is NOT activated automatically — the administrator will verify your Google Form submission manually and upgrade your account.',
      });
      const updated = await loadMyPaymentClaims(user.uid);
      setClaims(updated);
    } catch (err) {
      setClaimStatus({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Could not submit claim. Make sure your email is verified.',
      });
    } finally {
      setClaimSubmitting(false);
    }
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSupportStatus(null);
    setSupportBusy(true);
    try {
      if (supportType === 'enquiry') {
        await submitEnquiry({
          name: user.displayName || '',
          email: user.email || '',
          message: supportMsg,
        });
        setSupportStatus({ type: 'ok', text: 'Enquiry submitted securely.' });
      } else {
        await submitFeedback({
          userId: user.uid,
          category: fbCategory,
          message: supportMsg,
        });
        setSupportStatus({ type: 'ok', text: 'Feedback received — thank you!' });
      }
      setSupportMsg('');
    } catch (err) {
      setSupportStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send right now.',
      });
    } finally {
      setSupportBusy(false);
    }
  };

  useEffect(() => {
    if (!authReady || !user || !scrollToSectionId || scrollToSectionId === 'my-certificates') {
      return;
    }
    const timer = window.setTimeout(() => {
      document.getElementById(scrollToSectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onScrolledToSection?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [authReady, user, scrollToSectionId, onScrolledToSection]);

  if (!authReady) {
    return (
      <div className="min-h-[60vh] bg-obsidian-grid flex items-center justify-center p-6 text-sm text-zinc-400">
        Checking account session…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[70vh] bg-obsidian-grid flex items-center justify-center px-5 py-16">
        <div className="max-w-md w-full rounded-2xl bg-[#111114] border border-white/[0.12] p-6 sm:p-8 text-center space-y-4">
          <span className="w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.12] flex items-center justify-center mx-auto text-zinc-200">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">Student Dashboard</h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Sign in to view your subscription status, payment claims, announcements, and assigned resources. All 10 degree inventories and calculators remain free without login.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login', 'Sign in to access your Student Dashboard.')}
              className="flex-1 py-2.5 px-4 rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              Sign In / Sign Up
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('college-space')}
              className="py-2.5 px-4 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-sm font-medium hover:bg-white/[0.12] cursor-pointer"
            >
              Free Tools
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian-grid py-9 sm:py-12">
      <div className={`${THEME_CLASSES.container} space-y-6`}>
        {/* Top Profile Header */}
        <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
              Student Dashboard · /my-account
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {user.displayName || 'IATX Edge Student'}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
              <span>{user.email}</span>
              <span
                className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${
                  user.emailVerified
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/30 text-amber-200'
                }`}
              >
                {user.emailVerified ? 'Email Verified' : 'Email Unverified'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
              <span className="truncate max-w-[260px]">UID: {user.uid}</span>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="inline-flex items-center gap-1 text-zinc-300 hover:text-white cursor-pointer"
              >
                {copiedUid ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedUid ? 'Copied' : 'Copy UID'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigatePage('admin')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open Admin Panel</span>
              </button>
            )}
            {!user.emailVerified && (
              <>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void resendVerificationEmail()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-semibold hover:bg-amber-500/25 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resend Verification</span>
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void refreshUserVerification()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-xs font-medium hover:bg-white/[0.12] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Check Status</span>
                </button>
              </>
            )}
            <PWAInstallButton variant="account-header" />
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-xs font-medium hover:bg-white/[0.12] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Install IATX Edge App to Phone / PC Banner Card */}
        <PWAInstallButton variant="account-card" />

        {/* Red Career Certificate Ready Notification Box */}
        {careerCertUnread && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/45 bg-rose-950/45 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-400/35">
                <Award className="w-5 h-5 text-rose-300" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-rose-100">
                  Your Career certificate is ready to download!
                </p>
                <p className="text-xs text-rose-200/80 mt-0.5">
                  The admin granted website access to your verified landscape PDF and PNG certificate.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void clearCareerCertUnread();
                  document.getElementById('my-certificates')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition cursor-pointer"
              >
                View Certificate
              </button>
            </div>
          </div>
        )}

        {/* Stamped Halftone Subscriber Pass — compact rectangle on mobile, stamped card on desktop */}
        {isSubscribed && (
          <div className="aurora-subscriber-pass">
            {/* Mobile view: compact full-width low-height subscriber bar */}
            <div className="relative z-10 md:hidden px-3.5 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <BadgeCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-amber-50 truncate">
                  Verified Subscriber
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-300/15 border border-amber-200/35 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-200 shrink-0">
                Active
              </span>
            </div>

            {/* Desktop view: compact stamped membership card */}
            <div className="relative z-10 hidden md:block p-2.5">
              <div className="subscriber-stamp-inner px-4 py-3.5 flex items-center justify-between gap-6">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-amber-200/95">
                      Subscriber Pass · Verified Active
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h2 className="font-display text-lg font-bold text-white tracking-[-0.02em]">
                      {user.displayName || 'IATX Edge Subscriber'}
                    </h2>
                    <span className="text-xs text-stone-300/85 truncate">{user.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-right space-y-0.5 text-[11px]">
                    <div className="text-stone-300/80">
                      Plan:{' '}
                      <strong className="text-amber-50 font-semibold">
                        {PAYMENT_CONFIG.product.shortName}
                      </strong>
                    </div>
                    <div className="text-stone-300/80">
                      Valid:{' '}
                      <span className="font-mono text-amber-200 font-semibold">
                        {activeSub?.expiryDate ? String(activeSub.expiryDate) : 'Active'}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-stone-400">
                      ID: {(activeSub?.id || `${user.uid}_${PAYMENT_CONFIG.product.id}`).slice(0, 14)}
                    </div>
                  </div>

                  <div
                    aria-hidden="true"
                    className="subscriber-stamp-seal w-[72px] h-[72px] rounded-full bg-amber-300/[0.06] flex flex-col items-center justify-center text-center leading-tight shrink-0"
                  >
                    <span className="font-mono text-[8px] font-bold uppercase tracking-[0.14em] text-amber-200/90">
                      IATX
                    </span>
                    <span className="font-mono text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-amber-100 mt-0.5">
                      Verified
                    </span>
                    <span className="font-mono text-[7px] uppercase tracking-[0.14em] text-amber-200/80 mt-0.5">
                      Subscriber
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* One-Time Student Alerts (Counselling Sent, Resubmit Approved, Subscription Updates) */}
        {oneTimeBanners.length > 0 && (
          <div className="space-y-2.5" role="status" aria-live="polite">
            {oneTimeBanners.map((alert) => {
              const isSent = alert.kind === 'counselling_sent';
              const isAllowed = alert.kind === 'resubmit_allowed';
              const isApplied = alert.kind === 'resubmit_applied';
              const isDeclined = alert.kind === 'resubmit_declined';
              const isRevoked = alert.kind === 'resubmit_revoked';
              const styleClass =
                isSent || isApplied
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                  : isAllowed
                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-100'
                    : isDeclined || isRevoked
                      ? 'bg-red-500/15 border-red-400/40 text-red-100'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-100';
              return (
                <div
                  key={alert.id}
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${styleClass}`}
                >
                  <div className="space-y-1 min-w-0">
                    <p className="font-display text-sm sm:text-[15px] font-bold flex items-center gap-2">
                      {isSent ? (
                        <Mail className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      ) : isApplied ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
                      ) : isAllowed ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-sky-300" aria-hidden="true" />
                      ) : (
                        <BadgeCheck
                          className={`w-4 h-4 shrink-0 ${
                            isDeclined || isRevoked ? 'text-red-300' : 'text-amber-300'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{alert.title}</span>
                    </p>
                    <p className="text-xs leading-relaxed opacity-95">{alert.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(isSent || isAllowed || isApplied || isDeclined || isRevoked) &&
                      isEligibleForDecider && (
                        <button
                          type="button"
                          onClick={() => {
                            if (user) markEventIdsSeen(user.uid, [alert.id]);
                            onNavigatePage('college-decider');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 cursor-pointer"
                        >
                          Open College Decider
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => {
                        if (user) markEventIdsSeen(user.uid, [alert.id]);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-black/30 border border-white/20 hover:bg-black/50 text-xs font-semibold text-white cursor-pointer"
                    >
                      Got it
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* College Decider & After-Exam Counselling Direct Access Card */}
        <section
          aria-labelledby="account-college-decider-heading"
          className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="account-college-decider-heading"
                className="font-display text-lg sm:text-xl font-bold text-white"
              >
                College Decider &amp; Counselling
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold ${
                  isEligibleForDecider
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                    : 'bg-white/[0.06] border-white/[0.14] text-zinc-300'
                }`}
              >
                {isEligibleForDecider ? (
                  <span>Unlocked</span>
                ) : (
                  <>
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Subscriber Only</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
              {isEligibleForDecider
                ? 'Open the standalone College Decider page to predict your 1–13 IISER order and preview or download your PDF counselling report.'
                : !user.emailVerified
                  ? 'Verify your email address first to check your College Decider access.'
                  : 'Locked until the admin promotes your account to an active NSICGP Season 2 subscriber.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isEligibleForDecider ? (
              <button
                type="button"
                onClick={() => {
                  if (user && unreadCounsellingAlerts.length > 0) {
                    markEventIdsSeen(
                      user.uid,
                      unreadCounsellingAlerts.map((a) => a.id)
                    );
                  }
                  onNavigatePage('college-decider');
                }}
                className="relative inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs sm:text-sm font-bold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <span>Open College Decider</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                <RedCountBadge count={unreadCounsellingAlerts.length} ring="dark" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-400 text-xs font-semibold opacity-55 cursor-not-allowed"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Locked</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('subscription')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/[0.08] border border-white/[0.14] text-zinc-100 text-xs font-semibold hover:bg-white/[0.14] cursor-pointer"
                >
                  <span>View Plans</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* II Resource Board — Admin-Shared Custom Resource Cards */}
        <section
          aria-labelledby="ii-resource-board-heading"
          className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="ii-resource-board-heading"
                  className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2"
                >
                  <FolderKanban className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
                  <span>II Resource Board</span>
                </h2>
                {sharedCards.length > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-500 text-white text-[11px] font-bold leading-none tabular-nums shadow-[0_2px_10px_rgba(239,68,68,0.45)]">
                    {sharedCards.length}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">
                Direct document packs and curated web links shared with your account by the admin.
              </p>
            </div>
          </div>

          {sharedCards.length === 0 ? (
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-5 text-xs text-zinc-400">
              No resource cards have been shared to your II Resource Board yet. Whenever the admin shares a document or link pack with you, it will appear right here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
              {sharedCards.map((card) => (
                <SharedResourceCardView
                  key={card.id}
                  title={card.title}
                  description={card.description}
                  design={card.design}
                  theme={card.theme}
                  buttons={card.buttons}
                  badgeLabel={card.badgeLabel}
                  expiresAt={card.expiresAt}
                  cardRadius={card.cardRadius}
                  cardLayout={card.cardLayout}
                  imageAssetKey={card.imageAssetKey}
                  imageFit={card.imageFit}
                  imageSize={card.imageSize}
                  imagePosition={card.imagePosition}
                  metaLabel={formatFirestoreDate(card.createdAt)}
                  onNavigatePage={onNavigatePage}
                  className={getResourceCardSpanClass(card.cardSpan)}
                />
              ))}
            </div>
          )}

          {/* Bottom control: mute/unmute the refresh popup alert (red counter badge on Account always stays active) */}
          <div className="pt-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {popupMuted
                ? 'Refresh popup alerts are turned off. The circular count badge on your Account bar stays active.'
                : 'Hide the rectangular popup shown on refresh. The circular count badge on your Account bar stays active.'}
            </p>
            <button
              type="button"
              onClick={handleTogglePopupMute}
              aria-pressed={popupMuted}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                popupMuted
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25'
                  : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12]'
              }`}
            >
              {popupMuted ? (
                <>
                  <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Turn On Popup Notifications</span>
                </>
              ) : (
                <>
                  <BellOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Turn Off Popup Notifications</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* My Career Certificates (Always accessible even when Career is disabled/expired) */}
        <MyCertificatesSection
          autoFocusScroll={scrollToSectionId === 'my-certificates'}
          onDidAutoScroll={onScrolledToSection}
        />

        {/* Subscription Summary & Purchased Products */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-zinc-300" aria-hidden="true" />
                <span>Subscription Status</span>
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold capitalize ${
                  STATUS_BADGE_MAP[activeSub?.status || 'none'] ||
                  'bg-white/[0.06] border-white/[0.12] text-zinc-300'
                }`}
              >
                {activeSub?.status || 'Free Tier'}
              </span>
            </div>

            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Product</span>
                <span className="text-white font-semibold">{PAYMENT_CONFIG.product.shortName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Access Level</span>
                <span className={isSubscribed ? 'text-emerald-400 font-semibold' : 'text-zinc-200'}>
                  {isSubscribed ? 'Verified Subscriber' : 'Free Tools Only'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-400">Expiry Date</span>
                <span className="text-zinc-200">
                  {activeSub?.expiryDate ? String(activeSub.expiryDate) : '—'}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Paid access is activated manually after reviewing your Google Form submission — unlocking your Aurora Subscriber Pass right here.
            </p>

            <button
              type="button"
              onClick={() => onNavigatePage('subscription')}
              className="w-full py-2.5 px-4 rounded-xl bg-white/[0.08] border border-white/[0.14] text-zinc-100 text-xs font-semibold hover:bg-white/[0.14] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Compare Free vs. Paid Plan</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* NSICGP 2027 Advance Booking (Single Google Form Link + Offerings) */}
          <div className="lg:col-span-7 home-halftone-card home-halftone-purple notice-halftone-border-purple border p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span className="text-purple-200 font-semibold uppercase tracking-wider">
                  {config.buttonMode === 'book_now'
                    ? 'Booking Open Now'
                    : '2027 Advance Booking Available'}
                </span>
                <span className="text-purple-300/60" aria-hidden="true">·</span>
                <span className="text-white font-semibold">{priceLabel} one-time</span>
                {config.showDiscountBadge && config.discountPercent > 0 && (
                  <span className="nsicgp-discount-pill px-2 py-0.5 text-[10.5px] font-bold">
                    {config.discountPercent}% OFF
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                {PAYMENT_CONFIG.product.name}
              </h2>
              <p className="text-xs text-purple-100/90 inline-flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 shrink-0 text-purple-200" aria-hidden="true" />
                <span>{PAYMENT_CONFIG.product.timingNotice}</span>
              </p>
            </div>

            <div className="home-halftone-divider pt-3.5 space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-purple-200/85">
                What You Get in Counselling Support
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

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
              <a
                href={PAYMENT_CONFIG.googleFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-nsicgp-black-glass inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold whitespace-nowrap"
              >
                <span>{buttonLabel} via Google Form</span>
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <p className="text-[11px] text-purple-100/80 leading-relaxed">
                Complete your form &amp; payment — the admin verifies manually and upgrades your account to the Aurora Subscriber Pass.
              </p>
            </div>

            {/* Other payment methods intentionally blocked behind config flag for future reactivation */}
            {PAYMENT_CONFIG.enableReferenceClaimForm ? (
              <div className="home-halftone-divider pt-4 space-y-3">
                <p className="text-xs text-zinc-300">
                  Optional: log your payment reference below for faster verification.
                </p>
                {!user.emailVerified ? (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 text-xs text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Verify your email address first before submitting a payment claim.</span>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleClaimSubmit(e)} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={claimMethod}
                        onChange={(e) => setClaimMethod(e.target.value as PaymentMethod)}
                        className="px-3.5 py-2.5 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-white/35"
                      >
                        <option value="google_form">Google Form Submission</option>
                        <option value="razorpay_link">Razorpay Payment Link</option>
                        <option value="upi_qr">UPI QR / Manual UPI</option>
                        <option value="razorpay_checkout">Razorpay Checkout</option>
                      </select>
                      <input
                        type="text"
                        required
                        minLength={4}
                        maxLength={120}
                        value={claimRef}
                        onChange={(e) => setClaimRef(e.target.value)}
                        placeholder="Payment ID / UTR reference"
                        className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                      />
                    </div>
                    <input
                      type="text"
                      maxLength={300}
                      value={claimNote}
                      onChange={(e) => setClaimNote(e.target.value)}
                      placeholder="Optional note (e.g. date paid or payer name)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                    />
                    {claimStatus && (
                      <p
                        className={`text-xs ${
                          claimStatus.type === 'ok' ? 'text-emerald-400' : 'text-red-300'
                        }`}
                      >
                        {claimStatus.text}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={claimSubmitting}
                      className="px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {claimSubmitting ? 'Submitting…' : 'Submit Payment Claim for Review'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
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
              </div>
            )}

            {claims.length > 0 && (
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                  Submitted Payment Claims ({claims.length})
                </p>
                <div className="space-y-2">
                  {claims.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-xl bg-black/30 border border-white/[0.1] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-mono text-white truncate">{c.referenceId}</p>
                        <p className="text-[11px] text-zinc-400">
                          ₹{c.amount} {c.currency} · {c.method} · {formatFirestoreDate(c.createdAt)}
                        </p>
                        {c.adminNote && (
                          <p className="text-[11px] text-zinc-300">Admin note: {c.adminNote}</p>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold capitalize ${
                          STATUS_BADGE_MAP[c.status] || ''
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Assigned Resources & Announcements */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-zinc-300" aria-hidden="true" />
              <span>Assigned Resources ({resources.length})</span>
            </h2>
            <p className="text-[11px] text-zinc-400">
              External resource links filtered strictly by your subscription status. PDFs are never stored in public hosting or paid Firebase Cloud Storage.
            </p>
            {resources.length === 0 ? (
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-5 text-xs text-zinc-400">
                No published resources assigned to your current tier yet. Meanwhile, all free degree guides and tools stay available in College Space.
              </div>
            ) : (
              <div className="space-y-2.5">
                {resources.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-white">{res.title}</span>
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300">
                          {res.category.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{res.description}</p>
                    </div>
                    <a
                      href={res.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 shrink-0"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="relative font-display text-lg font-bold text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-zinc-300" aria-hidden="true" />
                  <span>Announcements</span>
                  <RedCountBadge count={unreadAnnEvents.length} position="inline" ring="none" />
                </h2>
                {unreadAnnEvents.length > 0 && user && (
                  <button
                    type="button"
                    onClick={() =>
                      markChannelEventsSeen(
                        user.uid,
                        'student_announcements',
                        buildStudentAnnouncementEvents(announcements),
                        true
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/[0.08] border border-white/[0.14] hover:bg-white/[0.14] text-[10.5px] font-semibold text-zinc-200 cursor-pointer"
                  >
                    Mark seen
                  </button>
                )}
              </div>
              {announcements.length === 0 ? (
                <p className="text-xs text-zinc-400">No new announcements right now.</p>
              ) : (
                <div className="space-y-2.5">
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      onClick={() => {
                        if (user && unreadAnnEvents.length > 0) {
                          markChannelEventsSeen(
                            user.uid,
                            'student_announcements',
                            buildStudentAnnouncementEvents(announcements),
                            true
                          );
                        }
                      }}
                      className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 space-y-1 cursor-pointer hover:border-white/20 transition-colors"
                    >
                      <p className="font-display text-sm font-bold text-white">{a.title}</p>
                      <p className="text-xs text-zinc-400 leading-relaxed">{a.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-zinc-300" aria-hidden="true" />
                <span>Enquiry or Feedback</span>
              </h2>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/[0.05]">
                <button
                  type="button"
                  onClick={() => setSupportType('enquiry')}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    supportType === 'enquiry' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                  }`}
                >
                  Enquiry
                </button>
                <button
                  type="button"
                  onClick={() => setSupportType('feedback')}
                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    supportType === 'feedback' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                  }`}
                >
                  Feedback
                </button>
              </div>
              <form onSubmit={(e) => void handleSupportSubmit(e)} className="space-y-2.5">
                {supportType === 'feedback' && (
                  <select
                    value={fbCategory}
                    onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                  >
                    <option value="counselling">Counselling</option>
                    <option value="content">Content</option>
                    <option value="feature">Feature</option>
                    <option value="bug">Bug</option>
                    <option value="other">Other</option>
                  </select>
                )}
                <textarea
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={3}
                  value={supportMsg}
                  onChange={(e) => setSupportMsg(e.target.value)}
                  placeholder="Write your message…"
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                />
                {supportStatus && (
                  <p
                    className={`text-xs ${
                      supportStatus.type === 'ok' ? 'text-emerald-400' : 'text-red-300'
                    }`}
                  >
                    {supportStatus.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={supportBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{supportBusy ? 'Sending…' : 'Send'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
