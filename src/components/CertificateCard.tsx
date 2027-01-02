import { useEffect, useId, useState } from 'react';
import { Download, FileImage, FileText, Lock, ShieldCheck } from 'lucide-react';
import {
  CAREER_CERT_SEAL_URL,
  formatCareerDate,
  maskStudentNameForPreview,
} from '../services/career';
import { useFirebase } from './FirebaseProvider';

export interface CertificateCardProps {
  mode: 'preview' | 'issued';
  requestId?: string | null;
  certificateId?: string | null;
  issuedAt?: unknown;
  studentName?: string | null;
  trackType: 'internship' | 'workshop';
  trackTitle: string;
  customCertificateText?: string;
  /** Shows download buttons only when mode === 'issued' and access granted */
  allowDownload?: boolean;
  /** Visual tone for the surrounding download bar (defaults to 'dark'). */
  tone?: 'dark' | 'light';
}

async function fetchProtectedSignatureDataUrl(
  getToken: () => Promise<string>,
  requestId: string
): Promise<string | null> {
  const token = await getToken();
  const res = await fetch(
    `/api/career/signature?requestId=${encodeURIComponent(requestId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );
  if (!res.ok) return null;
  const blob = await res.blob();
  return new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(blob);
  });
}

/**
 * Exact IX squircle logo rendered WITHOUT any TM mark for certificates.
 */
function CertificateIxLogo({ size = 32 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  const squircle =
    'M60 4 C95 4 116 14 116 60 C116 106 95 116 60 116 C25 116 4 106 4 60 C4 14 25 4 60 4 Z';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className="shrink-0 block"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`cert-clip-${uid}`}>
          <path d={squircle} />
        </clipPath>
        <radialGradient id={`cert-tr-${uid}`} cx="84%" cy="10%" r="60%">
          <stop offset="0%" stopColor="#0f4bff" stopOpacity="1" />
          <stop offset="56%" stopColor="#00169a" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`cert-bl-${uid}`} cx="14%" cy="88%" r="62%">
          <stop offset="0%" stopColor="#2d6fff" stopOpacity="1" />
          <stop offset="52%" stopColor="#001aa8" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath={`url(#cert-clip-${uid})`}>
        <path d={squircle} fill="#000000" />
        <rect x="0" y="0" width="120" height="120" fill={`url(#cert-tr-${uid})`} />
        <rect x="0" y="0" width="120" height="120" fill={`url(#cert-bl-${uid})`} />
        <g fill="#f4f7ff">
          <rect x="26" y="41" width="15" height="40" />
          <polygon points="46,41 59.5,41 95,81 81.5,81" />
          <polygon points="81.5,41 95,41 59.5,81 46,81" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Distinct left-edge geometric illustration ribbon inspired by Bauhaus modular panels.
 * - `internship`: Structured royal navy, cobalt, cyan, emerald, and gold pathway/compass geometry.
 * - `workshop`: Creative deep plum, coral, rose, marigold, violet, and teal maker/studio geometry.
 */
function CertificateLeftRibbon({ trackType }: { trackType: 'internship' | 'workshop' }) {
  const uid = useId().replace(/:/g, '');

  if (trackType === 'internship') {
    return (
      <svg
        viewBox="0 0 260 1035"
        preserveAspectRatio="none"
        className="h-full w-full block select-none pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`ribbon-intern-${uid}`}>
            <rect x="0" y="0" width="260" height="1035" />
          </clipPath>
        </defs>
        <g clipPath={`url(#ribbon-intern-${uid})`}>
          {/* Deep navy base */}
          <rect x="0" y="0" width="260" height="1035" fill="#0c1644" />

          {/* Band 1 (y: 0..235): Teal vertical columns + cyan stepped architecture */}
          <rect x="0" y="0" width="130" height="235" fill="#0f766e" />
          <rect x="18" y="0" width="18" height="205" rx="9" fill="#f1f5f9" />
          <rect x="52" y="0" width="18" height="168" rx="9" fill="#38bdf8" />
          <rect x="86" y="0" width="18" height="214" rx="9" fill="#f59e0b" />

          <rect x="130" y="0" width="130" height="145" fill="#0ea5e9" />
          <path d="M130 0 H218 V44 H176 V92 H130 Z" fill="#0c1644" />
          <path d="M130 145 A65 65 0 0 0 260 145 Z" fill="#f8fafc" />
          <path d="M130 190 A65 65 0 0 0 260 190 Z" fill="#2563eb" />

          {/* Band 2 (y: 235..500): Orbital compass reticle + golden directional starburst */}
          <rect x="0" y="235" width="260" height="265" fill="#0c1644" />
          <circle cx="76" cy="356" r="46" fill="#2563eb" />
          <circle cx="76" cy="356" r="24" fill="none" stroke="#f8fafc" strokeWidth="7" />
          <circle cx="76" cy="356" r="7" fill="#10b981" />

          {/* 8-ray compass starburst on right */}
          <g transform="translate(192, 358)">
            <rect x="-5" y="-44" width="10" height="88" rx="3" fill="#f59e0b" />
            <rect x="-44" y="-5" width="88" height="10" rx="3" fill="#f59e0b" />
            <rect x="-4" y="-38" width="8" height="76" rx="2" transform="rotate(45)" fill="#fbbf24" />
            <rect x="-4" y="-38" width="8" height="76" rx="2" transform="rotate(-45)" fill="#fbbf24" />
            <circle cx="0" cy="0" r="10" fill="#0c1644" />
          </g>

          {/* Horizontal accent beam */}
          <rect x="0" y="476" width="260" height="24" fill="#10b981" />

          {/* Band 3 (y: 500..770): Career ladder chevrons + vertical pillar bridge */}
          <rect x="0" y="500" width="130" height="270" fill="#16245c" />
          <polygon points="0,500 130,575 0,650" fill="#38bdf8" />
          <polygon points="0,620 130,695 0,770" fill="#2563eb" />
          <polygon points="130,575 130,695 62,635" fill="#f59e0b" />

          <rect x="130" y="500" width="130" height="270" fill="#0ea5e9" />
          <path d="M130 500 H260 V635 A65 65 0 0 1 130 635 Z" fill="#1e3a8a" />
          <circle cx="195" cy="585" r="24" fill="#f8fafc" />
          <path d="M130 770 A65 65 0 0 1 260 770 Z" fill="#10b981" />

          {/* Band 4 (y: 770..1035): Sweeping concentric base arches + geometric prism grid */}
          <rect x="0" y="770" width="260" height="265" fill="#081033" />
          <path d="M0 770 H130 V1035 H0 Z" fill="#1d4ed8" />
          <path d="M0 905 A130 130 0 0 1 130 775 V905 Z" fill="#38bdf8" />
          <path d="M0 1035 A130 130 0 0 1 130 905 V1035 Z" fill="#f59e0b" />

          <g fill="#10b981">
            <polygon points="130,770 260,770 130,902" />
            <polygon points="130,902 260,902 130,1035" />
          </g>
          <g fill="#0ea5e9">
            <polygon points="260,770 260,902 195,836" />
            <polygon points="260,902 260,1035 195,968" />
          </g>
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 260 1035"
      preserveAspectRatio="none"
      className="h-full w-full block select-none pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`ribbon-workshop-${uid}`}>
          <rect x="0" y="0" width="260" height="1035" />
        </clipPath>
      </defs>
      <g clipPath={`url(#ribbon-workshop-${uid})`}>
        {/* Deep plum-indigo ground */}
        <rect x="0" y="0" width="260" height="1035" fill="#23113c" />

        {/* Band 1 (y: 0..235): Kinetic studio diagonal stripes + stacked bowls */}
        <rect x="0" y="0" width="134" height="235" fill="#f97316" />
        <polygon points="0,0 44,0 0,72" fill="#facc15" />
        <polygon points="74,0 118,0 0,194 0,122" fill="#facc15" />
        <polygon points="134,36 134,108 56,235 12,235" fill="#23113c" />
        <polygon points="134,158 134,235 88,235" fill="#ec4899" />

        <rect x="134" y="0" width="126" height="235" fill="#23113c" />
        <path d="M134 22 H260 V112 H188 V66 H134 Z" fill="#8b5cf6" />
        <path d="M134 112 A63 63 0 0 0 260 112 Z" fill="#ec4899" />
        <path d="M134 176 A63 63 0 0 0 260 176 Z" fill="#14b8a6" />

        {/* Band 2 (y: 235..510): Coral maker ring + yellow 10-ray studio rosette */}
        <rect x="0" y="235" width="260" height="275" fill="#23113c" />
        <circle cx="72" cy="368" r="48" fill="#ec4899" />
        <circle cx="72" cy="368" r="21" fill="#23113c" />
        <circle cx="72" cy="368" r="9" fill="#facc15" />

        {/* 10-petal studio spark */}
        <g transform="translate(190, 368)">
          <ellipse cx="0" cy="0" rx="11" ry="48" fill="#facc15" />
          <ellipse cx="0" cy="0" rx="11" ry="48" transform="rotate(36)" fill="#f97316" />
          <ellipse cx="0" cy="0" rx="11" ry="48" transform="rotate(72)" fill="#facc15" />
          <ellipse cx="0" cy="0" rx="11" ry="48" transform="rotate(108)" fill="#f97316" />
          <ellipse cx="0" cy="0" rx="11" ry="48" transform="rotate(144)" fill="#facc15" />
          <circle cx="0" cy="0" r="14" fill="#23113c" />
        </g>

        {/* Band 3 (y: 510..790): Interlocking Swiss workshop curves */}
        <path d="M0 510 A128 128 0 0 1 128 638 H0 Z" fill="#f97316" />
        <path d="M128 638 A128 128 0 0 1 260 510 V638 Z" fill="#ec4899" />
        <path d="M174 638 A82 82 0 0 1 260 556 V638 Z" fill="#23113c" />

        <path d="M0 638 A130 130 0 0 0 260 638 H196 A66 66 0 0 1 64 638 Z" fill="#facc15" />
        <path d="M64 638 A66 66 0 0 0 196 638 Z" fill="#14b8a6" />
        <rect x="44" y="746" width="172" height="22" rx="11" fill="#8b5cf6" />

        {/* Band 4 (y: 790..1035): Marigold leaf + Bauhaus triangle mosaic */}
        <rect x="0" y="790" width="130" height="245" fill="#0f766e" />
        <path d="M0 1035 C0 910 38 825 130 790 C130 915 92 1000 0 1035 Z" fill="#facc15" />

        <g fill="#f97316">
          <polygon points="130,790 260,790 130,912" />
          <polygon points="130,912 260,912 130,1035" />
        </g>
        <g fill="#ec4899">
          <polygon points="260,790 260,912 195,851" />
          <polygon points="260,912 260,1035 195,974" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Horizontal landscape certificate component.
 * - `mode="preview"`: masked student name, NO stamp PNG, seal locked, NO download buttons.
 * - `mode="issued"`: full name, verified seal PNG, lazy-loaded PDF & PNG download triggers.
 */
export function CertificateCard({
  mode,
  requestId,
  certificateId,
  issuedAt,
  studentName,
  trackType,
  trackTitle,
  customCertificateText = '',
  allowDownload = false,
  tone = 'dark',
}: CertificateCardProps) {
  const { user } = useFirebase();
  const [downloading, setDownloading] = useState<'pdf' | 'png' | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  const isPreview = mode === 'preview';
  const displayName = isPreview
    ? maskStudentNameForPreview(studentName)
    : (studentName || 'Student').trim();
  const displayId = isPreview ? 'AIX-XXXX-PREVIEW' : certificateId || 'AIX-ISSUED';
  const displayDate = isPreview ? 'Pending Issue' : formatCareerDate(issuedAt);
  const bgCornerLabel = trackType === 'internship' ? 'INTERNSHIP' : 'WORKSHOP';

  useEffect(() => {
    if (isPreview || !requestId || !user) {
      setSignatureDataUrl(null);
      return;
    }
    let cancelled = false;
    fetchProtectedSignatureDataUrl(() => user.getIdToken(), requestId)
      .then((dataUrl) => {
        if (!cancelled) {
          setSignatureDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSignatureDataUrl(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isPreview, requestId, user]);

  const handleDownload = async (format: 'pdf' | 'png') => {
    if (isPreview || !allowDownload || downloading) return;
    setDownloading(format);
    setDownloadError(null);
    try {
      let resolvedSignature = signatureDataUrl;
      if (!resolvedSignature && requestId && user) {
        resolvedSignature = await fetchProtectedSignatureDataUrl(
          () => user.getIdToken(),
          requestId
        );
        if (resolvedSignature) {
          setSignatureDataUrl(resolvedSignature);
        }
      }
      if (!resolvedSignature) {
        setDownloadError('Could not load the authorized signature. Please refresh and try again.');
        return;
      }

      // Lazy-load the certificate Canvas + jsPDF engine ONLY when downloading.
      const engine = await import('../services/careerCertificateEngine');
      const payload = {
        certificateId: displayId,
        issueDateLabel: displayDate,
        studentName: displayName,
        trackType,
        trackTitle,
        customCertificateText,
        signatureDataUrl: resolvedSignature,
      };
      if (format === 'pdf') {
        await engine.downloadCertificatePdf(payload);
      } else {
        await engine.downloadCertificatePng(payload);
      }
    } catch (err) {
      console.error('Certificate export error:', err);
      setDownloadError('Could not generate the certificate file. Please try again.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Landscape Frame */}
      <div
        className={`relative w-full aspect-[16/11.3] overflow-hidden rounded-2xl bg-[#070b1a] p-2.5 sm:p-4 shadow-2xl border border-white/10 ${
          isPreview ? 'select-none' : ''
        }`}
        onContextMenu={isPreview ? (e) => e.preventDefault() : undefined}
      >
        {/* Multi-color corner waves matching the landscape certificate style */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 1600 1131"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 0 H460 C320 120 160 260 0 520 Z" fill="#0ea5e9" />
          <path d="M520 0 C860 180 1260 180 1600 0 V260 C1360 210 960 240 520 0 Z" fill="#f59e0b" />
          <path d="M1600 210 C1410 390 1410 740 1600 900 Z" fill="#6366f1" />
          <path d="M0 620 C120 780 120 960 300 1131 H0 Z" fill="#ec4899" />
          <path d="M320 1131 C640 960 980 960 1340 1131 Z" fill="#2563eb" />
          <path d="M1180 1131 C1340 990 1480 960 1600 900 V1131 Z" fill="#10b981" />
        </svg>

        {/* Inner Landscape Sheet: Left geometric illustration stripe + Right crisp white certificate sheet */}
        <div className="relative z-10 flex h-full w-full flex-row overflow-hidden rounded-xl bg-white shadow-lg">
          {/* Left geometric illustration ribbon (~17.5% width, distinct per certificate type) */}
          <div className="relative h-full w-[17.5%] shrink-0 overflow-hidden border-r border-slate-900/10">
            <CertificateLeftRibbon trackType={trackType} />
          </div>

          {/* Right certificate content sheet */}
          <div className="relative flex flex-1 min-w-0 flex-col justify-between overflow-hidden bg-white bg-[radial-gradient(circle_at_0%_0%,rgba(14,165,233,0.09)_0%,rgba(14,165,233,0)_44%),radial-gradient(circle_at_100%_0%,rgba(245,158,11,0.09)_0%,rgba(245,158,11,0)_42%),radial-gradient(circle_at_0%_100%,rgba(236,72,153,0.07)_0%,rgba(236,72,153,0)_40%),radial-gradient(circle_at_100%_100%,rgba(16,185,129,0.09)_0%,rgba(16,185,129,0)_44%),linear-gradient(135deg,#ffffff_0%,#f9fbff_50%,#ffffff_100%)] px-3 py-2.5 sm:px-7 sm:py-5 text-slate-900">
            {/* Subtle inner hairline border inside certificate body */}
            <div className="pointer-events-none absolute inset-2 sm:inset-3 rounded-lg border border-slate-900/10" />

            {/* Background Layer: Giant ultra-bold, ultra-low-opacity INTERNSHIP / WORKSHOP corner text */}
            <svg
              viewBox="0 0 1228 1035"
              preserveAspectRatio="none"
              className="pointer-events-none select-none absolute inset-0 z-[1] h-full w-full overflow-hidden"
              aria-hidden="true"
            >
              <text
                x="14"
                y="108"
                fill="rgba(15, 23, 42, 0.036)"
                fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                fontWeight="900"
                fontSize="116"
                letterSpacing="-3"
                textAnchor="start"
              >
                {bgCornerLabel}
              </text>
              <text
                x="1214"
                y="202"
                fill="rgba(15, 23, 42, 0.036)"
                fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                fontWeight="900"
                fontSize="116"
                letterSpacing="-3"
                textAnchor="end"
              >
                {bgCornerLabel}
              </text>

              {/* Faint corner directional ticks tucked inside hairline border */}
              <g stroke="rgba(15, 23, 42, 0.055)" strokeWidth="2.2" strokeLinecap="square" fill="none">
                <path d="M32 32 48 48M48 39v9h-9" />
                <path d="M1196 32 1180 48M1180 39v9h9" />
                <path d="M32 1003 48 987M48 996v-9h-9" />
                <path d="M1196 1003 1180 987M1180 996v-9h9" />
              </g>
            </svg>

            {/* Top Row */}
            <div className="relative z-10 flex items-center justify-between text-[8px] sm:text-[11px] font-semibold text-slate-500">
              <span className="font-mono tracking-tight">Certificate {displayId}</span>
              <span>{isPreview ? 'Preview' : `Issued ${displayDate}`}</span>
            </div>

            {/* Center Lockup & Text */}
            <div className="relative z-10 flex flex-col items-center text-center my-auto px-1 sm:px-2">
              {/* Brand Lockup — IATX Edge (NO TM mark) */}
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <CertificateIxLogo size={24} />
                <span className="text-xs sm:text-xl font-bold tracking-tight text-slate-950">
                  IATX Edge
                </span>
              </div>

              <div className="mt-1 sm:mt-2 text-[7px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                {trackType === 'internship'
                  ? 'Virtual Internship Completion Certificate'
                  : 'Workshop Completion Certificate'}
              </div>

              <p className="mt-1.5 sm:mt-4 text-[9px] sm:text-sm text-slate-500">
                This is to certify that
              </p>

              <h4 className="mt-0.5 sm:mt-1 text-base sm:text-3xl font-bold tracking-tight text-slate-950 max-w-full truncate">
                {displayName}
              </h4>
              <div
                className={`mt-1 h-[2px] sm:h-[3px] w-20 sm:w-44 rounded-full bg-gradient-to-r ${
                  trackType === 'internship'
                    ? 'from-sky-500 via-blue-600 to-emerald-500'
                    : 'from-orange-500 via-pink-500 to-violet-500'
                }`}
              />

              <p className="mt-1.5 sm:mt-4 text-[9px] sm:text-sm text-slate-500">
                {trackType === 'internship'
                  ? 'has successfully completed the virtual internship:'
                  : 'has successfully completed the workshop:'}
              </p>

              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xl font-bold text-slate-800 line-clamp-2 max-w-[94%]">
                {trackTitle}
              </p>

              {customCertificateText.trim() && (
                <p className="mt-1 sm:mt-2 text-[8px] sm:text-xs text-slate-600 max-w-[88%] line-clamp-2">
                  {customCertificateText}
                </p>
              )}
            </div>

            {/* Bottom Row */}
            <div className="relative z-10 grid grid-cols-3 items-end gap-1.5 sm:gap-2 pt-1">
              {/* Left: Verified Seal ONLY on issued certificates */}
              <div className="flex items-end justify-start">
                {isPreview ? (
                  <div className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-slate-50 px-1.5 py-0.5 sm:px-2 sm:py-1 text-[7px] sm:text-[10px] font-semibold text-slate-400">
                    <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    <span>Seal locked</span>
                  </div>
                ) : (
                  <img
                    src={CAREER_CERT_SEAL_URL}
                    alt="IATX Edge Verified Seal"
                    loading="lazy"
                    className="h-10 w-10 sm:h-20 sm:w-20 object-contain opacity-95 mix-blend-multiply"
                  />
                )}
              </div>

              {/* Center: Division credit */}
              <div className="text-center pb-0.5">
                <div className="text-[6.5px] sm:text-[10px] font-medium text-slate-500">
                  Career &amp; Learning Division
                </div>
                <div className="text-[9px] sm:text-sm font-bold text-slate-900">
                  IATX Edge
                </div>
              </div>

              {/* Right: Authorized signature line (real E-signature ONLY on issued certificates) */}
              <div className="flex flex-col items-end text-right pb-0.5">
                <div className="relative flex h-7 sm:h-12 w-16 sm:w-32 items-end justify-center">
                  {!isPreview && signatureDataUrl && (
                    <img
                      src={signatureDataUrl}
                      alt="Authorized E-signature"
                      draggable={false}
                      onContextMenu={(e) => e.preventDefault()}
                      className="pointer-events-none select-none max-h-8 sm:max-h-14 w-auto max-w-[80px] sm:max-w-[152px] object-contain object-bottom mix-blend-multiply -mb-1"
                    />
                  )}
                </div>
                <div className="w-14 sm:w-28 border-b border-slate-800 mb-0.5" />
                <div className="text-[7px] sm:text-[11px] font-bold tracking-tight text-slate-900">
                  CHIEF, IATX Edge
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Download Bar (STRICTLY hidden in preview mode) */}
      {!isPreview && allowDownload && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 border ${
            tone === 'light'
              ? 'border-slate-200/90 bg-white/95 shadow-sm'
              : 'border-white/10 bg-[#111116]'
          }`}
        >
          <div
            className={`flex items-center gap-2 text-xs font-medium ${
              tone === 'light' ? 'text-emerald-700' : 'text-emerald-300'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Verified &amp; ready to download in landscape format</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => handleDownload('pdf')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 cursor-pointer ${
                tone === 'light'
                  ? 'bg-gradient-to-r from-blue-500 to-sky-400 text-white hover:from-blue-600 hover:to-sky-500 shadow-sm'
                  : 'bg-white text-black hover:bg-neutral-200'
              }`}
            >
              {downloading === 'pdf' ? (
                <Download className="w-3.5 h-3.5 animate-bounce" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              {downloading === 'pdf' ? 'Generating PDF…' : 'Download PDF'}
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => handleDownload('png')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 cursor-pointer ${
                tone === 'light'
                  ? 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
              }`}
            >
              {downloading === 'png' ? (
                <Download className="w-3.5 h-3.5 animate-bounce" />
              ) : (
                <FileImage className="w-3.5 h-3.5" />
              )}
              {downloading === 'png' ? 'Generating PNG…' : 'Download PNG'}
            </button>
          </div>
          {downloadError && (
            <p className={`w-full text-xs ${tone === 'light' ? 'text-rose-600' : 'text-rose-400'}`}>
              {downloadError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
