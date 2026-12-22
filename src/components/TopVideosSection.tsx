import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ListVideo,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  CHANNEL,
  ChannelVideo,
  FEATURED_LONG_FORM,
  FEATURED_SHORTS,
  OTHER_VIDEOS,
  PillarId,
  TOPIC_FILTERS,
  VideoSortOption,
  getYouTubeThumbnailUrl,
} from '../data/channelData';
import { getPillarAccentText, getPillarGradient, THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';
import { YouTubeLogo, YouTubeShortsMark } from './YouTubeIcons';

interface TopVideosSectionProps {
  filter: PillarId;
  onFilterChange: (filter: PillarId) => void;
  onOpenArchiveModal: () => void;
}

const SORT_OPTIONS: { id: VideoSortOption; label: string }[] = [
  { id: 'views', label: 'Most Viewed' },
  { id: 'engagement', label: 'Most Helpful / Retention' },
  { id: 'title', label: 'Title A–Z' },
];

function sortVideos(list: ChannelVideo[], sortBy: VideoSortOption): ChannelVideo[] {
  const copy = [...list];
  if (sortBy === 'views') {
    copy.sort((a, b) => b.views - a.views);
  } else if (sortBy === 'engagement') {
    copy.sort((a, b) => b.engagementScore - a.engagementScore || b.views - a.views);
  } else {
    copy.sort((a, b) => a.title.localeCompare(b.title));
  }
  return copy;
}

function matchesFilters(video: ChannelVideo, pillar: PillarId, topic: string): boolean {
  const pillarOk = pillar === 'all' || video.pillar === pillar;
  const topicOk = topic === 'all' || video.topicTags.includes(topic);
  return pillarOk && topicOk;
}

/** Compact smaller long-form video card with title-focused clean content */
function LongFormVideoCard({ video }: { video: ChannelVideo }) {
  const [thumbFailed, setThumbFailed] = useState(false);

  return (
    <article className="group obsidian-card obsidian-card-interactive flex flex-col overflow-hidden h-full">
      {/* Thumbnail Preview */}
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Watch "${video.title}" on YouTube`}
        className={`relative block aspect-video w-full overflow-hidden border-b border-white/[0.06] ${getPillarGradient(
          video.pillar
        )}`}
      >
        {!thumbFailed ? (
          <img
            src={getYouTubeThumbnailUrl(video.youtubeId)}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center">
            <YouTubeLogo className="w-10 h-7" />
            <span className="font-mono text-[11px] text-zinc-300">
              {video.pillarLabel}
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent"
        />

        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          <span className="w-10 h-10 rounded-full bg-[#FF0000] text-white flex items-center justify-center shadow-2xl">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </span>
        </span>

        <div className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-end justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-white">
            <YouTubeLogo className="w-3.5 h-2.5 shrink-0" />
            <span>Video</span>
          </span>
          <span className="font-mono text-xs font-bold text-white tabular-nums drop-shadow">
            {video.viewsFormatted} views
          </span>
        </div>
      </a>

      {/* Card Body: Title only (clean and compact) */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-2.5">
        <h4 className="font-display text-[15px] sm:text-[15.5px] font-bold text-white leading-snug tracking-tight line-clamp-2">
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-zinc-200 transition-colors"
          >
            {video.title}
          </a>
        </h4>

        <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
          <span className="font-mono text-zinc-400 text-[11.5px]">
            {video.viewsFormatted} views
          </span>
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-white hover:text-red-400 transition-colors whitespace-nowrap"
          >
            <span>Watch</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

/** Compact smaller horizontal card for Shorts — smaller footprint, same/bigger readable text */
function CompactShortCard({ video }: { video: ChannelVideo }) {
  const [thumbFailed, setThumbFailed] = useState(false);

  return (
    <article className="group obsidian-card obsidian-card-interactive flex items-stretch overflow-hidden h-full">
      {/* Compact side thumbnail keeps Short cards visibly smaller than Long-Form */}
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Watch Short "${video.title}" on YouTube`}
        className={`relative block w-[112px] sm:w-[120px] shrink-0 overflow-hidden border-r border-white/[0.06] ${getPillarGradient(
          video.pillar
        )}`}
      >
        {!thumbFailed ? (
          <img
            src={getYouTubeThumbnailUrl(video.youtubeId)}
            alt={video.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 text-center">
            <YouTubeShortsMark className="w-6 h-6" />
            <span className="font-mono text-[10px] text-zinc-300">Short</span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"
        />

        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        >
          <span className="w-9 h-9 rounded-full bg-[#FF0000] text-white flex items-center justify-center shadow-xl">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </span>
        </span>

        <span className="absolute left-2 bottom-2 inline-flex items-center gap-1 text-[10.5px] font-mono font-semibold text-white drop-shadow">
          <YouTubeShortsMark className="w-3.5 h-3.5 shrink-0" />
          <span>Short</span>
        </span>
      </a>

      {/* Body with full-size readable typography */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1 min-w-0 justify-between gap-2">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11.5px] font-mono text-zinc-400">
            <span className={getPillarAccentText(video.pillar)}>{video.pillarLabel}</span>
          </div>
          <h4 className="font-display text-[16px] sm:text-[16.5px] font-bold text-white leading-snug tracking-tight line-clamp-2">
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-200 transition-colors"
            >
              {video.title}
            </a>
          </h4>
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono">
            <span className="text-[15.5px] font-bold text-white tabular-nums">
              {video.viewsFormatted}
            </span>
            <span className="text-xs text-zinc-400">views</span>
            {video.primaryMetric && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="text-[12.5px] font-semibold text-zinc-200 tabular-nums">
                  {video.primaryMetric}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
            <span className="text-xs text-zinc-500 truncate">
              {video.topics.slice(0, 2).join(' · ')}
            </span>
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-red-400 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Watch</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

export function TopVideosSection({
  filter,
  onFilterChange,
  onOpenArchiveModal,
}: TopVideosSectionProps) {
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<VideoSortOption>('views');
  const [longFormExpanded, setLongFormExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const pillarButtons: { id: PillarId; label: string }[] = [
    { id: 'all', label: 'All Pillars' },
    { id: 'admissions', label: 'Admissions & Exams' },
    { id: 'campus', label: 'Campus Life' },
    { id: 'datascience', label: 'Data Science & DSA' },
  ];

  const visibleLongForm = useMemo(
    () =>
      sortVideos(
        FEATURED_LONG_FORM.filter((v) => matchesFilters(v, filter, topicFilter)),
        sortBy
      ),
    [filter, topicFilter, sortBy]
  );

  const visibleShorts = useMemo(
    () =>
      sortVideos(
        FEATURED_SHORTS.filter((v) => matchesFilters(v, filter, topicFilter)),
        sortBy
      ),
    [filter, topicFilter, sortBy]
  );

  const visibleOthers = useMemo(
    () =>
      sortVideos(
        OTHER_VIDEOS.filter((v) => matchesFilters(v, filter, topicFilter)),
        sortBy
      ),
    [filter, topicFilter, sortBy]
  );

  const hasActiveFilter = filter !== 'all' || topicFilter !== 'all';
  const totalFeaturedVisible = visibleLongForm.length + visibleShorts.length;

  const resetFilters = () => {
    onFilterChange('all');
    setTopicFilter('all');
    setSortBy('views');
  };

  const displayedLongForm = longFormExpanded ? visibleLongForm : visibleLongForm.slice(0, 6);

  return (
    <section
      id="videos"
      className="py-16 sm:py-24 bg-[#09090B] border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        {/* Header + Controls */}
        <Reveal variant="editorial">
          <div className="space-y-6 mb-10 sm:mb-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="space-y-2.5 max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                  <YouTubeLogo className="w-5 h-3.5 shrink-0" />
                  <span>YouTube Video Library</span>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white [text-wrap:balance]">
                  Essential Student Video Guides
                </h2>
                <p className="text-[15px] sm:text-base text-zinc-400 leading-relaxed">
                  In-depth admissions, syllabus, and Python DSA walkthroughs lead the showcase, with quick Shorts updates organized separately below. Filter by series or topic anytime.
                </p>
              </div>

              {/* Sort Dropdown Control */}
              <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-auto">
                <label
                  htmlFor="video-sort-select"
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 whitespace-nowrap"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                  <span>Sort by</span>
                </label>
                <select
                  id="video-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as VideoSortOption)}
                  className="rounded-full bg-[#111114] border border-white/15 px-4 py-2 text-xs sm:text-[13px] font-medium text-white focus:outline-none focus:border-white/40 cursor-pointer min-h-[38px]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-[#111114] text-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pillar Buttons + Topic Filter Bar */}
            <div className="space-y-3 pt-4 border-t border-white/[0.06]">
              {/* Primary Pillar Switcher */}
              <div
                role="group"
                aria-label="Filter videos by content pillar"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
              >
                {pillarButtons.map((btn) => {
                  const active = filter === btn.id;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => onFilterChange(btn.id)}
                      className={`px-4 py-2 text-xs sm:text-[13px] font-medium rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] border ${
                        active
                          ? 'bg-gradient-to-b from-[#ef1818] to-[#b90e0e] text-white border-red-300/45 font-semibold shadow-[0_6px_16px_-6px_rgba(239,24,24,0.5)]'
                          : 'bg-[#0e0e11] text-zinc-300 border-white/15 hover:text-white hover:border-white/35'
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono text-zinc-300 hover:text-white border border-white/10 hover:border-white/25 rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ml-auto"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Topic Sorting / Filter Chips */}
              <div
                role="group"
                aria-label="Filter videos by topic"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
              >
                <span className="text-[11px] font-mono text-zinc-500 pr-1.5 whitespace-nowrap shrink-0">
                  Topic:
                </span>
                {TOPIC_FILTERS.map((topic) => {
                  const active = topicFilter === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setTopicFilter(topic.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        active
                          ? 'bg-white text-[#09090B] border-white font-semibold'
                          : 'bg-transparent text-zinc-400 border-white/10 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {topic.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>

        {/* Empty State if active filter combo has zero featured videos */}
        {totalFeaturedVisible === 0 && (
          <div className="obsidian-card p-8 sm:p-10 text-center space-y-3 mb-10">
            <p className="font-display text-xl font-bold text-white">
              No featured videos match those filters.
            </p>
            <p className="text-sm text-zinc-400">
              Try resetting your topic or pillar selection, or check the Other Videos archive below ({visibleOthers.length} matches).
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="btn-outline-pill inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer mt-1"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          </div>
        )}

        {/* 01. LEADING SECTION — LONG-FORM VIDEOS (Max 6 visible by default, expandable via "Other Videos" button) */}
        {visibleLongForm.length > 0 && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-zinc-500">01</span>
                <YouTubeLogo className="w-5 h-3.5 shrink-0" />
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Long-Form Videos
                </h3>
                <span className="font-mono text-xs text-zinc-500">
                  ({visibleLongForm.length})
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-zinc-400">
                Deep strategy &amp; walkthroughs · Showing {Math.min(6, visibleLongForm.length)} of {visibleLongForm.length}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {displayedLongForm.map((video, index) => (
                <Reveal
                  key={video.id}
                  delay={Math.min(index * 45, 200)}
                  variant="scale"
                  className="h-full"
                >
                  <LongFormVideoCard video={video} />
                </Reveal>
              ))}
            </div>

            {visibleLongForm.length > 6 && (
              <div className="pt-3 text-center">
                <button
                  type="button"
                  onClick={() => setLongFormExpanded((prev) => !prev)}
                  aria-expanded={longFormExpanded}
                  aria-controls="other-longform-videos-grid"
                  className="btn-outline-pill inline-flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[46px]"
                >
                  <span>
                    {longFormExpanded
                      ? 'Show Less Long-Form Videos'
                      : `Other Videos (${visibleLongForm.length - 6} more)`}
                  </span>
                  {longFormExpanded ? (
                    <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 02. SEPARATE SECTION — YOUTUBE SHORTS (Smaller Compact Cards, Same/Bigger Readable Text) */}
        {visibleShorts.length > 0 && (
          <div className={visibleLongForm.length > 0 ? 'mt-14 space-y-5' : 'space-y-5'}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-zinc-500">02</span>
                <YouTubeShortsMark className="w-4 h-4 shrink-0" />
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                  YouTube Shorts
                </h3>
                <span className="font-mono text-xs text-zinc-500">
                  ({visibleShorts.length})
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-zinc-400">
                Quick strategy clips · <strong className="text-white font-semibold">224,810</strong> views (<strong className="text-white font-semibold">63%</strong> of reach)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {visibleShorts.map((video, index) => (
                <Reveal
                  key={video.id}
                  delay={Math.min(index * 45, 200)}
                  variant="scale"
                  className="h-full"
                >
                  <CompactShortCard video={video} />
                </Reveal>
              ))}
            </div>
          </div>
        )}

        {/* Clean Collapsible "Other Videos" Drawer (Title + Topics + Direct Link, NO Thumbnails) */}
        <div className="mt-14 pt-8 border-t border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold text-white tracking-tight">
                More Videos &amp; Direct Links
              </h3>
              <p className="text-sm text-zinc-400">
                Additional uploads stay tucked away to keep the showcase clean — expand to browse titles, topics, and direct YouTube links.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                aria-expanded={drawerOpen}
                aria-controls="other-videos-dropdown"
                className="btn-outline-pill inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer whitespace-nowrap"
              >
                <span>
                  {drawerOpen
                    ? 'Hide Other Videos'
                    : `Show Other Videos (${visibleOthers.length})`}
                </span>
                {drawerOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenArchiveModal}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium min-h-[44px] rounded-full border border-white/15 bg-[#111114] text-zinc-200 hover:text-white hover:border-white/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ListVideo className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Open Full Archive</span>
              </button>
            </div>
          </div>

          <div
            id="other-videos-dropdown"
            aria-hidden={!drawerOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              drawerOpen
                ? 'grid-rows-[1fr] opacity-100 mt-6'
                : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="obsidian-card divide-y divide-white/[0.06]">
                {visibleOthers.length === 0 ? (
                  <div className="p-6 text-center text-sm text-zinc-400">
                    No archive videos match your current filters.
                  </div>
                ) : (
                  visibleOthers.map((video) => (
                    <a
                      key={video.id}
                      href={video.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-6 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-mono text-zinc-400">
                          <span className={getPillarAccentText(video.pillar)}>
                            {video.pillarLabel}
                          </span>
                          <span aria-hidden="true" className="text-zinc-600">·</span>
                          <span>{video.format}</span>
                          {video.timeframeNote && (
                            <>
                              <span aria-hidden="true" className="text-zinc-600">·</span>
                              <span>{video.timeframeNote}</span>
                            </>
                          )}
                        </div>
                        <h4 className="font-display text-[15.5px] sm:text-base font-semibold text-zinc-100 group-hover:text-white leading-snug">
                          {video.title}
                        </h4>
                        <p className="text-xs font-mono text-zinc-500">
                          Topics: {video.topics.join(' · ')}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-left sm:text-right font-mono">
                          <span className="text-[15px] font-bold text-white tabular-nums block">
                            {video.viewsFormatted} views
                          </span>
                          {video.primaryMetric && (
                            <span className="text-xs text-zinc-300 font-medium tabular-nums block">
                              {video.primaryMetric}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 group-hover:text-white whitespace-nowrap">
                          <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </div>
                    </a>
                  ))
                )}

                {/* Footer Row to Full YouTube Channel */}
                <div className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/[0.02]">
                  <span className="text-xs text-zinc-400">
                    Looking for all <strong className="text-white font-bold tabular-nums">338</strong> published Shorts, videos &amp; live streams?
                  </span>
                  <a
                    href={CHANNEL.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-red-400 transition-colors whitespace-nowrap"
                  >
                    <YouTubeLogo className="w-4 h-3 shrink-0" />
                    <span>Browse full channel on YouTube</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
