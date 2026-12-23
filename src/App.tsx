/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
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
import { SearchSeoSection } from './components/SearchSeoSection';
import { SubscriptionPage } from './components/SubscriptionPage';
import { TopVideosSection } from './components/TopVideosSection';
import { PillarId } from './data/channelData';
import { PageId } from './data/iatxPortalData';
import { AnalyticsConsentBanner } from './components/AnalyticsConsentBanner';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { AuthModal } from './components/AuthModal';
import { NoticeBoardPage } from './components/NoticeBoardPage';
import { StudentDashboardPage } from './components/StudentDashboardPage';
import { trackEvent } from './services/analytics';
import { loadPublicInternships } from './services/internships';
import { loadActiveNotices } from './services/sparkAdmin';
import { THEME_CLASSES } from './theme/cardTheme';

function readPageFromHash(): PageId {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/admin' || path.endsWith('/admin')) return 'admin';
  if (path === '/my-account' || path.endsWith('/my-account')) return 'my-account';
  if (path === '/notice-board' || path.endsWith('/notice-board')) return 'notice-board';
  if (path === '/internship-hunt' || path.endsWith('/internship-hunt')) return 'internship-hunt';
  if (path === '/counselling' || path.endsWith('/counselling')) return 'counselling';
  if (path === '/institutes' || path.endsWith('/institutes')) return 'institutes';
  if (path === '/subscription' || path.endsWith('/subscription')) return 'subscription';
  if (path === '/college-space' || path.endsWith('/college-space')) return 'college-space';

  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'admin') return 'admin';
  if (hash === 'my-account' || hash === 'account') return 'my-account';
  if (hash === 'notice-board' || hash === 'notices') return 'notice-board';
  if (hash === 'internship-hunt' || hash === 'internships') return 'internship-hunt';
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
  return 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => readPageFromHash());
  const [videoFilter, setVideoFilter] = useState<PillarId>('all');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [noticeCount, setNoticeCount] = useState(0);
  const [internshipCount, setInternshipCount] = useState(0);
  const prevPageRef = useRef<PageId>(activePage);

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

    return () => {
      cancelled = true;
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

    return () => {
      cancelled = true;
    };
  }, [activePage]);

  useEffect(() => {
    const onRouteChange = () => {
      setActivePage(readPageFromHash());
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

  const handleNavigatePage = useCallback((page: PageId) => {
    setArchiveOpen(false);
    setActivePage(page);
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
      if (isSubpathHost) {
        window.history.pushState(null, '', `${window.location.pathname}#${page}`);
      } else {
        const nextPath = `/${page}`;
        if (window.location.pathname !== nextPath) {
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  return (
    <div className={`min-h-screen flex flex-col ${THEME_CLASSES.pageBg} text-[#FAFAFA]`}>
      <Navbar
        activePage={activePage}
        noticeCount={noticeCount}
        internshipCount={internshipCount}
        onNavigatePage={handleNavigatePage}
        onNavigateSection={handleJumpToSection}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <>
            <HeroSection
              noticeCount={noticeCount}
              internshipCount={internshipCount}
              onOpenCounselling={() => handleNavigatePage('counselling')}
              onOpenCollegeSpace={() => handleNavigatePage('college-space')}
              onOpenInternshipHunt={() => handleNavigatePage('internship-hunt')}
              onExploreVideos={() => handleJumpToSection('videos')}
              onOpenNoticeBoard={() => handleNavigatePage('notice-board')}
              onOpenOtherVideos={() => setArchiveOpen(true)}
            />
            <ProductsSection onNavigatePage={handleNavigatePage} />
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

        {activePage === 'notice-board' && (
          <NoticeBoardPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'subscription' && (
          <SubscriptionPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'college-space' && (
          <CollegeSpacePage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'my-account' && (
          <StudentDashboardPage onNavigatePage={handleNavigatePage} />
        )}

        {activePage === 'admin' && (
          <AdminDashboardPage onNavigatePage={handleNavigatePage} />
        )}
      </main>

      <ContactFooter onNavigatePage={handleNavigatePage} />

      <OtherVideosModal
        isOpen={archiveOpen}
        onClose={() => setArchiveOpen(false)}
      />

      <AuthModal />
      <AnalyticsConsentBanner />
    </div>
  );
}
