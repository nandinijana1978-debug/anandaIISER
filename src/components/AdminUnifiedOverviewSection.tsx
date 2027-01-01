import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  FileText,
  FolderKanban,
  Gift,
  Inbox,
  LayoutGrid,
  List,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  Zap,
} from 'lucide-react';
import {
  formatFirestoreDate,
  type AdminEnquiryRow,
  type AdminFeedbackRow,
  type AdminLogRow,
  type AdminUserRow,
  type AnnouncementEntry,
  type ManagedSubscription,
  type NoticeRecord,
  type PaymentClaimRecord,
  type ResourceEntry,
} from '../services/sparkAdmin';
import type { InternshipRecord, OrganizationLogoRecord } from '../services/internships';
import type { PopupAdConfig } from '../services/popupAd';
import { isSnapshotThemeActive, type SnapshotThemeConfig } from '../services/snapshotTheme';
import type { HeroButtonsThemeConfig } from '../services/heroButtonsTheme';
import type { CollegeSpaceSiteConfig } from '../services/collegeSpaceConfig';
import type { PeakCounsellingConfig } from '../services/peakCounselling';
import type { NsicgpSiteConfig } from './NsicgpConfigProvider';
import type { CounsellingRequestRecord } from '../features/collegeDecider/workflowService';
import type { ArchiveFailureRecord } from '../features/collegeDecider/archiveService';
import type { DeciderUsageRecord } from '../features/collegeDecider/types';
import {
  getPageBackgroundThemeMeta,
  type PageBackgroundThemeConfig,
} from '../services/pageBackgroundTheme';

export type AdminTabId =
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

interface AdminUnifiedOverviewSectionProps {
  users: AdminUserRow[];
  claims: PaymentClaimRecord[];
  subs: ManagedSubscription[];
  resources: ResourceEntry[];
  announcements: AnnouncementEntry[];
  notices: NoticeRecord[];
  enquiries: AdminEnquiryRow[];
  feedback: AdminFeedbackRow[];
  logs: AdminLogRow[];
  internships: InternshipRecord[];
  orgLogos: OrganizationLogoRecord[];
  popupAdConfig: PopupAdConfig;
  snapshotThemeConfig: SnapshotThemeConfig;
  heroButtonsThemeConfig: HeroButtonsThemeConfig;
  pageBackgroundConfig?: PageBackgroundThemeConfig;
  collegeSpaceConfig: CollegeSpaceSiteConfig;
  peakCounsellingConfig: PeakCounsellingConfig;
  nsicgpConfig: NsicgpSiteConfig;
  counsellingRequests: CounsellingRequestRecord[];
  archiveFailures: ArchiveFailureRecord[];
  deciderUsage: DeciderUsageRecord[];
  unseenRoadmapsCount: number;
  unreadByTab: Partial<Record<AdminTabId, number>>;
  onSelectTab: (tab: AdminTabId) => void;
}

type ModuleBucket = 'active' | 'attention' | 'inactive';

interface StatusModuleCard {
  id: string;
  targetTab: AdminTabId;
  category: string;
  title: string;
  bucket: ModuleBucket;
  badgeText: string;
  summary: string;
  metricLabel?: string;
  progressPct?: number;
  icon: typeof Users;
}

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function SvgDonutChart({
  title,
  subtitle,
  slices,
  centerValue,
  centerLabel,
}: {
  title: string;
  subtitle: string;
  slices: DonutSlice[];
  centerValue: number | string;
  centerLabel: string;
}) {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="rounded-2xl admin-glass-card p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div>
        <h3 className="font-display text-sm sm:text-[15px] font-bold text-white leading-tight">
          {title}
        </h3>
        <p className="text-[11px] text-[#7b8091] mt-0.5">{subtitle}</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90" aria-label={title}>
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="12"
            />
            {total > 0 &&
              slices.map((slice) => {
                if (slice.value <= 0) return null;
                const fraction = slice.value / total;
                const segmentLen = fraction * circumference;
                const dashArray = `${segmentLen} ${circumference - segmentLen}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segmentLen;
                return (
                  <circle
                    key={slice.label}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="12"
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="butt"
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-display text-lg font-bold text-white tabular-nums leading-none">
              {centerValue}
            </span>
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#7b8091] mt-1">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2 min-w-0">
          {slices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            return (
              <div
                key={slice.label}
                className="flex items-center justify-between gap-2 text-xs min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="text-[#d0d4e0] truncate">{slice.label}</span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
                  <span className="text-white font-semibold">{slice.value}</span>
                  <span className="text-[#7b8091]">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminUnifiedOverviewSection({
  users,
  claims,
  subs,
  resources,
  announcements,
  notices,
  enquiries,
  feedback,
  logs,
  internships,
  orgLogos,
  popupAdConfig,
  snapshotThemeConfig,
  heroButtonsThemeConfig,
  pageBackgroundConfig,
  collegeSpaceConfig,
  peakCounsellingConfig,
  nsicgpConfig,
  counsellingRequests,
  archiveFailures,
  deciderUsage,
  unseenRoadmapsCount,
  unreadByTab,
  onSelectTab,
}: AdminUnifiedOverviewSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [bucketFilter, setBucketFilter] = useState<'all' | ModuleBucket>('all');
  const [boardView, setBoardView] = useState<'board' | 'list'>('board');

  const computed = useMemo(() => {
    const verifiedUsers = users.filter((u) => u.emailVerified).length;
    const suspendedUsers = users.filter((u) => u.accountStatus === 'suspended').length;
    const activeSubs = subs.filter((s) => s.status === 'active').length;
    const expiredSubs = subs.filter((s) => s.status === 'expired').length;
    const verifiedPct = users.length > 0 ? Math.round((verifiedUsers / users.length) * 100) : 0;

    const freeVerified = Math.max(0, verifiedUsers - activeSubs);
    const unverifiedUsers = Math.max(0, users.length - verifiedUsers - suspendedUsers);

    const pendingClaims = claims.filter((c) => c.status === 'pending').length;
    const approvedClaims = claims.filter((c) => c.status === 'approved').length;
    const rejectedClaims = claims.filter((c) => c.status === 'rejected').length;

    const pendingRequests = counsellingRequests.filter((r) => r.status === 'pending').length;
    const inReviewRequests = counsellingRequests.filter((r) => r.status === 'in_review').length;
    const sentRequests = counsellingRequests.filter((r) => r.status === 'sent').length;

    const newEnquiries = enquiries.filter((e) => e.status === 'new').length;
    const resolvedEnquiries = enquiries.filter((e) => e.status === 'resolved').length;

    const publishedInternships = internships.filter((i) => i.status === 'published').length;
    const activeLogos = orgLogos.filter((l) => l.isActive).length;
    const publishedResources = resources.filter((r) => r.published).length;
    const publicNotices = notices.filter((n) => n.collectionName === 'notices').length;
    const restrictedNotices = notices.filter((n) => n.collectionName === 'restrictedNotices').length;

    const actionNeededTotal =
      pendingClaims +
      pendingRequests +
      newEnquiries +
      unseenRoadmapsCount +
      archiveFailures.length;

    const resolvedWorkTotal =
      approvedClaims + rejectedClaims + sentRequests + resolvedEnquiries;
    const queueDenom = resolvedWorkTotal + actionNeededTotal;
    const queueHealthPct = queueDenom > 0 ? Math.round((resolvedWorkTotal / queueDenom) * 100) : 100;

    const claimsProcessedPct =
      claims.length > 0 ? Math.round(((claims.length - pendingClaims) / claims.length) * 100) : 100;
    const counsellingCompletionPct =
      counsellingRequests.length > 0
        ? Math.round((sentRequests / counsellingRequests.length) * 100)
        : 100;
    const internshipPublishPct =
      internships.length > 0 ? Math.round((publishedInternships / internships.length) * 100) : 0;
    const enquiryResolutionPct =
      enquiries.length > 0 ? Math.round((resolvedEnquiries / enquiries.length) * 100) : 100;

    const isAdActive = popupAdConfig.activeAdType !== 'none';
    const isPeakLive = peakCounsellingConfig.activeView === 'peak';
    const isFestiveTheme = isSnapshotThemeActive(snapshotThemeConfig);
    const isCustomHeroButtons =
      heroButtonsThemeConfig.themeId !== 'status-badges' ||
      heroButtonsThemeConfig.headlineMode !== 'default';
    const isCollegeCutoutOn = collegeSpaceConfig.heroCutoutPng !== 'none';
    const activePageBgId = pageBackgroundConfig?.themeId ?? 'obsidian-default';
    const activePageBgAttachment = pageBackgroundConfig?.attachmentMode ?? 'scroll';
    const isCustomPageBackground =
      activePageBgId !== 'obsidian-default' || activePageBgAttachment === 'fixed';
    const activePageBgMeta = getPageBackgroundThemeMeta(activePageBgId);

    const heroThemeName =
      heroButtonsThemeConfig.themeId === 'status-badges'
        ? 'Status Badges'
        : heroButtonsThemeConfig.themeId === 'glow-pills'
          ? 'Glow Pills'
          : heroButtonsThemeConfig.themeId === 'custom-5-themes'
            ? '5 Capsules'
            : heroButtonsThemeConfig.themeId === 'full-width-cards'
              ? 'Full-Width Cards'
              : 'Halftone Silver';

    const modules: StatusModuleCard[] = [
      {
        id: 'mod-ads',
        targetTab: 'ads',
        category: 'Site & Design',
        title: 'Popup Advertisement',
        bucket: isAdActive ? 'active' : 'inactive',
        badgeText: isAdActive ? `Live: ${popupAdConfig.activeAdType}` : 'Off',
        summary: isAdActive
          ? `Popup modal active across site${popupAdConfig.showOnNoticeBoard ? ' · Synced to Notice Board' : ''}.`
          : 'No popup advertisement is currently active for visitors.',
        icon: Megaphone,
      },
      {
        id: 'mod-peak',
        targetTab: 'peak-counselling',
        category: 'Counselling',
        title: 'Peak Counselling Mode',
        bucket: isPeakLive ? 'active' : 'inactive',
        badgeText: isPeakLive ? 'Peak Live' : 'Default Mode',
        summary: isPeakLive
          ? 'Peak Counselling layout is live on the Counselling page.'
          : 'Standard Counselling page view is currently active.',
        icon: Zap,
      },
      {
        id: 'mod-nsicgp',
        targetTab: 'subscriptions',
        category: 'Billing & Subs',
        title: 'NSICGP Pass & Pricing',
        bucket: 'active',
        badgeText: `₹${nsicgpConfig.priceInr} · ${nsicgpConfig.buttonMode === 'book_now' ? 'Book Now' : 'Advance'}`,
        summary: `${activeSubs} active subscription${activeSubs === 1 ? '' : 's'} · Discount badge ${nsicgpConfig.showDiscountBadge ? `Shown (${nsicgpConfig.discountPercent}% OFF)` : 'Hidden'}.`,
        metricLabel: `${activeSubs}/${subs.length} active`,
        progressPct: subs.length > 0 ? Math.round((activeSubs / subs.length) * 100) : 0,
        icon: Sparkles,
      },
      {
        id: 'mod-card-design',
        targetTab: 'card-design',
        category: 'Site & Design',
        title: 'Snapshot Card Design',
        bucket: isFestiveTheme ? 'active' : 'inactive',
        badgeText: isFestiveTheme
          ? snapshotThemeConfig.themeId === 'new-year'
            ? 'New Year Live'
            : 'Christmas Live'
          : 'Default Theme',
        summary: isFestiveTheme
          ? 'Festive homepage snapshot card overlay is active for visitors.'
          : 'Clean obsidian default snapshot card styling is active.',
        icon: Gift,
      },
      {
        id: 'mod-hero-buttons',
        targetTab: 'hero-buttons',
        category: 'Site & Design',
        title: 'Hero Buttons Style',
        bucket: isCustomHeroButtons ? 'active' : 'inactive',
        badgeText: heroThemeName,
        summary: isCustomHeroButtons
          ? `Custom hero CTA preset "${heroThemeName}" is applied on Home.`
          : 'Standard default hero CTA styling is active.',
        icon: LayoutGrid,
      },
      {
        id: 'mod-college-space',
        targetTab: 'college-space',
        category: 'Site & Design',
        title: 'College Space Cutout',
        bucket: isCollegeCutoutOn ? 'active' : 'inactive',
        badgeText: isCollegeCutoutOn ? collegeSpaceConfig.heroCutoutPng : 'Cutout Off',
        summary: isCollegeCutoutOn
          ? 'Illustrated cutout sticker & degree themes active in Free Hub.'
          : 'Sticker cutout overlay disabled in College Space.',
        icon: BookOpen,
      },
      {
        id: 'mod-page-backgrounds',
        targetTab: 'page-backgrounds',
        category: 'Site & Design',
        title: 'Shared Page Backgrounds',
        bucket: isCustomPageBackground ? 'active' : 'inactive',
        badgeText:
          activePageBgAttachment === 'fixed'
            ? `${activePageBgId === 'obsidian-default' ? 'Obsidian Default' : activePageBgMeta.name} · Fixed`
            : isCustomPageBackground
              ? activePageBgMeta.name
              : 'Obsidian Default',
        summary: isCustomPageBackground
          ? `${activePageBgAttachment === 'fixed' ? 'Fixed viewport background enabled · ' : ''}Active across Home, Counselling, Notices & Subscription: ${activePageBgMeta.tagline}.`
          : 'Default obsidian black-left & silver top-right math grid active across 4 pages (scrollable).',
        icon: Sparkles,
      },
      {
        id: 'mod-requests',
        targetTab: 'counselling-requests',
        category: 'Counselling',
        title: 'Counselling Requests',
        bucket: pendingRequests > 0 || inReviewRequests > 0 ? 'attention' : 'active',
        badgeText:
          pendingRequests > 0
            ? `${pendingRequests} pending`
            : inReviewRequests > 0
              ? `${inReviewRequests} in review`
              : 'Queue clear',
        summary: `${sentRequests} sent · ${inReviewRequests} in review · ${pendingRequests} waiting (${counsellingRequests.length} total).`,
        metricLabel: `${counsellingCompletionPct}% fulfilled`,
        progressPct: counsellingCompletionPct,
        icon: Inbox,
      },
      {
        id: 'mod-claims',
        targetTab: 'claims',
        category: 'Billing & Subs',
        title: 'Manual Payment Claims',
        bucket: pendingClaims > 0 ? 'attention' : claims.length > 0 ? 'active' : 'inactive',
        badgeText: pendingClaims > 0 ? `${pendingClaims} pending` : 'All reviewed',
        summary: `${approvedClaims} approved · ${rejectedClaims} rejected · ${pendingClaims} awaiting verification.`,
        metricLabel: `${claimsProcessedPct}% reviewed`,
        progressPct: claimsProcessedPct,
        icon: CreditCard,
      },
      {
        id: 'mod-roadmaps',
        targetTab: 'roadmap-generator',
        category: 'Counselling',
        title: 'Roadmap Generator',
        bucket: unseenRoadmapsCount > 0 ? 'attention' : 'active',
        badgeText: unseenRoadmapsCount > 0 ? `${unseenRoadmapsCount} unseen` : 'Caught up',
        summary:
          unseenRoadmapsCount > 0
            ? `${unseenRoadmapsCount} newly generated student roadmap submission${unseenRoadmapsCount === 1 ? '' : 's'} waiting.`
            : 'No unread roadmap submissions in queue.',
        icon: Compass,
      },
      {
        id: 'mod-inbox',
        targetTab: 'inbox',
        category: 'Core & Users',
        title: 'Enquiries & Feedback',
        bucket: newEnquiries > 0 || (unreadByTab.inbox ?? 0) > 0 ? 'attention' : 'active',
        badgeText: newEnquiries > 0 ? `${newEnquiries} new` : `${enquiries.length} total`,
        summary: `${enquiries.length} enquiries (${resolvedEnquiries} resolved) · ${feedback.length} feedback submissions.`,
        metricLabel: `${enquiryResolutionPct}% resolved`,
        progressPct: enquiryResolutionPct,
        icon: FileText,
      },
      {
        id: 'mod-archive',
        targetTab: 'counselling-archive',
        category: 'Counselling',
        title: 'Counselling Archive',
        bucket: archiveFailures.length > 0 ? 'attention' : 'active',
        badgeText: archiveFailures.length > 0 ? `${archiveFailures.length} failures` : 'Healthy',
        summary:
          archiveFailures.length > 0
            ? `${archiveFailures.length} archive delivery or link failure log${archiveFailures.length === 1 ? '' : 's'} recorded.`
            : 'Zero archive failure logs detected.',
        icon: ShieldCheck,
      },
      {
        id: 'mod-notices',
        targetTab: 'notices',
        category: 'Portal Content',
        title: 'Notice Board',
        bucket: notices.length > 0 ? 'active' : 'inactive',
        badgeText: `${notices.length} notices`,
        summary: `${publicNotices} public · ${restrictedNotices} subscriber-only notices live.`,
        icon: Bell,
      },
      {
        id: 'mod-internships',
        targetTab: 'internships',
        category: 'Portal Content',
        title: 'Internship Hunt & Logos',
        bucket: publishedInternships > 0 ? 'active' : 'inactive',
        badgeText: `${publishedInternships}/${internships.length} live`,
        summary: `${publishedInternships} published listings · ${activeLogos}/${orgLogos.length} active org logos.`,
        metricLabel: `${internshipPublishPct}% published`,
        progressPct: internshipPublishPct,
        icon: Briefcase,
      },
      {
        id: 'mod-resources',
        targetTab: 'resources',
        category: 'Portal Content',
        title: 'Resources & Announcements',
        bucket: publishedResources > 0 || announcements.length > 0 ? 'active' : 'inactive',
        badgeText: `${publishedResources} live · ${announcements.length} ann.`,
        summary: `${publishedResources}/${resources.length} external links published · ${announcements.length} dashboard announcements.`,
        icon: FolderKanban,
      },
      {
        id: 'mod-users',
        targetTab: 'users',
        category: 'Core & Users',
        title: 'Student Accounts',
        bucket: users.length > 0 ? 'active' : 'inactive',
        badgeText: `${users.length} users`,
        summary: `${verifiedUsers} email verified (${verifiedPct}%) · ${suspendedUsers} suspended account${suspendedUsers === 1 ? '' : 's'}.`,
        metricLabel: `${verifiedPct}% verified`,
        progressPct: verifiedPct,
        icon: Users,
      },
      {
        id: 'mod-decider',
        targetTab: 'college-decider',
        category: 'Counselling',
        title: 'College Decider Activity',
        bucket: (unreadByTab['college-decider'] ?? 0) > 0 ? 'attention' : deciderUsage.length > 0 ? 'active' : 'inactive',
        badgeText:
          (unreadByTab['college-decider'] ?? 0) > 0
            ? `${unreadByTab['college-decider']} new`
            : `${deciderUsage.length} runs`,
        summary: `${deciderUsage.length} tracked decider usage record${deciderUsage.length === 1 ? '' : 's'} loaded.`,
        icon: Tag,
      },
    ];

    return {
      verifiedUsers,
      suspendedUsers,
      activeSubs,
      expiredSubs,
      verifiedPct,
      freeVerified,
      unverifiedUsers,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      pendingRequests,
      inReviewRequests,
      sentRequests,
      newEnquiries,
      resolvedEnquiries,
      publishedInternships,
      activeLogos,
      publishedResources,
      actionNeededTotal,
      resolvedWorkTotal,
      queueHealthPct,
      claimsProcessedPct,
      counsellingCompletionPct,
      internshipPublishPct,
      enquiryResolutionPct,
      modules,
    };
  }, [
    users,
    claims,
    subs,
    resources,
    announcements,
    notices,
    enquiries,
    feedback,
    internships,
    orgLogos,
    popupAdConfig,
    snapshotThemeConfig,
    heroButtonsThemeConfig,
    pageBackgroundConfig,
    collegeSpaceConfig,
    peakCounsellingConfig,
    nsicgpConfig,
    counsellingRequests,
    archiveFailures,
    deciderUsage,
    unseenRoadmapsCount,
    unreadByTab,
  ]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return computed.modules.filter((m) => {
      if (bucketFilter !== 'all' && m.bucket !== bucketFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.badgeText.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q)
      );
    });
  }, [computed.modules, searchQuery, bucketFilter]);

  const boardColumns: { id: ModuleBucket; title: string; subtitle: string; dotClass: string }[] = [
    {
      id: 'active',
      title: 'Active & Live',
      subtitle: 'Running features & healthy queues',
      dotClass: 'bg-emerald-400',
    },
    {
      id: 'attention',
      title: 'Needs Attention',
      subtitle: 'Pending queues & unread submissions',
      dotClass: 'bg-amber-400',
    },
    {
      id: 'inactive',
      title: 'Default / Off',
      subtitle: 'Optional modes & inactive overlays',
      dotClass: 'bg-slate-400',
    },
  ];

  // Gauge arc geometry (180deg semi-circle from left to right)
  const gaugeRadius = 74;
  const gaugeHalfCirc = Math.PI * gaugeRadius;
  const clearRatio = computed.queueHealthPct / 100;
  const clearArcLen = clearRatio * gaugeHalfCirc;
  const pendingArcLen = gaugeHalfCirc - clearArcLen;
  const needleAngleDeg = -90 + clearRatio * 180;

  return (
    <div className="space-y-5">
      {/* Top 4 Live Summary KPI Cards (Clickable jumps to target modules) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onSelectTab('users')}
          className="text-left rounded-2xl admin-glass-card p-3.5 sm:p-4 space-y-1.5 hover:border-white/[0.22] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#8e93a4]">Registered Users</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#757a8c] group-hover:text-white transition-colors" />
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-white tabular-nums leading-none">
            {users.length}
          </p>
          <p className="text-[11px] text-emerald-300/90 tabular-nums">
            {computed.verifiedUsers} verified ({computed.verifiedPct}%)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('subscriptions')}
          className="text-left rounded-2xl admin-glass-card p-3.5 sm:p-4 space-y-1.5 hover:border-white/[0.22] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#8e93a4]">Active Subscriptions</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#757a8c] group-hover:text-white transition-colors" />
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-white tabular-nums leading-none">
            {computed.activeSubs}
          </p>
          <p className="text-[11px] text-[#a4a9b8] tabular-nums">
            NSICGP ₹{nsicgpConfig.priceInr} · {computed.expiredSubs} expired
          </p>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('counselling-requests')}
          className="text-left rounded-2xl admin-glass-card p-3.5 sm:p-4 space-y-1.5 hover:border-white/[0.22] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#8e93a4]">Counselling Queue</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#757a8c] group-hover:text-white transition-colors" />
          </div>
          <p className="font-display text-2xl sm:text-[28px] font-bold text-white tabular-nums leading-none">
            {counsellingRequests.length}
          </p>
          <p className="text-[11px] text-[#a4a9b8] tabular-nums">
            {computed.sentRequests} sent · {computed.pendingRequests} pending
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            onSelectTab(
              computed.pendingClaims > 0
                ? 'claims'
                : computed.pendingRequests > 0
                  ? 'counselling-requests'
                  : unseenRoadmapsCount > 0
                    ? 'roadmap-generator'
                    : 'inbox'
            )
          }
          className="text-left rounded-2xl admin-glass-card p-3.5 sm:p-4 space-y-1.5 hover:border-white/[0.22] transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-[#8e93a4]">Action Needed</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#757a8c] group-hover:text-white transition-colors" />
          </div>
          <p
            className={`font-display text-2xl sm:text-[28px] font-bold tabular-nums leading-none ${
              computed.actionNeededTotal > 0 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {computed.actionNeededTotal}
          </p>
          <p className="text-[11px] text-[#a4a9b8] tabular-nums">
            {computed.pendingClaims} claims · {computed.newEnquiries} enquiries · {unseenRoadmapsCount} roadmaps
          </p>
        </button>
      </div>

      {/* Main Split Workspace Grid (Left Command Board + Charts, Right Live Gauge + Audit Activities) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left/Center 8 Columns */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Search + Status Filter + View Switcher Bar */}
          <div className="rounded-2xl admin-glass-card p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#7b8091] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search system status, active themes, queues…"
                className="w-full pl-8 pr-3 py-2 rounded-xl admin-glass-input text-xs text-white placeholder:text-[#707587] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${computed.modules.length})` },
                  {
                    id: 'active',
                    label: `Live (${computed.modules.filter((m) => m.bucket === 'active').length})`,
                  },
                  {
                    id: 'attention',
                    label: `Attention (${computed.modules.filter((m) => m.bucket === 'attention').length})`,
                  },
                  {
                    id: 'inactive',
                    label: `Default/Off (${computed.modules.filter((m) => m.bucket === 'inactive').length})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBucketFilter(f.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    bucketFilter === f.id
                      ? 'bg-indigo-400/20 text-indigo-100 border-indigo-300/35'
                      : 'bg-white/[0.03] text-[#a4a9b8] border-white/[0.08] hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <div className="inline-flex rounded-lg bg-[#0b0b10]/80 border border-white/[0.1] p-0.5 ml-0.5">
                <button
                  type="button"
                  onClick={() => setBoardView('board')}
                  aria-label="Board column view"
                  title="Board column view"
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    boardView === 'board'
                      ? 'bg-white/[0.14] text-white'
                      : 'text-[#7b8091] hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBoardView('list')}
                  aria-label="Compact list view"
                  title="Compact list view"
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    boardView === 'list'
                      ? 'bg-white/[0.14] text-white'
                      : 'text-[#7b8091] hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Unified Active / Attention / Default-Off Status Board */}
          {boardView === 'board' ? (
            (() => {
              const hasSearch = searchQuery.trim().length > 0;
              const visibleColumns = boardColumns.filter((col) => {
                const matchesBucket = bucketFilter === 'all' || bucketFilter === col.id;
                if (!matchesBucket) return false;
                if (hasSearch) {
                  return filteredModules.some((m) => m.bucket === col.id);
                }
                return true;
              });

              if (visibleColumns.length === 0) {
                return (
                  <div className="rounded-2xl admin-glass-card p-6 text-center text-xs text-[#7b8091]">
                    No system modules match "{searchQuery.trim()}".
                  </div>
                );
              }

              const isSingleColumn = visibleColumns.length === 1;
              const isTwoColumns = visibleColumns.length === 2;
              const outerBoardGridClass = isSingleColumn
                ? 'grid grid-cols-1 gap-3.5'
                : isTwoColumns
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
                  : 'grid grid-cols-1 md:grid-cols-3 gap-3.5';
              const innerCardsGridClass = isSingleColumn
                ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 items-stretch'
                : isTwoColumns
                  ? 'grid grid-cols-1 xl:grid-cols-2 gap-2.5 items-stretch'
                  : 'grid grid-cols-1 gap-2';

              return (
                <div className={outerBoardGridClass}>
                  {visibleColumns.map((col) => {
                    const colItems = filteredModules.filter((m) => m.bucket === col.id);
                    return (
                      <section
                        key={col.id}
                        aria-label={col.title}
                        className="rounded-2xl admin-glass-card p-3 sm:p-3.5 flex flex-col gap-2.5 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-white/[0.08]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${col.dotClass}`}
                              aria-hidden="true"
                            />
                            <h2 className="text-xs font-bold text-white truncate">{col.title}</h2>
                          </div>
                          <span className="px-1.5 py-0.5 rounded-md bg-white/[0.07] font-mono text-[10.5px] font-semibold text-slate-200 tabular-nums shrink-0">
                            {colItems.length}
                          </span>
                        </div>

                        {colItems.length === 0 ? (
                          <p className="text-[11px] text-[#7b8091] px-1 py-4 text-center">
                            No matching items in {col.title}.
                          </p>
                        ) : (
                          <div className={innerCardsGridClass}>
                            {colItems.map((item) => {
                              const Icon = item.icon;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => onSelectTab(item.targetTab)}
                                  className="w-full h-full text-left rounded-xl admin-glass-subcard p-3 flex flex-col justify-between gap-2.5 hover:border-white/[0.22] hover:bg-white/[0.05] transition-all cursor-pointer group"
                                >
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[10px] font-mono text-[#a4a9b8]">
                                        <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        <span>{item.category}</span>
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold tabular-nums shrink-0 ${
                                          item.bucket === 'active'
                                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                                            : item.bucket === 'attention'
                                              ? 'bg-amber-400/15 text-amber-200 border border-amber-300/25'
                                              : 'bg-white/[0.06] text-[#a4a9b8] border border-white/[0.1]'
                                        }`}
                                      >
                                        {item.badgeText}
                                      </span>
                                    </div>

                                    <div>
                                      <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-[13px] font-bold text-white group-hover:text-indigo-200 transition-colors truncate">
                                          {item.title}
                                        </h3>
                                        <ArrowUpRight className="w-3.5 h-3.5 text-[#757a8c] group-hover:text-white shrink-0 transition-colors" />
                                      </div>
                                      <p className="text-[11px] text-[#8e93a4] leading-relaxed mt-0.5">
                                        {item.summary}
                                      </p>
                                    </div>
                                  </div>

                                  {typeof item.progressPct === 'number' && (
                                    <div className="space-y-1 pt-0.5">
                                      <div className="flex items-center justify-between text-[10px] font-mono text-[#7b8091] tabular-nums">
                                        <span>Progress</span>
                                        <span className="text-slate-200">{item.metricLabel}</span>
                                      </div>
                                      <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                                        <div
                                          className={`h-full rounded-full transition-all duration-300 ${
                                            item.bucket === 'attention'
                                              ? 'bg-amber-400'
                                              : 'bg-emerald-400'
                                          }`}
                                          style={{ width: `${Math.min(100, Math.max(0, item.progressPct))}%` }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              );
            })()
          ) : (
            <div className="rounded-2xl admin-glass-card p-3 sm:p-4">
              {filteredModules.length === 0 ? (
                <p className="text-xs text-[#7b8091] py-6 text-center">
                  No modules match your search filter.
                </p>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5 items-stretch">
                  {filteredModules.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTab(item.targetTab)}
                        className="w-full h-full text-left rounded-xl admin-glass-subcard px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:border-white/[0.22] hover:bg-white/[0.05] transition-colors cursor-pointer group"
                      >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.1] flex items-center justify-center text-indigo-200 shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-bold text-white group-hover:text-indigo-200">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-mono text-[#7b8091]">
                              {item.category}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#8e93a4] mt-0.5">{item.summary}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold tabular-nums ${
                            item.bucket === 'active'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                              : item.bucket === 'attention'
                                ? 'bg-amber-400/15 text-amber-200 border border-amber-300/25'
                                : 'bg-white/[0.06] text-[#a4a9b8] border border-white/[0.1]'
                          }`}
                        >
                          {item.badgeText}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-[#757a8c] group-hover:text-white" />
                      </div>
                    </button>
                  );
                })}
                </div>
              )}
            </div>
          )}

          {/* Live Pie / Donut Charts + Portal Progress Rates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SvgDonutChart
              title="Accounts & Subscription Mix"
              subtitle="Live Firestore breakdown across registered students"
              centerValue={users.length}
              centerLabel="Users"
              slices={[
                { label: 'Active Subscribers', value: computed.activeSubs, color: '#10b981' },
                { label: 'Verified Free', value: computed.freeVerified, color: '#818cf8' },
                { label: 'Pending Verification', value: computed.unverifiedUsers, color: '#64748b' },
                { label: 'Suspended', value: computed.suspendedUsers, color: '#fb7185' },
              ]}
            />

            <SvgDonutChart
              title="Counselling & Claims Pipeline"
              subtitle="Real request & payment verification status"
              centerValue={counsellingRequests.length + claims.length}
              centerLabel="Records"
              slices={[
                { label: 'Counselling Sent', value: computed.sentRequests, color: '#10b981' },
                { label: 'In Review', value: computed.inReviewRequests, color: '#818cf8' },
                { label: 'Requests Pending', value: computed.pendingRequests, color: '#fbbf24' },
                { label: 'Claims Pending', value: computed.pendingClaims, color: '#fb7185' },
              ]}
            />
          </div>

          {/* Horizontal Live Completion & Publication Rates */}
          <div className="rounded-2xl admin-glass-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-white">
                  Operational Completion Rates
                </h3>
                <p className="text-[11px] text-[#7b8091]">
                  Calculated live from Firestore documents loaded in this session
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#8e93a4] tabular-nums">
                {notices.length} notices · {resources.length} resources · {orgLogos.length} org logos
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {[
                {
                  label: 'Email Verification',
                  pct: computed.verifiedPct,
                  detail: `${computed.verifiedUsers}/${users.length}`,
                  color: 'bg-indigo-400',
                },
                {
                  label: 'Counselling Fulfilled',
                  pct: computed.counsellingCompletionPct,
                  detail: `${computed.sentRequests}/${counsellingRequests.length}`,
                  color: 'bg-emerald-400',
                },
                {
                  label: 'Payment Claims Reviewed',
                  pct: computed.claimsProcessedPct,
                  detail: `${claims.length - computed.pendingClaims}/${claims.length}`,
                  color: 'bg-emerald-300',
                },
                {
                  label: 'Internships Published',
                  pct: computed.internshipPublishPct,
                  detail: `${computed.publishedInternships}/${internships.length}`,
                  color: 'bg-sky-400',
                },
                {
                  label: 'Enquiries Resolved',
                  pct: computed.enquiryResolutionPct,
                  detail: `${computed.resolvedEnquiries}/${enquiries.length}`,
                  color: 'bg-violet-400',
                },
                {
                  label: 'Active Org Logos',
                  pct: orgLogos.length > 0 ? Math.round((computed.activeLogos / orgLogos.length) * 100) : 0,
                  detail: `${computed.activeLogos}/${orgLogos.length}`,
                  color: 'bg-zinc-300',
                },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#d0d4e0] font-medium">{bar.label}</span>
                    <span className="font-mono text-[11px] text-white tabular-nums">
                      {bar.pct}% <span className="text-[#7b8091]">({bar.detail})</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${bar.color} transition-all duration-300`}
                      style={{ width: `${Math.min(100, Math.max(0, bar.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Semi-Circular Queue Gauge + Recent Audit Log Activities */}
        <div className="xl:col-span-4 space-y-4 min-w-0">
          {/* Project-Stats style Semi-Circular Gauge Card */}
          <div className="rounded-2xl admin-glass-card p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-white">Queue &amp; System Health</h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                  computed.actionNeededTotal > 0
                    ? 'bg-amber-400/15 text-amber-200 border border-amber-300/25'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                }`}
              >
                {computed.actionNeededTotal > 0 ? (
                  <Clock className="w-3 h-3" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                <span>{computed.actionNeededTotal > 0 ? 'Pending Items' : 'All Clear'}</span>
              </span>
            </div>

            {/* Semi-circular SVG Arc Gauge with Needle */}
            <div className="flex flex-col items-center">
              <svg viewBox="0 0 220 124" className="w-full max-w-[230px]" aria-label="Queue health gauge">
                {/* Base background track */}
                <path
                  d={`M ${110 - gaugeRadius} 106 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${110 + gaugeRadius} 106`}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="18"
                  strokeLinecap="round"
                />
                {/* Cleared / Completed left arc */}
                {clearArcLen > 0 && (
                  <path
                    d={`M ${110 - gaugeRadius} 106 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${110 + gaugeRadius} 106`}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="18"
                    strokeDasharray={`${clearArcLen} ${gaugeHalfCirc}`}
                    strokeLinecap="butt"
                  />
                )}
                {/* Pending / Action Needed right arc */}
                {pendingArcLen > 0 && (
                  <path
                    d={`M ${110 - gaugeRadius} 106 A ${gaugeRadius} ${gaugeRadius} 0 0 1 ${110 + gaugeRadius} 106`}
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth="18"
                    strokeDasharray={`${pendingArcLen} ${gaugeHalfCirc}`}
                    strokeDashoffset={-clearArcLen}
                    strokeLinecap="butt"
                  />
                )}
                {/* Precision Gauge Needle */}
                <g transform={`translate(110, 106) rotate(${needleAngleDeg})`}>
                  <polygon points="-4,0 0,-46 4,0" fill="#e5e7eb" opacity="0.92" />
                  <circle cx="0" cy="0" r="8" fill="#11121a" stroke="#a5b4fc" strokeWidth="2.5" />
                </g>
              </svg>

              <div className="w-full max-w-[230px] flex items-center justify-between text-[11px] font-mono tabular-nums px-2 -mt-1">
                <span className="text-emerald-300 font-semibold">{computed.queueHealthPct}%</span>
                <span className="text-rose-300 font-semibold">{100 - computed.queueHealthPct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
              <div className="rounded-xl admin-glass-subcard p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-[#a4a9b8]">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Completed</span>
                </div>
                <p className="font-display text-xl font-bold text-white tabular-nums">
                  {computed.resolvedWorkTotal}
                </p>
              </div>
              <div className="rounded-xl admin-glass-subcard p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-[#a4a9b8]">
                  <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" aria-hidden="true" />
                  <span>Pending</span>
                </div>
                <p className="font-display text-xl font-bold text-white tabular-nums">
                  {computed.actionNeededTotal}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#8e93a4] leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-indigo-300/80" />
              <span>
                Counts reflect live Firestore operational docs (up to 250/500 per query on Spark), not visitor traffic.
              </span>
            </p>
          </div>

          {/* Recent Admin Audit Activities Feed (Real Firestore AdminLogs) */}
          <div className="rounded-2xl admin-glass-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-white">Recent Activities</h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('inbox')}
                className="text-[11px] font-semibold text-indigo-200 hover:text-white cursor-pointer transition-colors"
              >
                View All ({logs.length})
              </button>
            </div>

            {logs.length === 0 ? (
              <div className="rounded-xl admin-glass-subcard p-4 text-center text-xs text-[#7b8091]">
                No admin audit log events recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {logs.slice(0, 7).map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl admin-glass-subcard p-3 space-y-1 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-white truncate">
                        {l.action}
                      </span>
                      <span className="text-[10px] font-mono text-[#7b8091] shrink-0 tabular-nums">
                        {formatFirestoreDate(l.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-indigo-200/85 font-mono truncate">
                      {l.targetType}:{l.targetId}
                    </p>
                    {l.note && (
                      <p className="text-[11.5px] text-[#a4a9b8] break-words leading-snug">
                        {l.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
