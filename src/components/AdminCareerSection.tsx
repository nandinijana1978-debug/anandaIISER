import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Tag,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  adminDeleteCareerCertRequest,
  adminGrantCareerCertificate,
  adminListCareerCertRequests,
  adminRevokeCareerCertificate,
  adminSaveCareerConfig,
  CareerCertRequest,
  CareerConfig,
  CareerTagPresetGroup,
  CareerThumbnailPalette,
  CareerThumbnailPreset,
  CareerTrack,
  CareerTrackType,
  CAREER_WORKSHOP_PRODUCT_ID,
  computeWorkshopProgress,
  DEFAULT_CAREER_CONFIG,
  formatCareerCountdownFull,
  formatCareerDate,
  generateRandomCertificateId,
  getWorkshopPassStatus,
  loadCareerConfig,
} from '../services/career';
import type { ManagedSubscription } from '../services/sparkAdmin';
import { CareerMeshCard, CAREER_CARD_DESIGNS } from './CareerMeshCard';
import { CareerThumbnail } from './CareerThumbnails';
import { CertificateCard } from './CertificateCard';

interface AdminCareerSectionProps {
  adminUid: string;
  subscriptions?: ManagedSubscription[];
}

type AdminCareerSubTab = 'settings' | 'tracks' | 'groups' | 'requests';

function createEmptyTrack(type: CareerTrackType, order: number): CareerTrack {
  const prefix = type === 'workshop' ? 'w' : 'i';
  const id = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    type,
    title: type === 'workshop' ? 'New Paid Workshop' : 'New Unpaid Internship',
    shortTagline:
      type === 'workshop'
        ? 'Live hands-on cohort with project reviews'
        : 'Collaborate directly with Anand IISER',
    description: '',
    durationLabel: type === 'workshop' ? '2 Weeks' : '4 Weeks',
    modeLabel: 'Online',
    thumbnailPreset: type === 'workshop' ? 'sticker-trio' : 'bauhaus-tile',
    thumbnailPalette: type === 'workshop' ? 'cream' : 'emerald',
    thumbnailBadge: type === 'workshop' ? 'WORKSHOP' : 'INTERNSHIP',
    cardDesign: type === 'workshop' ? 'amber-panel' : 'emerald-aurora',
    actionUrl: '',
    actionButtonLabel: type === 'workshop' ? 'Enroll & Pay' : 'Apply Now',
    priceInr: type === 'workshop' ? 499 : null,
    previousPriceInr: type === 'workshop' ? 999 : null,
    discountLabel: type === 'workshop' ? '50% OFF' : '',
    extraTags: type === 'workshop' ? ['Live Cohort', 'Verified Certificate'] : [],
    milestones:
      type === 'workshop'
        ? [
            { id: `ms-1-${Date.now()}`, label: 'Module 1: Orientation & Setup', completed: false },
            { id: `ms-2-${Date.now()}`, label: 'Module 2: Core Sessions', completed: false },
            { id: `ms-3-${Date.now()}`, label: 'Module 3: Capstone & Certificate', completed: false },
          ]
        : [],
    defaultCertificateText:
      type === 'workshop'
        ? 'Demonstrated consistent participation and completed the guided workshop milestones.'
        : 'Successfully contributed to the assigned Anand IISER virtual internship.',
    order,
    isActive: true,
    highlights: [],
    takeHomeWork: '',
  };
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminCareerSection({ adminUid, subscriptions = [] }: AdminCareerSectionProps) {
  const [subTab, setSubTab] = useState<AdminCareerSubTab>('settings');
  const [config, setConfig] = useState<CareerConfig>(DEFAULT_CAREER_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Track editor state
  const [trackFilter, setTrackFilter] = useState<'all' | CareerTrackType>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingTrack, setEditingTrack] = useState<CareerTrack | null>(null);
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [extraTagsInput, setExtraTagsInput] = useState('');
  const [highlightsInput, setHighlightsInput] = useState('');

  // Tag group preset editor
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupPrice, setNewGroupPrice] = useState('499');
  const [newGroupPrevPrice, setNewGroupPrevPrice] = useState('999');
  const [newGroupDiscount, setNewGroupDiscount] = useState('50% OFF');
  const [newGroupTags, setNewGroupTags] = useState('Live Cohort, Verified Certificate');

  // Certificate requests state
  const [requests, setRequests] = useState<CareerCertRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [selectedReq, setSelectedReq] = useState<CareerCertRequest | null>(null);
  const [certTextDraft, setCertTextDraft] = useState('');
  const [certTitleDraft, setCertTitleDraft] = useState('');
  const [certIdDraft, setCertIdDraft] = useState('');
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadCareerConfig(null, true)
      .then((loaded) => {
        if (!cancelled) setConfig(loaded);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
    window.setTimeout(() => setBannerMsg(null), 4000);
  };

  const persistConfig = async (next: CareerConfig, successMessage: string) => {
    setSaving(true);
    try {
      const saved = await adminSaveCareerConfig(
        adminUid,
        {
          enabled: next.enabled,
          opensAt: next.opensAt,
          closesAt: next.closesAt,
          headline: next.headline,
          subheadline: next.subheadline,
          tagPresetGroups: next.tagPresetGroups,
          tracks: next.tracks,
        },
        config.version
      );
      setConfig(saved);
      flash('ok', successMessage);
    } catch (err) {
      console.error(err);
      flash('err', 'Failed to save Career settings. Check Firestore permissions.');
    } finally {
      setSaving(false);
    }
  };

  const openTrackEditor = (track: CareerTrack) => {
    setEditingTrack({
      ...track,
      extraTags: [...track.extraTags],
      highlights: [...track.highlights],
      milestones: track.milestones.map((m) => ({ ...m })),
    });
    setExtraTagsInput(track.extraTags.join(', '));
    setHighlightsInput(track.highlights.join('\n'));
    setNewMilestoneText('');
  };

  const applyTagGroupPreset = (group: CareerTagPresetGroup) => {
    if (!editingTrack) return;
    setEditingTrack({
      ...editingTrack,
      priceInr: group.priceInr,
      previousPriceInr: group.previousPriceInr,
      discountLabel: group.discountLabel,
      extraTags: [...group.extraTags],
    });
    setExtraTagsInput(group.extraTags.join(', '));
    flash('ok', `Applied tag group "${group.name}"`);
  };

  const handleSaveTrackDraft = async () => {
    if (!editingTrack) return;
    const finalized: CareerTrack = {
      ...editingTrack,
      extraTags: extraTagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
      highlights: highlightsInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6),
    };
    const exists = config.tracks.some((t) => t.id === finalized.id);
    const nextTracks = exists
      ? config.tracks.map((t) => (t.id === finalized.id ? finalized : t))
      : [...config.tracks, finalized];
    const nextConfig: CareerConfig = { ...config, tracks: nextTracks };
    setEditingTrack(null);
    await persistConfig(nextConfig, exists ? 'Track updated & published.' : 'New track added & published.');
  };

  const handleDeleteTrack = async (trackId: string) => {
    const nextConfig: CareerConfig = {
      ...config,
      tracks: config.tracks.filter((t) => t.id !== trackId),
    };
    await persistConfig(
      nextConfig,
      'Track deleted. Any previously issued certificates stay intact.'
    );
  };

  const handleQuickToggleMilestone = async (trackId: string, milestoneId: string) => {
    const nextTracks = config.tracks.map((t) =>
      t.id !== trackId
        ? t
        : {
            ...t,
            milestones: t.milestones.map((m) =>
              m.id === milestoneId ? { ...m, completed: !m.completed } : m
            ),
          }
    );
    await persistConfig({ ...config, tracks: nextTracks }, 'Workshop progress updated.');
  };

  const handleToggleTrackActive = async (trackId: string) => {
    const nextTracks = config.tracks.map((t) =>
      t.id === trackId ? { ...t, isActive: !t.isActive } : t
    );
    const updated = nextTracks.find((t) => t.id === trackId);
    await persistConfig(
      { ...config, tracks: nextTracks },
      updated?.isActive ? 'Track published on Career page.' : 'Track hidden from Career page.'
    );
  };

  const handleMoveTrackOrder = async (trackId: string, direction: -1 | 1) => {
    const idx = config.tracks.findIndex((t) => t.id === trackId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= config.tracks.length) return;
    const nextTracks = [...config.tracks];
    const [moved] = nextTracks.splice(idx, 1);
    nextTracks.splice(targetIdx, 0, moved);
    await persistConfig(
      { ...config, tracks: nextTracks.map((t, order) => ({ ...t, order })) },
      'Track display order updated.'
    );
  };

  const handleAddTagGroup = async () => {
    if (!newGroupName.trim()) {
      flash('err', 'Enter a name for the preset group.');
      return;
    }
    const group: CareerTagPresetGroup = {
      id: `grp-${Date.now().toString(36)}`,
      name: newGroupName.trim().slice(0, 48),
      priceInr: Math.max(0, Math.round(Number(newGroupPrice) || 0)),
      previousPriceInr: newGroupPrevPrice.trim()
        ? Math.max(0, Math.round(Number(newGroupPrevPrice) || 0))
        : null,
      discountLabel: newGroupDiscount.trim().slice(0, 40),
      extraTags: newGroupTags
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8),
    };
    setNewGroupName('');
    await persistConfig(
      { ...config, tagPresetGroups: [...config.tagPresetGroups, group] },
      'Tag group preset saved.'
    );
  };

  const handleDeleteTagGroup = async (groupId: string) => {
    await persistConfig(
      { ...config, tagPresetGroups: config.tagPresetGroups.filter((g) => g.id !== groupId) },
      'Tag group preset removed.'
    );
  };

  const fetchRequests = async () => {
    setLoadingRequests(true);
    try {
      const list = await adminListCareerCertRequests();
      setRequests(list);
      setRequestsLoaded(true);
    } catch (err) {
      console.error(err);
      flash('err', 'Could not fetch certificate requests.');
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    if (subTab === 'requests' && !requestsLoaded) {
      void fetchRequests();
    }
  }, [subTab, requestsLoaded]);

  const openRequestReview = (req: CareerCertRequest) => {
    setSelectedReq(req);
    const matchingTrack = config.tracks.find((t) => t.id === req.trackId);
    setCertTitleDraft(req.trackTitle);
    setCertTextDraft(
      req.customCertificateText || matchingTrack?.defaultCertificateText || ''
    );
    setCertIdDraft(req.certificateId || generateRandomCertificateId());
  };

  const handleGrantAccess = async () => {
    if (!selectedReq) return;
    setGranting(true);
    try {
      const updated = await adminGrantCareerCertificate({
        adminUid,
        request: selectedReq,
        trackTitleSnapshot: certTitleDraft,
        customCertificateText: certTextDraft,
        certificateId: certIdDraft || generateRandomCertificateId(),
      });
      setRequests((prev) => prev.map((r) => (r.requestId === updated.requestId ? updated : r)));
      setSelectedReq(updated);
      flash('ok', `Certificate access granted to ${updated.studentName}. Red alert & dot activated.`);
    } catch (err) {
      console.error(err);
      flash('err', 'Could not grant certificate access.');
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeAccess = async (req: CareerCertRequest) => {
    setGranting(true);
    try {
      const updated = await adminRevokeCareerCertificate(adminUid, req);
      setRequests((prev) => prev.map((r) => (r.requestId === updated.requestId ? updated : r)));
      if (selectedReq?.requestId === updated.requestId) setSelectedReq(updated);
      flash('ok', 'Certificate access revoked.');
    } catch (err) {
      console.error(err);
      flash('err', 'Failed to revoke certificate.');
    } finally {
      setGranting(false);
    }
  };

  const handleDeleteRequest = async (reqId: string) => {
    try {
      await adminDeleteCareerCertRequest(reqId);
      setRequests((prev) => prev.filter((r) => r.requestId !== reqId));
      if (selectedReq?.requestId === reqId) setSelectedReq(null);
      flash('ok', 'Request deleted.');
    } catch (err) {
      console.error(err);
      flash('err', 'Failed to delete request.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-neutral-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading Career manager…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Career Portal Manager</h2>
          <p className="text-xs text-neutral-400 mt-1">
            Control the live window, manage unpaid internships &amp; paid workshops, group pricing tags, and issue verified landscape certificates.
          </p>
        </div>
        <div
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold border ${
            config.enabled
              ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
              : 'border-white/10 bg-white/5 text-neutral-400'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${config.enabled ? 'bg-rose-500 animate-pulse' : 'bg-neutral-500'}`}
          />
          {config.enabled ? 'Live (Admin Enabled)' : 'Disabled (Hidden Everywhere)'}
        </div>
      </div>

      {bannerMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            bannerMsg.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-950/40 text-emerald-200'
              : 'border-rose-500/35 bg-rose-950/40 text-rose-200'
          }`}
        >
          {bannerMsg.text}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'settings', label: 'Window & Status' },
            { id: 'tracks', label: `Internships & Workshops (${config.tracks.length})` },
            { id: 'groups', label: `Tag Group Presets (${config.tagPresetGroups.length})` },
            { id: 'requests', label: 'Certificate Requests' },
          ] as { id: AdminCareerSubTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === tab.id
                ? 'bg-white text-black'
                : 'border border-white/10 bg-[#111116] text-neutral-300 hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. Settings & Live Window */}
      {subTab === 'settings' && (
        <div className="rounded-2xl border border-white/10 bg-[#111116] p-6 space-y-5 max-w-3xl">
          <label className="flex items-start justify-between gap-4 cursor-pointer rounded-xl border border-white/10 bg-[#0d0d12] p-4">
            <div>
              <div className="text-sm font-bold text-white">Enable Career Page</div>
              <p className="text-xs text-neutral-400 mt-0.5">
                When OFF (default), visitors see zero trace of Career anywhere on the site and make zero Career Firestore reads.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              className="mt-1 h-5 w-5 accent-rose-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-300">Opens At (optional)</label>
                {config.opensAt && (
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, opensAt: null })}
                    className="text-[10.5px] font-semibold text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(config.opensAt)}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    opensAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-neutral-300">
                  Closes At (Card Countdown Flag)
                </label>
                {config.closesAt && (
                  <button
                    type="button"
                    onClick={() => setConfig({ ...config, closesAt: null })}
                    className="text-[10.5px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(config.closesAt)}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    closesAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                  })
                }
                className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="rounded-xl border border-rose-400/25 bg-rose-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-rose-200">
                Top-Right Card Countdown Flag Preview
              </div>
              <p className="text-[11px] text-neutral-400">
                Shown directly in the top-right corner of every opening card (days, hours, minutes, seconds remaining).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 font-mono text-[11px] font-bold text-white tabular-nums shadow-sm">
              <Clock className="w-3 h-3 text-rose-100" />
              {formatCareerCountdownFull(config.closesAt, nowMs)}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-300">Page Headline</label>
            <input
              type="text"
              maxLength={120}
              value={config.headline}
              onChange={(e) => setConfig({ ...config, headline: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-300">Page Subheadline</label>
            <textarea
              rows={2}
              maxLength={280}
              value={config.subheadline}
              onChange={(e) => setConfig({ ...config, subheadline: e.target.value })}
              className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <span className="text-[11px] text-neutral-500">
              Published version: <span className="font-mono text-neutral-300">v{config.version}</span>
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void persistConfig(config, 'Career window settings published.')}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200 transition disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save &amp; Publish Settings
            </button>
          </div>
        </div>
      )}

      {/* 2. Tracks Manager */}
      {subTab === 'tracks' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openTrackEditor(createEmptyTrack('internship', config.tracks.length))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Internship (Unpaid · No Payment)
              </button>
              <button
                type="button"
                onClick={() => openTrackEditor(createEmptyTrack('workshop', config.tracks.length))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-black hover:bg-amber-400 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Workshop (Paid)
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-white/10 bg-[#0d0d12] p-1 gap-1">
              {(
                [
                  { id: 'all', label: `All (${config.tracks.length})` },
                  {
                    id: 'internship',
                    label: `Internships (${config.tracks.filter((t) => t.type === 'internship').length})`,
                  },
                  {
                    id: 'workshop',
                    label: `Workshops (${config.tracks.filter((t) => t.type === 'workshop').length})`,
                  },
                ] as { id: 'all' | CareerTrackType; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTrackFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    trackFilter === f.id
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inline Track Editor */}
          {editingTrack && (
            <div className="rounded-2xl border border-sky-400/35 bg-[#111116] p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  {editingTrack.type === 'workshop'
                    ? 'Edit Paid Workshop'
                    : 'Edit Unpaid Internship (No Payment)'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingTrack(null)}
                  className="text-xs text-neutral-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {editingTrack.type === 'internship' && (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-emerald-100">
                    <strong className="text-emerald-300">Internship Policy — Unpaid · No Payment:</strong>{' '}
                    Internships always display as Unpaid with ₹0 fee / no stipend on student cards and detail pages.
                  </div>
                  <span className="rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    No Payment Enforced
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Title</label>
                      <input
                        type="text"
                        value={editingTrack.title}
                        onChange={(e) => setEditingTrack({ ...editingTrack, title: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Short Tagline</label>
                      <input
                        type="text"
                        value={editingTrack.shortTagline}
                        onChange={(e) => setEditingTrack({ ...editingTrack, shortTagline: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-400">
                      {editingTrack.type === 'internship'
                        ? 'Job Description & Responsibilities'
                        : 'Workshop Summary & Curriculum'}
                    </label>
                    <textarea
                      rows={3}
                      placeholder={
                        editingTrack.type === 'internship'
                          ? 'Explain day-to-day responsibilities, team collaboration, mentor expectations, and weekly workflow…'
                          : 'Explain workshop topics, live sessions, and outcomes…'
                      }
                      value={editingTrack.description}
                      onChange={(e) => setEditingTrack({ ...editingTrack, description: e.target.value })}
                      className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  {editingTrack.type === 'internship' && (
                    <div className="space-y-1 rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-3.5">
                      <label className="text-[11px] font-bold text-emerald-300 block">
                        Take-Home Work &amp; Practical Deliverables
                      </label>
                      <p className="text-[10.5px] text-neutral-400">
                        Specify any take-home assignment, weekly deliverable, or project output students will work on.
                      </p>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        placeholder="e.g. Weekly literature summary (2–3 pages), dataset cleanup notebook, or short take-home prototype task…"
                        value={editingTrack.takeHomeWork}
                        onChange={(e) =>
                          setEditingTrack({ ...editingTrack, takeHomeWork: e.target.value })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Duration</label>
                      <input
                        type="text"
                        value={editingTrack.durationLabel}
                        onChange={(e) => setEditingTrack({ ...editingTrack, durationLabel: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Mode</label>
                      <input
                        type="text"
                        value={editingTrack.modeLabel}
                        onChange={(e) => setEditingTrack({ ...editingTrack, modeLabel: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Poster Badge</label>
                      <input
                        type="text"
                        value={editingTrack.thumbnailBadge}
                        onChange={(e) => setEditingTrack({ ...editingTrack, thumbnailBadge: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">
                        {editingTrack.type === 'workshop'
                          ? 'External Payment / Form Link (HTTPS)'
                          : 'External Application Link (Google Form / URL)'}
                      </label>
                      <input
                        type="url"
                        placeholder="https://forms.gle/..."
                        value={editingTrack.actionUrl}
                        onChange={(e) => setEditingTrack({ ...editingTrack, actionUrl: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">Action Button Label</label>
                      <input
                        type="text"
                        value={editingTrack.actionButtonLabel}
                        onChange={(e) => setEditingTrack({ ...editingTrack, actionButtonLabel: e.target.value })}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Workshop-Only Group Tag Selector & Pricing Fields */}
                  {editingTrack.type === 'workshop' && (
                    <div className="rounded-xl border border-amber-400/25 bg-amber-950/15 p-4 space-y-3">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5" />
                          One-Click Group Tag Selector
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {config.tagPresetGroups.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => applyTagGroupPreset(g)}
                              className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 transition"
                            >
                              Apply {g.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] text-neutral-400">Price (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editingTrack.priceInr ?? 0}
                            onChange={(e) =>
                              setEditingTrack({ ...editingTrack, priceInr: Number(e.target.value) || 0 })
                            }
                            className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-neutral-400">Prev Price (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={editingTrack.previousPriceInr ?? ''}
                            onChange={(e) =>
                              setEditingTrack({
                                ...editingTrack,
                                previousPriceInr: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-neutral-400">Discount Tag</label>
                          <input
                            type="text"
                            placeholder="50% OFF"
                            value={editingTrack.discountLabel}
                            onChange={(e) => setEditingTrack({ ...editingTrack, discountLabel: e.target.value })}
                            className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-neutral-400">Extra Tags (comma-separated)</label>
                        <input
                          type="text"
                          value={extraTagsInput}
                          onChange={(e) => setExtraTagsInput(e.target.value)}
                          className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      {/* Workshop Progress Milestones */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <label className="text-[11px] font-bold text-white">
                          Workshop Progress Milestones (Admin Tickable)
                        </label>
                        <div className="space-y-1.5">
                          {editingTrack.milestones.map((ms) => (
                            <div key={ms.id} className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={ms.completed}
                                onChange={() =>
                                  setEditingTrack({
                                    ...editingTrack,
                                    milestones: editingTrack.milestones.map((m) =>
                                      m.id === ms.id ? { ...m, completed: !m.completed } : m
                                    ),
                                  })
                                }
                                className="accent-emerald-500"
                              />
                              <input
                                type="text"
                                value={ms.label}
                                onChange={(e) =>
                                  setEditingTrack({
                                    ...editingTrack,
                                    milestones: editingTrack.milestones.map((m) =>
                                      m.id === ms.id ? { ...m, label: e.target.value } : m
                                    ),
                                  })
                                }
                                className="flex-1 rounded border border-white/10 bg-[#0d0d12] px-2 py-1 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingTrack({
                                    ...editingTrack,
                                    milestones: editingTrack.milestones.filter((m) => m.id !== ms.id),
                                  })
                                }
                                className="text-neutral-500 hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Add milestone…"
                            value={newMilestoneText}
                            onChange={(e) => setNewMilestoneText(e.target.value)}
                            className="flex-1 rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newMilestoneText.trim()) return;
                              setEditingTrack({
                                ...editingTrack,
                                milestones: [
                                  ...editingTrack.milestones,
                                  {
                                    id: `ms-${Date.now().toString(36)}`,
                                    label: newMilestoneText.trim(),
                                    completed: false,
                                  },
                                ],
                              });
                              setNewMilestoneText('');
                            }}
                            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-400">
                      {editingTrack.type === 'internship'
                        ? 'Skills, Expectations & Perks (one per line)'
                        : 'Highlights / What’s Included (one per line)'}
                    </label>
                    <textarea
                      rows={2}
                      value={highlightsInput}
                      onChange={(e) => setHighlightsInput(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-400">Default Certificate Line</label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={editingTrack.defaultCertificateText}
                      onChange={(e) =>
                        setEditingTrack({ ...editingTrack, defaultCertificateText: e.target.value })
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-neutral-300">
                    <input
                      type="checkbox"
                      checked={editingTrack.isActive}
                      onChange={(e) => setEditingTrack({ ...editingTrack, isActive: e.target.checked })}
                      className="accent-emerald-500"
                    />
                    Visible on Career page
                  </label>
                </div>

                {/* Live Procedural Thumbnail Customizer */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    Live Code-Generated Thumbnail Preview
                  </div>
                  <div className="rounded-xl overflow-hidden border border-white/15">
                    <CareerThumbnail
                      preset={editingTrack.thumbnailPreset}
                      palette={editingTrack.thumbnailPalette}
                      badge={editingTrack.thumbnailBadge}
                      title={editingTrack.title}
                      tagline={editingTrack.shortTagline}
                      type={editingTrack.type}
                      compact
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold text-neutral-400">Poster Style</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(['sticker-trio', 'badge-grid', 'bauhaus-tile', 'nordic-star'] as CareerThumbnailPreset[]).map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setEditingTrack({ ...editingTrack, thumbnailPreset: preset })}
                            className={`rounded-lg border px-2 py-2 text-[10px] font-bold transition cursor-pointer ${
                              editingTrack.thumbnailPreset === preset
                                ? 'border-white bg-white text-black'
                                : 'border-white/10 bg-[#0d0d12] text-neutral-300 hover:border-white/25'
                            }`}
                          >
                            {preset === 'sticker-trio'
                              ? 'Creative Trio'
                              : preset === 'badge-grid'
                                ? 'Icon Badges'
                                : preset === 'bauhaus-tile'
                                  ? 'Modular Geo'
                                  : 'Starburst'}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold text-neutral-400">Color Palette</label>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {(['cream', 'coral', 'amber', 'emerald', 'cobalt', 'lavender'] as CareerThumbnailPalette[]).map((pal) => (
                        <button
                          key={pal}
                          type="button"
                          onClick={() => setEditingTrack({ ...editingTrack, thumbnailPalette: pal })}
                          className={`rounded-lg border px-2 py-2 text-[10px] font-bold capitalize transition cursor-pointer ${
                            editingTrack.thumbnailPalette === pal
                              ? 'border-white bg-white text-black'
                              : 'border-white/10 bg-[#0d0d12] text-neutral-300 hover:border-white/25'
                          }`}
                        >
                          {pal}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-neutral-300">
                        Split-View Card Design
                      </label>
                      <span className="text-[10px] text-neutral-500">4 vivid presets</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CAREER_CARD_DESIGNS.map((design) => {
                        const active = editingTrack.cardDesign === design.id;
                        return (
                          <button
                            key={design.id}
                            type="button"
                            onClick={() =>
                              setEditingTrack({ ...editingTrack, cardDesign: design.id })
                            }
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                              active
                                ? 'border-white bg-white text-black'
                                : 'border-white/10 bg-[#0d0d12] text-neutral-200 hover:border-white/25'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-md shrink-0 border border-black/15"
                              style={{ background: design.swatch }}
                            />
                            <span className="min-w-0">
                              <span className="block text-[10.5px] font-bold leading-tight truncate">
                                {design.label}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="max-w-[260px] mx-auto pt-1">
                      <CareerMeshCard
                        track={editingTrack}
                        countdownText={formatCareerCountdownFull(config.closesAt, nowMs)}
                        previewOnly
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveTrackDraft()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-black hover:bg-neutral-200 transition disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Save &amp; Publish Track
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Existing Tracks List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.tracks
              .filter((t) => trackFilter === 'all' || t.type === trackFilter)
              .map((track) => {
              const prog = computeWorkshopProgress(track);
              const fullIdx = config.tracks.findIndex((t) => t.id === track.id);
              return (
                <div
                  key={track.id}
                  className="rounded-xl border border-white/10 bg-[#111116] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            track.type === 'workshop'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {track.type}
                        </span>
                        {track.type === 'internship' && (
                          <span className="rounded bg-emerald-950/60 border border-emerald-400/25 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                            No Payment
                          </span>
                        )}
                        {!track.isActive && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-neutral-400">
                            Hidden
                          </span>
                        )}
                        {!track.actionUrl && (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                            No Link
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-white">{track.title}</h4>
                      <p className="text-[11px] text-neutral-400">
                        {track.type === 'workshop'
                          ? `₹${track.priceInr ?? 0}${track.discountLabel ? ` · ${track.discountLabel}` : ''}`
                          : `Unpaid · No Payment${track.takeHomeWork ? ' · Take-home brief set' : ''}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={saving || fullIdx <= 0}
                        onClick={() => void handleMoveTrackOrder(track.id, -1)}
                        className="rounded-lg border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title="Move earlier"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={saving || fullIdx < 0 || fullIdx >= config.tracks.length - 1}
                        onClick={() => void handleMoveTrackOrder(track.id, 1)}
                        className="rounded-lg border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        title="Move later"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleToggleTrackActive(track.id)}
                        className={`rounded-lg border px-2 py-1 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          track.isActive
                            ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                            : 'border-white/15 bg-white/5 text-neutral-400 hover:text-white'
                        }`}
                        title={track.isActive ? 'Hide from Career page' : 'Show on Career page'}
                      >
                        {track.isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{track.isActive ? 'Live' : 'Hidden'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openTrackEditor(track)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTrack(track.id)}
                        className="rounded-lg border border-rose-500/25 px-2 py-1 text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        title="Delete track"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Tickable Milestones for Workshops */}
                  {track.type === 'workshop' && track.milestones.length > 0 && (
                    <div className="border-t border-white/10 pt-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-neutral-400">Tick progress</span>
                        <span className="font-mono text-emerald-300">{prog.percent}%</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {track.milestones.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            disabled={saving}
                            onClick={() => void handleQuickToggleMilestone(track.id, m.id)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
                              m.completed
                                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                                : 'border-white/10 bg-white/5 text-neutral-400 hover:text-white'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Group Tag Presets */}
      {subTab === 'groups' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#111116] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Create Workshop Tag Group</h3>
            <p className="text-xs text-neutral-400">
              One click inside the Workshop editor applies the price, strikethrough previous price, discount tag, and extra tags together.
            </p>
            <input
              type="text"
              placeholder="Group name (e.g. Early Bird ₹499)"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                placeholder="Price ₹"
                value={newGroupPrice}
                onChange={(e) => setNewGroupPrice(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-2 text-xs text-white"
              />
              <input
                type="number"
                placeholder="Prev ₹"
                value={newGroupPrevPrice}
                onChange={(e) => setNewGroupPrevPrice(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="50% OFF"
                value={newGroupDiscount}
                onChange={(e) => setNewGroupDiscount(e.target.value)}
                className="rounded-lg border border-white/10 bg-[#0d0d12] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <input
              type="text"
              placeholder="Extra tags (comma-separated)"
              value={newGroupTags}
              onChange={(e) => setNewGroupTags(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleAddTagGroup()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-neutral-200 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Tag Group
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {config.tagPresetGroups.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-white/10 bg-[#111116] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{g.name}</span>
                    {g.discountLabel && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {g.discountLabel}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-neutral-400">
                    ₹{g.priceInr}{' '}
                    {g.previousPriceInr !== null && (
                      <span className="line-through text-neutral-500 mr-2">₹{g.previousPriceInr}</span>
                    )}
                    {g.extraTags.join(' · ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteTagGroup(g.id)}
                  className="rounded-lg border border-rose-500/25 px-2.5 py-1.5 text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Certificate Requests Queue */}
      {subTab === 'requests' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-neutral-400">
              Showing up to 50 requests per manual refresh. Issued certificates snapshot track title &amp; custom text permanently.
            </p>
            <button
              type="button"
              disabled={loadingRequests}
              onClick={() => void fetchRequests()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111116] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRequests ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              {requests.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-[#111116] p-8 text-center text-xs text-neutral-400">
                  {loadingRequests ? 'Loading requests…' : 'No certificate requests yet.'}
                </div>
              ) : (
                requests.map((req) => {
                  const passSub = subscriptions.find(
                    (s) => s.userId === req.userId && s.productId === CAREER_WORKSHOP_PRODUCT_ID
                  );
                  const passStatus = getWorkshopPassStatus(passSub);
                  return (
                    <button
                      key={req.requestId}
                      type="button"
                      onClick={() => openRequestReview(req)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        selectedReq?.requestId === req.requestId
                          ? 'border-sky-400/50 bg-[#171722]'
                          : 'border-white/10 bg-[#111116] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{req.studentName}</div>
                          <div className="text-[11px] text-neutral-400 break-all">{req.studentEmail}</div>
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase shrink-0 ${
                            req.status === 'granted'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : req.status === 'revoked'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            req.trackType === 'workshop'
                              ? 'bg-blue-500/15 text-blue-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {req.trackType === 'workshop' ? 'Workshop · Paid' : 'Internship · Unpaid'}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            passStatus === 'active'
                              ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30'
                              : passStatus === 'expired'
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-400/25'
                                : 'bg-white/[0.06] text-neutral-400 border border-white/10'
                          }`}
                        >
                          {passStatus === 'active'
                            ? `Workshop Pass: Active${passSub?.expiryDate ? ` (${passSub.expiryDate})` : ''}`
                            : passStatus === 'expired'
                              ? 'Workshop Pass: Expired'
                              : 'Workshop Pass: None'}
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-neutral-300 line-clamp-1">{req.trackTitle}</div>
                      {passSub?.adminNote && (
                        <div className="mt-1 text-[10.5px] text-indigo-200/80 line-clamp-2">
                          Pass note: {passSub.adminNote}
                        </div>
                      )}
                      <div className="mt-1 text-[10px] text-neutral-500">
                        Requested {formatCareerDate(req.requestedAt, true)}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="lg:col-span-7">
              {selectedReq ? (
                <div className="rounded-2xl border border-white/10 bg-[#111116] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <Award className="w-4 h-4 text-sky-400" />
                        Certificate Engine · {selectedReq.studentName}
                      </h3>
                      <p className="text-[11px] text-neutral-400 break-all">{selectedReq.studentEmail}</p>
                      {(() => {
                        const selPass = subscriptions.find(
                          (s) =>
                            s.userId === selectedReq.userId &&
                            s.productId === CAREER_WORKSHOP_PRODUCT_ID
                        );
                        const selPassStatus = getWorkshopPassStatus(selPass);
                        return (
                          <p className="mt-1 text-[10.5px] text-indigo-200/85">
                            Workshop Pass:{' '}
                            <strong>
                              {selPassStatus === 'active'
                                ? `Active${selPass?.expiryDate ? ` (UTC ${selPass.expiryDate})` : ''}`
                                : selPassStatus === 'expired'
                                  ? 'Expired / Revoked'
                                  : 'None'}
                            </strong>
                            {selPass?.adminNote ? ` · Note: ${selPass.adminNote}` : ''}
                          </p>
                        );
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRequest(selectedReq.requestId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/25 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">
                        Track Title Snapshot
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={certTitleDraft}
                        onChange={(e) => setCertTitleDraft(e.target.value)}
                        className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-neutral-400">
                        Certificate ID (Random, no counter)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          maxLength={40}
                          value={certIdDraft}
                          onChange={(e) => setCertIdDraft(e.target.value)}
                          className="flex-1 rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 font-mono text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setCertIdDraft(generateRandomCertificateId())}
                          className="rounded-lg border border-white/15 px-2.5 text-[10px] font-semibold text-neutral-300 hover:bg-white/5"
                        >
                          Regen
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-400">
                      Specific Custom Certificate Text
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={certTextDraft}
                      onChange={(e) => setCertTextDraft(e.target.value)}
                      placeholder="Write a custom commendation or completion note that will appear directly on the issued landscape certificate…"
                      className="w-full rounded-lg border border-white/10 bg-[#0d0d12] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <CertificateCard
                    mode="issued"
                    requestId={selectedReq.requestId}
                    certificateId={certIdDraft}
                    issuedAt={selectedReq.issuedAt || new Date().toISOString()}
                    studentName={selectedReq.studentName}
                    trackType={selectedReq.trackType}
                    trackTitle={certTitleDraft}
                    customCertificateText={certTextDraft}
                    allowDownload={false}
                  />

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={granting}
                      onClick={() => void handleGrantAccess()}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-black hover:bg-emerald-400 transition disabled:opacity-50"
                    >
                      {granting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      Provide Website Access
                    </button>

                    {selectedReq.status === 'granted' && (
                      <button
                        type="button"
                        disabled={granting}
                        onClick={() => void handleRevokeAccess(selectedReq)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Revoke Access
                      </button>
                    )}

                    {selectedReq.status === 'granted' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        Active for student
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#111116] p-12 text-center text-xs text-neutral-400">
                  Select a student request on the left to customize certificate text and click{' '}
                  <strong className="text-white">Provide Website Access</strong>.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminCareerSection;
