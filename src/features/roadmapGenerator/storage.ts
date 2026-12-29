/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { formatRoadmapReferenceId } from './engine';
import { DEFAULT_ROADMAP_FEATURE_CONFIG } from './syllabusContent';
import {
  RoadmapFeatureConfig,
  RoadmapQuizAnswers,
  StudentRoadmapDoc,
  StudentRoadmapRecord,
} from './types';

const CONFIG_COLLECTION = 'config';
const CONFIG_DOC_ID = 'roadmapFeature';
const ROADMAPS_COLLECTION = 'roadmaps';
const COUNTER_COLLECTION = 'roadmapCounters';
const COUNTER_DOC_ID = 'global';
const LOCAL_DRAFT_KEY = 'iatx_roadmap_quiz_draft_v1';
const LOCAL_CACHED_ROADMAP_KEY = 'iatx_roadmap_last_saved_v1';

/**
 * Loads the roadmap feature configuration from Firestore.
 * If reading fails or the doc does not exist, defaults gracefully with enabled: false
 * so the rest of the application is never blocked or broken.
 */
export async function loadRoadmapConfig(): Promise<RoadmapFeatureConfig> {
  try {
    const ref = doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return DEFAULT_ROADMAP_FEATURE_CONFIG;
    }
    const data = snap.data() as Partial<RoadmapFeatureConfig>;
    return {
      ...DEFAULT_ROADMAP_FEATURE_CONFIG,
      ...data,
      examDates: {
        ...DEFAULT_ROADMAP_FEATURE_CONFIG.examDates,
        ...(data.examDates || {}),
        officialLinks: {
          ...DEFAULT_ROADMAP_FEATURE_CONFIG.examDates.officialLinks,
          ...(data.examDates?.officialLinks || {}),
        },
      },
    };
  } catch (err) {
    console.warn('[RoadmapStorage] Failed to read roadmap feature config, defaulting to disabled:', err);
    return DEFAULT_ROADMAP_FEATURE_CONFIG;
  }
}

/**
 * Subscribes to live roadmap feature configuration updates.
 */
export function subscribeRoadmapConfig(
  onUpdate: (config: RoadmapFeatureConfig) => void,
  onError?: (err: unknown) => void
): () => void {
  try {
    const ref = doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID);
    return onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          onUpdate(DEFAULT_ROADMAP_FEATURE_CONFIG);
          return;
        }
        const data = snap.data() as Partial<RoadmapFeatureConfig>;
        onUpdate({
          ...DEFAULT_ROADMAP_FEATURE_CONFIG,
          ...data,
          examDates: {
            ...DEFAULT_ROADMAP_FEATURE_CONFIG.examDates,
            ...(data.examDates || {}),
            officialLinks: {
              ...DEFAULT_ROADMAP_FEATURE_CONFIG.examDates.officialLinks,
              ...(data.examDates?.officialLinks || {}),
            },
          },
        });
      },
      (err) => {
        console.warn('[RoadmapStorage] Config snapshot error, defaulting to disabled:', err);
        onUpdate(DEFAULT_ROADMAP_FEATURE_CONFIG);
        if (onError) onError(err);
      }
    );
  } catch (err) {
    console.warn('[RoadmapStorage] Error setting up config subscription:', err);
    onUpdate(DEFAULT_ROADMAP_FEATURE_CONFIG);
    return () => {};
  }
}

/**
 * Saves roadmap feature config (admin only).
 */
export async function saveRoadmapConfig(
  config: RoadmapFeatureConfig,
  adminEmail: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const ref = doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID);
    const payload: RoadmapFeatureConfig = {
      ...config,
      updatedBy: adminEmail || 'admin',
      updatedAt: new Date().toISOString(),
    };
    await setDoc(ref, payload, { merge: true });
    return { ok: true };
  } catch (err) {
    console.error('[RoadmapStorage] saveRoadmapConfig error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save roadmap config.',
    };
  }
}

/**
 * Loads the current student's saved roadmap from Firestore.
 */
export async function loadMyRoadmap(uid: string): Promise<StudentRoadmapDoc | null> {
  if (!uid) return null;
  try {
    const ref = doc(db, ROADMAPS_COLLECTION, uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data() as StudentRoadmapDoc;
    return {
      v: typeof data.v === 'number' ? data.v : 1,
      a: typeof data.a === 'string' ? data.a : '',
      d: typeof data.d === 'string' ? data.d : '',
      t: data.t,
      seen: Boolean(data.seen),
      p: typeof data.p === 'string' ? data.p : '',
      refId: typeof data.refId === 'string' ? data.refId : undefined,
      baseRefId: typeof data.baseRefId === 'string' ? data.baseRefId : undefined,
      seq: typeof data.seq === 'number' ? data.seq : undefined,
      ed: typeof data.ed === 'number' ? data.ed : undefined,
      name: typeof data.name === 'string' ? data.name : undefined,
    };
  } catch (err) {
    console.warn('[RoadmapStorage] loadMyRoadmap error:', err);
    return null;
  }
}

export interface SaveMyRoadmapParams {
  uid: string;
  answersCode: string;
  startDateIso: string;
  payloadExtension?: string;
  seasonLabel?: string;
  studentName?: string | null;
  studentEmail?: string | null;
}

export interface SaveMyRoadmapResult {
  ok: boolean;
  error?: string;
  doc?: StudentRoadmapDoc;
}

/**
 * Atomically saves a student roadmap document to Firestore using a transaction:
 * - First submission (or legacy doc upgrade): issues the student's permanent
 *   sequential base ID (`RG-NSI-<YY>-<NAME4>-<SEQ4>`) with `ed = 0`.
 * - Subsequent edits/retakes: preserves `baseRefId` and `seq`, increments `ed`
 *   on the same `roadmaps/{uid}` document, and formats `refId` with `-ED-<N>`.
 *   Never consumes a new global sequence number on edits or views.
 */
export async function saveMyRoadmap(
  params: SaveMyRoadmapParams
): Promise<SaveMyRoadmapResult> {
  const {
    uid,
    answersCode,
    startDateIso,
    payloadExtension = '',
    seasonLabel = '2027',
    studentName,
    studentEmail,
  } = params;

  if (!uid) return { ok: false, error: 'Sign in required' };

  const cleanPayload = payloadExtension.slice(0, 512);
  const cleanName = (studentName || '').trim().slice(0, 80);

  try {
    const roadmapRef = doc(db, ROADMAPS_COLLECTION, uid);
    const counterRef = doc(db, COUNTER_COLLECTION, COUNTER_DOC_ID);

    const savedDoc = await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(roadmapRef);
      const existingData = existingSnap.exists()
        ? (existingSnap.data() as Partial<StudentRoadmapDoc>)
        : null;

      const hasPermanentBase =
        existingData &&
        typeof existingData.seq === 'number' &&
        existingData.seq >= 1 &&
        typeof existingData.baseRefId === 'string' &&
        existingData.baseRefId.length >= 18;

      if (hasPermanentBase) {
        const existingSeq = existingData.seq as number;
        const existingBase = existingData.baseRefId as string;
        const prevEd =
          typeof existingData.ed === 'number' && existingData.ed >= 0
            ? Math.floor(existingData.ed)
            : 0;
        const nextEd = prevEd + 1;
        const nextRefId = `${existingBase}-ED-${nextEd}`;
        const persistedName =
          cleanName ||
          (typeof existingData.name === 'string' ? existingData.name.slice(0, 80) : '');

        const nextDoc: StudentRoadmapDoc = {
          v: 1,
          a: answersCode,
          d: startDateIso,
          t: serverTimestamp(),
          seen: false,
          p: cleanPayload,
          refId: nextRefId,
          baseRefId: existingBase,
          seq: existingSeq,
          ed: nextEd,
          name: persistedName,
        };
        tx.set(roadmapRef, nextDoc);
        return nextDoc;
      }

      // First generation (or migrating a legacy doc lacking seq/baseRefId)
      const counterSnap = await tx.get(counterRef);
      const prevIssued = counterSnap.exists()
        ? Number(counterSnap.data()?.lastIssued ?? 0)
        : 0;
      const nextSeq =
        (Number.isFinite(prevIssued) && prevIssued >= 0 ? Math.floor(prevIssued) : 0) + 1;

      const { baseRefId, refId } = formatRoadmapReferenceId({
        seasonLabel,
        studentName: cleanName,
        studentEmail,
        sequenceNumber: nextSeq,
        editCount: 0,
      });

      tx.set(counterRef, {
        lastIssued: nextSeq,
        updatedAt: serverTimestamp(),
      });

      const nextDoc: StudentRoadmapDoc = {
        v: 1,
        a: answersCode,
        d: startDateIso,
        t: serverTimestamp(),
        seen: false,
        p: cleanPayload,
        refId,
        baseRefId,
        seq: nextSeq,
        ed: 0,
        name: cleanName,
      };
      tx.set(roadmapRef, nextDoc);
      return nextDoc;
    });

    try {
      localStorage.setItem(
        LOCAL_CACHED_ROADMAP_KEY,
        JSON.stringify({
          uid,
          code: answersCode,
          date: startDateIso,
          p: cleanPayload,
          refId: savedDoc.refId,
          savedAt: Date.now(),
        })
      );
    } catch {
      // Ignore localStorage quotas
    }
    return { ok: true, doc: savedDoc };
  } catch (err) {
    console.error('[RoadmapStorage] saveMyRoadmap error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not save roadmap to cloud.',
    };
  }
}

/**
 * Admin: List roadmaps with pagination (25 per page).
 */
export async function adminListRoadmaps(
  pageSize = 25,
  lastSnapshot?: QueryDocumentSnapshot<DocumentData> | null
): Promise<{
  records: StudentRoadmapRecord[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  try {
    const colRef = collection(db, ROADMAPS_COLLECTION);
    let q = query(colRef, orderBy('t', 'desc'), limit(pageSize));

    if (lastSnapshot) {
      q = query(colRef, orderBy('t', 'desc'), startAfter(lastSnapshot), limit(pageSize));
    }

    const snap = await getDocs(q);
    const records: StudentRoadmapRecord[] = snap.docs.map((d) => {
      const data = d.data() as StudentRoadmapDoc;
      return {
        uid: d.id,
        v: data.v || 1,
        a: data.a || '',
        d: data.d || '',
        t: data.t,
        seen: Boolean(data.seen),
        p: data.p || '',
        refId: typeof data.refId === 'string' ? data.refId : undefined,
        baseRefId: typeof data.baseRefId === 'string' ? data.baseRefId : undefined,
        seq: typeof data.seq === 'number' ? data.seq : undefined,
        ed: typeof data.ed === 'number' ? data.ed : undefined,
        name: typeof data.name === 'string' ? data.name : undefined,
      };
    });

    const newLastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      records,
      lastDoc: newLastDoc,
      hasMore: snap.docs.length === pageSize,
    };
  } catch (err) {
    console.error('[RoadmapStorage] adminListRoadmaps error:', err);
    return { records: [], lastDoc: null, hasMore: false };
  }
}

/**
 * Admin: Mark a student roadmap as seen.
 */
export async function adminMarkRoadmapSeen(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const ref = doc(db, ROADMAPS_COLLECTION, uid);
    await updateDoc(ref, { seen: true });
    return true;
  } catch (err) {
    console.warn('[RoadmapStorage] adminMarkRoadmapSeen error:', err);
    return false;
  }
}

/**
 * Admin: Delete a single student roadmap document from Firestore.
 */
export async function adminDeleteRoadmap(
  uid: string
): Promise<{ ok: boolean; error?: string }> {
  if (!uid) return { ok: false, error: 'Invalid student UID' };
  try {
    const ref = doc(db, ROADMAPS_COLLECTION, uid);
    await deleteDoc(ref);
    return { ok: true };
  } catch (err) {
    console.error('[RoadmapStorage] adminDeleteRoadmap error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete student roadmap.',
    };
  }
}

/**
 * Admin: Batch delete multiple selected student roadmap documents from Firestore.
 */
export async function adminDeleteRoadmaps(uids: string[]): Promise<{
  ok: boolean;
  deleted: string[];
  failed: string[];
  error?: string;
}> {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  if (uniqueUids.length === 0) {
    return { ok: false, deleted: [], failed: [], error: 'No entries selected.' };
  }

  const results = await Promise.allSettled(
    uniqueUids.map(async (uid) => {
      const ref = doc(db, ROADMAPS_COLLECTION, uid);
      await deleteDoc(ref);
      return uid;
    })
  );

  const deleted: string[] = [];
  const failed: string[] = [];
  let firstError = '';

  results.forEach((res, idx) => {
    const uid = uniqueUids[idx];
    if (res.status === 'fulfilled') {
      deleted.push(uid);
    } else {
      failed.push(uid);
      if (!firstError) {
        firstError = res.reason instanceof Error ? res.reason.message : 'Delete failed';
      }
    }
  });

  return {
    ok: failed.length === 0,
    deleted,
    failed,
    error: failed.length > 0 ? firstError : undefined,
  };
}

/**
 * Admin: Get live count of unseen roadmaps (capped at 26 for "25+" badge).
 */
export function adminSubscribeUnseenCount(
  onCount: (count: number) => void
): () => void {
  try {
    const colRef = collection(db, ROADMAPS_COLLECTION);
    const q = query(colRef, where('seen', '==', false), limit(26));
    return onSnapshot(
      q,
      (snap) => {
        onCount(snap.size);
      },
      (err) => {
        console.warn('[RoadmapStorage] adminSubscribeUnseenCount error:', err);
        onCount(0);
      }
    );
  } catch (err) {
    console.warn('[RoadmapStorage] adminSubscribeUnseenCount failed:', err);
    onCount(0);
    return () => {};
  }
}

// --------------------------------------------------------------------------
// Local Quiz Draft Persistence
// --------------------------------------------------------------------------

export function saveLocalQuizDraft(draft: Partial<RoadmapQuizAnswers>): void {
  try {
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Non-critical local storage failure
  }
}

export function loadLocalQuizDraft(): Partial<RoadmapQuizAnswers> | null {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<RoadmapQuizAnswers>;
  } catch {
    return null;
  }
}

export function clearLocalQuizDraft(): void {
  try {
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  } catch {
    // Ignore
  }
}
