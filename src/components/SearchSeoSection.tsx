import { useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import {
  CHANNEL_STATS,
  KEYWORD_CLUSTERS,
  TOP_SEARCH_TERMS,
} from '../data/channelData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';

export function SearchSeoSection() {
  const [showAllTerms, setShowAllTerms] = useState(false);

  const visibleTerms = showAllTerms
    ? TOP_SEARCH_TERMS
    : TOP_SEARCH_TERMS.slice(0, 12);

  const maxViews = TOP_SEARCH_TERMS[0]?.views || 1;
  const { searchLifetime } = CHANNEL_STATS;

  return (
    <section
      id="seo"
      className="py-16 sm:py-24 bg-[#09090B] fixed-bg-transparent-target border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        <Reveal variant="editorial">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-12">
            <div className="space-y-2.5 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Search className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                <span>Common Student Searches</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white [text-wrap:balance]">
                What Students Search &amp; Ask Most
              </h2>
              <p className="text-[15px] sm:text-base text-zinc-400 leading-relaxed">
                The exact IISER cutoff, counselling, campus, and coding questions students search most — answered with direct guidance to help your journey.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-end gap-5 sm:gap-7 shrink-0">
              <div className="flex items-center gap-6 sm:gap-8">
                <div>
                  <span className="font-display text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums block leading-none">
                    {searchLifetime.views}
                  </span>
                  <span className="text-xs font-mono text-zinc-400 mt-1 block">
                    Search views (lifetime)
                  </span>
                </div>
                <span aria-hidden="true" className="w-px h-9 bg-white/[0.12]" />
                <div>
                  <span className="font-display text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums block leading-none">
                    {searchLifetime.watchHours}h
                  </span>
                  <span className="text-xs font-mono text-zinc-400 mt-1 block">
                    Search watch hours
                  </span>
                </div>
              </div>
              <div className="w-36 sm:w-44 aspect-[16/10] shrink-0 rounded-xl overflow-hidden border border-white/[0.12] bg-[#14151A] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.85)]">
                <img
                  src="/assets/aistudio/image_26c51a2e.png"
                  alt="Student studying notes with a glowing idea lightbulb"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </Reveal>

        {/* Ranked Search Terms Grid */}
        <Reveal delay={60} variant="scale">
          <div className="obsidian-card overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-white/[0.06]">
              {visibleTerms.map((item) => {
                const widthPct = Math.max(10, Math.round((item.views / maxViews) * 100));
                const isTopTier = item.rank <= 6;
                return (
                  <div
                    key={item.term}
                    className="bg-[#111114] p-4 sm:p-5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="font-mono text-xs text-zinc-500 tabular-nums shrink-0">
                          {String(item.rank).padStart(2, '0')}
                        </span>
                        <span className="text-sm font-medium text-zinc-100 truncate">
                          {item.term}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                          isTopTier ? 'text-emerald-400' : 'text-white'
                        }`}
                      >
                        {item.viewsFormatted}
                      </span>
                    </div>
                    <div className="h-[4px] w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isTopTier ? 'bg-emerald-400' : 'bg-white/65'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 sm:px-6 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0e0e11]">
              <span className="text-xs font-mono text-zinc-500">
                Showing top <strong className="text-zinc-200">{visibleTerms.length}</strong> of {TOP_SEARCH_TERMS.length} lifetime search queries
              </span>
              <button
                type="button"
                onClick={() => setShowAllTerms((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-emerald-400 transition-colors cursor-pointer self-start sm:self-auto"
              >
                <span>
                  {showAllTerms ? 'Show top 12 only' : `Show all ${TOP_SEARCH_TERMS.length} search terms`}
                </span>
                {showAllTerms ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </Reveal>

        {/* Core Keyword Clusters (Clean Editorial Hairline Layout, Zero Pill Clutter) */}
        <Reveal delay={100} variant="editorial">
          <div className="mt-10 pt-8 border-t border-white/[0.06] grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {KEYWORD_CLUSTERS.map((cluster) => (
              <div key={cluster.id} className="space-y-2">
                <h3 className="font-display text-lg font-bold text-white tracking-tight">
                  {cluster.title}
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {cluster.description}
                </p>
                <p className="text-xs sm:text-[13px] font-mono text-zinc-300 leading-relaxed pt-1">
                  {cluster.keywords.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
