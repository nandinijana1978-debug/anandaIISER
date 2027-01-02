import { useEffect, useState } from 'react';
import { ArrowUpRight, BadgeCheck, Check, LogIn, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import {
  getCachedNavbarConfig,
  NavbarConfig,
  subscribeNavbarConfig,
} from '../services/navbarConfig';
import { isCareerGateActive } from '../services/career';
import { useFirebase } from './FirebaseProvider';
import { IatxLogo } from './Logo';
import type { PageBackgroundThemeId } from '../services/pageBackgroundTheme';

interface NavbarProps {
  activePage: PageId;
  noticeCount: number;
  internshipCount: number;
  sharedResourceCount?: number;
  collegeDeciderAlertCount?: number;
  pageBgTheme?: PageBackgroundThemeId;
  onNavigatePage: (page: PageId) => void;
  onNavigateSection: (sectionId: string) => void;
}

export function Navbar({
  activePage,
  noticeCount,
  internshipCount,
  sharedResourceCount = 0,
  collegeDeciderAlertCount = 0,
  pageBgTheme = 'obsidian-default',
  onNavigatePage,
  onNavigateSection,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [userImgError, setUserImgError] = useState(false);
  const [navbarConfig, setNavbarConfig] = useState<NavbarConfig>(() => getCachedNavbarConfig());
  const { user, authReady, isAdmin, careerCertUnread, authBusy, authError, openAuthModal, signOutUser, clearAuthError } =
    useFirebase();

  useEffect(() => {
    const unsubscribe = subscribeNavbarConfig((nextConfig) => {
      setNavbarConfig(nextConfig);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const next = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      setScrollProgress(next);
      setIsScrolled(scrollTop > 36);
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const getNavShortLabel = (target: PageId, fullLabel: string): string => {
    switch (target) {
      case 'counselling':
        return 'Counselling';
      case 'internship-hunt':
        return 'Internships';
      case 'notice-board':
        return 'Notices';
      default:
        return fullLabel;
    }
  };

  const careerLive = isCareerGateActive(navbarConfig.careerGate);
  const navItems: {
    id: string;
    label: string;
    shortLabel: string;
    isActive: boolean;
    badgeCount?: number;
    onClick: () => void;
  }[] = navbarConfig.items
    .filter((item) => item.targetPage !== 'career' || careerLive)
    .map((item) => ({
      id: item.slotId,
      label: item.label,
      shortLabel: getNavShortLabel(item.targetPage, item.label),
      isActive: activePage === item.targetPage,
      badgeCount:
        item.targetPage === 'internship-hunt'
          ? internshipCount
          : item.targetPage === 'notice-board'
            ? noticeCount
            : item.targetPage === 'college-decider'
              ? collegeDeciderAlertCount
              : undefined,
      onClick: () => onNavigatePage(item.targetPage),
    }));

  const hideMobileChrome = isScrolled && !mobileOpen;
  const isAdminGlass = activePage === 'admin';
  const isFourThemedPage =
    activePage === 'home' ||
    activePage === 'counselling' ||
    activePage === 'notice-board' ||
    activePage === 'subscription';
  const isSopabox = isFourThemedPage && pageBgTheme === 'sopabox';
  const isLight =
    activePage === 'rank-predictor' ||
    activePage === 'college-decider' ||
    activePage === 'career' ||
    (isFourThemedPage && pageBgTheme === 'arctic-zenith-abyss');
  const isCustomPageBg =
    isFourThemedPage &&
    pageBgTheme !== 'obsidian-default' &&
    pageBgTheme !== 'arctic-zenith-abyss' &&
    pageBgTheme !== 'sopabox';

  return (
    <header
      className={`sticky top-0 z-40 overflow-x-clip transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isLight
          ? `md:bg-white/60 md:backdrop-blur-2xl md:backdrop-saturate-150 md:border-b md:border-white/70 md:shadow-[0_8px_32px_-12px_rgba(15,23,42,0.07),inset_0_-1px_0_rgba(255,255,255,0.85)] md:pointer-events-auto ${
              hideMobileChrome
                ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:pointer-events-none'
                : 'max-md:bg-white/70 max-md:backdrop-blur-2xl max-md:border-b max-md:border-white/70 max-md:shadow-[0_6px_20px_-12px_rgba(15,23,42,0.08),inset_0_-1px_0_rgba(255,255,255,0.8)]'
            }`
          : isAdminGlass
            ? `md:bg-[#09090d]/76 md:backdrop-blur-2xl md:backdrop-saturate-140 md:border-b md:border-white/[0.09] md:shadow-[0_12px_36px_-16px_rgba(0,0,0,0.85),inset_0_-1px_0_rgba(255,255,255,0.06)] md:pointer-events-auto ${
                hideMobileChrome
                  ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:backdrop-blur-none max-md:pointer-events-none'
                  : 'max-md:bg-[#09090d]/82 max-md:backdrop-blur-2xl max-md:border-b max-md:border-white/[0.09] max-md:shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]'
              }`
            : isSopabox
              ? `md:bg-[#0b0c10]/78 md:backdrop-blur-2xl md:backdrop-saturate-180 md:border-b md:border-white/[0.12] md:shadow-[0_12px_36px_-14px_rgba(0,0,0,0.85),inset_0_-1px_0_rgba(255,255,255,0.06),inset_0_1px_0_rgba(255,255,255,0.08)] md:pointer-events-auto ${
                  hideMobileChrome
                    ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:backdrop-blur-none max-md:pointer-events-none'
                    : 'max-md:bg-[#0b0c10]/78 max-md:backdrop-blur-2xl max-md:backdrop-saturate-180 max-md:border-b max-md:border-white/[0.11] max-md:shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]'
                }`
            : isCustomPageBg
              ? `md:backdrop-blur-2xl md:backdrop-saturate-150 md:border-b md:border-white/[0.08] md:pointer-events-auto md:bg-black/82 ${
                  hideMobileChrome
                    ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:backdrop-blur-none max-md:pointer-events-none'
                    : 'max-md:bg-black/78 max-md:backdrop-blur-2xl max-md:backdrop-saturate-150 max-md:border-b max-md:border-white/[0.09] max-md:shadow-[inset_0_-1px_0_rgba(255,255,255,0.04)]'
                }`
              : `md:bg-[#09090B]/88 md:backdrop-blur-xl md:border-b md:border-white/[0.08] md:pointer-events-auto ${
                  hideMobileChrome
                    ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:backdrop-blur-none max-md:pointer-events-none'
                    : 'max-md:bg-[#0e0e12]/72 max-md:backdrop-blur-xl max-md:border-b max-md:border-white/[0.1] max-md:shadow-[inset_0_-1px_0_rgba(255,255,255,0.04)]'
                }`
      }`}
    >
      {/* Luminous frosted glass specular wash on light-top pages */}
      {isLight && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            hideMobileChrome ? 'max-md:opacity-0' : 'opacity-100'
          }`}
        >
          {/* Subtle top specular sheen and light reflection over frosted glass */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_90%_at_50%_0%,rgba(255,255,255,0.7),transparent_75%),linear-gradient(180deg,rgba(255,255,255,0.45)_0%,transparent_100%)]" />
        </div>
      )}
      {/* Smoked slate-obsidian ambient sheen strictly on Admin page */}
      {isAdminGlass && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            hideMobileChrome ? 'max-md:opacity-0' : 'opacity-100'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_75%_95%_at_14%_0%,rgba(126,132,174,0.16),transparent_72%),radial-gradient(ellipse_55%_95%_at_86%_0%,rgba(99,102,241,0.07),transparent_74%)]" />
        </div>
      )}
      {/* Refined dark glassmorphic specular wash strictly for SOPABOX theme */}
      {isSopabox && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            hideMobileChrome ? 'max-md:opacity-0' : 'opacity-100'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_100%_at_32%_0%,rgba(255,255,255,0.08),transparent_65%),radial-gradient(ellipse_60%_100%_at_82%_0%,rgba(99,102,241,0.06),transparent_70%),linear-gradient(180deg,rgba(255,255,255,0.035)_0%,transparent_100%)]" />
        </div>
      )}
      <div className="relative z-10 w-full px-4 sm:px-6 lg:px-6 xl:px-10 h-[68px] lg:h-[76px] flex items-center justify-between">
        {/* Zone 1: University-header inspired Brand Lockup (IATX Edge™ + Verified Check + By Anand IISERwallah) */}
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          className={`inline-flex items-center gap-2 xl:gap-3 whitespace-nowrap shrink-0 group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 ${
            isLight ? 'focus-visible:outline-zinc-900' : 'focus-visible:outline-white'
          } rounded-lg transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            hideMobileChrome
              ? 'max-md:-translate-x-8 max-md:opacity-0 max-md:pointer-events-none'
              : 'max-md:translate-x-0 max-md:opacity-100'
          }`}
        >
          <IatxLogo
            size={38}
            glow={!isLight}
            title=""
            className="transition-transform duration-200 group-hover:scale-105 shrink-0"
          />
          <span className="flex flex-col leading-none">
            <span
              className={`inline-flex items-center gap-1.5 font-display text-[16px] sm:text-[17px] xl:text-[18.5px] font-bold tracking-tight ${
                isLight ? 'text-[#0F171E]' : 'text-white'
              }`}
            >
              <span>
                {BRAND_INFO.platformName}
                <sup
                  className={`text-[9.5px] xl:text-[10px] font-semibold ml-0.5 align-super ${
                    isLight ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  {BRAND_INFO.trademark}
                </sup>
              </span>
              <BadgeCheck
                className={`w-4 h-4 xl:w-[17px] xl:h-[17px] shrink-0 ${
                  isLight
                    ? 'text-white fill-[#0F171E]'
                    : isAdminGlass
                      ? 'text-zinc-100 fill-[#252736]'
                      : 'text-white fill-zinc-700/80'
                }`}
                aria-hidden="true"
              />
            </span>
            <span
              className={`mt-0.5 xl:mt-1 font-mono text-[9.5px] sm:text-[10px] xl:text-[11px] font-medium tracking-wide ${
                isLight ? 'text-zinc-500' : isAdminGlass ? 'text-[#8e93a4]' : 'text-zinc-400'
              }`}
            >
              {BRAND_INFO.byline}
            </span>
          </span>
        </button>

        {/* Zone 2: Clean Centered Navigation with responsive font sizes & short labels on compact screens */}
        <nav
          aria-label="Primary navigation"
          className={`hidden lg:flex items-center gap-0.5 xl:gap-1 text-[13px] xl:text-[15px] 2xl:text-[16px] font-medium rounded-full px-1.5 xl:px-2 py-1 border lg:absolute lg:left-1/2 lg:-translate-x-1/2 ${
            isLight
              ? 'text-zinc-700 bg-white/70 backdrop-blur-xl border-white/80 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]'
              : isAdminGlass
                ? 'text-[#a8adbd] bg-[#101118]/72 backdrop-blur-2xl border-white/[0.11] shadow-[0_8px_28px_-10px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)]'
                : isSopabox
                  ? 'text-zinc-200 bg-white/[0.06] backdrop-blur-2xl border-white/[0.12] shadow-[0_8px_24px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.1)]'
                  : 'text-zinc-400 bg-white/[0.03] border-white/[0.08]'
          }`}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative whitespace-nowrap shrink-0 px-2 xl:px-2.5 py-1 xl:py-1.5 rounded-full cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isLight
                  ? `focus-visible:outline-zinc-900 ${
                      item.isActive
                        ? 'bg-[#0F171E] text-white font-semibold shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-950 hover:bg-white/80'
                    }`
                  : isAdminGlass
                    ? `focus-visible:outline-indigo-200 ${
                        item.isActive
                          ? 'bg-[linear-gradient(96deg,rgba(255,255,255,0.09)_0%,rgba(198,202,226,0.18)_100%)] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                          : 'text-[#9ea3b4] hover:text-white hover:bg-white/[0.06]'
                      }`
                    : isSopabox
                      ? `focus-visible:outline-white ${
                          item.isActive
                            ? 'bg-white/[0.16] text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                            : 'text-zinc-300 hover:text-white hover:bg-white/[0.08]'
                        }`
                      : `focus-visible:outline-white ${
                          item.isActive
                            ? 'bg-white/[0.12] text-white font-semibold'
                            : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                        }`
              }`}
            >
              <span className="hidden xl:inline">{item.label}</span>
              <span className="xl:hidden">{item.shortLabel}</span>
              {item.badgeCount !== undefined && item.badgeCount > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 -right-1 z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9px] xl:text-[9.5px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                      isLight
                        ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                        : isAdminGlass
                          ? 'shadow-[0_0_0_1.5px_#09090d,0_2px_6px_rgba(239,68,68,0.55)]'
                          : 'shadow-[0_0_0_1.5px_#09090B,0_2px_6px_rgba(239,68,68,0.55)]'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                  <span className="sr-only"> ({item.badgeCount})</span>
                </>
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Account Sign-In + Mobile/Tablet Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pointer-events-auto">
          {authReady && user ? (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigatePage('my-account')}
                title="Open Student Dashboard (/my-account)"
                className={`relative inline-flex items-center gap-1.5 pl-1.5 pr-2.5 xl:pr-3 py-1 min-h-[38px] xl:min-h-[40px] rounded-full border text-[12px] xl:text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isLight
                    ? 'bg-white/70 backdrop-blur-md border-white/80 text-zinc-800 hover:bg-white shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]'
                    : isAdminGlass
                      ? 'bg-white/[0.06] backdrop-blur-md border-white/[0.12] text-[#eceef4] hover:bg-white/[0.12] hover:text-white'
                      : isSopabox
                        ? 'bg-white/[0.08] backdrop-blur-xl border-white/[0.14] text-zinc-100 hover:bg-white/[0.14] hover:text-white shadow-[0_4px_16px_-6px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {user.photoURL && !userImgError ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setUserImgError(true)}
                    className={`w-6 h-6 xl:w-7 xl:h-7 rounded-full object-cover border shrink-0 ${
                      isLight ? 'border-white/80 shadow-xs' : 'border-white/20'
                    }`}
                  />
                ) : (
                  <span
                    className={`w-6 h-6 xl:w-7 xl:h-7 rounded-full text-white text-[10px] xl:text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      isAdminGlass ? 'bg-[#282a3b]' : 'bg-zinc-700'
                    }`}
                  >
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden md:inline lg:hidden xl:inline">Account</span>
                {sharedResourceCount > 0 ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1.5 -right-1.5 z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                        isLight
                          ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                          : isAdminGlass
                            ? 'shadow-[0_0_0_1.5px_#09090d,0_2px_6px_rgba(239,68,68,0.6)]'
                            : 'shadow-[0_0_0_1.5px_#09090B,0_2px_6px_rgba(239,68,68,0.6)]'
                      }`}
                    >
                      {sharedResourceCount}
                    </span>
                    <span className="sr-only">
                      {' '}({sharedResourceCount} shared resource{sharedResourceCount === 1 ? '' : 's'})
                    </span>
                  </>
                ) : careerCertUnread ? (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1 -right-1 z-10 h-3 w-3 rounded-full bg-red-500 pointer-events-none ${
                        isLight
                          ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.5)]'
                          : 'shadow-[0_0_0_1.5px_#09090B,0_2px_8px_rgba(239,68,68,0.85)]'
                      }`}
                    />
                    <span className="sr-only"> (New Career certificate ready)</span>
                  </>
                ) : null}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigatePage('admin')}
                  className={`inline-flex items-center px-2.5 xl:px-3 py-1 min-h-[38px] xl:min-h-[40px] rounded-full border text-[11.5px] xl:text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isLight
                      ? 'bg-blue-50/80 backdrop-blur-md border-blue-200/80 text-blue-700 hover:bg-blue-100 shadow-sm'
                      : isAdminGlass
                        ? 'bg-indigo-400/15 border-indigo-300/30 text-indigo-200 hover:bg-indigo-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                        : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300 hover:bg-emerald-500/25'
                  }`}
                >
                  Admin
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOutUser()}
                disabled={authBusy}
                aria-label="Sign out"
                title="Sign out"
                className={`inline-flex items-center justify-center w-8 h-8 xl:w-9 xl:h-9 rounded-full border transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
                  isLight
                    ? 'bg-white/70 backdrop-blur-md border-white/80 text-zinc-600 hover:text-zinc-950 hover:bg-white shadow-sm'
                    : isAdminGlass
                      ? 'bg-white/[0.05] border-white/[0.11] text-[#a4a9b8] hover:text-white hover:bg-white/[0.12]'
                      : 'bg-white/[0.04] border-white/[0.12] text-zinc-400 hover:text-white hover:bg-white/[0.1]'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              disabled={authBusy || !authReady}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 xl:py-2 min-h-[38px] xl:min-h-[40px] rounded-full border text-[12.5px] xl:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isLight
                  ? 'bg-white/70 backdrop-blur-md border-white/80 text-zinc-800 hover:bg-white shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)]'
                  : isAdminGlass
                    ? 'bg-white/[0.06] backdrop-blur-md border-white/[0.12] text-[#eceef4] hover:bg-white/[0.12] hover:text-white'
                    : isSopabox
                      ? 'bg-white/[0.08] backdrop-blur-xl border-white/[0.14] text-zinc-100 hover:bg-white/[0.14] hover:text-white shadow-[0_4px_16px_-6px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12] hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          )}

          {/* Mobile & Tablet Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`relative lg:hidden inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 min-h-[38px] sm:min-h-[40px] rounded-full border backdrop-blur-xl transition-all cursor-pointer active:scale-95 ${
              isLight
                ? 'border-white/80 bg-white/75 text-zinc-900 hover:bg-white shadow-[0_4px_16px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]'
                : isAdminGlass
                  ? 'border-white/[0.14] bg-[#101118]/82 text-[#eceef4] hover:text-white hover:border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_10px_24px_-8px_rgba(0,0,0,0.85)]'
                  : isSopabox
                    ? 'border-white/[0.16] bg-[#0c0d12]/78 backdrop-blur-xl text-zinc-100 hover:text-white hover:border-white/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_-8px_rgba(0,0,0,0.85)]'
                    : 'border-white/[0.18] bg-[#141418]/75 text-zinc-100 hover:text-white hover:border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_10px_24px_-8px_rgba(0,0,0,0.85)]'
            }`}
          >
            {mobileOpen ? (
              <>
                <X className="w-4 h-4" />
                <span className="hidden sm:inline text-xs font-semibold">Close</span>
              </>
            ) : (
              <>
                <Menu className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                <span className="hidden sm:inline text-xs font-semibold">Menu</span>
              </>
            )}
            {!mobileOpen && authReady && user && sharedResourceCount > 0 ? (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute -top-1 -right-1 z-10 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[9.5px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                    isLight
                      ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                      : 'shadow-[0_0_0_1.5px_#09090B,0_2px_6px_rgba(239,68,68,0.6)]'
                  }`}
                >
                  {sharedResourceCount}
                </span>
                <span className="sr-only">
                  {' '}({sharedResourceCount} shared resource{sharedResourceCount === 1 ? '' : 's'} in My Account)
                </span>
              </>
            ) : !mobileOpen && authReady && user && careerCertUnread ? (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute -top-0.5 -right-0.5 z-10 h-2.5 w-2.5 rounded-full bg-red-500 pointer-events-none ${
                    isLight
                      ? 'shadow-[0_0_0_1.5px_#ffffff]'
                      : 'shadow-[0_0_0_1.5px_#09090B,0_0_6px_rgba(239,68,68,0.8)]'
                  }`}
                />
                <span className="sr-only"> (New Career certificate ready in My Account)</span>
              </>
            ) : null}
          </button>
        </div>
      </div>

      {/* Dedicated Mobile & Tablet Frosted Glass Dropdown */}
      {mobileOpen && (
        <div
          className={`lg:hidden mx-4 sm:mx-6 md:mx-auto md:max-w-3xl mb-3 rounded-2xl border backdrop-blur-2xl p-3 sm:p-4 pointer-events-auto transition-all ${
            isLight
              ? 'relative z-10 border-white/75 bg-white/85 shadow-[0_20px_48px_-16px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.9)]'
              : isAdminGlass
                ? 'border-white/[0.12] bg-[#0b0b10]/94 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_24px_56px_-16px_rgba(0,0,0,0.92)]'
                : isSopabox
                  ? 'border-white/[0.14] bg-[#0c0d12]/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_24px_56px_-16px_rgba(0,0,0,0.92)]'
                  : 'border-white/[0.14] bg-[#111115]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_24px_56px_-16px_rgba(0,0,0,0.92)]'
          }`}
        >
          <nav aria-label="Mobile and tablet navigation" className="flex flex-col gap-2">
            <div className="flex flex-col md:grid md:grid-cols-2 md:gap-2 gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    item.onClick();
                  }}
                  className={`relative flex items-center justify-between px-4 py-2.5 text-[14px] md:text-[14.5px] font-medium rounded-xl border min-h-[44px] cursor-pointer text-left transition-colors ${
                    isLight
                      ? item.isActive
                        ? 'bg-[#0F171E] border-[#0F171E] text-white shadow-sm'
                        : 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-800 active:bg-zinc-200 hover:bg-zinc-100'
                      : isAdminGlass
                        ? item.isActive
                          ? 'bg-[linear-gradient(96deg,rgba(255,255,255,0.08)_0%,rgba(198,202,226,0.16)_100%)] border-white/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                          : 'bg-white/[0.04] border-white/[0.09] text-[#d5d8e2] active:bg-white/[0.12] hover:bg-white/[0.08]'
                        : isSopabox
                          ? item.isActive
                            ? 'bg-white/[0.16] border-white/30 text-white font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                            : 'bg-white/[0.04] border-white/[0.09] text-zinc-200 active:bg-white/[0.12] hover:bg-white/[0.08]'
                          : item.isActive
                            ? 'bg-white/[0.12] border-white/25 text-white'
                            : 'bg-white/[0.04] border-white/[0.08] text-zinc-200 active:bg-white/12 hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="truncate pr-2">
                    {item.label}
                    {item.badgeCount !== undefined && item.badgeCount > 0 && (
                      <span className="sr-only"> ({item.badgeCount})</span>
                    )}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1.5 -right-1.5 z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                        isLight
                          ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                          : isAdminGlass
                            ? 'shadow-[0_0_0_1.5px_#09090d,0_2px_6px_rgba(239,68,68,0.55)]'
                            : 'shadow-[0_0_0_1.5px_#111115,0_2px_6px_rgba(239,68,68,0.55)]'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={CHANNEL.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="btn-yt-pill inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold min-h-[44px]"
              >
                <span>YouTube</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onNavigatePage('college-space');
                }}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold min-h-[44px] rounded-full border transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#0F171E] text-white border-[#0F171E] hover:bg-black'
                    : isAdminGlass
                      ? 'bg-[#eef0f6] text-[#09090d] border-white/80 hover:bg-white'
                      : 'bg-white text-[#09090B] border-white hover:bg-zinc-200'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    isLight
                      ? 'bg-white text-[#0F171E]'
                      : isAdminGlass
                        ? 'bg-[#252736] text-white'
                        : 'bg-[#1f2937] text-white'
                  }`}
                >
                  <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                </span>
                <span>Free Hub</span>
              </button>
            </div>

            <div className="pt-1">
              {authReady && user ? (
                <div className="space-y-2">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onNavigatePage('admin');
                      }}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold min-h-[44px] rounded-xl border cursor-pointer ${
                        isLight
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : isAdminGlass
                            ? 'bg-indigo-400/15 border-indigo-300/30 text-indigo-200 hover:bg-indigo-400/25'
                            : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Open Admin Panel</span>
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onNavigatePage('my-account');
                      }}
                      className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold min-h-[44px] rounded-xl border cursor-pointer ${
                        isLight
                          ? 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-900 hover:bg-zinc-200'
                          : isAdminGlass
                            ? 'bg-white/[0.07] border-white/[0.12] text-white hover:bg-white/[0.14]'
                            : isSopabox
                              ? 'bg-white/[0.08] border-white/[0.14] text-white hover:bg-white/[0.14]'
                              : 'bg-white/[0.08] border-white/[0.16] text-white hover:bg-white/[0.14]'
                      }`}
                    >
                      <span>My Account</span>
                      {sharedResourceCount > 0 && (
                        <span
                          aria-hidden="true"
                          className={`min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums inline-flex items-center justify-center ${
                            isLight
                              ? 'shadow-[0_0_0_1px_#ffffff]'
                              : isAdminGlass
                                ? 'shadow-[0_0_0_1px_#09090d]'
                                : 'shadow-[0_0_0_1px_#111115]'
                          }`}
                        >
                          {sharedResourceCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        void signOutUser();
                      }}
                      disabled={authBusy}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium min-h-[44px] rounded-xl border cursor-pointer disabled:opacity-50 ${
                        isLight
                          ? 'bg-white border-[#E5E7EB] text-zinc-700 hover:bg-zinc-100'
                          : isAdminGlass
                            ? 'bg-white/[0.04] border-white/[0.11] text-[#a4a9b8] hover:bg-white/[0.1]'
                            : isSopabox
                              ? 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:bg-white/[0.1]'
                              : 'bg-white/[0.04] border-white/[0.12] text-zinc-300 hover:bg-white/[0.1]'
                      }`}
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal('login');
                  }}
                  disabled={authBusy || !authReady}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold min-h-[44px] rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-900 hover:bg-zinc-200'
                      : isAdminGlass
                        ? 'bg-white/[0.07] border-white/[0.12] text-white hover:bg-white/[0.14]'
                        : isSopabox
                          ? 'bg-white/[0.08] border-white/[0.14] text-white hover:bg-white/[0.14]'
                          : 'bg-white/[0.08] border-white/[0.16] text-white hover:bg-white/[0.14]'
                  }`}
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Login / Sign Up</span>
                </button>
              )}
            </div>
          </nav>
        </div>
      )}

      {authError && (
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10 pb-2 pointer-events-auto">
          <div
            role="alert"
            className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border text-xs ${
              isLight
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-red-500/15 border-red-400/30 text-red-200'
            }`}
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss sign-in error"
              className={`cursor-pointer ${
                isLight ? 'text-red-600 hover:text-red-900' : 'text-red-200/80 hover:text-white'
              }`}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Hairline Scroll Progress (hidden on Admin page) */}
      {!isAdminGlass && (
        <div
          aria-hidden="true"
          className={`h-[1.5px] w-full origin-left transition-all duration-150 ease-out ${
            isLight ? 'bg-[#0F171E]/80' : 'bg-white/70'
          } ${hideMobileChrome ? 'max-md:opacity-0' : 'max-md:opacity-100'}`}
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      )}
    </header>
  );
}
