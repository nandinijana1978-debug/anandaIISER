import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, MapPin, Search, X } from 'lucide-react';
import {
  BRAND_INFO,
  INSTITUTE_CATEGORIES,
  INSTITUTES,
  InstituteCategory,
  InstituteRecord,
  PageId,
} from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { DeciderRankPredictorButtons } from './DeciderRankPredictorButtons';

interface InstitutesPageProps {
  onNavigatePage: (page: PageId) => void;
}

function InstituteLogoBadge({
  institute,
  size = 'compact',
}: {
  institute: InstituteRecord;
  size?: 'compact' | 'modal';
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`${
        size === 'modal'
          ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-xl p-2'
          : 'w-11 h-11 rounded-lg p-1.5'
      } bg-white/95 border border-white/15 flex items-center justify-center shrink-0 overflow-hidden shadow-sm`}
    >
      {!failed ? (
        <img
          src={institute.logoUrl}
          alt={`${institute.name} emblem`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="font-display text-xs font-extrabold tracking-tight text-[#09090B]">
          {institute.monogram}
        </span>
      )}
    </div>
  );
}

export function InstitutesPage({ onNavigatePage }: InstitutesPageProps) {
  const [category, setCategory] = useState<InstituteCategory>('all');
  const [query, setQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [selectedInstitute, setSelectedInstitute] = useState<InstituteRecord | null>(null);

  useEffect(() => {
    if (!selectedInstitute) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedInstitute(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedInstitute]);

  const filteredInstitutes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTITUTES.filter((inst) => {
      const matchesCat = category === 'all' || inst.category === category;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        inst.name.toLowerCase().includes(q) ||
        inst.location.toLowerCase().includes(q) ||
        inst.programs.some((p) => p.toLowerCase().includes(q)) ||
        inst.introduction.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const scrollToInstitute = (id: string) => {
    const el = document.getElementById(`inst-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] fixed-bg-transparent-target">
      {/* Page Hero */}
      <section className={`${THEME_CLASSES.heroSectionBg} border-b border-white/[0.06]`}>
        <div className={`${THEME_CLASSES.container} py-8 sm:py-16`}>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
            <div className="space-y-2.5 sm:space-y-3 max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
                {BRAND_INFO.platformName}
                {BRAND_INFO.trademark} · Research Directory
              </p>
              <h1 className="font-display text-[28px] leading-[1.1] sm:text-5xl font-bold tracking-[-0.03em] text-white [text-wrap:balance]">
                Top Indian Research Institutions
              </h1>
              <p className="text-[14px] sm:text-[16.5px] text-zinc-400 leading-relaxed">
                Free directory exploring <strong className="text-emerald-400 font-bold">12</strong> premier science and research campuses — IISc, all 7 IISERs, CMI, IACS Kolkata, IIT Madras, and IIT Guwahati.
              </p>
              <div className="pt-2">
                <DeciderRankPredictorButtons onNavigatePage={onNavigatePage} variant="compact" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigatePage('counselling')}
              className="btn-outline-pill self-start lg:self-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              <span>Counselling Checklists</span>
            </button>
          </div>
        </div>
      </section>

      {/* Sticky Quick-Jump Bar: Optimized Separately for Mobile & Desktop */}
      <div className="sticky top-[68px] lg:top-[76px] z-30 bg-[#09090B]/92 backdrop-blur-xl border-b border-white/[0.08]">
        {/* DESKTOP SUBNAV (sm and above): Preserved exactly as originally designed */}
        <div className={`hidden sm:block ${THEME_CLASSES.container} py-3 space-y-2.5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {INSTITUTE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-white text-[#09090B] border-white'
                      : 'bg-white/[0.04] text-zinc-300 border-white/[0.1] hover:text-white hover:border-white/25'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search
                className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search institute or program..."
                aria-label="Search institutes"
                className="w-full pl-9 pr-8 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {filteredInstitutes.map((inst) => (
              <button
                key={inst.id}
                type="button"
                onClick={() => scrollToInstitute(inst.id)}
                className="whitespace-nowrap px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.1] border border-white/[0.07] font-mono text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                {inst.shortName}
              </button>
            ))}
          </div>
        </div>

        {/* MOBILE SUBNAV (< sm): Sleek single-tier bar with instant Jump-To picker & search toggle */}
        <div className={`sm:hidden ${THEME_CLASSES.container} py-2.5 space-y-2`}>
          <div className="flex items-center justify-between gap-2">
            {/* Scrollable category pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0 pr-1">
              {INSTITUTE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                    category === cat.id
                      ? 'bg-white text-[#09090B] border-white'
                      : 'bg-white/[0.04] text-zinc-300 border-white/[0.1]'
                  }`}
                >
                  {cat.label.replace(' Campuses', '').replace(' Programs', '')}
                </button>
              ))}
            </div>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              aria-label="Toggle search"
              className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                mobileSearchOpen || query
                  ? 'bg-white text-[#09090B] border-white'
                  : 'bg-white/[0.05] text-zinc-300 border-white/[0.12]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            {/* Instant Campus Jump Selector */}
            <div className="relative shrink-0">
              <select
                onChange={(e) => {
                  if (e.target.value) {
                    scrollToInstitute(e.target.value);
                    e.target.value = '';
                  }
                }}
                defaultValue=""
                aria-label="Jump to institute"
                className="appearance-none bg-white/[0.06] border border-white/[0.14] rounded-full pl-2.5 pr-6 py-1 text-[11px] text-zinc-200 font-medium focus:outline-none focus:border-white/30 cursor-pointer max-w-[105px] truncate"
              >
                <option value="" disabled className="bg-[#111114] text-zinc-400">
                  Jump to...
                </option>
                {filteredInstitutes.map((inst) => (
                  <option key={inst.id} value={inst.id} className="bg-[#111114] text-white">
                    {inst.shortName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-zinc-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Collapsible Mobile Search Row */}
          {(mobileSearchOpen || query) && (
            <div className="relative w-full pt-0.5">
              <Search
                className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search institute, state, or program..."
                aria-label="Search institutes"
                className="w-full pl-8 pr-8 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.15] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Institute Cards Grid */}
      <section className={`${THEME_CLASSES.container} py-8 sm:py-14`}>
        {filteredInstitutes.length === 0 ? (
          <div className={`${THEME_CLASSES.instituteSubtleCard} p-10 text-center`}>
            <div className="relative z-10 space-y-3">
              <p className="font-display text-xl font-bold text-white">
                No institutes matched &ldquo;{query}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setQuery('');
                }}
                className={`${THEME_CLASSES.instituteMutedSilverButton} px-5 py-2 text-sm font-semibold cursor-pointer`}
              >
                Reset Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {filteredInstitutes.map((inst, idx) => {
              const hasBottomPurpleGlow = idx % 2 === 1;

              return (
                <article
                  key={inst.id}
                  id={`inst-${inst.id}`}
                  className={`${THEME_CLASSES.instituteSubtleCard} ${
                    hasBottomPurpleGlow ? 'inst-card-purple-bottom' : ''
                  } p-4 sm:p-5 flex flex-col justify-between gap-3.5 scroll-mt-[130px] sm:scroll-mt-[190px]`}
                >
                  <div className="relative z-10 flex flex-col gap-2.5 flex-1">
                    {/* Compact Header with Emblem */}
                    <div className="flex items-start gap-3">
                      <InstituteLogoBadge institute={inst} />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10.5px] font-semibold text-emerald-400">
                            Est. {inst.established}
                          </span>
                          <span className="text-zinc-700">·</span>
                          <span className="font-mono text-[10.5px] text-zinc-400 truncate">
                            {inst.categoryLabel}
                          </span>
                        </div>
                        <h2 className="font-display text-[16.5px] sm:text-[17.5px] font-bold text-white leading-snug tracking-tight line-clamp-2">
                          {inst.name}
                        </h2>
                        <p className="inline-flex items-center gap-1 text-[11.5px] text-zinc-400 max-w-full">
                          <MapPin className="w-3 h-3 shrink-0 text-zinc-500" aria-hidden="true" />
                          <span className="truncate">{inst.location}</span>
                        </p>
                      </div>
                    </div>

                    {/* Concise Summary Preview */}
                    <p className="text-[12px] text-zinc-300/85 leading-relaxed line-clamp-2">
                      {inst.introduction}
                    </p>

                    <p className="font-mono text-[10.5px] text-zinc-500 mt-auto pt-0.5">
                      {inst.programs.length} programs · {inst.notableFeatures.length} highlights
                    </p>
                  </div>

                  {/* Compact Action Footer: Details Popup Trigger + Official Site */}
                  <div className="relative z-10 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInstitute(inst)}
                      className="px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] text-[11.5px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      View Details
                    </button>

                    <a
                      href={inst.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${THEME_CLASSES.instituteMutedSilverButton} inline-flex items-center gap-1 px-3 py-1.5 text-[11.5px] font-semibold shrink-0`}
                    >
                      <span>Official Site</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Institute Full Details Popup Modal */}
      {selectedInstitute && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="institute-detail-modal-title"
          onClick={() => setSelectedInstitute(null)}
        >
          <div
            className={`${THEME_CLASSES.instituteSubtleCard} inst-card-purple-bottom w-full max-w-2xl max-h-[86vh] flex flex-col shadow-2xl`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="relative z-10 p-5 sm:p-6 border-b border-white/[0.1] flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                <InstituteLogoBadge institute={selectedInstitute} size="modal" />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-emerald-400">
                      Est. {selectedInstitute.established}
                    </span>
                    <span className="text-zinc-700">·</span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {selectedInstitute.categoryLabel}
                    </span>
                  </div>
                  <h2
                    id="institute-detail-modal-title"
                    className="font-display text-xl sm:text-2xl font-bold text-white leading-snug tracking-tight"
                  >
                    {selectedInstitute.name}
                  </h2>
                  <p className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                    <span>{selectedInstitute.location}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedInstitute(null)}
                aria-label="Close institute details"
                className="w-9 h-9 rounded-full border border-white/[0.16] bg-white/[0.06] hover:bg-white/[0.14] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Full Institute Information */}
            <div className="relative z-10 p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
              <p className="text-[13.5px] sm:text-sm text-zinc-200 leading-relaxed">
                {selectedInstitute.introduction}
              </p>

              {/* Programs Offered */}
              <div className="space-y-2">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                  Programs Offered
                </h3>
                <ul className="space-y-1.5">
                  {selectedInstitute.programs.map((program, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-[13px] text-zinc-200 leading-snug"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 mt-1.5" />
                      <span>{program}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Admission Details */}
              <div className="rounded-xl bg-white/[0.04] p-4 space-y-1.5">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                  Admission Route
                </h3>
                <p className="text-[13px] text-zinc-200 leading-relaxed">
                  {selectedInstitute.admissionDetails}
                </p>
              </div>

              {/* Notable Features */}
              <div className="space-y-2">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">
                  Notable Highlights
                </h3>
                <ul className="space-y-1.5">
                  {selectedInstitute.notableFeatures.map((feat, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-[13px] text-zinc-300 leading-snug"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0 mt-1.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="relative z-10 px-5 sm:px-6 py-4 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs text-zinc-400 truncate">
                {selectedInstitute.officialLabel}
              </span>
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setSelectedInstitute(null)}
                  className="px-4 py-2 rounded-lg border border-white/[0.14] text-xs font-medium text-zinc-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <a
                  href={selectedInstitute.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${THEME_CLASSES.instituteMutedSilverButton} inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold shrink-0`}
                >
                  <span>Visit Official Site</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
