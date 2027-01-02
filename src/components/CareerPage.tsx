import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignJustify,
  ArrowLeft,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  LayoutGrid,
  Loader2,
  Lock,
  Tag,
} from 'lucide-react';
import { useFirebase } from './FirebaseProvider';
import {
  buildCareerCertRequestId,
  CareerCertRequest,
  CareerConfig,
  CareerTrack,
  computeWorkshopProgress,
  formatCareerCountdownFull,
  formatCareerDate,
  isCareerGateActive,
  loadCareerConfig,
  loadMyCareerCertRequests,
  recordCareerEnrollClick,
  sanitizeExternalUrl,
  submitCareerCertDeclaration,
} from '../services/career';
import type { CareerGate } from '../services/navbarConfig';
import { CareerHeroDesktop } from './CareerHeroDesktop';
import { CareerMeshCard } from './CareerMeshCard';
import { CareerThumbnail } from './CareerThumbnails';
import { CertificateCard } from './CertificateCard';
import type { PageId } from '../data/iatxPortalData';

interface CareerPageProps {
  careerGate?: CareerGate | null;
  onNavigate: (page: PageId, options?: { sectionId?: string }) => void;
}

type ViewMode = 'list' | 'grid';

export function CareerPage({ careerGate, onNavigate }: CareerPageProps) {
  const {
    user,
    profileReady,
    subscriptionsLoaded,
    isEnrolledInCareerTrack,
    openAuthModal,
    careerCertUnread,
    clearCareerCertUnread,
  } = useFirebase();
  const [config, setConfig] = useState<CareerConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [requests, setRequests] = useState<Record<string, CareerCertRequest>>({});
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [submittingTrackId, setSubmittingTrackId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const openingsSectionRef = useRef<HTMLElement | null>(null);

  // Tick live countdown every second when closesAt is configured
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load full careerConfig ONLY when Career page opens; cache respects careerGate.version
  useEffect(() => {
    let cancelled = false;
    setLoadingConfig(true);
    loadCareerConfig(careerGate?.version ?? null)
      .then((loaded) => {
        if (!cancelled) {
          setConfig(loaded);
          setLoadingConfig(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, [careerGate?.version]);

  // Query student's own certificate requests ONLY when Career page is open
  useEffect(() => {
    if (!user?.uid) {
      setRequests({});
      return;
    }
    let cancelled = false;
    setLoadingRequests(true);
    loadMyCareerCertRequests(user.uid)
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, CareerCertRequest> = {};
        for (const r of list) {
          map[r.requestId] = r;
        }
        setRequests(map);
      })
      .finally(() => {
        if (!cancelled) setLoadingRequests(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const effectiveGate: CareerGate = useMemo(
    () => ({
      enabled: careerGate?.enabled ?? config?.enabled ?? false,
      closesAt: careerGate?.closesAt ?? config?.closesAt ?? null,
      version: careerGate?.version ?? config?.version ?? 0,
    }),
    [careerGate, config]
  );

  const isLive = isCareerGateActive(effectiveGate, nowMs);

  const activeTracks = useMemo(
    () => (config?.tracks || []).filter((t) => t.isActive),
    [config?.tracks]
  );

  const internshipCount = useMemo(
    () => activeTracks.filter((t) => t.type === 'internship').length,
    [activeTracks]
  );
  const workshopCount = useMemo(
    () => activeTracks.filter((t) => t.type === 'workshop').length,
    [activeTracks]
  );

  const grantedCount = useMemo(
    () =>
      Object.values(requests).filter((r) => r.status === 'granted' && r.websiteAccessGranted).length,
    [requests]
  );

  // Clear selection if track disappears after config reload, never auto-select
  useEffect(() => {
    if (selectedTrackId && !activeTracks.some((t) => t.id === selectedTrackId)) {
      setSelectedTrackId(null);
    }
  }, [activeTracks, selectedTrackId]);

  const selectedTrack = useMemo(
    () => (selectedTrackId ? activeTracks.find((t) => t.id === selectedTrackId) || null : null),
    [activeTracks, selectedTrackId]
  );

  const scrollToOpenings = () => {
    openingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    setSubmitError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToOpenings = () => {
    setSelectedTrackId(null);
    setSubmitError(null);
    window.requestAnimationFrame(() => {
      if (openingsSectionRef.current) {
        openingsSectionRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    });
  };

  const handleDeclareCompletion = async (track: CareerTrack) => {
    setSubmitError(null);
    if (!user) {
      openAuthModal('login', 'Sign in to request a certificate for this Career track.');
      return;
    }
    if (!isEnrolledInCareerTrack(track.id, track.type)) {
      setSubmitError('Only students officially enrolled in this track can request a certificate.');
      return;
    }
    const reqId = buildCareerCertRequestId(user.uid, track.id);
    if (requests[reqId]) return;

    setSubmittingTrackId(track.id);
    try {
      const created = await submitCareerCertDeclaration({
        userId: user.uid,
        studentName: user.displayName || user.email?.split('@')[0] || 'Student',
        studentEmail: user.email || '',
        track,
      });
      setRequests((prev) => ({ ...prev, [created.requestId]: created }));
    } catch (err) {
      console.error('Failed to submit declaration:', err);
      setSubmitError('Could not submit your declaration right now. Please try again.');
    } finally {
      setSubmittingTrackId(null);
    }
  };

  if (loadingConfig) {
    return (
      <div className="min-h-[70vh] bg-[#eef3f8] flex items-center justify-center px-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-[#2178e8]" />
          Loading Career workspace…
        </div>
      </div>
    );
  }

  if (!isLive) {
    return (
      <div className="min-h-[70vh] bg-[#eef3f8] flex items-center justify-center px-6 py-20">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Career openings are closed</h1>
          <p className="mt-2 text-sm text-slate-600">
            This portal is currently disabled or its window has ended. If you already earned a certificate, you can still download it anytime from My Account.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('my-account', { sectionId: 'my-certificates' })}
              className="rounded-lg bg-[#2178e8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b66c9] transition cursor-pointer"
            >
              My Certificates
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const closesLabel = effectiveGate.closesAt
    ? formatCareerDate(effectiveGate.closesAt, true)
    : null;
  const countdownText = formatCareerCountdownFull(effectiveGate.closesAt, nowMs);

  // Dedicated inside-track detail view (no details shown outside on the listings view)
  if (selectedTrack) {
    const selectedReq = user
      ? requests[buildCareerCertRequestId(user.uid, selectedTrack.id)]
      : undefined;
    const selectedIsGranted = Boolean(
      selectedReq && selectedReq.status === 'granted' && selectedReq.websiteAccessGranted
    );
    const selectedIsPending = Boolean(selectedReq && selectedReq.status === 'pending');
    const selectedIsWorkshop = selectedTrack.type === 'workshop';
    const selectedIsEnrolled = isEnrolledInCareerTrack(selectedTrack.id, selectedTrack.type);
    const selectedProgress = computeWorkshopProgress(selectedTrack);
    const selectedSafeUrl = sanitizeExternalUrl(selectedTrack.actionUrl);
    const enrollmentCheckPending = Boolean(
      user && (!profileReady || (selectedIsWorkshop && !subscriptionsLoaded))
    );

    return (
      <div className="career-workspace-bg text-slate-900 min-h-[calc(100vh-68px)] py-6 sm:py-10 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[920px] mx-auto space-y-5">
          {/* Top Back Action */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleBackToOpenings}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/90 hover:bg-white px-4 py-2.5 text-xs font-bold text-[#261af6] shadow-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to openings</span>
            </button>

            <span className="text-xs font-medium text-slate-600">
              Anand IISER · {selectedIsWorkshop ? 'Workshop (Paid)' : 'Internship (Unpaid · No Payment)'}
            </span>
          </div>

          {/* Track Detail Container */}
          <article
            className={`relative rounded-[24px] overflow-hidden p-5 sm:p-8 space-y-6 ${
              selectedIsEnrolled
                ? 'border-2 border-emerald-500/85 ring-2 ring-emerald-400/20 shadow-[0_24px_56px_-22px_rgba(16,185,129,0.34)] bg-[radial-gradient(circle_at_0%_0%,rgba(16,185,129,0.16),transparent_40%),radial-gradient(circle_at_100%_100%,rgba(20,184,166,0.16),transparent_44%),linear-gradient(180deg,#ecfdf5_0%,#ffffff_28%,#ffffff_100%)]'
                : selectedIsWorkshop
                  ? 'border border-slate-200/90 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.2)] bg-[linear-gradient(180deg,#f2f7ff_0%,#ffffff_24%,#ffffff_100%)]'
                  : 'border border-slate-200/90 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.2)] bg-[linear-gradient(180deg,#effaf4_0%,#ffffff_24%,#ffffff_100%)]'
            }`}
          >
            {/* Enrolled Confirmation Strip inside Opening Detail Window */}
            {selectedIsEnrolled && (
              <div className="rounded-xl border border-emerald-300/90 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 px-4 py-3 text-white shadow-[0_12px_26px_-14px_rgba(5,150,105,0.65)] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-xs sm:text-[13px] font-semibold">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-emerald-700 shrink-0 shadow-xs">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <span>
                    You are enrolled in this {selectedIsWorkshop ? 'workshop' : 'internship'}.
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-emerald-800 shadow-xs">
                  Enrolled
                </span>
              </div>
            )}

            {/* Header & Primary Action Split */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-5">
                <div className="w-full overflow-hidden rounded-2xl border border-slate-200/80 shadow-sm">
                  <CareerThumbnail
                    preset={selectedTrack.thumbnailPreset}
                    palette={selectedTrack.thumbnailPalette}
                    badge={selectedTrack.thumbnailBadge}
                    title={selectedTrack.title}
                    tagline={selectedTrack.shortTagline}
                    type={selectedTrack.type}
                    compact
                  />
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                        {selectedTrack.title}
                      </h1>
                      {selectedIsEnrolled && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Enrolled</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-[13px] text-slate-500">
                      Anand IISER ·{' '}
                      {selectedIsWorkshop ? 'Workshop (Paid)' : 'Internship (Unpaid · No Payment)'} ·{' '}
                      {selectedTrack.durationLabel} · {selectedTrack.modeLabel}
                    </p>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-mono font-bold text-white tabular-nums tracking-tight shadow-[0_6px_16px_-4px_rgba(225,29,72,0.55)] shrink-0"
                    title={closesLabel ? `Closes ${closesLabel}` : 'Live window'}
                  >
                    <Clock className="w-3 h-3 shrink-0 text-rose-100" />
                    <span>{countdownText}</span>
                  </span>
                </div>

                {/* Pricing Strip (Workshops) vs Unpaid Policy Strip (Internships) */}
                {selectedIsWorkshop ? (
                  <div className="rounded-xl bg-[#f4f8ff] border border-blue-200/70 p-4 space-y-2">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="text-2xl font-bold text-slate-900 tabular-nums">
                        ₹{selectedTrack.priceInr ?? 0}
                      </span>
                      {selectedTrack.previousPriceInr !== null &&
                        selectedTrack.previousPriceInr > (selectedTrack.priceInr ?? 0) && (
                          <span className="text-xs text-slate-400 line-through tabular-nums">
                            ₹{selectedTrack.previousPriceInr}
                          </span>
                        )}
                      {selectedTrack.discountLabel && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-50/90 border border-emerald-200/90 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <Tag className="w-3 h-3" />
                          {selectedTrack.discountLabel}
                        </span>
                      )}
                    </div>
                    {selectedTrack.extraTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTrack.extraTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-white/80 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-50/90 border border-emerald-200/85 p-4 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-emerald-900">
                        Unpaid · No Payment / Stipend: None
                      </span>
                      <span className="rounded bg-white border border-emerald-200 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-emerald-700">
                        ₹0 Application Fee
                      </span>
                    </div>
                    <p className="text-[11.5px] text-emerald-800/85 leading-relaxed">
                      This is an unpaid, mentor-guided learning internship with zero payment or fees required.
                    </p>
                  </div>
                )}

                {/* Primary Color-Coded Action Button */}
                {selectedSafeUrl ? (
                  <a
                    href={selectedSafeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (user?.uid) {
                        void recordCareerEnrollClick(user.uid, selectedTrack);
                      }
                    }}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-xs font-bold uppercase tracking-[0.1em] text-white transition ${
                      selectedIsWorkshop
                        ? 'bg-gradient-to-r from-[#2178e8] to-[#195cc4] shadow-[0_12px_24px_-10px_rgba(33,120,232,0.72),inset_0_1px_0_rgba(255,255,255,0.28)] hover:from-[#1b6bd4] hover:to-[#1552b3]'
                        : 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-[0_12px_24px_-10px_rgba(16,185,129,0.72),inset_0_1px_0_rgba(255,255,255,0.28)] hover:from-emerald-500 hover:to-teal-500'
                    }`}
                  >
                    <span>
                      {selectedTrack.actionButtonLabel ||
                        (selectedIsWorkshop ? 'Enroll Now' : 'Apply Now')}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div className="w-full rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-center text-xs text-slate-600">
                    {selectedIsWorkshop
                      ? 'Enrollment link will be added shortly'
                      : 'Application link will be added shortly'}
                  </div>
                )}
              </div>
            </div>

            {/* Summary / Job Description Section */}
            <div className="space-y-2 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-bold text-slate-900">
                {selectedIsWorkshop ? 'Workshop Summary' : 'Job Description & Responsibilities'}
              </h2>
              <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 whitespace-pre-line">
                {selectedTrack.description ||
                  (selectedIsWorkshop
                    ? 'Full curriculum and timeline details will be shared with registered students.'
                    : 'Role responsibilities and project workflow details will be shared with selected interns.')}
              </p>
            </div>

            {/* Take-Home Work / Practical Deliverables (Internships only) */}
            {!selectedIsWorkshop && selectedTrack.takeHomeWork && (
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/45 p-4 sm:p-5 space-y-2">
                <h2 className="text-sm font-bold text-emerald-950">
                  Take-Home Work &amp; Deliverables
                </h2>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedTrack.takeHomeWork}
                </p>
              </div>
            )}

            {/* Highlights / What's Included */}
            {selectedTrack.highlights.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-bold text-slate-900">What&apos;s Included</h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedTrack.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-xs sm:text-[13px] text-slate-600">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Workshop Progress & Tickable Milestones (STRICTLY workshops only) */}
            {selectedIsWorkshop && selectedTrack.milestones.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4 sm:p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
                <div className="flex items-center justify-between text-xs sm:text-[13px]">
                  <span className="font-bold text-slate-900">Workshop Progress</span>
                  <span className="font-mono font-bold text-[#1d6fe0] tabular-nums">
                    {selectedProgress.completed}/{selectedProgress.total} ({selectedProgress.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2178e8] to-cyan-400 transition-all duration-300"
                    style={{ width: `${selectedProgress.percent}%` }}
                  />
                </div>
                <ul className="space-y-1.5 pt-1">
                  {selectedTrack.milestones.map((m) => (
                    <li key={m.id} className="flex items-center gap-2 text-xs sm:text-[13px]">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          m.completed
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-600'
                            : 'border-slate-300 text-transparent'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                      </span>
                      <span className={m.completed ? 'text-slate-900 font-medium' : 'text-slate-500'}>
                        {m.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Landscape Certificate Preview / Issued Download */}
            <div className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {selectedIsGranted ? 'Issued Certificate' : 'Certificate Preview'}
                </h2>
                {!selectedIsGranted && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600">
                    <Lock className="w-3 h-3" />
                    Stamp locked
                  </span>
                )}
              </div>

              {selectedIsGranted && selectedReq ? (
                <CertificateCard
                  mode="issued"
                  tone="light"
                  requestId={selectedReq.requestId}
                  certificateId={selectedReq.certificateId}
                  issuedAt={selectedReq.issuedAt}
                  studentName={selectedReq.studentName}
                  trackType={selectedReq.trackType}
                  trackTitle={selectedReq.trackTitle}
                  customCertificateText={selectedReq.customCertificateText}
                  allowDownload
                />
              ) : (
                <CertificateCard
                  mode="preview"
                  tone="light"
                  studentName={user?.displayName || 'Your Name'}
                  trackType={selectedTrack.type}
                  trackTitle={selectedTrack.title}
                  customCertificateText={selectedTrack.defaultCertificateText}
                  allowDownload={false}
                />
              )}
            </div>

            {/* Completion Declaration Flow — Certificate request button shown strictly to enrolled students */}
            <div
              className={`rounded-xl border p-4 sm:p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${
                selectedIsEnrolled
                  ? 'border-emerald-300/80 bg-emerald-50/45'
                  : 'border-slate-200/80 bg-[#f8fafc]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-[13px] font-bold text-slate-900">
                  <Award className={`w-4 h-4 ${selectedIsEnrolled ? 'text-emerald-600' : selectedIsWorkshop ? 'text-[#261af6]' : 'text-emerald-600'}`} />
                  <span>Certificate Request</span>
                </div>
                {user && selectedIsEnrolled && !selectedIsGranted && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    <span>Enrolled · Unlocked</span>
                  </span>
                )}
              </div>

              {selectedIsGranted && selectedReq ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-emerald-700 font-medium">
                    Your certificate is ready to download above and permanently saved in My Account.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('my-account', { sectionId: 'my-certificates' })}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 transition cursor-pointer shrink-0"
                  >
                    Open My Certificates
                  </button>
                </div>
              ) : selectedIsPending ? (
                <div className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-left text-xs font-semibold leading-relaxed text-amber-800">
                  Your certificate request is sent to the admin. Admin will soon provide you the certificate and you will be notified.
                </div>
              ) : !user ? (
                <div className="rounded-lg border border-slate-200 bg-white/80 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Certificate requests are available only to enrolled students. Apply or enroll above, then sign in once confirmed.
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      openAuthModal(
                        'login',
                        'Sign in with your enrolled account to view your enrollment status.'
                      )
                    }
                    className="text-xs font-bold text-[#261af6] hover:underline shrink-0 cursor-pointer"
                  >
                    Sign in
                  </button>
                </div>
              ) : enrollmentCheckPending ? (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
                  <span>Checking your enrollment status…</span>
                </div>
              ) : !selectedIsEnrolled ? (
                <div className="w-full rounded-lg border border-slate-200 bg-slate-100/85 px-3.5 py-3 text-xs text-slate-600 leading-relaxed space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span>Enrolled Students Only</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Certificate requests are available only to students enrolled in this{' '}
                    {selectedIsWorkshop ? 'workshop' : 'internship'}. Once the admin confirms your enrollment, the request option will appear here.
                  </p>
                  <p className="text-[10.5px] font-mono text-slate-700 bg-white/85 border border-slate-200 rounded px-2 py-1 break-all">
                    Signed in as: {user.email || 'Unavailable'}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submittingTrackId === selectedTrack.id}
                  onClick={() => void handleDeclareCompletion(selectedTrack)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
                >
                  {submittingTrackId === selectedTrack.id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  Hereby I declare that I have completed the track
                </button>
              )}

              {submitError && (
                <p className="text-xs text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {submitError}
                </p>
              )}
            </div>
          </article>
        </div>
      </div>
    );
  }

  return (
    <div className="career-workspace-bg text-slate-900 min-h-[calc(100vh-68px)]">
      {/* Desktop Opening Window — kept intact, scrolls normally into listings below */}
      <CareerHeroDesktop
        totalTracks={activeTracks.length}
        workshopCount={workshopCount}
        internshipCount={internshipCount}
        closesLabel={closesLabel}
        onExplore={scrollToOpenings}
      />

      {/* Normal-Window Listings Section (No left sidebar, no filters, no horizontal countdown bar) */}
      <section
        id="career-openings"
        ref={openingsSectionRef}
        aria-label="Career Openings"
        className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-5 scroll-mt-4"
      >
        {/* Compact Red Certificate Alert Box when ready */}
        {(careerCertUnread || grantedCount > 0) && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300/65 bg-rose-500/[0.1] backdrop-blur-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]"
          >
            <div className="flex items-center gap-2.5 text-xs text-rose-800 font-medium">
              <Award className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                {grantedCount > 0
                  ? `${grantedCount} verified certificate${grantedCount > 1 ? 's' : ''} ready to download.`
                  : 'Your certificate status was updated.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {careerCertUnread && (
                <button
                  type="button"
                  onClick={() => void clearCareerCertUnread()}
                  className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('my-account', { sectionId: 'my-certificates' })}
                className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 transition cursor-pointer"
              >
                My Certificates
              </button>
            </div>
          </div>
        )}

        {/* Section Header + View Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="space-y-0.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              Openings
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              {loadingRequests
                ? 'Syncing certificate status…'
                : `${activeTracks.length} active opening${activeTracks.length === 1 ? '' : 's'} · ${workshopCount} workshop${workshopCount === 1 ? '' : 's'} · ${internshipCount} internship${internshipCount === 1 ? '' : 's'}`}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`h-9 w-9 rounded-lg flex items-center justify-center border backdrop-blur-md transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white/95 border-indigo-300 text-[#261af6] shadow-xs'
                  : 'bg-white/60 border-white/80 text-slate-500 hover:bg-white/85'
              }`}
            >
              <AlignJustify className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`h-9 w-9 rounded-lg flex items-center justify-center border backdrop-blur-md transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white/95 border-indigo-300 text-[#261af6] shadow-xs'
                  : 'bg-white/60 border-white/80 text-slate-500 hover:bg-white/85'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Listings Only — Click inside any opening to view full details */}
        {activeTracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/80 bg-white/55 backdrop-blur-xl p-10 text-center space-y-2">
            <Briefcase className="w-8 h-8 mx-auto text-slate-400 opacity-70" />
            <p className="text-sm font-semibold text-slate-700">No openings published right now</p>
            <p className="text-xs text-slate-500">
              Please check back shortly for upcoming workshops and internships.
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="space-y-3">
            {activeTracks.map((track) => {
              const isWorkshop = track.type === 'workshop';
              const prog = computeWorkshopProgress(track);
              const req = user ? requests[buildCareerCertRequestId(user.uid, track.id)] : undefined;
              const isGranted = Boolean(req && req.status === 'granted' && req.websiteAccessGranted);
              const isPending = Boolean(req && req.status === 'pending');
              const isEnrolled = isEnrolledInCareerTrack(track.id, track.type);

              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleOpenTrack(track.id)}
                  className={`relative w-full text-left rounded-[18px] p-3.5 sm:p-4 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 hover:-translate-y-0.5 ${
                    isEnrolled
                      ? 'border-2 border-emerald-500/85 bg-[radial-gradient(circle_at_0%_0%,rgba(16,185,129,0.14),transparent_42%),radial-gradient(circle_at_100%_100%,rgba(20,184,166,0.14),transparent_44%),linear-gradient(180deg,#f2fdf8_0%,#ffffff_100%)] shadow-[0_14px_32px_-16px_rgba(16,185,129,0.36)]'
                      : 'bg-white border border-slate-200/85 hover:border-slate-300 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.22)]'
                  }`}
                >
                  {/* Thumbnail */}
                  <div className="w-full sm:w-[116px] shrink-0 overflow-hidden rounded-xl border border-slate-200/80">
                    <CareerThumbnail
                      preset={track.thumbnailPreset}
                      palette={track.thumbnailPalette}
                      badge={track.thumbnailBadge}
                      title={track.title}
                      tagline={track.shortTagline}
                      type={track.type}
                      compact
                    />
                  </div>

                  {/* Center Info */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <h3 className="text-[15px] font-bold text-[#111318] leading-snug truncate">
                          {track.title}
                        </h3>
                        {isEnrolled && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shrink-0">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>Enrolled</span>
                          </span>
                        )}
                      </div>
                      <span
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-mono font-bold text-white tabular-nums tracking-tight shrink-0 shadow-[0_4px_12px_-4px_rgba(225,29,72,0.65)]"
                        title={closesLabel ? `Closes ${closesLabel}` : 'Live window'}
                      >
                        <Clock className="w-2.5 h-2.5 shrink-0 text-rose-100" />
                        <span>{countdownText}</span>
                      </span>
                    </div>

                    <p className="text-xs truncate text-slate-500">
                      {track.shortTagline ||
                        (isWorkshop ? 'Paid hands-on workshop' : 'Unpaid research & creator internship')}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                        <span
                          className={`font-bold ${
                            isWorkshop ? 'text-[#261af6]' : 'text-emerald-700'
                          }`}
                        >
                          {isWorkshop ? `Paid · ₹${track.priceInr ?? 0}` : 'Unpaid · No Payment'}
                        </span>
                        {isWorkshop && track.discountLabel && (
                          <span className="rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-[#fe6839]">
                            {track.discountLabel}
                          </span>
                        )}
                        <span aria-hidden="true" className="opacity-45">•</span>
                        <span>{track.durationLabel} · {track.modeLabel}</span>
                        {isGranted && (
                          <>
                            <span aria-hidden="true" className="opacity-45">•</span>
                            <span className="font-semibold text-emerald-700">Cert Ready</span>
                          </>
                        )}
                        {isPending && (
                          <>
                            <span aria-hidden="true" className="opacity-45">•</span>
                            <span className="font-semibold text-amber-600">Pending</span>
                          </>
                        )}
                      </div>

                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider shrink-0 ${
                          isWorkshop ? 'text-[#261af6]' : 'text-emerald-700'
                        }`}
                      >
                        View Details
                      </span>
                    </div>

                    {isWorkshop && prog.total > 0 && (
                      <div className="pt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#fe6839] to-[#261af6]"
                            style={{ width: `${prog.percent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-semibold text-slate-600 tabular-nums">
                          {prog.percent}%
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {activeTracks.map((track) => {
              const req = user ? requests[buildCareerCertRequestId(user.uid, track.id)] : undefined;
              const isGranted = Boolean(req && req.status === 'granted' && req.websiteAccessGranted);
              const isPending = Boolean(req && req.status === 'pending');
              const isEnrolled = isEnrolledInCareerTrack(track.id, track.type);

              return (
                <CareerMeshCard
                  key={track.id}
                  track={track}
                  isEnrolled={isEnrolled}
                  isGranted={isGranted}
                  isPending={isPending}
                  countdownText={countdownText}
                  onClick={() => handleOpenTrack(track.id)}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default CareerPage;
