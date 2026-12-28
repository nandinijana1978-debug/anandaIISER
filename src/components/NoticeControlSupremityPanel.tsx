import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Gift,
  Image as ImageIcon,
  Layers,
  Link2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { PageId } from '../data/iatxPortalData';
import {
  NOTICE_ALLOWED_INTERNAL_PAGES,
  NOTICE_AUDIENCE_OPTIONS,
  NOTICE_LAYOUT_OPTIONS,
  NOTICE_RADIUS_OPTIONS,
  NOTICE_SHARED_ASSETS,
  NOTICE_SPAN_OPTIONS,
  NOTICE_THEME_CATALOG,
  getNoticeThemeMeta,
  resolveNoticeAssetUrl,
  type NoticeActionButton,
  type NoticeAudience,
  type NoticeButtonVariant,
  type NoticeCardLayout,
  type NoticeCardRadius,
  type NoticeCardSpan,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
  type NoticeTheme,
} from '../config/noticeControlConfig';
import {
  adminDeleteNotice,
  adminSaveNotice,
  formatFirestoreDate,
  type NoticeRecord,
} from '../services/sparkAdmin';
import { NoticeCard } from './NoticeCard';

interface NoticeControlSupremityPanelProps {
  adminUid: string;
  notices: NoticeRecord[];
  onRefresh: () => Promise<void>;
  onNavigatePage: (page: PageId) => void;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
}

function defaultExpiryDateStr(): string {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function NoticeControlSupremityPanel({
  adminUid,
  notices,
  onRefresh,
  onNavigatePage,
  notify,
}: NoticeControlSupremityPanelProps) {
  const studioRef = useRef<HTMLDivElement | null>(null);

  const [editing, setEditing] = useState<NoticeRecord | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [theme, setTheme] = useState<NoticeTheme>('obsidian-bento');
  const [audience, setAudience] = useState<NoticeAudience>('all');
  const [isOffer, setIsOffer] = useState(false);
  const [offerLabel, setOfferLabel] = useState('Limited Offer');
  const [buttons, setButtons] = useState<NoticeActionButton[]>([]);
  const [cardSpan, setCardSpan] = useState<NoticeCardSpan>('auto');
  const [cardRadius, setCardRadius] = useState<NoticeCardRadius>('rounded');
  const [cardLayout, setCardLayout] = useState<NoticeCardLayout>('standard');
  const [imageAssetKey, setImageAssetKey] = useState('');
  const [imageFit, setImageFit] = useState<NoticeImageFit>('contain');
  const [imageSize, setImageSize] = useState<NoticeImageSize>('md');
  const [imagePosition, setImagePosition] = useState<NoticeImagePosition>('center');
  const [expiryMode, setExpiryMode] = useState<'days' | 'date'>('days');
  const [days, setDays] = useState('7');
  const [dateStr, setDateStr] = useState<string>(defaultExpiryDateStr);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'public' | 'restricted'>('all');

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setLink('');
    setTheme('obsidian-bento');
    setAudience('all');
    setIsOffer(false);
    setOfferLabel('Limited Offer');
    setButtons([]);
    setCardSpan('auto');
    setCardRadius('rounded');
    setCardLayout('standard');
    setImageAssetKey('');
    setImageFit('contain');
    setImageSize('md');
    setImagePosition('center');
    setExpiryMode('days');
    setDays('7');
    setDateStr(defaultExpiryDateStr());
  };

  const loadForEdit = (n: NoticeRecord) => {
    setEditing(n);
    setTitle(n.title);
    setDescription(n.description);
    setLink(n.link);
    setTheme(n.theme);
    setAudience(n.audience);
    setIsOffer(n.isOffer);
    setOfferLabel(n.offerLabel || 'Limited Offer');
    setButtons(n.buttons.map((b) => ({ ...b })));
    setCardSpan(n.cardSpan);
    setCardRadius(n.cardRadius);
    setCardLayout(n.cardLayout);
    setImageAssetKey(n.imageAssetKey);
    setImageFit(n.imageFit);
    setImageSize(n.imageSize);
    setImagePosition(n.imagePosition);
    setExpiryMode('date');
    setDateStr(
      n.expiresAt ? n.expiresAt.toDate().toISOString().slice(0, 10) : defaultExpiryDateStr()
    );
    studioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const addButton = () => {
    if (buttons.length >= 3) return;
    setButtons((prev) => [
      ...prev,
      {
        label: 'Explore Now',
        targetType: 'internal',
        target: 'counselling',
        variant: prev.length === 0 ? 'primary' : 'secondary',
      },
    ]);
  };

  const updateButton = (idx: number, patch: Partial<NoticeActionButton>) => {
    setButtons((prev) =>
      prev.map((btn, i) => {
        if (i !== idx) return btn;
        const next = { ...btn, ...patch };
        if (patch.targetType && patch.targetType !== btn.targetType) {
          next.target = patch.targetType === 'internal' ? 'counselling' : 'https://';
        }
        return next;
      })
    );
  };

  const moveButton = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= buttons.length) return;
    setButtons((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
  };

  const removeButton = (idx: number) => {
    setButtons((prev) => prev.filter((_, i) => i !== idx));
  };

  const previewExpiresAt = useMemo(() => {
    if (expiryMode === 'days') {
      const n = Number(days);
      const safeDays = Number.isFinite(n) && n >= 1 && n <= 365 ? n : 7;
      return Timestamp.fromDate(new Date(Date.now() + safeDays * 24 * 60 * 60 * 1000));
    }
    const parsed = dateStr ? new Date(`${dateStr}T23:59:59`) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      return Timestamp.fromDate(parsed);
    }
    return Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  }, [expiryMode, days, dateStr]);

  const previewNotice: NoticeRecord = useMemo(
    () => ({
      id: editing?.id ?? 'preview',
      collectionName: audience === 'all' ? 'notices' : 'restrictedNotices',
      title: title.trim() || 'IAT 2027 Registration & Counselling Alert',
      description:
        description.trim() ||
        'Preview how your notice card, offer badge, shared homepage asset, and custom redirect buttons appear live on the Notice Board.',
      link: link.trim(),
      theme,
      audience,
      isOffer,
      offerLabel: isOffer ? offerLabel.trim() : '',
      buttons: buttons.filter((b) => b.label.trim().length > 0 && b.target.trim().length > 0),
      cardSpan,
      cardRadius,
      cardLayout,
      imageAssetKey,
      imageFit,
      imageSize,
      imagePosition,
      expiresAt: previewExpiresAt,
      likesCount: editing?.likesCount ?? 14,
      dislikesCount: editing?.dislikesCount ?? 0,
      createdBy: adminUid,
    }),
    [
      editing,
      title,
      description,
      link,
      theme,
      audience,
      isOffer,
      offerLabel,
      buttons,
      cardSpan,
      cardRadius,
      cardLayout,
      imageAssetKey,
      imageFit,
      imageSize,
      imagePosition,
      previewExpiresAt,
      adminUid,
    ]
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let expiresAtDate: Date;
      if (expiryMode === 'days') {
        const daysNum = Number(days);
        if (!Number.isFinite(daysNum) || daysNum < 1 || daysNum > 365) {
          throw new Error('Validity days must be between 1 and 365.');
        }
        expiresAtDate = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000);
      } else {
        if (!dateStr) throw new Error('Please pick an expiry date.');
        expiresAtDate = new Date(`${dateStr}T23:59:59`);
      }

      for (const btn of buttons) {
        const lbl = btn.label.trim();
        const tgt = btn.target.trim();
        if (!lbl) {
          throw new Error('Each custom button needs a short label (or remove empty rows).');
        }
        if (btn.targetType === 'external' && !tgt.startsWith('https://')) {
          throw new Error(`External button "${lbl}" URL must start with https://`);
        }
      }

      await adminSaveNotice(
        adminUid,
        {
          title,
          description,
          link,
          theme,
          audience,
          isOffer,
          offerLabel: isOffer ? offerLabel : '',
          buttons,
          cardSpan,
          cardRadius,
          cardLayout,
          imageAssetKey,
          imageFit,
          imageSize,
          imagePosition,
          expiresAtDate,
        },
        editing
          ? {
              id: editing.id,
              collectionName: editing.collectionName,
              likesCount: editing.likesCount,
              dislikesCount: editing.dislikesCount,
            }
          : undefined
      );

      notify(
        editing
          ? 'Notice updated via Notice Control Supremity.'
          : audience === 'all'
            ? 'Public notice published to /notice-board.'
            : `Targeted offer published (${audience === 'subscribers' ? 'Subscribers Only' : 'Signed-In Users'}).`
      );
      resetForm();
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save notice.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const filteredNotices = useMemo(() => {
    if (listFilter === 'public') return notices.filter((n) => n.collectionName === 'notices');
    if (listFilter === 'restricted') {
      return notices.filter((n) => n.collectionName === 'restrictedNotices');
    }
    return notices;
  }, [notices, listFilter]);

  const halftoneThemes = NOTICE_THEME_CATALOG.filter((t) => t.group === 'halftone');
  const bentoThemes = NOTICE_THEME_CATALOG.filter((t) => t.group === 'bento');
  const activeThemeMeta = getNoticeThemeMeta(theme);

  return (
    <div ref={studioRef} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Composer Column */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-6 space-y-5 min-w-0"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-zinc-200" aria-hidden="true" />
                <span>Notice Control Supremity</span>
              </h2>
              <p className="text-[11.5px] text-zinc-400">
                Publish public notices or targeted offers with custom redirect buttons, 7 themes, layout controls, and zero-copy homepage assets.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-[11px] font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>New Notice</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigatePage('notice-board')}
                className="text-[11px] font-medium text-zinc-200 underline underline-offset-2 hover:text-white cursor-pointer"
              >
                Open Board
              </button>
            </div>
          </div>

          {editing && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11.5px] text-amber-100">
              <span className="truncate">
                Editing: <strong className="text-white">{editing.title}</strong>
              </span>
              <button
                type="button"
                onClick={resetForm}
                className="text-amber-200 hover:text-white shrink-0 cursor-pointer"
                aria-label="Cancel editing"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Core Content */}
          <div className="space-y-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Notice Title <span className="text-red-300">*</span>
              </label>
              <input
                required
                minLength={2}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. IAT 2027 Registration Date Announced"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Description <span className="text-red-300">*</span>
              </label>
              <textarea
                required
                minLength={5}
                maxLength={3000}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write key dates, counselling steps, or offer instructions…"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 resize-y"
              />
            </div>
          </div>

          {/* Offer Mode & Audience Targeting */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.09] p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Gift className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Audience &amp; Offer Mode</span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isOffer}
                  onChange={(e) => setIsOffer(e.target.checked)}
                  className="accent-amber-400 w-3.5 h-3.5"
                />
                <span>Mark as Offer</span>
              </label>
            </div>

            {isOffer && (
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-zinc-300">
                  Offer Badge Label (max 40 chars)
                </label>
                <input
                  maxLength={40}
                  value={offerLabel}
                  onChange={(e) => setOfferLabel(e.target.value)}
                  placeholder="e.g. Subscriber Offer, Limited Seats"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-zinc-300">Who can see this card?</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {NOTICE_AUDIENCE_OPTIONS.map((opt) => {
                  const active = audience === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAudience(opt.id)}
                      className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-black/30 border-white/[0.1] text-zinc-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      <p className="text-[11.5px] font-semibold">{opt.label}</p>
                      <p
                        className={`text-[10px] mt-0.5 leading-snug ${
                          active ? 'text-zinc-700' : 'text-zinc-400'
                        }`}
                      >
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Custom Redirect Buttons (0-3) */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.09] p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                  <span>Custom Action Buttons ({buttons.length}/3)</span>
                </h3>
                <p className="text-[10.5px] text-zinc-400 mt-0.5">
                  Redirect to any portal page or an external HTTPS link.
                </p>
              </div>
              <button
                type="button"
                disabled={buttons.length >= 3}
                onClick={addButton}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-zinc-950 text-[11px] font-semibold hover:bg-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Button</span>
              </button>
            </div>

            {buttons.length > 0 && (
              <div className="space-y-2.5">
                {buttons.map((btn, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-black/35 border border-white/[0.1] p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-5">
                        <input
                          maxLength={36}
                          value={btn.label}
                          onChange={(e) => updateButton(idx, { label: e.target.value })}
                          placeholder="Button label"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <select
                          value={btn.targetType}
                          onChange={(e) =>
                            updateButton(idx, {
                              targetType: e.target.value === 'external' ? 'external' : 'internal',
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                        >
                          <option value="internal">Portal Page</option>
                          <option value="external">HTTPS Link</option>
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          value={btn.variant}
                          onChange={(e) =>
                            updateButton(idx, {
                              variant: e.target.value as NoticeButtonVariant,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                        >
                          <option value="primary">Primary</option>
                          <option value="secondary">Secondary</option>
                          <option value="outline">Outline</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex-1 min-w-[180px]">
                        {btn.targetType === 'internal' ? (
                          <select
                            value={btn.target}
                            onChange={(e) => updateButton(idx, { target: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                          >
                            {NOTICE_ALLOWED_INTERNAL_PAGES.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="url"
                            value={btn.target}
                            onChange={(e) => updateButton(idx, { target: e.target.value })}
                            placeholder="https://example.com"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveButton(idx, -1)}
                          aria-label="Move button up"
                          className="p-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1] text-zinc-200 hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === buttons.length - 1}
                          onClick={() => moveButton(idx, 1)}
                          aria-label="Move button down"
                          className="p-1.5 rounded-lg bg-white/[0.06] border border-white/[0.1] text-zinc-200 hover:bg-white/[0.12] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeButton(idx)}
                          aria-label="Remove button"
                          className="p-1.5 rounded-lg bg-red-500/15 border border-red-400/25 text-red-200 hover:bg-red-500/25 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Theme Picker (Exact 7 Themes) */}
          <div className="space-y-3">
            <p className="text-[11px] font-medium text-zinc-300">Card Theme (7 Total)</p>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
                Classic Halftone
              </p>
              <div className="grid grid-cols-3 gap-2">
                {halftoneThemes.map((t) => {
                  const selected = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      style={t.style}
                      className={`${t.className} rounded-xl p-2.5 text-center text-[11px] font-semibold text-white cursor-pointer transition-all ${
                        selected ? 'ring-2 ring-white scale-[1.01]' : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {t.label.replace(' Halftone', '')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-zinc-500">
                Quick Guidance Bento Themes
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {bentoThemes.map((t) => {
                  const selected = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      style={t.style}
                      className={`${t.className} rounded-xl p-2.5 text-center text-[11px] font-semibold cursor-pointer transition-all ${
                        t.isLightSurface ? 'text-slate-950' : 'text-white'
                      } ${selected ? 'ring-2 ring-white scale-[1.01]' : 'opacity-80 hover:opacity-100'}`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Card Look Controls */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.09] p-3.5 sm:p-4 space-y-3.5">
            <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
              <span>Card Look &amp; Layout</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400">Card Span</label>
                <div className="grid grid-cols-2 gap-1">
                  {NOTICE_SPAN_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCardSpan(opt.id)}
                      className={`py-1.5 px-2 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                        cardSpan === opt.id
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-black/30 text-zinc-300 border-white/[0.1] hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400">Corner Radius</label>
                <div className="grid grid-cols-3 gap-1">
                  {NOTICE_RADIUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCardRadius(opt.id)}
                      className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                        cardRadius === opt.id
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-black/30 text-zinc-300 border-white/[0.1] hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400">Card Layout</label>
                <div className="grid grid-cols-2 gap-1">
                  {NOTICE_LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCardLayout(opt.id)}
                      className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                        cardLayout === opt.id
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-black/30 text-zinc-300 border-white/[0.1] hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Shared Homepage Asset Picker (Zero Copy) */}
          <div className="rounded-xl bg-white/[0.025] border border-white/[0.09] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                <span>Homepage Image Picker</span>
              </h3>
              <span className="font-mono text-[10px] text-zinc-400">
                Calls /assets/aistudio directly (0 copies)
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-56 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => setImageAssetKey('')}
                className={`rounded-xl border p-2 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition-all min-h-[74px] ${
                  imageAssetKey === ''
                    ? 'bg-white text-zinc-950 border-white ring-1 ring-white'
                    : 'bg-black/35 text-zinc-300 border-white/[0.12] hover:bg-white/[0.08]'
                }`}
              >
                <X className="w-4 h-4" aria-hidden="true" />
                <span className="text-[10px] font-semibold leading-tight">No Image</span>
              </button>

              {NOTICE_SHARED_ASSETS.map((asset) => {
                const selected = imageAssetKey === asset.key;
                const thumbUrl = resolveNoticeAssetUrl(asset.key);
                return (
                  <button
                    key={asset.key}
                    type="button"
                    title={`${asset.label} (${asset.category})`}
                    onClick={() => setImageAssetKey(asset.key)}
                    className={`rounded-xl border overflow-hidden flex flex-col cursor-pointer transition-all text-left min-h-[74px] ${
                      selected
                        ? 'border-white ring-2 ring-white bg-white/10'
                        : 'border-white/[0.12] bg-black/35 hover:border-white/35'
                    }`}
                  >
                    <div className="h-12 w-full bg-black/40 flex items-center justify-center overflow-hidden">
                      <img
                        src={thumbUrl}
                        alt={asset.label}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-contain p-1"
                      />
                    </div>
                    <span className="px-1.5 py-1 text-[9.5px] font-medium text-zinc-200 truncate w-full">
                      {asset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {imageAssetKey && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/[0.08]">
                <div className="space-y-1">
                  <label className="text-[10.5px] text-zinc-400">Image Fit</label>
                  <div className="grid grid-cols-2 gap-1">
                    {(['contain', 'cover'] as NoticeImageFit[]).map((fit) => (
                      <button
                        key={fit}
                        type="button"
                        onClick={() => setImageFit(fit)}
                        className={`py-1.5 rounded-lg text-[10.5px] font-semibold border capitalize cursor-pointer ${
                          imageFit === fit
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-black/30 text-zinc-300 border-white/[0.1]'
                        }`}
                      >
                        {fit}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10.5px] text-zinc-400">Image Size</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['sm', 'md', 'lg'] as NoticeImageSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setImageSize(sz)}
                        className={`py-1.5 rounded-lg text-[10.5px] font-semibold border uppercase cursor-pointer ${
                          imageSize === sz
                            ? 'bg-white text-zinc-950 border-white'
                            : 'bg-black/30 text-zinc-300 border-white/[0.1]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10.5px] text-zinc-400">Image Position</label>
                  <select
                    value={imagePosition}
                    onChange={(e) => setImagePosition(e.target.value as NoticeImagePosition)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white"
                  >
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom-right">Bottom Right</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Optional Legacy Link + Auto-Expiry */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-zinc-300">
                Fallback Official Link (optional https://)
              </label>
              <input
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Used only if no custom buttons are set"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-zinc-300">Auto-Expiry</label>
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/[0.05] border border-white/[0.08] shrink-0">
                  <button
                    type="button"
                    onClick={() => setExpiryMode('days')}
                    className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                      expiryMode === 'days' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                    }`}
                  >
                    Days
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpiryMode('date')}
                    className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                      expiryMode === 'date' ? 'bg-white text-zinc-950' : 'text-zinc-400'
                    }`}
                  >
                    Date
                  </button>
                </div>

                {expiryMode === 'days' ? (
                  <input
                    type="number"
                    min={1}
                    max={365}
                    required
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white"
                  />
                ) : (
                  <input
                    type="date"
                    required
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-w-[180px] py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
            >
              {saving
                ? editing
                  ? 'Saving Changes…'
                  : 'Publishing…'
                : editing
                  ? 'Save Changes'
                  : audience === 'all'
                    ? 'Publish Notice'
                    : 'Publish Targeted Offer'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* Live Sticky Preview Column */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3 min-w-0">
          <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-zinc-300">
                Live Card Preview
              </p>
              <span className="font-mono text-[10px] text-zinc-400">
                {activeThemeMeta.label}
              </span>
            </div>

            <div className="rounded-xl bg-[#070709] border border-white/[0.06] p-3">
              <NoticeCard notice={previewNotice} isPreview showAudienceBadge />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-zinc-400 pt-1">
              <span>
                Span: <strong className="text-zinc-200">{cardSpan}</strong> · Radius:{' '}
                <strong className="text-zinc-200">{cardRadius}</strong> · Layout:{' '}
                <strong className="text-zinc-200">{cardLayout}</strong>
              </span>
              <span className="truncate max-w-full">
                Asset:{' '}
                <strong className="text-zinc-200">
                  {imageAssetKey ? `aistudio/${imageAssetKey.slice(0, 18)}…` : 'None'}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Published Notices List */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white">
            Published Notices &amp; Offers ({filteredNotices.length})
          </h2>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'public', label: 'Public' },
                { id: 'restricted', label: 'Restricted' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setListFilter(f.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  listFilter === f.id ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredNotices.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No notices match this filter yet. Publish one above to see it live on /notice-board.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredNotices.map((n) => {
              const isExpired = !n.expiresAt || n.expiresAt.toMillis() <= Date.now();
              const tMeta = getNoticeThemeMeta(n.theme);
              const isLight = tMeta.isLightSurface;
              return (
                <div
                  key={`${n.collectionName}:${n.id}`}
                  style={tMeta.style}
                  className={`${tMeta.className} rounded-xl border p-3.5 sm:p-4 flex items-start justify-between gap-3 text-xs min-w-0 ${
                    isExpired ? 'opacity-55' : ''
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p
                        className={`font-display font-bold text-sm break-words ${
                          isLight ? 'text-slate-950' : 'text-white'
                        }`}
                      >
                        {n.title}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase">
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          isLight
                            ? 'bg-slate-900/10 border-slate-900/20 text-slate-900'
                            : 'bg-black/35 border-white/15 text-zinc-200'
                        }`}
                      >
                        {tMeta.label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          isLight
                            ? 'bg-slate-900/10 border-slate-900/20 text-slate-900'
                            : 'bg-black/35 border-white/15 text-zinc-200'
                        }`}
                      >
                        {n.audience === 'subscribers'
                          ? 'Subscribers'
                          : n.audience === 'signed_in'
                            ? 'Signed-In'
                            : 'All Students'}
                      </span>
                      {n.isOffer && n.offerLabel && (
                        <span
                          className={`px-1.5 py-0.5 rounded border ${
                            isLight
                              ? 'bg-slate-950 text-amber-200 border-slate-950'
                              : 'bg-amber-400/20 text-amber-200 border-amber-300/35'
                          }`}
                        >
                          {n.offerLabel}
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded border ${
                          isExpired
                            ? 'bg-red-500/20 border-red-400/30 text-red-200'
                            : isLight
                              ? 'bg-emerald-700/20 border-emerald-700/35 text-emerald-950'
                              : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'
                        }`}
                      >
                        {isExpired ? 'Expired' : 'Active'}
                      </span>
                    </div>

                    <p
                      className={`line-clamp-2 break-words ${
                        isLight ? 'text-slate-900/85' : 'text-zinc-200/85'
                      }`}
                    >
                      {n.description}
                    </p>

                    <p
                      className={`font-mono text-[10px] break-words ${
                        isLight ? 'text-slate-800' : 'text-zinc-300/80'
                      }`}
                    >
                      Expires {formatFirestoreDate(n.expiresAt)} · {n.buttons.length} btn ·{' '}
                      {n.imageAssetKey ? 'Image' : 'Text only'} · {n.likesCount}👍 {n.dislikesCount}👎
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadForEdit(n)}
                      aria-label={`Edit notice ${n.title}`}
                      className={`p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border cursor-pointer ${
                        isLight
                          ? 'bg-white/75 border-slate-900/20 text-slate-900 hover:bg-white'
                          : 'bg-black/30 border-white/15 text-zinc-100 hover:bg-white/15'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === n.id}
                      onClick={async () => {
                        setDeletingId(n.id);
                        try {
                          await adminDeleteNotice(adminUid, n.id, n.title, n.collectionName);
                          if (editing?.id === n.id) resetForm();
                          notify('Notice deleted.');
                          await onRefresh();
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Delete failed.', 'err');
                        } finally {
                          setDeletingId(null);
                        }
                      }}
                      aria-label={`Delete notice ${n.title}`}
                      className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-black/35 border border-red-400/25 hover:bg-red-500/30 text-red-200 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
