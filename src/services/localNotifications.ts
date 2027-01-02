import type { AdminEnquiryRow, AdminFeedbackRow, AdminUserRow, AnnouncementEntry, PaymentClaimRecord } from './sparkAdmin';
import type { UserSubscriptionRecord } from './support';
import type { ArchiveFailureRecord } from '../features/collegeDecider/archiveService';
import type { DeciderUsageRecord } from '../features/collegeDecider/types';
import type { CounsellingRequestRecord } from '../features/collegeDecider/workflowService';

export const NOTIFICATIONS_UPDATED_EVENT = 'iatx:notifications-updated';

const STORAGE_PREFIX = 'iatx_notif_seen_v1_';
const MAX_SEEN_IDS = 400;

export interface NotificationEventItem {
  id: string;
  tsMs: number;
}

interface NotificationSeenStore {
  seenIds: string[];
  watermarks: Record<string, number>;
  initializedChannels: Record<string, boolean>;
}

const memoryFallback = new Map<string, NotificationSeenStore>();

function emptyStore(): NotificationSeenStore {
  return { seenIds: [], watermarks: {}, initializedChannels: {} };
}

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${uid}`;
}

function readStore(uid: string): NotificationSeenStore {
  if (!uid) return emptyStore();
  const key = getStorageKey(uid);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (!raw) return memoryFallback.get(key) ?? emptyStore();
      const parsed = JSON.parse(raw) as Partial<NotificationSeenStore>;
      return {
        seenIds: Array.isArray(parsed.seenIds)
          ? parsed.seenIds.filter((x): x is string => typeof x === 'string')
          : [],
        watermarks:
          parsed.watermarks && typeof parsed.watermarks === 'object' ? parsed.watermarks : {},
        initializedChannels:
          parsed.initializedChannels && typeof parsed.initializedChannels === 'object'
            ? parsed.initializedChannels
            : {},
      };
    }
  } catch {
    // Fall back to in-memory store if localStorage is blocked.
  }
  return memoryFallback.get(key) ?? emptyStore();
}

function writeStore(uid: string, store: NotificationSeenStore): void {
  if (!uid) return;
  const key = getStorageKey(uid);
  const trimmed: NotificationSeenStore = {
    seenIds: Array.from(new Set(store.seenIds)).slice(-MAX_SEEN_IDS),
    watermarks: store.watermarks,
    initializedChannels: store.initializedChannels,
  };
  memoryFallback.set(key, trimmed);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(trimmed));
    }
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, { detail: { uid } }));
  }
}

export function extractTsMs(value: unknown): number {
  if (!value) return 0;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    typeof (value as { seconds: unknown }).seconds === 'number'
  ) {
    return (value as { seconds: number }).seconds * 1000;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

/**
 * First-run baseline for high-volume historical channels so an admin opening the app
 * for the first time isn't flooded with fake badges for old records, while every future
 * event lights up immediately.
 */
export function ensureChannelBaseline(
  uid: string,
  channel: string,
  events: NotificationEventItem[]
): void {
  if (!uid) return;
  const store = readStore(uid);
  if (store.initializedChannels[channel]) return;
  const nextSeen = [...store.seenIds];
  let maxTs = store.watermarks[channel] ?? 0;
  for (const ev of events) {
    if (!nextSeen.includes(ev.id)) nextSeen.push(ev.id);
    if (ev.tsMs > maxTs) maxTs = ev.tsMs;
  }
  writeStore(uid, {
    seenIds: nextSeen,
    watermarks: { ...store.watermarks, [channel]: maxTs },
    initializedChannels: { ...store.initializedChannels, [channel]: true },
  });
}

export function getUnreadEvents<T extends NotificationEventItem>(
  uid: string,
  channel: string,
  events: T[],
  useWatermark = true
): T[] {
  if (!uid || events.length === 0) return [];
  const store = readStore(uid);
  const seenSet = new Set(store.seenIds);
  const watermark = useWatermark ? store.watermarks[channel] ?? 0 : 0;
  return events.filter((ev) => {
    if (seenSet.has(ev.id)) return false;
    if (useWatermark && watermark > 0 && ev.tsMs > 0 && ev.tsMs <= watermark) return false;
    return true;
  });
}

export function markChannelEventsSeen(
  uid: string,
  channel: string,
  events: NotificationEventItem[],
  advanceWatermark = true
): void {
  if (!uid || events.length === 0) return;
  const store = readStore(uid);
  const seenSet = new Set(store.seenIds);
  let changed = false;
  let maxTs = store.watermarks[channel] ?? 0;

  for (const ev of events) {
    if (!seenSet.has(ev.id)) {
      seenSet.add(ev.id);
      changed = true;
    }
    if (advanceWatermark && ev.tsMs > maxTs) {
      maxTs = ev.tsMs;
    }
  }
  if (advanceWatermark && maxTs > (store.watermarks[channel] ?? 0)) {
    changed = true;
  }
  if (!changed) return;

  writeStore(uid, {
    seenIds: Array.from(seenSet),
    watermarks: advanceWatermark ? { ...store.watermarks, [channel]: maxTs } : store.watermarks,
    initializedChannels: { ...store.initializedChannels, [channel]: true },
  });
}

export function markEventIdsSeen(uid: string, ids: string[]): void {
  if (!uid || ids.length === 0) return;
  const store = readStore(uid);
  const seenSet = new Set(store.seenIds);
  let changed = false;
  for (const id of ids) {
    if (!seenSet.has(id)) {
      seenSet.add(id);
      changed = true;
    }
  }
  if (!changed) return;
  writeStore(uid, {
    seenIds: Array.from(seenSet),
    watermarks: store.watermarks,
    initializedChannels: store.initializedChannels,
  });
}

/* -------------------------------------------------------------------------- */
/* Admin Event Builders                                                        */
/* -------------------------------------------------------------------------- */

export function buildAdminCounsellingRequestEvents(
  requests: CounsellingRequestRecord[]
): NotificationEventItem[] {
  const events: NotificationEventItem[] = [];
  for (const r of requests) {
    if (r.status === 'pending') {
      events.push({
        id: `creq:${r.requestId}:r${r.revisionNumber}`,
        tsMs: extractTsMs(r.updatedAt || r.submittedAt),
      });
    }
    if (r.resubmitState === 'requested') {
      const reqTs = extractTsMs(r.resubmitRequestedAt || r.updatedAt);
      events.push({
        id: `cresub:${r.requestId}:${reqTs}`,
        tsMs: reqTs,
      });
    }
    if (r.complaint?.status === 'open') {
      const compTs = extractTsMs(r.complaint.createdAt || r.updatedAt);
      events.push({
        id: `ccomp:${r.requestId}:${compTs}`,
        tsMs: compTs,
      });
    }
  }
  return events;
}

export function buildAdminClaimEvents(claims: PaymentClaimRecord[]): NotificationEventItem[] {
  return claims
    .filter((c) => c.status === 'pending')
    .map((c) => ({
      id: `claim:${c.id}:${extractTsMs(c.createdAt)}`,
      tsMs: extractTsMs(c.createdAt),
    }));
}

export function buildAdminInboxEvents(
  enquiries: AdminEnquiryRow[],
  feedback: AdminFeedbackRow[]
): NotificationEventItem[] {
  const enqEvents = enquiries.map((e) => ({
    id: `enq:${e.id}:${extractTsMs(e.createdAt)}`,
    tsMs: extractTsMs(e.createdAt),
  }));
  const fbEvents = feedback.map((f) => ({
    id: `fb:${f.id}:${extractTsMs(f.createdAt)}`,
    tsMs: extractTsMs(f.createdAt),
  }));
  return [...enqEvents, ...fbEvents];
}

export function buildAdminUserSignupEvents(users: AdminUserRow[]): NotificationEventItem[] {
  return users.map((u) => ({
    id: `user:${u.uid}:${extractTsMs(u.createdAt)}`,
    tsMs: extractTsMs(u.createdAt),
  }));
}

export function buildAdminArchiveFailureEvents(
  failures: ArchiveFailureRecord[]
): NotificationEventItem[] {
  return failures.map((f) => ({
    id: `afail:${f.id}:${extractTsMs(f.createdAt)}`,
    tsMs: extractTsMs(f.createdAt),
  }));
}

export function buildAdminDeciderUsageEvents(
  usage: DeciderUsageRecord[]
): NotificationEventItem[] {
  return usage.map((u) => ({
    id: `duse:${u.userId}:${extractTsMs(u.lastUsedAt)}`,
    tsMs: extractTsMs(u.lastUsedAt),
  }));
}

/* -------------------------------------------------------------------------- */
/* Student Event Builders                                                      */
/* -------------------------------------------------------------------------- */

export interface StudentBannerAlert {
  id: string;
  tsMs: number;
  kind:
    | 'counselling_sent'
    | 'website_access_granted'
    | 'resubmit_allowed'
    | 'resubmit_applied'
    | 'resubmit_declined'
    | 'resubmit_revoked'
    | 'sub_update';
  title: string;
  message: string;
  mode?: 'before_exam' | 'after_exam';
  counsellingCode?: string;
}

export function buildStudentCounsellingAlerts(
  requests: (CounsellingRequestRecord | null)[],
  userEmail?: string | null
): StudentBannerAlert[] {
  const alerts: StudentBannerAlert[] = [];
  for (const r of requests) {
    if (!r) continue;
    const modeLabel = r.mode === 'after_exam' ? 'After Exam' : 'Before Exam';
    const expiresMs = r.websiteAccessExpiresAt ? extractTsMs(r.websiteAccessExpiresAt) : 0;
    const isExpired = expiresMs > 0 && expiresMs <= Date.now();
    if (
      r.websiteAccessGranted &&
      r.deliveryMethod === 'website' &&
      r.fixedResult &&
      !r.fixedOutdated &&
      r.fixedResult.builtFromRevision === r.revisionNumber &&
      !isExpired
    ) {
      const grantTs = extractTsMs(r.websiteAccessUpdatedAt || r.fixedResult.lockedAt || r.updatedAt);
      alerts.push({
        id: `cweb:${r.requestId}:r${r.revisionNumber}:${grantTs}`,
        tsMs: grantTs,
        kind: 'website_access_granted',
        title: `Your Guidance PDF is Ready (${modeLabel})`,
        message: `The admin has locked your preference order and enabled direct PDF download on the website. Open "My Guidance PDF" in College Decider.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    }
    if (r.status === 'sent') {
      const sentTs = extractTsMs(r.sentAt || r.updatedAt);
      alerts.push({
        id: `csent:${r.requestId}:r${r.revisionNumber}:${sentTs}`,
        tsMs: sentTs,
        kind: 'counselling_sent',
        title: `Counselling Guide Sent (${modeLabel})`,
        message: `Your personalized counselling guide document${r.counsellingCode ? ` (${r.counsellingCode})` : ''} has been sent to ${userEmail || r.studentEmail}. Please check your email inbox and spam/promotions folder.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    }
    if (r.resubmitState === 'allowed') {
      const allowTs = extractTsMs(r.resubmitOutcomeAt || r.resubmitAllowedAt || r.updatedAt);
      alerts.push({
        id: `rallow:${r.requestId}:r${r.revisionNumber}:${allowTs}`,
        tsMs: allowTs,
        kind: 'resubmit_allowed',
        title: `Resubmit Request Approved (${modeLabel})`,
        message: `The admin approved your resubmit request for ${modeLabel}. Open College Decider to edit your quiz answers and resubmit.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    } else if (r.resubmitState === 'none' && r.resubmitOutcome === 'applied') {
      const outTs = extractTsMs(r.resubmitOutcomeAt || r.updatedAt);
      alerts.push({
        id: `rapplied:${r.requestId}:r${r.revisionNumber}:${outTs}`,
        tsMs: outTs,
        kind: 'resubmit_applied',
        title: `Updated Answers Applied (${modeLabel})`,
        message: `The admin approved and applied your updated ${modeLabel} answers as Rev #${r.revisionNumber}.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    } else if (r.resubmitState === 'none' && r.resubmitOutcome === 'declined') {
      const outTs = extractTsMs(r.resubmitOutcomeAt || r.updatedAt);
      alerts.push({
        id: `rdecl:${r.requestId}:r${r.revisionNumber}:${outTs}`,
        tsMs: outTs,
        kind: 'resubmit_declined',
        title: `Resubmit Request Declined (${modeLabel})`,
        message: `Your resubmit request for ${modeLabel} was declined. Your previous submission (Rev #${r.revisionNumber}) remains active.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    } else if (r.resubmitState === 'none' && r.resubmitOutcome === 'revoked') {
      const outTs = extractTsMs(r.resubmitOutcomeAt || r.updatedAt);
      alerts.push({
        id: `rrev:${r.requestId}:r${r.revisionNumber}:${outTs}`,
        tsMs: outTs,
        kind: 'resubmit_revoked',
        title: `Resubmit Access Withdrawn (${modeLabel})`,
        message: `The admin closed the resubmit unlock window for ${modeLabel}. Your previous submission (Rev #${r.revisionNumber}) remains active.`,
        mode: r.mode,
        counsellingCode: r.counsellingCode,
      });
    }
  }
  return alerts;
}

export function buildStudentSubAlerts(subs: UserSubscriptionRecord[]): StudentBannerAlert[] {
  const alerts: StudentBannerAlert[] = [];
  for (const s of subs) {
    if (s.productId !== 'nsicgp_season_2') continue;
    if (!s.status || s.status === 'pending') continue;
    const ts = extractTsMs(s.startDate);
    const expiry = typeof s.expiryDate === 'string' ? s.expiryDate : '';
    const title =
      s.status === 'active'
        ? 'Subscription Active!'
        : s.status === 'expired'
          ? 'Subscription Expired'
          : s.status === 'suspended'
            ? 'Subscription Suspended'
            : 'Subscription Update';
    const message =
      s.status === 'active'
        ? `Your NSICGP subscription is now active${expiry ? ` (valid until ${expiry})` : ''}. Full subscriber tools are unlocked.`
        : `Your subscription status is now "${s.status}". Check your Account page for details.`;
    alerts.push({
      id: `sub:${s.id}:${s.status}:${ts}:${expiry}`,
      tsMs: ts,
      kind: 'sub_update',
      title,
      message,
    });
  }
  return alerts;
}

export function buildStudentAnnouncementEvents(
  announcements: AnnouncementEntry[]
): NotificationEventItem[] {
  return announcements.map((a) => ({
    id: `ann:${a.id}:${extractTsMs(a.createdAt)}`,
    tsMs: extractTsMs(a.createdAt),
  }));
}
