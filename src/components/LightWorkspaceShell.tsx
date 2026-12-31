import { useEffect, useId, useState, type ReactNode } from 'react';
import {
  ExternalLink,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from 'lucide-react';
import { IatxLogo } from './Logo';

export interface WorkspaceNavItem {
  id: string;
  label: string;
  /** Short 1-2 word caption shown beneath collapsed icons on touch devices (and tooltip fallback). */
  shortLabel: string;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  /** Optional accessible explanation when disabled or summarizing state (e.g. "Complete quiz to unlock"). */
  hint?: string;
  /** Real unread alert / count badge (rendered in solid obsidian when > 0). */
  badgeCount?: number;
  /** Optional text status tag paired with muted semantic styling (never hue-only). */
  statusText?: string;
  statusTone?: 'success' | 'warning' | 'neutral' | 'danger';
  /** Optional visual emphasis for special unlocked student tools (respects reduced motion). */
  variant?: 'default' | 'obsidian-spark';
  /** Optional compact red dot indicating an unseen notification on this item. */
  unreadDot?: boolean;
  /** External URL rendered as an anchor opening in a new tab. */
  href?: string;
  /** Existing guarded handler — never pass a raw bypassing stage jump. */
  onClick?: () => void;
  /** Optional indented child shortcuts shown when sidebar is expanded and item is active. */
  children?: {
    id: string;
    label: string;
    active?: boolean;
    disabled?: boolean;
    onClick: () => void;
  }[];
}

export interface WorkspaceNavGroup {
  id: string;
  label: string;
  items: WorkspaceNavItem[];
}

export interface LightWorkspaceShellProps {
  /** Compact page name shown in the mobile single-row header and desktop breadcrumb. */
  pageTitle: string;
  /** Optional desktop breadcrumb trail segments (e.g. ['IATX Edge', 'Rank Predictor', 'Check My Score']). */
  breadcrumbs?: string[];
  /** Primary navigation groups shown inside the desktop left sidebar. */
  primaryGroups: WorkspaceNavGroup[];
  /** Secondary navigation groups shown in BOTH the desktop sidebar and the mobile slide-out drawer. */
  secondaryGroups: WorkspaceNavGroup[];
  /** Visible main section tabs rendered directly on mobile/landscape (< 768px or short height). */
  mobileTabs?: ReactNode;
  /** Optional right-side contextual action rendered on the desktop breadcrumb row only. */
  desktopTopAction?: ReactNode;
  /** Optional compact brand subtitle beneath IATX Edge in the expanded sidebar header. */
  sidebarSubtitle?: string;
  /** Optional compact footer content shown at the bottom of the expanded desktop sidebar. */
  sidebarFooter?: ReactNode;
  /** Optional compact icon/avatar rendered at the bottom of the collapsed desktop rail. */
  sidebarCollapsedFooter?: ReactNode;
  /** Optional quiet footer note inside the mobile drawer (note: IISER non-affiliation stays visible on the page itself too). */
  drawerFooter?: ReactNode;
  /** Automatically collapses the desktop sidebar rail (e.g. during active College Decider quizzes). */
  autoCollapse?: boolean;
  /** Controls max width of the inner workspace content area while keeping comfortable padding. */
  contentMaxWidthClass?: string;
  /** Optional compact vertical spacing preset for quiz modes. */
  compactPadding?: boolean;
  /** Optional subtle status line shown inside the mobile single header area right below title (unboxed text). */
  mobileSubtitle?: ReactNode;
  /** Named background theme preset for the main workspace canvas only (leaves top navbar & sidebar untouched). */
  workspaceTheme?: 'default' | 'rank-predictor-aurora-silk';
  /** Page content. */
  children: ReactNode;
}

const SIDEBAR_STORAGE_KEY = 'iatx_light_sidebar_collapsed';
const DESKTOP_EXPAND_BREAKPOINT = 1280;
const DESKTOP_FIXED_BREAKPOINT = 1024;
const SIDEBAR_SHOW_MIN_WIDTH = 768;
const SIDEBAR_SHOW_MIN_HEIGHT = 500;

const STATUS_TONE_CLASSES: Record<
  NonNullable<WorkspaceNavItem['statusTone']>,
  string
> = {
  success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
  warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  neutral: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]',
  danger: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
};

function readInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth >= DESKTOP_FIXED_BREAKPOINT) return false;
  // Below 1024px (e.g. 768px tablet) start collapsed.
  if (window.innerWidth < DESKTOP_EXPAND_BREAKPOINT) return true;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function isDesktopFixedViewport(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= DESKTOP_FIXED_BREAKPOINT;
}

function canShowSidebar(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.innerWidth >= SIDEBAR_SHOW_MIN_WIDTH &&
    window.innerHeight >= SIDEBAR_SHOW_MIN_HEIGHT
  );
}

function SidebarItemButton({
  item,
  collapsed,
  onAfterAction,
}: {
  item: WorkspaceNavItem;
  collapsed: boolean;
  onAfterAction?: () => void;
}) {
  const Icon = item.icon;
  const isExternal = Boolean(item.href);
  const isInteractive = !item.disabled && (Boolean(item.onClick) || isExternal);
  const [tipPos, setTipPos] = useState<{ top: number; left: number } | null>(null);
  const accessibleLabel = item.hint
    ? `${item.label} — ${item.hint}`
    : item.statusText
      ? `${item.label} (${item.statusText})`
      : item.label;

  const showTip = (el: HTMLElement) => {
    if (!collapsed) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(hover: none), (pointer: coarse)').matches
    ) {
      return;
    }
    const rect = el.getBoundingClientRect();
    setTipPos({ top: rect.top + rect.height / 2, left: rect.right + 10 });
  };
  const hideTip = () => setTipPos(null);

  const isSpark = item.variant === 'obsidian-spark' && !item.disabled;
  const baseClasses = collapsed
    ? `group relative w-full min-h-[48px] min-w-[44px] px-1.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
        isSpark
          ? `nav-obsidian-spark cursor-pointer ${item.active ? 'nav-obsidian-spark-active' : 'hover:brightness-110'}`
          : item.disabled
            ? 'text-[#475569] opacity-65 cursor-not-allowed'
            : item.active
              ? 'bg-white/80 text-[#0F171E] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-white/90 backdrop-blur-md cursor-pointer'
              : 'text-[#334155] hover:bg-white/60 hover:text-[#0F171E] cursor-pointer'
      }`
    : `group relative w-full min-h-[44px] px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
        isSpark
          ? `nav-obsidian-spark cursor-pointer ${item.active ? 'nav-obsidian-spark-active' : 'hover:brightness-110'}`
          : item.disabled
            ? 'text-[#475569] opacity-70 cursor-not-allowed'
            : item.active
              ? 'bg-white/80 text-[#0F171E] shadow-[0_4px_16px_-4px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-white/90 backdrop-blur-md cursor-pointer'
              : 'text-[#334155] hover:bg-white/60 hover:text-[#0F171E] cursor-pointer'
      }`;

  const innerContent = collapsed ? (
    <>
      <span className="relative flex items-center justify-center">
        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
        {item.unreadDot && (
          <span
            aria-label="New update available"
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white"
          />
        )}
        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
          <span
            aria-label={`${item.badgeCount} unread updates`}
            className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0F171E] text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums"
          >
            {item.badgeCount > 9 ? '9+' : item.badgeCount}
          </span>
        )}
      </span>
      {/* Short visible caption under collapsed icons on touch devices */}
      <span className="hidden [@media(hover:none),(pointer:coarse)]:block text-[10.5px] font-semibold leading-[1.15] text-center max-w-full break-words">
        {item.shortLabel}
      </span>
      {/* Fixed-position hover/focus tooltip for pointer devices */}
      {tipPos && (
        <span
          role="tooltip"
          style={{ top: tipPos.top, left: tipPos.left }}
          className="pointer-events-none fixed -translate-y-1/2 z-[70] whitespace-nowrap rounded-lg bg-[#0F171E] px-2.5 py-1.5 text-xs font-semibold text-white shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)]"
        >
          <span>{item.label}</span>
          {item.statusText && (
            <span className="ml-1.5 font-normal text-slate-300">· {item.statusText}</span>
          )}
          {item.hint && (
            <span className="block text-[11px] font-normal text-slate-300 mt-0.5">
              {item.hint}
            </span>
          )}
        </span>
      )}
    </>
  ) : (
    <>
      <span className="relative z-10 flex items-start gap-2.5 min-w-0 flex-1">
        <Icon
          className={`w-[18px] h-[18px] shrink-0 mt-0.5 ${
            isSpark
              ? 'text-blue-200'
              : item.active
                ? 'text-[#0F171E]'
                : item.disabled
                  ? 'text-[#475569]'
                  : 'text-[#334155]'
          }`}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          {/* No truncate: wraps cleanly at 200% text zoom */}
          <span
            className={`block text-[14px] leading-snug break-words ${
              isSpark
                ? 'font-bold text-white'
                : item.active
                  ? 'font-bold text-[#0F171E]'
                  : 'font-semibold'
            }`}
          >
            {item.label}
          </span>
          {item.disabled && item.hint && (
            <span className="block text-[12px] font-normal text-[#475569] leading-snug mt-0.5">
              {item.hint}
            </span>
          )}
        </span>
      </span>

      <span className="relative z-10 flex items-center gap-1.5 shrink-0">
        {isSpark && !item.unreadDot && (
          <span aria-hidden="true" className="nav-spark-dot shrink-0" />
        )}
        {item.unreadDot && (
          <span
            aria-label="New update available"
            className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-white/90 shrink-0"
          />
        )}
        {item.statusText && (
          <span
            className={`px-2 py-0.5 rounded-full border text-[11px] font-bold leading-tight whitespace-nowrap ${
              STATUS_TONE_CLASSES[item.statusTone ?? 'neutral']
            }`}
          >
            {item.statusText}
          </span>
        )}
        {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
          <span
            aria-label={`${item.badgeCount} unread updates`}
            className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#0F171E] text-white text-[11px] font-bold leading-none flex items-center justify-center tabular-nums"
          >
            {item.badgeCount > 99 ? '99+' : item.badgeCount}
          </span>
        )}
        {isExternal && (
          <ExternalLink className="w-3.5 h-3.5 text-[#475569] shrink-0" aria-hidden="true" />
        )}
      </span>
    </>
  );

  return (
    <li>
      {isExternal && !item.disabled ? (
        <a
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          title={accessibleLabel}
          aria-label={accessibleLabel}
          onMouseEnter={(e) => showTip(e.currentTarget)}
          onMouseLeave={hideTip}
          onFocus={(e) => showTip(e.currentTarget)}
          onBlur={hideTip}
          onClick={() => {
            hideTip();
            onAfterAction?.();
          }}
          className={baseClasses}
        >
          {innerContent}
        </a>
      ) : (
        <button
          type="button"
          disabled={!isInteractive}
          aria-disabled={item.disabled || !isInteractive ? true : undefined}
          aria-current={item.active ? 'page' : undefined}
          title={accessibleLabel}
          aria-label={accessibleLabel}
          onMouseEnter={(e) => showTip(e.currentTarget)}
          onMouseLeave={hideTip}
          onFocus={(e) => showTip(e.currentTarget)}
          onBlur={hideTip}
          onClick={() => {
            if (!isInteractive || !item.onClick) return;
            hideTip();
            item.onClick();
            onAfterAction?.();
          }}
          className={baseClasses}
        >
          {innerContent}
        </button>
      )}

      {!collapsed && item.active && item.children && item.children.length > 0 && (
        <ul className="mt-1 ml-7 pl-2.5 border-l border-[#0F171E]/12 space-y-1">
          {item.children.map((child) => (
            <li key={child.id}>
              <button
                type="button"
                disabled={child.disabled}
                aria-disabled={child.disabled ? true : undefined}
                aria-pressed={child.active}
                onClick={() => {
                  if (child.disabled) return;
                  child.onClick();
                  onAfterAction?.();
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[13.5px] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  child.disabled
                    ? 'text-[#475569] opacity-65 cursor-not-allowed'
                    : child.active
                      ? 'bg-[#0F171E] text-white font-semibold cursor-pointer'
                      : 'text-[#334155] hover:bg-white/80 hover:text-[#0F171E] font-medium cursor-pointer'
                }`}
              >
                {child.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Shared mobile-first light frost-mint workspace shell for Rank Predictor & College Decider.
 * UI-only layout chrome: invokes caller-provided guarded handlers exclusively.
 * - Shows left sidebar ONLY when viewport >= 768px wide AND >= 500px tall (so phone landscape keeps full height).
 * - Defaults expanded (248px) at >= 1280px (including 1366x768) and collapsed (78px) below 1280px & during quizzes.
 * - Uses 16px mobile gutters, >= 44px touch targets, safe-area insets, and 200% zoom-safe wrapping.
 */
export function LightWorkspaceShell({
  pageTitle,
  breadcrumbs,
  primaryGroups,
  secondaryGroups,
  mobileTabs,
  desktopTopAction,
  sidebarSubtitle = 'Student Workspace',
  sidebarFooter,
  sidebarCollapsedFooter,
  drawerFooter,
  autoCollapse = false,
  contentMaxWidthClass = 'max-w-[1040px]',
  compactPadding = false,
  mobileSubtitle,
  workspaceTheme = 'rank-predictor-aurora-silk',
  children,
}: LightWorkspaceShellProps) {
  const drawerId = useId();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userCollapsed, setUserCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [showSidebar, setShowSidebar] = useState<boolean>(canShowSidebar);
  const [isDesktopFixed, setIsDesktopFixed] = useState<boolean>(isDesktopFixedViewport);
  const [isBelowXl, setIsBelowXl] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < DESKTOP_EXPAND_BREAKPOINT : false
  );
  const [quizOverrideOpen, setQuizOverrideOpen] = useState(false);
  const [toggleTipPos, setToggleTipPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const onResize = () => {
      setShowSidebar(canShowSidebar());
      const desktopFixed = isDesktopFixedViewport();
      setIsDesktopFixed(desktopFixed);
      const narrow = window.innerWidth < DESKTOP_EXPAND_BREAKPOINT;
      setIsBelowXl((prev) => {
        if (prev !== narrow) {
          if (desktopFixed) {
            setUserCollapsed(false);
          } else if (narrow) {
            setUserCollapsed(true);
          } else {
            try {
              setUserCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1');
            } catch {
              setUserCollapsed(false);
            }
          }
        }
        return narrow;
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    setQuizOverrideOpen(false);
  }, [autoCollapse]);

  const effectiveCollapsed = isDesktopFixed
    ? false
    : autoCollapse
      ? !quizOverrideOpen
      : userCollapsed;

  const handleToggleCollapse = () => {
    setToggleTipPos(null);
    if (autoCollapse) {
      setQuizOverrideOpen((prev) => !prev);
      return;
    }
    setUserCollapsed((prev) => {
      const next = !prev;
      if (!isBelowXl) {
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage quota / private mode
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const allDesktopGroups = [...primaryGroups, ...secondaryGroups];
  const toggleLabel = effectiveCollapsed ? 'Expand sidebar' : 'Collapse sidebar';

  const showToggleTip = (el: HTMLElement) => {
    if (!effectiveCollapsed) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(hover: none), (pointer: coarse)').matches
    ) {
      return;
    }
    const rect = el.getBoundingClientRect();
    setToggleTipPos({ top: rect.top + rect.height / 2, left: rect.right + 10 });
  };

  return (
    <div className="relative min-h-[calc(100dvh-64px)] bg-transparent text-[#0F171E] overflow-x-clip print:min-h-0 print:bg-white">
      {/* Crisp white canvas with luminous peach-blush to periwinkle-lavender gradient rising from the bottom (hidden on print) */}
      {workspaceTheme === 'rank-predictor-aurora-silk' ? (
        <div
          aria-hidden="true"
          className="decider-no-print print:hidden pointer-events-none fixed inset-0 z-0 bg-[#FFFFFF]"
        >
          <div className="rank-predictor-aurora-silk-bg absolute inset-0 overflow-hidden" />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="decider-no-print print:hidden pointer-events-none fixed inset-0 z-0 bg-[#FFFFFF] bg-[radial-gradient(ellipse_62%_56%_at_14%_104%,rgba(252,186,170,0.44),rgba(254,218,208,0.22)_46%,transparent_76%),radial-gradient(ellipse_62%_56%_at_86%_104%,rgba(166,183,252,0.44),rgba(205,214,254,0.22)_46%,transparent_76%),radial-gradient(ellipse_56%_40%_at_50%_102%,rgba(255,232,238,0.34),transparent_72%),linear-gradient(180deg,#FFFFFF_0%,#FFFFFF_52%,rgba(255,248,250,0.72)_100%)]"
        >
          <div className="light-workspace-bottom-grid absolute inset-x-0 bottom-0 h-[52vh] opacity-55" />
        </div>
      )}

      <div className="relative z-10 flex w-full min-h-[calc(100dvh-64px)] print:block print:min-h-0">
        {/* TABLET (768–1023px collapsible rail) / DESKTOP (1024px+ fixed, always expanded, no scrollbar) */}
        {showSidebar && (
          <aside
            aria-label={`${pageTitle} navigation`}
            className={`decider-no-print print:hidden hidden md:flex flex-col shrink-0 bg-[radial-gradient(120%_55%_at_15%_0%,rgba(255,255,255,0.85),transparent_65%),radial-gradient(110%_50%_at_95%_48%,rgba(255,255,255,0.5),transparent_70%),linear-gradient(165deg,rgba(255,255,255,0.72)_0%,rgba(248,250,252,0.55)_48%,rgba(241,245,249,0.6)_100%)] backdrop-blur-2xl backdrop-saturate-150 border-r border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_-1px_0_0_rgba(255,255,255,0.65),8px_0_32px_-12px_rgba(15,23,42,0.08)] transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pl-[env(safe-area-inset-left)] ${
              isDesktopFixed
                ? 'fixed top-16 left-0 bottom-0 z-20 w-[248px]'
                : `sticky top-16 h-[calc(100dvh-64px)] ${
                    effectiveCollapsed ? 'w-[80px]' : 'w-[248px]'
                  }`
            }`}
          >
            {/* Sidebar Header: Tool title only (no duplicate logo or IATX Edge) + tablet-only collapse toggle */}
            <div
              className={`shrink-0 flex items-center border-b border-white/60 bg-white/35 backdrop-blur-md ${
                effectiveCollapsed
                  ? 'justify-center py-3 px-2'
                  : 'justify-between gap-2 px-4 py-3.5'
              }`}
            >
              {!effectiveCollapsed && (
                <p className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#0F171E] leading-snug min-w-0">
                  {sidebarSubtitle}
                </p>
              )}

              {!isDesktopFixed && (
                <button
                  type="button"
                  onClick={handleToggleCollapse}
                  onMouseEnter={(e) => showToggleTip(e.currentTarget)}
                  onMouseLeave={() => setToggleTipPos(null)}
                  onFocus={(e) => showToggleTip(e.currentTarget)}
                  onBlur={() => setToggleTipPos(null)}
                  aria-expanded={!effectiveCollapsed}
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  className="relative inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/75 hover:bg-white border border-white/80 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] text-[#334155] hover:text-[#0F171E] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  {effectiveCollapsed ? (
                    <PanelLeftOpen className="w-[18px] h-[18px]" aria-hidden="true" />
                  ) : (
                    <PanelLeftClose className="w-[18px] h-[18px]" aria-hidden="true" />
                  )}
                  {toggleTipPos && effectiveCollapsed && (
                    <span
                      role="tooltip"
                      style={{ top: toggleTipPos.top, left: toggleTipPos.left }}
                      className="pointer-events-none fixed -translate-y-1/2 z-[70] whitespace-nowrap rounded-lg bg-[#0F171E] px-2.5 py-1.5 text-xs font-semibold text-white shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)]"
                    >
                      Expand sidebar
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Sidebar Navigation Groups — manual scrollbar visually hidden, wheel/trackpad scrolling stays enabled */}
            <nav
              className={`flex-1 overflow-y-auto no-scrollbar py-3.5 space-y-5 ${
                effectiveCollapsed ? 'px-1.5' : 'px-3'
              }`}
            >
              {allDesktopGroups.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  {!effectiveCollapsed ? (
                    <p className="px-3 text-[12px] font-semibold text-[#475569] tracking-wide">
                      {group.label}
                    </p>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="mx-3 h-px bg-[#0F171E]/[0.08] first:hidden"
                    />
                  )}
                  <ul className="space-y-1">
                    {group.items.map((item) => (
                      <SidebarItemButton
                        key={item.id}
                        item={item}
                        collapsed={effectiveCollapsed}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </nav>

            {/* Optional Sidebar Footer */}
            {(sidebarFooter || sidebarCollapsedFooter) && (
              <div
                className={`shrink-0 border-t border-white/60 bg-white/35 backdrop-blur-md ${
                  effectiveCollapsed ? 'p-2 flex justify-center' : 'p-3.5'
                }`}
              >
                {effectiveCollapsed ? sidebarCollapsedFooter : sidebarFooter}
              </div>
            )}
          </aside>
        )}

        {/* MAIN CONTENT COLUMN (reserves 248px left offset when desktop fixed sidebar is active) */}
        <div
          className={`flex-1 min-w-0 flex flex-col print:block print:pl-0 ${
            showSidebar && isDesktopFixed ? 'pl-[248px]' : ''
          }`}
        >
          {/* DESKTOP/TABLET BREADCRUMB ROW (hidden when sidebar is hidden on phone/landscape) */}
          {showSidebar && (
            <div className="decider-no-print print:hidden hidden md:flex items-center justify-between flex-wrap gap-3 px-6 lg:px-8 min-h-[48px] py-2 border-b border-white/60 bg-white/60 backdrop-blur-xl shadow-[0_4px_20px_-10px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]">
              <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-2 min-w-0 text-[13.5px]">
                {(breadcrumbs && breadcrumbs.length > 0 ? breadcrumbs : ['IATX Edge', pageTitle]).map(
                  (crumb, idx, arr) => {
                    const isLast = idx === arr.length - 1;
                    return (
                      <span key={`${crumb}-${idx}`} className="flex items-center gap-2 min-w-0">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-[#475569] shrink-0">
                            /
                          </span>
                        )}
                        <span
                          className={
                            isLast ? 'font-semibold text-[#0F171E]' : 'font-medium text-[#475569]'
                          }
                        >
                          {crumb}
                        </span>
                      </span>
                    );
                  }
                )}
              </nav>

              {desktopTopAction && (
                <div className="flex items-center flex-wrap gap-2 shrink-0">
                  {desktopTopAction}
                </div>
              )}
            </div>
          )}

          {/* MOBILE & SHORT-LANDSCAPE SINGLE COMPACT HEADER ROW + VISIBLE SECTION TABS */}
          <div
            className={`decider-no-print print:hidden ${
              showSidebar ? 'md:hidden' : 'block'
            } pt-2.5 space-y-2.5 pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))]`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 pt-0.5">
                <h1 className="font-display text-[20px] font-bold tracking-[-0.025em] text-[#0F171E] leading-tight">
                  {pageTitle}
                </h1>
                {mobileSubtitle && (
                  <div className="mt-0.5 text-[14px] text-[#334155] leading-snug">
                    {mobileSubtitle}
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-expanded={drawerOpen}
                aria-controls={drawerId}
                aria-label="Open tools and links menu"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#CBD5E1] text-[#0F171E] hover:bg-[#F1F5F9] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {mobileTabs && <div>{mobileTabs}</div>}
          </div>

          {/* MAIN WORKSPACE VIEWPORT (16px consistent mobile side spacing + safe-area insets) */}
          <main
            className={`flex-1 w-full mx-auto ${contentMaxWidthClass} ${
              compactPadding
                ? 'pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] md:px-6 lg:px-7 pt-3 md:pt-4 pb-[max(24px,env(safe-area-inset-bottom))]'
                : 'pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] md:px-6 lg:px-8 pt-3 md:pt-5 pb-[max(56px,calc(24px+env(safe-area-inset-bottom)))] md:pb-20'
            } print:max-w-none print:px-0 print:pt-0 print:pb-0`}
          >
            {children}
          </main>
        </div>
      </div>

      {/* MOBILE & LANDSCAPE SLIDE-OUT DRAWER (STRICTLY SECONDARY LINKS) */}
      {drawerOpen && (
        <div
          id={drawerId}
          role="dialog"
          aria-modal="true"
          aria-label="Secondary tools and links"
          className={`decider-no-print print:hidden ${
            showSidebar ? 'md:hidden' : 'flex'
          } fixed inset-0 z-50 flex`}
        >
          <button
            type="button"
            aria-label="Close links menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-[#0F171E]/45 backdrop-blur-[2px] cursor-pointer"
          />

          <div className="relative z-10 w-[min(320px,86vw)] h-full bg-white/80 backdrop-blur-2xl border-r border-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_24px_56px_-12px_rgba(15,23,42,0.2)] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
            <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-white/70 bg-white/40 backdrop-blur-md">
              <div className="flex items-center gap-2.5 min-w-0">
                <IatxLogo size={28} title="IATX Edge" />
                <div className="min-w-0 leading-tight">
                  <span className="font-display text-[15px] font-bold text-[#0F171E] block">
                    IATX Edge
                  </span>
                  <span className="text-[12.5px] font-medium text-[#475569] block">
                    Tools &amp; Links
                  </span>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close links menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-[#CBD5E1] text-[#0F171E] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {secondaryGroups.map((group) => (
                <div key={group.id} className="space-y-1.5">
                  <p className="px-3 text-[12px] font-semibold text-[#475569] tracking-wide">
                    {group.label}
                  </p>
                  <ul className="space-y-1">
                    {group.items.map((item) => (
                      <SidebarItemButton
                        key={item.id}
                        item={item}
                        collapsed={false}
                        onAfterAction={() => setDrawerOpen(false)}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </nav>

            {drawerFooter && (
              <div className="shrink-0 p-4 border-t border-white/70 bg-white/60 backdrop-blur-md">
                {drawerFooter}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
