import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FolderKanban,
  Moon,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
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
  adminUpdateSharedResourceCardRecipients,
  isValidResourceCardUrl,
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
  };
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

  // Card draft fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [design, setDesign] = useState<ResourceCardDesign>('banner');
  const [theme, setTheme] = useState<ResourceCardTheme>('white');
  const [buttons, setButtons] = useState<ResourceCardButton[]>([
    { id: 'btn_1', label: 'Open Document', note: '', url: 'https://' },
  ]);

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
    patch: Partial<Pick<ResourceCardButton, 'label' | 'note' | 'url'>>
  ) => {
    setButtons((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const handleProceed = () => {
    if (title.trim().length < 2) {
      onNotify('Enter a card title (at least 2 characters) before proceeding.');
      return;
    }
    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      if (!btn.label.trim()) {
        onNotify(`Add a button label for Button ${i + 1} before proceeding.`);
        return;
      }
      if (!isValidResourceCardUrl(btn.url)) {
        onNotify(`Button ${i + 1} needs a valid https:// link before proceeding.`);
        return;
      }
    }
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

  const handleStartEditAccess = (card: SharedResourceCard) => {
    setEditingCard(card);
    setAudienceMode(card.audience);
    if (card.audience === 'all_users') {
      setSelectedUids(users.map((u) => u.uid));
    } else if (card.audience === 'all_subscribers') {
      setSelectedUids(users.filter((u) => subscriberUidSet.has(u.uid)).map((u) => u.uid));
    } else {
      setSelectedUids([...card.recipientIds]);
    }
    setSearchQuery('');
    setStep('recipients');
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleCancelEditAccess = () => {
    setEditingCard(null);
    setSelectedUids([]);
    setAudienceMode('selected');
    setSearchQuery('');
    setStep('build');
  };

  const handleSendCard = async () => {
    if (audienceMode === 'selected' && selectedUids.length === 0) {
      onNotify('Select at least one user, or pick Send to All Subscribers / All Users.');
      return;
    }
    setSending(true);
    try {
      if (editingCard) {
        const updated = await adminUpdateSharedResourceCardRecipients(
          editingCard.id,
          audienceMode,
          selectedUids
        );
        setSentCards((prev) =>
          prev.map((c) =>
            c.id === editingCard.id
              ? { ...c, audience: updated.audience, recipientIds: updated.recipientIds }
              : c
          )
        );
        const cardTitle = editingCard.title;
        setEditingCard(null);
        setSelectedUids([]);
        setAudienceMode('selected');
        setSearchQuery('');
        setStep('build');
        onNotify(
          updated.audience === 'all_users'
            ? `Updated viewing access for "${cardTitle}" → All Users.`
            : updated.audience === 'all_subscribers'
              ? `Updated viewing access for "${cardTitle}" → All Subscribers.`
              : `Updated viewing access for "${cardTitle}" → ${updated.recipientIds.length} selected user(s).`
        );
        return;
      }

      const created = await adminCreateSharedResourceCard({
        adminUid,
        title,
        description,
        design,
        theme,
        audience: audienceMode,
        recipientIds: selectedUids,
        buttons,
      });
      setSentCards((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      setButtons([{ id: `btn_${Date.now()}`, label: 'Open Document', note: '', url: 'https://' }]);
      setSelectedUids([]);
      setAudienceMode('selected');
      setStep('build');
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
            ? 'Could not update viewing access.'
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
        setEditingCard(null);
        setSelectedUids([]);
        setAudienceMode('selected');
        setStep('build');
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

  const activePreviewCard = editingCard ?? {
    title,
    description,
    design,
    theme,
    buttons,
  };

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
            Create &amp; Send Custom Resource Cards
          </h2>
          <p className="text-xs text-zinc-400">
            Build a custom card with up to 3 external web links, pick a white or dark card theme, preview it live, and send it to selected students, subscribers, or everyone.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/[0.1] shrink-0 self-start sm:self-center">
          <span
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
              step === 'build' ? 'bg-white text-zinc-950' : 'text-zinc-400'
            }`}
          >
            1. Design Card
          </span>
          <span
            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
              step === 'recipients'
                ? editingCard
                  ? 'bg-emerald-400 text-zinc-950'
                  : 'bg-white text-zinc-950'
                : 'text-zinc-400'
            }`}
          >
            {editingCard ? '2. Edit Access' : '2. Recipients'}
          </span>
        </div>
      </div>

      {/* STEP 1: BUILD & LIVE PREVIEW */}
      {step === 'build' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Form */}
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-5">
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

            {/* Card-Only Theme Toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-zinc-200">
                  Card Theme (card only)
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

            {/* Link Buttons Editor (default 1, max 3) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-200">
                    Link Buttons ({buttons.length}/3)
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Default 1 button. Use + to add up to 3 external https:// links per card.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddButton}
                  disabled={buttons.length >= 3}
                  aria-label="Add another link button"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] border border-white/[0.14] text-xs font-semibold text-white hover:bg-white/[0.16] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Link</span>
                </button>
              </div>

              <div className="space-y-3">
                {buttons.map((btn, idx) => (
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        maxLength={60}
                        value={btn.label}
                        onChange={(e) => handleUpdateButton(idx, { label: e.target.value })}
                        placeholder="Button name (e.g. Download Guide)"
                        className="px-3 py-2 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                      />
                      <input
                        type="url"
                        maxLength={512}
                        value={btn.url}
                        onChange={(e) => handleUpdateButton(idx, { url: e.target.value })}
                        placeholder="https://drive.google.com/..."
                        className="px-3 py-2 rounded-lg bg-black/40 border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                      />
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
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleProceed}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 text-xs sm:text-sm font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <span>Proceed</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Live Card Preview */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3 lg:sticky lg:top-24">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
                Live Card Preview
              </p>
              <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-300 capitalize">
                {design} · {theme}
              </span>
            </div>

            <div className="rounded-2xl bg-[#09090b] border border-dashed border-white/[0.12] p-3.5 sm:p-4">
              <SharedResourceCardView
                title={title}
                description={description}
                design={design}
                theme={theme}
                buttons={buttons}
                preview
              />
            </div>

            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Links are disabled in preview mode. Students see this exact card inside their profile under <strong className="text-zinc-300">II Resource Board</strong>.
            </p>
          </div>
        </div>
      ) : (
        /* STEP 2: SELECT RECIPIENTS & SEND */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4" aria-hidden="true" />
                  <span>{editingCard ? 'Edit Viewing Access' : 'Choose Recipients'}</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {editingCard
                    ? `Update who can view "${editingCard.title}" inside their II Resource Board.`
                    : 'Send to all subscribers, all users, or pick individual accounts manually.'}
                </p>
              </div>
              <button
                type="button"
                onClick={editingCard ? handleCancelEditAccess : () => setStep('build')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{editingCard ? 'Cancel Edit' : 'Edit Card'}</span>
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
                onClick={() => void handleSendCard()}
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
                      ? 'Save Access Changes'
                      : 'Send Resource Card'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/[0.12] p-4 sm:p-5 space-y-3">
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-zinc-400">
              {editingCard ? 'Editing Access For This Card' : 'Final Card Preview'}
            </p>
            <div className="rounded-2xl bg-[#09090b] border border-dashed border-white/[0.12] p-3.5 sm:p-4">
              <SharedResourceCardView
                title={activePreviewCard.title}
                description={activePreviewCard.description}
                design={activePreviewCard.design}
                theme={activePreviewCard.theme}
                buttons={activePreviewCard.buttons}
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
              const recipientNames =
                card.audience === 'selected'
                  ? card.recipientIds.slice(0, 3).map((uid) => userLabelByUid.get(uid) || uid)
                  : [];
              const extraCount =
                card.audience === 'selected' ? Math.max(0, card.recipientIds.length - 3) : 0;

              return (
                <div
                  key={card.id}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isEditingThis
                      ? 'bg-emerald-500/[0.06] border-emerald-400/50'
                      : 'bg-white/[0.03] border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-display text-sm font-bold text-white break-words">
                        {card.title}
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono text-zinc-300 capitalize">
                        {card.design} · {card.theme}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-mono text-emerald-200">
                        {card.audience === 'all_users'
                          ? 'All Users'
                          : card.audience === 'all_subscribers'
                            ? 'All Subscribers'
                            : `${card.recipientIds.length} User(s)`}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {card.buttons.map((b) => b.label).join(' · ')} · Sent{' '}
                      {formatFirestoreDate(card.createdAt)}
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
                      onClick={() => handleStartEditAccess(card)}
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
