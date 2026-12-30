import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
} from 'lucide-react';
import {
  DEFAULT_HERO_WIDE_CARDS_SETTINGS,
  getHeroWideCardSurfaceThemeMeta,
  type HeroButtonSlotKey,
  type HeroWideCardsSettings,
} from '../services/heroButtonsTheme';

interface HeroWideCardsGridProps {
  layout: 'mobile' | 'desktop';
  settings: HeroWideCardsSettings;
  noticeCount: number;
  showRankPredictor?: boolean;
  interactive?: boolean;
  onOpenCounselling?: () => void;
  onOpenRankPredictor?: () => void;
  onOpenCollegeSpace?: () => void;
  onExploreVideos?: () => void;
  onOpenNoticeBoard?: () => void;
}

const COUNSELLING_HELP_STICKER =
  '/assets/aistudio/Counseling_Guidance_Sticker_Illustration__1__9f1fa9bf.png';
const COLLEGE_SPACE_HALL_STICKER =
  '/assets/aistudio/Neoclassical_University_Hall_Sticker__1__32d368f6.png';
const RANK_PREDICTOR_STICKER =
  '/assets/aistudio/Rank_Predictor_Achievement_Analytics__1__f35e37d8.png';

const MOBILE_SHORT_SUBTITLES: Record<HeroButtonSlotKey, string> = {
  counselling: 'NSICGP & guides',
  rankPredictor: 'Estimate IAT rank',
  collegeSpace: 'Free 10-degree hub',
  videoGuides: 'Strategy & guides',
  noticeBoard: 'IISER admission alerts',
};

function getMobileShortSubtitle(slot: HeroButtonSlotKey, rawDescription: string): string {
  const trimmed = rawDescription.trim();
  if (!trimmed) return '';
  if (trimmed === DEFAULT_HERO_WIDE_CARDS_SETTINGS.cards[slot].description) {
    return MOBILE_SHORT_SUBTITLES[slot];
  }
  return trimmed.split(/\s+/).slice(0, 3).join(' ');
}

export function HeroWideCardsGrid({
  layout,
  settings,
  noticeCount,
  showRankPredictor = true,
  interactive = true,
  onOpenCounselling,
  onOpenRankPredictor,
  onOpenCollegeSpace,
  onExploreVideos,
  onOpenNoticeBoard,
}: HeroWideCardsGridProps) {
  const [counsellingImgError, setCounsellingImgError] = useState(false);
  const [hallImgError, setHallImgError] = useState(false);
  const [rankImgError, setRankImgError] = useState(false);

  const slots: {
    key: HeroButtonSlotKey;
    onClick?: () => void;
    showExternalArrow?: boolean;
    badgeCount?: number;
  }[] = [
    { key: 'counselling', onClick: onOpenCounselling },
    ...(showRankPredictor
      ? [{ key: 'rankPredictor' as HeroButtonSlotKey, onClick: onOpenRankPredictor }]
      : []),
    { key: 'collegeSpace', onClick: onOpenCollegeSpace },
    { key: 'videoGuides', onClick: onExploreVideos },
    {
      key: 'noticeBoard',
      onClick: onOpenNoticeBoard,
      showExternalArrow: true,
      badgeCount: noticeCount,
    },
  ];

  // Desktop horizontal distribution:
  // - 236px..355px (including default 320px): 3 buttons on row 1 + 2 buttons on row 2 (grid-cols-6)
  // - <= 235px: 5 cards in one compact horizontal strip
  // - >= 356px: custom wider auto-fit rows
  // Mobile (< lg): compact 2-column horizontal grid (2 + 2 + 1 Notice Board row) so hero stays tight
  const desktopBento3Plus2 =
    layout === 'desktop' &&
    settings.cardMinWidthPx >= 236 &&
    settings.cardMinWidthPx <= 355;
  const desktopNarrow5Up =
    layout === 'desktop' && settings.cardMinWidthPx < 236;

  const gridClass =
    layout === 'desktop'
      ? desktopBento3Plus2
        ? 'grid grid-cols-6 gap-3.5 w-full items-stretch'
        : desktopNarrow5Up
          ? 'grid grid-cols-5 gap-3 w-full items-stretch'
          : 'grid gap-3.5 w-full items-stretch'
      : 'grid grid-cols-2 gap-2 w-full items-stretch';

  const gridStyle =
    layout === 'desktop' && !desktopBento3Plus2 && !desktopNarrow5Up
      ? {
          gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${settings.cardMinWidthPx}px), 1fr))`,
        }
      : undefined;

  const isMobile = layout === 'mobile';
  const compactVisual = !isMobile && (settings.cardHeightPx < 96 || desktopNarrow5Up);

  return (
    <div className={gridClass} style={gridStyle}>
      {slots.map((slot, idx) => {
        const cardCfg = settings.cards[slot.key];
        const surface = getHeroWideCardSurfaceThemeMeta(cardCfg.surfaceTheme);
        const isNoticeMobileFull =
          isMobile && slot.key === 'noticeBoard' && slots.length === 5;

        let desktopSpanCls = '';
        if (desktopBento3Plus2) {
          if (slots.length === 5) {
            desktopSpanCls = idx < 3 ? 'col-span-2' : 'col-span-3';
          } else {
            desktopSpanCls = 'col-span-3';
          }
        }

        const effectiveHeight = isMobile
          ? Math.max(68, Math.min(Math.round(settings.cardHeightPx * 0.64), 86))
          : settings.cardHeightPx;

        const isRow1StickerCard =
          slot.key === 'counselling' || slot.key === 'rankPredictor';

        const textRightPadCls = isRow1StickerCard
          ? isMobile
            ? ''
            : compactVisual
              ? 'pr-24'
              : 'pr-28 sm:pr-36'
          : slot.key === 'collegeSpace'
            ? isMobile
              ? ''
              : compactVisual
                ? 'pr-16'
                : 'pr-20 sm:pr-24'
            : 'pr-2';

        const mobileDescPadCls = isRow1StickerCard
          ? 'pr-[66px] sm:pr-[78px]'
          : slot.key === 'collegeSpace'
            ? 'pr-[56px] sm:pr-[66px]'
            : slot.key === 'videoGuides'
              ? 'pr-9'
              : 'pr-8';

        const displayDescription = isMobile
          ? getMobileShortSubtitle(slot.key, cardCfg.description)
          : cardCfg.description;

        const isShimmerSurface = Boolean(surface.hasShimmerBorder);
        const buttonElement = (
          <button
            type="button"
            onClick={interactive ? slot.onClick : undefined}
            style={{
              ...surface.style,
              ...(isShimmerSurface
                ? {
                    borderWidth: 0,
                    borderStyle: 'none',
                    borderColor: 'transparent',
                  }
                : null),
              borderRadius: `${settings.borderRadiusPx}px`,
              minHeight: `${effectiveHeight}px`,
            }}
            className={`group relative overflow-hidden w-full h-full flex justify-between text-left transition-all duration-200 select-none ${
              isShimmerSurface ? 'z-10' : ''
            } ${
              isMobile
                ? 'items-start px-3 pt-2.5 pb-2 gap-2'
                : compactVisual
                  ? 'items-center px-4 py-2.5 gap-3'
                  : 'items-center px-5 sm:px-6 py-3.5 sm:py-4 gap-3'
            } ${
              interactive
                ? isShimmerSurface
                  ? 'cursor-pointer hover:brightness-[1.08]'
                  : 'cursor-pointer hover:-translate-y-0.5 hover:brightness-[1.07] active:translate-y-0'
                : 'cursor-default'
            } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              surface.isLightSurface ? 'text-zinc-950' : 'text-white'
            }`}
          >
            {isShimmerSurface && (
              <span aria-hidden="true" className="bento-decider-sheen z-0" />
            )}

            {/* Subtle reddish right-side glow ONLY on Video Guides card */}
            {slot.key === 'videoGuides' && !surface.isLightSurface && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 86% 58%, rgba(244, 63, 94, 0.16), transparent 58%)',
                }}
              />
            )}

            {/* Subtle top-right action indicator */}
            <span
              aria-hidden="true"
              className={`absolute z-10 opacity-55 group-hover:opacity-100 transition-all duration-200 ${
                isMobile ? 'top-2 right-2' : 'top-2.5 right-2.5'
              } ${
                slot.showExternalArrow
                  ? 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5'
                  : 'group-hover:translate-x-0.5'
              } ${
                surface.isLightSurface
                  ? 'text-zinc-800'
                  : 'text-zinc-400 group-hover:text-white'
              }`}
            >
              {slot.showExternalArrow ? (
                <ArrowUpRight className={isMobile ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
              ) : (
                <ArrowRight className={isMobile ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
              )}
            </span>

            {/* Left Text Block: Title + Description + (on Counselling Help) bottom-left FREEMIUM tag */}
            <div className={`relative z-10 min-w-0 flex-1 space-y-1 ${textRightPadCls}`}>
              <span
                className={`font-display font-bold tracking-tight block ${
                  isMobile
                    ? 'text-[13px] sm:text-[14.5px] leading-[1.18] pr-4'
                    : compactVisual
                      ? 'text-[17px] leading-tight truncate'
                      : 'text-[18.5px] sm:text-[20px] lg:text-[21px] leading-tight truncate'
                } ${
                  surface.isLightSurface
                    ? 'text-zinc-950'
                    : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]'
                }`}
              >
                {cardCfg.title}
              </span>

              {displayDescription && (
                <span
                  className={`block ${
                    isMobile
                      ? `text-[10.5px] leading-[1.25] line-clamp-1 ${mobileDescPadCls}`
                      : compactVisual
                        ? 'text-[11.5px] leading-[1.35] line-clamp-2'
                        : 'text-[12px] sm:text-[12.5px] leading-[1.42] line-clamp-2'
                  } ${
                    surface.isLightSurface
                      ? 'text-zinc-800/90 font-medium'
                      : cardCfg.surfaceTheme === 'obsidian-bento'
                        ? 'text-zinc-400'
                        : isShimmerSurface
                          ? 'text-zinc-300'
                          : 'text-zinc-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]'
                  }`}
                >
                  {displayDescription}
                </span>
              )}

              {slot.key === 'counselling' && (
                <div
                  className={`flex flex-wrap items-center gap-1.5 ${
                    isMobile ? 'pt-0.5' : 'pt-1'
                  }`}
                >
                  <span
                    className={`inline-flex items-center rounded-[5px] bg-[#1a38ff] text-white font-mono font-bold uppercase tracking-wider leading-none shadow-[0_2px_10px_rgba(26,56,255,0.45)] ${
                      isMobile
                        ? 'px-1.5 py-0.5 text-[9px]'
                        : 'px-2 py-0.5 text-[10.5px]'
                    }`}
                  >
                    FREEMIUM
                  </span>
                </div>
              )}
            </div>

              {/* Per-Card Right Visuals (strictly scoped per Theme 5 spec):
                  - counselling: counselling guidance sticker anchored cleanly along bottom-right edge (identical row size to rankPredictor)
                  - rankPredictor: achievement/analytics sticker anchored cleanly along bottom-right edge (1.21x scale, right corner untouched)
                  - collegeSpace: university hall sticker emerging from bottom-right corner
                  - videoGuides: single red circular YouTube play button with white triangle
                  - noticeBoard: single simple unboxed notification bell icon */}
              {slot.key === 'counselling' && !counsellingImgError && (
                <img
                  src={COUNSELLING_HELP_STICKER}
                  alt="One-on-one counselling guidance illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setCounsellingImgError(true)}
                  className={`pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
                    isMobile
                      ? 'w-[78px] sm:w-[92px] h-auto -bottom-1.5 -right-3 sm:-right-4'
                      : compactVisual
                        ? 'w-[116px] h-auto -bottom-2 -right-4'
                        : 'w-[154px] sm:w-[178px] h-auto -bottom-3 -right-4 sm:-right-5'
                  }`}
                />
              )}

              {slot.key === 'rankPredictor' && !rankImgError && (
                <img
                  src={RANK_PREDICTOR_STICKER}
                  alt="Rank predictor leaderboard and upward growth sticker"
                  referrerPolicy="no-referrer"
                  onError={() => setRankImgError(true)}
                  className={`pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
                    isMobile
                      ? 'w-[65px] sm:w-[77px] h-auto -bottom-1.5 right-2'
                      : compactVisual
                        ? 'w-[97px] h-auto -bottom-2 right-2.5'
                        : 'w-[128px] sm:w-[148px] h-auto -bottom-2.5 right-3 sm:right-4'
                  }`}
                />
              )}

              {slot.key === 'collegeSpace' && !hallImgError && (
                <img
                  src={COLLEGE_SPACE_HALL_STICKER}
                  alt="Neoclassical university hall illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setHallImgError(true)}
                  className={`pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.03] ${
                    isMobile
                      ? 'w-[56px] sm:w-[64px] h-auto -bottom-2 -right-1.5'
                      : compactVisual
                        ? 'w-[74px] h-auto -bottom-2.5 -right-1.5'
                        : 'w-[96px] sm:w-[112px] h-auto -bottom-3.5 -right-2.5'
                  }`}
                />
              )}

              {slot.key === 'videoGuides' && (
                <span
                  aria-hidden="true"
                  className={`z-10 shrink-0 rounded-full bg-[#ff0033] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(255,0,51,0.38)] transition-transform duration-200 group-hover:scale-105 ${
                    isMobile
                      ? 'absolute bottom-2 right-2.5 w-7 h-7'
                      : compactVisual
                        ? 'relative w-9 h-9 mr-2'
                        : 'relative w-11 h-11 mr-3'
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className={`${isMobile ? 'w-3.5 h-3.5' : 'w-5 h-5'} ml-0.5`}
                    aria-hidden="true"
                  >
                    <path d="M8.5 6.2v11.6c0 .7.8 1.1 1.4.7l9.2-5.8c.6-.4.6-1.2 0-1.6L9.9 5.5c-.6-.4-1.4 0-1.4.7Z" />
                  </svg>
                </span>
              )}

              {slot.key === 'noticeBoard' && (
                <span
                  aria-hidden="true"
                  className={`relative z-10 shrink-0 flex items-center justify-center ${
                    isMobile ? 'self-center mr-1' : 'mr-3'
                  } ${
                    surface.isLightSurface ? 'text-zinc-900' : 'text-white'
                  }`}
                >
                  <Bell
                    className={`transition-transform duration-300 group-hover:rotate-12 ${
                      isMobile
                        ? 'w-4.5 h-4.5'
                        : compactVisual
                          ? 'w-5 h-5'
                          : 'w-6 h-6 sm:w-7 sm:h-7'
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </span>
              )}

              {slot.key === 'noticeBoard' && (slot.badgeCount ?? 0) > 0 && (
                <span className="sr-only"> ({slot.badgeCount} active notices)</span>
              )}
            </button>
        );

        return (
          <div
            key={slot.key}
            className={`relative min-w-0 ${desktopSpanCls} ${
              isNoticeMobileFull ? 'col-span-2' : ''
            }`}
          >
            {isShimmerSurface ? (
              <div
                className="bento-decider-shell h-full"
                style={{
                  borderRadius: `${
                    settings.borderRadiusPx > 0 ? settings.borderRadiusPx + 1 : 0
                  }px`,
                }}
              >
                {buttonElement}
              </div>
            ) : (
              buttonElement
            )}

            {slot.key === 'noticeBoard' && (slot.badgeCount ?? 0) > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-2 -right-1.5 z-20 min-w-[20px] h-[20px] px-1 rounded-full bg-red-500 text-white text-[10.5px] font-bold leading-none tabular-nums flex items-center justify-center shadow-[0_0_0_2px_#09090B,0_2px_8px_rgba(239,68,68,0.7)] pointer-events-none"
              >
                {slot.badgeCount}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
