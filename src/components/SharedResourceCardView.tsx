import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  ExternalLink,
  FileText,
  HardDrive,
  Link2,
  Plus,
} from 'lucide-react';
import {
  getNoticeThemeMeta,
  resolveNoticeAssetUrl,
  type NoticeCardLayout,
  type NoticeCardRadius,
  type NoticeCardSpan,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
  type NoticeTheme,
} from '../config/noticeControlConfig';
import type { PageId } from '../data/iatxPortalData';
import {
  isValidResourceCardTarget,
  type ResourceCardButton,
  type ResourceCardDesign,
  type ResourceCardTheme,
} from '../services/sharedResourceCards';
import { getNoticeRadiusPx } from './NoticeCard';

export interface SharedResourceCardViewProps {
  title: string;
  description: string;
  design: ResourceCardDesign;
  theme: ResourceCardTheme;
  buttons: ResourceCardButton[];
  badgeLabel?: string;
  expiresAt?: { toDate: () => Date } | Date | null;
  cardSpan?: NoticeCardSpan;
  cardRadius?: NoticeCardRadius;
  cardLayout?: NoticeCardLayout;
  imageAssetKey?: string;
  imageFit?: NoticeImageFit;
  imageSize?: NoticeImageSize;
  imagePosition?: NoticeImagePosition;
  metaLabel?: string;
  onNavigatePage?: (page: PageId) => void;
  /** Preview mode keeps tabs/radio selectors interactive while disabling navigation */
  preview?: boolean;
  className?: string;
}

export function getResourceCardSpanClass(span?: NoticeCardSpan): string {
  switch (span) {
    case 'wide':
      return 'md:col-span-2';
    case 'full':
      return 'md:col-span-2 xl:col-span-3';
    case 'compact':
    case 'auto':
    default:
      return 'col-span-1';
  }
}

function formatResourceExpiry(expiresAt?: SharedResourceCardViewProps['expiresAt']): string | null {
  if (!expiresAt) return null;
  const expDate =
    expiresAt instanceof Date
      ? expiresAt
      : typeof expiresAt.toDate === 'function'
        ? expiresAt.toDate()
        : null;
  if (!expDate || Number.isNaN(expDate.getTime())) return null;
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

function CardLinkAction({
  button,
  preview,
  onNavigatePage,
  className,
  children,
}: {
  button: ResourceCardButton;
  preview?: boolean;
  onNavigatePage?: (page: PageId) => void;
  className: string;
  children: ReactNode;
}) {
  const isInternal = button.targetType === 'internal';
  const validTarget = isValidResourceCardTarget(button.url, isInternal ? 'internal' : 'external');

  if (preview || !validTarget) {
    return (
      <span
        className={`${className} ${!validTarget && !preview ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {children}
      </span>
    );
  }

  if (isInternal) {
    return (
      <button
        type="button"
        onClick={() => onNavigatePage?.(button.url as PageId)}
        className={className}
      >
        {children}
      </button>
    );
  }

  return (
    <a
      href={button.url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}

/** Crisp shaded metallic crown emblem matching the top-left reference card */
function ChromeCrownIcon({ isLight }: { isLight: boolean }) {
  const stroke = isLight ? '#3F3F46' : '#E4E4E7';
  const id = isLight ? 'crown-grad-light' : 'crown-grad-dark';
  return (
    <svg
      width="68"
      height="50"
      viewBox="0 0 68 50"
      fill="none"
      aria-hidden="true"
      className="mx-auto block shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.16)]"
    >
      <defs>
        <linearGradient id={id} x1="6" y1="6" x2="60" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#F4F4F5'} />
          <stop offset="38%" stopColor={isLight ? '#E4E4E7' : '#D4D4D8'} />
          <stop offset="72%" stopColor={isLight ? '#A1A1AA' : '#71717A'} />
          <stop offset="100%" stopColor={isLight ? '#F4F4F5' : '#A1A1AA'} />
        </linearGradient>
      </defs>
      <path
        d="M12.5 39.5L7.5 17L24 25L36.5 6.5L47 24L63 16.5L56.5 39.5L53 43.5H15.5L12.5 39.5Z"
        fill={isLight ? '#B4B4BC' : '#3F3F46'}
        stroke={stroke}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M10 38L5 15L22.5 23.5L34 4.5L45.5 23.5L63 15L58 38C57.6 39.7 56.1 40.8 54.4 40.8H13.6C11.9 40.8 10.4 39.7 10 38Z"
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 35.2H55.5"
        stroke={isLight ? '#71717A' : '#52525B'}
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

/** Crisp shaded metallic starburst/clover emblem matching the bottom-right reference card */
function ChromeStarburstIcon({ isLight }: { isLight: boolean }) {
  const stroke = isLight ? '#3F3F46' : '#E4E4E7';
  const id = isLight ? 'star-grad-light' : 'star-grad-dark';
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="block shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]"
    >
      <defs>
        <linearGradient id={id} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isLight ? '#FFFFFF' : '#F4F4F5'} />
          <stop offset="45%" stopColor={isLight ? '#E4E4E7' : '#D4D4D8'} />
          <stop offset="85%" stopColor={isLight ? '#A1A1AA' : '#71717A'} />
          <stop offset="100%" stopColor={isLight ? '#F4F4F5' : '#A1A1AA'} />
        </linearGradient>
      </defs>
      <path
        d="M25.5 7.5C27.5 4.2 32.5 5.4 32.7 9.2L32.9 13.8L37.2 12.1C40.7 10.7 44 14.5 42 17.8L39.6 21.7L43.5 24C46.8 25.9 45.6 31 41.8 31.3L37.3 31.6L39 35.8C40.4 39.3 36.6 42.6 33.3 40.6L29.4 38.2L27.1 42.1C25.2 45.4 20.1 44.2 19.8 40.4L19.5 35.9L15.3 37.6C11.8 39 8.5 35.2 10.5 31.9L12.9 28L9 25.7C5.7 23.8 6.9 18.7 10.7 18.4L15.2 18.1L13.5 13.9C12.1 10.4 15.9 7.1 19.2 9.1L23.1 11.5L25.5 7.5Z"
        fill={isLight ? '#B4B4BC' : '#3F3F46'}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 5.5C25.5 2.2 30.5 3.4 30.7 7.2L30.9 11.8L35.2 10.1C38.7 8.7 42 12.5 40 15.8L37.6 19.7L41.5 22C44.8 23.9 43.6 29 39.8 29.3L35.3 29.6L37 33.8C38.4 37.3 34.6 40.6 31.3 38.6L27.4 36.2L25.1 40.1C23.2 43.4 18.1 42.2 17.8 38.4L17.5 33.9L13.3 35.6C9.8 37 6.5 33.2 8.5 29.9L10.9 26L7 23.7C3.7 21.8 4.9 16.7 8.7 16.4L13.2 16.1L11.5 11.9C10.1 8.4 13.9 5.1 17.2 7.1L21.1 9.5L23.5 5.5Z"
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getTargetCaption(btn: ResourceCardButton): string {
  if (btn.targetType === 'internal') {
    return `Portal Page · /${btn.url}`;
  }
  try {
    return new URL(btn.url).hostname.replace(/^www\./, '');
  } catch {
    return 'HTTPS Link';
  }
}

function getObjectPositionClass(pos: NoticeImagePosition): string {
  if (pos === 'top') return 'object-top';
  if (pos === 'bottom-right') return 'object-right-bottom';
  return 'object-center';
}

function getStandardImgHeight(size: NoticeImageSize): string {
  if (size === 'sm') return 'h-24 sm:h-28';
  if (size === 'lg') return 'h-48 sm:h-56';
  return 'h-32 sm:h-40';
}

function getBannerImgHeight(size: NoticeImageSize): string {
  if (size === 'sm') return 'h-24 sm:h-28';
  if (size === 'lg') return 'h-48 sm:h-56';
  return 'h-32 sm:h-40';
}

function getSplitImgWidth(size: NoticeImageSize): string {
  if (size === 'sm') return 'sm:w-24 md:w-28';
  if (size === 'lg') return 'sm:w-44 md:w-52';
  return 'sm:w-32 md:w-36';
}

function getStickerSize(size: NoticeImageSize): string {
  if (size === 'sm') return 'w-16 h-16 sm:w-20 sm:h-20';
  if (size === 'lg') return 'w-28 h-28 sm:w-36 sm:h-36';
  return 'w-24 h-24 sm:w-28 sm:h-28';
}

function ButtonActionIcon({ button, fallback }: { button: ResourceCardButton; fallback?: 'link' }) {
  if (button.targetType === 'internal') {
    return <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (fallback === 'link') {
    return <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  return <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
}

export function SharedResourceCardView({
  title,
  description,
  design,
  theme,
  buttons,
  badgeLabel,
  expiresAt,
  cardRadius = 'rounded',
  cardLayout = 'standard',
  imageAssetKey = '',
  imageFit = 'contain',
  imageSize = 'md',
  imagePosition = 'center',
  metaLabel,
  onNavigatePage,
  preview = false,
  className = '',
}: SharedResourceCardViewProps) {
  const isClassicWhite = theme === 'white';
  const isClassicDark = theme === 'dark';
  const noticeThemeMeta =
    !isClassicWhite && !isClassicDark ? getNoticeThemeMeta(theme as NoticeTheme) : null;
  const isLight = isClassicWhite || Boolean(noticeThemeMeta?.isLightSurface);
  const isFrostSky = theme === 'frost-sky';

  const safeTitle = title.trim() || 'Untitled Resource Card';
  const safeDesc =
    description.trim() ||
    (preview ? 'Write a short explanation telling students what this card and its links provide.' : '');
  const safeButtons: ResourceCardButton[] =
    buttons.length > 0
      ? buttons.slice(0, 3)
      : [{ id: 'fallback', label: 'Open Resource', note: '', url: '', targetType: 'external' }];

  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeIdx = Math.min(selectedIdx, safeButtons.length - 1);
  const activeButton = safeButtons[activeIdx];

  const assetUrl = resolveNoticeAssetUrl(imageAssetKey);
  const [failedUrl, setFailedUrl] = useState('');
  useEffect(() => {
    if (failedUrl && failedUrl !== assetUrl) setFailedUrl('');
  }, [assetUrl, failedUrl]);

  const showImage = Boolean(assetUrl && failedUrl !== assetUrl);
  const fitClass = imageFit === 'cover' ? 'object-cover' : 'object-contain';
  const posClass = getObjectPositionClass(imagePosition);
  const radiusPx = getNoticeRadiusPx(cardRadius);
  const expiryText = formatResourceExpiry(expiresAt);
  const customBadge = (badgeLabel ?? '').trim();

  // Compute theme surface & inline style (radius always overrides unlayered halftone border-radius)
  let shellClass = '';
  let shellStyle: CSSProperties = { borderRadius: radiusPx };

  if (isClassicWhite) {
    shellClass =
      'bg-white border border-[#E4E4E7] text-[#0A0A0B] shadow-[0_12px_32px_-20px_rgba(15,23,42,0.22)]';
  } else if (isClassicDark) {
    shellClass =
      design === 'toggle'
        ? 'bg-[linear-gradient(180deg,#27272A_0%,#0A0A0B_62%)] border border-white/[0.14] text-white shadow-[0_18px_44px_-20px_rgba(0,0,0,0.9)]'
        : 'bg-[#121215] border border-white/[0.12] text-white shadow-[0_16px_40px_-20px_rgba(0,0,0,0.85)]';
  } else if (noticeThemeMeta) {
    shellClass = `${noticeThemeMeta.className} ${isLight ? 'text-slate-950' : 'text-white'}`;
    shellStyle = { ...(noticeThemeMeta.style ?? {}), borderRadius: radiusPx };
  }

  const titleColor = isLight ? 'text-[#0A0A0B]' : 'text-white';
  const bodyColor = isFrostSky
    ? 'text-slate-900/90'
    : isLight
      ? 'text-[#71717A]'
      : 'text-zinc-300/90';
  const mutedColor = isFrostSky
    ? 'text-slate-800'
    : isLight
      ? 'text-[#52525B]'
      : 'text-zinc-400';
  const dividerColor = isLight ? 'border-slate-900/15' : 'border-white/[0.12]';

  const badgeClass = isLight
    ? 'bg-[#0A0A0B] text-white'
    : 'bg-white text-[#0A0A0B]';

  const pinkButtonClass =
    'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-[#F59BF8] hover:bg-[#EE84F2] text-[#0A0A0B] text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer';

  const solidContrastButtonClass = isLight
    ? 'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-[#0A0A0B] hover:bg-zinc-800 text-white text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer'
    : 'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-white hover:bg-zinc-200 text-[#0A0A0B] text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer';

  const secondaryRowBtnClass = isLight
    ? 'w-full inline-flex items-center justify-center gap-1.5 px-3.5 h-[38px] rounded-[9px] bg-white/75 hover:bg-white border border-slate-900/15 text-[#0A0A0B] text-xs font-semibold transition-colors cursor-pointer'
    : 'w-full inline-flex items-center justify-center gap-1.5 px-3.5 h-[38px] rounded-[9px] bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-zinc-100 text-xs font-semibold transition-colors cursor-pointer';

  const expiryRow = expiryText ? (
    <div className={`inline-flex items-center gap-1 font-mono text-[10.5px] ${mutedColor}`}>
      <CalendarClock className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{expiryText}</span>
    </div>
  ) : null;

  const stickerPadClass =
    showImage && cardLayout === 'sticker-corner'
      ? imageSize === 'lg'
        ? 'pr-24 sm:pr-32'
        : imageSize === 'sm'
          ? 'pr-16 sm:pr-20'
          : 'pr-20 sm:pr-24'
      : '';

  const renderBannerImage = () => {
    if (!showImage || cardLayout !== 'banner-top') return null;
    return (
      <div
        className={`-mx-5 -mt-5 sm:-mx-6 sm:-mt-6 mb-1 overflow-hidden ${getBannerImgHeight(
          imageSize
        )} ${isLight ? 'bg-white/40 border-b border-slate-900/10' : 'bg-black/30 border-b border-white/10'}`}
      >
        <img
          src={assetUrl}
          alt={safeTitle}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(assetUrl)}
          className={`w-full h-full ${fitClass} ${posClass}`}
        />
      </div>
    );
  };

  const renderStandardImage = () => {
    if (!showImage || cardLayout !== 'standard') return null;
    return (
      <div
        className={`w-full rounded-xl overflow-hidden ${getStandardImgHeight(
          imageSize
        )} ${isLight ? 'bg-white/45 border border-slate-900/12' : 'bg-black/25 border border-white/10'}`}
      >
        <img
          src={assetUrl}
          alt={safeTitle}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(assetUrl)}
          className={`w-full h-full ${fitClass} ${posClass} ${
            imageFit === 'contain' ? 'p-1.5' : ''
          }`}
        />
      </div>
    );
  };

  const renderSplitImage = () => {
    if (!showImage || cardLayout !== 'split-right') return null;
    return (
      <div
        className={`w-full ${getSplitImgWidth(imageSize)} shrink-0 rounded-xl overflow-hidden ${
          imageSize === 'sm' ? 'h-24 sm:h-24' : imageSize === 'lg' ? 'h-40 sm:h-44' : 'h-32 sm:h-32'
        } ${isLight ? 'bg-white/45 border border-slate-900/12' : 'bg-black/25 border border-white/10'}`}
      >
        <img
          src={assetUrl}
          alt={safeTitle}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(assetUrl)}
          className={`w-full h-full ${fitClass} ${posClass} ${
            imageFit === 'contain' ? 'p-1.5' : ''
          }`}
        />
      </div>
    );
  };

  const renderStickerCorner = () => {
    if (!showImage || cardLayout !== 'sticker-corner') return null;
    return (
      <div
        className={`pointer-events-none select-none absolute bottom-1 right-1 sm:bottom-2 sm:right-2 z-0 ${getStickerSize(
          imageSize
        )}`}
        aria-hidden="true"
      >
        <img
          src={assetUrl}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(assetUrl)}
          className={`w-full h-full ${fitClass} ${posClass} opacity-90 drop-shadow-[0_10px_18px_rgba(0,0,0,0.38)]`}
        />
      </div>
    );
  };

  const wrapMainWithLayout = (inner: ReactNode) => {
    if (showImage && cardLayout === 'split-right') {
      return (
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 relative z-[1]">
          <div className="flex-1 min-w-0">{inner}</div>
          {renderSplitImage()}
        </div>
      );
    }
    return (
      <div className={`space-y-3.5 relative z-[1] ${stickerPadClass}`}>
        {inner}
        {renderStandardImage()}
      </div>
    );
  };

  // DESIGN 1 (`banner` ID): Crown Spotlight
  if (design === 'banner') {
    return (
      <article
        style={shellStyle}
        className={`w-full relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-5 ${shellClass} ${className}`}
      >
        {renderBannerImage()}
        {renderStickerCorner()}

        {wrapMainWithLayout(
          <div className="space-y-3.5 text-center">
            {!showImage && (
              <div className="pt-1 pb-0.5">
                <ChromeCrownIcon isLight={isLight} />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none ${badgeClass}`}
              >
                {customBadge || metaLabel || 'SHARED RESOURCE'}
              </span>
              {expiryRow}
            </div>

            <h3
              className={`font-display text-[21px] sm:text-[23px] font-semibold tracking-[-0.025em] leading-[1.2] break-words ${titleColor}`}
            >
              {safeTitle}
            </h3>

            {safeDesc && (
              <p
                className={`text-[12.5px] sm:text-[13px] leading-[1.55] max-w-[94%] mx-auto break-words ${bodyColor}`}
              >
                {safeDesc}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2 relative z-[1]">
          {safeButtons.map((btn, idx) => {
            const label = btn.label.trim() || `Open Link ${idx + 1}`;
            return (
              <div key={btn.id || idx} className="space-y-1">
                <CardLinkAction
                  button={btn}
                  preview={preview}
                  onNavigatePage={onNavigatePage}
                  className={idx === 0 ? pinkButtonClass : secondaryRowBtnClass}
                >
                  <span className="truncate">{label}</span>
                  <ButtonActionIcon button={btn} />
                </CardLinkAction>
                {btn.note.trim() && (
                  <p className={`text-[11px] text-center leading-snug break-words ${bodyColor}`}>
                    {btn.note.trim()}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </article>
    );
  }

  // DESIGN 2 (`compact` ID): Spec Selector Card
  if (design === 'compact') {
    const activeLabel = activeButton.label.trim() || `Link ${activeIdx + 1}`;
    const hostLabel = getTargetCaption(activeButton);
    return (
      <article
        style={shellStyle}
        className={`w-full relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-4 ${shellClass} ${className}`}
      >
        {renderBannerImage()}
        {renderStickerCorner()}

        {wrapMainWithLayout(
          <div className="space-y-3.5">
            {(customBadge || expiryRow) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {customBadge ? (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none ${badgeClass}`}
                  >
                    {customBadge}
                  </span>
                ) : (
                  <span />
                )}
                {expiryRow}
              </div>
            )}

            <div className="space-y-1">
              <h3
                className={`font-display text-[16px] font-semibold tracking-[-0.015em] leading-snug break-words ${titleColor}`}
              >
                {safeTitle}
              </h3>
              {safeDesc && (
                <p className={`text-[12px] leading-relaxed break-words ${bodyColor}`}>{safeDesc}</p>
              )}
            </div>

            <div className="space-y-2">
              {safeButtons.map((btn, idx) => {
                const selected = idx === activeIdx;
                const rowLabel = btn.label.trim() || `Option ${idx + 1}`;
                return (
                  <button
                    key={btn.id || idx}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className="w-full flex items-center justify-between gap-2.5 text-left py-1 cursor-pointer group"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-[16px] h-[16px] rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? isLight
                              ? 'border-[#0A0A0B]'
                              : 'border-white'
                            : isLight
                              ? 'border-slate-500/60 group-hover:border-slate-900'
                              : 'border-zinc-500 group-hover:border-zinc-300'
                        }`}
                      >
                        {selected && (
                          <span
                            className={`w-[8px] h-[8px] rounded-full ${
                              isLight ? 'bg-[#0A0A0B]' : 'bg-white'
                            }`}
                          />
                        )}
                      </span>
                      <span
                        className={`text-[13px] truncate ${
                          selected ? `${titleColor} font-medium` : bodyColor
                        }`}
                      >
                        {rowLabel}
                      </span>
                      {idx === 0 && safeButtons.length > 1 && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-bold leading-none shrink-0 ${badgeClass}`}
                        >
                          Suggested
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[12px] font-mono tabular-nums shrink-0 ${
                        selected ? `${titleColor} font-semibold` : mutedColor
                      }`}
                    >
                      0{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className={`pt-3.5 border-t space-y-2.5 text-[12px] ${dividerColor}`}>
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <FileText className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${mutedColor}`} aria-hidden="true" />
                  <span className={mutedColor}>
                    Details:{' '}
                    <strong className={`${titleColor} font-medium`}>
                      {activeButton.note.trim() ||
                        (activeButton.targetType === 'internal'
                          ? 'In-app portal page'
                          : 'External web resource')}
                    </strong>
                  </span>
                </div>
                <CardLinkAction
                  button={activeButton}
                  preview={preview}
                  onNavigatePage={onNavigatePage}
                  className={`underline underline-offset-2 text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isLight
                      ? 'text-[#7C3AED] hover:text-[#5B21B6]'
                      : 'text-[#E879F9] hover:text-[#F5D0FE]'
                  }`}
                >
                  {activeButton.targetType === 'internal' ? 'Go to page' : 'Open link'}
                </CardLinkAction>
              </div>

              <div className="flex items-center gap-2">
                <HardDrive className={`w-3.5 h-3.5 shrink-0 ${mutedColor}`} aria-hidden="true" />
                <span className={mutedColor}>
                  Source:{' '}
                  <strong className={`${titleColor} font-medium`}>{hostLabel}</strong>
                  {metaLabel ? ` · ${metaLabel}` : ''}
                </span>
              </div>
            </div>
          </div>
        )}

        <CardLinkAction
          button={activeButton}
          preview={preview}
          onNavigatePage={onNavigatePage}
          className={`${solidContrastButtonClass} relative z-[1]`}
        >
          <span className="truncate">{activeLabel}</span>
          <ButtonActionIcon button={activeButton} />
        </CardLinkAction>
      </article>
    );
  }

  // DESIGN 3 (`toggle` ID): Segmented Switch Card
  if (design === 'toggle') {
    const activeLabel = activeButton.label.trim() || `Open Link ${activeIdx + 1}`;
    const hostLabel = getTargetCaption(activeButton);
    return (
      <article
        style={shellStyle}
        className={`w-full relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-5 ${shellClass} ${className}`}
      >
        {renderBannerImage()}
        {renderStickerCorner()}

        {wrapMainWithLayout(
          <div className="space-y-4">
            {(customBadge || expiryRow) && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {customBadge ? (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none ${badgeClass}`}
                  >
                    {customBadge}
                  </span>
                ) : (
                  <span />
                )}
                {expiryRow}
              </div>
            )}

            <div
              className={`inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-0.5 rounded-[8px] border ${
                isLight
                  ? 'bg-white/80 border-slate-900/18'
                  : 'bg-[#18181B]/90 border-white/[0.14]'
              }`}
            >
              {safeButtons.map((btn, idx) => {
                const selected = idx === activeIdx;
                return (
                  <button
                    key={btn.id || idx}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-3 py-1.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      selected
                        ? isLight
                          ? 'bg-[#0A0A0B] text-white'
                          : 'bg-[#3F3F46] text-white'
                        : isLight
                          ? 'text-slate-700 hover:text-[#0A0A0B]'
                          : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {btn.label.trim() || `Link ${idx + 1}`}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                {safeButtons.length > 1 && (
                  <span
                    className={`font-display text-[22px] sm:text-[26px] font-medium tracking-[-0.03em] line-through ${mutedColor}`}
                  >
                    0{safeButtons.length}
                  </span>
                )}
                <span
                  className={`font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.035em] leading-none ${titleColor}`}
                >
                  0{activeIdx + 1}
                </span>
                <span className={`text-[12.5px] font-medium ${mutedColor}`}>
                  / {safeButtons.length === 1 ? 'action*' : `${safeButtons.length} actions*`}
                </span>
              </div>

              <h3
                className={`font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] break-words pt-0.5 ${titleColor}`}
              >
                {safeTitle}
              </h3>
            </div>
          </div>
        )}

        <div className="space-y-3 relative z-[1]">
          <CardLinkAction
            button={activeButton}
            preview={preview}
            onNavigatePage={onNavigatePage}
            className={solidContrastButtonClass}
          >
            <span className="truncate">{activeLabel}</span>
            <ButtonActionIcon button={activeButton} />
          </CardLinkAction>

          <p className={`text-[11px] leading-[1.45] break-words ${bodyColor}`}>
            *{' '}
            {activeButton.note.trim() ||
              safeDesc ||
              (activeButton.targetType === 'internal'
                ? `Opens portal page (${hostLabel}).`
                : `Opens externally on ${hostLabel}.`)}
            {metaLabel ? ` · ${metaLabel}` : ''}
          </p>
        </div>
      </article>
    );
  }

  // DESIGN 4 (`split` ID): Starburst Checklist Card
  return (
    <article
      style={shellStyle}
      className={`w-full relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between gap-4 ${shellClass} ${className}`}
    >
      {renderBannerImage()}
      {renderStickerCorner()}

      {wrapMainWithLayout(
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            {!showImage ? <ChromeStarburstIcon isLight={isLight} /> : <span />}
            <div className="flex flex-col items-end gap-1.5">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none shrink-0 ${badgeClass}`}
              >
                {customBadge || metaLabel || 'MOST POPULAR'}
              </span>
              {expiryRow}
            </div>
          </div>

          <div className="space-y-1">
            <h3
              className={`font-display text-[22px] font-semibold tracking-[-0.025em] leading-[1.18] break-words ${titleColor}`}
            >
              {safeTitle}
            </h3>
            {safeDesc && (
              <p className={`text-[12.5px] leading-relaxed break-words ${bodyColor}`}>{safeDesc}</p>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 pt-0.5">
            <span
              className={`font-display text-[32px] font-semibold tracking-[-0.04em] leading-none tabular-nums ${titleColor}`}
            >
              {safeButtons.length}
            </span>
            <span className={`text-[13px] font-medium ${mutedColor}`}>
              /{safeButtons.length === 1 ? 'resource link' : 'resource links'}
            </span>
          </div>

          <div className={`pt-3.5 border-t space-y-2.5 ${dividerColor}`}>
            {safeButtons.map((btn, idx) => (
              <div key={btn.id || idx} className="flex items-start gap-2.5 text-[12.5px]">
                <Plus
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${titleColor}`}
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-snug">
                  <p className={`font-medium break-words ${titleColor}`}>
                    {btn.label.trim() || `Link ${idx + 1}`}
                  </p>
                  {btn.note.trim() && (
                    <p className={`text-[11px] mt-0.5 break-words ${bodyColor}`}>
                      {btn.note.trim()}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 pt-1 relative z-[1]">
        {safeButtons.map((btn, idx) => (
          <CardLinkAction
            key={btn.id || idx}
            button={btn}
            preview={preview}
            onNavigatePage={onNavigatePage}
            className={idx === 0 ? pinkButtonClass : secondaryRowBtnClass}
          >
            <span className="truncate">{btn.label.trim() || `Open Link ${idx + 1}`}</span>
            <ButtonActionIcon button={btn} fallback={idx === 0 ? undefined : 'link'} />
          </CardLinkAction>
        ))}

        <p className={`text-[10.5px] text-center pt-1 ${mutedColor}`}>
          Shared via II Resource Board · Curated portal &amp; HTTPS links.
        </p>
      </div>
    </article>
  );
}
