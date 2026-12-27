import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import type {
  DeciderCodeRecord,
  DeciderMode,
  DeciderModeCounters,
} from './types';

const BE_CODE_PATTERN = /^NSI27-BE-[0-9]{3,}(-ED-[1-9][0-9]*)?$/;
const AE_CODE_PATTERN = /^NSI27-AE-[0-9]{4,}(-ED-[1-9][0-9]*)?$/;

export function isBeforeExamCode(code?: string): boolean {
  return Boolean(code && BE_CODE_PATTERN.test(code.trim()));
}

export function isAfterExamCode(code?: string): boolean {
  return Boolean(code && AE_CODE_PATTERN.test(code.trim()));
}

export function isSequentialCounsellingCode(code?: string): boolean {
  return isBeforeExamCode(code) || isAfterExamCode(code);
}

export function isLegacyHashCode(code?: string): boolean {
  if (!code) return false;
  const trimmed = code.trim();
  return trimmed.startsWith('NSI27-') && !isSequentialCounsellingCode(trimmed);
}

/**
 * Isolated sequential code formatter:
 * - Before-Exam: NSI27-BE-001, NSI27-BE-002, ... (+ -ED-1, -ED-2, ... on edits)
 * - After-Exam:  NSI27-AE-0001, NSI27-AE-0002, ... (+ -ED-1, -ED-2, ... on edits)
 *
 * Completely independent from the preference ranking / scoring engine.
 */
export function formatSequentialCode(
  mode: DeciderMode,
  sequenceNumber: number,
  editCount = 0
): string {
  const safeSeq = Math.max(1, Math.floor(sequenceNumber));
  const safeEdit = Math.max(0, Math.floor(editCount));
  const base =
    mode === 'before_exam'
      ? `NSI27-BE-${String(safeSeq).padStart(3, '0')}`
      : `NSI27-AE-${String(safeSeq).padStart(4, '0')}`;
  return safeEdit > 0 ? `${base}-ED-${safeEdit}` : base;
}

function parseCodeRecord(uid: string, d: Record<string, unknown>): DeciderCodeRecord {
  return {
    userId: String(d.userId ?? uid),
    beforeExamBaseCode:
      typeof d.beforeExamBaseCode === 'string' ? d.beforeExamBaseCode : undefined,
    beforeExamNumber:
      typeof d.beforeExamNumber === 'number' ? d.beforeExamNumber : undefined,
    beforeExamEditCount:
      typeof d.beforeExamEditCount === 'number' ? d.beforeExamEditCount : undefined,
    beforeExamLatestCode:
      typeof d.beforeExamLatestCode === 'string' ? d.beforeExamLatestCode : undefined,
    afterExamBaseCode:
      typeof d.afterExamBaseCode === 'string' ? d.afterExamBaseCode : undefined,
    afterExamNumber:
      typeof d.afterExamNumber === 'number' ? d.afterExamNumber : undefined,
    afterExamEditCount:
      typeof d.afterExamEditCount === 'number' ? d.afterExamEditCount : undefined,
    afterExamLatestCode:
      typeof d.afterExamLatestCode === 'string' ? d.afterExamLatestCode : undefined,
    legacyCode: typeof d.legacyCode === 'string' ? d.legacyCode : undefined,
    updatedAt: d.updatedAt,
  };
}

export async function loadMyDeciderCodeRecord(uid: string): Promise<DeciderCodeRecord | null> {
  if (!uid) return null;
  const path = `collegeDeciderCodes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderCodes', uid));
    if (!snap.exists()) return null;
    return parseCodeRecord(uid, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export interface IssuedCodeResult {
  activeCode: string;
  record: DeciderCodeRecord;
  wasNew: boolean;
  wasRevision: boolean;
}

/**
 * Atomically issues the student's permanent sequential BE or AE base code on first use,
 * OR increments ONLY that mode's -ED-N revision suffix when `isEditRevision` is true.
 * Never consumes a new student number on edits or duplicate previews/downloads.
 */
export async function issueOrAdvanceCounsellingCode(params: {
  uid: string;
  mode: DeciderMode;
  isEditRevision: boolean;
  existingLegacyCode?: string;
}): Promise<IssuedCodeResult> {
  const { uid, mode, isEditRevision, existingLegacyCode } = params;
  const codeRef = doc(db, 'collegeDeciderCodes', uid);
  const counterRef = doc(db, 'collegeDeciderCounters', mode);
  const path = `collegeDeciderCodes/${uid}`;

  try {
    return await runTransaction(db, async (tx) => {
      const codeSnap = await tx.get(codeRef);
      const existingData = codeSnap.exists()
        ? (codeSnap.data() as Record<string, unknown>)
        : null;
      const existingRecord = existingData ? parseCodeRecord(uid, existingData) : null;

      const isBE = mode === 'before_exam';
      const existingBase = isBE
        ? existingRecord?.beforeExamBaseCode
        : existingRecord?.afterExamBaseCode;
      const existingNumber = isBE
        ? existingRecord?.beforeExamNumber
        : existingRecord?.afterExamNumber;
      const existingEditCount = isBE
        ? existingRecord?.beforeExamEditCount ?? 0
        : existingRecord?.afterExamEditCount ?? 0;
      const existingLatest = isBE
        ? existingRecord?.beforeExamLatestCode
        : existingRecord?.afterExamLatestCode;

      const cleanLegacy =
        existingRecord?.legacyCode ||
        (isLegacyHashCode(existingLegacyCode) ? existingLegacyCode?.trim().slice(0, 40) : undefined);

      // Case 1: Student already has a permanent base code for this mode
      if (existingBase && typeof existingNumber === 'number' && existingNumber >= 1) {
        if (!isEditRevision && existingLatest) {
          return {
            activeCode: existingLatest,
            record: existingRecord!,
            wasNew: false,
            wasRevision: false,
          };
        }

        const nextEditCount = isEditRevision ? existingEditCount + 1 : existingEditCount;
        const nextLatest = formatSequentialCode(mode, existingNumber, nextEditCount);

        const nextDocPayload: Record<string, unknown> = {
          userId: uid,
          ...(existingRecord?.beforeExamBaseCode
            ? {
                beforeExamBaseCode: existingRecord.beforeExamBaseCode,
                beforeExamNumber: existingRecord.beforeExamNumber,
                beforeExamEditCount: existingRecord.beforeExamEditCount ?? 0,
                beforeExamLatestCode: existingRecord.beforeExamLatestCode,
              }
            : {}),
          ...(existingRecord?.afterExamBaseCode
            ? {
                afterExamBaseCode: existingRecord.afterExamBaseCode,
                afterExamNumber: existingRecord.afterExamNumber,
                afterExamEditCount: existingRecord.afterExamEditCount ?? 0,
                afterExamLatestCode: existingRecord.afterExamLatestCode,
              }
            : {}),
          ...(cleanLegacy ? { legacyCode: cleanLegacy } : {}),
          updatedAt: serverTimestamp(),
        };

        if (isBE) {
          nextDocPayload.beforeExamBaseCode = existingBase;
          nextDocPayload.beforeExamNumber = existingNumber;
          nextDocPayload.beforeExamEditCount = nextEditCount;
          nextDocPayload.beforeExamLatestCode = nextLatest;
        } else {
          nextDocPayload.afterExamBaseCode = existingBase;
          nextDocPayload.afterExamNumber = existingNumber;
          nextDocPayload.afterExamEditCount = nextEditCount;
          nextDocPayload.afterExamLatestCode = nextLatest;
        }

        tx.set(codeRef, nextDocPayload);

        return {
          activeCode: nextLatest,
          record: parseCodeRecord(uid, nextDocPayload),
          wasNew: false,
          wasRevision: isEditRevision,
        };
      }

      // Case 2: First time this student receives a sequential code for this mode
      const counterSnap = await tx.get(counterRef);
      const prevIssued = counterSnap.exists()
        ? Number(counterSnap.data()?.lastIssued ?? 0)
        : 0;
      const nextSeq = (Number.isFinite(prevIssued) && prevIssued >= 0 ? Math.floor(prevIssued) : 0) + 1;
      const newBaseCode = formatSequentialCode(mode, nextSeq, 0);

      tx.set(counterRef, {
        mode,
        lastIssued: nextSeq,
        updatedAt: serverTimestamp(),
      });

      const nextDocPayload: Record<string, unknown> = {
        userId: uid,
        ...(existingRecord?.beforeExamBaseCode
          ? {
              beforeExamBaseCode: existingRecord.beforeExamBaseCode,
              beforeExamNumber: existingRecord.beforeExamNumber,
              beforeExamEditCount: existingRecord.beforeExamEditCount ?? 0,
              beforeExamLatestCode: existingRecord.beforeExamLatestCode,
            }
          : {}),
        ...(existingRecord?.afterExamBaseCode
          ? {
              afterExamBaseCode: existingRecord.afterExamBaseCode,
              afterExamNumber: existingRecord.afterExamNumber,
              afterExamEditCount: existingRecord.afterExamEditCount ?? 0,
              afterExamLatestCode: existingRecord.afterExamLatestCode,
            }
          : {}),
        ...(cleanLegacy ? { legacyCode: cleanLegacy } : {}),
        updatedAt: serverTimestamp(),
      };

      if (isBE) {
        nextDocPayload.beforeExamBaseCode = newBaseCode;
        nextDocPayload.beforeExamNumber = nextSeq;
        nextDocPayload.beforeExamEditCount = 0;
        nextDocPayload.beforeExamLatestCode = newBaseCode;
      } else {
        nextDocPayload.afterExamBaseCode = newBaseCode;
        nextDocPayload.afterExamNumber = nextSeq;
        nextDocPayload.afterExamEditCount = 0;
        nextDocPayload.afterExamLatestCode = newBaseCode;
      }

      tx.set(codeRef, nextDocPayload);

      return {
        activeCode: newBaseCode,
        record: parseCodeRecord(uid, nextDocPayload),
        wasNew: true,
        wasRevision: false,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function adminLoadDeciderCodeRecords(): Promise<DeciderCodeRecord[]> {
  const path = 'collegeDeciderCodes';
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs.map((docSnap) =>
      parseCodeRecord(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function adminLoadDeciderModeCounters(): Promise<DeciderModeCounters> {
  try {
    const [beSnap, aeSnap] = await Promise.all([
      getDoc(doc(db, 'collegeDeciderCounters', 'before_exam')),
      getDoc(doc(db, 'collegeDeciderCounters', 'after_exam')),
    ]);
    return {
      beforeExamIssued: beSnap.exists() ? Number(beSnap.data()?.lastIssued ?? 0) : 0,
      afterExamIssued: aeSnap.exists() ? Number(aeSnap.data()?.lastIssued ?? 0) : 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'collegeDeciderCounters');
    return { beforeExamIssued: 0, afterExamIssued: 0 };
  }
}
