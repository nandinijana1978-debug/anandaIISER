import { ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import type { CareerCardDesign, CareerTrack } from '../services/career';
import { computeWorkshopProgress } from '../services/career';
import { CareerStickerIcon } from './CareerThumbnails';

interface CareerMeshCardProps {
  track: CareerTrack;
  isSelected?: boolean;
  isEnrolled?: boolean;
  isGranted?: boolean;
  isPending?: boolean;
  countdownText?: string | null;
  onClick?: () => void;
  previewOnly?: boolean;
}

export const CAREER_CARD_DESIGNS: Array<{
  id: CareerCardDesign;
  label: string;
  swatch: string;
}> = [
  { id: 'amber-panel', label: 'Clarity Split', swatch: 'linear-gradient(135deg,#818cf8,#dbeafe,#ffffff)' },
  { id: 'cobalt-chips', label: 'Fluted Cobalt', swatch: 'linear-gradient(160deg,#e0e7ff,#6366f1,#261af6)' },
  { id: 'coral-deck', label: 'Fluted Ember', swatch: 'linear-gradient(165deg,#ffbc82,#fe6839,#f94f06)' },
  { id: 'emerald-aurora', label: 'Stat Mint', swatch: 'linear-gradient(160deg,#f0fdf9,#6ee7b7,#059669)' },
];

const FLUTED_RIB_OVERLAY =
  'repeating-linear-gradient(90deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.06) 14px, rgba(15,23,42,0.04) 14px, rgba(15,23,42,0.01) 30px)';

function BlossomSvg({ className, idSuffix }: { className?: string; idSuffix: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`petal-${idSuffix}`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#fff3d1" />
          <stop offset="48%" stopColor="#ffaa66" />
          <stop offset="100%" stopColor="#fe5b1d" />
        </radialGradient>
      </defs>
      <g transform="translate(60 60)">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-28"
            rx="19"
            ry="26"
            transform={`rotate(${deg})`}
            fill={`url(#petal-${idSuffix})`}
          />
        ))}
        <circle cx="0" cy="0" r="11" fill="#261af6" />
      </g>
    </svg>
  );
}

/**
 * Editorial fluted-glass and crisp split cards for Career Workshops & Internships.
 * Static clean borders with top-right red live countdown flag.
 */
export function CareerMeshCard({
  track,
  isSelected = false,
  isEnrolled = false,
  isGranted = false,
  isPending = false,
  countdownText,
  onClick,
  previewOnly = false,
}: CareerMeshCardProps) {
  const isWorkshop = track.type === 'workshop';
  const design: CareerCardDesign =
    track.cardDesign || (isWorkshop ? 'amber-panel' : 'emerald-aurora');
  const prog = computeWorkshopProgress(track);
  const priceLabel = isWorkshop ? `₹${track.priceInr ?? 0}` : 'Unpaid';
  const subtitle =
    track.shortTagline ||
    (isWorkshop
      ? `${track.durationLabel} · ${track.modeLabel} cohort with verified certificate.`
      : `${track.durationLabel} · Unpaid mentor-guided internship.`);
  const kindLabel = isWorkshop ? 'Workshop' : 'Internship';
  const stickerMain = isWorkshop ? 'bulb' : 'cursor';
  const stickerAlt = isWorkshop ? 'pencil' : 'starburst';

  const showEnrolled = isEnrolled && !previewOnly;

  const selectedRing = isSelected
    ? isWorkshop
      ? 'ring-2 ring-[#261af6] ring-offset-2 ring-offset-[#f4f6fc]'
      : 'ring-2 ring-emerald-600 ring-offset-2 ring-offset-[#f4f6fc]'
    : showEnrolled
      ? 'border-2 border-emerald-500 ring-2 ring-emerald-400/30 shadow-[0_20px_42px_-16px_rgba(16,185,129,0.46)]'
      : '';

  const baseButtonClass = `relative w-full h-full min-h-[296px] sm:min-h-[322px] text-left rounded-[22px] overflow-hidden flex flex-col transition-all duration-200 ${
    previewOnly ? 'cursor-default' : 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]'
  } ${selectedRing}`;

  const enrolledCornerSheen = showEnrolled ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5]"
      style={{
        background:
          'radial-gradient(circle at 0% 0%, rgba(16,185,129,0.22) 0%, rgba(16,185,129,0) 42%), radial-gradient(circle at 100% 100%, rgba(20,184,166,0.24) 0%, rgba(20,184,166,0) 46%)',
      }}
    />
  ) : null;

  const countdownFlag = countdownText ? (
    <span
      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-mono font-bold text-white tabular-nums tracking-tight shadow-[0_6px_14px_-4px_rgba(225,29,72,0.7)] border border-rose-300/40 shrink-0"
      title="Remaining time in current Career window"
    >
      <Clock className="w-2.5 h-2.5 shrink-0 text-rose-100" aria-hidden="true" />
      <span>{countdownText}</span>
    </span>
  ) : null;

  const enrolledBadge = showEnrolled ? (
    <span
      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 border border-emerald-200/80 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white shadow-xs"
      title="You are enrolled in this opening"
    >
      <CheckCircle2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
      <span>Enrolled</span>
    </span>
  ) : null;

  const statusBadge = isGranted ? (
    <span className="inline-flex items-center rounded-md bg-emerald-700 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white shadow-xs">
      Cert Ready
    </span>
  ) : isPending ? (
    <span className="inline-flex items-center rounded-md bg-amber-500 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white shadow-xs">
      Pending
    </span>
  ) : track.discountLabel && isWorkshop ? (
    <span className="inline-flex items-center rounded-md bg-[#111318]/85 px-2 py-0.5 text-[9.5px] font-bold text-amber-200">
      {track.discountLabel}
    </span>
  ) : null;

  /* ── Design 1: Clarity Split ── */
  if (design === 'amber-panel') {
    return (
      <button
        type="button"
        onClick={previewOnly ? undefined : onClick}
        className={`${baseButtonClass} bg-white ${
          showEnrolled
            ? ''
            : 'border border-slate-200/80 shadow-[0_14px_34px_-18px_rgba(38,26,246,0.22)]'
        }`}
      >
        {enrolledCornerSheen}
        {/* Top soft lavender-periwinkle visual banner */}
        <div
          className="relative w-full h-[136px] shrink-0 flex items-end justify-center overflow-hidden px-3.5 pt-3"
          style={{
            background:
              'radial-gradient(circle at 18% 22%, #c7d2fe 0%, rgba(199,210,254,0) 56%), radial-gradient(circle at 86% 24%, #fed7aa 0%, rgba(254,215,170,0) 50%), linear-gradient(135deg, #6366f1 0%, #8b95ff 46%, #e0e7ff 100%)',
          }}
        >
          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-1.5 z-10">
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              <span className="rounded-md bg-white/90 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#1e1b4b]">
                {kindLabel}
              </span>
              {enrolledBadge}
              {statusBadge}
            </div>
            {countdownFlag}
          </div>

          <div className="relative z-10 flex items-end -space-x-3 translate-y-1.5">
            <span className="h-[72px] w-[72px] rounded-full bg-white/85 border-2 border-white shadow-[0_10px_24px_-12px_rgba(15,23,42,0.28)] flex items-center justify-center">
              <CareerStickerIcon id={stickerMain} size={46} />
            </span>
            <span className="h-[48px] w-[48px] rounded-full bg-[#fff7ed] border-2 border-white shadow-md flex items-center justify-center -translate-y-1">
              <CareerStickerIcon id={stickerAlt} size={30} />
            </span>
          </div>
        </div>

        {/* Crisp white content body */}
        <div className="flex-1 w-full p-4.5 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <h3 className="text-[19px] font-bold tracking-[-0.03em] leading-[1.15] text-[#111318] line-clamp-2">
              {track.title}
            </h3>
            <p className="text-[11.5px] leading-snug text-slate-500 line-clamp-2">{subtitle}</p>
          </div>

          {isWorkshop && prog.total > 0 && (
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#fe6839] to-[#261af6]"
                  style={{ width: `${prog.percent}%` }}
                />
              </div>
              <div className="flex justify-between text-[9.5px] font-semibold text-slate-500 tabular-nums">
                <span>Cohort progress</span>
                <span>{prog.percent}%</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-[#111318] truncate tabular-nums">
                {priceLabel}
              </div>
              <div className="text-[10.5px] text-slate-400 truncate">
                {track.durationLabel} · {track.modeLabel}
              </div>
            </div>
            <span
              aria-hidden="true"
              className="h-9 w-9 shrink-0 rounded-full border border-slate-300 text-[#111318] flex items-center justify-center transition-colors group-hover:bg-slate-900 group-hover:text-white"
            >
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
        </div>
      </button>
    );
  }

  /* ── Design 2: Fluted Cobalt ── */
  if (design === 'cobalt-chips') {
    return (
      <button
        type="button"
        onClick={previewOnly ? undefined : onClick}
        className={`${baseButtonClass} ${
          showEnrolled
            ? ''
            : 'border border-indigo-200/80 shadow-[0_18px_38px_-18px_rgba(38,26,246,0.42)]'
        }`}
        style={{
          background:
            'radial-gradient(circle at 20% 10%, #ffffff 0%, rgba(255,255,255,0) 48%), linear-gradient(175deg, #e7ecff 0%, #c7d2fe 36%, #5a6af8 72%, #261af6 100%)',
        }}
      >
        {enrolledCornerSheen}
        {/* Subtle vertical fluted glass ribs */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-75"
          style={{ backgroundImage: FLUTED_RIB_OVERLAY }}
        />

        {/* Floating warm peach blossom illustrations */}
        <BlossomSvg
          idSuffix={`${track.id}-a`}
          className="pointer-events-none absolute -left-5 bottom-9 w-28 h-28 drop-shadow-[0_14px_22px_rgba(254,104,57,0.3)]"
        />
        <BlossomSvg
          idSuffix={`${track.id}-b`}
          className="pointer-events-none absolute -right-4 top-[44%] w-20 h-20 rotate-12 drop-shadow-[0_12px_18px_rgba(254,104,57,0.28)]"
        />

        {/* Signature vertical frosted refraction pane down center-left */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[38%] w-[26%] backdrop-blur-[6px] bg-white/[0.08] border-x border-white/15"
        />

        <div className="relative z-10 flex-1 flex flex-col justify-between p-4.5 sm:p-5">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#14172b]">
                  <span className="h-5 w-5 rounded-md bg-gradient-to-br from-[#fe6839] to-[#261af6] text-white text-[9px] font-black flex items-center justify-center shadow-xs">
                    IX
                  </span>
                  <span>{kindLabel}</span>
                </div>
                {enrolledBadge}
                {statusBadge}
              </div>
              {countdownFlag}
            </div>

            <div className="space-y-1">
              <h3 className="text-[20px] font-bold tracking-[-0.03em] leading-[1.12] text-[#0f1328] line-clamp-3">
                {track.title}
              </h3>
              <p className="text-[11px] leading-snug text-[#1e2547]/80 line-clamp-2 max-w-[90%]">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-4">
            <span className="inline-flex items-center gap-1 rounded-full border border-white/65 bg-white/18 backdrop-blur-md px-3 py-1 text-[10.5px] font-semibold text-white tabular-nums">
              {priceLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/55 bg-white/14 backdrop-blur-md px-3 py-1 text-[10.5px] font-semibold text-white">
              {track.durationLabel}
            </span>
            <span
              aria-hidden="true"
              className="ml-auto h-8 w-8 rounded-full border border-white/65 bg-white/20 backdrop-blur-md text-white flex items-center justify-center"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>
      </button>
    );
  }

  /* ── Design 3: Fluted Ember ── */
  if (design === 'coral-deck') {
    return (
      <button
        type="button"
        onClick={previewOnly ? undefined : onClick}
        className={`${baseButtonClass} ${
          showEnrolled
            ? ''
            : 'border border-orange-300/70 shadow-[0_18px_38px_-18px_rgba(254,94,15,0.46)]'
        }`}
        style={{
          background:
            'linear-gradient(180deg, #ffbe84 0%, #ff9349 44%, #fe6839 76%, #f94e06 100%)',
        }}
      >
        {enrolledCornerSheen}
        {/* Subtle vertical fluted glass ribs */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ backgroundImage: FLUTED_RIB_OVERLAY }}
        />

        {/* Warm glowing bottom sphere bloom */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-[210px] h-[210px] rounded-full blur-[22px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,244,200,0.92) 0%, rgba(255,196,120,0.65) 45%, rgba(254,104,57,0) 75%)',
          }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[22%] w-[20%] backdrop-blur-[3px] bg-white/[0.06]"
        />

        <div className="relative z-10 flex-1 flex flex-col justify-between p-4.5 sm:p-5 text-white">
          <div className="space-y-3.5">
            {/* Story-style thin top hairline */}
            <div className="h-[2px] w-full rounded-full bg-white/35 overflow-hidden">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: isWorkshop && prog.total > 0 ? `${Math.max(prog.percent, 22)}%` : '62%' }}
              />
            </div>

            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white">
                  <span className="h-5 w-5 rounded-full bg-white text-[#fe6839] text-[9px] font-black flex items-center justify-center shadow-xs">
                    IX
                  </span>
                  <span className="drop-shadow-xs">{kindLabel}</span>
                </div>
                {enrolledBadge}
                {statusBadge}
              </div>
              {countdownFlag ?? (
                <ArrowUpRight className="w-4 h-4 text-white/90" aria-hidden="true" />
              )}
            </div>

            <div className="space-y-2 pt-1">
              <h3 className="text-[21px] font-bold tracking-[-0.03em] leading-[1.12] text-white line-clamp-3 drop-shadow-[0_2px_10px_rgba(124,45,18,0.18)]">
                {track.title}
              </h3>
              <p className="text-[12px] leading-snug text-white/92 line-clamp-2 max-w-[92%]">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-white/95">
              <span className="rounded-full bg-white/22 backdrop-blur-md border border-white/35 px-2.5 py-0.5 tabular-nums">
                {priceLabel}
              </span>
              <span className="rounded-full bg-black/14 backdrop-blur-md border border-white/25 px-2.5 py-0.5">
                {track.durationLabel}
              </span>
            </div>
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/95">
              View
            </span>
          </div>
        </div>
      </button>
    );
  }

  /* ── Design 4: Stat Mint ── */
  return (
    <button
      type="button"
      onClick={previewOnly ? undefined : onClick}
      className={`${baseButtonClass} ${
        showEnrolled
          ? ''
          : 'border border-emerald-200/85 shadow-[0_16px_34px_-18px_rgba(5,150,105,0.34)]'
      }`}
      style={{
        background:
          'radial-gradient(circle at 16% 12%, #ffffff 0%, rgba(255,255,255,0) 50%), linear-gradient(165deg, #ecfdf5 0%, #b7f0d7 46%, #34d399 100%)',
      }}
    >
      {enrolledCornerSheen}
      {/* Subtle vertical fluted glass ribs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-65"
        style={{ backgroundImage: FLUTED_RIB_OVERLAY }}
      />

      <div className="relative z-10 flex-1 flex flex-col justify-between p-4.5 sm:p-5 gap-3">
        {/* Top Overlapping Icon Token Row + Top-Right Countdown Flag */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div className="flex -space-x-2.5 shrink-0">
              <span className="h-8 w-8 rounded-full bg-white border-2 border-[#ecfdf5] shadow-xs flex items-center justify-center">
                <CareerStickerIcon id="bulb" size={20} />
              </span>
              <span className="h-8 w-8 rounded-full bg-white border-2 border-[#ecfdf5] shadow-xs flex items-center justify-center">
                <CareerStickerIcon id="cursor" size={19} />
              </span>
              <span className="h-8 w-8 rounded-full bg-white border-2 border-[#ecfdf5] shadow-xs flex items-center justify-center">
                <CareerStickerIcon id="pencil" size={19} />
              </span>
            </div>
            {enrolledBadge}
            {statusBadge}
          </div>
          {countdownFlag ?? (
            <span className="rounded-md bg-white/80 border border-emerald-200 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-emerald-800">
              {kindLabel}
            </span>
          )}
        </div>

        {/* Crisp White Stat Tile */}
        <div className="rounded-2xl bg-white/95 border border-white px-4 py-3.5 shadow-[0_12px_26px_-14px_rgba(5,150,105,0.28)] flex items-end justify-between gap-3">
          <div className="text-[10.5px] leading-tight text-slate-500 font-medium">
            {track.modeLabel}
            <br />
            {track.durationLabel}
          </div>
          <div className="text-[26px] font-bold tracking-[-0.04em] leading-none text-[#0f172a] tabular-nums">
            {isWorkshop ? `₹${track.priceInr ?? 0}` : 'UNPAID'}
          </div>
        </div>

        {isWorkshop && prog.total > 0 && (
          <div className="h-1.5 w-full rounded-full bg-white/55 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-700"
              style={{ width: `${prog.percent}%` }}
            />
          </div>
        )}

        {/* Bottom Title & Arrow */}
        <div className="flex items-end justify-between gap-3 pt-1">
          <div className="min-w-0 space-y-1">
            <h3 className="text-[17px] font-bold tracking-[-0.025em] leading-tight text-[#07261c] line-clamp-2">
              {track.title}
            </h3>
            <p className="text-[11px] leading-snug text-[#064e3b]/80 line-clamp-1">{subtitle}</p>
          </div>
          <span
            aria-hidden="true"
            className="h-9 w-9 shrink-0 rounded-full bg-white/90 border border-emerald-300/80 text-[#064e3b] flex items-center justify-center"
          >
            <ArrowUpRight className="w-4 h-4" />
          </span>
        </div>
      </div>
    </button>
  );
}

