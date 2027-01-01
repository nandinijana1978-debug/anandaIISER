import { useCallback, useEffect, useState } from 'react';
import { Bell, RefreshCw } from 'lucide-react';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { PageId } from '../data/iatxPortalData';
import { DeciderRankPredictorButtons } from './DeciderRankPredictorButtons';
import { useFirebase } from './FirebaseProvider';
import { NoticeCard, getNoticeSpanClass } from './NoticeCard';
import {
  loadBoardNotices,
  reactToNotice,
  type NoticeReaction,
  type NoticeRecord,
} from '../services/sparkAdmin';
import { type PopupAdConfig } from '../services/popupAd';
import { THEME_CLASSES } from '../theme/cardTheme';
import { NoticeBoardAdCard } from './PopupAdModal';

interface NoticeBoardPageProps {
  onNavigatePage: (page: PageId) => void;
  popupAdConfig?: PopupAdConfig;
}

const REACTIONS_STORAGE_KEY = 'iatx_notice_reactions_v1';

function readStoredReactions(): Record<string, Exclude<NoticeReaction, null>> {
  try {
    const raw = window.localStorage.getItem(REACTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, Exclude<NoticeReaction, null>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'like' || v === 'dislike') clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

function writeStoredReactions(map: Record<string, Exclude<NoticeReaction, null>>): void {
  try {
    window.localStorage.setItem(REACTIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function NoticeBoardPage({
  onNavigatePage,
  popupAdConfig,
}: NoticeBoardPageProps) {
  const { user, authReady, hasActiveSubscription } = useFirebase();
  const activeAdType =
    popupAdConfig &&
    popupAdConfig.activeAdType !== 'none' &&
    popupAdConfig.showOnNoticeBoard !== false
      ? popupAdConfig.activeAdType
      : null;

  const includeSignedIn = Boolean(user && user.emailVerified);
  const includeSubscribers = Boolean(
    user && user.emailVerified && hasActiveSubscription(PAYMENT_CONFIG.product.id)
  );

  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [myReactions, setMyReactions] = useState<Record<string, Exclude<NoticeReaction, null>>>(() =>
    readStoredReactions()
  );
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reactionError, setReactionError] = useState<string | null>(null);

  const fetchNotices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const active = await loadBoardNotices({
        includeSignedIn: authReady ? includeSignedIn : false,
        includeSubscribers: authReady ? includeSubscribers : false,
      });
      setNotices(active);
    } catch {
      setError('Unable to load notices right now. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  }, [authReady, includeSignedIn, includeSubscribers]);

  useEffect(() => {
    void fetchNotices();
  }, [fetchNotices]);

  const handleReact = async (notice: NoticeRecord, target: Exclude<NoticeReaction, null>) => {
    const noticeKey = `${notice.collectionName}:${notice.id}`;
    if (pendingId === noticeKey) return;
    if (!notice.expiresAt || notice.expiresAt.toMillis() <= Date.now()) return;

    const prev: NoticeReaction = myReactions[notice.id] ?? null;
    const next: NoticeReaction = prev === target ? null : target;

    const rawLikeDelta = (next === 'like' ? 1 : 0) - (prev === 'like' ? 1 : 0);
    const rawDislikeDelta = (next === 'dislike' ? 1 : 0) - (prev === 'dislike' ? 1 : 0);
    const likeDelta: -1 | 0 | 1 =
      rawLikeDelta < 0 && notice.likesCount <= 0 ? 0 : (rawLikeDelta as -1 | 0 | 1);
    const dislikeDelta: -1 | 0 | 1 =
      rawDislikeDelta < 0 && notice.dislikesCount <= 0 ? 0 : (rawDislikeDelta as -1 | 0 | 1);

    const nextReactions = { ...myReactions };
    if (next) nextReactions[notice.id] = next;
    else delete nextReactions[notice.id];
    setReactionError(null);
    setMyReactions(nextReactions);
    setNotices((cur) =>
      cur.map((item) =>
        item.id === notice.id && item.collectionName === notice.collectionName
          ? {
              ...item,
              likesCount: Math.max(0, item.likesCount + likeDelta),
              dislikesCount: Math.max(0, item.dislikesCount + dislikeDelta),
            }
          : item
      )
    );

    if (likeDelta === 0 && dislikeDelta === 0) {
      writeStoredReactions(nextReactions);
      return;
    }

    setPendingId(noticeKey);

    try {
      await reactToNotice(notice.id, likeDelta, dislikeDelta, notice.collectionName);
      writeStoredReactions(nextReactions);
    } catch {
      setMyReactions(myReactions);
      setNotices((cur) =>
        cur.map((item) =>
          item.id === notice.id && item.collectionName === notice.collectionName
            ? {
                ...item,
                likesCount: notice.likesCount,
                dislikesCount: notice.dislikesCount,
              }
            : item
        )
      );
      setReactionError('Could not save your reaction right now. Please try again.');
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-obsidian-grid">
      {/* Compact Header */}
      <section className="arctic-top-section arctic-top-zone border-b border-white/[0.06]">
        <div className={`${THEME_CLASSES.container} pt-9 pb-7 sm:pt-12 sm:pb-9`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400 arctic-ink-muted">
                IISER &amp; Counselling Updates
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-white [text-wrap:balance] arctic-ink-strong">
                Notice Board
              </h1>
              <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed arctic-ink-muted">
                Very recent IISER dates, counselling announcements, and official updates. Notices automatically disappear after their validity expires.
              </p>
              <div className="pt-2 arctic-compact-pills">
                <DeciderRankPredictorButtons onNavigatePage={onNavigatePage} variant="compact" />
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchNotices()}
              disabled={loading}
              className="arctic-secondary-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] transition-colors cursor-pointer self-start sm:self-auto shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {/* Notices Grid */}
      <section className={`${THEME_CLASSES.container} py-8 sm:py-12 space-y-4`}>
        {reactionError && (
          <div className="rounded-xl bg-red-500/10 border border-red-400/25 px-4 py-2.5 text-xs text-red-200 flex items-center justify-between gap-3">
            <span>{reactionError}</span>
            <button
              type="button"
              onClick={() => setReactionError(null)}
              className="text-red-100 hover:text-white font-semibold cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {loading && notices.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 rounded-[14px] bg-white/[0.03] border border-white/[0.08] animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-[#111114] border border-red-400/25 p-6 text-center space-y-3 max-w-lg mx-auto">
            <p className="text-sm text-red-200">{error}</p>
            <button
              type="button"
              onClick={() => void fetchNotices()}
              className="px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : notices.length === 0 && !activeAdType ? (
          <div className="home-halftone-card home-halftone-silver notice-halftone-border-silver border p-8 sm:p-10 text-center max-w-xl mx-auto space-y-3">
            <span className="w-11 h-11 rounded-xl bg-white/[0.07] border border-white/[0.12] flex items-center justify-center mx-auto text-zinc-200">
              <Bell className="w-5 h-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-bold text-white">No Active Notices Right Now</h2>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Recent IISER admission dates, counselling alerts, and deadlines appear here as soon as they are published — and automatically vanish once expired.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigatePage('counselling')}
                className="home-halftone-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Open Counselling Help
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('institutes')}
                className="home-halftone-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Browse 12 Institutes
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {notices.map((notice) => {
              const noticeKey = `${notice.collectionName}:${notice.id}`;
              return (
                <NoticeCard
                  key={noticeKey}
                  notice={notice}
                  onNavigatePage={onNavigatePage}
                  activeReaction={myReactions[notice.id] ?? null}
                  isBusy={pendingId === noticeKey}
                  onReact={(target) => void handleReact(notice, target)}
                  className={getNoticeSpanClass(notice)}
                />
              );
            })}
            {activeAdType && popupAdConfig && (
              <NoticeBoardAdCard
                config={popupAdConfig}
                effectiveType={activeAdType}
                onNavigatePage={onNavigatePage}
              />
            )}
          </div>
        )}
      </section>
    </div>
  );
}
