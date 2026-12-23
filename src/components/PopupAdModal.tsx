import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Play,
  X,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { INSTITUTES, type InstituteRecord, type PageId } from '../data/iatxPortalData';
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  type PopupAdConfig,
  type PopupAdType,
} from '../services/popupAd';
import { IatxLogo } from './Logo';

const POPUP_IISER_INSTITUTES: InstituteRecord[] = INSTITUTES.filter(
  (inst) => inst.category === 'iiser'
);

function getPopupHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function PopupIiserAvatar({ institute, zIndex }: { institute: InstituteRecord; zIndex: number }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const domain = getPopupHostname(institute.officialUrl);
  const candidates = [
    institute.logoUrl,
    domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : '',
  ].filter(Boolean);

  return (
    <span
      style={{ zIndex }}
      title={institute.name}
      className="relative inline-flex items-center justify-center w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white ring-2 ring-[#0a0a0d] overflow-hidden shrink-0 p-1 sm:p-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.5)]"
    >
      {srcIdx < candidates.length ? (
        <img
          src={candidates[srcIdx]}
          alt={institute.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setSrcIdx((prev) => prev + 1)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[9px] sm:text-[10px] font-bold text-[#09090b] tracking-tight select-none">
          {institute.monogram}
        </span>
      )}
    </span>
  );
}

function PopupCreatorFace({ ringClass = 'ring-white/25' }: { ringClass?: string }) {
  const [imgErr, setImgErr] = useState(false);

  return (
    <span
      className={`relative inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-zinc-900 ring-2 ${ringClass} shrink-0 shadow-[0_8px_22px_rgba(0,0,0,0.65)]`}
    >
      {!imgErr ? (
        <img
          src={CHANNEL.portraitUrl}
          alt={CHANNEL.creatorName}
          referrerPolicy="no-referrer"
          onError={() => setImgErr(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="font-display text-sm font-bold text-white">AJ</span>
      )}
    </span>
  );
}

interface PopupAdCardContentProps {
  config: PopupAdConfig;
  effectiveType: Exclude<PopupAdType, 'none'>;
  onNavigatePage: (page: PageId) => void;
  onActionComplete?: () => void;
  isPreview?: boolean;
  inline?: boolean;
  progress?: number;
}

export function PopupAdCardContent({
  config,
  effectiveType,
  onNavigatePage,
  onActionComplete,
  isPreview = false,
  inline = false,
  progress = 100,
}: PopupAdCardContentProps) {
  const [thumbFallback, setThumbFallback] = useState(false);
  const ytVideoId = extractYouTubeVideoId(config.youtube.videoUrl);

  useEffect(() => {
    setThumbFallback(false);
  }, [config.youtube.videoUrl]);

  const handleInternalOrExternalLink = (rawTarget: string, fallbackPage: PageId) => {
    if (isPreview) {
      onActionComplete?.();
      return;
    }

    const trimmed = rawTarget.trim();
    if (trimmed.startsWith('https://')) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
      onActionComplete?.();
      return;
    }

    const normalized = trimmed.replace(/^[/#]+/, '').toLowerCase();
    const validPages: PageId[] = [
      'home',
      'counselling',
      'institutes',
      'internship-hunt',
      'notice-board',
      'college-space',
      'subscription',
      'my-account',
    ];
    const targetPage = validPages.includes(normalized as PageId)
      ? (normalized as PageId)
      : fallbackPage;
    onNavigatePage(targetPage);
    onActionComplete?.();
  };

  const handleFeatureLaunchClick = () => {
    if (isPreview) {
      onActionComplete?.();
      return;
    }
    if (
      config.featureLaunch.targetPage === 'custom' &&
      config.featureLaunch.customUrl.startsWith('https://')
    ) {
      window.open(config.featureLaunch.customUrl, '_blank', 'noopener,noreferrer');
      onActionComplete?.();
      return;
    }
    const target: PageId =
      config.featureLaunch.targetPage === 'custom'
        ? 'internship-hunt'
        : config.featureLaunch.targetPage;
    onNavigatePage(target);
    onActionComplete?.();
  };

  const handleYouTubeClick = () => {
    if (isPreview) {
      onActionComplete?.();
      return;
    }
    if (config.youtube.videoUrl.startsWith('https://')) {
      window.open(config.youtube.videoUrl, '_blank', 'noopener,noreferrer');
    }
    onActionComplete?.();
  };

  const thumbUrl = ytVideoId
    ? getYouTubeThumbnailUrl(ytVideoId, thumbFallback ? 'hq' : 'maxres')
    : '';

  return (
    <>
      {/* VARIANT 1: YouTube Video Advertisement (Black / Red / Silver Halftone Gradient) */}
      {effectiveType === 'youtube' && (
        <div
          className="relative overflow-hidden rounded-[10px] border border-zinc-300/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_28px_70px_-18px_rgba(220,38,38,0.42)]"
          style={{
            backgroundColor: '#050507',
            backgroundImage:
              'radial-gradient(85% 65% at 12% 100%, rgba(220,38,38,0.42) 0%, rgba(127,29,29,0.18) 38%, transparent 72%), radial-gradient(78% 60% at 96% 2%, rgba(228,228,231,0.24) 0%, rgba(161,161,170,0.08) 42%, transparent 72%), linear-gradient(155deg, #1b1b20 0%, #0b0b0e 48%, #040406 100%)',
          }}
        >
          {/* Halftone dot matrix overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(244,244,245,0.48) 1px, transparent 1.2px)',
              backgroundSize: '7px 7px',
              WebkitMaskImage:
                'radial-gradient(90% 85% at 92% 96%, #000 12%, rgba(0,0,0,0.45) 48%, transparent 82%)',
              maskImage:
                'radial-gradient(90% 85% at 92% 96%, #000 12%, rgba(0,0,0,0.45) 48%, transparent 82%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgba(239,68,68,0.75) 1.05px, transparent 1.25px)',
              backgroundSize: '8px 8px',
              WebkitMaskImage:
                'radial-gradient(75% 65% at 8% 100%, #000 10%, rgba(0,0,0,0.35) 45%, transparent 78%)',
              maskImage:
                'radial-gradient(75% 65% at 8% 100%, #000 10%, rgba(0,0,0,0.35) 45%, transparent 78%)',
            }}
          />

          {/* Auto-fetched 16:9 YouTube thumbnail */}
          <div className="relative z-10 w-full aspect-[16/9] bg-zinc-950 overflow-hidden border-b border-zinc-200/15">
            {thumbUrl ? (
              <img
                src={thumbUrl}
                alt={config.youtube.headline || 'YouTube video thumbnail'}
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!thumbFallback) setThumbFallback(true);
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-500 bg-zinc-950">
                <Play className="w-10 h-10" aria-hidden="true" />
                <span className="text-xs font-mono">Add a valid YouTube URL to preview thumbnail</span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090b] via-black/15 to-black/35"
            />
            {ytVideoId && (
              <button
                type="button"
                onClick={handleYouTubeClick}
                aria-label="Play video on YouTube"
                className="group absolute inset-0 flex items-center justify-center cursor-pointer"
              >
                <span className="w-16 h-11 rounded-[8px] bg-red-600/95 group-hover:bg-red-500 group-hover:scale-105 text-white border border-white/25 flex items-center justify-center shadow-[0_12px_32px_rgba(220,38,38,0.62)] transition-all">
                  <Play className="w-6 h-6 fill-white ml-0.5" aria-hidden="true" />
                </span>
              </button>
            )}
          </div>

          <div className="relative z-10 p-5 sm:p-7 space-y-4">
            {(config.youtube.showCreatorFace || config.youtube.badgeLabel) && (
              <div className="flex items-center gap-3">
                {config.youtube.showCreatorFace && (
                  <PopupCreatorFace ringClass="ring-red-400/50" />
                )}
                <div className="min-w-0">
                  {config.youtube.badgeLabel && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-red-400 font-semibold">
                      {config.youtube.badgeLabel}
                    </p>
                  )}
                  {config.youtube.showCreatorFace && (
                    <p className="text-xs font-medium text-zinc-300 truncate">
                      {CHANNEL.creatorName} · {CHANNEL.name}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <h2 className="font-display text-[26px] sm:text-[34px] font-black tracking-[-0.03em] leading-[1.06] text-white [text-wrap:balance] drop-shadow-sm">
                {config.youtube.headline || 'Watch Our Latest Guide'}
              </h2>
              {config.youtube.description && (
                <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed max-w-[46ch]">
                  {config.youtube.description}
                </p>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={handleYouTubeClick}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-[8px] bg-gradient-to-b from-white to-zinc-200 hover:from-zinc-100 hover:to-zinc-300 text-zinc-950 font-display text-sm sm:text-[15px] font-bold tracking-tight border border-white/60 shadow-[0_8px_24px_-8px_rgba(220,38,38,0.5)] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-red-600 text-red-600 shrink-0" aria-hidden="true" />
                <span>{config.youtube.ctaLabel || 'Watch on YouTube'}</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!inline && (
            <div aria-hidden="true" className="relative z-10 h-[3px] w-full bg-white/[0.08]">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-red-400 to-zinc-200 transition-[width] duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* VARIANT 2: IISER Counselling Advertisement */}
      {effectiveType === 'counselling' && (
        <div
          className="relative overflow-hidden rounded-[10px] bg-[#0a0a0d] border border-emerald-400/25"
          style={{
            backgroundImage:
              'radial-gradient(85% 65% at 15% 0%, rgba(16,185,129,0.22) 0%, transparent 58%), radial-gradient(75% 60% at 92% 100%, rgba(245,158,11,0.16) 0%, transparent 58%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />

          <div
            className={`relative z-10 p-6 sm:p-8 space-y-5 ${
              inline ? '' : 'pt-14 sm:pt-12'
            }`}
          >
            {(config.counselling.showCreatorFace || config.counselling.badgeLabel) && (
              <div className="flex items-center gap-3">
                {config.counselling.showCreatorFace && (
                  <PopupCreatorFace ringClass="ring-emerald-400/45" />
                )}
                <div className="min-w-0">
                  {config.counselling.badgeLabel && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-300 font-semibold">
                      {config.counselling.badgeLabel}
                    </p>
                  )}
                  {config.counselling.showCreatorFace && (
                    <p className="text-xs font-medium text-zinc-300 truncate">
                      Guided by {CHANNEL.creatorName}
                    </p>
                  )}
                </div>
              </div>
            )}

            {config.counselling.showIiserLogos && (
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <div
                  className="flex items-center -space-x-2.5 py-1"
                  aria-label="All 7 IISER institutes"
                >
                  {POPUP_IISER_INSTITUTES.map((inst, idx) => (
                    <PopupIiserAvatar
                      key={inst.id}
                      institute={inst}
                      zIndex={POPUP_IISER_INSTITUTES.length - idx}
                    />
                  ))}
                </div>
                <span className="text-[10.5px] font-mono text-zinc-300">
                  All {POPUP_IISER_INSTITUTES.length} IISERs
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              <h2 className="font-display text-[30px] sm:text-[40px] font-black tracking-[-0.03em] leading-[1.03] text-white [text-wrap:balance]">
                {config.counselling.headline || 'NSICGP Season 2 Advance Booking Is Open'}
              </h2>
              {config.counselling.description && (
                <p className="text-sm sm:text-[15.5px] text-zinc-300 leading-relaxed max-w-[46ch]">
                  {config.counselling.description}
                </p>
              )}
            </div>

            {config.counselling.dateText && (
              <div className="flex items-center gap-2 text-xs sm:text-[13px] font-mono text-zinc-200 border-t border-b border-white/[0.12] py-2.5">
                <CalendarClock className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{config.counselling.dateText}</span>
              </div>
            )}

            {/* Big bold price showcase */}
            <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-2 pt-1">
              {config.counselling.priceText && (
                <span className="font-display text-[48px] sm:text-[60px] font-black tracking-[-0.04em] leading-none text-white tabular-nums">
                  {config.counselling.priceText}
                </span>
              )}
              {config.counselling.originalPriceText && (
                <span className="font-display text-xl sm:text-2xl font-semibold text-zinc-500 line-through tabular-nums">
                  {config.counselling.originalPriceText}
                </span>
              )}
              {config.counselling.discountText && (
                <span className="px-2.5 py-1 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-xs font-extrabold uppercase tracking-wider">
                  {config.counselling.discountText}
                </span>
              )}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() =>
                  handleInternalOrExternalLink(config.counselling.ctaUrl, 'counselling')
                }
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-[8px] bg-white hover:bg-emerald-50 text-zinc-950 font-display text-sm sm:text-[15.5px] font-bold tracking-tight transition-colors cursor-pointer"
              >
                <span>{config.counselling.ctaLabel || 'Advance Book (₹139)'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!inline && (
            <div aria-hidden="true" className="h-[3px] w-full bg-white/[0.08]">
              <div
                className="h-full bg-emerald-400 transition-[width] duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* VARIANT 3: Feature Launch Advertisement (Architectural dark glassmorphic IN-HUNT style) */}
      {effectiveType === 'feature-launch' && (
        <div
          className="relative overflow-hidden rounded-[10px] bg-[#06070c] border border-blue-400/30"
          style={{
            backgroundImage:
              'radial-gradient(80% 70% at 96% 6%, rgba(37,99,235,0.44) 0%, rgba(29,78,216,0.16) 44%, transparent 74%), radial-gradient(78% 72% at 4% 96%, rgba(59,130,246,0.34) 0%, rgba(79,70,229,0.14) 46%, transparent 74%)',
          }}
        >
          {/* Subtle architectural grid lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />

          <div
            className={`relative z-10 p-6 sm:p-8 space-y-5 ${
              inline ? '' : 'pt-14 sm:pt-10'
            }`}
          >
            <div className="flex items-center gap-3">
              <IatxLogo size={42} glow title="" />
              {config.featureLaunch.badgeLabel && (
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-blue-300 font-semibold">
                  {config.featureLaunch.badgeLabel}
                </p>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-[36px] sm:text-[48px] font-black tracking-[-0.04em] leading-[0.98] text-white [text-wrap:balance]">
                {config.featureLaunch.headline || 'IN-HUNT Is Live'}
              </h2>
              {config.featureLaunch.description && (
                <p className="text-sm sm:text-[15.5px] text-zinc-200/90 leading-relaxed max-w-[46ch]">
                  {config.featureLaunch.description}
                </p>
              )}
            </div>

            {config.featureLaunch.highlightText && (
              <p className="border-l-2 border-blue-400 pl-3.5 text-xs sm:text-[13px] font-mono text-blue-100/90 leading-relaxed">
                {config.featureLaunch.highlightText}
              </p>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={handleFeatureLaunchClick}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-[8px] bg-white hover:bg-blue-50 text-zinc-950 font-display text-sm sm:text-[15.5px] font-bold tracking-tight transition-colors cursor-pointer"
              >
                <span>{config.featureLaunch.ctaLabel || 'Explore Now'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!inline && (
            <div aria-hidden="true" className="h-[3px] w-full bg-white/[0.08]">
              <div
                className="h-full bg-blue-400 transition-[width] duration-100 ease-linear"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}

interface NoticeBoardAdCardProps {
  config: PopupAdConfig;
  effectiveType: Exclude<PopupAdType, 'none'>;
  onNavigatePage: (page: PageId) => void;
}

export function NoticeBoardAdCard({
  config,
  effectiveType,
  onNavigatePage,
}: NoticeBoardAdCardProps) {
  const [thumbFallback, setThumbFallback] = useState(false);
  const ytVideoId = extractYouTubeVideoId(config.youtube.videoUrl);

  useEffect(() => {
    setThumbFallback(false);
  }, [config.youtube.videoUrl]);

  const handleInternalOrExternalLink = (rawTarget: string, fallbackPage: PageId) => {
    const trimmed = rawTarget.trim();
    if (trimmed.startsWith('https://')) {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
      return;
    }

    const normalized = trimmed.replace(/^[/#]+/, '').toLowerCase();
    const validPages: PageId[] = [
      'home',
      'counselling',
      'institutes',
      'internship-hunt',
      'notice-board',
      'college-space',
      'subscription',
      'my-account',
    ];
    const targetPage = validPages.includes(normalized as PageId)
      ? (normalized as PageId)
      : fallbackPage;
    onNavigatePage(targetPage);
  };

  const handleFeatureLaunchClick = () => {
    if (
      config.featureLaunch.targetPage === 'custom' &&
      config.featureLaunch.customUrl.startsWith('https://')
    ) {
      window.open(config.featureLaunch.customUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const target: PageId =
      config.featureLaunch.targetPage === 'custom'
        ? 'internship-hunt'
        : config.featureLaunch.targetPage;
    onNavigatePage(target);
  };

  const handleYouTubeClick = () => {
    if (config.youtube.videoUrl.startsWith('https://')) {
      window.open(config.youtube.videoUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const thumbUrl = ytVideoId
    ? getYouTubeThumbnailUrl(ytVideoId, thumbFallback ? 'hq' : 'maxres')
    : '';

  if (effectiveType === 'youtube') {
    return (
      <article
        className="relative overflow-hidden rounded-[14px] border border-zinc-300/20 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-none transition-colors duration-200 hover:border-zinc-200/35 col-span-1 h-full"
        style={{
          backgroundColor: '#070709',
          backgroundImage:
            'radial-gradient(85% 65% at 12% 100%, rgba(220,38,38,0.34) 0%, rgba(127,29,29,0.14) 42%, transparent 74%), radial-gradient(78% 60% at 96% 2%, rgba(228,228,231,0.18) 0%, transparent 72%), linear-gradient(155deg, #18181c 0%, #0b0b0e 52%, #050507 100%)',
        }}
      >
        {/* Clipped interior halftone dots */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(244,244,245,0.45) 0.9px, transparent 1.1px)',
            backgroundSize: '7px 7px',
            WebkitMaskImage:
              'radial-gradient(85% 80% at 92% 96%, #000 10%, transparent 78%)',
            maskImage:
              'radial-gradient(85% 80% at 92% 96%, #000 10%, transparent 78%)',
          }}
        />

        <div className="relative z-10 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-2 min-w-0 text-red-400 font-semibold uppercase tracking-wider truncate">
              {config.youtube.showCreatorFace && (
                <img
                  src={CHANNEL.portraitUrl}
                  alt={CHANNEL.creatorName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover object-top ring-1 ring-red-400/50 shrink-0"
                />
              )}
              <span className="truncate">{config.youtube.badgeLabel || 'Featured Video'}</span>
            </span>
            <span className="text-zinc-400 shrink-0">YouTube</span>
          </div>

          {thumbUrl && (
            <button
              type="button"
              onClick={handleYouTubeClick}
              className="group relative block w-full h-32 rounded-[8px] overflow-hidden border border-white/15 bg-zinc-950 cursor-pointer"
              aria-label="Open featured YouTube video"
            >
              <img
                src={thumbUrl}
                alt={config.youtube.headline || 'YouTube thumbnail'}
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!thumbFallback) setThumbFallback(true);
                }}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
              />
              <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <span className="w-10 h-7 rounded-[6px] bg-red-600/95 text-white border border-white/25 flex items-center justify-center">
                  <Play className="w-4 h-4 fill-white ml-0.5" aria-hidden="true" />
                </span>
              </span>
            </button>
          )}

          <h2 className="font-display font-bold text-white text-lg sm:text-[19px] leading-snug tracking-[-0.02em] line-clamp-2">
            {config.youtube.headline || 'Watch Our Latest Guide'}
          </h2>

          {config.youtube.description && (
            <p className="text-[13.5px] sm:text-sm text-zinc-300 leading-relaxed line-clamp-2">
              {config.youtube.description}
            </p>
          )}
        </div>

        <div className="relative z-10 border-t border-white/[0.1] pt-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleYouTubeClick}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] bg-gradient-to-b from-white to-zinc-200 hover:from-zinc-100 hover:to-zinc-300 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-red-600 text-red-600 shrink-0" aria-hidden="true" />
            <span className="truncate">{config.youtube.ctaLabel || 'Watch on YouTube'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  }

  if (effectiveType === 'counselling') {
    return (
      <article
        className="relative overflow-hidden rounded-[14px] bg-[#0a0a0d] border border-emerald-400/25 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-none transition-colors duration-200 hover:border-emerald-300/45 col-span-1 h-full"
        style={{
          backgroundImage:
            'radial-gradient(85% 65% at 15% 0%, rgba(16,185,129,0.2) 0%, transparent 60%), radial-gradient(75% 60% at 92% 100%, rgba(245,158,11,0.12) 0%, transparent 60%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-2 min-w-0 text-emerald-300 font-semibold truncate">
              {config.counselling.showCreatorFace && (
                <img
                  src={CHANNEL.portraitUrl}
                  alt={CHANNEL.creatorName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover object-top ring-1 ring-emerald-400/50 shrink-0"
                />
              )}
              <span className="truncate">{config.counselling.badgeLabel || 'NSICGP · Season 2'}</span>
            </span>
            {config.counselling.dateText && (
              <span className="text-zinc-300/90 truncate">{config.counselling.dateText}</span>
            )}
          </div>

          {config.counselling.showIiserLogos && (
            <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-1.5">
                {POPUP_IISER_INSTITUTES.map((inst, idx) => (
                  <span
                    key={inst.id}
                    style={{ zIndex: POPUP_IISER_INSTITUTES.length - idx }}
                    title={inst.name}
                    className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-white ring-1 ring-[#0a0a0d] overflow-hidden p-0.5 shrink-0"
                  >
                    <img
                      src={inst.logoUrl}
                      alt={inst.shortName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </span>
                ))}
              </div>
              <span className="text-[10px] font-mono text-zinc-400">All 7 IISERs</span>
            </div>
          )}

          <h2 className="font-display font-bold text-white text-lg sm:text-[19px] leading-snug tracking-[-0.02em] line-clamp-2">
            {config.counselling.headline || 'NSICGP Season 2 Advance Booking Is Open'}
          </h2>

          {config.counselling.description && (
            <p className="text-[13.5px] sm:text-sm text-zinc-300 leading-relaxed line-clamp-2">
              {config.counselling.description}
            </p>
          )}

          {(config.counselling.priceText || config.counselling.discountText) && (
            <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
              {config.counselling.priceText && (
                <span className="font-display text-2xl font-black text-white tabular-nums leading-none">
                  {config.counselling.priceText}
                </span>
              )}
              {config.counselling.originalPriceText && (
                <span className="font-display text-sm font-semibold text-zinc-500 line-through tabular-nums">
                  {config.counselling.originalPriceText}
                </span>
              )}
              {config.counselling.discountText && (
                <span className="px-2 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[10px] font-extrabold uppercase">
                  {config.counselling.discountText}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="relative z-10 border-t border-white/[0.1] pt-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleInternalOrExternalLink(config.counselling.ctaUrl, 'counselling')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] bg-white hover:bg-emerald-50 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
          >
            <span className="truncate">{config.counselling.ctaLabel || 'Advance Book (₹139)'}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      className="relative overflow-hidden rounded-[14px] bg-[#06070c] border border-blue-400/25 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-none transition-colors duration-200 hover:border-blue-300/45 col-span-1 h-full"
      style={{
        backgroundImage:
          'radial-gradient(80% 70% at 96% 6%, rgba(37,99,235,0.34) 0%, rgba(29,78,216,0.12) 44%, transparent 74%), radial-gradient(78% 72% at 4% 96%, rgba(59,130,246,0.24) 0%, transparent 74%)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      <div className="relative z-10 space-y-3">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-2 min-w-0 text-blue-300 font-semibold uppercase tracking-wider truncate">
            <IatxLogo size={20} title="" />
            <span className="truncate">{config.featureLaunch.badgeLabel || 'Feature Launch'}</span>
          </span>
        </div>

        <h2 className="font-display font-bold text-white text-lg sm:text-[19px] leading-snug tracking-[-0.02em] line-clamp-2">
          {config.featureLaunch.headline || 'IN-HUNT Is Live'}
        </h2>

        {config.featureLaunch.description && (
          <p className="text-[13.5px] sm:text-sm text-zinc-200/90 leading-relaxed line-clamp-3">
            {config.featureLaunch.description}
          </p>
        )}

        {config.featureLaunch.highlightText && (
          <p className="border-l-2 border-blue-400 pl-2.5 text-[11.5px] font-mono text-blue-100/90 line-clamp-1">
            {config.featureLaunch.highlightText}
          </p>
        )}
      </div>

      <div className="relative z-10 border-t border-white/[0.1] pt-3.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleFeatureLaunchClick}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] bg-white hover:bg-blue-50 text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
        >
          <span className="truncate">{config.featureLaunch.ctaLabel || 'Explore Now'}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

interface PopupAdModalProps {
  open: boolean;
  config: PopupAdConfig;
  /** Optional override when admin previews a specific card before activating it */
  adTypeOverride?: Exclude<PopupAdType, 'none'>;
  onClose: () => void;
  onNavigatePage: (page: PageId) => void;
  isPreview?: boolean;
}

const INACTIVITY_CLOSE_MS = 15_000;

export function PopupAdModal({
  open,
  config,
  adTypeOverride,
  onClose,
  onNavigatePage,
  isPreview = false,
}: PopupAdModalProps) {
  const effectiveType = adTypeOverride ?? config.activeAdType;
  const [progress, setProgress] = useState(100);
  const lastActivityRef = useRef<number>(Date.now());
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const resetInactivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setProgress(100);
  }, []);

  useEffect(() => {
    if (!open || effectiveType === 'none') return;

    lastActivityRef.current = Date.now();
    setProgress(100);

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const pct = Math.max(0, 100 - (elapsed / INACTIVITY_CLOSE_MS) * 100);
      setProgress(pct);
      if (elapsed >= INACTIVITY_CLOSE_MS) {
        window.clearInterval(intervalId);
        onCloseRef.current();
      }
    }, 100);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      } else {
        resetInactivityTimer();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, effectiveType, resetInactivityTimer]);

  if (!open || effectiveType === 'none') {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isPreview ? 'Advertisement preview' : 'Featured announcement'}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-[fadeIn_180ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onMouseMove={resetInactivityTimer}
        onPointerDown={resetInactivityTimer}
        onTouchStart={resetInactivityTimer}
        onFocus={resetInactivityTimer}
        className="relative w-full max-w-[560px] max-h-[90svh] overflow-y-auto rounded-[10px] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95)]"
      >
        {/* Prominent, high-contrast close button (always accessible & properly sized) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close advertisement"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-[8px] bg-black/80 hover:bg-white text-white hover:text-zinc-950 border border-white/35 shadow-[0_8px_24px_rgba(0,0,0,0.65)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <X className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
        </button>

        {/* Preview-only indicator */}
        {isPreview && (
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-30 px-2.5 py-1 rounded-[4px] bg-black/85 border border-white/25 text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-200 pointer-events-none">
            Admin Preview
          </div>
        )}

        <PopupAdCardContent
          config={config}
          effectiveType={effectiveType}
          onNavigatePage={onNavigatePage}
          onActionComplete={onClose}
          isPreview={isPreview}
          progress={progress}
        />
      </div>
    </div>
  );
}
