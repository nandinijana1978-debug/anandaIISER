import { useEffect, useState } from 'react';
import { ArrowUpRight, BadgeCheck, Check, LogIn, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { useFirebase } from './FirebaseProvider';
import { IatxLogo } from './Logo';

interface NavbarProps {
  activePage: PageId;
  noticeCount: number;
  internshipCount: number;
  sharedResourceCount?: number;
  onNavigatePage: (page: PageId) => void;
  onNavigateSection: (sectionId: string) => void;
}

export function Navbar({
  activePage,
  noticeCount,
  internshipCount,
  sharedResourceCount = 0,
  onNavigatePage,
  onNavigateSection,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [userImgError, setUserImgError] = useState(false);
  const { user, authReady, isAdmin, authBusy, authError, openAuthModal, signOutUser, clearAuthError } =
    useFirebase();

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

  const navItems: {
    id: string;
    label: string;
    isActive: boolean;
    badgeCount?: number;
    onClick: () => void;
  }[] = [
    {
      id: 'home',
      label: 'Home',
      isActive: activePage === 'home',
      onClick: () => onNavigatePage('home'),
    },
    {
      id: 'counselling',
      label: 'IISER Counselling',
      isActive: activePage === 'counselling',
      onClick: () => onNavigatePage('counselling'),
    },
    {
      id: 'institutes',
      label: 'Institutes',
      isActive: activePage === 'institutes',
      onClick: () => onNavigatePage('institutes'),
    },
    {
      id: 'internship-hunt',
      label: 'Internship Hunt',
      isActive: activePage === 'internship-hunt',
      badgeCount: internshipCount,
      onClick: () => onNavigatePage('internship-hunt'),
    },
    {
      id: 'notice-board',
      label: 'Notice Board',
      isActive: activePage === 'notice-board',
      badgeCount: noticeCount,
      onClick: () => onNavigatePage('notice-board'),
    },
    {
      id: 'college-space',
      label: 'College Space',
      isActive: activePage === 'college-space',
      onClick: () => onNavigatePage('college-space'),
    },
    {
      id: 'subscription',
      label: 'Subscription',
      isActive: activePage === 'subscription',
      onClick: () => onNavigatePage('subscription'),
    },
  ];

  const hideMobileChrome = isScrolled && !mobileOpen;
  const isLight = activePage === 'rank-predictor' || activePage === 'college-decider';

  return (
    <header
      className={`sticky top-0 z-40 overflow-x-clip transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isLight
          ? `md:bg-white md:border-b md:border-[#E5E7EB] md:shadow-[0_8px_28px_-18px_rgba(15,23,42,0.16)] md:pointer-events-auto ${
              hideMobileChrome
                ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:pointer-events-none'
                : 'max-md:bg-white max-md:border-b max-md:border-[#E5E7EB] max-md:shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]'
            }`
          : `md:bg-[#09090B]/88 md:backdrop-blur-xl md:border-b md:border-white/[0.08] md:pointer-events-auto ${
              hideMobileChrome
                ? 'max-md:bg-transparent max-md:border-b max-md:border-transparent max-md:backdrop-blur-none max-md:pointer-events-none'
                : 'max-md:bg-[#0e0e12]/72 max-md:backdrop-blur-xl max-md:border-b max-md:border-white/[0.1] max-md:shadow-[inset_0_-1px_0_rgba(255,255,255,0.04)]'
            }`
      }`}
    >
      {/* Subtle dark corner halftone gradient — strictly scoped to Rank Predictor page */}
      {isLight && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            hideMobileChrome ? 'max-md:opacity-0' : 'opacity-100'
          }`}
        >
          {/* Soft cool-dark corner wash fading cleanly into pure white */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_40%_120%_at_100%_0%,rgba(15,23,42,0.13),transparent_68%),radial-gradient(ellipse_32%_110%_at_0%_100%,rgba(15,23,42,0.08),transparent_66%)]" />
          {/* Right-corner dark halftone dots */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(15,23,42,0.28)_1px,transparent_1.15px)] [background-size:6px_6px] [mask-image:radial-gradient(ellipse_34%_135%_at_100%_0%,#000_0%,rgba(0,0,0,0.45)_42%,transparent_72%)]" />
          {/* Subtle left-corner dark halftone dots */}
          <div className="absolute inset-0 bg-[radial-gradient(rgba(15,23,42,0.2)_1px,transparent_1.15px)] [background-size:6px_6px] [mask-image:radial-gradient(ellipse_26%_125%_at_0%_100%,#000_0%,rgba(0,0,0,0.35)_40%,transparent_70%)]" />
        </div>
      )}
      <div className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10 h-[68px] lg:h-[76px] flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: University-header inspired Brand Lockup (IATX Edge™ + Verified Check + By Anand IISERwallah) */}
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 ${
            isLight ? 'focus-visible:outline-zinc-900' : 'focus-visible:outline-white'
          } rounded-lg transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            hideMobileChrome
              ? 'max-md:-translate-x-8 max-md:opacity-0 max-md:pointer-events-none'
              : 'max-md:translate-x-0 max-md:opacity-100'
          }`}
        >
          <IatxLogo
            size={40}
            glow={!isLight}
            title=""
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <span className="flex flex-col leading-none">
            <span
              className={`inline-flex items-center gap-1.5 font-display text-[17px] sm:text-[18.5px] font-bold tracking-tight ${
                isLight ? 'text-[#0F171E]' : 'text-white'
              }`}
            >
              <span>
                {BRAND_INFO.platformName}
                <sup
                  className={`text-[10px] font-semibold ml-0.5 align-super ${
                    isLight ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  {BRAND_INFO.trademark}
                </sup>
              </span>
              <BadgeCheck
                className={`w-[17px] h-[17px] shrink-0 ${
                  isLight
                    ? 'text-white fill-[#0F171E]'
                    : 'text-white fill-zinc-700/80'
                }`}
                aria-hidden="true"
              />
            </span>
            <span
              className={`mt-1 font-mono text-[10.5px] sm:text-[11px] font-medium tracking-wide ${
                isLight ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              {BRAND_INFO.byline}
            </span>
          </span>
        </button>

        {/* Zone 2: Clean Centered Navigation (mirrors index.html's secondary-nav) */}
        <nav
          aria-label="Primary navigation"
          className={`hidden lg:flex items-center gap-1 text-[13.5px] font-medium rounded-full px-1.5 py-1 border ${
            isLight
              ? 'text-zinc-600 bg-white/92 backdrop-blur-md border-[#E5E7EB] shadow-[0_6px_18px_-10px_rgba(15,23,42,0.1)]'
              : 'text-zinc-400 bg-white/[0.03] border-white/[0.08]'
          }`}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.isActive ? 'page' : undefined}
              className={`relative whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isLight
                  ? `focus-visible:outline-zinc-900 ${
                      item.isActive
                        ? 'bg-[#0F171E] text-white font-semibold'
                        : 'text-zinc-600 hover:text-zinc-950 hover:bg-white'
                    }`
                  : `focus-visible:outline-white ${
                      item.isActive
                        ? 'bg-white/[0.12] text-white font-semibold'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                    }`
              }`}
            >
              {item.label}
              {item.badgeCount !== undefined && item.badgeCount > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 -right-1 z-10 min-w-[16px] h-[16px] px-1 rounded-full bg-red-500 text-white text-[9.5px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                      isLight
                        ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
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

        {/* Zone 3: Account Sign-In + Free Hub Pill + Mobile Trigger */}
        <div className="flex items-center gap-2 shrink-0 pointer-events-auto">
          {authReady && user ? (
            <div className="hidden sm:inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigatePage('my-account')}
                title="Open Student Dashboard (/my-account)"
                className={`relative inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 min-h-[40px] rounded-full border text-[12.5px] font-medium transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-800 hover:bg-zinc-200 hover:text-zinc-950'
                    : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12] hover:text-white'
                }`}
              >
                {user.photoURL && !userImgError ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setUserImgError(true)}
                    className={`w-7 h-7 rounded-full object-cover border shrink-0 ${
                      isLight ? 'border-zinc-300' : 'border-white/20'
                    }`}
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-zinc-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <span>Account</span>
                {sharedResourceCount > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1.5 -right-1.5 z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                        isLight
                          ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                          : 'shadow-[0_0_0_1.5px_#09090B,0_2px_6px_rgba(239,68,68,0.6)]'
                      }`}
                    >
                      {sharedResourceCount}
                    </span>
                    <span className="sr-only">
                      {' '}({sharedResourceCount} shared resource{sharedResourceCount === 1 ? '' : 's'})
                    </span>
                  </>
                )}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigatePage('admin')}
                  className={`inline-flex items-center px-3 py-1 min-h-[40px] rounded-full border text-[12px] font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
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
                className={`inline-flex items-center justify-center w-9 h-9 rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                  isLight
                    ? 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-600 hover:text-zinc-950 hover:bg-zinc-200'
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
              className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-full border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isLight
                  ? 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-800 hover:bg-zinc-200 hover:text-zinc-950'
                  : 'bg-white/[0.06] border-white/[0.14] text-zinc-200 hover:bg-white/[0.12] hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sign in</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigatePage('college-space')}
            className={`group hidden sm:inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full text-[13.5px] font-semibold border hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer whitespace-nowrap ${
              isLight
                ? 'bg-[#0F171E] text-white border-[#0F171E] hover:bg-black shadow-[0_6px_16px_-8px_rgba(15,23,30,0.45)]'
                : 'bg-white text-[#09090B] border-white shadow-[0_6px_20px_-6px_rgba(0,0,0,0.65)] hover:bg-zinc-100'
            }`}
          >
            <span
              className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                isLight
                  ? 'bg-white text-[#0F171E]'
                  : 'bg-[#1f2937] text-white group-hover:bg-emerald-600'
              }`}
            >
              <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
            </span>
            <span>Free Hub</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`relative lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full border backdrop-blur-xl transition-all cursor-pointer active:scale-95 ${
              isLight
                ? 'border-[#DFE3E8] bg-white text-zinc-900 hover:bg-zinc-100 shadow-sm'
                : 'border-white/[0.18] bg-[#141418]/75 text-zinc-100 hover:text-white hover:border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_10px_24px_-8px_rgba(0,0,0,0.85)]'
            }`}
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-5 h-5" />}
            {!mobileOpen && authReady && user && sharedResourceCount > 0 && (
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
            )}
          </button>
        </div>
      </div>

      {/* Dedicated Mobile Frosted Glass Dropdown */}
      {mobileOpen && (
        <div
          className={`lg:hidden mx-4 mb-2.5 rounded-2xl border backdrop-blur-2xl p-3 pointer-events-auto ${
            isLight
              ? 'relative z-10 border-[#E5E7EB] bg-white shadow-[0_20px_48px_-16px_rgba(15,23,42,0.18)]'
              : 'border-white/[0.14] bg-[#111115]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_24px_56px_-16px_rgba(0,0,0,0.92)]'
          }`}
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  item.onClick();
                }}
                className={`relative flex items-center justify-between px-4 py-2.5 text-[14.5px] font-medium rounded-xl border min-h-[44px] cursor-pointer text-left transition-colors ${
                  isLight
                    ? item.isActive
                      ? 'bg-[#0F171E] border-[#0F171E] text-white'
                      : 'bg-[#F4F5F7] border-[#E5E7EB] text-zinc-800 active:bg-zinc-200'
                    : item.isActive
                      ? 'bg-white/[0.12] border-white/25 text-white'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-200 active:bg-white/12'
                }`}
              >
                <span>
                  {item.label}
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="sr-only"> ({item.badgeCount})</span>
                  )}
                </span>
                <ArrowUpRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 -right-1.5 z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none tabular-nums flex items-center justify-center pointer-events-none ${
                      isLight
                        ? 'shadow-[0_0_0_1.5px_#ffffff,0_2px_6px_rgba(239,68,68,0.45)]'
                        : 'shadow-[0_0_0_1.5px_#111115,0_2px_6px_rgba(239,68,68,0.55)]'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            ))}

            <div className="grid grid-cols-2 gap-2 pt-1.5">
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
                    : 'bg-white text-[#09090B] border-white hover:bg-zinc-200'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                    isLight ? 'bg-white text-[#0F171E]' : 'bg-[#1f2937] text-white'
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

      {/* Subtle Hairline Scroll Progress */}
      <div
        aria-hidden="true"
        className={`h-[1.5px] w-full origin-left transition-all duration-150 ease-out ${
          isLight ? 'bg-[#0F171E]/80' : 'bg-white/70'
        } ${hideMobileChrome ? 'max-md:opacity-0' : 'max-md:opacity-100'}`}
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
    </header>
  );
}
