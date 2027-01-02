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
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../../firebase';
import { formatSequentialCode, isLegacyHashCode } from './counsellingCode';
import {
  COMPACT_ANSWERS_SCHEMA_VERSION,
  encodeCompactAnswers,
  sanitizeCustomPdfNotice,
  validateComplaintText,
  type CompactAnswersPayload,
  type ComplaintRecord,
  type CustomPdfNotice,
  type DeliveryMethod,
  type FixedResultSnapshot,
} from './compactGuidanceCodec';
import { EMPTY_MODE_A, EMPTY_MODE_B } from './programs';
import type { DeciderCodeRecord, DeciderMode, ModeAAnswers, ModeBAnswers } from './types';

export type CounsellingDeliveryMode = 'system_3' | 'apps_script' | 'admin_approval';
export type CounsellingRequestStatus = 'pending' | 'in_review' | 'sent';
export type CounsellingResubmitState = 'none' | 'requested' | 'allowed';
export type CounsellingResubmitOutcome = 'none' | 'allowed' | 'applied' | 'declined' | 'revoked';

export type SubmitRequestOutcomeKind =
  | 'created'
  | 'direct_updated'
  | 'unlock_closed_noop'
  | 'requested_plain'
  | 'staged_update';

export const CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION = 2;

export interface CounsellingWorkflowConfig {
  deliveryMode: CounsellingDeliveryMode;
  reviewWindowText: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface PendingResubmitSnapshot {
  studentName: string;
  counsellingCode: string;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
  stagedAt: unknown;
}

export interface PreviousRevisionSnapshot {
  revisionNumber: number;
  studentName: string;
  counsellingCode: string;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
  archivedAt: unknown;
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
  resubmitOutcome: CounsellingResubmitOutcome;
  resubmitOutcomeAt: unknown | null;
  pendingResubmitData: PendingResubmitSnapshot | null;
  previousRevisionSnapshot: PreviousRevisionSnapshot | null;
  schemaVersion: number;
  submittedAt: unknown;
  updatedAt: unknown;
  sentAt: unknown | null;
  lastSubmitAction?: SubmitRequestOutcomeKind;
  // Additive System 2 fixed-result, delivery-choice, notification & complaint fields
  compactAnswers?: CompactAnswersPayload | null;
  fixedResult?: FixedResultSnapshot | null;
  fixedOutdated?: boolean;
  deliveryMethod?: DeliveryMethod;
  websiteAccessGranted?: boolean;
  websiteAccessUpdatedAt?: unknown | null;
  websiteAccessUpdatedBy?: string | null;
  websiteAccessUpdatedByName?: string | null;
  websiteAccessSeenAt?: unknown | null;
  websiteAccessExpiresAt?: unknown | null;
  studentDeliveryPref?: DeliveryMethod;
  complaint?: ComplaintRecord | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}

export function isFixedResultOutdated(req: CounsellingRequestRecord | null | undefined): boolean {
  if (!req || !req.fixedResult) return false;
  return Boolean(req.fixedOutdated) || req.fixedResult.builtFromRevision !== req.revisionNumber;
}

export function isWebsiteAccessExpired(
  req: CounsellingRequestRecord | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!req?.websiteAccessExpiresAt) return false;
  const expiresMs = getRequestTimestampMs(req.websiteAccessExpiresAt);
  return expiresMs > 0 && expiresMs <= nowMs;
}

export function hasAnyWebsiteAccessRecord(
  req: CounsellingRequestRecord | null | undefined
): boolean {
  if (!req) return false;
  return Boolean(
    req.websiteAccessGranted &&
      req.deliveryMethod === 'website' &&
      req.fixedResult &&
      !isFixedResultOutdated(req)
  );
}

export function hasActiveWebsiteAccess(req: CounsellingRequestRecord | null | undefined): boolean {
  return hasAnyWebsiteAccessRecord(req) && !isWebsiteAccessExpired(req);
}

export function isWebsiteAccessPausedForResubmit(
  req: CounsellingRequestRecord | null | undefined
): boolean {
  if (!req || !req.fixedResult) return false;
  if (hasAnyWebsiteAccessRecord(req)) return false;
  if (req.deliveryMethod === 'email') return false;
  return Boolean(
    req.resubmitState === 'requested' ||
      req.resubmitState === 'allowed' ||
      req.resubmitOutcome === 'declined' ||
      req.resubmitOutcome === 'revoked' ||
      isFixedResultOutdated(req)
  );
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

function normalizeModeAForCompare(raw?: Partial<ModeAAnswers> | null): ModeAAnswers {
  return {
    ...EMPTY_MODE_A,
    ...(raw ?? {}),
  };
}

function normalizeModeBForCompare(raw?: Partial<ModeBAnswers> | null): ModeBAnswers {
  return {
    ...EMPTY_MODE_B,
    ...(raw ?? {}),
    ratings: {
      ...EMPTY_MODE_B.ratings,
      ...(raw?.ratings ?? {}),
    },
  };
}

function stableStringifyValue(value: unknown): string {
  if (value === undefined || value === null) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringifyValue(v)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringifyValue(v)}`).join(',')}}`;
}

/**
 * Canonical answer equality rule shared across mode cards, quiz end screen,
 * and transactional Firestore writes. Identical answers mean "no staged changes";
 * even a single differing answer counts as a staged update.
 */
export function areSubmissionAnswersEqual(
  active: {
    studentName: string;
    counsellingCode?: string;
    modeA: ModeAAnswers;
    modeB: ModeBAnswers;
    customOrderIds: number[] | null;
  },
  candidate: {
    studentName: string;
    counsellingCode?: string;
    modeA: ModeAAnswers;
    modeB: ModeBAnswers;
    customOrderIds: number[] | null;
  }
): boolean {
  const normNameA = (active.studentName ?? '').trim().slice(0, 120);
  const normNameB = (candidate.studentName ?? '').trim().slice(0, 120);
  if (normNameA !== normNameB) return false;

  const normOrderA = active.customOrderIds && active.customOrderIds.length > 0 ? active.customOrderIds.slice(0, 13) : null;
  const normOrderB = candidate.customOrderIds && candidate.customOrderIds.length > 0 ? candidate.customOrderIds.slice(0, 13) : null;
  if (stableStringifyValue(normOrderA) !== stableStringifyValue(normOrderB)) return false;

  if (
    stableStringifyValue(sanitizeForFirestore(normalizeModeAForCompare(active.modeA))) !==
    stableStringifyValue(sanitizeForFirestore(normalizeModeAForCompare(candidate.modeA)))
  ) {
    return false;
  }

  if (
    stableStringifyValue(sanitizeForFirestore(normalizeModeBForCompare(active.modeB))) !==
    stableStringifyValue(sanitizeForFirestore(normalizeModeBForCompare(candidate.modeB)))
  ) {
    return false;
  }

  return true;
}

function parsePendingResubmitSnapshot(raw: unknown): PendingResubmitSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.modeA || !obj.modeB || typeof obj.modeA !== 'object' || typeof obj.modeB !== 'object') {
    return null;
  }
  return {
    studentName: String(obj.studentName ?? ''),
    counsellingCode: String(obj.counsellingCode ?? ''),
    modeA: normalizeModeAForCompare(obj.modeA as Partial<ModeAAnswers>),
    modeB: normalizeModeBForCompare(obj.modeB as Partial<ModeBAnswers>),
    customOrderIds: sanitizeOrderList(obj.customOrderIds),
    stagedAt: obj.stagedAt ?? null,
  };
}

function parsePreviousRevisionSnapshot(raw: unknown): PreviousRevisionSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.modeA || !obj.modeB || typeof obj.modeA !== 'object' || typeof obj.modeB !== 'object') {
    return null;
  }
  const rev = typeof obj.revisionNumber === 'number' ? Math.max(1, Math.floor(obj.revisionNumber)) : 1;
  return {
    revisionNumber: rev,
    studentName: String(obj.studentName ?? ''),
    counsellingCode: String(obj.counsellingCode ?? ''),
    modeA: normalizeModeAForCompare(obj.modeA as Partial<ModeAAnswers>),
    modeB: normalizeModeBForCompare(obj.modeB as Partial<ModeBAnswers>),
    customOrderIds: sanitizeOrderList(obj.customOrderIds),
    archivedAt: obj.archivedAt ?? null,
  };
}

function parseDeliveryMethod(raw: unknown): DeliveryMethod {
  return raw === 'email' || raw === 'website' ? raw : 'none';
}

function parseCompactAnswersField(raw: unknown): CompactAnswersPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.c)) return null;
  return {
    v: typeof obj.v === 'number' && Number.isInteger(obj.v) ? obj.v : 0,
    c: obj.c.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 40),
    m: typeof obj.m === 'number' && Number.isFinite(obj.m) ? obj.m : null,
    em: typeof obj.em === 'number' && Number.isFinite(obj.em) ? obj.em : null,
    p: Array.isArray(obj.p)
      ? obj.p.filter((x): x is number => typeof x === 'number' && Number.isInteger(x)).slice(0, 3)
      : [],
    pr: Array.isArray(obj.pr)
      ? obj.pr.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 3)
      : [],
    sec: Array.isArray(obj.sec)
      ? obj.sec.filter((x): x is number => typeof x === 'number' && Number.isInteger(x)).slice(0, 3)
      : [],
    r: Array.isArray(obj.r)
      ? obj.r.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 8)
      : [],
    sr: Array.isArray(obj.sr)
      ? obj.sr.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)).slice(0, 5)
      : [],
  };
}

function parseFixedResultField(raw: unknown): FixedResultSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.orderIds) || !Array.isArray(obj.chanceCodes)) return null;
  const mode: DeciderMode = obj.mode === 'before_exam' ? 'before_exam' : 'after_exam';
  return {
    v: typeof obj.v === 'number' && Number.isInteger(obj.v) ? obj.v : 1,
    mode,
    orderIds: obj.orderIds
      .filter((x): x is number => typeof x === 'number' && Number.isInteger(x))
      .slice(0, 13),
    chanceCodes: obj.chanceCodes
      .filter((x): x is number => typeof x === 'number' && Number.isInteger(x))
      .slice(0, 13),
    ineligibleMaths: Boolean(obj.ineligibleMaths),
    marks: typeof obj.marks === 'number' && Number.isFinite(obj.marks) ? obj.marks : null,
    expectedMarks:
      typeof obj.expectedMarks === 'number' && Number.isFinite(obj.expectedMarks)
        ? obj.expectedMarks
        : null,
    categoryCode:
      typeof obj.categoryCode === 'number' && Number.isInteger(obj.categoryCode)
        ? obj.categoryCode
        : 0,
    answersVersion:
      typeof obj.answersVersion === 'number' && Number.isInteger(obj.answersVersion)
        ? obj.answersVersion
        : COMPACT_ANSWERS_SCHEMA_VERSION,
    builtFromRevision:
      typeof obj.builtFromRevision === 'number' && Number.isInteger(obj.builtFromRevision)
        ? obj.builtFromRevision
        : 1,
    counsellingCode: typeof obj.counsellingCode === 'string' ? obj.counsellingCode : '',
    studentName: typeof obj.studentName === 'string' ? obj.studentName : '',
    lockedAt: obj.lockedAt ?? null,
    lockedByUid: typeof obj.lockedByUid === 'string' ? obj.lockedByUid : '',
    lockedByName: typeof obj.lockedByName === 'string' ? obj.lockedByName : 'Admin',
  };
}

function parseComplaintField(raw: unknown): ComplaintRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.text !== 'string' || !obj.text.trim()) return null;
  return {
    text: obj.text.slice(0, 200),
    status: obj.status === 'resolved' ? 'resolved' : 'open',
    createdAt: obj.createdAt ?? null,
    resolvedAt: obj.resolvedAt ?? null,
    resolvedBy: typeof obj.resolvedBy === 'string' ? obj.resolvedBy : null,
  };
}

function parseCustomPdfNoticeField(raw: unknown): CustomPdfNotice | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CustomPdfNotice>;
  return sanitizeCustomPdfNotice(obj);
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
  const resubmitOutcome: CounsellingResubmitOutcome =
    raw.resubmitOutcome === 'allowed' ||
    raw.resubmitOutcome === 'applied' ||
    raw.resubmitOutcome === 'declined' ||
    raw.resubmitOutcome === 'revoked'
      ? raw.resubmitOutcome
      : 'none';
  const rawSchema =
    typeof raw.schemaVersion === 'number' && Number.isFinite(raw.schemaVersion)
      ? Math.max(1, Math.floor(raw.schemaVersion))
      : 1;
  const fixedResult = parseFixedResultField(raw.fixedResult);
  const effectiveRev = Math.max(1, rawRev);
  return {
    requestId: String(raw.requestId ?? docId),
    userId: String(raw.userId ?? ''),
    studentName: String(raw.studentName ?? ''),
    studentEmail: String(raw.studentEmail ?? ''),
    mode,
    counsellingCode: String(raw.counsellingCode ?? ''),
    status,
    revisionNumber: effectiveRev,
    modeA: normalizeModeAForCompare(raw.modeA as Partial<ModeAAnswers> | undefined),
    modeB: normalizeModeBForCompare(raw.modeB as Partial<ModeBAnswers> | undefined),
    customOrderIds: sanitizeOrderList(raw.customOrderIds),
    adminCustomOrderIds: sanitizeOrderList(raw.adminCustomOrderIds),
    resubmitState,
    resubmitRequestedAt: raw.resubmitRequestedAt ?? null,
    resubmitAllowedAt: raw.resubmitAllowedAt ?? null,
    resubmitOutcome,
    resubmitOutcomeAt: raw.resubmitOutcomeAt ?? null,
    pendingResubmitData: parsePendingResubmitSnapshot(raw.pendingResubmitData),
    previousRevisionSnapshot: parsePreviousRevisionSnapshot(raw.previousRevisionSnapshot),
    schemaVersion: rawSchema,
    submittedAt: raw.submittedAt ?? null,
    updatedAt: raw.updatedAt ?? null,
    sentAt: raw.sentAt ?? null,
    compactAnswers: parseCompactAnswersField(raw.compactAnswers),
    fixedResult,
    fixedOutdated: Boolean(raw.fixedOutdated) || (fixedResult ? fixedResult.builtFromRevision !== effectiveRev : false),
    deliveryMethod: parseDeliveryMethod(raw.deliveryMethod),
    websiteAccessGranted: Boolean(raw.websiteAccessGranted),
    websiteAccessUpdatedAt: raw.websiteAccessUpdatedAt ?? null,
    websiteAccessUpdatedBy: typeof raw.websiteAccessUpdatedBy === 'string' ? raw.websiteAccessUpdatedBy : null,
    websiteAccessUpdatedByName: typeof raw.websiteAccessUpdatedByName === 'string' ? raw.websiteAccessUpdatedByName : null,
    websiteAccessSeenAt: raw.websiteAccessSeenAt ?? null,
    websiteAccessExpiresAt: raw.websiteAccessExpiresAt ?? null,
    studentDeliveryPref: parseDeliveryMethod(raw.studentDeliveryPref),
    complaint: parseComplaintField(raw.complaint),
    customPdfNotice: parseCustomPdfNoticeField(raw.customPdfNotice),
    includeVerifiedStamp: Boolean(raw.includeVerifiedStamp),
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
  if (!userId) return null;
  const requestId = getCounsellingRequestDocId(userId, mode);
  const path = `counsellingRequests/${requestId}`;
  try {
    const snap = await getDoc(doc(db, 'counsellingRequests', requestId));
    if (!snap.exists()) return null;
    return parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      console.warn(`Firestore offline while reading ${path}; returning null.`);
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

function extractModeBaseInfo(
  raw: Record<string, unknown> | null,
  mode: DeciderMode
): {
  baseCode?: string;
  seqNumber?: number;
  editCount: number;
  latestCode?: string;
} {
  if (!raw) return { editCount: 0 };
  if (mode === 'before_exam') {
    const baseCode = typeof raw.beforeExamBaseCode === 'string' ? raw.beforeExamBaseCode : undefined;
    const seqNumber = typeof raw.beforeExamNumber === 'number' ? raw.beforeExamNumber : undefined;
    const editCount = typeof raw.beforeExamEditCount === 'number' ? raw.beforeExamEditCount : 0;
    const latestCode = typeof raw.beforeExamLatestCode === 'string' ? raw.beforeExamLatestCode : undefined;
    return { baseCode, seqNumber, editCount, latestCode };
  }
  const baseCode = typeof raw.afterExamBaseCode === 'string' ? raw.afterExamBaseCode : undefined;
  const seqNumber = typeof raw.afterExamNumber === 'number' ? raw.afterExamNumber : undefined;
  const editCount = typeof raw.afterExamEditCount === 'number' ? raw.afterExamEditCount : 0;
  const latestCode = typeof raw.afterExamLatestCode === 'string' ? raw.afterExamLatestCode : undefined;
  return { baseCode, seqNumber, editCount, latestCode };
}

function buildOwnerCodeDocPayload(params: {
  userId: string;
  existingCodeRaw: Record<string, unknown> | null;
  mode: DeciderMode;
  baseCode: string;
  seqNumber: number;
  editCount: number;
  latestCode: string;
  legacyCandidate?: string;
}): Record<string, unknown> {
  const { userId, existingCodeRaw, mode, baseCode, seqNumber, editCount, latestCode, legacyCandidate } = params;
  const existingLegacy =
    existingCodeRaw && typeof existingCodeRaw.legacyCode === 'string'
      ? existingCodeRaw.legacyCode
      : undefined;
  const cleanLegacy =
    existingLegacy ||
    (isLegacyHashCode(legacyCandidate) ? legacyCandidate?.trim().slice(0, 40) : undefined);

  const otherMode: DeciderMode = mode === 'before_exam' ? 'after_exam' : 'before_exam';
  const otherInfo = extractModeBaseInfo(existingCodeRaw, otherMode);

  const payload: Record<string, unknown> = {
    userId,
    ...(cleanLegacy ? { legacyCode: cleanLegacy } : {}),
    updatedAt: serverTimestamp(),
  };

  if (otherInfo.baseCode && typeof otherInfo.seqNumber === 'number' && otherInfo.seqNumber >= 1) {
    if (otherMode === 'before_exam') {
      payload.beforeExamBaseCode = otherInfo.baseCode;
      payload.beforeExamNumber = otherInfo.seqNumber;
      payload.beforeExamEditCount = otherInfo.editCount;
      payload.beforeExamLatestCode =
        otherInfo.latestCode ?? formatSequentialCode('before_exam', otherInfo.seqNumber, otherInfo.editCount);
    } else {
      payload.afterExamBaseCode = otherInfo.baseCode;
      payload.afterExamNumber = otherInfo.seqNumber;
      payload.afterExamEditCount = otherInfo.editCount;
      payload.afterExamLatestCode =
        otherInfo.latestCode ?? formatSequentialCode('after_exam', otherInfo.seqNumber, otherInfo.editCount);
    }
  }

  if (mode === 'before_exam') {
    payload.beforeExamBaseCode = baseCode;
    payload.beforeExamNumber = seqNumber;
    payload.beforeExamEditCount = editCount;
    payload.beforeExamLatestCode = latestCode;
  } else {
    payload.afterExamBaseCode = baseCode;
    payload.afterExamNumber = seqNumber;
    payload.afterExamEditCount = editCount;
    payload.afterExamLatestCode = latestCode;
  }

  return payload;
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
  const codeRef = doc(db, 'collegeDeciderCodes', params.userId);
  const counterRef = doc(db, 'collegeDeciderCounters', params.mode);
  const path = `counsellingRequests/${requestId}`;

  const cleanName = (params.studentName.trim() || 'Aspirant').slice(0, 120);
  const cleanEmail = params.studentEmail.trim().slice(0, 254);
  const cleanCode = params.counsellingCode.trim().slice(0, 40);
  const cleanModeA = sanitizeForFirestore(normalizeModeAForCompare(params.modeA));
  const cleanModeB = sanitizeForFirestore(normalizeModeBForCompare(params.modeB));
  const cleanCustomOrder = params.customOrderIds && params.customOrderIds.length > 0
    ? params.customOrderIds.slice(0, 13)
    : null;

  let failedStep = 'commit_transaction';
  try {
    const result = await runTransaction(db, async (tx) => {
      // Read all required documents before any write (Firestore transaction invariant).
      failedStep = 'read_request';
      const snap = await tx.get(ref);
      failedStep = 'read_code';
      const codeSnap = await tx.get(codeRef);
      const existingCodeRaw = codeSnap.exists()
        ? (codeSnap.data() as Record<string, unknown>)
        : null;
      const modeCodeInfo = extractModeBaseInfo(existingCodeRaw, params.mode);
      const hasModeBase = Boolean(
        modeCodeInfo.baseCode &&
          typeof modeCodeInfo.seqNumber === 'number' &&
          modeCodeInfo.seqNumber >= 1
      );

      // Only read the counter upfront when this is a first-time request lacking a permanent base code.
      failedStep = 'read_counter';
      const counterSnap = !snap.exists() && !hasModeBase ? await tx.get(counterRef) : null;

      if (!snap.exists()) {
        let effectiveCode = cleanCode;
        if (hasModeBase) {
          effectiveCode =
            modeCodeInfo.latestCode ??
            formatSequentialCode(params.mode, modeCodeInfo.seqNumber!, modeCodeInfo.editCount);
        } else {
          const prevIssued = counterSnap?.exists()
            ? Number(counterSnap.data()?.lastIssued ?? 0)
            : 0;
          const nextSeq =
            (Number.isFinite(prevIssued) && prevIssued >= 0 ? Math.floor(prevIssued) : 0) + 1;
          const newBaseCode = formatSequentialCode(params.mode, nextSeq, 0);
          effectiveCode = newBaseCode;

          failedStep = 'write_counter';
          tx.set(counterRef, {
            mode: params.mode,
            lastIssued: nextSeq,
            updatedAt: serverTimestamp(),
          });
          failedStep = 'write_code';
          tx.set(
            codeRef,
            buildOwnerCodeDocPayload({
              userId: params.userId,
              existingCodeRaw,
              mode: params.mode,
              baseCode: newBaseCode,
              seqNumber: nextSeq,
              editCount: 0,
              latestCode: newBaseCode,
              legacyCandidate: cleanCode,
            })
          );
        }

        const compactPayload = encodeCompactAnswers({
          mode: params.mode,
          modeA: cleanModeA,
          modeB: cleanModeB,
        });
        const docData = {
          requestId,
          userId: params.userId,
          studentName: cleanName,
          studentEmail: cleanEmail,
          mode: params.mode,
          counsellingCode: effectiveCode,
          status: 'pending' as CounsellingRequestStatus,
          revisionNumber: 1,
          modeA: cleanModeA,
          modeB: cleanModeB,
          compactAnswers: compactPayload,
          customOrderIds: cleanCustomOrder,
          adminCustomOrderIds: null,
          resubmitState: 'none' as CounsellingResubmitState,
          resubmitRequestedAt: null,
          resubmitAllowedAt: null,
          resubmitOutcome: 'none' as CounsellingResubmitOutcome,
          resubmitOutcomeAt: null,
          pendingResubmitData: null,
          previousRevisionSnapshot: null,
          schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          sentAt: null,
        };
        failedStep = 'write_request';
        tx.set(ref, docData);
        failedStep = 'commit_transaction';
        return {
          ...docData,
          submittedAt: new Date(),
          updatedAt: new Date(),
          lastSubmitAction: 'created' as SubmitRequestOutcomeKind,
        } satisfies CounsellingRequestRecord;
      }

      // Always decide write behavior from the fresh live record (closes approve/submit race)
      const liveRaw = snap.data() as Record<string, unknown>;
      const existing = parseCounsellingRequestDoc(snap.id, liveRaw);
      const isEqual = areSubmissionAnswersEqual(
        {
          studentName: existing.studentName,
          counsellingCode: existing.counsellingCode,
          modeA: existing.modeA,
          modeB: existing.modeB,
          customOrderIds: existing.customOrderIds,
        },
        {
          studentName: cleanName,
          counsellingCode: cleanCode,
          modeA: cleanModeA,
          modeB: cleanModeB,
          customOrderIds: cleanCustomOrder,
        }
      );

      // Branch B: Admin already unlocked this record
      if (existing.resubmitState === 'allowed') {
        if (isEqual) {
          // No-op guard: do not bump revision, -ED-N, or re-queue unchanged duplicate data
          failedStep = 'update_request_noop';
          tx.update(ref, {
            resubmitState: 'none',
            resubmitAllowedAt: null,
            resubmitOutcome: 'none',
            resubmitOutcomeAt: null,
            updatedAt: serverTimestamp(),
          });
          failedStep = 'commit_transaction';
          return {
            ...existing,
            resubmitState: 'none' as CounsellingResubmitState,
            resubmitAllowedAt: null,
            resubmitOutcome: 'none' as CounsellingResubmitOutcome,
            resubmitOutcomeAt: null,
            updatedAt: new Date(),
            lastSubmitAction: 'unlock_closed_noop' as SubmitRequestOutcomeKind,
          } satisfies CounsellingRequestRecord;
        }

        // Atomically bump -ED-N inside the same transaction when this user has a sequential base code.
        // Legacy users without a mode base code keep their existing counsellingCode unchanged.
        let effectiveCode = existing.counsellingCode;
        if (hasModeBase) {
          const nextEditCount = modeCodeInfo.editCount + 1;
          const nextLatest = formatSequentialCode(
            params.mode,
            modeCodeInfo.seqNumber!,
            nextEditCount
          );
          effectiveCode = nextLatest;
          failedStep = 'update_code_revision';
          tx.set(
            codeRef,
            buildOwnerCodeDocPayload({
              userId: params.userId,
              existingCodeRaw,
              mode: params.mode,
              baseCode: modeCodeInfo.baseCode!,
              seqNumber: modeCodeInfo.seqNumber!,
              editCount: nextEditCount,
              latestCode: nextLatest,
              legacyCandidate: existing.counsellingCode,
            })
          );
        }

        const nextRev = Math.min(1000, existing.revisionNumber + 1);
        const priorSnapshot = {
          revisionNumber: existing.revisionNumber,
          studentName: liveRaw.studentName ?? existing.studentName,
          counsellingCode: liveRaw.counsellingCode ?? existing.counsellingCode,
          modeA: liveRaw.modeA,
          modeB: liveRaw.modeB,
          customOrderIds: liveRaw.customOrderIds ?? null,
          archivedAt: serverTimestamp(),
        };
        const nextCompact = encodeCompactAnswers({
          mode: params.mode,
          modeA: cleanModeA,
          modeB: cleanModeB,
        });
        const hadFixed = Boolean(existing.fixedResult);
        const pauseWebsite = Boolean(existing.websiteAccessGranted || existing.deliveryMethod === 'website');
        failedStep = 'update_request_direct';
        tx.update(ref, {
          studentName: cleanName,
          studentEmail: cleanEmail,
          counsellingCode: effectiveCode,
          status: 'pending',
          revisionNumber: nextRev,
          modeA: cleanModeA,
          modeB: cleanModeB,
          compactAnswers: nextCompact,
          customOrderIds: cleanCustomOrder,
          adminCustomOrderIds: null,
          resubmitState: 'none',
          resubmitRequestedAt: null,
          resubmitAllowedAt: null,
          resubmitOutcome: 'none',
          resubmitOutcomeAt: null,
          pendingResubmitData: null,
          previousRevisionSnapshot: priorSnapshot,
          schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
          ...(hadFixed ? { fixedOutdated: true } : {}),
          ...(pauseWebsite
            ? {
                websiteAccessGranted: false,
                ...(existing.deliveryMethod === 'website' ? { deliveryMethod: 'none' } : {}),
              }
            : {}),
          updatedAt: serverTimestamp(),
          sentAt: null,
        });
        failedStep = 'commit_transaction';
        return {
          ...existing,
          studentName: cleanName,
          studentEmail: cleanEmail,
          counsellingCode: effectiveCode,
          status: 'pending' as CounsellingRequestStatus,
          revisionNumber: nextRev,
          modeA: cleanModeA,
          modeB: cleanModeB,
          compactAnswers: nextCompact,
          customOrderIds: cleanCustomOrder,
          adminCustomOrderIds: null,
          resubmitState: 'none' as CounsellingResubmitState,
          resubmitRequestedAt: null,
          resubmitAllowedAt: null,
          resubmitOutcome: 'none' as CounsellingResubmitOutcome,
          resubmitOutcomeAt: null,
          pendingResubmitData: null,
          ...(hadFixed ? { fixedOutdated: true } : {}),
          ...(pauseWebsite
            ? {
                websiteAccessGranted: false,
                ...(existing.deliveryMethod === 'website' ? { deliveryMethod: 'none' as DeliveryMethod } : {}),
              }
            : {}),
          previousRevisionSnapshot: {
            revisionNumber: existing.revisionNumber,
            studentName: existing.studentName,
            counsellingCode: existing.counsellingCode,
            modeA: existing.modeA,
            modeB: existing.modeB,
            customOrderIds: existing.customOrderIds,
            archivedAt: new Date(),
          },
          schemaVersion: CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
          updatedAt: new Date(),
          sentAt: null,
          lastSubmitAction: 'direct_updated' as SubmitRequestOutcomeKind,
        } satisfies CounsellingRequestRecord;
      }

      // Branch A: Non-blocking resubmit request or staged update (previous active data & -ED-N stay frozen,
      // while website PDF access for this mode is immediately paused until admin reviews and re-grants)
      const pauseWebsiteForBranchA = Boolean(
        existing.websiteAccessGranted || existing.deliveryMethod === 'website'
      );
      if (isEqual) {
        failedStep = 'update_request_requested';
        tx.update(ref, {
          resubmitState: 'requested',
          resubmitRequestedAt: serverTimestamp(),
          pendingResubmitData: null,
          resubmitOutcome: 'none',
          resubmitOutcomeAt: null,
          ...(pauseWebsiteForBranchA
            ? {
                websiteAccessGranted: false,
                ...(existing.deliveryMethod === 'website' ? { deliveryMethod: 'none' } : {}),
              }
            : {}),
          updatedAt: serverTimestamp(),
        });
        failedStep = 'commit_transaction';
        return {
          ...existing,
          resubmitState: 'requested' as CounsellingResubmitState,
          resubmitRequestedAt: new Date(),
          pendingResubmitData: null,
          resubmitOutcome: 'none' as CounsellingResubmitOutcome,
          resubmitOutcomeAt: null,
          ...(pauseWebsiteForBranchA
            ? {
                websiteAccessGranted: false,
                ...(existing.deliveryMethod === 'website'
                  ? { deliveryMethod: 'none' as DeliveryMethod }
                  : {}),
              }
            : {}),
          updatedAt: new Date(),
          lastSubmitAction: 'requested_plain' as SubmitRequestOutcomeKind,
        } satisfies CounsellingRequestRecord;
      }

      const stagedPayload = {
        studentName: cleanName,
        counsellingCode: existing.counsellingCode || cleanCode,
        modeA: cleanModeA,
        modeB: cleanModeB,
        customOrderIds: cleanCustomOrder,
        stagedAt: serverTimestamp(),
      };
      failedStep = 'update_request_staged';
      tx.update(ref, {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: stagedPayload,
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        ...(pauseWebsiteForBranchA
          ? {
              websiteAccessGranted: false,
              ...(existing.deliveryMethod === 'website' ? { deliveryMethod: 'none' } : {}),
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
      failedStep = 'commit_transaction';
      return {
        ...existing,
        resubmitState: 'requested' as CounsellingResubmitState,
        resubmitRequestedAt: new Date(),
        pendingResubmitData: {
          studentName: cleanName,
          counsellingCode: existing.counsellingCode || cleanCode,
          modeA: cleanModeA,
          modeB: cleanModeB,
          customOrderIds: cleanCustomOrder,
          stagedAt: new Date(),
        },
        resubmitOutcome: 'none' as CounsellingResubmitOutcome,
        resubmitOutcomeAt: null,
        ...(pauseWebsiteForBranchA
          ? {
              websiteAccessGranted: false,
              ...(existing.deliveryMethod === 'website'
                ? { deliveryMethod: 'none' as DeliveryMethod }
                : {}),
            }
          : {}),
        updatedAt: new Date(),
        lastSubmitAction: 'staged_update' as SubmitRequestOutcomeKind,
      } satisfies CounsellingRequestRecord;
    });
    return result;
  } catch (err) {
    if (err instanceof ResubmitGateError) throw err;
    console.error('[CollegeDecider] submitCounsellingRequest failed', {
      step: failedStep,
      mode: params.mode,
      path,
      code: (err as { code?: string })?.code ?? 'unknown',
      message: err instanceof Error ? err.message : String(err),
    });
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
      if (existing.resubmitState === 'requested' || existing.resubmitState === 'allowed') {
        return existing;
      }
      const pauseWebsite = Boolean(
        existing.websiteAccessGranted || existing.deliveryMethod === 'website'
      );
      tx.update(ref, {
        resubmitState: 'requested',
        resubmitRequestedAt: serverTimestamp(),
        pendingResubmitData: null,
        resubmitOutcome: 'none',
        resubmitOutcomeAt: null,
        ...(pauseWebsite
          ? {
              websiteAccessGranted: false,
              ...(existing.deliveryMethod === 'website' ? { deliveryMethod: 'none' } : {}),
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        resubmitState: 'requested' as CounsellingResubmitState,
        resubmitRequestedAt: new Date(),
        pendingResubmitData: null,
        resubmitOutcome: 'none' as CounsellingResubmitOutcome,
        resubmitOutcomeAt: null,
        ...(pauseWebsite
          ? {
              websiteAccessGranted: false,
              ...(existing.deliveryMethod === 'website'
                ? { deliveryMethod: 'none' as DeliveryMethod }
                : {}),
            }
          : {}),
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
  adminAction?: 'allow' | 'decline' | 'revoke';
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  const action =
    params.adminAction ?? (params.nextState === 'allowed' ? 'allow' : 'decline');

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('This counselling request no longer exists.');
      }
      const liveRaw = snap.data() as Record<string, unknown>;
      const live = parseCounsellingRequestDoc(snap.id, liveRaw);
      if (live.revisionNumber !== params.expectedRevision) {
        throw new StaleRevisionError(params.expectedRevision, live.revisionNumber, live);
      }

      if (action === 'allow') {
        // Atomic promotion when student already staged updated answers (zero retake needed!)
        if (live.pendingResubmitData) {
          // Read the student's code doc before writing so -ED-N bumps atomically with revisionNumber.
          const codeRef = doc(db, 'collegeDeciderCodes', live.userId);
          const codeSnap = await tx.get(codeRef);
          const codeRaw = codeSnap.exists()
            ? (codeSnap.data() as Record<string, unknown>)
            : null;
          const modeCodeInfo = extractModeBaseInfo(codeRaw, live.mode);
          const hasModeBase = Boolean(
            modeCodeInfo.baseCode &&
              typeof modeCodeInfo.seqNumber === 'number' &&
              modeCodeInfo.seqNumber >= 1
          );

          let nextCounsellingCode = live.counsellingCode;
          if (hasModeBase) {
            const nextEditCount = modeCodeInfo.editCount + 1;
            const nextLatestCode = formatSequentialCode(
              live.mode,
              modeCodeInfo.seqNumber!,
              nextEditCount
            );
            nextCounsellingCode = nextLatestCode;
            if (live.mode === 'before_exam') {
              tx.update(codeRef, {
                beforeExamEditCount: nextEditCount,
                beforeExamLatestCode: nextLatestCode,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.update(codeRef, {
                afterExamEditCount: nextEditCount,
                afterExamLatestCode: nextLatestCode,
                updatedAt: serverTimestamp(),
              });
            }
          }

          const staged = live.pendingResubmitData;
          const nextRev = Math.min(1000, live.revisionNumber + 1);
          const priorSnapshot = {
            revisionNumber: live.revisionNumber,
            studentName: liveRaw.studentName ?? live.studentName,
            counsellingCode: liveRaw.counsellingCode ?? live.counsellingCode,
            modeA: liveRaw.modeA,
            modeB: liveRaw.modeB,
            customOrderIds: liveRaw.customOrderIds ?? null,
            archivedAt: serverTimestamp(),
          };
          const cleanModeA = sanitizeForFirestore(normalizeModeAForCompare(staged.modeA));
          const cleanModeB = sanitizeForFirestore(normalizeModeBForCompare(staged.modeB));
          const cleanOrder =
            staged.customOrderIds && staged.customOrderIds.length > 0
              ? staged.customOrderIds.slice(0, 13)
              : null;
          const nextCompact = encodeCompactAnswers({
            mode: live.mode,
            modeA: cleanModeA,
            modeB: cleanModeB,
          });
          const hadFixed = Boolean(live.fixedResult);
          const pauseWebsite = Boolean(live.websiteAccessGranted || live.deliveryMethod === 'website');
          const nextStatus: CounsellingRequestStatus =
            live.status === 'in_review' ? 'in_review' : 'pending';
          tx.update(ref, {
            studentName: staged.studentName.slice(0, 120),
            counsellingCode: nextCounsellingCode.slice(0, 40),
            status: nextStatus,
            revisionNumber: nextRev,
            modeA: cleanModeA,
            modeB: cleanModeB,
            compactAnswers: nextCompact,
            customOrderIds: cleanOrder,
            adminCustomOrderIds: null,
            pendingResubmitData: null,
            previousRevisionSnapshot: priorSnapshot,
            resubmitState: 'none',
            resubmitRequestedAt: null,
            resubmitAllowedAt: null,
            resubmitOutcome: 'applied',
            resubmitOutcomeAt: serverTimestamp(),
            ...(hadFixed ? { fixedOutdated: true } : {}),
            ...(pauseWebsite
              ? {
                  websiteAccessGranted: false,
                  ...(live.deliveryMethod === 'website' ? { deliveryMethod: 'none' } : {}),
                }
              : {}),
            sentAt: null,
            updatedAt: serverTimestamp(),
          });
          return {
            ...live,
            studentName: staged.studentName.slice(0, 120),
            counsellingCode: nextCounsellingCode.slice(0, 40),
            status: nextStatus,
            revisionNumber: nextRev,
            modeA: cleanModeA,
            modeB: cleanModeB,
            compactAnswers: nextCompact,
            customOrderIds: cleanOrder,
            adminCustomOrderIds: null,
            pendingResubmitData: null,
            ...(hadFixed ? { fixedOutdated: true } : {}),
            ...(pauseWebsite
              ? {
                  websiteAccessGranted: false,
                  ...(live.deliveryMethod === 'website' ? { deliveryMethod: 'none' as DeliveryMethod } : {}),
                }
              : {}),
            previousRevisionSnapshot: {
              revisionNumber: live.revisionNumber,
              studentName: live.studentName,
              counsellingCode: live.counsellingCode,
              modeA: live.modeA,
              modeB: live.modeB,
              customOrderIds: live.customOrderIds,
              archivedAt: new Date(),
            },
            resubmitState: 'none' as CounsellingResubmitState,
            resubmitRequestedAt: null,
            resubmitAllowedAt: null,
            resubmitOutcome: 'applied' as CounsellingResubmitOutcome,
            resubmitOutcomeAt: new Date(),
            sentAt: null,
            updatedAt: new Date(),
          };
        }

        // Plain unlock (no staged answers attached)
        tx.update(ref, {
          resubmitState: 'allowed',
          resubmitAllowedAt: serverTimestamp(),
          resubmitOutcome: 'allowed',
          resubmitOutcomeAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          ...live,
          resubmitState: 'allowed' as CounsellingResubmitState,
          resubmitAllowedAt: new Date(),
          resubmitOutcome: 'allowed' as CounsellingResubmitOutcome,
          resubmitOutcomeAt: new Date(),
          updatedAt: new Date(),
        };
      }

      const nextOutcome: CounsellingResubmitOutcome =
        action === 'revoke' || live.resubmitState === 'allowed' ? 'revoked' : 'declined';

      tx.update(ref, {
        resubmitState: 'none',
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        pendingResubmitData: null,
        resubmitOutcome: nextOutcome,
        resubmitOutcomeAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        resubmitState: 'none' as CounsellingResubmitState,
        resubmitRequestedAt: null,
        resubmitAllowedAt: null,
        pendingResubmitData: null,
        resubmitOutcome: nextOutcome,
        resubmitOutcomeAt: new Date(),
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
      if (live.fixedResult && !isFixedResultOutdated(live)) {
        throw new FixedLockConflictError(
          'Preference order is locked by Fixed Settings for this revision. Unlock in Review before editing order.'
        );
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
    if (err instanceof StaleRevisionError || err instanceof FixedLockConflictError) throw err;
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

export interface CodeMismatchAuditRow {
  requestId: string;
  userId: string;
  studentName: string;
  mode: DeciderMode;
  revisionNumber: number;
  reqCode: string;
  prevCode: string | null;
  registryEditCount: number | null;
  registryLatestCode: string | null;
  proposedEditCount: number | null;
  proposedLatestCode: string | null;
  reason: string;
}

/**
 * Pure read-only mismatch detector comparing loaded counsellingRequests against
 * loaded collegeDeciderCodes records. Does NOT perform any Firestore reads or writes.
 */
export function auditCounsellingCodeMismatches(
  requests: CounsellingRequestRecord[],
  codeRecords: DeciderCodeRecord[]
): CodeMismatchAuditRow[] {
  const codeByUid = new Map(codeRecords.map((rec) => [rec.userId, rec]));
  const rows: CodeMismatchAuditRow[] = [];

  for (const req of requests) {
    const codeRec = codeByUid.get(req.userId);
    const isBE = req.mode === 'before_exam';
    const baseNum = isBE ? codeRec?.beforeExamNumber : codeRec?.afterExamNumber;
    const baseCode = isBE ? codeRec?.beforeExamBaseCode : codeRec?.afterExamBaseCode;
    const registryEditCount =
      typeof (isBE ? codeRec?.beforeExamEditCount : codeRec?.afterExamEditCount) === 'number'
        ? (isBE ? codeRec!.beforeExamEditCount! : codeRec!.afterExamEditCount!)
        : null;
    const registryLatestCode =
      (isBE ? codeRec?.beforeExamLatestCode : codeRec?.afterExamLatestCode) ?? null;

    const prevCode = req.previousRevisionSnapshot?.counsellingCode ?? null;
    const reasons: string[] = [];

    const appliedOrRevUnchanged =
      Boolean(req.previousRevisionSnapshot) &&
      (req.resubmitOutcome === 'applied' || req.revisionNumber > (req.previousRevisionSnapshot?.revisionNumber ?? 0)) &&
      prevCode !== null &&
      prevCode === req.counsellingCode;

    if (appliedOrRevUnchanged) {
      reasons.push(
        req.resubmitOutcome === 'applied'
          ? 'Applied revision kept previous counsellingCode unchanged'
          : 'Newer revision kept previousRevisionSnapshot counsellingCode unchanged'
      );
    }

    if (registryLatestCode && req.counsellingCode !== registryLatestCode) {
      reasons.push(
        `Request code (${req.counsellingCode || 'EMPTY'}) differs from registry latestCode (${registryLatestCode})`
      );
    }

    const expectedMinEdits = Math.max(0, req.revisionNumber - 1);
    if (registryEditCount !== null && registryEditCount < expectedMinEdits) {
      reasons.push(
        `Registry editCount (${registryEditCount}) trails revisionNumber - 1 (${expectedMinEdits})`
      );
    }

    if (reasons.length === 0) continue;

    const hasBase = Boolean(baseCode && typeof baseNum === 'number' && baseNum >= 1);
    const proposedEditCount = hasBase
      ? Math.max(registryEditCount ?? 0, expectedMinEdits)
      : null;
    const proposedLatestCode =
      hasBase && proposedEditCount !== null
        ? formatSequentialCode(req.mode, baseNum!, proposedEditCount)
        : null;

    rows.push({
      requestId: req.requestId,
      userId: req.userId,
      studentName: req.studentName || 'Unnamed Student',
      mode: req.mode,
      revisionNumber: req.revisionNumber,
      reqCode: req.counsellingCode,
      prevCode,
      registryEditCount,
      registryLatestCode,
      proposedEditCount,
      proposedLatestCode,
      reason: reasons.join('; '),
    });
  }

  return rows;
}

/* -------------------------------------------------------------------------- */
/* System 2 Additive Fixed-Result, Delivery, Seen & Complaint Transactions     */
/* -------------------------------------------------------------------------- */

export class FixedLockConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FixedLockConflictError';
  }
}

export async function adminFixRequestSettingsAtomic(params: {
  requestId: string;
  expectedRevision: number;
  adminCustomOrderIds: number[] | null;
  fixedResult: Omit<FixedResultSnapshot, 'lockedAt'>;
  compactAnswers: CompactAnswersPayload;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  const cleanOrder =
    params.adminCustomOrderIds && params.adminCustomOrderIds.length > 0
      ? params.adminCustomOrderIds.slice(0, 13)
      : null;
  const hasNoticeArg = params.customPdfNotice !== undefined;
  const cleanNotice = hasNoticeArg ? sanitizeCustomPdfNotice(params.customPdfNotice) : undefined;
  const hasStampArg = params.includeVerifiedStamp !== undefined;
  const cleanStamp = hasStampArg ? Boolean(params.includeVerifiedStamp) : undefined;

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
      if (
        live.fixedResult &&
        !isFixedResultOutdated(live) &&
        live.fixedResult.builtFromRevision === live.revisionNumber
      ) {
        throw new FixedLockConflictError(
          `Already fixed by ${live.fixedResult.lockedByName} for Revision #${live.revisionNumber}. Refresh or unlock before re-fixing.`
        );
      }
      const nextFixed = {
        ...params.fixedResult,
        builtFromRevision: live.revisionNumber,
        lockedAt: serverTimestamp(),
      };
      tx.update(ref, {
        adminCustomOrderIds: cleanOrder,
        compactAnswers: params.compactAnswers,
        fixedResult: nextFixed,
        fixedOutdated: false,
        ...(hasNoticeArg ? { customPdfNotice: cleanNotice ?? null } : {}),
        ...(hasStampArg ? { includeVerifiedStamp: cleanStamp } : {}),
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        adminCustomOrderIds: cleanOrder,
        compactAnswers: params.compactAnswers,
        fixedResult: { ...nextFixed, lockedAt: new Date() },
        fixedOutdated: false,
        ...(hasNoticeArg ? { customPdfNotice: cleanNotice ?? null } : {}),
        ...(hasStampArg ? { includeVerifiedStamp: cleanStamp } : {}),
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError || err instanceof FixedLockConflictError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminUpdateCustomPdfNoticeAtomic(params: {
  requestId: string;
  expectedRevision: number;
  customPdfNotice: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<CounsellingRequestRecord> {
  const path = `counsellingRequests/${params.requestId}`;
  const ref = doc(db, 'counsellingRequests', params.requestId);
  const cleanNotice = sanitizeCustomPdfNotice(params.customPdfNotice);
  const hasStampArg = params.includeVerifiedStamp !== undefined;
  const cleanStamp = hasStampArg ? Boolean(params.includeVerifiedStamp) : undefined;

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
        customPdfNotice: cleanNotice,
        ...(hasStampArg ? { includeVerifiedStamp: cleanStamp } : {}),
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        customPdfNotice: cleanNotice,
        ...(hasStampArg ? { includeVerifiedStamp: cleanStamp } : {}),
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminUnlockRequestSettingsAtomic(params: {
  requestId: string;
  expectedRevision: number;
  adminUid: string;
  adminName: string;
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
      const nextDelivery: DeliveryMethod =
        live.deliveryMethod === 'website' ? 'none' : (live.deliveryMethod ?? 'none');
      tx.update(ref, {
        fixedResult: null,
        fixedOutdated: false,
        websiteAccessGranted: false,
        deliveryMethod: nextDelivery,
        websiteAccessUpdatedAt: serverTimestamp(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        websiteAccessExpiresAt: null,
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        fixedResult: null,
        fixedOutdated: false,
        websiteAccessGranted: false,
        deliveryMethod: nextDelivery,
        websiteAccessUpdatedAt: new Date(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        websiteAccessExpiresAt: null,
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminSetDeliveryMethodAtomic(params: {
  requestId: string;
  expectedRevision: number;
  method: 'email' | 'website';
  adminUid: string;
  adminName: string;
  expiresAt?: Date | null;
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
      if (params.method === 'website') {
        if (!live.fixedResult || isFixedResultOutdated(live)) {
          throw new FixedLockConflictError(
            'Fix settings for this student (on the current revision) before granting website access.'
          );
        }
      }
      const grantingWebsite = params.method === 'website';
      const normalizedExpiry = grantingWebsite && params.expiresAt instanceof Date ? params.expiresAt : null;
      const wasExpired = isWebsiteAccessExpired(live);
      const shouldClearSeen = grantingWebsite && (!live.websiteAccessGranted || wasExpired);
      tx.update(ref, {
        deliveryMethod: params.method,
        websiteAccessGranted: grantingWebsite,
        websiteAccessExpiresAt: normalizedExpiry ? Timestamp.fromDate(normalizedExpiry) : null,
        websiteAccessUpdatedAt: serverTimestamp(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        // Clear previous seen timestamp when newly granting or re-granting after expiry
        ...(shouldClearSeen ? { websiteAccessSeenAt: null } : {}),
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        deliveryMethod: params.method,
        websiteAccessGranted: grantingWebsite,
        websiteAccessExpiresAt: normalizedExpiry,
        websiteAccessUpdatedAt: new Date(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        ...(shouldClearSeen ? { websiteAccessSeenAt: null } : {}),
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError || err instanceof FixedLockConflictError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminRevokeWebsiteAccessAtomic(params: {
  requestId: string;
  expectedRevision: number;
  adminUid: string;
  adminName: string;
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
      const nextDelivery: DeliveryMethod =
        live.deliveryMethod === 'website' ? 'none' : (live.deliveryMethod ?? 'none');
      tx.update(ref, {
        deliveryMethod: nextDelivery,
        websiteAccessGranted: false,
        websiteAccessExpiresAt: null,
        websiteAccessUpdatedAt: serverTimestamp(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        deliveryMethod: nextDelivery,
        websiteAccessGranted: false,
        websiteAccessExpiresAt: null,
        websiteAccessUpdatedAt: new Date(),
        websiteAccessUpdatedBy: params.adminUid.slice(0, 128),
        websiteAccessUpdatedByName: params.adminName.slice(0, 80),
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    if (err instanceof StaleRevisionError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminResolveComplaintAtomic(params: {
  requestId: string;
  adminName: string;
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
      if (!live.complaint) {
        throw new Error('No complaint found on this request.');
      }
      const nextComplaint: ComplaintRecord = {
        ...live.complaint,
        status: 'resolved',
        resolvedAt: serverTimestamp(),
        resolvedBy: params.adminName.slice(0, 80),
      };
      tx.update(ref, {
        complaint: nextComplaint,
        updatedAt: serverTimestamp(),
      });
      return {
        ...live,
        complaint: {
          ...nextComplaint,
          resolvedAt: new Date(),
        },
        updatedAt: new Date(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function studentSetDeliveryPref(params: {
  userId: string;
  mode: DeciderMode;
  pref: DeliveryMethod;
}): Promise<void> {
  const requestId = getCounsellingRequestDocId(params.userId, params.mode);
  const path = `counsellingRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'counsellingRequests', requestId), {
      studentDeliveryPref: params.pref,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function studentSubmitComplaint(params: {
  userId: string;
  mode: DeciderMode;
  text: string;
}): Promise<ComplaintRecord> {
  const check = validateComplaintText(params.text);
  if (!check.ok) {
    throw new Error(check.error || 'Invalid complaint text.');
  }
  const requestId = getCounsellingRequestDocId(params.userId, params.mode);
  const ref = doc(db, 'counsellingRequests', requestId);
  const path = `counsellingRequests/${requestId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Request record not found.');
      }
      const live = parseCounsellingRequestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (!hasActiveWebsiteAccess(live)) {
        throw new Error('Complaints can only be submitted when website PDF access is active.');
      }
      if (live.complaint?.status === 'open') {
        throw new Error('You already have an open complaint. Wait until the admin resolves it.');
      }
      const record: ComplaintRecord = {
        text: check.trimmed,
        status: 'open',
        createdAt: serverTimestamp(),
        resolvedAt: null,
        resolvedBy: null,
      };
      tx.update(ref, {
        complaint: record,
        updatedAt: serverTimestamp(),
      });
      return {
        ...record,
        createdAt: new Date(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function studentMarkWebsiteAccessSeen(params: {
  userId: string;
  mode: DeciderMode;
}): Promise<void> {
  const requestId = getCounsellingRequestDocId(params.userId, params.mode);
  const path = `counsellingRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'counsellingRequests', requestId), {
      websiteAccessSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-blocking UI acknowledgement; ignore silently if offline
    console.warn('Could not mark website access seen:', path, err);
  }
}


