import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Award,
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
  Flag,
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
  Table2,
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
  adminDeleteResource,
  adminReviewPaymentClaim,
  adminSaveAnnouncement,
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
import { adminSubscribeUnseenCount } from '../features/roadmapGenerator/storage';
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
import {
  adminClearCareerEnrollFlag,
  adminUpdateUserCareerEnrollments,
  CAREER_WORKSHOP_PRODUCT_ID,
  DEFAULT_CAREER_CONFIG,
  formatCareerDate,
  getWorkshopPassStatus,
  loadCareerConfig,
  type CareerConfig,
} from '../services/career';
import { AdminAdvertisementSection } from './AdminAdvertisementSection';
import { AdminHeroButtonsSection } from './AdminHeroButtonsSection';
import { AdminInternshipSection } from './AdminInternshipSection';
import { AdminResourceCardsSection } from './AdminResourceCardsSection';
import { AdminNavbarSection } from './AdminNavbarSection';
import { AdminSnapshotThemeSection } from './AdminSnapshotThemeSection';
import { AdminSnapshotQuickAccessSection } from './AdminSnapshotQuickAccessSection';
import { NoticeControlSupremityPanel } from './NoticeControlSupremityPanel';
import { AdminUnifiedOverviewSection } from './AdminUnifiedOverviewSection';
import { useFirebase } from './FirebaseProvider';
import { useNsicgpConfig, type NsicgpButtonMode } from './NsicgpConfigProvider';
import {
  DEFAULT_HERO_BUTTONS_THEME,
  loadHeroButtonsThemeConfig,
  type HeroButtonsThemeConfig,
} from '../services/heroButtonsTheme';
import {
  DEFAULT_TOOLS_SHOWCASE_CONFIG,
  loadToolsShowcaseThemesConfig,
  type ToolsShowcaseSiteConfig,
} from '../services/toolsShowcaseTheme';
import {
  DEFAULT_COLLEGE_SPACE_CONFIG,
  loadCollegeSpaceConfig,
  type CollegeSpaceSiteConfig,
} from '../services/collegeSpaceConfig';
import {
  DEFAULT_PEAK_COUNSELLING_CONFIG,
  loadPeakCounsellingDraft,
  type PeakCounsellingConfig,
} from '../services/peakCounselling';
import { AdminCollegeSpaceSection } from './AdminCollegeSpaceSection';
import { AdminPeakCounsellingSection } from './AdminPeakCounsellingSection';
import { AdminPageBackgroundsSection } from './AdminPageBackgroundsSection';
import {
  DEFAULT_PAGE_BACKGROUND_THEME,
  loadPageBackgroundThemeConfig,
  type PageBackgroundThemeConfig,
} from '../services/pageBackgroundTheme';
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

const AdminRoadmapSection = lazyWithRetry(() =>
  import('../features/roadmapGenerator/AdminRoadmapSection').then((m) => ({
    default: m.AdminRoadmapSection,
  }))
);

const AdminRankPredictorSection = lazyWithRetry(() =>
  import('./AdminRankPredictorSection').then((m) => ({
    default: m.AdminRankPredictorSection,
  }))
);

const AdminCareerSection = lazyWithRetry(() =>
  import('./AdminCareerSection').then((m) => ({
    default: m.AdminCareerSection,
  }))
);

type AdminTab =
  | 'overview'
  | 'users'
  | 'resource-cards'
  | 'college-decider'
  | 'rank-predictor'
  | 'roadmap-generator'
  | 'counselling-requests'
  | 'counselling-archive'
  | 'navbar'
  | 'notices'
  | 'internships'
  | 'career'
  | 'logos'
  | 'ads'
  | 'card-design'
  | 'hero-buttons'
  | 'page-backgrounds'
  | 'college-space'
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
  const [toolsShowcaseConfig, setToolsShowcaseConfig] =
    useState<ToolsShowcaseSiteConfig>(DEFAULT_TOOLS_SHOWCASE_CONFIG);
  const [pageBackgroundConfig, setPageBackgroundConfig] =
    useState<PageBackgroundThemeConfig>(DEFAULT_PAGE_BACKGROUND_THEME);
  const [collegeSpaceConfig, setCollegeSpaceConfig] =
    useState<CollegeSpaceSiteConfig>(DEFAULT_COLLEGE_SPACE_CONFIG);
  const [peakCounsellingConfig, setPeakCounsellingConfig] =
    useState<PeakCounsellingConfig>(DEFAULT_PEAK_COUNSELLING_CONFIG);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [counsellingRequests, setCounsellingRequests] = useState<CounsellingRequestRecord[]>([]);
  const [archiveFailures, setArchiveFailures] = useState<ArchiveFailureRecord[]>([]);
  const [deciderUsage, setDeciderUsage] = useState<DeciderUsageRecord[]>([]);
  const [unseenRoadmapsCount, setUnseenRoadmapsCount] = useState<number>(0);
  const [notifTick, setNotifTick] = useState(0);

  const [usersSubTab, setUsersSubTab] = useState<'counselling' | 'workshop-pass'>('counselling');
  const [userSearch, setUserSearch] = useState('');
  const [expiryDraft, setExpiryDraft] = useState('2027-08-31');
  const [noteDraft, setNoteDraft] = useState('');
  const [userSubDrafts, setUserSubDrafts] = useState<
    Record<string, { subscribed: boolean; expiryDate: string }>
  >({});
  const [savingUserUid, setSavingUserUid] = useState<string | null>(null);
  const [workshopPassDrafts, setWorkshopPassDrafts] = useState<
    Record<string, { active: boolean; expiryDate: string; adminNote: string }>
  >({});
  const [careerConfig, setCareerConfig] = useState<CareerConfig>(DEFAULT_CAREER_CONFIG);
  const [savingWorkshopPassUid, setSavingWorkshopPassUid] = useState<string | null>(null);
  const [clearingEnrollFlagUid, setClearingEnrollFlagUid] = useState<string | null>(null);
  const [savingEnrollmentsUid, setSavingEnrollmentsUid] = useState<string | null>(null);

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
        toolsThemesCfg,
        pageBgCfg,
        csConfig,
        peakConfig,
        reqRows,
        failureRows,
        usageRows,
        careerCfg,
      ] = await Promise.all([
        loadAdminOverviewData(),
        loadAdminInternships(),
        loadAllOrganizationLogos(),
        loadPopupAdConfig().catch(() => DEFAULT_POPUP_AD_CONFIG),
        loadSnapshotThemeConfig().catch(() => DEFAULT_SNAPSHOT_THEME),
        loadSnapshotQuickAccessConfig().catch(() => DEFAULT_SNAPSHOT_QUICK_ACCESS),
        loadHeroButtonsThemeConfig().catch(() => DEFAULT_HERO_BUTTONS_THEME),
        loadToolsShowcaseThemesConfig().catch(() => DEFAULT_TOOLS_SHOWCASE_CONFIG),
        loadPageBackgroundThemeConfig().catch(() => DEFAULT_PAGE_BACKGROUND_THEME),
        loadCollegeSpaceConfig().catch(() => DEFAULT_COLLEGE_SPACE_CONFIG),
        loadPeakCounsellingDraft().catch(() => DEFAULT_PEAK_COUNSELLING_CONFIG),
        adminListCounsellingRequests(500).catch((err) => {
          console.error('Failed to load counselling requests:', err);
          setToast({
            msg: formatAdminError(err, 'Could not load counselling requests.'),
            kind: 'err',
          });
          return [];
        }),
        adminLoadArchiveFailures().catch(() => []),
        adminLoadDeciderUsage().catch(() => []),
        loadCareerConfig(null, true).catch(() => DEFAULT_CAREER_CONFIG),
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
      setToolsShowcaseConfig(toolsThemesCfg);
      setPageBackgroundConfig(pageBgCfg);
      setCollegeSpaceConfig(csConfig);
      setPeakCounsellingConfig(peakConfig);
      setCounsellingRequests(reqRows);
      setArchiveFailures(failureRows);
      setDeciderUsage(usageRows);
      setCareerConfig(careerCfg);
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
      const nextWorkshopDrafts: Record<
        string,
        { active: boolean; expiryDate: string; adminNote: string }
      > = {};
      for (const u of data.users) {
        const wSub = data.subscriptions.find(
          (s) => s.userId === u.uid && s.productId === CAREER_WORKSHOP_PRODUCT_ID
        );
        nextWorkshopDrafts[u.uid] = {
          active: getWorkshopPassStatus(wSub) === 'active',
          expiryDate: wSub?.expiryDate || '2027-08-31',
          adminNote: wSub?.adminNote || '',
        };
      }
      setWorkshopPassDrafts(nextWorkshopDrafts);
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

  useEffect(() => {
    if (!user || !user.emailVerified || user.email?.toLowerCase() !== 'ajana2006@gmail.com') return;
    const unsub = adminSubscribeUnseenCount((count) => {
      setUnseenRoadmapsCount(count);
    });
    return () => unsub();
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

  const pendingEnrollUsersCount = useMemo(
    () => users.filter((u) => Boolean(u.careerEnrollPending)).length,
    [users]
  );

  const unreadByTab: Partial<Record<AdminTab, number>> = {
    'counselling-requests': adminUnreadEvents.requests.length,
    claims: adminUnreadEvents.claims.length,
    inbox: adminUnreadEvents.inbox.length,
    users: adminUnreadEvents.users.length + pendingEnrollUsersCount,
    'counselling-archive': adminUnreadEvents.archiveFailures.length,
    'college-decider': adminUnreadEvents.deciderUsage.length,
    'roadmap-generator': unseenRoadmapsCount,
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
    { id: 'overview', group: 'core', label: 'Unified Overview', shortLabel: 'Unified', icon: LayoutGrid },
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
      id: 'rank-predictor',
      group: 'counselling',
      label: 'Rank Predictor CSV',
      shortLabel: 'Predictor',
      icon: Table2,
    },
    {
      id: 'roadmap-generator',
      group: 'counselling',
      label: 'Roadmap Generator',
      shortLabel: 'Roadmap',
      icon: Compass,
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
      id: 'career',
      group: 'content',
      label: 'Career Portal',
      shortLabel: 'Career',
      icon: Award,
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
    { id: 'page-backgrounds', group: 'design', label: 'Page Backgrounds', shortLabel: 'Bg Theme', icon: Sparkles },
    { id: 'college-space', group: 'design', label: 'College Space', shortLabel: 'College Space', icon: BookOpen },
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

  const handleSaveWorkshopPass = async (targetUser: AdminUserRow) => {
    if (!user) return;
    const draft = workshopPassDrafts[targetUser.uid] ?? {
      active: false,
      expiryDate: '2027-08-31',
      adminNote: '',
    };
    const cleanExpiry = draft.active ? draft.expiryDate.trim() || '2027-08-31' : draft.expiryDate.trim();
    const cleanNote =
      draft.adminNote.trim() ||
      (draft.active
        ? `Granted Workshop Pass by admin (${targetUser.email})`
        : `Workshop Pass revoked by admin (${targetUser.email})`);
    setSavingWorkshopPassUid(targetUser.uid);
    try {
      await adminUpsertSubscription({
        adminUid: user.uid,
        userId: targetUser.uid,
        productId: CAREER_WORKSHOP_PRODUCT_ID,
        status: draft.active ? 'active' : 'expired',
        expiryDate: cleanExpiry,
        paymentId: draft.active ? 'admin_workshop_pass_grant' : 'admin_workshop_pass_revoked',
        adminNote: cleanNote,
      });
      notify(
        draft.active
          ? `${targetUser.displayName || targetUser.email} granted Workshop Pass (valid until ${cleanExpiry})!`
          : `Workshop Pass revoked for ${targetUser.displayName || targetUser.email}. Pending requests stay reviewable.`
      );
      await loadAll();
    } catch (err) {
      notify(formatAdminError(err, 'Could not update Workshop Pass.'), 'err');
    } finally {
      setSavingWorkshopPassUid(null);
    }
  };

  const handleClearCareerEnrollFlag = async (targetUser: AdminUserRow) => {
    setClearingEnrollFlagUid(targetUser.uid);
    try {
      await adminClearCareerEnrollFlag(targetUser.uid);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid ? { ...u, careerEnrollPending: false } : u
        )
      );
      notify(`Marked ${targetUser.displayName || targetUser.email} as reviewed.`);
    } catch (err) {
      notify(formatAdminError(err, 'Could not clear Career review flag.'), 'err');
    } finally {
      setClearingEnrollFlagUid(null);
    }
  };

  const handleToggleTrackEnrollment = async (
    targetUser: AdminUserRow,
    trackId: string,
    enrollAndClearPending = false
  ) => {
    if (!trackId) return;
    const current = targetUser.enrolledCareerTrackIds ?? [];
    const alreadyEnrolled = current.includes(trackId);
    const nextIds = enrollAndClearPending
      ? alreadyEnrolled
        ? current
        : [...current, trackId]
      : alreadyEnrolled
        ? current.filter((id) => id !== trackId)
        : [...current, trackId];

    setSavingEnrollmentsUid(targetUser.uid);
    try {
      const savedIds = await adminUpdateUserCareerEnrollments(
        targetUser.uid,
        nextIds,
        enrollAndClearPending
      );
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid
            ? {
                ...u,
                enrolledCareerTrackIds: savedIds,
                ...(enrollAndClearPending ? { careerEnrollPending: false } : {}),
              }
            : u
        )
      );
      const trackTitle =
        careerConfig.tracks.find((t) => t.id === trackId)?.title || trackId;
      notify(
        enrollAndClearPending || !alreadyEnrolled
          ? `Enrolled ${targetUser.displayName || targetUser.email} in "${trackTitle}".`
          : `Removed "${trackTitle}" enrollment for ${targetUser.displayName || targetUser.email}.`
      );
    } catch (err) {
      notify(formatAdminError(err, 'Could not update track enrollment.'), 'err');
    } finally {
      setSavingEnrollmentsUid(null);
    }
  };

  if (!authReady || accessState === 'checking') {
    return (
      <div className="min-h-[calc(100vh-68px)] lg:min-h-[calc(100vh-76px)] admin-glass-backdrop flex items-center justify-center p-6 text-sm text-[#a4a9b8]">
        Verifying administrator permissions via Firestore Security Rules…
      </div>
    );
  }

  if (!user || accessState === 'denied') {
    return (
      <div className="min-h-[calc(100vh-68px)] lg:min-h-[calc(100vh-76px)] admin-glass-backdrop flex items-center justify-center px-5 py-16">
        <div className="max-w-lg w-full rounded-2xl admin-glass-card p-6 sm:p-8 space-y-4">
          <span className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-400/30 flex items-center justify-center text-red-300">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-white">Admin Access Denied</h1>
            <p className="text-xs sm:text-sm text-[#a4a9b8] leading-relaxed">
              Access to <code className="text-slate-100">/admin</code> is enforced strictly by Firestore Security Rules and is allowed only for the verified administrator account.
            </p>
          </div>
          {user ? (
            <div className="rounded-xl admin-glass-subcard p-3.5 space-y-2 text-xs">
              <p className="text-[#a4a9b8]">
                Signed in as <strong className="text-white">{user.email}</strong> (
                {user.emailVerified ? 'verified' : 'unverified'}).
              </p>
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-200 bg-[#0b0b10]/80 rounded-lg px-3 py-2 border border-white/[0.1]">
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
              <p className="text-[11px] text-[#7b8091] leading-relaxed">
                To authorize this account as administrator on Spark, add this UID to <code className="text-slate-200">isAdmin()</code> in <code className="text-slate-200">firestore.rules</code> and redeploy rules.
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
              className="py-2.5 px-4 rounded-xl bg-white/[0.06] border border-white/[0.12] text-slate-200 text-sm font-medium hover:bg-white/[0.12] cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getDesktopBadgeTag = (id: AdminTab): string | undefined => {
    switch (id) {
      case 'users':
        return String(users.length);
      case 'inbox':
        return String(enquiries.length);
      case 'counselling-requests':
        return pendingRequestsCount > 0 ? `${pendingRequestsCount} pending` : undefined;
      case 'peak-counselling':
        return peakCounsellingConfig.activeView === 'peak' ? 'Live' : 'Default';
      case 'claims':
        return `${metrics.pendingClaims} pending`;
      case 'subscriptions':
        return String(subs.length);
      case 'resources':
        return String(resources.length);
      case 'notices':
        return String(notices.length);
      case 'internships':
        return String(internships.length);
      case 'logos':
        return String(orgLogos.length);
      case 'ads':
        return popupAdConfig.activeAdType === 'none' ? 'Off' : 'Live';
      case 'card-design':
        return isSnapshotThemeActive(snapshotThemeConfig)
          ? snapshotThemeConfig.themeId === 'new-year'
            ? 'New Year'
            : 'Christmas'
          : 'Default';
      case 'hero-buttons':
        return heroButtonsThemeConfig.themeId === 'status-badges'
          ? 'Badges'
          : heroButtonsThemeConfig.themeId === 'glow-pills'
            ? 'Glow'
            : heroButtonsThemeConfig.themeId === 'custom-5-themes'
              ? '5 Caps'
              : heroButtonsThemeConfig.themeId === 'full-width-cards'
                ? 'Cards'
                : 'Classic';
      case 'page-backgrounds': {
        const themeTag =
          pageBackgroundConfig.themeId === 'arctic-zenith-abyss'
            ? 'Arctic'
            : pageBackgroundConfig.themeId === 'void-black'
              ? 'Void Black'
              : pageBackgroundConfig.themeId === 'sopabox'
                ? 'SOPABOX'
                : 'Default';
        return pageBackgroundConfig.attachmentMode === 'fixed'
          ? `${themeTag} · Fixed`
          : themeTag;
      }
      default:
        return undefined;
    }
  };

  return (
    <div className="min-h-[calc(100vh-68px)] lg:min-h-[calc(100vh-76px)] admin-glass-backdrop py-5 px-4 sm:px-6 md:p-0 overflow-x-clip">
      <div className="w-full md:min-h-[calc(100vh-68px)] lg:min-h-[calc(100vh-76px)] md:admin-glass-window md:border-0 md:shadow-none md:flex md:items-stretch admin-glass-workspace">
        {/* Desktop Fixed/Sticky Left Sidebar (Full viewport height below navbar, scrollable without visible scrollbar) */}
        <aside
          aria-label="Admin sections"
          className="hidden md:flex md:flex-col md:w-[256px] lg:w-[276px] shrink-0 md:sticky md:top-[68px] lg:top-[76px] md:h-[calc(100vh-68px)] lg:h-[calc(100vh-76px)] border-r border-white/[0.08] admin-glass-sidebar"
        >
          {/* Sidebar Admin Identity Lockup */}
          <div className="px-4 py-4 border-b border-white/[0.08] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Administrator'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover ring-1 ring-white/25 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[radial-gradient(circle_at_35%_28%,#c7cbe0_0%,#3f435a_58%,#11121a_100%)] ring-1 ring-white/25 flex items-center justify-center text-white font-display font-bold text-sm shrink-0 shadow-[0_8px_20px_-6px_rgba(129,140,248,0.35)]">
                  {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white truncate">
                  {user.displayName || 'Administrator'}
                </p>
                <p className="text-[11px] text-[#7b8091] truncate">
                  {user.email || 'Spark Admin'}
                </p>
              </div>
            </div>
          </div>

          {/* Grouped Navigation Rail (Scrollable with hidden scrollbar) */}
          <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-3.5 space-y-4">
              {MOBILE_NAV_GROUPS.map((group) => {
                const grpItems = mobileNavItems.filter((item) => item.group === group.id);
                return (
                  <div key={group.id} className="space-y-1">
                    <div className="flex items-center justify-between px-2.5 pb-1">
                      <span className="text-[11px] font-medium text-[#707587] tracking-wide">
                        {group.label}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-[#545869]">
                        {grpItems.length}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {grpItems.map((item) => {
                        const Icon = item.icon;
                        const active = tab === item.id;
                        const unread = unreadByTab[item.id] ?? 0;
                        const tag = getDesktopBadgeTag(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectTab(item.id)}
                            aria-current={active ? 'page' : undefined}
                            className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[12.5px] transition-all duration-150 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-200/45 ${
                              active
                                ? 'bg-[linear-gradient(96deg,rgba(255,255,255,0.05)_0%,rgba(198,202,226,0.12)_64%,rgba(255,255,255,0.22)_100%)] border border-white/[0.18] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_22px_-12px_rgba(0,0,0,0.85)]'
                                : 'border border-transparent text-[#9ca1b2] hover:text-white hover:bg-white/[0.04]'
                            }`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active ? 'text-white' : 'text-[#767b8d]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate flex-1">{item.label}</span>
                            {tag && (
                              <span
                                className={`font-mono text-[10px] tabular-nums shrink-0 ${
                                  active ? 'text-zinc-200' : 'text-[#6c7182]'
                                }`}
                              >
                                {tag}
                              </span>
                            )}
                            <RedCountBadge
                              count={unread}
                              position="inline"
                              ring="none"
                              maxDisplay={item.id === 'roadmap-generator' ? 25 : 99}
                            />
                            {active && (
                              <span
                                aria-hidden="true"
                                className="w-[2.5px] h-3.5 rounded-full bg-white/85 shrink-0 ml-0.5"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </nav>
          </aside>

          {/* Right Main Workspace Column */}
          <div className="flex-1 min-w-0 flex flex-col space-y-5 md:space-y-0">
            {/* Mobile Admin Header (Exact mobile layout preserved; smoked obsidian slate palette) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 md:hidden">
              <div className="min-w-0">
                <p className="font-mono text-[10px] sm:text-[10.5px] uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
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
                      : 'bg-indigo-400/12 border-indigo-300/25 text-indigo-100 hover:bg-indigo-400/20'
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
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-slate-100 hover:bg-white/[0.12] cursor-pointer min-h-[40px] whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh Data</span>
                </button>
              </div>
            </div>

            {/* Desktop Workspace Header Bar (Matches reference title + pipe metadata + underline sibling tabs) */}
            <header className="hidden md:block px-6 lg:px-8 pt-6 pb-0 border-b border-white/[0.08] bg-white/[0.015]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
                    <h1 className="font-display text-2xl font-bold text-white tracking-tight leading-none">
                      IATX Edge™ Admin Dashboard
                    </h1>
                  </div>
                  <p className="text-[12.5px] text-[#8e93a4] flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      Section: <strong className="font-medium text-slate-100">{activeMobileItem.label}</strong>
                    </span>
                    <span className="text-white/20" aria-hidden="true">|</span>
                    <span>
                      Mode: <strong className="font-medium text-slate-100">Spark-Only</strong>
                    </span>
                    <span className="text-white/20" aria-hidden="true">|</span>
                    <span className="tabular-nums">
                      Users: <strong className="font-medium text-slate-100">{users.length}</strong>
                    </span>
                    <span className="text-white/20" aria-hidden="true">|</span>
                    <span className="tabular-nums">
                      Pending Claims: <strong className="font-medium text-slate-100">{metrics.pendingClaims}</strong>
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab('logos')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[9px] border text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      tab === 'logos'
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-white/[0.05] border-white/[0.11] text-slate-100 hover:bg-white/[0.10]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Logo Inventory ({orgLogos.length})</span>
                  </button>
                  <a
                    href="https://docs.google.com/spreadsheets/d/1Y8LAmXXXH2qlhtlBIn1VBHEWrBSb7aTi7n6jtDPCWPM/edit?usp=sharing"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-white/[0.05] border border-white/[0.11] text-xs font-semibold text-slate-100 hover:bg-white/[0.10] transition-colors whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                    <span>Users Sheet</span>
                    <ExternalLink className="w-3 h-3 shrink-0 text-[#8e93a4]" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-white/[0.05] border border-white/[0.11] text-xs font-medium text-slate-100 hover:bg-white/[0.10] cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh Data</span>
                  </button>
                </div>
              </div>

              {/* Clean underline tabs for quick switching within the active sidebar group */}
              <div className="mt-5 flex items-center gap-6 overflow-x-auto no-scrollbar">
                {activeGroupSiblings.map((item) => {
                  const active = tab === item.id;
                  const unread = unreadByTab[item.id] ?? 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`relative inline-flex items-center gap-1.5 pb-3 text-[13px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                        active
                          ? 'border-white text-white font-medium'
                          : 'border-transparent text-[#858a9b] hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {unread > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-red-500/85 text-white text-[9.5px] font-bold leading-none tabular-nums">
                          {unread}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </header>

            {/* Dedicated Mobile Sub-Navigation System (EXACT mobile layout preserved; smoked obsidian slate colors only) */}
            {mobileNavOpen && (
              <div
                aria-hidden="true"
                onClick={() => setMobileNavOpen(false)}
                className="md:hidden fixed inset-0 z-20 bg-[#050508]/75 backdrop-blur-[3px]"
              />
            )}
            <nav
              aria-label="Admin sections mobile navigation"
              className="md:hidden sticky top-0 z-30 -mx-4 px-4 py-2.5 bg-[#09090d]/92 backdrop-blur-2xl border-y border-white/[0.09] space-y-2.5"
            >
              {/* Tier 1: Active Section Header + All-17 Directory Trigger */}
              <div className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileNavOpen((prev) => !prev)}
                  aria-expanded={mobileNavOpen}
                  aria-controls="admin-mobile-subnav-drawer"
                  className="flex-1 min-w-0 flex items-center gap-2.5 text-left rounded-xl bg-white/[0.05] border border-white/[0.11] px-3 py-2 min-h-[46px] active:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-white/[0.14] border border-white/20 text-white flex items-center justify-center shrink-0">
                    <activeMobileItem.icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-mono uppercase tracking-wider text-[#8e93a4] leading-none">
                      {activeMobileGroup.label}
                    </span>
                    <span className="flex items-center gap-1.5 text-[13px] font-bold text-white leading-tight mt-0.5 truncate">
                      <span className="truncate">{activeMobileItem.label}</span>
                      {typeof activeMobileItem.count === 'number' && (
                        <span className="text-[11px] font-mono text-[#8e93a4] tabular-nums shrink-0">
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
                      ? 'bg-white/[0.18] text-white border-white/30'
                      : 'bg-white/[0.06] text-white border-white/[0.12] active:bg-white/[0.14]'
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
                            ? 'bg-[linear-gradient(96deg,rgba(255,255,255,0.08)_0%,rgba(198,202,226,0.16)_100%)] text-white border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                            : 'bg-white/[0.04] text-[#b4b9c8] border-white/[0.09] active:bg-white/[0.1]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.shortLabel}</span>
                        {typeof item.count === 'number' && (
                          <span
                            className={`text-[10px] font-mono tabular-nums shrink-0 ${
                              active ? 'text-zinc-200' : 'text-[#7b8091]'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                        <RedCountBadge count={unread} ring="dark" maxDisplay={item.id === 'roadmap-generator' ? 25 : 99} />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Expandable Full Categorized Directory Drawer */}
              {mobileNavOpen && (
                <div
                  id="admin-mobile-subnav-drawer"
                  className="rounded-2xl bg-[#0b0b10]/96 backdrop-blur-2xl border border-white/[0.12] p-3 space-y-3 max-h-[68dvh] overflow-y-auto shadow-2xl"
                >
                  {/* Category Group Filter Grid (No horizontal scrolling) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMobileNavGroupFilter('all')}
                      className={`relative px-2 py-2 min-h-[40px] rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                        mobileNavGroupFilter === 'all'
                          ? 'bg-white/[0.16] text-white border-white/25'
                          : 'bg-white/[0.04] text-[#b4b9c8] border-white/[0.09]'
                      }`}
                    >
                      All ({mobileNavItems.length})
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
                              ? 'bg-white/[0.16] text-white border-white/25'
                              : 'bg-white/[0.04] text-[#b4b9c8] border-white/[0.09]'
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
                          <p className="text-[10.5px] font-semibold text-[#8e93a4] px-0.5">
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
                                      ? 'bg-[linear-gradient(96deg,rgba(255,255,255,0.08)_0%,rgba(198,202,226,0.16)_100%)] text-white border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                                      : 'bg-white/[0.04] text-[#d0d4e0] border-white/[0.09] active:bg-white/[0.1]'
                                  }`}
                                >
                                  <Icon
                                    className={`w-4 h-4 shrink-0 ${
                                      active ? 'text-white' : 'text-[#8e93a4]'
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
                                          active ? 'text-zinc-200' : 'text-[#7b8091]'
                                        }`}
                                      >
                                        {item.count} records
                                      </span>
                                    )}
                                  </span>
                                  <RedCountBadge count={unread} ring="dark" maxDisplay={item.id === 'roadmap-generator' ? 25 : 99} />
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

            <div className="md:p-6 lg:p-7 space-y-5">
              {toast && (
                <div
                  role={toast.kind === 'err' ? 'alert' : 'status'}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 backdrop-blur-md ${
                    toast.kind === 'err'
                      ? 'bg-red-500/15 border-red-400/35 text-red-200'
                      : 'bg-emerald-500/15 border-emerald-400/25 text-emerald-200'
                  }`}
                >
                  <span className="break-words min-w-0">{toast.msg}</span>
                  <button type="button" onClick={() => setToast(null)} className="cursor-pointer shrink-0">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

        {/* UNIFIED OVERVIEW */}
        {tab === 'overview' && (
          <AdminUnifiedOverviewSection
            users={users}
            claims={claims}
            subs={subs}
            resources={resources}
            announcements={announcements}
            notices={notices}
            enquiries={enquiries}
            feedback={feedback}
            logs={logs}
            internships={internships}
            orgLogos={orgLogos}
            popupAdConfig={popupAdConfig}
            snapshotThemeConfig={snapshotThemeConfig}
            heroButtonsThemeConfig={heroButtonsThemeConfig}
            pageBackgroundConfig={pageBackgroundConfig}
            collegeSpaceConfig={collegeSpaceConfig}
            peakCounsellingConfig={peakCounsellingConfig}
            nsicgpConfig={nsicgpConfig}
            counsellingRequests={counsellingRequests}
            archiveFailures={archiveFailures}
            deciderUsage={deciderUsage}
            unseenRoadmapsCount={unseenRoadmapsCount}
            unreadByTab={unreadByTab}
            onSelectTab={handleSelectTab}
          />
        )}

        {/* USERS */}
        {tab === 'users' && (
          <div className="rounded-2xl admin-glass-card p-3.5 sm:p-5 space-y-4 overflow-hidden">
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
                  <Search className="w-3.5 h-3.5 text-[#7b8091] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email or UID…"
                    className="w-full pl-8 pr-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Single Segmented Toggle: Counselling Guide Access vs Workshop & Internship */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div
                role="tablist"
                aria-label="User access section"
                className="inline-grid grid-cols-2 rounded-xl p-1 bg-black/45 border border-white/[0.12] w-full sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={usersSubTab === 'counselling'}
                  onClick={() => setUsersSubTab('counselling')}
                  className={`px-3.5 py-2 rounded-lg text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    usersSubTab === 'counselling'
                      ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Counselling Guide Access
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={usersSubTab === 'workshop-pass'}
                  onClick={() => setUsersSubTab('workshop-pass')}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[11.5px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    usersSubTab === 'workshop-pass'
                      ? 'bg-indigo-500 text-white shadow-sm'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>Workshop &amp; Internship</span>
                  {pendingEnrollUsersCount > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                      <Flag className="w-2.5 h-2.5" aria-hidden="true" />
                      {pendingEnrollUsersCount}
                    </span>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-zinc-400">
                {usersSubTab === 'counselling'
                  ? 'NSICGP, College Decider & Aurora Pass only — does NOT unlock Career Workshop certificates.'
                  : 'Review red-flagged Enroll/Apply clicks and manage Workshop Pass access — does NOT unlock Counselling Guide.'}
              </p>
            </div>

            {usersSubTab === 'counselling' && (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] px-3.5 py-2.5 text-[11px] text-emerald-100/90 leading-relaxed">
                <strong className="text-emerald-300">Counselling Guide Subscribers (NSICGP):</strong>{' '}
                Controls access to Counselling Guide tools, College Decider, and Aurora Subscriber Pass only.
                To grant paid Career workshop certificate access, switch to <strong>Workshop &amp; Internship</strong> above.
              </div>
            )}

            {usersSubTab === 'workshop-pass' && (
              <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/[0.08] px-3.5 py-2.5 text-[11px] text-indigo-100/90 leading-relaxed space-y-1">
                <div>
                  <strong className="text-indigo-300">Workshop &amp; Internship Access:</strong>{' '}
                  Students who click <strong>Enroll</strong> or <strong>Apply</strong> on the Career page appear at the top with a{' '}
                  <span className="text-rose-300 font-semibold">red review flag</span> so you can manually check their form/payment and activate their Workshop Pass if applicable.
                </div>
                <div className="text-indigo-200/75">
                  Set a <strong>UTC expiry date (YYYY-MM-DD)</strong> on every Workshop Pass. Internships are always unpaid (no payment required).
                </div>
              </div>
            )}

            {usersSubTab === 'counselling' ? (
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
                        : 'admin-glass-subcard'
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
                          className="w-full sm:w-auto px-2.5 py-1.5 rounded-lg admin-glass-input text-[11px] text-white"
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
            ) : (
            <div className="space-y-2.5">
              {[...filteredUsers]
                .sort((a, b) => Number(Boolean(b.careerEnrollPending)) - Number(Boolean(a.careerEnrollPending)))
                .map((u) => {
                const wSub = subs.find(
                  (s) => s.userId === u.uid && s.productId === CAREER_WORKSHOP_PRODUCT_ID
                );
                const passStatus = getWorkshopPassStatus(wSub);
                const savedActive = passStatus === 'active';
                const savedExpiry = wSub?.expiryDate || '2027-08-31';
                const savedNote = wSub?.adminNote || '';
                const draft = workshopPassDrafts[u.uid] ?? {
                  active: savedActive,
                  expiryDate: savedExpiry,
                  adminNote: savedNote,
                };
                const hasUnsavedPassChange =
                  draft.active !== savedActive ||
                  (draft.expiryDate || '') !== (wSub?.expiryDate || '2027-08-31') ||
                  draft.adminNote.trim() !== savedNote.trim();
                const isSavingPass = savingWorkshopPassUid === u.uid;
                const isClearingFlag = clearingEnrollFlagUid === u.uid;
                const isSavingEnrollment = savingEnrollmentsUid === u.uid;
                const hasReviewFlag = Boolean(u.careerEnrollPending);
                const enrolledIds = u.enrolledCareerTrackIds ?? [];

                return (
                  <div
                    key={`wp-${u.uid}`}
                    className={`rounded-xl border p-3.5 sm:p-4 flex flex-col gap-3 text-xs min-w-0 ${
                      hasReviewFlag
                        ? 'bg-rose-500/[0.08] border-rose-500/45 shadow-[0_0_0_1px_rgba(244,63,94,0.18)]'
                        : hasUnsavedPassChange
                          ? 'bg-amber-500/[0.06] border-amber-400/35'
                          : enrolledIds.length > 0
                            ? 'bg-emerald-500/[0.05] border-emerald-500/35'
                            : 'admin-glass-subcard border-indigo-400/15'
                    }`}
                  >
                    {hasReviewFlag && (
                      <div className="rounded-lg border border-rose-500/40 bg-rose-950/55 px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 min-w-0 text-[11px] text-rose-100">
                          <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                          <Flag className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                          <span className="font-semibold text-rose-200">Needs Review:</span>
                          <span className="truncate">
                            Clicked{' '}
                            {u.careerEnrollTrackType === 'workshop'
                              ? 'Workshop Enroll'
                              : u.careerEnrollTrackType === 'internship'
                                ? 'Internship Apply'
                                : 'Enroll / Apply'}
                            {u.careerEnrollTrackTitle ? ` — ${u.careerEnrollTrackTitle}` : ''}
                            {u.careerEnrollClickedAt
                              ? ` (${formatCareerDate(u.careerEnrollClickedAt, true)})`
                              : ''}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {u.careerEnrollTrackId && (
                            <button
                              type="button"
                              disabled={isSavingEnrollment || isClearingFlag}
                              onClick={() =>
                                void handleToggleTrackEnrollment(
                                  u,
                                  u.careerEnrollTrackId as string,
                                  true
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[10.5px] font-bold text-white transition cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {enrolledIds.includes(u.careerEnrollTrackId)
                                  ? 'Already Enrolled · Clear Flag'
                                  : 'Enroll & Mark Reviewed'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isClearingFlag || isSavingEnrollment}
                            onClick={() => void handleClearCareerEnrollFlag(u)}
                            className="rounded-md bg-rose-600 hover:bg-rose-500 px-2.5 py-1 text-[10.5px] font-bold text-white transition cursor-pointer disabled:opacity-50"
                          >
                            {isClearingFlag ? 'Clearing…' : 'Mark Reviewed'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-white break-words">
                            {u.displayName || 'Unnamed Student'}{' '}
                            <span className="font-normal text-indigo-200/80 break-all">({u.email})</span>
                          </p>
                          {hasReviewFlag && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shrink-0">
                              <Flag className="w-2.5 h-2.5" aria-hidden="true" />
                              Review Click
                            </span>
                          )}
                          {enrolledIds.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[10px] font-semibold shrink-0">
                              <Check className="w-2.5 h-2.5" aria-hidden="true" />
                              Enrolled ({enrolledIds.length})
                            </span>
                          )}
                          {passStatus === 'active' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/45 text-indigo-200 text-[10px] font-semibold shrink-0">
                              Workshop Pass Active
                            </span>
                          ) : passStatus === 'expired' ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/35 text-rose-200 text-[10px] font-semibold shrink-0">
                              Expired / Revoked
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-400 text-[10px] font-medium shrink-0">
                              No Pass
                            </span>
                          )}
                          {hasUnsavedPassChange && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/45 text-amber-200 text-[10px] font-semibold shrink-0">
                              Unsaved — click Save
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10.5px] text-zinc-500 truncate">
                          UID: {u.uid} · Email: {u.email}
                        </p>
                        <p className="text-[11px] text-zinc-300 leading-relaxed">
                          Valid Until (UTC): <strong>{wSub?.expiryDate || 'Not set'}</strong>
                          {wSub?.adminNote ? ` · Note: ${wSub.adminNote}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto lg:shrink-0">
                        <div className="grid grid-cols-2 sm:inline-flex rounded-lg p-0.5 bg-black/40 border border-white/[0.12]">
                          <button
                            type="button"
                            onClick={() =>
                              setWorkshopPassDrafts((prev) => ({
                                ...prev,
                                [u.uid]: { ...draft, active: false },
                              }))
                            }
                            className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                              !draft.active ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            No Pass
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setWorkshopPassDrafts((prev) => ({
                                ...prev,
                                [u.uid]: {
                                  ...draft,
                                  active: true,
                                  expiryDate: draft.expiryDate || '2027-08-31',
                                },
                              }))
                            }
                            className={`px-2.5 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                              draft.active
                                ? 'bg-indigo-500 text-white'
                                : 'text-zinc-400 hover:text-indigo-200'
                            }`}
                          >
                            Workshop Pass
                          </button>
                        </div>

                        <input
                          type="date"
                          value={draft.expiryDate}
                          onChange={(e) =>
                            setWorkshopPassDrafts((prev) => ({
                              ...prev,
                              [u.uid]: { ...draft, expiryDate: e.target.value },
                            }))
                          }
                          aria-label={`Workshop Pass expiry date (UTC YYYY-MM-DD) for ${u.email}`}
                          title="Recommended UTC expiry date (YYYY-MM-DD)"
                          className="w-full sm:w-auto px-2.5 py-1.5 rounded-lg admin-glass-input text-[11px] text-white"
                        />

                        <button
                          type="button"
                          disabled={isSavingPass}
                          onClick={() => void handleSaveWorkshopPass(u)}
                          className={`px-3 py-2 sm:py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer disabled:opacity-50 transition-colors ${
                            hasUnsavedPassChange
                              ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 ring-2 ring-amber-300/35'
                              : 'bg-indigo-500 text-white hover:bg-indigo-400'
                          }`}
                        >
                          {isSavingPass ? 'Saving…' : hasUnsavedPassChange ? 'Save Pass' : 'Save'}
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={400}
                      value={draft.adminNote}
                      onChange={(e) =>
                        setWorkshopPassDrafts((prev) => ({
                          ...prev,
                          [u.uid]: { ...draft, adminNote: e.target.value },
                        }))
                      }
                      placeholder="Optional admin note (e.g. receipt ID or workshop batch) — shown in certificate request queue"
                      className="w-full px-3 py-1.5 rounded-lg admin-glass-input text-[11px] text-white placeholder:text-zinc-500"
                    />

                    {/* Per-Track Enrollment Toggles (Internships & Workshops) */}
                    <div className="rounded-lg border border-white/10 bg-black/25 px-3 py-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-emerald-200/90">
                          Track Enrollment Status (Unlocks Certificate Request &amp; Enrolled Badge)
                        </span>
                        {isSavingEnrollment && (
                          <span className="text-[10.5px] text-emerald-300 font-medium">
                            Updating…
                          </span>
                        )}
                      </div>

                      {careerConfig.tracks.length === 0 ? (
                        <p className="text-[10.5px] text-zinc-500">
                          No Career tracks created yet. Add internships or workshops in the Career Manager tab to enroll students individually.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {careerConfig.tracks.map((track) => {
                            const enrolled = enrolledIds.includes(track.id);
                            return (
                              <button
                                key={track.id}
                                type="button"
                                disabled={isSavingEnrollment}
                                onClick={() => void handleToggleTrackEnrollment(u, track.id)}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold transition cursor-pointer disabled:opacity-50 ${
                                  enrolled
                                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100 shadow-xs'
                                    : 'border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-200'
                                }`}
                                title={
                                  enrolled
                                    ? `Click to unenroll from ${track.title}`
                                    : `Click to enroll in ${track.title}`
                                }
                              >
                                <span
                                  className={`h-3.5 w-3.5 rounded flex items-center justify-center border ${
                                    enrolled
                                      ? 'border-emerald-300 bg-emerald-500 text-white'
                                      : 'border-zinc-600 text-transparent'
                                  }`}
                                >
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                </span>
                                <span className="text-[9.5px] uppercase opacity-75">
                                  {track.type === 'workshop' ? 'W' : 'I'}
                                </span>
                                <span className="max-w-[180px] truncate">{track.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* NOTICE BOARD MANAGER */}
        {tab === 'notices' && (
          <NoticeControlSupremityPanel
            adminUid={user.uid}
            notices={notices}
            onRefresh={loadAll}
            onNavigatePage={onNavigatePage}
            notify={notify}
          />
        )}

        {/* PAYMENT CLAIMS */}
        {tab === 'claims' && (
          <div className="rounded-2xl admin-glass-card p-3.5 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  Manual Payment Claims (Spark Verification)
                </h2>
                <p className="text-xs text-[#8e93a4]">
                  Always verify the reference ID inside your Razorpay or bank dashboard before approving.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:flex items-center gap-2 w-full sm:w-auto">
                <input
                  type="date"
                  value={expiryDraft}
                  onChange={(e) => setExpiryDraft(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg admin-glass-input text-xs text-white"
                />
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Optional admin note"
                  maxLength={300}
                  className="w-full sm:w-auto px-3 py-2 sm:py-1.5 rounded-lg admin-glass-input text-xs text-white placeholder:text-[#707587]"
                />
              </div>
            </div>

            {claims.length === 0 ? (
              <p className="text-xs text-[#8e93a4]">No payment claims submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {claims.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl admin-glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs min-w-0"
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

            <div className="rounded-2xl admin-glass-card p-3.5 sm:p-5 space-y-4">
            <h2 className="font-display text-base sm:text-lg font-bold text-white">Subscription Records</h2>
            {subs.length === 0 ? (
              <p className="text-xs text-[#8e93a4]">No subscription records created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {subs.map((s) => (
                  <div
                    key={s.subscriptionId}
                    className="rounded-xl admin-glass-subcard p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs min-w-0"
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
                                  expiryDate:
                                    s.productId === CAREER_WORKSHOP_PRODUCT_ID
                                      ? s.expiryDate || '2027-08-31'
                                      : st === 'active'
                                        ? expiryDraft
                                        : s.expiryDate,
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
            <div className="rounded-2xl admin-glass-card p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>External Resource Metadata</span>
              </h2>
              <p className="text-[11px] text-[#8e93a4]">
                Spark mode: no PDF uploads to Firebase Storage. Store HTTPS links to destinations that independently manage access.
              </p>
              <form onSubmit={(e) => void handleSaveResource(e)} className="space-y-2.5">
                <input
                  required
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  placeholder="Resource title"
                  maxLength={140}
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                />
                <input
                  value={resDesc}
                  onChange={(e) => setResDesc(e.target.value)}
                  placeholder="Short description"
                  maxLength={600}
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                />
                <input
                  required
                  type="url"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={resCat}
                    onChange={(e) => setResCat(e.target.value as ResourceCategory)}
                    className="px-2 py-2 rounded-xl admin-glass-input text-[11px] text-white"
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
                    className="px-2 py-2 rounded-xl admin-glass-input text-[11px] text-white"
                  >
                    <option value="subscriber">Subscriber</option>
                    <option value="public">Public</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 px-2">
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
                    className="rounded-lg admin-glass-subcard p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{r.title}</p>
                      <p className="text-[10.5px] text-[#8e93a4]">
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

            <div className="rounded-2xl admin-glass-card p-5 space-y-4">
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
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                />
                <textarea
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={3}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Message shown inside Student Dashboard…"
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
                />
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as 'all' | 'subscribers')}
                  className="w-full px-3 py-2 rounded-xl admin-glass-input text-xs text-white"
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
                    className="rounded-lg admin-glass-subcard p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{a.title}</p>
                      <p className="text-[10.5px] text-[#8e93a4]">{a.audience}</p>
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
            <div className="rounded-2xl admin-glass-card p-3.5 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0" />
                <span>Enquiries ({enquiries.length}) &amp; Feedback ({feedback.length})</span>
              </h2>
              <div className="space-y-2">
                {enquiries.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl admin-glass-subcard p-3 text-xs space-y-1.5 min-w-0"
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
                        className="admin-glass-input rounded px-1.5 py-0.5 text-[10.5px] text-slate-200 shrink-0"
                      >
                        <option value="new">new</option>
                        <option value="reviewed">reviewed</option>
                        <option value="resolved">resolved</option>
                      </select>
                    </div>
                    <p className="text-slate-300 break-words">{q.message}</p>
                  </div>
                ))}
                {feedback.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl admin-glass-subcard p-3 text-xs space-y-1 min-w-0"
                  >
                    <p className="font-mono text-[10.5px] uppercase text-[#8e93a4]">
                      Feedback · {f.category}
                    </p>
                    <p className="text-slate-300 break-words">{f.message}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl admin-glass-card p-3.5 sm:p-5 space-y-3 min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">Immutable Audit Log</h2>
              {logs.length === 0 ? (
                <p className="text-xs text-[#8e93a4]">No admin actions recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {logs.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-lg admin-glass-subcard p-2.5 text-[11px] space-y-0.5 min-w-0"
                    >
                      <p className="font-mono text-white break-all">
                        {l.action} · {l.targetType}:{l.targetId}
                      </p>
                      <p className="text-[#8e93a4] break-words">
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
            initialToolsShowcase={toolsShowcaseConfig}
            onConfigSaved={(saved) => setHeroButtonsThemeConfig(saved)}
            onToolsShowcaseSaved={(saved) => setToolsShowcaseConfig(saved)}
            onNotify={notify}
          />
        )}
        {/* COLLEGE SPACE CUTOUT PNG & DEGREE CARD THEMES */}
        {tab === 'college-space' && (
          <AdminCollegeSpaceSection
            adminUid={user.uid}
            initialConfig={collegeSpaceConfig}
            onConfigSaved={(saved) => setCollegeSpaceConfig(saved)}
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
        {/* ROADMAP GENERATOR (SPARK ISOLATED) */}
        {tab === 'roadmap-generator' && (
          <SectionErrorBoundary
            sectionTitle="Roadmap Generator Admin"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-6 text-xs text-zinc-400">
                  Loading Roadmap Generator controls...
                </div>
              }
            >
              <AdminRoadmapSection
                adminEmail={user.email || 'admin'}
                onNotify={notify}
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
                onPendingCountChange={(count) => setPendingRequestsCount(count)}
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
        {/* CAREER PORTAL & CERTIFICATES */}
        {tab === 'career' && (
          <SectionErrorBoundary
            sectionTitle="Career Portal Manager"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="p-8 text-sm text-zinc-400">Loading Career Manager…</div>
              }
            >
              <AdminCareerSection adminUid={user.uid} subscriptions={subs} />
            </Suspense>
          </SectionErrorBoundary>
        )}
        {/* RANK PREDICTOR REFERENCE TABLES & CSV */}
        {tab === 'rank-predictor' && (
          <SectionErrorBoundary
            sectionTitle="Rank Predictor Reference Data"
            resetKey={tab}
            onNavigateBack={() => setTab('overview')}
            backLabel="Back to Overview"
            onNavigateHome={() => onNavigatePage('home')}
          >
            <Suspense
              fallback={
                <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-6 text-xs text-zinc-400">
                  Loading Rank Predictor Reference Tables…
                </div>
              }
            >
              <AdminRankPredictorSection adminUid={user.uid} onNotify={notify} />
            </Suspense>
          </SectionErrorBoundary>
        )}
        {/* PAGE BACKGROUNDS (HOME / COUNSELLING / NOTICES / SUBSCRIPTION) */}
        {tab === 'page-backgrounds' && (
          <AdminPageBackgroundsSection
            adminUid={user.uid}
            initialConfig={pageBackgroundConfig}
            onConfigSaved={(saved) => setPageBackgroundConfig(saved)}
            onNotify={notify}
          />
        )}
          </div>
        </div>
      </div>
    </div>
  );
}
