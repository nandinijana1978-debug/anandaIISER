import { useEffect, useState } from 'react';
import { loadActiveNotices, type NoticeRecord } from '../services/sparkAdmin';

interface NoticeRibbonProps {
  onOpenNoticeBoard: () => void;
}

export function NoticeRibbon({ onOpenNoticeBoard }: NoticeRibbonProps) {
  const [notices, setNotices] = useState<NoticeRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const active = await loadActiveNotices();
        if (!cancelled) {
          setNotices(active);
        }
      } catch {
        // Keep fallback ribbon notice silently if Firestore is temporarily unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const baseTitles =
    notices.length > 0
      ? notices
          .map((n) => ({ id: n.id, text: n.title.trim() }))
          .filter((item) => item.text.length > 0)
      : [
          {
            id: 'notice-board-default',
            text: 'Notice Board · Latest IISER, IAT & NEST announcements',
          },
        ];

  const repeatPerTrack = Math.max(1, Math.ceil(8 / baseTitles.length));
  const singleTrackItems = Array.from({ length: repeatPerTrack }, (_, cycleIdx) =>
    baseTitles.map((item) => ({
      key: `${cycleIdx}-${item.id}`,
      text: item.text,
    }))
  ).flat();

  const trackSpeedClass =
    singleTrackItems.length > 14
      ? 'notice-ribbon-track--long'
      : singleTrackItems.length > 9
        ? 'notice-ribbon-track--medium'
        : '';

  return (
    <div
      aria-label="Latest Notice Board Updates"
      className="notice-ribbon-marquee w-full h-[38px] sm:h-[42px] bg-[#121214] text-[#FFFFFF] rounded-none overflow-hidden border-y border-white/15 select-none"
    >
      <div className={`notice-ribbon-track h-full ${trackSpeedClass}`}>
        {[0, 1].map((dupIndex) => (
          <div
            key={dupIndex}
            aria-hidden={dupIndex === 1}
            className="flex h-full shrink-0 items-stretch"
          >
            {singleTrackItems.map((item) => (
              <button
                key={`${dupIndex}-${item.key}`}
                type="button"
                tabIndex={dupIndex === 1 ? -1 : 0}
                onClick={onOpenNoticeBoard}
                className="flex-none shrink-0 min-w-[240px] sm:min-w-[280px] h-full px-5 rounded-none border-r border-white/15 bg-[#121214] text-[#FFFFFF] hover:bg-[#1c1c20] inline-flex items-center justify-center whitespace-nowrap font-sans text-xs sm:text-[13px] font-semibold tracking-tight cursor-pointer transition-colors"
              >
                {item.text}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
