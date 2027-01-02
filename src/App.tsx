/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileDown, FolderKanban, X } from 'lucide-react';
import { AudienceSection } from './components/AudienceSection';
import { CollegeSpacePage } from './components/CollegeSpacePage';
import { ContactFooter } from './components/ContactFooter';
import { ContentPillarsSection } from './components/ContentPillarsSection';
import { CounsellingHelpPage } from './components/CounsellingHelpPage';
import { HeroSection } from './components/HeroSection';
import { InstitutesPage } from './components/InstitutesPage';
import { InternshipHuntPage } from './components/InternshipHuntPage';
import { Navbar } from './components/Navbar';
import { OtherVideosModal } from './components/OtherVideosModal';
import { PlatformTracksSection } from './components/PlatformTracksSection';
import { ProductsSection } from './components/ProductsSection';
import { RankPredictorPage } from './components/RankPredictorPage';
import { SearchSeoSection } from './components/SearchSeoSection';
import { SubscriptionPage } from './components/SubscriptionPage';
import { TopVideosSection } from './components/TopVideosSection';
import { PillarId } from './data/channelData';
import { PageId } from './data/iatxPortalData';
import { AnalyticsConsentBanner } from './components/AnalyticsConsentBanner';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { AuthModal } from './components/AuthModal';
import { NoticeBoardPage } from './components/NoticeBoardPage';
import { PopupAdModal } from './components/PopupAdModal';
import { StudentDashboardPage } from './components/StudentDashboardPage';
import { trackEvent } from './services/analytics';
import { loadPublicInternships } from './services/internships';
import {
  DEFAULT_POPUP_AD_CONFIG,
  loadPopupAdConfig,
  type PopupAdConfig,
} from './services/popupAd';
import {
  DEFAULT_SNAPSHOT_THEME,
  loadSnapshotThemeConfig,
  type SnapshotThemeConfig,
} from './services/snapshotTheme';
import {
  DEFAULT_SNAPSHOT_QUICK_ACCESS,
  SNAPSHOT_QUICK_ACCESS_UPDATED_EVENT,
  loadSnapshotQuickAccessConfig,
  type SnapshotQuickAccessConfig,
} from './services/snapshotQuickAccess';
import {
  DEFAULT_HERO_BUTTONS_THEME,
  HERO_BUTTONS_THEME_UPDATED_EVENT,
  loadHeroButtonsThemeConfig,
  type HeroButtonsThemeConfig,
} from './services/heroButtonsTheme';
import {
  DEFAULT_TOOLS_SHOWCASE_CONFIG,
  TOOLS_SHOWCASE_THEMES_UPDATED_EVENT,
  loadToolsShowcaseThemesConfig,
  type ToolsShowcaseSiteConfig,
} from './services/toolsShowcaseTheme';
import {
  loadPageBackgroundThemeConfig,
  PAGE_BACKGROUND_THEME_UPDATED_EVENT,
  readCachedPageBackgroundThemeConfig,
  type PageBackgroundThemeConfig,
} from './services/pageBackgroundTheme';
import { useFirebase } from './components/FirebaseProvider';
import { PAYMENT_CONFIG } from './config/paymentConfig';
import {
  isResourcePopupMuted,
  loadMySharedResourceCards,
  RESOURCE_POPUP_PREF_EVENT,
} from './services/sharedResourceCards';
import { loadActiveNotices, loadStudentAnnouncements, type AnnouncementEntry } from './services/sparkAdmin';
import {
  loadMyCounsellingRequest,
  type CounsellingRequestRecord,
} from './features/collegeDecider/workflowService';
import {
  buildStudentAnnouncementEvents,
  buildStudentCounsellingAlerts,
  buildStudentSubAlerts,
  getUnreadEvents,
  markEventIdsSeen,
  NOTIFICATIONS_UPDATED_EVENT,
} from './services/localNotifications';
import { THEME_CLASSES } from './theme/cardTheme';
import { SectionErrorBoundary } from './components/SectionErrorBoundary';
import { lazyWithRetry } from './utils/lazyWithRetry';
import {
  getCachedNavbarConfig,
  subscribeNavbarConfig,
  type CareerGate,
} from './services/navbarConfig';
import { isCareerGateActive } from './services/career';

const CollegeDeciderFlow = lazyWithRetry(() =>
  import('./features/collegeDecider/CollegeDeciderFlow').then((m) => ({
    default: m.CollegeDeciderFlow,
  }))
);

const RoadmapGeneratorFlow = lazyWithRetry(() =>
  import('./features/roadmapGenerator/RoadmapGeneratorFlow').then((m) => ({
    default: m.RoadmapGeneratorFlow,
  }))
);

const CareerPage = lazyWithRetry(() =>
  import('./components/CareerPage').then((m) => ({
    default: m.CareerPage,
  }))
);

function readPageFromHash(): PageId {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'home' || hash === 'top') return 'home';
  if (hash === 'admin') return 'admin';
  if (hash === 'my-account' || hash === 'account' || hash === 'my-certificates') {
    return 'my-account';
  }
  if (hash === 'notice-board' || hash === 'notices') return 'notice-board';
  if (hash === 'internship-hunt' || hash === 'internships') return 'internship-hunt';
  if (hash === 'career') return 'career';
  if (hash === 'counselling' || hash === 'counselling-help') return 'counselling';
  if (hash === 'institutes') return 'institutes';
  if (hash === 'subscription' || hash === 'plans') return 'subscription';
  if (
    hash === 'college-space' ||
    hash === 'collegespace' ||
    hash.startsWith('college-space/') ||
    hash.startsWith('cs-')
  ) {
    return 'college-space';
  }
  if (
    hash === 'rank-predictor' ||
    hash === 'marks-rank-predictor' ||
    hash === 'predictor' ||
    hash === 'rank'
  ) {
    return 'rank-predictor';
  }
  if (hash === 'college-decider' || hash === 'decider') {
    return 'college-decider';
  }
  if (
    hash === 'roadmap-generator' ||
    hash === 'roadmap' ||
    hash === 'roadmaps' ||
    hash === 'study-plan'
  ) {
    return 'roadmap-generator';
  }

  const isGitHubPages = window.location.hostname.endsWith('.github.io');
  if (!isGitHubPages) {
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    if (path === '/admin' || path.endsWith('/admin')) return 'admin';
    if (path === '/my-account' || path.endsWith('/my-account')) return 'my-account';
    if (path === '/notice-board' || path.endsWith('/notice-board')) return 'notice-board';
    if (path === '/internship-hunt' || path.endsWith('/internship-hunt')) return 'internship-hunt';
    if (path === '/career' || path.endsWith('/career')) return 'career';
    if (path === '/counselling' || path.endsWith('/counselling')) return 'counselling';
    if (path === '/subscription' || path.endsWith('/subscription')) return 'subscription';
    if (path === '/college-space' || path.endsWith('/college-space')) return 'college-space';
    if (path === '/rank-predictor' || path.endsWith('/rank-predictor')) return 'rank-predictor';
    if (path === '/college-decider' || path.endsWith('/college-decider')) return 'college-decider';
    if (path === '/roadmap-generator' || path.endsWith('/roadmap-generator') || path === '/roadmap') {
      return 'roadmap-generator';
    }
  }

  return 'home';
}

export default function App() {
  const { user, authReady, subscriptions, hasActiveSubscription, refreshSubscriptions } = useFirebase();
  const [pendingAccountSectionId, setPendingAccountSectionId] = useState<string | null>(() =>
    typeof window !== 'undefined' &&
    window.location.hash.replace('#', '').toLowerCase() === 'my-certificates'
      ? 'my-certificates'
      : null
  );
  const [activePage, setActivePage] = useState<PageId>(() => {
    const initial = readPageFromHash();
    if (initial === 'institutes') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#home`
      );
      return 'home';
    }
    return initial;
  });
  const [videoFilter, setVideoFilter] = useState<PillarId>('all');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [noticeCount, setNoticeCount] = useState(0);
  const [internshipCount, setInternshipCount] = useState(0);
  const [sharedResourceCount, setSharedResourceCount] = useState(0);
  const [studentCounsellingReqs, setStudentCounsellingReqs] = useState<
    (CounsellingRequestRecord | null)[]
  >([]);
  const [studentAnnouncements, setStudentAnnouncements] = useState<AnnouncementEntry[]>([]);
  const [studentNotifTick, setStudentNotifTick] = useState(0);
  const [resourceToastVisible, setResourceToastVisible] = useState(false);
  const [popupAdConfig, setPopupAdConfig] = useState<PopupAdConfig>(DEFAULT_POPUP_AD_CONFIG);
  const [snapshotTheme, setSnapshotTheme] =
    useState<SnapshotThemeConfig>(DEFAULT_SNAPSHOT_THEME);
  const [snapshotQuickAccess, setSnapshotQuickAccess] =
    useState<SnapshotQuickAccessConfig>(DEFAULT_SNAPSHOT_QUICK_ACCESS);
  const [heroButtonsTheme, setHeroButtonsTheme] =
    useState<HeroButtonsThemeConfig>(DEFAULT_HERO_BUTTONS_THEME);
  const [toolsShowcaseConfig, setToolsShowcaseConfig] =
    useState<ToolsShowcaseSiteConfig>(DEFAULT_TOOLS_SHOWCASE_CONFIG);
  const [pageBackgroundTheme, setPageBackgroundTheme] = useState<PageBackgroundThemeConfig>(
    () => readCachedPageBackgroundThemeConfig()
  );
  const [popupAdLoaded, setPopupAdLoaded] = useState(false);
  const [popupAdOpen, setPopupAdOpen] = useState(false);
  const [careerGate, setCareerGate] = useState<CareerGate | null>(
    () => getCachedNavbarConfig().careerGate || null
  );
  const [navbarGateLoaded, setNavbarGateLoaded] = useState(false);
  const prevPageRef = useRef<PageId>(activePage);
  const appOpenedAtRef = useRef<number>(Date.now());
  const resourceToastShownForUidRef = useRef<string | null>(null);
  // In-memory only: resets on every page reload/refresh/URL revisit,
  // but persists across in-app navigation bar switches.
  const popupShownFingerprintRef = useRef<string | null>(null);

  // Reuse existing siteConfig/navbarConfig subscription for lightweight Career gate checks (0 extra reads).
  useEffect(() => {
    const unsub = subscribeNavbarConfig((cfg) => {
      setCareerGate(cfg.careerGate || null);
      setNavbarGateLoaded(true);
    });
    return unsub;
  }, []);

  // Zero-trace redirect: if visitor navigates directly to #career while disabled/expired, bounce to Home.
  useEffect(() => {
    if (navbarGateLoaded && activePage === 'career' && !isCareerGateActive(careerGate)) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}#home`
      );
      setActivePage('home');
    }
  }, [activePage, careerGate, navbarGateLoaded]);

  useEffect(() => {
    let cancelled = false;

    void loadActiveNotices()
      .then((notices) => {
        if (!cancelled) setNoticeCount(notices.length);
      })
      .catch(() => {
        // Keep current count silently if read fails
      });

    void loadPublicInternships()
      .then((internships) => {
        if (!cancelled) setInternshipCount(internships.length);
      })
      .catch(() => {
        // Keep current count silently if read fails
      });

    void loadPopupAdConfig()
      .then((cfg) => {
        if (!cancelled) {
          setPopupAdConfig(cfg);
          setPopupAdLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setPopupAdLoaded(true);
      });

    void loadSnapshotThemeConfig()
      .then((cfg) => {
        if (!cancelled) setSnapshotTheme(cfg);
      })
      .catch(() => {
        // Keep default snapshot card design silently if unavailable
      });

    void loadSnapshotQuickAccessConfig()
      .then((cfg) => {
        if (!cancelled) setSnapshotQuickAccess(cfg);
      })
      .catch(() => {
        // Keep default snapshot quick access config silently if unavailable
      });

    void loadHeroButtonsThemeConfig()
      .then((cfg) => {
        if (!cancelled) setHeroButtonsTheme(cfg);
      })
      .catch(() => {
        // Keep default hero buttons theme silently if unavailable
      });

    void loadToolsShowcaseThemesConfig()
      .then((cfg) => {
        if (!cancelled) setToolsShowcaseConfig(cfg);
      })
      .catch(() => {
        // Keep default tools showcase themes silently if unavailable
      });

    void loadPageBackgroundThemeConfig()
      .then((cfg) => {
        if (!cancelled) setPageBackgroundTheme(cfg);
      })
      .catch(() => {
        // Keep cached/default page background theme silently if unavailable
      });

    const handleHeroButtonsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<HeroButtonsThemeConfig>).detail;
      if (!cancelled && detail) {
        setHeroButtonsTheme(detail);
      }
    };
    const handleToolsShowcaseUpdated = (event: Event) => {
      const detail = (event as CustomEvent<ToolsShowcaseSiteConfig>).detail;
      if (!cancelled && detail) {
        setToolsShowcaseConfig(detail);
      }
    };
    const handlePageBackgroundUpdated = (event: Event) => {
      const detail = (event as CustomEvent<PageBackgroundThemeConfig>).detail;
      if (!cancelled && detail) {
        setPageBackgroundTheme(detail);
      }
    };
    const handleSnapshotQuickAccessUpdated = (event: Event) => {
      const detail = (event as CustomEvent<SnapshotQuickAccessConfig>).detail;
      if (!cancelled && detail) {
        setSnapshotQuickAccess(detail);
      }
    };
    window.addEventListener(HERO_BUTTONS_THEME_UPDATED_EVENT, handleHeroButtonsUpdated);
    window.addEventListener(TOOLS_SHOWCASE_THEMES_UPDATED_EVENT, handleToolsShowcaseUpdated);
    window.addEventListener(PAGE_BACKGROUND_THEME_UPDATED_EVENT, handlePageBackgroundUpdated);
    window.addEventListener(SNAPSHOT_QUICK_ACCESS_UPDATED_EVENT, handleSnapshotQuickAccessUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener(HERO_BUTTONS_THEME_UPDATED_EVENT, handleHeroButtonsUpdated);
      window.removeEventListener(TOOLS_SHOWCASE_THEMES_UPDATED_EVENT, handleToolsShowcaseUpdated);
      window.removeEventListener(PAGE_BACKGROUND_THEME_UPDATED_EVENT, handlePageBackgroundUpdated);
      window.removeEventListener(SNAPSHOT_QUICK_ACCESS_UPDATED_EVENT, handleSnapshotQuickAccessUpdated);
    };
  }, []);

  useEffect(() => {
    const leftAdmin = prevPageRef.current === 'admin' && activePage !== 'admin';
    prevPageRef.current = activePage;
    if (!leftAdmin) return;

    let cancelled = false;

    void loadActiveNotices()
      .then((notices) => {
        if (!cancelled) setNoticeCount(notices.length);
      })
      .catch(() => {});

    void loadPublicInternships()
      .then((internships) => {
        if (!cancelled) setInternshipCount(internships.length);
      })
      .catch(() => {});

    void loadPopupAdConfig()
      .then((cfg) => {
        if (!cancelled) setPopupAdConfig(cfg);
      })
      .catch(() => {});

    void loadSnapshotThemeConfig()
      .then((cfg) => {
        if (!cancelled) setSnapshotTheme(cfg);
      })
      .catch(() => {});

    void loadSnapshotQuickAccessConfig()
      .then((cfg) => {
        if (!cancelled) setSnapshotQuickAccess(cfg);
      })
      .catch(() => {});

    void loadHeroButtonsThemeConfig()
      .then((cfg) => {
        if (!cancelled) setHeroButtonsTheme(cfg);
      })
      .catch(() => {});

    void loadToolsShowcaseThemesConfig()
      .then((cfg) => {
        if (!cancelled) setToolsShowcaseConfig(cfg);
      })
      .catch(() => {});

    void loadPageBackgroundThemeConfig()
      .then((cfg) => {
        if (!cancelled) setPageBackgroundTheme(cfg);
      })
      .catch(() => {});

    if (user) {
      void refreshSubscriptions();
      const isSub = hasActiveSubscription(PAYMENT_CONFIG.product.id);
      void loadMySharedResourceCards(user.uid, isSub)
        .then((cards) => {
          if (!cancelled) setSharedResourceCount(cards.length);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [activePage, user, hasActiveSubscription, refreshSubscriptions]);

  // Load shared resource card count & lightweight one-time student notification data
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setSharedResourceCount(0);
      setStudentCounsellingReqs([]);
      setStudentAnnouncements([]);
      setResourceToastVisible(false);
      resourceToastShownForUidRef.current = null;
      return;
    }

    let cancelled = false;
    const isSub = hasActiveSubscription(PAYMENT_CONFIG.product.id);

    void Promise.all([
      loadMySharedResourceCards(user.uid, isSub).catch(() => []),
      loadMyCounsellingRequest(user.uid, 'before_exam').catch(() => null),
      loadMyCounsellingRequest(user.uid, 'after_exam').catch(() => null),
      loadStudentAnnouncements(isSub).catch(() => []),
    ]).then(([cards, beforeReq, afterReq, anns]) => {
      if (cancelled) return;
      setSharedResourceCount(cards.length);
      setStudentCounsellingReqs([beforeReq, afterReq]);
      setStudentAnnouncements(anns);
      if (
        cards.length > 0 &&
        !isResourcePopupMuted(user.uid) &&
        resourceToastShownForUidRef.current !== user.uid &&
        activePage !== 'admin'
      ) {
        resourceToastShownForUidRef.current = user.uid;
        setResourceToastVisible(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, hasActiveSubscription, activePage]);

  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;
    const onPrefChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ uid?: string; muted?: boolean }>).detail;
      if (detail?.uid === user.uid && detail?.muted) {
        setResourceToastVisible(false);
      }
    };
    const onNotifChange = () => setStudentNotifTick((t) => t + 1);
    window.addEventListener(RESOURCE_POPUP_PREF_EVENT, onPrefChange);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotifChange);
    return () => {
      window.removeEventListener(RESOURCE_POPUP_PREF_EVENT, onPrefChange);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotifChange);
    };
  }, [user]);

  const studentUnreadCounts = (() => {
    if (!user) return { total: 0, counselling: 0 };
    void studentNotifTick;
    const counsellingUnread = getUnreadEvents(
      user.uid,
      'student_counselling',
      buildStudentCounsellingAlerts(studentCounsellingReqs, user.email),
      false
    ).length;
    const subUnread = getUnreadEvents(
      user.uid,
      'student_sub',
      buildStudentSubAlerts(subscriptions),
      false
    ).length;
    const annUnread = getUnreadEvents(
      user.uid,
      'student_announcements',
      buildStudentAnnouncementEvents(studentAnnouncements),
      true
    ).length;
    return {
      total: counsellingUnread + subUnread + annUnread,
      counselling: counsellingUnread,
    };
  })();
  const studentUnreadNotifCount = studentUnreadCounts.total;
  const studentCounsellingUnreadCount = studentUnreadCounts.counselling;
  const unreadWebsiteAccessAlert = (() => {
    if (!user || activePage === 'admin') return null;
    void studentNotifTick;
    const unread = getUnreadEvents(
      user.uid,
      'student_counselling',
      buildStudentCounsellingAlerts(studentCounsellingReqs, user.email),
      false
    );
    return unread.find((a) => a.kind === 'website_access_granted') ?? null;
  })();

  useEffect(() => {
    if (!resourceToastVisible) return;
    const timer = window.setTimeout(() => {
      setResourceToastVisible(false);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [resourceToastVisible]);

  // Trigger popup ad cleanly for all visitors (including guests) after 2s / scroll, never on /admin
  useEffect(() => {
    if (!popupAdLoaded || popupAdConfig.activeAdType === 'none' || activePage === 'admin') {
      return;
    }

    const updatedMs =
      popupAdConfig.updatedAt &&
      typeof (popupAdConfig.updatedAt as { toMillis?: () => number }).toMillis === 'function'
        ? (popupAdConfig.updatedAt as { toMillis: () => number }).toMillis()
        : 0;
    const adFingerprint = `${popupAdConfig.activeAdType}:${updatedMs}`;

    if (popupShownFingerprintRef.current === adFingerprint) {
      return;
    }

    let triggered = false;
    let delayTimer: number | null = null;
    let fallbackTimer: number | null = null;

    const showNow = () => {
      if (triggered) return;
      triggered = true;
      popupShownFingerprintRef.current = adFingerprint;
      setPopupAdOpen(true);
      cleanup();
    };

    const onScroll = () => {
      if (triggered || delayTimer !== null) return;
      if (window.scrollY > 30) {
        const elapsedSinceOpen = Date.now() - appOpenedAtRef.current;
        const waitMs = Math.max(1500, 2000 - elapsedSinceOpen);
        delayTimer = window.setTimeout(showNow, waitMs);
        if (fallbackTimer !== null) {
          window.clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener('scroll', onScroll);
      if (delayTimer !== null) window.clearTimeout(delayTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    // Fallback if visitor stays at top without scrolling (still >= 2s after opening)
    const elapsedSinceOpen = Date.now() - appOpenedAtRef.current;
    const fallbackWaitMs = Math.max(2500, 4500 - elapsedSinceOpen);
    fallbackTimer = window.setTimeout(showNow, fallbackWaitMs);

    return cleanup;
  }, [popupAdLoaded, popupAdConfig.activeAdType, popupAdConfig.updatedAt, activePage]);

  useEffect(() => {
    const onRouteChange = () => {
      const nextPage = readPageFromHash();
      setActivePage(nextPage);
      const hash = window.location.hash.replace('#', '').toLowerCase();
      setPendingAccountSectionId(
        nextPage === 'my-account' && hash === 'my-certificates' ? 'my-certificates' : null
      );
    };
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  useEffect(() => {
    void trackEvent('page_view', {
      page_name: activePage,
      page_location:
        activePage === 'admin' ||
        activePage === 'my-account' ||
        activePage === 'notice-board' ||
        activePage === 'internship-hunt'
          ? `/${activePage}`
          : `#${activePage}`,
    });
    if (activePage === 'institutes') void trackEvent('institute_directory_view');
    if (activePage === 'counselling') void trackEvent('counselling_view');
  }, [activePage]);

  const handleNavigatePage = useCallback(
    (page: PageId, options?: { sectionId?: string }) => {
      setArchiveOpen(false);
      setActivePage(page);
      const targetSectionId = options?.sectionId?.trim() || null;
      setPendingAccountSectionId(page === 'my-account' ? targetSectionId : null);

      const isSubpathHost =
        window.location.hostname.endsWith('.github.io') ||
        (window.location.pathname !== '/' &&
          window.location.pathname !== '/admin' &&
          window.location.pathname !== '/my-account' &&
          window.location.pathname !== '/notice-board' &&
          window.location.pathname !== '/internship-hunt' &&
          !window.location.pathname.endsWith('/admin') &&
          !window.location.pathname.endsWith('/my-account') &&
          !window.location.pathname.endsWith('/notice-board') &&
          !window.location.pathname.endsWith('/internship-hunt'));

      if (
        page === 'admin' ||
        page === 'my-account' ||
        page === 'notice-board' ||
        page === 'internship-hunt'
      ) {
        const hashSuffix = page === 'my-account' && targetSectionId ? `#${targetSectionId}` : '';
        if (isSubpathHost) {
          window.history.pushState(
            null,
            '',
            `${window.location.pathname}#${targetSectionId && page === 'my-account' ? targetSectionId : page}`
          );
        } else {
          const nextPath = `/${page}${hashSuffix}`;
          const currentFull = `${window.location.pathname}${window.location.hash}`;
          if (currentFull !== nextPath) {
            window.history.pushState(null, '', nextPath);
          }
        }
      } else {
        const nextHash = page === 'home' ? '#home' : `#${page}`;
        const basePath =
          window.location.pathname === '/admin' ||
          window.location.pathname === '/my-account' ||
          window.location.pathname === '/notice-board' ||
          window.location.pathname === '/internship-hunt'
            ? '/'
            : window.location.pathname;
        window.history.pushState(null, '', `${basePath}${nextHash}`);
      }
      if (!targetSectionId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    []
  );

  const handleClearPendingAccountSection = useCallback(() => {
    setPendingAccountSectionId(null);
  }, []);

  const handleJumpToSection = useCallback(
    (sectionId: string) => {
      setArchiveOpen(false);
      if (sectionId === 'top') {
        handleNavigatePage('home');
        return;
      }

      if (activePage !== 'home') {
        setActivePage('home');
        window.history.pushState(null, '', `#${sectionId}`);
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 60);
        return;
      }

      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [activePage, handleNavigatePage]
  );

  const handleSelectPillar = useCallback(
    (pillar: PillarId) => {
      setVideoFilter(pillar);
      if (activePage !== 'home') {
        setActivePage('home');
      }
      window.setTimeout(() => {
        const el = document.getElementById('videos');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 50);
    },
    [activePage]
  );

  const isLightWorkspacePage =
    activePage === 'rank-predictor' ||
    activePage === 'college-decider' ||
    activePage === 'roadmap-generator';
  const isFourGridThemedPage =
    activePage === 'home' ||
    activePage === 'counselling' ||
    activePage === 'notice-board' ||
    activePage === 'subscription';
  const activeGridBgTheme = isFourGridThemedPage
    ? pageBackgroundTheme.themeId
    : 'obsidian-default';
  const isFixedBgEnabled =
    pageBackgroundTheme.attachmentMode === 'fixed' &&
    !isLightWorkspacePage &&
    activePage !== 'admin' &&
    activePage !== 'internship-hunt' &&
    activePage !== 'career';

  return (
    <div
      data-page-bg-theme={isFourGridThemedPage ? activeGridBgTheme : undefined}
      data-page-bg-attachment={isFixedBgEnabled ? 'fixed' : 'scroll'}
      className={`min-h-screen flex flex-col isolate relative ${
        isLightWorkspacePage
          ? 'bg-white text-[#0F171E]'
          : activePage === 'career'
            ? 'bg-[#f5f7fb] text-[#0F171E]'
            : activePage === 'admin'
              ? 'bg-[#07070b] text-[#F4F5F8]'
              : activeGridBgTheme === 'sopabox'
                ? 'bg-[#050506] text-[#FAFAFA]'
                : activeGridBgTheme === 'arctic-zenith-abyss'
                  ? 'bg-[#020308] text-[#FAFAFA]'
                  : activeGridBgTheme === 'void-black'
                    ? 'bg-black text-[#FAFAFA]'
                    : `${THEME_CLASSES.pageBg} text-[#FAFAFA]`
      }`}
    >
      {isFixedBgEnabled && (
        <div
          aria-hidden="true"
          className="fixed-viewport-bg fixed inset-0 pointer-events-none z-[-1] bg-obsidian-grid"
        />
      )}

      <Navbar
        activePage={activePage}
        noticeCount={noticeCount}
        internshipCount={internshipCount}
        sharedResourceCount={sharedResourceCount + studentUnreadNotifCount}
        collegeDeciderAlertCount={studentCounsellingUnreadCount}
        pageBgTheme={activeGridBgTheme}
        onNavigatePage={handleNavigatePage}
        onNavigateSection={handleJumpToSection}
      />

      <main className="flex-1">
        {activePage !== 'home' && (
          <div
            className={`lg:hidden w-full ${
              isLightWorkspacePage
                ? 'bg-transparent relative z-10'
                : activePage === 'career'
                  ? 'bg-[#f5f7fb]'
                  : activePage === 'internship-hunt'
                    ? 'bg-[#04050e]'
                    : activePage === 'admin'
                      ? 'bg-[#09090d]/90 border-b border-white/[0.08]'
                      : isFourGridThemedPage
                        ? 'bg-page-theme-top-cap'
                        : 'bg-[#09090B]'
            }`}
          >
            <div className="w-full max-w-[1280px] mx-auto px-5 sm:px-8 pt-2.5 pb-1">
              <button
                type="button"
                onClick={() => handleNavigatePage('home')}
                aria-label="Back to home page"
                className={`inline-flex items-center gap-1 py-1.5 -my-1.5 pr-3 text-[11.5px] font-medium tracking-tight transition-opacity cursor-pointer ${
                  isLightWorkspacePage ||
                  activePage === 'career' ||
                  (isFourGridThemedPage && activeGridBgTheme === 'arctic-zenith-abyss')
                    ? 'text-[#0F171E] opacity-60 hover:opacity-95 active:opacity-100'
                    : 'text-white opacity-45 hover:opacity-90 active:opacity-100'
                }`}
              >
                <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Home</span>
              </button>
            </div>
          </div>
        )}

        {activePage === 'home' && (
          <>
            <HeroSection
              noticeCount={noticeCount}
              internshipCount={internshipCount}
              snapshotTheme={snapshotTheme}
              quickAccessConfig={snapshotQuickAccess}
              heroButtonsTheme={heroButtonsTheme.themeId}
              heroButtonCustomThemes={heroButtonsTheme.buttonCustomThemes}
              heroWideCardsSettings={heroButtonsTheme.wideCardsSettings}
              heroInstitutePng={heroButtonsTheme.institutePng}
              heroHeadlineMode={heroButtonsTheme.headlineMode}
              showHeroIiserLogos={heroButtonsTheme.showHeadlineIiserLogos}
              onOpenCounselling={() => handleNavigatePage('counselling')}
              onOpenCollegeSpace={() => handleNavigatePage('college-space')}
              onOpenInternshipHunt={() => handleNavigatePage('internship-hunt')}
              onExploreVideos={() => handleJumpToSection('videos')}
              onOpenNoticeBoard={() => handleNavigatePage('notice-board')}
              onOpenOtherVideos={() => setArchiveOpen(true)}
              onOpenRankPredictor={() => handleNavigatePage('rank-predictor')}
              onOpenSubscription={() => handleNavigatePage('subscription')}
              onNavigatePage={handleNavigatePage}
            />
            <ProductsSection
              onNavigatePage={handleNavigatePage}
              toolsShowcaseThemes={toolsShowcaseConfig.themes}
            />
            <PlatformTracksSection onNavigatePage={handleNavigatePage} />
            <ContentPillarsSection onSelectPillar={handleSelectPillar} />
            <TopVideosSection
              filter={videoFilter}
              onFilterChange={setVideoFilter}
              onOpenArchiveModal={() => setArchiveOpen(true)}
            />
            <AudienceSection />
            <SearchSeoSection />
          </>
        )}

        {activePage === 'counselling' && (
          <CounsellingHelpPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'institutes' && (
          <InstitutesPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'internship-hunt' && (
          <InternshipHuntPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'career' && isCareerGateActive(careerGate) && (
          <SectionErrorBoundary
            sectionTitle="Career"
            resetKey={`${activePage}:${user?.uid ?? 'signed-out'}`}
            onNavigateHome={() => handleNavigatePage('home')}
            onNavigateBack={() => handleNavigatePage('home')}
            backLabel="Back to Home"
          >
            <Suspense
              fallback={
                <div className="min-h-[70vh] bg-[#f7f9fc] flex items-center justify-center p-6 text-sm text-slate-600">
                  Loading Career...
                </div>
              }
            >
              <CareerPage
                careerGate={careerGate}
                onNavigate={handleNavigatePage}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}

        {activePage === 'notice-board' && (
          <NoticeBoardPage
            onNavigatePage={handleNavigatePage}
            popupAdConfig={popupAdConfig}
          />
        )}

        {activePage === 'subscription' && (
          <SubscriptionPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'college-space' && (
          <CollegeSpacePage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'rank-predictor' && (
          <RankPredictorPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'college-decider' && (
          <SectionErrorBoundary
            sectionTitle="College Decider"
            resetKey={`${activePage}:${user?.uid ?? 'signed-out'}`}
            onNavigateHome={() => handleNavigatePage('home')}
            onNavigateBack={() => handleNavigatePage('rank-predictor')}
            backLabel="Back to Rank Predictor"
          >
            <Suspense
              fallback={
                <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center p-6 text-sm font-medium text-zinc-600">
                  Loading College Decider...
                </div>
              }
            >
              <CollegeDeciderFlow
                key={user?.uid ?? 'signed-out'}
                onNavigatePage={handleNavigatePage}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}

        {activePage === 'roadmap-generator' && (
          <SectionErrorBoundary
            sectionTitle="Roadmap Generator"
            resetKey={`${activePage}:${user?.uid ?? 'signed-out'}`}
            onNavigateHome={() => handleNavigatePage('home')}
            onNavigateBack={() => handleNavigatePage('counselling')}
            backLabel="Back to Counselling"
          >
            <Suspense
              fallback={
                <div className="min-h-screen rank-predictor-aurora-silk-bg flex items-center justify-center p-6 text-sm font-medium text-[#334155]">
                  Loading Roadmap Generator...
                </div>
              }
            >
              <RoadmapGeneratorFlow
                onNavigatePage={handleNavigatePage}
              />
            </Suspense>
          </SectionErrorBoundary>
        )}

        {activePage === 'my-account' && (
          <StudentDashboardPage
            key={user?.uid ?? 'signed-out'}
            onNavigatePage={handleNavigatePage}
            onSharedResourceCountChange={setSharedResourceCount}
            scrollToSectionId={pendingAccountSectionId}
            onScrolledToSection={handleClearPendingAccountSection}
          />
        )}

        {activePage === 'admin' && (
          <AdminDashboardPage onNavigatePage={handleNavigatePage} />
        )}
      </main>

      {activePage !== 'admin' && (
        <ContactFooter
          onNavigatePage={handleNavigatePage}
          offsetForSidebar={isLightWorkspacePage || activePage === 'subscription'}
          theme={isLightWorkspacePage || activePage === 'career' ? 'light' : 'dark'}
        />
      )}

      <OtherVideosModal
        isOpen={archiveOpen}
        onClose={() => setArchiveOpen(false)}
      />

      <PopupAdModal
        open={popupAdOpen && activePage !== 'admin'}
        config={popupAdConfig}
        onClose={() => setPopupAdOpen(false)}
        onNavigatePage={handleNavigatePage}
      />

      {/* Auto-dismissing red toast for shared II Resource Board items (visible on mobile & desktop) */}
      {resourceToastVisible && sharedResourceCount > 0 && activePage !== 'admin' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[76px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-sm"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-red-600 text-white border border-red-300/50 px-3.5 py-2.5 shadow-[0_18px_40px_-10px_rgba(220,38,38,0.65)]">
            <button
              type="button"
              onClick={() => {
                setResourceToastVisible(false);
                handleNavigatePage('my-account');
              }}
              className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <FolderKanban className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-xs font-bold">
                  {sharedResourceCount} Resource{sharedResourceCount === 1 ? '' : 's'} Shared With You
                </span>
                <span className="block text-[11px] text-red-50/90 mt-0.5">
                  Tap to open Account → II Resource Board
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setResourceToastVisible(false)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* One-time red popup when admin enables direct website Guidance PDF access */}
      {unreadWebsiteAccessAlert && user && activePage !== 'admin' && !(resourceToastVisible && sharedResourceCount > 0) && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-[76px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-sm"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-red-600 text-white border border-red-300/60 px-3.5 py-2.5 shadow-[0_18px_40px_-10px_rgba(220,38,38,0.68)]">
            <button
              type="button"
              onClick={() => {
                markEventIdsSeen(user.uid, [unreadWebsiteAccessAlert.id]);
                handleNavigatePage('college-decider');
              }}
              className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <FileDown className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-xs font-bold">
                  {unreadWebsiteAccessAlert.title}
                </span>
                <span className="block text-[11px] text-red-50/95 mt-0.5">
                  Tap to open College Decider → My Guidance PDF
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => markEventIdsSeen(user.uid, [unreadWebsiteAccessAlert.id])}
              aria-label="Dismiss guidance PDF notification"
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <AuthModal />
      <AnalyticsConsentBanner />
    </div>
  );
}
