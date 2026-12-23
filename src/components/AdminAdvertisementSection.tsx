import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Eye,
  GraduationCap,
  Play,
  Rocket,
  Save,
  Sparkles,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { INSTITUTES, type PageId } from '../data/iatxPortalData';
import {
  adminSavePopupAdConfig,
  DEFAULT_POPUP_AD_CONFIG,
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
  POPUP_TARGET_PAGE_OPTIONS,
  type PopupAdConfig,
  type PopupAdType,
  type PopupTargetPage,
} from '../services/popupAd';
import { IatxLogo } from './Logo';
import { PopupAdModal } from './PopupAdModal';

const ADMIN_IISER_LOGOS = INSTITUTES.filter((inst) => inst.category === 'iiser');

interface AdminAdvertisementSectionProps {
  adminUid: string;
  initialConfig: PopupAdConfig;
  onConfigSaved: (saved: PopupAdConfig) => void;
  onNotify: (msg: string) => void;
  onNavigatePage: (page: PageId) => void;
}

const AD_LABELS: Record<PopupAdType, string> = {
  none: 'No Advertisement',
  youtube: 'YouTube Video Ad',
  counselling: 'IISER Counselling Ad',
  'feature-launch': 'Feature Launch Ad',
};

export function AdminAdvertisementSection({
  adminUid,
  initialConfig,
  onConfigSaved,
  onNotify,
  onNavigatePage,
}: AdminAdvertisementSectionProps) {
  const [draft, setDraft] = useState<PopupAdConfig>(initialConfig);
  const [selectedCard, setSelectedCard] = useState<PopupAdType>(initialConfig.activeAdType || 'none');
  const [saving, setSaving] = useState(false);
  const [previewType, setPreviewType] = useState<Exclude<PopupAdType, 'none'> | null>(null);
  const [cardThumbFallback, setCardThumbFallback] = useState(false);

  useEffect(() => {
    setDraft(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    setCardThumbFallback(false);
  }, [draft.youtube.videoUrl]);

  const liveActiveType = initialConfig.activeAdType;
  const ytVideoId = extractYouTubeVideoId(draft.youtube.videoUrl);
  const ytThumbUrl = ytVideoId
    ? getYouTubeThumbnailUrl(ytVideoId, cardThumbFallback ? 'hq' : 'maxres')
    : '';

  const handleActivate = async (targetType: PopupAdType) => {
    setSaving(true);
    try {
      const payload: PopupAdConfig = {
        ...draft,
        activeAdType: targetType,
      };
      const saved = await adminSavePopupAdConfig(adminUid, payload);
      setDraft(saved);
      onConfigSaved(saved);
      if (targetType === 'none') {
        onNotify('Popup advertisements turned OFF for all visitors.');
      } else {
        onNotify(`${AD_LABELS[targetType]} is now active live across the website.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save advertisement settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleNoticeBoard = async (nextShow: boolean) => {
    setDraft((prev) => ({ ...prev, showOnNoticeBoard: nextShow }));
    setSaving(true);
    try {
      const payload: PopupAdConfig = {
        ...initialConfig,
        showOnNoticeBoard: nextShow,
      };
      const saved = await adminSavePopupAdConfig(adminUid, payload);
      setDraft((prev) => ({ ...prev, showOnNoticeBoard: saved.showOnNoticeBoard }));
      onConfigSaved(saved);
      onNotify(
        saved.showOnNoticeBoard
          ? 'Active advertisement will now appear as a card on Notice Board.'
          : 'Active advertisement is now hidden from Notice Board (popup unchanged).'
      );
    } catch (err) {
      setDraft((prev) => ({ ...prev, showOnNoticeBoard: initialConfig.showOnNoticeBoard }));
      onNotify(err instanceof Error ? err.message : 'Unable to update Notice Board ad visibility.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-[8px] bg-black/50 border border-white/[0.14] focus:border-white/40 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none transition-colors';
  const labelClass = 'block text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-1.5';

  return (
    <div className="space-y-6">
      {/* Top Status Summary */}
      <div className="rounded-[10px] bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
            Popup Advertisement Control
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Currently Live: {AD_LABELS[liveActiveType]}
            </h2>
            <span
              className={`px-2 py-0.5 rounded-[4px] font-mono text-[10px] font-bold uppercase tracking-wider ${
                liveActiveType === 'none'
                  ? 'bg-zinc-800 text-zinc-300'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
              }`}
            >
              {liveActiveType === 'none' ? 'Disabled' : 'Active'}
            </span>
          </div>
          <p className="text-xs text-zinc-400 max-w-[68ch]">
            Select any single card below to edit its content, preview the exact popup modal, and click Activate. Active ads appear to all visitors (including guests) after 2 seconds / scrolling and auto-close after 15 seconds of inactivity.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2.5 px-3 py-2 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.12] cursor-pointer text-xs text-zinc-200">
            <input
              type="checkbox"
              checked={draft.showOnNoticeBoard}
              disabled={saving}
              onChange={(e) => void handleToggleNoticeBoard(e.target.checked)}
              className="w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
            />
            <span className="font-medium">Show Active Ad on Notice Board</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {liveActiveType !== 'none' && (
              <button
                type="button"
                onClick={() => setPreviewType(liveActiveType)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.16] text-xs font-semibold text-white cursor-pointer min-h-[40px]"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Preview Live Ad</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDraft({ ...DEFAULT_POPUP_AD_CONFIG, activeAdType: liveActiveType })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-300 cursor-pointer min-h-[40px]"
            >
              Reset Drafts
            </button>
          </div>
        </div>
      </div>

      {/* 4 Selectable Exact Advertisement Cards (max 10px border radius) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* Card 1: YouTube Video Advertisement (Black / Red / Silver Halftone) */}
        <button
          type="button"
          onClick={() => setSelectedCard('youtube')}
          className={`group text-left rounded-[10px] overflow-hidden border transition-all cursor-pointer flex flex-col ${
            selectedCard === 'youtube'
              ? 'border-white ring-1 ring-white/40'
              : 'border-zinc-300/20 hover:border-red-400/50'
          }`}
          style={{
            backgroundColor: '#050507',
            backgroundImage:
              'radial-gradient(85% 65% at 12% 100%, rgba(220,38,38,0.34) 0%, transparent 70%), radial-gradient(78% 60% at 96% 4%, rgba(228,228,231,0.18) 0%, transparent 70%), linear-gradient(155deg, #1b1b20 0%, #09090c 52%, #040406 100%)',
          }}
        >
          <div className="relative aspect-[16/9] w-full bg-zinc-950 border-b border-white/[0.1] overflow-hidden">
            {ytThumbUrl ? (
              <img
                src={ytThumbUrl}
                alt="YouTube preview"
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!cardThumbFallback) setCardThumbFallback(true);
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-zinc-500">
                <Play className="w-7 h-7" aria-hidden="true" />
                <span className="text-[10px] font-mono">Paste YT link</span>
              </div>
            )}
            {liveActiveType === 'youtube' && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[9.5px] font-extrabold uppercase">
                Active Live
              </span>
            )}
            {draft.youtube.showCreatorFace && (
              <img
                src={CHANNEL.portraitUrl}
                alt={CHANNEL.creatorName}
                referrerPolicy="no-referrer"
                className="absolute bottom-2 right-2 w-7 h-7 rounded-full object-cover object-top ring-2 ring-red-400/70"
              />
            )}
          </div>
          <div className="relative p-3.5 flex-1 flex flex-col justify-between gap-2 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(244,244,245,0.45) 0.9px, transparent 1.1px)',
                backgroundSize: '6px 6px',
                WebkitMaskImage:
                  'radial-gradient(85% 85% at 95% 95%, #000 10%, transparent 78%)',
                maskImage:
                  'radial-gradient(85% 85% at 95% 95%, #000 10%, transparent 78%)',
              }}
            />
            <div className="relative z-10">
              <p className="text-[10px] font-mono uppercase tracking-wider text-red-400">
                YouTube Video Ad · Halftone
              </p>
              <h3 className="font-display text-base font-bold text-white leading-snug mt-0.5 line-clamp-2">
                {draft.youtube.headline || 'Watch Our Latest Guide'}
              </h3>
            </div>
            <span className="relative z-10 text-[11px] font-mono text-zinc-400">
              {selectedCard === 'youtube' ? 'Selected for edit' : 'Click to customize'}
            </span>
          </div>
        </button>

        {/* Card 2: IISER Counselling Advertisement */}
        <button
          type="button"
          onClick={() => setSelectedCard('counselling')}
          className={`group text-left rounded-[10px] overflow-hidden border transition-all cursor-pointer flex flex-col bg-[#0a0a0d] ${
            selectedCard === 'counselling'
              ? 'border-white ring-1 ring-white/40'
              : 'border-white/[0.12] hover:border-white/30'
          }`}
        >
          <div
            className="relative aspect-[16/9] w-full p-3.5 flex flex-col justify-between border-b border-white/[0.08]"
            style={{
              backgroundImage:
                'radial-gradient(90% 80% at 15% 0%, rgba(16,185,129,0.28) 0%, transparent 65%), radial-gradient(75% 70% at 95% 100%, rgba(245,158,11,0.18) 0%, transparent 65%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              {draft.counselling.showCreatorFace ? (
                <img
                  src={CHANNEL.portraitUrl}
                  alt={CHANNEL.creatorName}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover object-top ring-2 ring-emerald-400/60"
                />
              ) : (
                <GraduationCap className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              )}
              {liveActiveType === 'counselling' && (
                <span className="px-2 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[9.5px] font-extrabold uppercase">
                  Active Live
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {draft.counselling.showIiserLogos && (
                <div className="flex items-center -space-x-1.5">
                  {ADMIN_IISER_LOGOS.slice(0, 5).map((inst) => (
                    <span
                      key={inst.id}
                      className="w-5 h-5 rounded-full bg-white ring-1 ring-[#0a0a0d] overflow-hidden p-0.5 inline-flex items-center justify-center"
                    >
                      <img
                        src={inst.logoUrl}
                        alt={inst.shortName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </span>
                  ))}
                  <span className="pl-2 font-mono text-[9px] text-zinc-300">+2</span>
                </div>
              )}
              <div className="flex items-baseline gap-2">
                <span className="font-display text-3xl font-black text-white tabular-nums leading-none">
                  {draft.counselling.priceText || '₹139'}
                </span>
                {draft.counselling.discountText && (
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[9px] font-extrabold uppercase">
                    {draft.counselling.discountText}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                IISER Counselling Ad
              </p>
              <h3 className="font-display text-base font-bold text-white leading-snug mt-0.5 line-clamp-2">
                {draft.counselling.headline || 'NSICGP Season 2 Advance Booking'}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {selectedCard === 'counselling' ? 'Selected for edit' : 'Click to customize'}
            </span>
          </div>
        </button>

        {/* Card 3: Feature Launch Advertisement */}
        <button
          type="button"
          onClick={() => setSelectedCard('feature-launch')}
          className={`group text-left rounded-[10px] overflow-hidden border transition-all cursor-pointer flex flex-col bg-[#06070c] ${
            selectedCard === 'feature-launch'
              ? 'border-white ring-1 ring-white/40'
              : 'border-white/[0.12] hover:border-white/30'
          }`}
        >
          <div
            className="relative aspect-[16/9] w-full p-3.5 flex flex-col justify-between border-b border-white/[0.08]"
            style={{
              backgroundImage:
                'radial-gradient(85% 75% at 95% 8%, rgba(37,99,235,0.48) 0%, transparent 65%), radial-gradient(75% 70% at 8% 95%, rgba(79,70,229,0.34) 0%, transparent 65%)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <IatxLogo size={24} title="" />
              {liveActiveType === 'feature-launch' && (
                <span className="px-2 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[9.5px] font-extrabold uppercase">
                  Active Live
                </span>
              )}
            </div>
            <span className="font-display text-2xl font-black tracking-tight text-white leading-none truncate">
              {draft.featureLaunch.headline || 'IN-HUNT'}
            </span>
          </div>
          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-blue-300">
                Feature Launch Ad
              </p>
              <h3 className="font-display text-base font-bold text-white leading-snug mt-0.5 line-clamp-2">
                {draft.featureLaunch.badgeLabel || 'New Feature Launch'}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {selectedCard === 'feature-launch' ? 'Selected for edit' : 'Click to customize'}
            </span>
          </div>
        </button>

        {/* Card 4: No Advertisement Option */}
        <button
          type="button"
          onClick={() => setSelectedCard('none')}
          className={`group text-left rounded-[10px] overflow-hidden border transition-all cursor-pointer flex flex-col bg-[#0e0e12] ${
            selectedCard === 'none'
              ? 'border-white ring-1 ring-white/40'
              : 'border-white/[0.12] hover:border-white/30'
          }`}
        >
          <div className="relative aspect-[16/9] w-full p-3.5 flex flex-col items-center justify-center border-b border-white/[0.08] bg-zinc-950/60">
            <Ban className="w-8 h-8 text-zinc-400" aria-hidden="true" />
            {liveActiveType === 'none' && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-[4px] bg-emerald-400 text-zinc-950 font-mono text-[9.5px] font-extrabold uppercase">
                Active Live
              </span>
            )}
          </div>
          <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Turn Off Popups
              </p>
              <h3 className="font-display text-base font-bold text-white leading-snug mt-0.5">
                No Advertisement
              </h3>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {selectedCard === 'none' ? 'Selected' : 'Disable all popups'}
            </span>
          </div>
        </button>
      </div>

      {/* Selected Card Editor */}
      <div className="rounded-[10px] bg-[#111114] border border-white/[0.12] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            {selectedCard === 'youtube' && <Play className="w-5 h-5 text-red-400" aria-hidden="true" />}
            {selectedCard === 'counselling' && <GraduationCap className="w-5 h-5 text-emerald-400" aria-hidden="true" />}
            {selectedCard === 'feature-launch' && <Rocket className="w-5 h-5 text-blue-400" aria-hidden="true" />}
            {selectedCard === 'none' && <Ban className="w-5 h-5 text-zinc-400" aria-hidden="true" />}
            <h3 className="font-display text-lg font-bold text-white">
              {AD_LABELS[selectedCard]}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedCard !== 'none' && (
              <button
                type="button"
                onClick={() => setPreviewType(selectedCard)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.16] text-xs font-semibold text-white cursor-pointer min-h-[42px]"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Preview Popup</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleActivate(selectedCard)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-bold cursor-pointer min-h-[42px] disabled:opacity-50"
            >
              {liveActiveType === selectedCard ? (
                <>
                  <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{saving ? 'Saving…' : selectedCard === 'none' ? 'Keep Popups Off' : 'Save Active Ad'}</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{saving ? 'Activating…' : `Activate ${AD_LABELS[selectedCard]}`}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* NO ADVERTISEMENT */}
        {selectedCard === 'none' && (
          <div className="rounded-[8px] bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5 space-y-2">
            <p className="text-sm font-semibold text-white">
              Zero popups will be shown to any visitor.
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Activating this option disables the popup advertisement immediately across the entire site for both guests and signed-in users. Your draft edits for the other three cards remain saved for later.
            </p>
          </div>
        )}

        {/* YOUTUBE EDITOR */}
        {selectedCard === 'youtube' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <label className={labelClass} htmlFor="ad-yt-url">
                  Exact YouTube Video Link
                </label>
                <input
                  id="ad-yt-url"
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  value={draft.youtube.videoUrl}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      youtube: { ...prev.youtube, videoUrl: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
                <p className="mt-1.5 text-[11px] font-mono text-zinc-400">
                  {ytVideoId
                    ? `Thumbnail auto-fetched for video ID: ${ytVideoId}`
                    : 'Paste a watch, youtu.be, shorts, or embed link to fetch the thumbnail automatically.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelClass} htmlFor="ad-yt-badge">
                    Top Label
                  </label>
                  <input
                    id="ad-yt-badge"
                    type="text"
                    maxLength={60}
                    value={draft.youtube.badgeLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        youtube: { ...prev.youtube, badgeLabel: e.target.value },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="ad-yt-cta">
                    Button Text
                  </label>
                  <input
                    id="ad-yt-cta"
                    type="text"
                    maxLength={60}
                    value={draft.youtube.ctaLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        youtube: { ...prev.youtube, ctaLabel: e.target.value },
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="ad-yt-headline">
                  Headline (Big Font)
                </label>
                <input
                  id="ad-yt-headline"
                  type="text"
                  maxLength={140}
                  value={draft.youtube.headline}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      youtube: { ...prev.youtube, headline: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="ad-yt-desc">
                  Short Description
                </label>
                <textarea
                  id="ad-yt-desc"
                  rows={3}
                  maxLength={360}
                  value={draft.youtube.description}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      youtube: { ...prev.youtube, description: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <label className="flex items-center justify-between gap-3 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.12] px-3.5 py-3 cursor-pointer transition-colors">
                <span className="flex items-center gap-3 min-w-0">
                  <img
                    src={CHANNEL.portraitUrl}
                    alt={CHANNEL.creatorName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover object-top ring-2 ring-red-400/50 shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-white">
                      Show Creator Face Logo
                    </span>
                    <span className="block text-[11px] text-zinc-400">
                      Attach your portrait avatar beside the YouTube ad label.
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.youtube.showCreatorFace}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      youtube: { ...prev.youtube, showCreatorFace: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-red-500 shrink-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <span className={labelClass}>Auto-Fetched Thumbnail Preview</span>
              <div className="rounded-[10px] overflow-hidden border border-white/[0.12] bg-zinc-950 aspect-[16/9] relative">
                {ytThumbUrl ? (
                  <img
                    src={ytThumbUrl}
                    alt="YouTube thumbnail preview"
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (!cardThumbFallback) setCardThumbFallback(true);
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                    <Play className="w-8 h-8" aria-hidden="true" />
                    <span className="text-xs font-mono">Waiting for a valid YouTube link</span>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">
                Click <strong className="text-zinc-300">Preview Popup</strong> above to inspect the full blurred-backdrop modal as visitors see it.
              </p>
            </div>
          </div>
        )}

        {/* COUNSELLING EDITOR */}
        {selectedCard === 'counselling' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="ad-cs-badge">
                Status / Top Label
              </label>
              <input
                id="ad-cs-badge"
                type="text"
                maxLength={60}
                value={draft.counselling.badgeLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, badgeLabel: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="ad-cs-date">
                Open Date / Schedule Line
              </label>
              <input
                id="ad-cs-date"
                type="text"
                maxLength={100}
                placeholder="e.g., Counselling begins 7 June 2027"
                value={draft.counselling.dateText}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, dateText: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="ad-cs-headline">
                Headline (Big Font)
              </label>
              <input
                id="ad-cs-headline"
                type="text"
                maxLength={140}
                value={draft.counselling.headline}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, headline: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="ad-cs-desc">
                Description
              </label>
              <textarea
                id="ad-cs-desc"
                rows={3}
                maxLength={360}
                value={draft.counselling.description}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, description: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className={labelClass} htmlFor="ad-cs-price">
                  Big Price Text
                </label>
                <input
                  id="ad-cs-price"
                  type="text"
                  maxLength={32}
                  placeholder="₹139"
                  value={draft.counselling.priceText}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, priceText: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="ad-cs-orig">
                  Original Price (Optional)
                </label>
                <input
                  id="ad-cs-orig"
                  type="text"
                  maxLength={32}
                  placeholder="Optional (leave blank)"
                  value={draft.counselling.originalPriceText}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, originalPriceText: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="ad-cs-discount">
                  Discount Tag (Optional)
                </label>
                <input
                  id="ad-cs-discount"
                  type="text"
                  maxLength={40}
                  placeholder="Optional (leave blank)"
                  value={draft.counselling.discountText}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, discountText: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass} htmlFor="ad-cs-cta">
                Button Text
              </label>
              <input
                id="ad-cs-cta"
                type="text"
                maxLength={60}
                value={draft.counselling.ctaLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, ctaLabel: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="ad-cs-url">
                Button Link (/counselling or https://)
              </label>
              <input
                id="ad-cs-url"
                type="text"
                maxLength={512}
                value={draft.counselling.ctaUrl}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    counselling: { ...prev.counselling, ctaUrl: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <label className="flex items-center justify-between gap-3 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.12] px-3.5 py-3 cursor-pointer transition-colors">
                <span className="flex flex-col gap-1.5 min-w-0">
                  <span className="flex items-center -space-x-1.5">
                    {ADMIN_IISER_LOGOS.slice(0, 7).map((inst) => (
                      <span
                        key={inst.id}
                        className="w-6 h-6 rounded-full bg-white ring-1 ring-[#0a0a0d] overflow-hidden p-0.5 inline-flex items-center justify-center shrink-0"
                      >
                        <img
                          src={inst.logoUrl}
                          alt={inst.shortName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </span>
                    ))}
                  </span>
                  <span>
                    <span className="block text-xs font-semibold text-white">
                      Show Stacked IISER Logos
                    </span>
                    <span className="block text-[11px] text-zinc-400">
                      Include overlapping circular logos of all 7 IISERs on this popup.
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.counselling.showIiserLogos}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, showIiserLogos: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-emerald-400 shrink-0 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 rounded-[8px] bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.12] px-3.5 py-3 cursor-pointer transition-colors">
                <span className="flex items-center gap-3 min-w-0">
                  <img
                    src={CHANNEL.portraitUrl}
                    alt={CHANNEL.creatorName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover object-top ring-2 ring-emerald-400/50 shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-white">
                      Show Creator Face Logo
                    </span>
                    <span className="block text-[11px] text-zinc-400">
                      Attach your portrait avatar beside the counselling label.
                    </span>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.counselling.showCreatorFace}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      counselling: { ...prev.counselling, showCreatorFace: e.target.checked },
                    }))
                  }
                  className="w-4 h-4 accent-emerald-400 shrink-0 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* FEATURE LAUNCH EDITOR */}
        {selectedCard === 'feature-launch' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="ad-fl-badge">
                Launch Kicker Label
              </label>
              <input
                id="ad-fl-badge"
                type="text"
                maxLength={60}
                value={draft.featureLaunch.badgeLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: { ...prev.featureLaunch, badgeLabel: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="ad-fl-cta">
                Button Text
              </label>
              <input
                id="ad-fl-cta"
                type="text"
                maxLength={60}
                value={draft.featureLaunch.ctaLabel}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: { ...prev.featureLaunch, ctaLabel: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="ad-fl-headline">
                Headline (Big Font)
              </label>
              <input
                id="ad-fl-headline"
                type="text"
                maxLength={140}
                placeholder="IN-HUNT Is Live"
                value={draft.featureLaunch.headline}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: { ...prev.featureLaunch, headline: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="ad-fl-desc">
                Description
              </label>
              <textarea
                id="ad-fl-desc"
                rows={3}
                maxLength={360}
                value={draft.featureLaunch.description}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: { ...prev.featureLaunch, description: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="ad-fl-highlight">
                Highlight Line (Optional)
              </label>
              <input
                id="ad-fl-highlight"
                type="text"
                maxLength={120}
                placeholder="Direct portals · Live expiry tracking"
                value={draft.featureLaunch.highlightText}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: { ...prev.featureLaunch, highlightText: e.target.value },
                  }))
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="ad-fl-target">
                Target Page
              </label>
              <select
                id="ad-fl-target"
                value={draft.featureLaunch.targetPage}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    featureLaunch: {
                      ...prev.featureLaunch,
                      targetPage: e.target.value as PopupTargetPage,
                    },
                  }))
                }
                className={inputClass}
              >
                {POPUP_TARGET_PAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-zinc-950 text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {draft.featureLaunch.targetPage === 'custom' && (
              <div>
                <label className={labelClass} htmlFor="ad-fl-custom-url">
                  Custom External URL (https://)
                </label>
                <input
                  id="ad-fl-custom-url"
                  type="url"
                  maxLength={512}
                  placeholder="https://..."
                  value={draft.featureLaunch.customUrl}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      featureLaunch: { ...prev.featureLaunch, customUrl: e.target.value },
                    }))
                  }
                  className={inputClass}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Exact live modal preview */}
      <PopupAdModal
        open={previewType !== null}
        config={draft}
        adTypeOverride={previewType ?? undefined}
        onClose={() => setPreviewType(null)}
        onNavigatePage={onNavigatePage}
        isPreview
      />

      <p className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
        <Sparkles className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
        <span>All popup ads are strictly stored at siteConfig/popupAd and enforced by Firestore Security Rules.</span>
      </p>
    </div>
  );
}
