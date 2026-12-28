import { useEffect, useState, type CSSProperties } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  Gift,
  Lock,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { PageId } from '../data/iatxPortalData';
import {
  getNoticeThemeMeta,
  resolveNoticeAssetUrl,
  type NoticeActionButton,
  type NoticeAudience,
  type NoticeCardRadius,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
} from '../config/noticeControlConfig';
import {
  formatFirestoreDate,
  type NoticeReaction,
  type NoticeRecord,
} from '../services/sparkAdmin';

export function isLargeNotice(notice: Pick<NoticeRecord, 'title' | 'description'>): boolean {
  return notice.description.length > 220 || notice.title.length > 68;
}

export function getNoticeSpanClass(
  notice: Pick<NoticeRecord, 'cardSpan' | 'title' | 'description'>
): string {
  switch (notice.cardSpan) {
    case 'compact':
      return 'col-span-1';
    case 'wide':
      return 'md:col-span-2';
    case 'full':
      return 'md:col-span-2 lg:col-span-3';
    case 'auto':
    default:
      return isLargeNotice(notice) ? 'md:col-span-2' : 'col-span-1';
  }
}

export function getNoticeRadiusPx(radius?: NoticeCardRadius): string {
  switch (radius) {
    case 'sharp':
      return '8px';
    case 'soft':
      return '22px';
    case 'rounded':
    default:
      return '14px';
  }
}

export function formatExpiryCountdown(expiresAt: NoticeRecord['expiresAt']): string {
  if (!expiresAt) return 'Active';
  const expDate = expiresAt.toDate();
  const diffMs = expDate.getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const diffHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (diffHours <= 24) return `${diffHours}h left`;
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Valid until ${expDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} (${diffDays}d)`;
}

function getObjectPositionClass(pos: NoticeImagePosition): string {
  if (pos === 'top') return 'object-top';
  if (pos === 'bottom-right') return 'object-right-bottom';
  return 'object-center';
}

function getStandardImageHeight(size: NoticeImageSize): string {
  if (size === 'sm') return 'h-24 sm:h-28';
  if (size === 'lg') return 'h-48 sm:h-56';
  return 'h-36 sm:h-44';
}

function getBannerImageHeight(size: NoticeImageSize): string {
  if (size === 'sm') return 'h-28 sm:h-32';
  if (size === 'lg') return 'h-52 sm:h-60';
  return 'h-36 sm:h-44';
}

function getSplitImageWidth(size: NoticeImageSize): string {
  if (size === 'sm') return 'sm:w-28 md:w-32';
  if (size === 'lg') return 'sm:w-48 md:w-56';
  return 'sm:w-36 md:w-44';
}

function getStickerSizeClass(size: NoticeImageSize): string {
  if (size === 'sm') return 'w-20 h-20 sm:w-24 sm:h-24';
  if (size === 'lg') return 'w-32 h-32 sm:w-40 sm:h-40';
  return 'w-24 h-24 sm:w-32 sm:h-32';
}

function getButtonVariantClass(variant: NoticeActionButton['variant'], isLight: boolean): string {
  if (isLight) {
    if (variant === 'primary') {
      return 'bg-slate-950 text-white border border-slate-950 hover:bg-slate-800';
    }
    if (variant === 'outline') {
      return 'bg-transparent text-slate-950 border border-slate-900/40 hover:bg-slate-900/10';
    }
    return 'bg-white/75 text-slate-950 border border-slate-900/20 hover:bg-white';
  }

  if (variant === 'primary') {
    return 'bg-white text-zinc-950 border border-white hover:bg-zinc-200';
  }
  if (variant === 'outline') {
    return 'bg-transparent text-white border border-white/30 hover:bg-white/10';
  }
  return 'bg-white/12 text-white border border-white/20 hover:bg-white/20';
}

function AudiencePill({ audience, isLight }: { audience: NoticeAudience; isLight: boolean }) {
  const tone = isLight
    ? 'bg-slate-900/10 border-slate-900/20 text-slate-900'
    : 'bg-black/35 border-white/20 text-zinc-100';

  if (audience === 'subscribers') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] uppercase tracking-[0.06em] ${tone}`}>
        <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
        <span>Subscribers</span>
      </span>
    );
  }
  if (audience === 'signed_in') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] uppercase tracking-[0.06em] ${tone}`}>
        <UserCheck className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
        <span>Signed-In</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[10px] uppercase tracking-[0.06em] ${tone}`}>
      <Users className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
      <span>All Students</span>
    </span>
  );
}

interface NoticeCardProps {
  notice: NoticeRecord;
  onNavigatePage?: (page: PageId) => void;
  activeReaction?: NoticeReaction;
  onReact?: (target: Exclude<NoticeReaction, null>) => void;
  isBusy?: boolean;
  isPreview?: boolean;
  showAudienceBadge?: boolean;
  className?: string;
}

export function NoticeCard({
  notice,
  onNavigatePage,
  activeReaction = null,
  onReact,
  isBusy = false,
  isPreview = false,
  showAudienceBadge = false,
  className = '',
}: NoticeCardProps) {
  const themeMeta = getNoticeThemeMeta(notice.theme);
  const isLight = themeMeta.isLightSurface;
  const assetUrl = resolveNoticeAssetUrl(notice.imageAssetKey);
  const [failedUrl, setFailedUrl] = useState<string>('');

  useEffect(() => {
    if (failedUrl && failedUrl !== assetUrl) {
      setFailedUrl('');
    }
  }, [assetUrl, failedUrl]);

  const showImage = Boolean(assetUrl && failedUrl !== assetUrl);
  const fitClass = (notice.imageFit as NoticeImageFit) === 'cover' ? 'object-cover' : 'object-contain';
  const posClass = getObjectPositionClass(notice.imagePosition);
  const radiusPx = getNoticeRadiusPx(notice.cardRadius);

  const safeLegacyLink = notice.link.startsWith('https://') ? notice.link : '';
  const hasCustomButtons = notice.buttons.length > 0;
  const spanWide = notice.cardSpan === 'wide' || notice.cardSpan === 'full' || (notice.cardSpan === 'auto' && isLargeNotice(notice));

  const cardStyle: CSSProperties = {
    ...(themeMeta.style ?? {}),
    borderRadius: radiusPx,
  };

  const offerBadgeClass = isLight
    ? 'bg-slate-950 text-amber-200 border border-slate-900/30'
    : 'bg-amber-400/20 text-amber-200 border border-amber-300/40';

  const renderActionButtons = () => {
    if (hasCustomButtons) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          {notice.buttons.map((btn, idx) => {
            const btnClass = `inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${getButtonVariantClass(
              btn.variant,
              isLight
            )}`;

            if (btn.targetType === 'external') {
              return (
                <a
                  key={`${btn.label}-${idx}`}
                  href={isPreview ? undefined : btn.target}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={isPreview ? (e) => e.preventDefault() : undefined}
                  className={btnClass}
                >
                  <span>{btn.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              );
            }

            return (
              <button
                key={`${btn.label}-${idx}`}
                type="button"
                onClick={() => {
                  if (!isPreview && onNavigatePage) {
                    onNavigatePage(btn.target as PageId);
                  }
                }}
                className={btnClass}
              >
                <span>{btn.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      );
    }

    if (safeLegacyLink) {
      return (
        <a
          href={isPreview ? undefined : safeLegacyLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={isPreview ? (e) => e.preventDefault() : undefined}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${getButtonVariantClass(
            'secondary',
            isLight
          )}`}
        >
          <span>Open Official Link</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </a>
      );
    }

    return null;
  };

  const reactionBaseClass = isLight
    ? 'bg-slate-900/[0.07] border-slate-900/18 text-slate-900 hover:bg-slate-900/12'
    : 'bg-black/25 border-white/15 text-zinc-200 hover:bg-white/10 hover:text-white';

  const likeActiveClass = isLight
    ? 'bg-emerald-700/18 border-emerald-700/45 text-emerald-950'
    : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100';

  const dislikeActiveClass = isLight
    ? 'bg-rose-700/18 border-rose-700/45 text-rose-950'
    : 'bg-rose-500/20 border-rose-400/45 text-rose-100';

  const textPaddingForSticker =
    showImage && notice.cardLayout === 'sticker-corner'
      ? notice.imageSize === 'lg'
        ? 'pr-24 sm:pr-32 pb-6'
        : notice.imageSize === 'sm'
          ? 'pr-16 sm:pr-20 pb-2'
          : 'pr-20 sm:pr-28 pb-4'
      : '';

  const textContent = (
    <div className={`space-y-3 min-w-0 flex-1 ${textPaddingForSticker}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <span className={themeMeta.metaTextClass}>
          {isPreview ? 'Preview' : `Posted ${formatFirestoreDate(notice.createdAt)}`}
        </span>
        <span className={`inline-flex items-center gap-1 ${themeMeta.metaTextClass}`}>
          <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatExpiryCountdown(notice.expiresAt)}</span>
        </span>
      </div>

      {(showAudienceBadge || (notice.isOffer && notice.offerLabel)) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {notice.isOffer && notice.offerLabel && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${offerBadgeClass}`}
            >
              <Gift className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{notice.offerLabel}</span>
            </span>
          )}
          {showAudienceBadge && <AudiencePill audience={notice.audience} isLight={isLight} />}
        </div>
      )}

      <h2
        className={`font-display font-bold leading-snug tracking-[-0.02em] break-words ${themeMeta.titleTextClass} ${
          spanWide ? 'text-xl sm:text-2xl' : 'text-lg sm:text-[19px]'
        }`}
      >
        {notice.title || 'Untitled Notice'}
      </h2>

      <p
        className={`text-[13.5px] sm:text-sm leading-relaxed whitespace-pre-line break-words ${themeMeta.bodyTextClass}`}
      >
        {notice.description || 'Your notice description appears live here.'}
      </p>
    </div>
  );

  return (
    <article
      style={cardStyle}
      className={`${themeMeta.className} relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-4 transition-all duration-200 ${className}`}
    >
      {/* Top Banner Layout */}
      {showImage && notice.cardLayout === 'banner-top' && (
        <div
          className={`-mx-5 -mt-5 sm:-mx-6 sm:-mt-6 mb-1 overflow-hidden ${getBannerImageHeight(
            notice.imageSize
          )} ${isLight ? 'bg-white/40 border-b border-slate-900/10' : 'bg-black/35 border-b border-white/10'}`}
        >
          <img
            src={assetUrl}
            alt={notice.title || 'Notice visual'}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailedUrl(assetUrl)}
            className={`w-full h-full ${fitClass} ${posClass}`}
          />
        </div>
      )}

      {/* Main Content Area */}
      {showImage && notice.cardLayout === 'split-right' ? (
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 relative z-[1]">
          {textContent}
          <div
            className={`w-full ${getSplitImageWidth(notice.imageSize)} shrink-0 rounded-xl overflow-hidden ${
              notice.imageSize === 'sm'
                ? 'h-28 sm:h-28'
                : notice.imageSize === 'lg'
                  ? 'h-44 sm:h-48'
                  : 'h-36 sm:h-36'
            } ${isLight ? 'bg-white/45 border border-slate-900/12' : 'bg-black/30 border border-white/10'}`}
          >
            <img
              src={assetUrl}
              alt={notice.title || 'Notice visual'}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setFailedUrl(assetUrl)}
              className={`w-full h-full ${fitClass} ${posClass} ${
                notice.imageFit === 'contain' ? 'p-1.5' : ''
              }`}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3.5 relative z-[1]">
          {textContent}
          {showImage && notice.cardLayout === 'standard' && (
            <div
              className={`w-full rounded-xl overflow-hidden ${getStandardImageHeight(
                notice.imageSize
              )} ${isLight ? 'bg-white/45 border border-slate-900/12' : 'bg-black/30 border border-white/10'}`}
            >
              <img
                src={assetUrl}
                alt={notice.title || 'Notice visual'}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setFailedUrl(assetUrl)}
                className={`w-full h-full ${fitClass} ${posClass} ${
                  notice.imageFit === 'contain' ? 'p-2' : ''
                }`}
              />
            </div>
          )}
        </div>
      )}

      {/* Corner Sticker Layout (clipped cleanly within card) */}
      {showImage && notice.cardLayout === 'sticker-corner' && (
        <div
          className={`pointer-events-none select-none absolute bottom-1 right-1 sm:bottom-2 sm:right-2 z-0 ${getStickerSizeClass(
            notice.imageSize
          )}`}
          aria-hidden="true"
        >
          <img
            src={assetUrl}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailedUrl(assetUrl)}
            className={`w-full h-full ${fitClass} ${posClass} opacity-90 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]`}
          />
        </div>
      )}

      {/* Footer: Reactions & Custom Action Buttons */}
      <div
        className={`${themeMeta.dividerClass} pt-3.5 flex flex-wrap items-center justify-between gap-2.5 relative z-[1]`}
      >
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled={isBusy || isPreview}
            aria-pressed={activeReaction === 'like'}
            aria-label={`Like notice: ${notice.title}`}
            onClick={() => onReact?.('like')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
              isPreview ? 'cursor-default' : 'cursor-pointer disabled:opacity-60'
            } ${activeReaction === 'like' ? likeActiveClass : reactionBaseClass}`}
          >
            <ThumbsUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{notice.likesCount}</span>
          </button>

          <button
            type="button"
            disabled={isBusy || isPreview}
            aria-pressed={activeReaction === 'dislike'}
            aria-label={`Dislike notice: ${notice.title}`}
            onClick={() => onReact?.('dislike')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium tabular-nums transition-colors ${
              isPreview ? 'cursor-default' : 'cursor-pointer disabled:opacity-60'
            } ${activeReaction === 'dislike' ? dislikeActiveClass : reactionBaseClass}`}
          >
            <ThumbsDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{notice.dislikesCount}</span>
          </button>
        </div>

        {renderActionButtons()}
      </div>
    </article>
  );
}
