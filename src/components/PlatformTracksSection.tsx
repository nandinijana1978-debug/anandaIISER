import {
  ArrowRight,
  Building2,
  Calculator,
  Compass,
  FileCheck2,
  GraduationCap,
  Layers,
} from 'lucide-react';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';

interface PlatformTracksSectionProps {
  onNavigatePage: (page: PageId) => void;
}

export function PlatformTracksSection({ onNavigatePage }: PlatformTracksSectionProps) {
  return (
    <section
      id="platform"
      className="py-14 sm:py-20 bg-[#09090B] fixed-bg-transparent-target border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        <Reveal variant="editorial">
          <div className="mb-8 sm:mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Layers className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                <span>Inside the Website · Not Just YouTube</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[36px] font-bold tracking-[-0.025em] text-white [text-wrap:balance]">
                Built for Two Student Journeys on {BRAND_INFO.platformName}
                {BRAND_INFO.trademark}
              </h2>
              <p className="text-[15px] sm:text-base text-zinc-400 leading-relaxed">
                Whether you are preparing for IAT/NEST counselling or already studying in college, the website gives you structured tools, roadmaps, and verified checklists beyond our videos.
              </p>
            </div>
            <div className="w-52 sm:w-64 aspect-[3/2] shrink-0 self-start md:self-end flex items-center justify-center">
              <img
                src="/assets/aistudio/Golden_Star_Award_Badge_Sticker__1__8d1b4f4a.png"
                alt="Golden star award badge celebrating student journeys"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
              />
            </div>
          </div>
        </Reveal>

        <Reveal delay={60} variant="scale">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Track 01 — IAT, NEST & IISER Aspirants (Purple Halftone Theme with Highlighted Border) */}
            <div className="group cs-card-studio cs-card-studio-interactive home-halftone-card home-halftone-purple home-halftone-featured-border p-5 sm:p-6 flex flex-col justify-between h-full">
              <div className="relative z-10 flex flex-col flex-1 justify-between gap-6">
                <div className="flex flex-col gap-5 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold text-indigo-100/90">
                      Track 01 · Exam &amp; Admission Stage
                    </span>
                    <span className="w-9 h-9 rounded-full bg-indigo-500/20 border border-indigo-200/30 flex items-center justify-center text-indigo-100 shrink-0">
                      <GraduationCap className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-2xl sm:text-[26px] font-bold text-white tracking-[-0.025em] leading-snug">
                      For IAT, NEST &amp; IISER Aspirants
                    </h3>
                    <p className="text-sm text-indigo-100/75 leading-relaxed">
                      Everything aspirants and parents need from exam preparation through final round seat acceptance — organized in one calm workspace.
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-4 home-halftone-divider text-[13.5px] text-indigo-100/85">
                    <li className="flex items-start gap-2.5">
                      <FileCheck2 className="w-4 h-4 text-indigo-200 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong className="text-white font-semibold">Counselling Help (Free + Paid Guide):</strong> Free IAT &amp; NEST checklists for everyone, plus the paid NSICGP counselling guide (Season 2 advance booking is open at ₹139; counselling begins 7 June 2027).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Building2 className="w-4 h-4 text-indigo-200 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong className="text-white font-semibold">
                          <span className="text-emerald-400 text-[15px] sm:text-base font-bold tabular-nums">12</span>-Institute Directory (Free):
                        </strong>{' '}
                        Compare all 7 IISERs, IISc, CMI, IACS, IIT Madras &amp; IIT Guwahati freely.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4 home-halftone-divider flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigatePage('counselling')}
                    className="cs-btn-silver home-halftone-btn-silver inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>NSICGP Counselling</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigatePage('institutes')}
                    className="home-halftone-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>Browse 12 Institutes</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Track 02 — College Students (Silver Halftone Theme) */}
            <div className="group cs-card-obsidian cs-card-obsidian-interactive home-halftone-card home-halftone-silver p-5 sm:p-6 flex flex-col justify-between h-full">
              <div className="relative z-10 flex flex-col flex-1 justify-between gap-6">
                <div className="flex flex-col gap-5 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs font-semibold text-zinc-200">
                      Track 02 · Undergraduate &amp; Campus Stage
                    </span>
                    <span className="w-9 h-9 rounded-full bg-white/[0.08] border border-white/[0.14] flex items-center justify-center text-zinc-100 shrink-0">
                      <Compass className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-2xl sm:text-[26px] font-bold text-white tracking-[-0.025em] leading-snug">
                      For College Students (BS-MS &amp; B.Tech)
                    </h3>
                    <p className="text-sm text-zinc-400 leading-relaxed">
                      Once you enter college, switch straight into <strong className="text-white font-medium">College Space</strong> — a dedicated resource workbench built around 10 science and engineering degrees.
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-4 home-halftone-divider text-[13.5px] text-zinc-300">
                    <li className="flex items-start gap-2.5">
                      <Compass className="w-4 h-4 text-zinc-200 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong className="text-white font-semibold">
                          <span className="text-emerald-400 text-[15px] sm:text-base font-bold tabular-nums">10</span> Degree Workspaces (100% Free):
                        </strong>{' '}
                        Curated practice platforms, roadmaps, lab tools &amp; job boards for Data Science, IISER majors, B.Tech &amp; more.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Calculator className="w-4 h-4 text-zinc-200 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong className="text-white font-semibold">Built-In SGPA &amp; CGPA Calculator (Free):</strong> Track semester grades, target GPA, and credit averages right inside the free hub.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="pt-4 home-halftone-divider flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => onNavigatePage('college-space')}
                    className="cs-btn-silver home-halftone-btn-silver inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Free College Space</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigatePage('subscription')}
                    className="home-halftone-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <span>Free vs. Paid Guide</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
