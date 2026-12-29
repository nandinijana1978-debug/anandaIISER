import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { EMPTY_MODE_A, EMPTY_MODE_B } from './programs';
import type { DeciderMode, ModeAAnswers, ModeBAnswers } from './types';

export type CounsellingDeliveryMode = 'system_3' | 'apps_script' | 'admin_approval';
export type CounsellingRequestStatus = 'pending' | 'in_review' | 'sent';
export type CounsellingResubmitState = 'none' | 'requested' | 'allowed';

export const CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION = 2;

export interface CounsellingWorkflowConfig {
  deliveryMode: CounsellingDeliveryMode;
  reviewWindowText: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface CounsellingRequestRecord {
  requestId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  mode: DeciderMode;
  counsellingCode: string;
  status: CounsellingRequestStatus;
  revisionNumber: number;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
  adminCustomOrderIds: number[] | null;
  resubmitState: CounsellingResubmitState;
  resubmitRequestedAt: unknown | null;
  resubmitAllowedAt: unknown | null;
  schemaVersion: number;
  submittedAt: unknown;
  updatedAt: unknown;
  sentAt: unknown | null;
}

export const DEFAULT_WORKFLOW_CONFIG: CounsellingWorkflowConfig = {
  deliveryMode: 'admin_approval',
  reviewWindowText: '2 days',
};

let cachedWorkflowConfig: CounsellingWorkflowConfig | null = null;

export function clearWorkflowMemoryCache(): void {
  cachedWorkflowConfig = null;
}

export class ResubmitGateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResubmitGateError';
  }
}

export class StaleRevisionError extends Error {
  expectedRevision: number;
  actualRevision: number;
  latestRecord: CounsellingRequestRecord;

  constructor(
    expectedRevision: number,
    actualRevision: number,
    latestRecord: CounsellingRequestRecord
  ) {
    super(
      `This student submitted a newer revision (Rev #${expectedRevision} → Rev #${actualRevision}) while you had the generator open. Reload the latest revision before continuing.`
    );
    this.name = 'StaleRevisionError';
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
    this.latestRecord = latestRecord;
  }
}

export function getCounsellingRequestDocId(userId: string, mode: DeciderMode): string {
  return `${userId}_${mode}`;
}

function getTimestampMillis(value: unknown): number {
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

export function getRequestTimestampMs(value: unknown): number {
  return getTimestampMillis(value);
}

function sanitizeForFirestore<T>(input: T): T {
  if (input === undefined) return null as unknown as T;
  if (input === null || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (val !== undefined) {
      out[key] = sanitizeForFirestore(val);
    }
  }
  return out as T;
}

function sanitizeOrderList(val: unknown): number[] | null {
  if (!Array.isArray(val)) return null;
  const nums = val
    .filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
    .slice(0, 13);
  return nums.length > 0 ? nums : null;
}

function parseCounsellingRequestDoc(
  docId: string,
  raw: Record<string, unknown>
): CounsellingRequestRecord {
  const mode: DeciderMode = raw.mode === 'after_exam' ? 'after_exam' : 'before_exam';
  const status: CounsellingRequestStatus =
    raw.status === 'in_review' || raw.status === 'sent' ? raw.status : 'pending';
  const rawRev = typeof raw.revisionNumber === 'number' ? Math.floor(raw.revisionNumber) : 1;
  const resubmitState: CounsellingResubmitState =
    raw.resubmitState === 'requested' || raw.resubmitState === 'allowed'
      ? raw.resubmitState
      : 'none';
  const rawSchema =
    typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion)
      ? Math.max(1, Math.floor(raw.schemaVersion))
      : 1;
  return {
    requestId: String(raw.requestId ?? docId),
    userId: String(raw.userId ?? ''),
    studentName: String(raw.studentName ?? ''),
    studentEmail: String(raw.studentEmail ?? ''),
    mode,
    counsellingCode: String(raw.counsellingCode ?? ''),
    status,
    revisionNumber: Math.max(1, rawRev),
    modeA: {
      ...EMPTY_MODE_A,
      ...((raw.modeA as Partial<ModeAAnswers> | undefined) ?? {}),
    },
    modeB: {
      ...EMPTY_MODE_B,
      ...((raw.modeB as Partial<ModeBAnswers> | undefined) ?? {}),
      ratings: {
        ...EMPTY_MODE_B.ratings,
        ...(((raw.modeB as Partial<ModeBAnswers> | undefined)?.ratings) ?? {}),
      },
    },
    customOrderIds: sanitizeOrderList(raw.customOrderIds),
    adminCustomOrderIds: sanitizeOrderList(raw.adminCustomOrderIds),
    resubmitState,
    resubmitRequestedAt: raw.resubmitRequestedAt ?? null,
    resubmitAllowedAt: raw.resubmitAllowedAt ?? null,
    schemaVersion: rawSchema,
    submittedAt: raw.submittedAt ?? null,
    updatedAt: raw.updatedAt ?? null,
    sentAt: raw.sentAt ?? null,
  };
}

export async function loadCounsellingWorkflowConfig(
  forceRefresh = false
): Promise<CounsellingWorkflowConfig> {
  if (cachedWorkflowConfig && !forceRefresh) return cachedWorkflowConfig;
  const path = 'siteConfig/counsellingWorkflow';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'counsellingWorkflow'));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      const deliveryMode: CounsellingDeliveryMode =
        data.deliveryMode === 'system_3'
          ? 'system_3'
          : data.deliveryMode === 'apps_script'
            ? 'apps_script'
            : 'admin_approval';
      const reviewWindowText =
        typeof data.reviewWindowText === 'string' && data.reviewWindowText.trim().length > 0
          ? data.reviewWindowText.trim().slice(0, 80)
          : '2 days';
      cachedWorkflowConfig = {
        deliveryMode,
        reviewWindowText,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
      return cachedWorkflowConfig;
    }
  } catch (err) {
    // Gracefully fall back to System 2 default if missing or unreadable.
    console.warn(`Could not read ${path}, defaulting to admin_approval:`, err);
  }
  cachedWorkflowConfig = { ...DEFAULT_WORKFLOW_CONFIG };
  return cachedWorkflowConfig;
}

export async function adminSaveCounsellingWorkflowConfig(
  adminUid: string,
  patch: { deliveryMode: CounsellingDeliveryMode; reviewWindowText: string }
): Promise<CounsellingWorkflowConfig> {
  const path = 'siteConfig/counsellingWorkflow';
  const cleanWindow = (patch.reviewWindowText.trim() || '2 days').slice(0, 80);
  try {
    await setDoc(doc(db, 'siteConfig', 'counsellingWorkflow'), {
      deliveryMode: patch.deliveryMode,
      reviewWindowText: cleanWindow,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    cachedWorkflowConfig = {
      deliveryMode: patch.deliveryMode,
      reviewWindowText: cleanWindow,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
    return cachedWorkflowConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function loadMyCounsellingRequest(
  userId: string,
  mode: DeciderMode
): Promise<CounsellingRequestRecord | null> {
  const requestId = getCounsellingRequestDocId(userId, mode);
  const path = `counsellingRequests/${requestId}`;
  try {
    const snap = await getDoc(doc(db, 'counsellingRequests', requestId));
    if (!snap.exists()) return null;
    return parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function submitCounsellingRequest(params: {
  userId: string;
  studentName: string;
  studentEmail: string;
  mode: DeciderMode;
  counsellingCode: string;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
}): Promise<CounsellingRequestRecord> {
  const requestId = getCounsellingRequestDocId(params.userId, params.mode);
  const ref = doc(db, 'counsellingRequests', requestId);
  const path = `counsellingRequests/${requestId}`;

  const cleanName = (params.studentName.trim() || 'Aspirant').slice(0, 120);
  const cleanEmail = params.studentEmail.trim().slice(0, 254);
  const cleanCode = params.counsellingCode.trim().slice(0, 40);
  const cleanModeA = sanitizeForFirestore(params.modeA);
  const cleanModeB = sanitizeForFirestore(params.modeB);
  const cleanCustomOrder = params.customOrderIds ? params.customOrderIds.slice(0, 13) : null;

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        const docData = {
          requestId,
          userId: params.userId,
          studentName: cleanName,
          studentEmail: cleanEmail,
          mode: params.mode,
          counsellingCode: cleanCode,
          status: 'pending' as CounsellingRequestStatus,
          revisionNumber: 1,
          modeA: cleanModeA,
          modeB: cleanModeB,
          customOrderIds: cleanCustomOrder,
          adminCustomOrderIds: null,
          resubmitState: 'none' as CounsellingResubmitState,
          resubmitRequestedAt: null,
          resubmitAllowedAt: null,
          schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          sentAt: null,
        };
        tx.set(ref, docData);
        return {
          ...docData,
          submittedAt: new Date(),
          updatedAt: new Date(),
        } satisfies CounsellingRequestRecord;
      }

      const existing = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (existing.resubmitState !== 'allowed') {
        throw new ResubmitGateError(
          existing.resubmitState === 'requested'
            ? 'Your resubmit request is still pending admin approval. Please wait until the admin allows resubmission.'
            : 'Please click "Request a Resubmit" first and wait for admin approval before editing your submitted answers.'
        );
      }
      const nextRev = Math.min(1000, existing.revisionNumber + 1);
      tx.update(ref, {
        studentName: cleanName,
        studentEmail: cleanEmail,
        counsellingCode: cleanCode,
        status: 'pending',
        revisionNumber: nextRev,
        modeA: cleanModeA,
        modeB: cleanModeB,
        customOrderIds: cleanCustomOrder,
        adminCustomOrderIds: null,
        resubmitState: 'none',
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
        updatedAt: serverTimestamp(),
        sentAt: null,
      });
      return {
        ...existing,
        studentName: cleanName,
        studentEmail: cleanEmail,
        counsellingCode: cleanCode,
        status: 'pending' as CounsellingRequestStatus,
        revisionNumber: nextRev,
        modeA: params.modeA,
        modeB: params.modeB,
        customOrderIds: cleanCustomOrder,
        adminCustomOrderIds: null,
        resubmitState: 'none' as CounsellingResubmitState,
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
        updatedAt: new Date(),
        sentAt: null,
      } satisfies CounsellingRequestRecord;
    });
    return result;
  } catch (err) {
    if (err instanceof ResubmitGateError) throw err;
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function requestCounsellingResubmit(params: {
  userId: string;
  mode: DeciderMode;
}): Promise<CounsellingRequestRecord> {
  const requestId = getCounsellingRequestDocId(params.userId, params.mode);
  const ref = doc(db, 'counsellingRequests', requestId);
  const path = `counsellingRequests/${requestId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new ResubmitGateError('No submitted request was found for this mode.');
      }
      const existing = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (existing.resubmitState === 'requested') {
        return existing;
      }
      if (existing.resubmitState === 'allowed') {
        return existing;
      }
      tx.update(ref, {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        resubmitState: 'requested' as CounsellingResubmitState,
        resubmitRequestedAt: new Date(),
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof ResubmitGateError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function deleteMyCounsellingRequests(userId: string): Promise<{
  ok: boolean;
  failedIds: string[];
}> {
  const ids = [
    getCounsellingRequestDocId(userId, 'before_exam'),
    getCounsellingRequestDocId(userId, 'after_exam'),
  ];
  const results = await Promise.allSettled(
    ids.map((id) => deleteDoc(doc(db, 'counsellingRequests', id)))
  );
  const failedIds: string[] = [];
  results.forEach((res, idx) => {
    if (res.status === 'rejected') {
      failedIds.push(ids[idx]);
    }
  });
  return { ok: failedIds.length === 0, failedIds };
}

export async function adminListCounsellingRequests(
  maxLimit = 300
): Promise<CounsellingRequestRecord[]> {
  const path = 'counsellingRequests';
  try {
    const snap = await getDocs(query(collection(db, path), limit(maxLimit)));
    const rows = snap.docs.map((docSnap) =>
      parseCounsellingRequestDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
    rows.sort((a, b) => getTimestampMillis(b.updatedAt) - getTimestampMillis(a.updatedAt));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function adminGetCounsellingRequestById(
  requestId: string
): Promise<CounsellingRequestRecord | null> {
  const path = `counsellingRequests/${requestId}`;
  try {
    const snap = await getDoc(doc(db, 'counsellingRequests', requestId));
    if (!snap.exists()) return null;
    return parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    throw err;
  }
}

export async function adminTransitionRequestStatusAtomic(params: {
  requestId: string;
  expectedRevision: number;
  nextStatus: CounsellingRequestStatus;
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('This counselling request no longer exists (it may have been deleted).');
      }
      const live = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (live.revisionNumber !== params.expectedRevision) {
        throw new StaleRevisionError(params.expectedRevision, live.revisionNumber, live);
      }
      const nextSentAt = params.nextStatus === 'sent' ? serverTimestamp() : null;
      tx.update(ref, {
        status: params.nextStatus,
        sentAt: nextSentAt,
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        status: params.nextStatus,
        sentAt: params.nextStatus === 'sent' ? new Date() : null,
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminSetResubmitStateAtomic(params: {
  requestId: string;
  expectedRevision: number;
  nextState: 'allowed' | 'none';
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('This counselling request no longer exists.');
      }
      const live = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (live.revisionNumber !== params.expectedRevision) {
        throw new StaleRevisionError(params.expectedRevision, live.revisionNumber, live);
      }
      if (params.nextState === 'allowed') {
        tx.update(ref, {
          resubmitState: 'allowed',
          resubmitAllowedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          ...live,
          resubmitState: 'allowed' as CounsellingResubmitState,
          resubmitAllowedAt: new Date(),
          updatedAt: new Date(),
        };
      }
      tx.update(ref, {
        resubmitState: 'none',
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        resubmitState: 'none' as CounsellingResubmitState,
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminSaveRequestCustomOrderAtomic(params: {
  requestId: string;
  expectedRevision: number;
  adminCustomOrderIds: number[] | null;
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  const cleanOrder = params.adminCustomOrderIds
    ? params.adminCustomOrderIds.slice(0, 13)
    : null;
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('This counselling request no longer exists.');
      }
      const live = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (live.revisionNumber !== params.expectedRevision) {
        throw new StaleRevisionError(params.expectedRevision, live.revisionNumber, live);
      }
      tx.update(ref, {
        adminCustomOrderIds: cleanOrder,
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        adminCustomOrderIds: cleanOrder,
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminDeleteCounsellingRequest(requestId: string): Promise<void> {
  const path = `counsellingRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'counsellingRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

/**
 * Purges ONLY the exact exported Sent request IDs in safe Firestore batches (<= 400 per commit).
 * Re-checks live status before each delete so a newly resubmitted student request is never wiped.
 */
export async function adminBatchPurgeSentRequests(targetIds: string[]): Promise<{
  deletedCount: number;
  skippedCount: number;
  failedCount: number;
}> {
  const uniqueIds = Array.from(new Set(targetIds.filter(Boolean)));
  let deletedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const CHUNK_SIZE = 400;

  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const verifiedToDelete: string[] = [];

    const checks = await Promise.allSettled(
      chunk.map((id) => getDoc(doc(db, 'counsellingRequests', id)))
    );
    checks.forEach((res, idx) => {
      const id = chunk[idx];
      if (res.status !== 'fulfilled') {
        failedCount += 1;
        return;
      }
      if (!res.value.exists()) {
        skippedCount += 1;
        return;
      }
      const data = res.value.data() as Record<string, unknown>;
      if (data.status !== 'sent') {
        // Student resubmitted after export — do NOT delete active/pending record.
        skippedCount += 1;
        return;
      }
      verifiedToDelete.push(id);
    });

    if (verifiedToDelete.length === 0) continue;

    try {
      const batch = writeBatch(db);
      for (const id of verifiedToDelete) {
        batch.delete(doc(db, 'counsellingRequests', id));
      }
      await batch.commit();
      deletedCount += verifiedToDelete.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'counsellingRequests');
      failedCount += verifiedToDelete.length;
    }
  }

  return { deletedCount, skippedCount, failedCount };
}
