import {
  ArrowRight,
  Bookmark,
  Code2,
  Compass,
  GraduationCap,
} from 'lucide-react';
import {
  CHANNEL_STATS,
  CONTENT_PILLARS,
  PillarId,
} from '../data/channelData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';
import { YouTubeLogo, YouTubeShortsMark } from './YouTubeIcons';

interface ContentPillarsSectionProps {
  onSelectPillar: (pillar: PillarId) => void;
}

function PillarBrandMark({
  id,
  isPurple = false,
}: {
  id: 'admissions' | 'campus' | 'datascience';
  isPurple?: boolean;
}) {
  const cls = isPurple
    ? 'w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-indigo-500/20 border border-indigo-200/30 flex items-center justify-center shrink-0 text-indigo-100'
    : 'w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-white/[0.08] border border-white/[0.14] flex items-center justify-center shrink-0 text-white';

  switch (id) {
    case 'admissions':
      return (
        <span className={cls}>
          <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
        </span>
      );
    case 'campus':
      return (
        <span className={cls}>
          <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
        </span>
      );
    case 'datascience':
      return (
        <span className={cls}>
          <Code2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
        </span>
      );
  }
}

export function ContentPillarsSection({ onSelectPillar }: ContentPillarsSectionProps) {
  const { formats } = CHANNEL_STATS;

  const formatCards = [
    {
      id: 'shorts',
      topMetric: '152 Shorts',
      title: 'Preparing for IAT?',
      subtitle: 'Biology for PCM students, eligibility checks and exam updates, in short videos.',
      bigNumber: 'Biology',
      bigUnit: 'first',
      shareNote: 'Then the PCB eligibility video',
      progressPct: 63,
      barColor: 'bg-emerald-400',
      activeDot: 0,
      footerLabel: 'IAT preparation path',
      icon: <YouTubeShortsMark className="w-5 h-5 shrink-0" />,
      pillarTarget: 'admissions' as PillarId,
    },
    {
      id: 'longform',
      topMetric: '141 Videos',
      title: 'Choosing a College?',
      subtitle: 'Rank to seat doubts, college comparisons and placement talk, with Q&A replays.',
      bigNumber: 'Placement',
      bigUnit: '',
      shareNote: 'Then IISER vs IACS',
      progressPct: 68,
      barColor: 'bg-emerald-400',
      activeDot: 1,
      footerLabel: 'Counselling path',
      icon: <YouTubeLogo className="w-6 h-4 shrink-0" />,
      pillarTarget: 'datascience' as PillarId,
    },
    {
      id: 'live',
      topMetric: `${formats.live.count} Streams`,
      title: 'Starting in Tech?',
      subtitle: 'From Python basics to a finished data science project.',
      bigNumber: 'PyTorch',
      bigUnit: 'first',
      shareNote: 'Then the DSA series',
      progressPct: 34,
      barColor: 'bg-white/75',
      activeDot: 2,
      footerLabel: 'Tech beginner path',
      icon: <YouTubeLogo className="w-6 h-4 shrink-0" />,
      pillarTarget: 'admissions' as PillarId,
    },
  ];

  return (
    <section
      id="pillars"
      className="py-11 sm:py-24 bg-[#09090B] fixed-bg-transparent-target border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        <Reveal variant="editorial">
          <div className="mb-6 sm:mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
            <div className="max-w-2xl space-y-2 sm:space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <YouTubeLogo className="w-5 h-3.5 shrink-0" />
                <span>Visit Us on YouTube · Anand IISERwallah</span>
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-white [text-wrap:balance]">
                What You Get on Our YouTube Channel
              </h2>
              <p className="text-[13.5px] sm:text-base text-zinc-400 leading-relaxed">
                Three free video series and guidance formats created to solve exam doubts, demystify IISER admissions, and help students master practical Data Science &amp; coding skills.
              </p>
            </div>
            <div className="w-40 sm:w-64 aspect-[16/10] shrink-0 self-start md:self-end rounded-xl sm:rounded-2xl overflow-hidden border border-white/[0.12] bg-[#14151A] shadow-[0_14px_32px_-16px_rgba(0,0,0,0.85)]">
              <img
                src="/assets/aistudio/image_262f1b2b.png"
                alt="Educator presenting to students at a whiteboard"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </Reveal>

        {/* Pillar Cards — College Space Halftone Theme (Silver + Purple for Data Science) */}
        <Reveal delay={60} variant="scale">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-5 items-stretch">
            {CONTENT_PILLARS.map((pillar) => {
              const isPurple = pillar.id === 'datascience';
              return (
                <div
                  key={pillar.id}
                  className={`group home-halftone-card p-3.5 sm:p-6 flex flex-col justify-between h-full ${
                    isPurple
                      ? 'cs-card-studio cs-card-studio-interactive home-halftone-purple'
                      : 'cs-card-obsidian cs-card-obsidian-interactive home-halftone-silver'
                  }`}
                >
                  <div className="relative z-10 flex flex-col flex-1 justify-between gap-2.5 sm:gap-5">
                    {/* Top & Middle Content */}
                    <div className="flex flex-col flex-1 gap-2 sm:gap-5">
                      {/* Top Row: Key Metric + Bookmark Icon */}
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-mono text-[11px] sm:text-[13px] font-semibold tabular-nums ${
                            isPurple ? 'text-indigo-100/90' : 'text-zinc-200'
                          }`}
                        >
                          {pillar.topLabel ?? `${pillar.keyStats[0].value} ${pillar.keyStats[0].label.toLowerCase()}`}
                        </span>
                        <Bookmark
                          className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${
                            isPurple ? 'text-indigo-200/70' : 'text-zinc-400'
                          }`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </div>

                      {/* Middle Row: Large Title + Right Arrow */}
                      <button
                        type="button"
                        onClick={() => onSelectPillar(pillar.id)}
                        className="flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer group/title"
                      >
                        <div className="space-y-1 sm:space-y-2 min-w-0">
                          <h3 className="font-display text-[18px] sm:text-[26px] font-bold text-white tracking-[-0.025em] leading-[1.15]">
                            {pillar.title}
                          </h3>
                          <p
                            className={`text-[12px] sm:text-[13.5px] leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none ${
                              isPurple ? 'text-indigo-100/75' : 'text-zinc-400'
                            }`}
                          >
                            {pillar.leadSentence}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0 transition-transform duration-150 group-hover/title:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>

                      {/* Key Stats */}
                      <div className="grid grid-cols-3 gap-2 pt-2 sm:pt-3 home-halftone-divider items-end">
                        {pillar.keyStats.map((stat, statIdx) => (
                          <div key={stat.label} className="min-w-0">
                            <span
                              className={`font-display font-bold tabular-nums block leading-tight ${
                                statIdx === 0
                                  ? 'text-[16px] sm:text-[22px] text-emerald-400'
                                  : 'text-[14px] sm:text-lg text-white'
                              }`}
                            >
                              {stat.value}
                            </span>
                            <span
                              className={`text-[10px] sm:text-[11px] block mt-0.5 leading-tight truncate sm:whitespace-normal ${
                                isPurple ? 'text-indigo-200/75' : 'text-zinc-400'
                              }`}
                            >
                              {stat.label}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Centered Pagination Dots (hidden on mobile to reduce card height) */}
                      <div className="hidden sm:flex mt-auto pt-2 items-center justify-center gap-1.5" aria-hidden="true">
                        {[0, 1, 2].map((dotIdx) => (
                          <span
                            key={dotIdx}
                            className={`h-1.5 rounded-full transition-all ${
                              dotIdx === pillar.segmentIndex
                                ? 'w-2 bg-white'
                                : isPurple
                                  ? 'w-1.5 bg-indigo-200/35'
                                  : 'w-1.5 bg-zinc-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Footer Strip */}
                    <div className="pt-2.5 sm:pt-4 home-halftone-divider flex items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <PillarBrandMark id={pillar.id} isPurple={isPurple} />
                        <div className="min-w-0">
                          <span className="text-[11.5px] sm:text-xs font-semibold text-white block truncate leading-tight">
                            {pillar.label}
                          </span>
                          <span
                            className={`text-[10px] sm:text-[11px] font-mono block truncate mt-0.5 ${
                              isPurple ? 'text-indigo-200/70' : 'text-zinc-400'
                            }`}
                          >
                            {pillar.footerNote ?? pillar.topics.slice(0, 2).join(' · ')}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPillar(pillar.id)}
                        className="cs-btn-silver home-halftone-btn-silver px-3.5 py-1.5 sm:px-5 sm:py-2 text-[11.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        View
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>

        {/* Format Cards — College Space Halftone Theme (Silver + Purple for Long-Form) */}
        <Reveal delay={110} variant="editorial">
          <div className="mt-4 sm:mt-7 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5 items-stretch">
            {formatCards.map((card) => {
              const isPurple = card.id === 'longform';
              return (
                <div
                  key={card.id}
                  className={`group home-halftone-card p-3.5 sm:p-6 flex flex-col justify-between h-full ${
                    isPurple
                      ? 'cs-card-studio cs-card-studio-interactive home-halftone-purple'
                      : 'cs-card-obsidian cs-card-obsidian-interactive home-halftone-silver'
                  }`}
                >
                  <div className="relative z-10 flex flex-col flex-1 justify-between gap-2.5 sm:gap-5">
                    {/* Top & Middle Content */}
                    <div className="flex flex-col flex-1 gap-2 sm:gap-4">
                      {/* Top Row: Format Count + Bookmark Icon */}
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`font-mono text-[11px] sm:text-xs font-semibold tabular-nums ${
                            isPurple ? 'text-indigo-100/90' : 'text-zinc-300'
                          }`}
                        >
                          {card.topMetric}
                        </span>
                        <Bookmark
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                            isPurple ? 'text-indigo-200/70' : 'text-zinc-500'
                          }`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </div>

                      {/* Middle Row: Format Name + Right Arrow */}
                      <button
                        type="button"
                        onClick={() => onSelectPillar(card.pillarTarget)}
                        className="flex items-center justify-between gap-3 text-left cursor-pointer group/fmt"
                      >
                        <div className="space-y-0.5 sm:space-y-1 min-w-0">
                          <h3 className="font-display text-[17px] sm:text-[22px] font-bold text-white tracking-tight leading-snug">
                            {card.title}
                          </h3>
                          <p
                            className={`text-[11.5px] sm:text-[13px] leading-snug line-clamp-2 sm:line-clamp-none ${
                              isPurple ? 'text-indigo-100/75' : 'text-zinc-400'
                            }`}
                          >
                            {card.subtitle}
                          </p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0 transition-transform duration-150 group-hover/fmt:translate-x-1"
                          aria-hidden="true"
                        />
                      </button>

                      {/* Large Stat Number + Clean Thin Share Bar */}
                      <div className="pt-0.5 sm:pt-2 space-y-1.5 sm:space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <div className="flex items-baseline gap-1.5 sm:gap-2">
                            <span className="font-display text-[22px] sm:text-[36px] font-bold text-emerald-400 tabular-nums leading-none tracking-tight">
                              {card.bigNumber}
                            </span>
                            {card.bigUnit && (
                              <span
                                className={`text-[11px] sm:text-xs font-mono ${
                                  isPurple ? 'text-indigo-200/75' : 'text-zinc-400'
                                }`}
                              >
                                {card.bigUnit}
                              </span>
                            )}
                          </div>
                          <p
                            className={`sm:hidden text-[11px] truncate ${
                              isPurple ? 'text-indigo-100/75' : 'text-zinc-400'
                            }`}
                          >
                            {card.shareNote}
                          </p>
                        </div>
                        <div className="h-[3.5px] sm:h-[4px] w-full rounded-full bg-white/[0.12] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${card.barColor}`}
                            style={{ width: `${card.progressPct}%` }}
                          />
                        </div>
                        <p
                          className={`hidden sm:block text-xs ${
                            isPurple ? 'text-indigo-100/75' : 'text-zinc-400'
                          }`}
                        >
                          {card.shareNote}
                        </p>
                      </div>

                      {/* Centered Dots (hidden on mobile to reduce card height) */}
                      <div className="hidden sm:flex mt-auto pt-1 items-center justify-center gap-1.5" aria-hidden="true">
                        {[0, 1, 2].map((dotIdx) => (
                          <span
                            key={dotIdx}
                            className={`h-1.5 rounded-full transition-all ${
                              dotIdx === card.activeDot
                                ? 'w-2 bg-white'
                                : isPurple
                                  ? 'w-1.5 bg-indigo-200/35'
                                  : 'w-1.5 bg-zinc-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Footer Strip */}
                    <div className="pt-2.5 sm:pt-4 home-halftone-divider flex items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center shrink-0 ${
                            isPurple
                              ? 'bg-indigo-500/20 border border-indigo-200/30'
                              : 'bg-white/[0.08] border border-white/[0.14]'
                          }`}
                        >
                          {card.icon}
                        </span>
                        <span
                          className={`text-[11.5px] sm:text-xs font-semibold truncate ${
                            isPurple ? 'text-indigo-50' : 'text-zinc-200'
                          }`}
                        >
                          {card.footerLabel}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPillar(card.pillarTarget)}
                        className="cs-btn-silver home-halftone-btn-silver px-3.5 py-1.5 sm:px-5 sm:py-2 text-[11.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        View
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
