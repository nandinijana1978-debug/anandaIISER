import { ArrowDown, Award, Compass, Sparkles } from 'lucide-react';
import { CareerStickerIcon } from './CareerThumbnails';

interface CareerHeroDesktopProps {
  totalTracks: number;
  workshopCount: number;
  internshipCount: number;
  closesLabel: string | null;
  onExplore: () => void;
}

const FLUTED_GLASS_OVERLAY =
  'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.06) 18px, rgba(15,23,42,0.04) 18px, rgba(15,23,42,0.01) 38px)';

/**
 * Full-screen desktop-only editorial opening screen for the Career page.
 * Uses pure CSS gradients + hardcoded vector/sticker icons (zero hero stock JPGs),
 * paired with the existing career crossroads PNG cutout flanking the headline.
 * Supports normal vertical scrolling down to the openings list or clicking Explore Openings.
 */
export function CareerHeroDesktop({
  totalTracks,
  workshopCount,
  internshipCount,
  closesLabel,
  onExplore,
}: CareerHeroDesktopProps) {
  const statValue = totalTracks > 0 ? `${totalTracks}+` : 'Live';

  return (
    <section
      aria-label="Career Portal Opening"
      className="hidden lg:flex flex-col justify-between min-h-[calc(100vh-68px)] w-full overflow-hidden select-none text-[#0c0e14] bg-[radial-gradient(ellipse_75%_65%_at_50%_42%,#ffffff_0%,#f4f5f9_62%,#eaedf7_100%)]"
    >
      {/* Top Giant Editorial 3-Line Display Headline + Existing PNG Cutout on Left */}
      <div className="relative w-full max-w-[1380px] mx-auto px-10 xl:px-14 pt-6 xl:pt-10 pb-3 shrink-0 flex items-center justify-center">
        {/* Existing PNG Cutout flanking the left of the headline */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden lg:flex items-center justify-center absolute left-4 xl:left-10 top-1/2 -translate-y-1/2 w-[170px] xl:w-[225px]"
        >
          <img
            src="/assets/aistudio/Career_Paths_Crossroads_Sticker__1__3c50fce0.png"
            alt=""
            className="w-full h-auto object-contain drop-shadow-[0_18px_28px_rgba(38,26,246,0.16)] -rotate-[4deg]"
          />
        </div>

        <h1
          className="relative z-10 font-display font-semibold tracking-[-0.045em] leading-[1.01] text-[#0c0e14] flex flex-col items-center gap-1 xl:gap-1.5 text-center"
          style={{ fontSize: 'clamp(3.1rem, 5.9vw, 5.5rem)' }}
        >
          <span>Build Your Career</span>

          <span className="inline-flex items-center justify-center gap-4 xl:gap-6">
            {/* Left Gradient Pill with Hardcoded Icon (replaces previous image) */}
            <span
              className="relative inline-flex items-center justify-center gap-2 h-[0.78em] w-[1.85em] rounded-full overflow-hidden border border-white/70 shadow-[0_14px_30px_-14px_rgba(38,26,246,0.38)] shrink-0"
              style={{
                background:
                  'linear-gradient(125deg, #fe6839 0%, #ffb07c 42%, #7c83ff 74%, #261af6 100%)',
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 opacity-65"
                style={{ backgroundImage: FLUTED_GLASS_OVERLAY }}
              />
              <span className="relative z-10 inline-flex items-center justify-center h-[0.5em] w-[0.5em] rounded-full bg-white/88 shadow-xs">
                <Compass className="w-[0.3em] h-[0.3em] text-[#261af6]" strokeWidth={2.2} />
              </span>
              <span className="relative z-10 inline-flex items-center justify-center h-[0.34em] w-[0.34em] rounded-full bg-white/35 border border-white/60">
                <Sparkles className="w-[0.2em] h-[0.2em] text-white" strokeWidth={2.2} />
              </span>
            </span>

            <span>Around</span>

            {/* Right Sage Gradient Pill Badge with Hardcoded Icon (replaces previous moss image) */}
            <span
              className="inline-flex items-center gap-2.5 h-[0.78em] pl-[0.14em] pr-[0.38em] rounded-full border border-white/60 shadow-[0_12px_28px_-16px_rgba(15,23,42,0.22)] shrink-0"
              style={{
                background: 'linear-gradient(135deg, #c2dfd3 0%, #9db9ae 100%)',
              }}
            >
              <span
                className="h-[0.58em] w-[0.58em] rounded-full shrink-0 flex items-center justify-center border border-white/65 shadow-xs"
                style={{
                  background: 'linear-gradient(145deg, #ecfdf5 0%, #6ee7b7 55%, #059669 100%)',
                }}
              >
                <CareerStickerIcon id="bulb" size={30} />
              </span>
              <span className="text-left font-sans font-medium tracking-[-0.015em] leading-[1.12] text-[#0e1512] text-[12px] xl:text-[14px] whitespace-nowrap">
                Behind every
                <br />
                great idea
              </span>
            </span>
          </span>

          <span>Real World Work</span>
        </h1>
      </div>

      {/* Horizontal Hairline Divider with Curved Center Notch & Black Pill Button */}
      <div className="relative w-full shrink-0 my-1 xl:my-2 flex items-center justify-center">
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-300/75" />
        <div className="relative z-10 px-6 py-2 rounded-[28px] bg-[#f4f5f9] border border-slate-300/65 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.12)]">
          <button
            type="button"
            onClick={onExplore}
            className="inline-flex items-center gap-2 rounded-full bg-[#0f1116] hover:bg-[#1f2430] text-white px-7 xl:px-9 py-2.5 xl:py-3 text-[13px] xl:text-[14px] font-semibold tracking-tight transition cursor-pointer shadow-[0_10px_22px_-10px_rgba(15,17,22,0.55)]"
          >
            <span>Explore Openings</span>
            <ArrowDown className="w-3.5 h-3.5 opacity-80" />
          </button>
        </div>
      </div>

      {/* Balanced Lower 3-Column Editorial Showcase (pure gradients + hardcoded icons) */}
      <div className="flex-1 min-h-0 w-full max-w-[1380px] mx-auto px-10 xl:px-14 pb-5 xl:pb-7 pt-2 grid grid-cols-12 gap-6 xl:gap-10 items-stretch">
        {/* Left Column: Brief Copy + Gradient Pill Card */}
        <div className="col-span-3 flex flex-col justify-between py-2 xl:py-3 min-h-0">
          <div className="space-y-2.5">
            <h2 className="text-[19px] xl:text-[22px] font-bold tracking-[-0.025em] text-[#0c0e14] leading-tight">
              Guided career stack
            </h2>
            <p className="text-[12.5px] xl:text-[13.5px] leading-relaxed text-slate-600 max-w-[260px]">
              Hands-on workshops and unpaid internships curated with real milestones and verifiable certificates.
            </p>
            <button
              type="button"
              onClick={onExplore}
              className="inline-block text-[11px] xl:text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#0c0e14] underline underline-offset-4 hover:text-[#261af6] transition cursor-pointer pt-0.5"
            >
              Read More
            </button>
          </div>

          <div className="space-y-2.5 pt-3">
            <button
              type="button"
              onClick={onExplore}
              aria-label="Explore verified certificates"
              className="relative flex items-center justify-center gap-3 w-full max-w-[225px] h-[94px] xl:h-[112px] rounded-full overflow-hidden border border-white/75 shadow-[0_14px_30px_-16px_rgba(254,104,57,0.4)] cursor-pointer group"
              style={{
                background:
                  'linear-gradient(135deg, #ffbe84 0%, #fe6839 52%, #e11d48 100%)',
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 opacity-65"
                style={{ backgroundImage: FLUTED_GLASS_OVERLAY }}
              />
              <span className="relative z-10 h-12 w-12 xl:h-14 xl:w-14 rounded-full bg-white/90 shadow-md flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                <Award className="w-6 h-6 xl:w-7 xl:h-7 text-[#fe6839]" strokeWidth={2.2} />
              </span>
              <span className="relative z-10 text-left leading-tight text-white">
                <span className="block text-[11px] uppercase tracking-[0.12em] font-bold opacity-85">
                  Verified
                </span>
                <span className="block text-[15px] font-bold tracking-tight">
                  Digital Seal
                </span>
              </span>
            </button>
            <p className="text-[13px] xl:text-[14px] font-semibold tracking-tight text-[#0c0e14]">
              Verified Certificates
            </p>
          </div>
        </div>

        {/* Center Column: Prominent Fluted Gradient Panel with Down Arrow */}
        <div className="col-span-6 flex items-center justify-center min-h-0 px-2 xl:px-4">
          <button
            type="button"
            onClick={onExplore}
            aria-label="Scroll down to Career openings"
            className="relative h-full w-full max-w-[490px] xl:max-w-[540px] max-h-[380px] xl:max-h-[430px] rounded-[28px] overflow-hidden border border-white/80 shadow-[0_26px_60px_-28px_rgba(38,26,246,0.34)] cursor-pointer group flex items-center justify-center"
            style={{
              background:
                'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 46%), radial-gradient(circle at 80% 78%, rgba(254,104,57,0.88) 0%, rgba(254,104,57,0) 52%), linear-gradient(155deg, #e0e7ff 0%, #818cf8 48%, #261af6 100%)',
            }}
          >
            {/* Fluted vertical glass ribs */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-80"
              style={{ backgroundImage: FLUTED_GLASS_OVERLAY }}
            />
            {/* Warm glowing corner orb */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 w-52 h-52 rounded-full blur-[26px]"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,212,163,0.9) 0%, rgba(254,104,57,0.2) 60%, transparent 80%)',
              }}
            />

            {/* Floating hardcoded sticker icons for playful editorial balance */}
            <span className="pointer-events-none absolute left-9 top-9 h-16 w-16 rounded-2xl bg-white/75 backdrop-blur-md border border-white/85 shadow-lg flex items-center justify-center -rotate-6 transition-transform duration-500 group-hover:-translate-y-1">
              <CareerStickerIcon id="bulb" size={38} />
            </span>
            <span className="pointer-events-none absolute right-10 bottom-10 h-16 w-16 rounded-2xl bg-white/75 backdrop-blur-md border border-white/85 shadow-lg flex items-center justify-center rotate-6 transition-transform duration-500 group-hover:translate-y-1">
              <CareerStickerIcon id="pencil" size={36} />
            </span>

            {/* Center Frosted Down Arrow Circle */}
            <span className="relative z-10 h-16 w-16 rounded-full bg-white/45 backdrop-blur-md border border-white/80 flex items-center justify-center shadow-[0_14px_32px_-10px_rgba(15,23,42,0.28)] transition-transform duration-300 group-hover:scale-110 group-hover:translate-y-1">
              <ArrowDown className="w-6 h-6 text-[#0f1116]" strokeWidth={2.2} />
            </span>
          </button>
        </div>

        {/* Right Column: Overlapping Sticker Tokens + Stat + Vertical Fluted Gradient Card */}
        <div className="col-span-3 flex flex-col justify-between py-2 xl:py-3 min-h-0">
          <div className="flex items-center gap-3.5 pt-2">
            <div className="flex -space-x-3 shrink-0">
              <span className="h-10 w-10 xl:h-11 xl:w-11 rounded-full bg-[#e8e1d5] border-2 border-[#f4f5f9] flex items-center justify-center overflow-hidden shadow-xs">
                <CareerStickerIcon id="bulb" size={26} />
              </span>
              <span className="h-10 w-10 xl:h-11 xl:w-11 rounded-full bg-[#e8e1d5] border-2 border-[#f4f5f9] flex items-center justify-center overflow-hidden shadow-xs">
                <CareerStickerIcon id="cursor" size={24} />
              </span>
              <span className="h-10 w-10 xl:h-11 xl:w-11 rounded-full bg-[#e8e1d5] border-2 border-[#f4f5f9] flex items-center justify-center overflow-hidden shadow-xs">
                <CareerStickerIcon id="pencil" size={24} />
              </span>
            </div>
            <div className="text-[12.5px] xl:text-[13.5px] font-medium leading-snug text-[#0c0e14]">
              Connect
              <br />
              With Mentors
            </div>
          </div>

          <div className="flex items-end justify-between gap-3 pt-3 min-h-0">
            <div className="space-y-1.5 min-w-0">
              <div className="text-[36px] xl:text-[42px] font-bold tracking-[-0.04em] leading-none text-[#0c0e14] tabular-nums">
                {statValue}
              </div>
              <p className="text-[11.5px] xl:text-[12.5px] leading-snug text-slate-600 max-w-[145px]">
                {workshopCount} workshop{workshopCount === 1 ? '' : 's'} &amp; {internshipCount} internship{internshipCount === 1 ? '' : 's'}
                {closesLabel ? ` open till ${closesLabel}.` : ' live now.'}
              </p>
              <button
                type="button"
                onClick={onExplore}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500 hover:text-[#0c0e14] pt-1 cursor-pointer"
              >
                <span>Scroll to explore</span>
                <ArrowDown className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={onExplore}
              aria-label="Open career tracks"
              className="relative shrink-0 w-[92px] xl:w-[116px] h-[138px] xl:h-[168px] rounded-[26px] overflow-hidden border border-white/75 shadow-[0_14px_28px_-16px_rgba(38,26,246,0.34)] cursor-pointer group flex flex-col items-center justify-center gap-2"
              style={{
                background:
                  'linear-gradient(180deg, #e0e7ff 0%, #6366f1 42%, #261af6 72%, #fe6839 100%)',
              }}
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 opacity-70"
                style={{ backgroundImage: FLUTED_GLASS_OVERLAY }}
              />
              <span className="relative z-10 h-11 w-11 rounded-2xl bg-white/88 shadow-md flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <CareerStickerIcon id="cursor" size={26} />
              </span>
              <span className="relative z-10 text-[9px] font-bold uppercase tracking-[0.14em] text-white/95">
                Live
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
