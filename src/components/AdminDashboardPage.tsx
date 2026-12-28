import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Gift,
  Image as ImageIcon,
  Inbox,
  LayoutGrid,
  Lock,
  Megaphone,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { PageId } from '../data/iatxPortalData';
import {
  adminDeleteAnnouncement,
  adminDeleteNotice,
  adminDeleteResource,
  adminReviewPaymentClaim,
  adminSaveAnnouncement,
  adminSaveNotice,
  adminSaveNsicgpConfig,
  adminSaveResource,
  adminToggleUserStatus,
  adminUpdateEnquiryStatus,
  adminUpsertSubscription,
  formatFirestoreDate,
  loadAdminOverviewData,
  type AdminEnquiryRow,
  type AdminFeedbackRow,
  type AdminLogRow,
  type AdminUserRow,
  type AnnouncementEntry,
  type ManagedSubscription,
  type NoticeRecord,
  type NoticeTheme,
  type PaymentClaimRecord,
  type ResourceCategory,
  type ResourceEntry,
  type SubscriptionStatus,
} from '../services/sparkAdmin';
import {
  loadAdminInternships,
  loadAllOrganizationLogos,
  type InternshipRecord,
  type OrganizationLogoRecord,
} from '../services/internships';
import {
  DEFAULT_POPUP_AD_CONFIG,
  loadPopupAdConfig,
  type PopupAdConfig,
} from '../services/popupAd';
import {
  DEFAULT_SNAPSHOT_THEME,
  isSnapshotThemeActive,
  loadSnapshotThemeConfig,
  type SnapshotThemeConfig,
} from '../services/snapshotTheme';
import {
  DEFAULT_SNAPSHOT_QUICK_ACCESS,
  loadSnapshotQuickAccessConfig,
  type SnapshotQuickAccessConfig,
} from '../services/snapshotQuickAccess';
import { THEME_CLASSES } from '../theme/cardTheme';
import { AdminAdvertisementSection } from './AdminAdvertisementSection';
import { AdminHeroButtonsSection } from './AdminHeroButtonsSection';
import { AdminInternshipSection } from './AdminInternshipSection';
import { AdminResourceCardsSection } from './AdminResourceCardsSection';
import { AdminNavbarSection } from './AdminNavbarSection';
import { AdminSnapshotThemeSection } from './AdminSnapshotThemeSection';
import { AdminSnapshotQuickAccessSection } from './AdminSnapshotQuickAccessSection';
import { useFirebase } from './FirebaseProvider';
import { useNsicgpConfig, type NsicgpButtonMode } from './NsicgpConfigProvider';
import {
  DEFAULT_HERO_BUTTONS_THEME,
  loadHeroButtonsThemeConfig,
  type HeroButtonsThemeConfig,
} from '../services/heroButtonsTheme';
import {
  DEFAULT_PEAK_COUNSELLING_CONFIG,
  loadPeakCounsellingDraft,
  type PeakCounsellingConfig,
} from '../services/peakCounselling';
import { AdminPeakCounsellingSection } from './AdminPeakCounsellingSection';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import { RedCountBadge } from './RedCountBadge';
import {
  adminLoadArchiveFailures,
  type ArchiveFailureRecord,
} from '../features/collegeDecider/archiveService';
import { adminLoadDeciderUsage } from '../features/collegeDecider/storage';
import type { DeciderUsageRecord } from '../features/collegeDecider/types';
import {
  adminListCounsellingRequests,
  type CounsellingRequestRecord,
} from '../features/collegeDecider/workflowService';
import {
  buildAdminArchiveFailureEvents,
  buildAdminClaimEvents,
  buildAdminCounsellingRequestEvents,
  buildAdminDeciderUsageEvents,
  buildAdminInboxEvents,
  buildAdminUserSignupEvents,
  ensureChannelBaseline,
  getUnreadEvents,
  markChannelEventsSeen,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../services/localNotifications';

const AdminCollegeDeciderSection = lazyWithRetry(() =>
  import('../features/collegeDecider/AdminCollegeDeciderSection').then((m) => ({
    default: m.AdminCollegeDeciderSection,
  }))
);

const AdminCounsellingArchiveSection = lazyWithRetry(() =>
  import('./AdminCounsellingArchiveSection').then((m) => ({
    default: m.AdminCounsellingArchiveSection,
  }))
);

const AdminCounsellingRequestsSection = lazyWithRetry(() =>
  import('./AdminCounsellingRequestsSection').then((m) => ({
    default: m.AdminCounsellingRequestsSection,
  }))
);

type AdminTab =
  | 'overview'
  | 'users'
  | 'resource-cards'
  | 'college-decider'
  | 'counselling-requests'
  | 'counselling-archive'
  | 'navbar'
  | 'notices'
  | 'internships'
  | 'logos'
  | 'ads'
  | 'card-design'
  | 'hero-buttons'
  | 'peak-counselling'
  | 'claims'
  | 'subscriptions'
  | 'resources'
  | 'inbox';

type MobileNavGroupId = 'core' | 'counselling' | 'billing' | 'content' | 'design';

const MOBILE_NAV_GROUPS: { id: MobileNavGroupId; label: string; shortLabel: string }[] = [
  { id: 'core', label: 'Core & Users', shortLabel: 'Core' },
  { id: 'counselling', label: 'Counselling', shortLabel: 'Counselling' },
  { id: 'billing', label: 'Claims & Subs', shortLabel: 'Billing' },
  { id: 'content', label: 'Portal Content', shortLabel: 'Content' },
  { id: 'design', label: 'Site & Design', shortLabel: 'Design' },
];

interface AdminDashboardPageProps {
  onNavigatePage: (page: PageId) => void;
}

export function AdminDashboardPage({ onNavigatePage }: AdminDashboardPageProps) {
  const { user, authReady, openAuthModal } = useFirebase();
  const { config: nsicgpConfig, applyLocalConfig } = useNsicgpConfig();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileNavGroupFilter, setMobileNavGroupFilter] = useState<'all' | MobileNavGroupId>('all');
  const [loading, setLoading] = useState(false);
  const [accessState, setAccessState] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [copiedUid, setCopiedUid] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [claims, setClaims] = useState<PaymentClaimRecord[]>([]);
  const [subs, setSubs] = useState<ManagedSubscription[]>([]);
  const [resources, setResources] = useState<ResourceEntry[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementEntry[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [enquiries, setEnquiries] = useState<AdminEnquiryRow[]>([]);
  const [feedback, setFeedback] = useState<AdminFeedbackRow[]>([]);
  const [logs, setLogs] = useState<AdminLogRow[]>([]);
  const [internships, setInternships] = useState<InternshipRecord[]>([]);
  const [orgLogos, setOrgLogos] = useState<OrganizationLogoRecord[]>([]);
  const [popupAdConfig, setPopupAdConfig] = useState<PopupAdConfig>(DEFAULT_POPUP_AD_CONFIG);
  const [snapshotThemeConfig, setSnapshotThemeConfig] =
    useState<SnapshotThemeConfig>(DEFAULT_SNAPSHOT_THEME);
  const [snapshotQuickAccessConfig, setSnapshotQuickAccessConfig] =
    useState<SnapshotQuickAccessConfig>(DEFAULT_SNAPSHOT_QUICK_ACCESS);
  const [heroButtonsThemeConfig, setHeroButtonsThemeConfig] =
    useState<HeroButtonsThemeConfig>(DEFAULT_HERO_BUTTONS_THEME);
  const [peakCounsellingConfig, setPeakCounsellingConfig] =
    useState<PeakCounsellingConfig>(DEFAULT_PEAK_COUNSELLING_CONFIG);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [counsellingRequests, setCounsellingRequests] = useState<CounsellingRequestRecord[]>([]);
  const [archiveFailures, setArchiveFailures] = useState<ArchiveFailureRecord[]>([]);
  const [deciderUsage, setDeciderUsage] = useState<DeciderUsageRecord[]>([]);
  const [notifTick, setNotifTick] = useState(0);

  const [userSearch, setUserSearch] = useState('');
  const [expiryDraft, setExpiryDraft] = useState('2027-08-31');
  const [noteDraft, setNoteDraft] = useState('');
  const [userSubDrafts, setUserSubDrafts] = useState<
    Record<string, { subscribed: boolean; expiryDate: string }>
  >({});
  const [savingUserUid, setSavingUserUid] = useState<string | null>(null);

  // Notice Board form
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeDesc, setNoticeDesc] = useState('');
  const [noticeLink, setNoticeLink] = useState('');
  const [noticeTheme, setNoticeTheme] = useState<NoticeTheme>('purple');
  const [noticeExpiryMode, setNoticeExpiryMode] = useState<'days' | 'date'>('days');
  const [noticeDays, setNoticeDays] = useState('7');
  const [noticeDate, setNoticeDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [noticeBusy, setNoticeBusy] = useState(false);

  // Resource form
  const [resTitle, setResTitle] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resCat, setResCat] = useState<ResourceCategory>('counselling_guide');
  const [resProduct, setResProduct] = useState<'free' | 'nsicgp_season_2'>('nsicgp_season_2');
  const [resUrl, setResUrl] = useState('https://');
  const [resAccess, setResAccess] = useState<'public' | 'subscriber'>('subscriber');
  const [resPublished, setResPublished] = useState(true);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'subscribers'>('all');

  // NSICGP public card settings draft (only written when clicking Save)
  const [cfgPriceDraft, setCfgPriceDraft] = useState(String(nsicgpConfig.priceInr));
  const [cfgButtonModeDraft, setCfgButtonModeDraft] = useState<NsicgpButtonMode>(nsicgpConfig.buttonMode);
  const [cfgShowDiscountDraft, setCfgShowDiscountDraft] = useState(nsicgpConfig.showDiscountBadge);
  const [cfgDiscountPctDraft, setCfgDiscountPctDraft] = useState(String(nsicgpConfig.discountPercent));
  const [cfgSaving, setCfgSaving] = useState(false);

  useEffect(() => {
    setCfgPriceDraft(String(nsicgpConfig.priceInr));
    setCfgButtonModeDraft(nsicgpConfig.buttonMode);
    setCfgShowDiscountDraft(nsicgpConfig.showDiscountBadge);
    setCfgDiscountPctDraft(String(nsicgpConfig.discountPercent));
  }, [
    nsicgpConfig.priceInr,
    nsicgpConfig.buttonMode,
    nsicgpConfig.showDiscountBadge,
    nsicgpConfig.discountPercent,
  ]);

  const parsedCfgPrice = Math.round(Number(cfgPriceDraft));
  const parsedCfgDiscount = Math.round(Number(cfgDiscountPctDraft || 0));
  const cfgHasChanges =
    parsedCfgPrice !== nsicgpConfig.priceInr ||
    cfgButtonModeDraft !== nsicgpConfig.buttonMode ||
    cfgShowDiscountDraft !== nsicgpConfig.showDiscountBadge ||
    parsedCfgDiscount !== nsicgpConfig.discountPercent;

  const handleSaveNsicgpConfig = async () => {
    if (!user) return;
    if (!Number.isFinite(parsedCfgPrice) || parsedCfgPrice < 1 || parsedCfgPrice > 99999) {
      notify('Enter a valid whole-number price between ₹1 and ₹99,999.');
      return;
    }
    if (!Number.isFinite(parsedCfgDiscount) || parsedCfgDiscount < 0 || parsedCfgDiscount > 99) {
      notify('Enter a valid discount percentage between 0 and 99.');
      return;
    }
    setCfgSaving(true);
    try {
      const saved = await adminSaveNsicgpConfig(user.uid, {
        priceInr: parsedCfgPrice,
        buttonMode: cfgButtonModeDraft,
        showDiscountBadge: cfgShowDiscountDraft,
        discountPercent: parsedCfgDiscount,
      });
      applyLocalConfig(saved);
      notify('Saved NSICGP card settings live for all visitors.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save NSICGP settings.');
    } finally {
      setCfgSaving(false);
    }
  };

  const formatAdminError = (err: unknown, fallback: string): string => {
    if (!(err instanceof Error)) return fallback;
    try {
      const parsed = JSON.parse(err.message) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return `Permission denied on ${parsed.path || 'Firestore'} — sign in as verified admin (ajana2006@gmail.com) and verify Firestore rules are deployed.`;
        }
        return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
      }
    } catch {
      // plain error message
    }
    return err.message || fallback;
  };

  const notify = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, kind });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, kind === 'err' ? 7000 : 3800);
  };

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [
        data,
        internshipRows,
        orgLogoRows,
        adConfig,
        cardThemeConfig,
        quickAccessConfig,
        heroThemeConfig,
        peakConfig,
        reqRows,
        failureRows,
        usageRows,
      ] = await Promise.all([
        loadAdminOverviewData(),
        loadAdminInternships(),
        loadAllOrganizationLogos(),
        loadPopupAdConfig().catch(() => DEFAULT_POPUP_AD_CONFIG),
        loadSnapshotThemeConfig().catch(() => DEFAULT_SNAPSHOT_THEME),
        loadSnapshotQuickAccessConfig().catch(() => DEFAULT_SNAPSHOT_QUICK_ACCESS),
        loadHeroButtonsThemeConfig().catch(() => DEFAULT_HERO_BUTTONS_THEME),
        loadPeakCounsellingDraft().catch(() => DEFAULT_PEAK_COUNSELLING_CONFIG),
        adminListCounsellingRequests(300).catch(() => []),
        adminLoadArchiveFailures().catch(() => []),
        adminLoadDeciderUsage().catch(() => []),
      ]);
      setUsers(data.users);
      setClaims(data.claims);
      setSubs(data.subscriptions);
      setResources(data.resources);
      setAnnouncements(data.announcements);
      setNotices(data.notices);
      setEnquiries(data.enquiries);
      setFeedback(data.feedback);
      setLogs(data.logs);
      setInternships(internshipRows);
      setOrgLogos(orgLogoRows);
      setPopupAdConfig(adConfig);
      setSnapshotThemeConfig(cardThemeConfig);
      setSnapshotQuickAccessConfig(quickAccessConfig);
      setHeroButtonsThemeConfig(heroThemeConfig);
      setPeakCounsellingConfig(peakConfig);
      setCounsellingRequests(reqRows);
      setArchiveFailures(failureRows);
      setDeciderUsage(usageRows);
      setPendingRequestsCount(reqRows.filter((r) => r.status === 'pending').length);
      // First-run baseline suppresses old historical noise while catching every future event.
      ensureChannelBaseline(user.uid, 'admin_users', buildAdminUserSignupEvents(data.users));
      ensureChannelBaseline(user.uid, 'admin_inbox', buildAdminInboxEvents(data.enquiries, data.feedback));
      ensureChannelBaseline(user.uid, 'admin_decider_usage', buildAdminDeciderUsageEvents(usageRows));
      setNotifTick((t) => t + 1);
      const nextDrafts: Record<string, { subscribed: boolean; expiryDate: string }> = {};
      for (const u of data.users) {
        const sub = data.subscriptions.find(
          (s) => s.userId === u.uid && s.productId === PAYMENT_CONFIG.product.id
        );
        nextDrafts[u.uid] = {
          subscribed: sub?.status === 'active',
          expiryDate: sub?.expiryDate || '2027-08-31',
        };
      }
      setUserSubDrafts(nextDrafts);
      setAccessState('granted');
    } catch {
      // Strictly enforced by Firestore Security Rules — never bypassed on frontend!
      setAccessState('denied');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAccessState('denied');
      return;
    }
    setAccessState('checking');
    void loadAll();
  }, [authReady, user, loadAll]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;
    const onNotif = () => setNotifTick((t) => t + 1);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotif);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotif);
  }, [user]);

  const adminUnreadEvents = useMemo(() => {
    if (!user) {
      return {
        requests: [],
        claims: [],
        inbox: [],
        users: [],
        archiveFailures: [],
        deciderUsage: [],
      };
    }
    void notifTick;
    return {
      requests: getUnreadEvents(
        user.uid,
        'admin_requests',
        buildAdminCounsellingRequestEvents(counsellingRequests),
        false
      ),
      claims: getUnreadEvents(
        user.uid,
        'admin_claims',
        buildAdminClaimEvents(claims),
        false
      ),
      inbox: getUnreadEvents(
        user.uid,
        'admin_inbox',
        buildAdminInboxEvents(enquiries, feedback),
        true
      ),
      users: getUnreadEvents(
        user.uid,
        'admin_users',
        buildAdminUserSignupEvents(users),
        true
      ),
      archiveFailures: getUnreadEvents(
        user.uid,
        'admin_archive_failures',
        buildAdminArchiveFailureEvents(archiveFailures),
        true
      ),
      deciderUsage: getUnreadEvents(
        user.uid,
        'admin_decider_usage',
        buildAdminDeciderUsageEvents(deciderUsage),
        true
      ),
    };
  }, [user, notifTick, counsellingRequests, claims, enquiries, feedback, users, archiveFailures, deciderUsage]);

  const unreadByTab: Partial<Record<AdminTab, number>> = {
    'counselling-requests': adminUnreadEvents.requests.length,
    claims: adminUnreadEvents.claims.length,
    inbox: adminUnreadEvents.inbox.length,
    users: adminUnreadEvents.users.length,
    'counselling-archive': adminUnreadEvents.archiveFailures.length,
    'college-decider': adminUnreadEvents.deciderUsage.length,
  };

  const handleSelectTab = useCallback(
    (nextTab: AdminTab) => {
      setTab(nextTab);
      setMobileNavOpen(false);
      if (!user) return;
      if (nextTab === 'counselling-requests') {
        markChannelEventsSeen(
          user.uid,
          'admin_requests',
          buildAdminCounsellingRequestEvents(counsellingRequests),
          false
        );
      } else if (nextTab === 'claims') {
        markChannelEventsSeen(user.uid, 'admin_claims', buildAdminClaimEvents(claims), false);
      } else if (nextTab === 'inbox') {
        markChannelEventsSeen(
          user.uid,
          'admin_inbox',
          buildAdminInboxEvents(enquiries, feedback),
          true
        );
      } else if (nextTab === 'users') {
        markChannelEventsSeen(user.uid, 'admin_users', buildAdminUserSignupEvents(users), true);
      } else if (nextTab === 'counselling-archive') {
        markChannelEventsSeen(
          user.uid,
          'admin_archive_failures',
          buildAdminArchiveFailureEvents(archiveFailures),
          true
        );
      } else if (nextTab === 'college-decider') {
        markChannelEventsSeen(
          user.uid,
          'admin_decider_usage',
          buildAdminDeciderUsageEvents(deciderUsage),
          true
        );
      }
    },
    [user, counsellingRequests, claims, enquiries, feedback, users, archiveFailures, deciderUsage]
  );

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const metrics = useMemo(() => {
    const verifiedUsers = users.filter((u) => u.emailVerified).length;
    const activeSubs = subs.filter((s) => s.status === 'active').length;
    const pendingClaims = claims.filter((c) => c.status === 'pending').length;
    const expiredSubs = subs.filter((s) => s.status === 'expired').length;
    return {
      totalUsers: users.length,
      verifiedUsers,
      activeSubs,
      pendingClaims,
      expiredSubs,
      totalEnquiries: enquiries.length,
    };
  }, [users, subs, claims, enquiries]);

  const mobileNavItems: {
    id: AdminTab;
    group: MobileNavGroupId;
    label: string;
    shortLabel: string;
    count?: number;
    icon: typeof Users;
  }[] = [
    { id: 'overview', group: 'core', label: 'Overview', shortLabel: 'Overview', icon: LayoutGrid },
    { id: 'users', group: 'core', label: 'Users', shortLabel: 'Users', count: users.length, icon: Users },
    {
      id: 'inbox',
      group: 'core',
      label: 'Enquiries & Logs',
      shortLabel: 'Inbox',
      count: enquiries.length + feedback.length,
      icon: Inbox,
    },
    {
      id: 'counselling-requests',
      group: 'counselling',
      label: 'Counselling Requests',
      shortLabel: 'Requests',
      count: pendingRequestsCount,
      icon: Inbox,
    },
    {
      id: 'college-decider',
      group: 'counselling',
      label: 'College Decider',
      shortLabel: 'Decider',
      icon: ShieldCheck,
    },
    {
      id: 'counselling-archive',
      group: 'counselling',
      label: 'Counselling Archive',
      shortLabel: 'Archive',
      icon: FileText,
    },
    {
      id: 'claims',
      group: 'billing',
      label: 'Payment Claims',
      shortLabel: 'Claims',
      count: metrics.pendingClaims,
      icon: CreditCard,
    },
    {
      id: 'subscriptions',
      group: 'billing',
      label: 'Subscriptions',
      shortLabel: 'Subs',
      count: subs.length,
      icon: Sparkles,
    },
    {
      id: 'resource-cards',
      group: 'content',
      label: 'Resource Cards',
      shortLabel: 'Cards',
      icon: FolderKanban,
    },
    {
      id: 'resources',
      group: 'content',
      label: 'Resources & Ann.',
      shortLabel: 'Resources',
      count: resources.length,
      icon: BookOpen,
    },
    {
      id: 'notices',
      group: 'content',
      label: 'Notice Board',
      shortLabel: 'Notices',
      count: notices.length,
      icon: Bell,
    },
    {
      id: 'internships',
      group: 'content',
      label: 'Internship Hunt',
      shortLabel: 'Internships',
      count: internships.length,
      icon: Briefcase,
    },
    {
      id: 'logos',
      group: 'content',
      label: 'Logo Inventory',
      shortLabel: 'Logos',
      count: orgLogos.length,
      icon: ImageIcon,
    },
    { id: 'navbar', group: 'design', label: 'Navbar Settings', shortLabel: 'Navbar', icon: Compass },
    { id: 'ads', group: 'design', label: 'Advertisement', shortLabel: 'Ads', icon: Megaphone },
    { id: 'card-design', group: 'design', label: 'Card Design', shortLabel: 'Card Design', icon: Gift },
    { id: 'hero-buttons', group: 'design', label: 'Hero Buttons', shortLabel: 'Hero', icon: LayoutGrid },
    { id: 'peak-counselling', group: 'counselling', label: 'Peak Counselling Control', shortLabel: 'Peak Mode', icon: Zap },
  ];

  const activeMobileItem =
    mobileNavItems.find((item) => item.id === tab) ?? mobileNavItems[0];
  const activeMobileGroup =
    MOBILE_NAV_GROUPS.find((g) => g.id === activeMobileItem.group) ?? MOBILE_NAV_GROUPS[0];
  const activeGroupSiblings = mobileNavItems.filter(
    (item) => item.group === activeMobileItem.group
  );
  const unreadByGroup = MOBILE_NAV_GROUPS.reduce(
    (acc, grp) => {
      acc[grp.id] = mobileNavItems
        .filter((item) => item.group === grp.id)
        .reduce((sum, item) => sum + (unreadByTab[item.id] ?? 0), 0);
      return acc;
    },
    {} as Record<MobileNavGroupId, number>
  );
  const otherTabsUnreadTotal = mobileNavItems.reduce(
    (sum, item) => (item.id === tab ? sum : sum + (unreadByTab[item.id] ?? 0)),
    0
  );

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

  const handleSaveResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await adminSaveResource(user.uid, {
        title: resTitle,
        description: resDesc,
        category: resCat,
        productId: resProduct,
        externalUrl: resUrl,
        accessLevel: resAccess,
        published: resPublished,
      });
      setResTitle('');
      setResDesc('');
      setResUrl('https://');
      notify('Resource metadata saved.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save resource.');
    }
  };

  const handleSaveAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await adminSaveAnnouncement(user.uid, {
        title: annTitle,
        body: annBody,
        audience: annAudience,
        published: true,
      });
      setAnnTitle('');
      setAnnBody('');
      notify('Announcement published.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not publish announcement.');
    }
  };

  const handleSaveUserSubscription = async (targetUser: AdminUserRow) => {
    if (!user) return;
    const draft = userSubDrafts[targetUser.uid] ?? { subscribed: false, expiryDate: expiryDraft };
    const cleanExpiry = draft.subscribed ? draft.expiryDate.trim() || '2027-08-31' : '';
    setSavingUserUid(targetUser.uid);
    try {
      await adminUpsertSubscription({
        adminUid: user.uid,
        userId: targetUser.uid,
        productId: PAYMENT_CONFIG.product.id,
        status: draft.subscribed ? 'active' : 'expired',
        expiryDate: cleanExpiry,
        paymentId: draft.subscribed ? 'admin_complimentary_grant' : 'admin_revoked',
        adminNote: draft.subscribed
          ? `Upgraded to Subscriber by admin (${targetUser.email})`
          : `Set back to non-subscriber by admin (${targetUser.email})`,
      });
      notify(
        draft.subscribed
          ? `${targetUser.displayName || targetUser.email} upgraded to Subscriber (Aurora Pass unlocked)!`
          : `${targetUser.displayName || targetUser.email} updated to Free Tier.`
      );
      await loadAll();
    } catch (err) {
      notify(formatAdminError(err, 'Could not update user subscription.'), 'err');
    } finally {
      setSavingUserUid(null);
    }
  };

  const handleSaveNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setNoticeBusy(true);
    try {
      let expiresAtDate: Date;
      if (noticeExpiryMode === 'days') {
        const daysNum = Number(noticeDays);
        if (!Number.isFinite(daysNum) || daysNum < 1 || daysNum > 365) {
          throw new Error('Validity days must be between 1 and 365.');
        }
        expiresAtDate = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000);
      } else {
        if (!noticeDate) throw new Error('Please pick an expiry date.');
        expiresAtDate = new Date(`${noticeDate}T23:59:59`);
      }

      await adminSaveNotice(user.uid, {
        title: noticeTitle,
        description: noticeDesc,
        link: noticeLink,
        theme: noticeTheme,
        expiresAtDate,
      });

      setNoticeTitle('');
      setNoticeDesc('');
      setNoticeLink('');
      notify('Notice published to /notice-board.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not publish notice.');
    } finally {
      setNoticeBusy(false);
    }
  };

  if (!authReady || accessState === 'checking') {
    return (
      <div className="min-h-[60vh] bg-obsidian-grid flex items-center justify-center p-6 text-sm text-zinc-400">
        Verifying administrator permissions via Firestore Security Rules…
      </div>
    );
  }

  if (!user || accessState === 'denied') {
    return (
      <div className="min-h-[70vh] bg-obsidian-grid flex items-center justify-center px-5 py-16">
        <div className="max-w-lg w-full rounded-2xl bg-[#111114] border border-white/[0.12] p-6 sm:p-8 space-y-4">
          <span className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-400/30 flex items-center justify-center text-red-300">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">Admin Access Denied</h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Access to <code className="text-zinc-200">/admin</code> is enforced strictly by Firestore Security Rules and is allowed only for the verified administrator account.
            </p>
          </div>
          {user ? (
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.1] p-3.5 space-y-2 text-xs">
              <p className="text-zinc-400">
                Signed in as <strong className="text-white">{user.email}</strong> (
                {user.emailVerified ? 'verified' : 'unverified'}).
              </p>
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-300 bg-black/40 rounded-lg px-3 py-2 border border-white/[0.08]">
                <span className="truncate">{user.uid}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyUid()}
                  className="inline-flex items-center gap-1 text-white shrink-0 cursor-pointer"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUid ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                To authorize this account as administrator on Spark, add this UID to <code className="text-zinc-300">isAdmin()</code> in <code className="text-zinc-300">firestore.rules</code> and redeploy rules.
              </p>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2.5 pt-1">
            {!user && (
              <button
                type="button"
                onClick={() => openAuthModal('login', 'Sign in with your administrator account.')}
                className="py-2.5 px-4 rounded-xl bg-white text-zinc-950 text-sm font-semibold hover:bg-zinc-200 cursor-pointer"
              >
                Sign In
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className="py-2.5 px-4 rounded-xl bg-white/[0.06] border border-white/[0.12] text-zinc-200 text-sm font-medium hover:bg-white/[0.12] cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-obsidian-grid py-9 sm:py-12">
      <div className={`${THEME_CLASSES.container} space-y-5 sm:space-y-6 overflow-x-clip`}>
        {/* Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] sm:text-[10.5px] uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Private Administrator Console · Spark-Only Mode</span>
            </p>
            <h1 className="font-display text-xl sm:text-3xl font-bold text-white mt-0.5 leading-tight">
              IATX Edge™ Admin Dashboard
            </h1>
          </div>
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('logos')}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl border text-xs font-semibold cursor-pointer min-h-[40px] whitespace-nowrap transition-colors ${
                tab === 'logos'
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-purple-500/15 border-purple-400/35 text-purple-200 hover:bg-purple-500/25'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Logo Inventory ({orgLogos.length})</span>
            </button>
            <a
              href="https://docs.google.com/spreadsheets/d/1Y8LAmXXXH2qlhtlBIn1VBHEWrBSb7aTi7n6jtDPCWPM/edit?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="halftone-cta-btn inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 text-xs font-semibold whitespace-nowrap min-h-[40px]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Users Sheet</span>
              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer min-h-[40px] whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
          </div>
        </div>

        {toast && (
          <div
            role={toast.kind === 'err' ? 'alert' : 'status'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 ${
              toast.kind === 'err'
                ? 'bg-red-500/15 border-red-400/35 text-red-200'
                : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
            }`}
          >
            <span className="break-words min-w-0">{toast.msg}</span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer shrink-0">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Dedicated Mobile Sub-Navigation System (grouped two-tier switcher, zero horizontal scrolling) */}
        {mobileNavOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
            className="md:hidden fixed inset-0 z-20 bg-black/60 backdrop-blur-[2px]"
          />
        )}
        <nav
          aria-label="Admin sections mobile navigation"
          className="md:hidden sticky top-0 z-30 -mx-5 px-4 py-2.5 bg-[#09090B]/95 backdrop-blur-xl border-y border-white/[0.1] space-y-2.5"
        >
          {/* Tier 1: Active Section Header + All-17 Directory Trigger */}
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="admin-mobile-subnav-drawer"
              className="flex-1 min-w-0 flex items-center gap-2.5 text-left rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-2 min-h-[46px] active:bg-white/[0.09] transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-zinc-950 flex items-center justify-center shrink-0">
                <activeMobileItem.icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400 leading-none">
                  {activeMobileGroup.label}
                </span>
                <span className="flex items-center gap-1.5 text-[13px] font-bold text-white leading-tight mt-0.5 truncate">
                  <span className="truncate">{activeMobileItem.label}</span>
                  {typeof activeMobileItem.count === 'number' && (
                    <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
                      ({activeMobileItem.count})
                    </span>
                  )}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="admin-mobile-subnav-drawer"
              className={`relative shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[46px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                mobileNavOpen
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-white/[0.07] text-white border-white/[0.14] active:bg-white/[0.14]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sections</span>
              {mobileNavOpen ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <RedCountBadge count={otherTabsUnreadTotal} ring="dark" />
            </button>
          </div>

          {/* Tier 2: Wrapped Sibling Quick-Switch Sub-Nav for the Current Category (2-5 items, zero horizontal scroll) */}
          {!mobileNavOpen && (
            <div className="flex flex-wrap gap-1.5">
              {activeGroupSiblings.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                const unread = unreadByTab[item.id] ?? 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`relative flex-1 min-w-[calc(33.333%-0.25rem)] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 min-h-[42px] rounded-xl border text-[11.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-zinc-950 border-white shadow-sm'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.09] active:bg-white/[0.1]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.shortLabel}</span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          active ? 'text-zinc-600' : 'text-zinc-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                    <RedCountBadge count={unread} ring="dark" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Expandable Full 17-Section Categorized Directory Drawer */}
          {mobileNavOpen && (
            <div
              id="admin-mobile-subnav-drawer"
              className="rounded-2xl bg-[#111115] border border-white/[0.12] p-3 space-y-3 max-h-[68dvh] overflow-y-auto shadow-2xl"
            >
              {/* Category Group Filter Grid (No horizontal scrolling) */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileNavGroupFilter('all')}
                  className={`relative px-2 py-2 min-h-[40px] rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                    mobileNavGroupFilter === 'all'
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-white/[0.04] text-zinc-300 border-white/[0.08]'
                  }`}
                >
                  All (17)
                </button>
                {MOBILE_NAV_GROUPS.map((grp) => {
                  const selected = mobileNavGroupFilter === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setMobileNavGroupFilter(grp.id)}
                      className={`relative px-2 py-2 min-h-[40px] rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-white/[0.04] text-zinc-300 border-white/[0.08]'
                      }`}
                    >
                      <span className="block truncate">{grp.shortLabel}</span>
                      <RedCountBadge count={unreadByGroup[grp.id] ?? 0} ring="dark" />
                    </button>
                  );
                })}
              </div>

              {/* Grouped 2-Column Section Grid */}
              <div className="space-y-3 pt-1">
                {MOBILE_NAV_GROUPS.filter(
                  (grp) => mobileNavGroupFilter === 'all' || mobileNavGroupFilter === grp.id
                ).map((grp) => {
                  const grpItems = mobileNavItems.filter((item) => item.group === grp.id);
                  return (
                    <div key={grp.id} className="space-y-1.5">
                      <p className="text-[10.5px] font-semibold text-zinc-400 px-0.5">
                        {grp.label}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {grpItems.map((item) => {
                          const Icon = item.icon;
                          const active = tab === item.id;
                          const unread = unreadByTab[item.id] ?? 0;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectTab(item.id)}
                              className={`relative flex items-center gap-2 text-left rounded-xl p-2.5 min-h-[48px] border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-white text-zinc-950 border-white shadow-sm'
                                  : 'bg-white/[0.04] text-zinc-200 border-white/[0.09] active:bg-white/[0.1]'
                              }`}
                            >
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  active ? 'text-zinc-900' : 'text-zinc-400'
                                }`}
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block text-[12px] font-semibold leading-tight truncate">
                                  {item.label}
                                </span>
                                {typeof item.count === 'number' && (
                                  <span
                                    className={`block text-[10px] font-mono tabular-nums mt-0.5 ${
                                      active ? 'text-zinc-600' : 'text-zinc-400'
                                    }`}
                                  >
                                    {item.count} records
                                  </span>
                                )}
                              </span>
                              <RedCountBadge count={unread} ring="dark" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        {/* Desktop Tab Bar */}
        <div className="hidden md:flex flex-wrap gap-2 p-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'users', label: `Users (${users.length})` },
              { id: 'resource-cards', label: 'Resource Cards' },
              { id: 'college-decider', label: 'College Decider' },
              {
                id: 'counselling-requests',
                label: pendingRequestsCount > 0 ? `Counselling Requests (${pendingRequestsCount} pending)` : 'Counselling Requests',
              },
              { id: 'counselling-archive', label: 'Counselling Archive' },
              { id: 'navbar', label: 'Navbar Settings' },
              { id: 'notices', label: `Notice Board (${notices.length})` },
              { id: 'internships', label: `Internship Hunt (${internships.length})` },
              { id: 'logos', label: `Logo Inventory (${orgLogos.length})` },
              { id: 'ads', label: `Advertisement (${popupAdConfig.activeAdType === 'none' ? 'Off' : 'Live'})` },
              { id: 'card-design', label: `Card Design (${isSnapshotThemeActive(snapshotThemeConfig) ? 'Festive' : 'Default'})` },
              {
                id: 'hero-buttons',
                label: `Hero Buttons (${
                  heroButtonsThemeConfig.themeId === 'status-badges'
                    ? 'Status Badges'
                    : heroButtonsThemeConfig.themeId === 'glow-pills'
                      ? 'Glow Pills'
                      : heroButtonsThemeConfig.themeId === 'custom-5-themes'
                        ? '5 Capsules'
                        : heroButtonsThemeConfig.themeId === 'full-width-cards'
                          ? 'Full-Width Cards'
                          : 'Classic'
                })`,
              },
              {
                id: 'peak-counselling',
                label: `Peak Counselling (${peakCounsellingConfig.activeView === 'peak' ? 'Live' : 'Default'})`,
              },
              { id: 'claims', label: `Payment Claims (${metrics.pendingClaims} pending)` },
              { id: 'subscriptions', label: `Subscriptions (${subs.length})` },
              { id: 'resources', label: `Resources & Ann. (${resources.length})` },
              { id: 'inbox', label: `Enquiries & Logs (${enquiries.length})` },
            ] as { id: AdminTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`relative px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === item.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
              <RedCountBadge count={unreadByTab[item.id] ?? 0} ring="dark" />
            </button>
          ))}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
              {[
                { label: 'Registered Users', val: metrics.totalUsers },
                { label: 'Verified Users', val: metrics.verifiedUsers },
                { label: 'Active Subscriptions', val: metrics.activeSubs },
                { label: 'Pending Payment Claims', val: metrics.pendingClaims },
                { label: 'Expired Subscriptions', val: metrics.expiredSubs },
                { label: 'Recorded Enquiries', val: metrics.totalEnquiries },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl bg-[#111114] border border-white/[0.1] p-3.5 sm:p-4 space-y-1 min-w-0"
                >
                  <p className="text-[10.5px] sm:text-[11px] font-mono text-zinc-400 leading-snug">{m.label}</p>
                  <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">{m.val}</p>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 sm:p-4 text-xs text-zinc-400 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-zinc-300" />
              <span>
                Counts above are <strong className="text-zinc-200">live Firestore operational records</strong> (up to 250 user/claim/subscription docs per query on Spark), not unique visitor traffic. View visitor engagement reports directly in the Firebase / Google Analytics console.
              </span>
            </div>
          </div>
        )}

        {/* USERS */}
        {tab === 'users' && (
          <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-5 space-y-4 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>Registered Accounts</span>
              </h2>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setTab('resource-cards')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <FolderKanban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Send Resource Card</span>
                </button>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email or UID…"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredUsers.map((u) => {
                const sub = subs.find(
                  (s) => s.userId === u.uid && s.productId === PAYMENT_CONFIG.product.id
                );
                const savedSubscribed = sub?.status === 'active';
                const savedExpiry = sub?.expiryDate || '2027-08-31';
                const draft = userSubDrafts[u.uid] ?? {
                  subscribed: savedSubscribed,
                  expiryDate: savedExpiry,
                };
                const hasUnsavedSubChange =
                  draft.subscribed !== savedSubscribed ||
                  (draft.subscribed && (draft.expiryDate || '2027-08-31') !== savedExpiry);
                const isSaving = savingUserUid === u.uid;
                return (
                  <div
                    key={u.uid}
                    className={`rounded-xl border p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 lg:gap-4 text-xs min-w-0 ${
                      hasUnsavedSubChange
                        ? 'bg-amber-500/[0.06] border-amber-400/35'
                        : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white break-words">
                          {u.displayName || 'Unnamed Student'}{' '}
                          <span className="font-normal text-zinc-400 break-all">({u.email})</span>
                        </p>
                        {sub?.status === 'active' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[10px] font-semibold shrink-0">
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>Subscriber</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-400 text-[10px] font-medium shrink-0">
                            Free
                          </span>
                        )}
                        {hasUnsavedSubChange && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-semibold shrink-0">
                            Unsaved — click Save
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10.5px] text-zinc-500 truncate">
                        UID: {u.uid} · Joined: {formatFirestoreDate(u.createdAt)}
                      </p>
                      <p className="text-[11px] text-zinc-300 leading-relaxed">
                        Email: {u.emailVerified ? 'Verified' : 'Unverified'} · Account:{' '}
                        <strong>{u.accountStatus}</strong> · Valid Until:{' '}
                        <strong>{sub?.expiryDate || '—'}</strong>
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto lg:shrink-0">
                      <div className="grid grid-cols-2 sm:inline-flex rounded-lg p-0.5 bg-black/40 border border-white/[0.12]">
                        <button
                          type="button"
                          onClick={() =>
                            setUserSubDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, subscribed: false },
                            }))
                          }
                          className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                            !draft.subscribed ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          Not Subscribed
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setUserSubDrafts((prev) => ({
                              ...prev,
                              [u.uid]: {
                                subscribed: true,
                                expiryDate: draft.expiryDate || '2027-08-31',
                              },
                            }))
                          }
                          className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                            draft.subscribed
                              ? 'bg-emerald-500 text-zinc-950'
                              : 'text-zinc-400 hover:text-emerald-200'
                          }`}
                        >
                          Subscriber
                        </button>
                      </div>

                      {draft.subscribed && (
                        <input
                          type="date"
                          value={draft.expiryDate}
                          onChange={(e) =>
                            setUserSubDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, expiryDate: e.target.value },
                            }))
                          }
                          aria-label={`Subscription expiry date for ${u.email}`}
                          className="w-full sm:w-auto px-2.5 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/[0.12] text-[11px] text-white"
                        />
                      )}

                      <div className="grid grid-cols-2 sm:flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleSaveUserSubscription(u)}
                          className={`px-3 py-2 sm:py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50 transition-colors ${
                            hasUnsavedSubChange
                              ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 ring-2 ring-amber-300/35'
                              : 'bg-white text-zinc-950 hover:bg-zinc-200'
                          }`}
                        >
                          {isSaving ? 'Saving…' : hasUnsavedSubChange ? 'Save Change' : 'Save'}
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const next = u.accountStatus === 'suspended' ? 'active' : 'suspended';
                              await adminToggleUserStatus(user.uid, u.uid, next);
                              notify(`Account set to ${next}.`);
                              await loadAll();
                            } catch (err) {
                              notify(formatAdminError(err, 'Could not update account status.'), 'err');
                            }
                          }}
                          className="px-3 py-2 sm:py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.12] text-[11px] font-medium text-white cursor-pointer"
                        >
                          {u.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NOTICE BOARD MANAGER */}
        {tab === 'notices' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <Bell className="w-4 h-4" aria-hidden="true" />
                    <span>Publish IISER Notice</span>
                  </h2>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Text-only cards on <code className="text-zinc-200">/notice-board</code> that vanish automatically after expiry.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigatePage('notice-board')}
                  className="text-[11px] text-zinc-200 underline underline-offset-2 hover:text-white shrink-0 cursor-pointer"
                >
                  Open Board
                </button>
              </div>

              <form onSubmit={(e) => void handleSaveNotice(e)} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Notice Title <span className="text-red-300">*</span>
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={160}
                    value={noticeTitle}
                    onChange={(e) => setNoticeTitle(e.target.value)}
                    placeholder="e.g. IAT 2027 Registration Date Announced"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Description <span className="text-red-300">*</span>
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={3000}
                    rows={4}
                    value={noticeDesc}
                    onChange={(e) => setNoticeDesc(e.target.value)}
                    placeholder="Write dates, instructions, or IISER update details… (longer notices automatically get a wider card)"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 resize-y"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-300">
                    Optional Official Link (https://)
                  </label>
                  <input
                    type="url"
                    value={noticeLink}
                    onChange={(e) => setNoticeLink(e.target.value)}
                    placeholder="https://iiseradmission.in (leave blank if none)"
                    className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-300">Card Theme</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'purple',
                          label: 'Purple',
                          cls: 'home-halftone-purple notice-halftone-border-purple',
                        },
                        {
                          id: 'silver',
                          label: 'Silver',
                          cls: 'home-halftone-silver notice-halftone-border-silver',
                        },
                        {
                          id: 'orange',
                          label: 'Orange',
                          cls: 'notice-halftone-orange notice-halftone-border-orange',
                        },
                      ] as { id: NoticeTheme; label: string; cls: string }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setNoticeTheme(t.id)}
                        className={`${t.cls} rounded-xl border p-2.5 text-center text-[11px] font-semibold text-white cursor-pointer transition-all ${
                          noticeTheme === t.id ? 'ring-2 ring-white scale-[1.02]' : 'opacity-70 hover:opacity-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="text-[11px] font-medium text-zinc-300">Auto-Expiry</label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/[0.05] border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setNoticeExpiryMode('days')}
                      className={`py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        noticeExpiryMode === 'days' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                      }`}
                    >
                      Valid for Days
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoticeExpiryMode('date')}
                      className={`py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        noticeExpiryMode === 'date' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                      }`}
                    >
                      Expiry Date
                    </button>
                  </div>

                  {noticeExpiryMode === 'days' ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        required
                        value={noticeDays}
                        onChange={(e) => setNoticeDays(e.target.value)}
                        className="w-24 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white"
                      />
                      <span className="text-xs text-zinc-400">days from now (max 365)</span>
                    </div>
                  ) : (
                    <input
                      type="date"
                      required
                      value={noticeDate}
                      onChange={(e) => setNoticeDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={noticeBusy}
                  className="w-full py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
                >
                  {noticeBusy ? 'Publishing…' : 'Publish Notice'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Published Notices ({notices.length})
              </h2>
              {notices.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  No notices published yet. Create one using the form to show it live on /notice-board.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {notices.map((n) => {
                    const isExpired = !n.expiresAt || n.expiresAt.toMillis() <= Date.now();
                    const themeClass =
                      n.theme === 'purple'
                        ? 'home-halftone-purple notice-halftone-border-purple'
                        : n.theme === 'orange'
                          ? 'notice-halftone-orange notice-halftone-border-orange'
                          : 'home-halftone-silver notice-halftone-border-silver';
                    return (
                      <div
                        key={n.id}
                        className={`${themeClass} rounded-xl border p-3.5 sm:p-4 flex items-start justify-between gap-2.5 sm:gap-3 text-xs min-w-0 ${
                          isExpired ? 'opacity-55' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <p className="font-display font-bold text-white text-sm break-words">{n.title}</p>
                            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-full bg-black/35 border border-white/15 text-zinc-200">
                              {n.theme}
                            </span>
                            <span
                              className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                                isExpired
                                  ? 'bg-red-500/20 border-red-400/30 text-red-200'
                                  : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'
                              }`}
                            >
                              {isExpired ? 'Expired' : 'Active'}
                            </span>
                          </div>
                          <p className="text-zinc-200/85 line-clamp-2 break-words">{n.description}</p>
                          <p className="font-mono text-[10.5px] text-zinc-300/80 break-all line-clamp-1">
                            Expires: {formatFirestoreDate(n.expiresAt)}
                            {n.link ? ` · ${n.link}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeleteNotice(user.uid, n.id, n.title);
                            notify('Notice deleted.');
                            await loadAll();
                          }}
                          aria-label={`Delete notice ${n.title}`}
                          className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-black/30 hover:bg-red-500/25 text-red-200 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PAYMENT CLAIMS */}
        {tab === 'claims' && (
          <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Manual Payment Claims (Spark Verification)
                </h2>
                <p className="text-xs text-zinc-400">
                  Always verify the reference ID inside your Razorpay or bank dashboard before approving.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="date"
                  value={expiryDraft}
                  onChange={(e) => setExpiryDraft(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                />
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Optional admin note"
                  maxLength={300}
                  className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>
            </div>

            {claims.length === 0 ? (
              <p className="text-xs text-zinc-400">No payment claims submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {claims.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs min-w-0"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-mono text-white font-semibold break-all">
                        Ref: {c.referenceId} · ₹{c.amount} {c.currency}
                      </p>
                      <p className="text-zinc-400 break-words">
                        {c.userEmail} · {c.method} · Status:{' '}
                        <strong className="text-zinc-200">{c.status}</strong>
                      </p>
                      {c.note && <p className="text-zinc-300 break-words">Student note: {c.note}</p>}
                      {c.adminNote && <p className="text-zinc-400 break-words">Admin note: {c.adminNote}</p>}
                    </div>
                    <div className="grid grid-cols-2 sm:flex gap-2 w-full sm:w-auto sm:shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminReviewPaymentClaim({
                              adminUid: user.uid,
                              claim: c,
                              decision: 'approved',
                              adminNote: noteDraft,
                              expiryDate: expiryDraft,
                            });
                            setNoteDraft('');
                            notify(`Approved claim ${c.referenceId} and activated subscription.`);
                            await loadAll();
                          } catch (err) {
                            notify(formatAdminError(err, 'Could not approve claim.'), 'err');
                          }
                        }}
                        className="px-3 py-2 sm:py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-semibold cursor-pointer hover:bg-emerald-400"
                      >
                        Approve &amp; Activate
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await adminReviewPaymentClaim({
                              adminUid: user.uid,
                              claim: c,
                              decision: 'rejected',
                              adminNote: noteDraft,
                              expiryDate: '',
                            });
                            setNoteDraft('');
                            notify(`Rejected claim ${c.referenceId}.`);
                            await loadAll();
                          } catch (err) {
                            notify(formatAdminError(err, 'Could not reject claim.'), 'err');
                          }
                        }}
                        className="px-3 py-2 sm:py-1.5 rounded-lg bg-red-500/20 border border-red-400/30 text-red-200 font-semibold cursor-pointer hover:bg-red-500/30"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUBSCRIPTIONS */}
        {tab === 'subscriptions' && (
          <div className="space-y-4">
            {/* Admin-controlled public NSICGP card settings (explicit Save required) */}
            <div className="nsicgp-halftone-glass p-4 sm:p-5 space-y-4">
              <div className="relative z-10 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <Tag className="w-4 h-4 text-purple-200 shrink-0" aria-hidden="true" />
                      <span>NSICGP Public Card Controls</span>
                    </h2>
                    <p className="text-[11.5px] text-purple-100/75 mt-0.5">
                      Changes stay as a draft until you press <strong>Save NSICGP Settings</strong>. Price updates across the whole website from a single Firestore document.
                    </p>
                  </div>
                  {cfgHasChanges && (
                    <span className="self-start sm:self-center px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10.5px] font-semibold text-amber-200 shrink-0">
                      Unsaved Changes
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                  {/* Button mode toggle */}
                  <div className="rounded-xl bg-black/35 border border-white/15 p-3 space-y-2">
                    <span className="block font-mono text-[10.5px] uppercase tracking-wider text-purple-100/75">
                      Primary Button Label
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCfgButtonModeDraft('advance_booking')}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          cfgButtonModeDraft === 'advance_booking'
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-white/[0.05] text-zinc-200 border-white/15 hover:bg-white/[0.12]'
                        }`}
                      >
                        Advance Book
                      </button>
                      <button
                        type="button"
                        onClick={() => setCfgButtonModeDraft('book_now')}
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          cfgButtonModeDraft === 'book_now'
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-white/[0.05] text-zinc-200 border-white/15 hover:bg-white/[0.12]'
                        }`}
                      >
                        Book Now
                      </button>
                    </div>
                  </div>

                  {/* Dynamic price input */}
                  <div className="rounded-xl bg-black/35 border border-white/15 p-3 space-y-2">
                    <label
                      htmlFor="admin-nsicgp-price"
                      className="block font-mono text-[10.5px] uppercase tracking-wider text-purple-100/75"
                    >
                      NSICGP Price (INR ₹)
                    </label>
                    <input
                      id="admin-nsicgp-price"
                      type="number"
                      min={1}
                      max={99999}
                      step={1}
                      value={cfgPriceDraft}
                      onChange={(e) => setCfgPriceDraft(e.target.value)}
                      placeholder="139"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/20 text-sm font-bold text-white tabular-nums focus:outline-none focus:border-white/60"
                    />
                  </div>

                  {/* Green discount badge toggle + percent */}
                  <div className="rounded-xl bg-black/35 border border-white/15 p-3 space-y-2 sm:col-span-2 lg:col-span-1">
                    <span className="block font-mono text-[10.5px] uppercase tracking-wider text-purple-100/75">
                      Green Discount Button
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCfgShowDiscountDraft((prev) => !prev)}
                        className={`px-3 py-2 rounded-lg text-[11px] font-semibold border cursor-pointer shrink-0 transition-colors ${
                          cfgShowDiscountDraft
                            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                            : 'bg-white/[0.06] border-white/15 text-zinc-300'
                        }`}
                      >
                        {cfgShowDiscountDraft ? 'Shown' : 'Hidden'}
                      </button>
                      <div className="relative flex-1 min-w-0">
                        <input
                          type="number"
                          min={0}
                          max={99}
                          step={1}
                          aria-label="Discount percentage"
                          value={cfgDiscountPctDraft}
                          onChange={(e) => setCfgDiscountPctDraft(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2 pr-7 rounded-lg bg-black/50 border border-white/20 text-xs font-bold text-white tabular-nums focus:outline-none focus:border-emerald-400/70"
                        />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-zinc-400">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live button preview + explicit Save action */}
                <div className="pt-3 border-t nsicgp-halftone-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-purple-100/65 mr-1">
                      Preview:
                    </span>
                    <span className="btn-nsicgp-white-price inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold">
                      <CreditCard className="w-4 h-4 shrink-0 text-[#09090b]" aria-hidden="true" />
                      <span className="text-[#09090b]">
                        {cfgButtonModeDraft === 'book_now' ? 'Book Now' : 'Advance Book'}
                      </span>
                      <span className="text-emerald-600 font-extrabold tabular-nums">
                        ₹{Number.isFinite(parsedCfgPrice) && parsedCfgPrice > 0 ? parsedCfgPrice : nsicgpConfig.priceInr}
                      </span>
                    </span>
                    {cfgShowDiscountDraft && parsedCfgDiscount > 0 && (
                      <span className="nsicgp-discount-pill px-2.5 py-1.5 text-xs font-bold">
                        <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{parsedCfgDiscount}% OFF</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={cfgSaving || !cfgHasChanges}
                    onClick={() => void handleSaveNsicgpConfig()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-200 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{cfgSaving ? 'Saving…' : 'Save NSICGP Settings'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-5 space-y-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">Subscription Records</h2>
            {subs.length === 0 ? (
              <p className="text-xs text-zinc-400">No subscription records created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {subs.map((s) => (
                  <div
                    key={s.subscriptionId}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs min-w-0"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-mono text-white font-semibold break-all sm:truncate">
                        {s.subscriptionId}
                      </p>
                      <p className="text-zinc-400 break-words">
                        Status: <strong className="text-zinc-200">{s.status}</strong> · Expiry:{' '}
                        {s.expiryDate || '—'} · Product: {s.productId || PAYMENT_CONFIG.product.id}
                      </p>
                      {s.adminNote && <p className="text-zinc-400 break-words">Note: {s.adminNote}</p>}
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 w-full sm:w-auto sm:shrink-0">
                      {(['active', 'expired', 'suspended', 'rejected'] as SubscriptionStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={async () => {
                              try {
                                await adminUpsertSubscription({
                                  adminUid: user.uid,
                                  userId: s.userId,
                                  productId: s.productId,
                                  status: st,
                                  expiryDate: st === 'active' ? expiryDraft : s.expiryDate,
                                  adminNote: `Admin set status to ${st}`,
                                });
                                notify(`Subscription updated to ${st}.`);
                                await loadAll();
                              } catch (err) {
                                notify(formatAdminError(err, 'Could not update subscription.'), 'err');
                              }
                            }}
                            className="px-2.5 py-2 sm:py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.1] text-[11px] capitalize text-zinc-200 cursor-pointer"
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        )}

        {/* RESOURCES & ANNOUNCEMENTS */}
        {tab === 'resources' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>External Resource Metadata</span>
              </h2>
              <p className="text-[11px] text-zinc-400">
                Spark mode: no PDF uploads to Firebase Storage. Store HTTPS links to destinations that independently manage access.
              </p>
              <form onSubmit={(e) => void handleSaveResource(e)} className="space-y-2.5">
                <input
                  required
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  placeholder="Resource title"
                  maxLength={140}
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  value={resDesc}
                  onChange={(e) => setResDesc(e.target.value)}
                  placeholder="Short description"
                  maxLength={600}
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  required
                  type="url"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={resCat}
                    onChange={(e) => setResCat(e.target.value as ResourceCategory)}
                    className="px-2 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-[11px] text-white"
                  >
                    <option value="counselling_guide">Guide</option>
                    <option value="official_link">Official Link</option>
                    <option value="video">Video</option>
                    <option value="checklist">Checklist</option>
                    <option value="template">Template</option>
                  </select>
                  <select
                    value={resAccess}
                    onChange={(e) => {
                      const val = e.target.value as 'public' | 'subscriber';
                      setResAccess(val);
                      setResProduct(val === 'public' ? 'free' : 'nsicgp_season_2');
                    }}
                    className="px-2 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-[11px] text-white"
                  >
                    <option value="subscriber">Subscriber</option>
                    <option value="public">Public</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 px-2">
                    <input
                      type="checkbox"
                      checked={resPublished}
                      onChange={(e) => setResPublished(e.target.checked)}
                    />
                    <span>Published</span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
                >
                  Save Resource
                </button>
              </form>
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                {resources.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg bg-white/[0.03] border border-white/[0.08] p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{r.title}</p>
                      <p className="text-[10.5px] text-zinc-400">
                        {r.accessLevel} · {r.published ? 'published' : 'draft'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteResource(r.id);
                        notify('Resource deleted.');
                        await loadAll();
                      }}
                      className="text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4" />
                <span>Announcements</span>
              </h2>
              <form onSubmit={(e) => void handleSaveAnnouncement(e)} className="space-y-2.5">
                <input
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  maxLength={140}
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={3}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Message shown inside Student Dashboard…"
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as 'all' | 'subscribers')}
                  className="w-full px-3 py-2 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                >
                  <option value="all">All signed-in students</option>
                  <option value="subscribers">Active subscribers only</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
                >
                  Publish Announcement
                </button>
              </form>
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                {announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg bg-white/[0.03] border border-white/[0.08] p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{a.title}</p>
                      <p className="text-[10.5px] text-zinc-400">{a.audience}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteAnnouncement(a.id);
                        notify('Announcement deleted.');
                        await loadAll();
                      }}
                      className="text-red-300 hover:text-red-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ENQUIRIES, FEEDBACK & AUDIT LOGS */}
        {tab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0" />
                <span>Enquiries ({enquiries.length}) &amp; Feedback ({feedback.length})</span>
              </h2>
              <div className="space-y-2">
                {enquiries.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 text-xs space-y-1.5 min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-white break-all">{q.email}</strong>
                      <select
                        value={q.status}
                        onChange={async (e) => {
                          await adminUpdateEnquiryStatus(
                            q.id,
                            e.target.value as AdminEnquiryRow['status']
                          );
                          await loadAll();
                        }}
                        className="bg-[#0b0b0e] border border-white/[0.12] rounded px-1.5 py-0.5 text-[10.5px] text-zinc-200 shrink-0"
                      >
                        <option value="new">new</option>
                        <option value="reviewed">reviewed</option>
                        <option value="resolved">resolved</option>
                      </select>
                    </div>
                    <p className="text-zinc-300 break-words">{q.message}</p>
                  </div>
                ))}
                {feedback.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-3 text-xs space-y-1 min-w-0"
                  >
                    <p className="font-mono text-[10.5px] uppercase text-zinc-400">
                      Feedback · {f.category}
                    </p>
                    <p className="text-zinc-300 break-words">{f.message}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-3.5 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">Immutable Audit Log</h2>
              {logs.length === 0 ? (
                <p className="text-xs text-zinc-400">No admin actions recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {logs.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-lg bg-white/[0.03] border border-white/[0.08] p-2.5 text-[11px] space-y-0.5 min-w-0"
                    >
                      <p className="font-mono text-white break-all">
                        {l.action} · {l.targetType}:{l.targetId}
                      </p>
                      <p className="text-zinc-400 break-words">
                        {l.note} · {formatFirestoreDate(l.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {/* INTERNSHIP HUNT */}
        {tab === 'internships' && (
          <AdminInternshipSection
            adminUid={user.uid}
            internships={internships}
            organizations={orgLogos}
            onRefresh={loadAll}
            onNotify={notify}
            onOpenLogoInventory={() => setTab('logos')}
          />
        )}
        {/* DEDICATED LOGO INVENTORY */}
        {tab === 'logos' && (
          <AdminInternshipSection
            adminUid={user.uid}
            internships={internships}
            organizations={orgLogos}
            onRefresh={loadAll}
            onNotify={notify}
            standaloneLogosOnly
            onOpenInternships={() => setTab('internships')}
          />
        )}
        {/* POPUP ADVERTISEMENT CONTROL */}
        {tab === 'ads' && (
          <AdminAdvertisementSection
            adminUid={user.uid}
            initialConfig={popupAdConfig}
            onConfigSaved={(saved) => setPopupAdConfig(saved)}
            onNotify={notify}
            onNavigatePage={onNavigatePage}
          />
        )}
        {/* HOMEPAGE SNAPSHOT CARD FESTIVE DESIGN & QUICK ACCESS */}
        {tab === 'card-design' && (
          <div className="space-y-6">
            <AdminSnapshotThemeSection
              adminUid={user.uid}
              initialConfig={snapshotThemeConfig}
              onConfigSaved={(saved) => setSnapshotThemeConfig(saved)}
              onNotify={notify}
            />
            <AdminSnapshotQuickAccessSection
              adminUid={user.uid}
              initialConfig={snapshotQuickAccessConfig}
              onConfigSaved={(saved) => setSnapshotQuickAccessConfig(saved)}
              onNotify={notify}
            />
          </div>
        )}
        {/* HOMEPAGE HERO BUTTONS CUSTOMIZATION */}
        {tab === 'hero-buttons' && (
          <AdminHeroButtonsSection
            adminUid={user.uid}
            initialConfig={heroButtonsThemeConfig}
            onConfigSaved={(saved) => setHeroButtonsThemeConfig(saved)}
            onNotify={notify}
          />
        )}
        {/* PEAK COUNSELLING DYNAMIC CONTROLS */}
        {tab === 'peak-counselling' && (
          <AdminPeakCounsellingSection
            adminUid={user.uid}
            initialConfig={peakCounsellingConfig}
            onConfigSaved={(saved) => setPeakCounsellingConfig(saved)}
            onNotify={notify}
          />
        )}
        {/* CUSTOM RESOURCE CARDS BUILDER (II RESOURCE BOARD) */}
        {tab === 'resource-cards' && (
          <AdminResourceCardsSection
            adminUid={user.uid}
            users={users}
            subs={subs}
            onNotify={notify}
          />
        )}
        {/* COLLEGE DECIDER + AFTER-EXAM COUNSELLING ADMIN */}
        {tab === 'college-decider' && (
          <SectionErrorBoundary
            sectionTitle="College Decider Admin"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-6 text-xs text-zinc-400">
                  Loading College Decider controls...
                </div>
              }
            >
              <AdminCollegeDeciderSection
                adminUid={user.uid}
                users={users}
                onNotify={notify}
                pendingRequestsCount={pendingRequestsCount}
                onOpenRequests={() => handleSelectTab('counselling-requests')}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}
        {/* COUNSELLING APPROVAL REQUESTS (SYSTEM 2) */}
        {tab === 'counselling-requests' && (
          <SectionErrorBoundary
            sectionTitle="Counselling Requests Admin"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-6 text-xs text-zinc-400">
                  Loading Counselling Requests...
                </div>
              }
            >
              <AdminCounsellingRequestsSection
                onNotify={notify}
                onPendingCountChange={(count) => setPendingRequestsCount(count)}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}
        {/* COUNSELLING ARCHIVE & LINK SETTINGS */}
        {tab === 'counselling-archive' && (
          <SectionErrorBoundary
            sectionTitle="Counselling Archive Admin"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-6 text-xs text-zinc-400">
                  Loading Counselling Archive...
                </div>
              }
            >
              <AdminCounsellingArchiveSection
                adminUid={user.uid}
                onNotify={notify}
                onOpenRequests={() => setTab('counselling-requests')}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}
        {/* NAVIGATION BAR STRUCTURAL CONTROLS */}
        {tab === 'navbar' && (
          <SectionErrorBoundary
            sectionTitle="Navigation Bar Admin"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <AdminNavbarSection
              onSaved={() => notify('Saved navigation bar configuration live for all visitors.')}
              onError={(err) => notify(err, 'err')}
            />
          </SectionErrorBoundary>
        )}
      </div>
    </div>
  );
}
