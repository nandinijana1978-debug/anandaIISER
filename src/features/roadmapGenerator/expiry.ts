/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StudentRoadmapDoc } from './types';

export const ROADMAP_PDF_TTL_DAYS = 30;
export const ROADMAP_PDF_TTL_MS = ROADMAP_PDF_TTL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Safely extracts the creation/last-saved epoch millisecond timestamp
 * from a StudentRoadmapDoc's Firestore `t` field (or falls back to `d`).
 */
export function getRoadmapSavedTimestampMs(doc: StudentRoadmapDoc | null | undefined): number | null {
  if (!doc || !doc.a) return null;

  const raw = doc.t as unknown;
  if (raw != null) {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw;
    }
    if (raw instanceof Date && Number.isFinite(raw.getTime())) {
      return raw.getTime();
    }
    if (typeof raw === 'string') {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
    if (typeof raw === 'object') {
      const maybeObj = raw as {
        toMillis?: () => number;
        seconds?: number;
        _seconds?: number;
      };
      if (typeof maybeObj.toMillis === 'function') {
        const ms = maybeObj.toMillis();
        if (Number.isFinite(ms) && ms > 0) return ms;
      }
      const secs =
        typeof maybeObj.seconds === 'number'
          ? maybeObj.seconds
          : typeof maybeObj._seconds === 'number'
            ? maybeObj._seconds
            : null;
      if (secs != null && Number.isFinite(secs) && secs > 0) {
        return secs * 1000;
      }
    }
  }

  // Fallback for legacy docs or freshly created optimistic objects before server timestamp resolves
  if (doc.d && /^\d{4}-\d{2}-\d{2}$/.test(doc.d)) {
    const parsed = Date.parse(`${doc.d}T00:00:00+05:30`);
    if (Number.isFinite(parsed)) return parsed;
  }

  return null;
}

export interface RoadmapExpiryStatus {
  isActive: boolean;
  savedAtMs: number;
  expiresAtMs: number;
  remainingMs: number;
  remainingDays: number;
  remainingHours: number;
  remainingMinutes: number;
  countdownLabel: string;
  progressPercent: number; // 0 (just created) -> 100 (expired)
}

/**
 * Computes whether a saved roadmap PDF is within its 30-day availability window.
 * If the timestamp cannot be resolved on a valid optimistic doc just saved in this session,
 * treats it as active for 30 days from now.
 */
export function getRoadmapExpiryStatus(
  doc: StudentRoadmapDoc | null | undefined,
  nowMs: number = Date.now()
): RoadmapExpiryStatus | null {
  if (!doc || !doc.a) return null;

  const savedAtMs = getRoadmapSavedTimestampMs(doc);
  if (savedAtMs === null) return null;

  const expiresAtMs = savedAtMs + ROADMAP_PDF_TTL_MS;
  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  const isActive = remainingMs > 0;

  const totalMinutes = Math.floor(remainingMs / 60_000);
  const remainingDays = Math.floor(totalMinutes / (60 * 24));
  const remainingHours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const remainingMinutes = totalMinutes % 60;

  let countdownLabel = 'Expired';
  if (isActive) {
    if (remainingDays >= 2) {
      countdownLabel = `${remainingDays} days · ${remainingHours}h left`;
    } else if (remainingDays === 1) {
      countdownLabel = `1 day · ${remainingHours}h left`;
    } else if (remainingHours >= 1) {
      countdownLabel = `${remainingHours}h ${remainingMinutes}m left`;
    } else {
      countdownLabel = `${Math.max(1, remainingMinutes)}m left`;
    }
  }

  const elapsedMs = Math.min(ROADMAP_PDF_TTL_MS, Math.max(0, nowMs - savedAtMs));
  const progressPercent = Math.round((elapsedMs / ROADMAP_PDF_TTL_MS) * 100);

  return {
    isActive,
    savedAtMs,
    expiresAtMs,
    remainingMs,
    remainingDays,
    remainingHours,
    remainingMinutes,
    countdownLabel,
    progressPercent,
  };
}
