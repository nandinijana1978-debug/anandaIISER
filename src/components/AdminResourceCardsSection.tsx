import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  Moon,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  NOTICE_ALLOWED_INTERNAL_PAGES,
  NOTICE_LAYOUT_OPTIONS,
  NOTICE_RADIUS_OPTIONS,
  NOTICE_SHARED_ASSETS,
  NOTICE_SPAN_OPTIONS,
  NOTICE_THEME_CATALOG,
  getNoticeThemeMeta,
  resolveNoticeAssetUrl,
  type NoticeButtonTargetType,
  type NoticeCardLayout,
  type NoticeCardRadius,
  type NoticeCardSpan,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
} from '../config/noticeControlConfig';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import {
  formatFirestoreDate,
  type AdminUserRow,
  type ManagedSubscription,
} from '../services/sparkAdmin';
import {
  adminCreateSharedResourceCard,
  adminDeleteSharedResourceCard,
  adminLoadAllSharedResourceCards,
  adminUpdateSharedResourceCard,
  isResourceCardExpired,
  isValidResourceCardTarget,
  type ResourceCardAudience,
  type ResourceCardButton,
  type ResourceCardDesign,
  type ResourceCardTheme,
  type SharedResourceCard,
} from '../services/sharedResourceCards';
import { SharedResourceCardView } from './SharedResourceCardView';

interface AdminResourceCardsSectionProps {
  adminUid: string;
  users: AdminUserRow[];
  subs: ManagedSubscription[];
  onNotify: (msg: string) => void;
}

function makeEmptyButton(index: number): ResourceCardButton {
  return {
    id: `btn_${Date.now()}_${index}`,
    label: '',
    note: '',
    url: 'https://',
    targetType: 'external',
  };
}

function defaultExpiryDateStr(): string {
  return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const DESIGN_OPTIONS: { id: ResourceCardDesign; label: string; hint: string }[] = [
  { id: 'banner', label: 'Crown Spotlight', hint: 'Silver crown, sharp badge & pink CTA' },
  { id: 'compact', label: 'Spec Selector', hint: 'Radio link list, details & solid CTA' },
  { id: 'toggle', label: 'Segmented Switch', hint: 'Top tab switcher & contrast CTA' },
  { id: 'split', label: 'Starburst Checklist', hint: 'Starburst emblem, + list & pink CTA' },
];

export function AdminResourceCardsSection({
  adminUid,
  users,
  subs,
  onNotify,
}: AdminResourceCardsSectionProps) {
  const [step, setStep] = useState<'build' | 'recipients'>('build');

  // Card draft fields (existing + appended Notice Control Supremity-style controls)
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [design, setDesign] = useState<ResourceCardDesign>('banner');
  const [theme, setTheme] = useState<ResourceCardTheme>('white');
  const [buttons, setButtons] = useState<ResourceCardButton[]>([
    { id: 'btn_1', label: 'Open Document', note: '', url: 'https://', targetType: 'external' },
  ]);
  const [badgeLabel, setBadgeLabel] = useState('');
  const [expiryMode, setExpiryMode] = useState<'none' | 'days' | 'date'>('none');
  const [expiryDays, setExpiryDays] = useState('14');
  const [expiryDateStr, setExpiryDateStr] = useState<string>(defaultExpiryDateStr);
  const [cardSpan, setCardSpan] = useState<NoticeCardSpan>('auto');
  const [cardRadius, setCardRadius] = useState<NoticeCardRadius>('rounded');
  const [cardLayout, setCardLayout] = useState<NoticeCardLayout>('standard');
  const [imageAssetKey, setImageAssetKey] = useState('');
  const [imageFit, setImageFit] = useState<NoticeImageFit>('contain');
  const [imageSize, setImageSize] = useState<NoticeImageSize>('md');
  const [imagePosition, setImagePosition] = useState<NoticeImagePosition>('center');

  // Recipient step
  const [audienceMode, setAudienceMode] = useState<ResourceCardAudience>('selected');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sending, setSending] = useState(false);

  // Sent cards manager
  const [sentCards, setSentCards] = useState<SharedResourceCard[]>([]);
  const [loadingSent, setLoadingSent] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<SharedResourceCard | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  const subscriberUidSet = useMemo(() => {
    const set = new Set<string>();
    for (const s of subs) {
      if (s.productId === PAYMENT_CONFIG.product.id && s.status === 'active') {
        set.add(s.userId);
      }
    }
    return set;
  }, [subs]);

  const activeSubscriberCount = useMemo(
    () => users.filter((u) => subscriberUidSet.has(u.uid)).length,
    [users, subscriberUidSet]
  );

  const userLabelByUid = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) {
      map.set(u.uid, u.displayName || u.email || u.uid);
    }
    return map;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const loadSentCards = useCallback(async () => {
    setLoadingSent(true);
    try {
      const list = await adminLoadAllSharedResourceCards();
      setSentCards(list);
    } catch {
      // ignore read warning silently; toast shown on actions
    } finally {
      setLoadingSent(false);
    }
  }, []);

  useEffect(() => {
    void loadSentCards();
  }, [loadSentCards]);

  const resolvedExpiresAtDate = useMemo<Date | null>(() => {
    if (expiryMode === 'none') return null;
    if (expiryMode === 'days') {
      const n = Number(expiryDays);
      if (!Number.isFinite(n) || n < 1 || n > 365) return null;
      return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
    }
    if (!expiryDateStr) return null;
    const d = new Date(`${expiryDateStr}T23:59:59`);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [expiryMode, expiryDays, expiryDateStr]);

  const resetBuilder = () => {
    setEditingCard(null);
    setTitle('');
    setDescription('');
    setDesign('banner');
    setTheme('white');
    setButtons([
      { id: `btn_${Date.now()}`, label: 'Open Document', note: '', url: 'https://', targetType: 'external' },
    ]);
    setBadgeLabel('');
    setExpiryMode('none');
    setExpiryDays('14');
    setExpiryDateStr(defaultExpiryDateStr());
    setCardSpan('auto');
    setCardRadius('rounded');
    setCardLayout('standard');
    setImageAssetKey('');
    setImageFit('contain');
    setImageSize('md');
    setImagePosition('center');
    setSelectedUids([]);
    setAudienceMode('selected');
    setSearchQuery('');
    setStep('build');
  };

  const handleAddButton = () => {
    if (buttons.length >= 3) return;
    setButtons((prev) => [...prev, makeEmptyButton(prev.length + 1)]);
  };

  const handleRemoveButton = (idx: number) => {
    if (buttons.length <= 1) return;
    setButtons((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateButton = (
    idx: number,
    patch: Partial<Pick<ResourceCardButton, 'label' | 'note' | 'url' | 'targetType'>>
  ) => {
    setButtons((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        const next: ResourceCardButton = { ...b, ...patch };
        if (patch.targetType && patch.targetType !== (b.targetType ?? 'external')) {
          next.url = patch.targetType === 'internal' ? 'counselling' : 'https://';
        }
        return next;
      })
    );
  };

  const validateBuildStep = (): boolean => {
    if (title.trim().length < 2) {
      onNotify('Enter a card title (at least 2 characters) before proceeding.');
      return false;
    }
    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      const tType: NoticeButtonTargetType = btn.targetType === 'internal' ? 'internal' : 'external';
      if (!btn.label.trim()) {
        onNotify(`Add a button label for Button ${i + 1} before proceeding.`);
        return false;
      }
      if (!isValidResourceCardTarget(btn.url, tType)) {
        onNotify(
          tType === 'internal'
            ? `Button ${i + 1} needs a valid portal page selection.`
            : `Button ${i + 1} needs a valid https:// link before proceeding.`
        );
        return false;
      }
    }
    if (expiryMode === 'days') {
      const n = Number(expiryDays);
      if (!Number.isFinite(n) || n < 1 || n > 365) {
        onNotify('Expiry days must be between 1 and 365.');
        return false;
      }
    } else if (expiryMode === 'date' && !resolvedExpiresAtDate) {
      onNotify('Please choose a valid expiry date.');
      return false;
    }
    return true;
  };

  const handleProceed = () => {
    if (!validateBuildStep()) return;
    setStep('recipients');
  };

  const toggleUserSelection = (uid: string) => {
    setAudienceMode('selected');
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectAllSubscribers = () => {
    setAudienceMode('all_subscribers');
    setSelectedUids(users.filter((u) => subscriberUidSet.has(u.uid)).map((u) => u.uid));
  };

  const handleSelectAllUsers = () => {
    setAudienceMode('all_users');
    setSelectedUids(users.map((u) => u.uid));
  };

  const handleStartFullEdit = (card: SharedResourceCard) => {
    setEditingCard(card);
    setTitle(card.title);
    setDescription(card.description);
    setDesign(card.design);
    setTheme(card.theme);
    setButtons(
      card.buttons.length > 0
        ? card.buttons.map((b) => ({
            ...b,
            targetType: b.targetType === 'internal' ? 'internal' : 'external',
          }))
        : [makeEmptyButton(1)]
    );
    setBadgeLabel(card.badgeLabel || '');
    if (card.expiresAt) {
      const expDate =
        card.expiresAt instanceof Date
          ? card.expiresAt
          : typeof card.expiresAt.toDate === 'function'
            ? card.expiresAt.toDate()
            : null;
      if (expDate && !Number.isNaN(expDate.getTime())) {
        setExpiryMode('date');
        setExpiryDateStr(expDate.toISOString().slice(0, 10));
      } else {
        setExpiryMode('none');
      }
    } else {
      setExpiryMode('none');
    }
    setCardSpan(card.cardSpan);
    setCardRadius(card.cardRadius);
    setCardLayout(card.cardLayout);
    setImageAssetKey(card.imageAssetKey);
    setImageFit(card.imageFit);
    setImageSize(card.imageSize);
    setImagePosition(card.imagePosition);

    setAudienceMode(card.audience);
    if (card.audience === 'all_users') {
      setSelectedUids(users.map((u) => u.uid));
    } else if (card.audience === 'all_subscribers') {
      setSelectedUids(users.filter((u) => subscriberUidSet.has(u.uid)).map((u) => u.uid));
    } else {
      setSelectedUids([...card.recipientIds]);
    }
    setSearchQuery('');
    setStep('build');
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSendOrSaveCard = async () => {
    if (!validateBuildStep()) {
      setStep('build');
      return;
    }
    if (audienceMode === 'selected' && selectedUids.length === 0) {
      onNotify('Select at least one user, or pick Send to All Subscribers / All Users.');
      return;
    }
    setSending(true);
    try {
      const payload = {
        title,
        description,
        design,
        theme,
        audience: audienceMode,
        recipientIds: selectedUids,
        buttons,
        badgeLabel,
        expiresAtDate: resolvedExpiresAtDate,
        cardSpan,
        cardRadius,
        cardLayout,
        imageAssetKey,
        imageFit,
        imageSize,
        imagePosition,
      };

      if (editingCard) {
        const updated = await adminUpdateSharedResourceCard(editingCard.id, payload);
        setSentCards((prev) =>
          prev.map((c) => (c.id === editingCard.id ? { ...c, ...updated } : c))
        );
        const cardTitle = payload.title.trim();
        resetBuilder();
        onNotify(`Saved full updates for "${cardTitle}".`);
        return;
      }

      const created = await adminCreateSharedResourceCard({
        adminUid,
        ...payload,
      });
      setSentCards((prev) => [created, ...prev]);
      resetBuilder();
      onNotify(
        audienceMode === 'all_users'
          ? 'Resource card sent to All Users (visible in II Resource Board).'
          : audienceMode === 'all_subscribers'
            ? 'Resource card sent to All Subscribers (visible in II Resource Board).'
            : `Resource card sent to ${selectedUids.length} selected user(s).`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : editingCard
            ? 'Could not save resource card changes.'
            : 'Could not send resource card.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    setDeletingId(cardId);
    try {
      await adminDeleteSharedResourceCard(cardId);
      setSentCards((prev) => prev.filter((c) => c.id !== cardId));
      if (editingCard?.id === cardId) {
        resetBuilder();
      }
      onNotify('Resource card removed from II Resource Board.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete resource card.');
    } finally {
      setDeletingId(null);
    }
  };

  const recipientSummaryLabel =
    audienceMode === 'all_users'
      ? `All Registered Users (${users.length})`
      : audienceMode === 'all_subscribers'
        ? `All Active Subscribers (${activeSubscriberCount})`
        : `${selectedUids.length} manually selected user${selectedUids.length === 1 ? '' : 's'}`;

  const halftoneThemes = NOTICE_THEME_CATALOG.filter((t) => t.group === 'halftone');
  const bentoThemes = NOTICE_THEME_CATALOG.filter((t) => t.group === 'bento');
  const activeThemeLabel =
    theme === 'white'
      ? 'White'
      : theme === 'dark'
        ? 'Dark'
        : getNoticeThemeMeta(theme).label;

  return (
    <div ref={topRef} className="space-y-6 scroll-mt-24">
      {/* Header */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <FolderKanban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Admin-Only Builder · II Resource Board</span>
          </p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            {editingCard ? 'Edit Custom Resource Card' : 'Create & Send Custom Resource Cards'}
          </h2>
          <p className="text-xs text-zinc-400">
            Keep the 4 classic presets with 1–3 external or portal-page buttons, 9 card-scoped themes, optional badge &amp; expiry, layout controls, zero-copy homepage assets, and full post-send editing.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/[0.1] shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setStep('build')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
              step === 'build' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            1. Design Card
          </button>
          <button
            type="button"
            onClick={handleProceed}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
              step === 'recipients'
                ? editingCard
                  ? 'bg-emerald-400 text-zinc-950'
                  : 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {editingCard ? '2. Access & Save' : '2. Recipients'}
          </button>
        </div>
      </div>

      {editingCard && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-100">
          <span className="truncate">
            Editing full card: <strong className="text-white">{editingCard.title}</strong>
          </span>
          <button
            type="button"
            onClick={resetBuilder}
            className="inline-flex items-center gap-1 text-amber-200 hover:text-white font-semibold shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cancel Edit</span>
          </button>
        </div>
      )}

      {/* STEP 1: BUILD & LIVE PREVIEW */}
      {step === 'build' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Form */}
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-5 min-w-0">
            {/* Design Selector */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-200 block">
                Card Design Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DESIGN_OPTIONS.map((opt) => {
                  const active = design === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDesign(opt.id)}
                      className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-white/[0.04] text-zinc-200 border-white/[0.1] hover:bg-white/[0.08]'
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`text-[10.5px] mt-0.5 leading-snug ${
                          active ? 'text-zinc-600' : 'text-zinc-400'
                        }`}
                      >
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card Theme (Existing White/Dark + 7 Notice Themes) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-200">
                  Card Theme (9 Total · card only)
                </label>
                <span className="text-[10.5px] font-mono text-zinc-500">
                  Does not affect the rest of the page
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/40 border border-white/[0.1]">
                <button
                  type="button"
                  onClick={() => setTheme('white')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    theme === 'white' ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>White Theme</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    theme === 'dark'
                      ? 'bg-zinc-800 text-white border border-white/20'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dark Theme</span>
                </button>
              </div>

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

            {/* Title & Description */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="rc-title" className="text-xs font-semibold text-zinc-200 block">
                  Card Title <span className="text-red-300">*</span>
                </label>
                <input
                  id="rc-title"
                  type="text"
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. IAT 2027 Counselling Document Pack"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="rc-desc" className="text-xs font-semibold text-zinc-200 block">
                  What is this card about?
                </label>
                <textarea
                  id="rc-desc"
                  rows={3}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Explain what documents or links are included and how students should use them…"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35 resize-y"
                />
              </div>
            </div>

            {/* Optional Badge Label & Expiry */}
            <div className="rounded-xl bg-white/[0.025] border border-white/[0.09] p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label htmlFor="rc-badge" className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                  <span>Optional Badge Label</span>
                </label>
                <input
                  id="rc-badge"
                  type="text"
                  maxLength={40}
                  value={badgeLabel}
                  onChange={(e) => setBadgeLabel(e.target.value)}
                  placeholder="e.g. Exam Pack, New Guide"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                  <span>Optional Expiry</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/40 border border-white/[0.1] shrink-0">
                    {(
                      [
                        { id: 'none', label: 'Never' },
                        { id: 'days', label: 'Days' },
                        { id: 'date', label: 'Date' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setExpiryMode(m.id)}
                        className={`px-2 py-1 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                          expiryMode === m.id ? 'bg-white text-zinc-950' : 'text-zinc-400'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {expiryMode === 'days' && (
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={expiryDays}
                      onChange={(e) => setExpiryDays(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white"
                    />
                  )}
                  {expiryMode === 'date' && (
                    <input
                      type="date"
                      value={expiryDateStr}
                      onChange={(e) => setExpiryDateStr(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0b0b0e] border border-white/[0.12] text-xs text-white"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons Editor (default 1, max 3; External HTTPS or Internal Portal Page) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-200">
                    Action Buttons ({buttons.length}/3)
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Each button can open an external HTTPS link or redirect to any internal portal page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddButton}
                  disabled={buttons.length >= 3}
                  aria-label="Add another action button"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/[0.14] text-xs font-semibold text-white hover:bg-white/[0.16] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Button</span>
                </button>
              </div>

              <div className="space-y-3">
                {buttons.map((btn, idx) => {
                  const tType: NoticeButtonTargetType =
                    btn.targetType === 'internal' ? 'internal' : 'external';
                  return (
                    <div
                      key={btn.id}
                      className="rounded-xl bg-white/[0.03] border border-white/[0.1] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                          Button {idx + 1}
                        </span>
                        {buttons.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveButton(idx)}
                            className="inline-flex items-center gap-1 text-[11px] text-red-300 hover:text-red-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          maxLength={60}
                          value={btn.label}
                          onChange={(e) => handleUpdateButton(idx, { label: e.target.value })}
                          placeholder="Button name (e.g. Open Guide)"
                          className="sm:col-span-5 px-3 py-2 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                        />
                        <select
                          value={tType}
                          onChange={(e) =>
                            handleUpdateButton(idx, {
                              targetType: e.target.value === 'internal' ? 'internal' : 'external',
                            })
                          }
                          className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-white/35"
                        >
                          <option value="external">HTTPS Link</option>
                          <option value="internal">Portal Page</option>
                        </select>
                        {tType === 'internal' ? (
                          <select
                            value={btn.url}
                            onChange={(e) => handleUpdateButton(idx, { url: e.target.value })}
                            className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-[#0d0d11] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-white/35"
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
                            maxLength={512}
                            value={btn.url}
                            onChange={(e) => handleUpdateButton(idx, { url: e.target.value })}
                            placeholder="https://drive.google.com/..."
                            className="sm:col-span-4 px-3 py-2 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                          />
                        )}
                      </div>

                      <input
                        type="text"
                        maxLength={200}
                        value={btn.note}
                        onChange={(e) => handleUpdateButton(idx, { note: e.target.value })}
                        placeholder="Optional note: what this button/document is about"
                        className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card Look & Layout Controls */}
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
                  <label className="text-[11px] text-zinc-400">Image Layout</label>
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

            {/* Zero-Copy Shared Homepage Asset Picker */}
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

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5">
              {editingCard ? (
                <button
                  type="button"
                  onClick={resetBuilder}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-semibold text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
                >
                  Cancel Edit
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={handleProceed}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs sm:text-sm font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <span>{editingCard ? 'Proceed to Access & Save' : 'Proceed'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Live Card Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3 lg:sticky lg:top-24 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                Live Card Preview
              </p>
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-300">
                {design} · {activeThemeLabel}
              </span>
            </div>

            <div className="rounded-2xl bg-[#09090b] border border-dashed border-white/[0.12] p-3.5 sm:p-4">
              <SharedResourceCardView
                title={title}
                description={description}
                design={design}
                theme={theme}
                buttons={buttons}
                badgeLabel={badgeLabel}
                expiresAt={resolvedExpiresAtDate}
                cardRadius={cardRadius}
                cardLayout={cardLayout}
                imageAssetKey={imageAssetKey}
                imageFit={imageFit}
                imageSize={imageSize}
                imagePosition={imagePosition}
                preview
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-zinc-500">
              <span>
                Span: <strong className="text-zinc-300">{cardSpan}</strong> · Radius:{' '}
                <strong className="text-zinc-300">{cardRadius}</strong> · Layout:{' '}
                <strong className="text-zinc-300">{cardLayout}</strong>
              </span>
              <span className="truncate max-w-full">
                Asset:{' '}
                <strong className="text-zinc-300">
                  {imageAssetKey ? `aistudio/${imageAssetKey.slice(0, 16)}…` : 'None'}
                </strong>
              </span>
            </div>

            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Redirects are disabled in preview mode. Students see this exact card inside their profile under <strong className="text-zinc-300">II Resource Board</strong>.
            </p>
          </div>
        </div>
      ) : (
        /* STEP 2: SELECT RECIPIENTS & SEND / SAVE FULL EDIT */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>{editingCard ? 'Update Recipients & Save Card' : 'Choose Recipients'}</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {editingCard
                    ? `Confirm who can view "${title.trim() || editingCard.title}" and save all content/design changes.`
                    : 'Send to all subscribers, all users, or pick individual accounts manually.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep('build')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Design</span>
              </button>
            </div>

            {/* Shortcut Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleSelectAllSubscribers}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  audienceMode === 'all_subscribers'
                    ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                    : 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200 hover:bg-emerald-500/20'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Send to All Subscribers ({activeSubscriberCount})</span>
              </button>
              <button
                type="button"
                onClick={handleSelectAllUsers}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  audienceMode === 'all_users'
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-white/[0.06] border-white/[0.14] text-zinc-100 hover:bg-white/[0.12]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Send to All Users ({users.length})</span>
              </button>
            </div>

            {/* Search + Manual User Checklist */}
            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search users by name, email or UID…"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAudienceMode('selected');
                    setSelectedUids([]);
                  }}
                  className="text-[11px] text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer self-start sm:self-center"
                >
                  Clear selection
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {filteredUsers.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-4 text-center">No matching users found.</p>
                ) : (
                  filteredUsers.map((u) => {
                    const isSub = subscriberUidSet.has(u.uid);
                    const isChecked =
                      audienceMode === 'all_users' ||
                      (audienceMode === 'all_subscribers' && isSub) ||
                      selectedUids.includes(u.uid);

                    return (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => toggleUserSelection(u.uid)}
                        className={`w-full text-left rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-white/[0.1] border-white/30'
                            : 'bg-white/[0.02] border-white/[0.08] hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              isChecked
                                ? 'bg-white border-white text-zinc-950'
                                : 'border-zinc-500 bg-transparent'
                            }`}
                          >
                            {isChecked && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {u.displayName || 'Unnamed Student'}
                            </p>
                            <p className="text-[11px] text-zinc-400 truncate">{u.email}</p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${
                            isSub
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                              : 'bg-white/[0.05] border-white/[0.1] text-zinc-400'
                          }`}
                        >
                          {isSub ? 'Subscriber' : 'Free'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-zinc-300">
                Target: <strong className="text-white">{recipientSummaryLabel}</strong>
              </p>
              <button
                type="button"
                disabled={sending || (audienceMode === 'selected' && selectedUids.length === 0)}
                onClick={() => void handleSendOrSaveCard()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs sm:text-sm font-bold hover:bg-emerald-400 transition-colors cursor-pointer disabled:opacity-50"
              >
                {editingCard ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {sending
                    ? editingCard
                      ? 'Saving…'
                      : 'Sending…'
                    : editingCard
                      ? 'Save All Changes'
                      : 'Send Resource Card'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
              {editingCard ? 'Updated Card Preview' : 'Final Card Preview'}
            </p>
            <div className="rounded-2xl bg-[#09090b] border border-dashed border-white/[0.12] p-3.5 sm:p-4">
              <SharedResourceCardView
                title={title}
                description={description}
                design={design}
                theme={theme}
                buttons={buttons}
                badgeLabel={badgeLabel}
                expiresAt={resolvedExpiresAtDate}
                cardRadius={cardRadius}
                cardLayout={cardLayout}
                imageAssetKey={imageAssetKey}
                imageFit={imageFit}
                imageSize={imageSize}
                imagePosition={imagePosition}
                preview
              />
            </div>
          </div>
        </div>
      )}

      {/* SENT CARDS MANAGER */}
      <div className="rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-white">
            Sent Resource Cards ({sentCards.length})
          </h3>
          {loadingSent && (
            <span className="text-[11px] font-mono text-zinc-400">Loading…</span>
          )}
        </div>

        {sentCards.length === 0 ? (
          <p className="text-xs text-zinc-400">
            No custom resource cards have been sent yet. Build one above and click Proceed to share it.
          </p>
        ) : (
          <div className="space-y-2.5">
            {sentCards.map((card) => {
              const isEditingThis = editingCard?.id === card.id;
              const expired = isResourceCardExpired(card);
              const recipientNames =
                card.audience === 'selected'
                  ? card.recipientIds.slice(0, 3).map((uid) => userLabelByUid.get(uid) || uid)
                  : [];
              const extraCount =
                card.audience === 'selected' ? Math.max(0, card.recipientIds.length - 3) : 0;
              const cardThemeLabel =
                card.theme === 'white'
                  ? 'White'
                  : card.theme === 'dark'
                    ? 'Dark'
                    : getNoticeThemeMeta(card.theme).label;

              return (
                <div
                  key={card.id}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isEditingThis
                      ? 'bg-emerald-500/[0.06] border-emerald-400/50'
                      : expired
                        ? 'bg-white/[0.02] border-red-400/25 opacity-75'
                        : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-display text-sm font-bold text-white break-words">
                        {card.title}
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-300">
                        {card.design} · {cardThemeLabel}
                      </span>
                      {card.badgeLabel && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/30 text-[10px] font-mono text-amber-200">
                          {card.badgeLabel}
                        </span>
                      )}
                      {expired && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-400/30 text-[10px] font-mono text-red-200">
                          Expired
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-200">
                        {card.audience === 'all_users'
                          ? 'All Users'
                          : card.audience === 'all_subscribers'
                            ? 'All Subscribers'
                            : `${card.recipientIds.length} User(s)`}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {card.buttons
                        .map((b) => (b.targetType === 'internal' ? `${b.label} (/${b.url})` : b.label))
                        .join(' · ')}{' '}
                      · Sent {formatFirestoreDate(card.createdAt)}
                      {card.expiresAt ? ` · Expires ${formatFirestoreDate(card.expiresAt)}` : ''}
                      {card.imageAssetKey ? ' · Image' : ''}
                    </p>
                    {card.audience === 'selected' && recipientNames.length > 0 && (
                      <p className="text-[11px] text-zinc-500 truncate">
                        Access: {recipientNames.join(', ')}
                        {extraCount > 0 ? ` +${extraCount} more` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartFullEdit(card)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        isEditingThis
                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                          : 'bg-white/[0.06] border-white/[0.14] text-zinc-100 hover:bg-white/[0.14]'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEditingThis ? 'Editing' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === card.id}
                      onClick={() => void handleDeleteCard(card.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-400/30 text-red-200 text-xs font-medium hover:bg-red-500/20 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{deletingId === card.id ? 'Removing…' : 'Delete'}</span>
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
