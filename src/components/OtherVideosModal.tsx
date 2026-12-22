import { useEffect, useState } from 'react';
import { ArrowUpRight, ExternalLink, X } from 'lucide-react';
import { CHANNEL, OTHER_VIDEOS, PillarId } from '../data/channelData';
import { getPillarAccentText } from '../theme/cardTheme';
import { YouTubeLogo } from './YouTubeIcons';

interface OtherVideosModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OtherVideosModal({ isOpen, onClose }: OtherVideosModalProps) {
  const [filter, setFilter] = useState<PillarId>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: { id: PillarId; label: string }[] = [
    { id: 'all', label: `All (${OTHER_VIDEOS.length})` },
    { id: 'admissions', label: 'Admissions' },
    { id: 'campus', label: 'Campus Life' },
    { id: 'datascience', label: 'Data Science & DSA' },
  ];

  const items =
    filter === 'all'
      ? OTHER_VIDEOS
      : OTHER_VIDEOS.filter((v) => v.pillar === filter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="other-videos-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#111114] border border-white/[0.12] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/[0.08] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <YouTubeLogo className="w-4 h-3 shrink-0" />
              <span>Link Directory · No Thumbnails</span>
            </div>
            <h2
              id="other-videos-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
            >
              Other Videos Archive
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Select any video row to open it directly on YouTube.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close archive"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 bg-white/[0.05] text-zinc-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-5 sm:px-6 py-3 border-b border-white/[0.06] flex items-center gap-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                  active
                    ? 'bg-white text-[#09090B] border-white font-semibold'
                    : 'bg-transparent text-zinc-300 border-white/15 hover:text-white hover:border-white/30'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Text-First Link List */}
        <div className="overflow-y-auto divide-y divide-white/[0.06] flex-1">
          {items.map((video) => (
            <a
              key={video.id}
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-4 sm:px-6 hover:bg-white/[0.03] transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-zinc-400">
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
                <h3 className="font-display text-[15px] font-semibold text-zinc-100 group-hover:text-white leading-snug">
                  {video.title}
                </h3>
                <p className="text-xs font-mono text-zinc-500">
                  {video.topics.join(' · ')}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="text-left sm:text-right font-mono">
                  <span className="text-[15px] font-bold text-white tabular-nums block">
                    {video.viewsFormatted} views
                  </span>
                  {video.primaryMetric && (
                    <span className="text-xs font-medium text-zinc-300 tabular-nums block">
                      {video.primaryMetric}
                    </span>
                  )}
                </div>
                <ExternalLink
                  className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0"
                  aria-hidden="true"
                />
              </div>
            </a>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 sm:px-6 border-t border-white/[0.08] flex items-center justify-between gap-3 bg-[#0d0d10]">
          <span className="text-xs font-mono text-zinc-400">
            Showing <strong className="text-white">{items.length}</strong> of {OTHER_VIDEOS.length} archive links
          </span>
          <a
            href={CHANNEL.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-red-400 transition-colors whitespace-nowrap"
          >
            <span>Open YouTube Channel</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
