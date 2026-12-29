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
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { encodeDeciderAnswersCode, decodeDeciderAnswersCode, type CompactDeciderSlotData } from './system3Codec';
import type { DeciderMode, DeciderSessionState, ModeAAnswers, ModeBAnswers, TagKey } from './types';

export interface DeciderRecordDoc {
  userId: string;
  schemaVersion: number;
  name: string;
  email: string;
  createdAt: unknown;
  updatedAt: unknown;
  seen: boolean;
  be?: CompactDeciderSlotData | null;
  ae?: CompactDeciderSlotData | null;
}

export async function loadMyDeciderRecord(uid: string): Promise<DeciderRecordDoc | null> {
  if (!uid) return null;
  const path = `deciderRecords/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'deciderRecords', uid));
    if (!snap.exists()) return null;
    return snap.data() as DeciderRecordDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function saveMyDeciderSlot(params: {
  uid: string;
  email: string;
  session: DeciderSessionState;
}): Promise<void> {
  const { uid, email, session } = params;
  const path = `deciderRecords/${uid}`;
  const mode = session.mode;
  const slotKey: 'be' | 'ae' = mode === 'before_exam' ? 'be' : 'ae';

  const parsedMarks =
    session.modeB.marks.trim() !== '' && Number.isFinite(Number(session.modeB.marks))
      ? Math.max(0, Math.min(240, Number(session.modeB.marks)))
      : null;
  const parsedExpected =
    session.modeA.expectedMarksBeforeExam.trim() !== '' &&
    Number.isFinite(Number(session.modeA.expectedMarksBeforeExam))
      ? Math.max(0, Math.min(240, Number(session.modeA.expectedMarksBeforeExam)))
      : null;

  const slotData: CompactDeciderSlotData = {
    schemaVersion: 1,
    mode,
    answersCode: encodeDeciderAnswersCode(session.modeA),
    variableValues: {
      studentName: session.modeB.studentName.trim().slice(0, 120),
      category: session.modeB.category.trim().slice(0, 32),
      marks: parsedMarks,
      expectedMarks: parsedExpected,
      crlRank: session.modeB.crlRank.trim().slice(0, 32),
      categoryRank: session.modeB.categoryRank.trim().slice(0, 32),
      ratings: session.modeB.ratings,
      notes: session.modeB.notes.trim().slice(0, 600),
      homeState: session.modeA.homeState.trim().slice(0, 80),
    },
    customOrderIds: session.customOrderIds ? session.customOrderIds.slice(0, 13) : null,
    counsellingCode: (session.counsellingCode || '').trim().slice(0, 40),
    reportDate: new Date().toISOString().slice(0, 10),
    updatedAtIso: new Date().toISOString(),
  };

  const docRef = doc(db, 'deciderRecords', uid);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap.exists() ? (snap.data() as DeciderRecordDoc) : null;

      const nextDoc: DeciderRecordDoc = {
        userId: uid,
        schemaVersion: 1,
        name: slotData.variableValues.studentName || existing?.name || 'Aspirant',
        email: email.trim().slice(0, 180),
        createdAt: existing?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
        seen: false, // Student updates reset seen to false
        be: slotKey === 'be' ? slotData : existing?.be ?? null,
        ae: slotKey === 'ae' ? slotData : existing?.ae ?? null,
      };

      tx.set(docRef, nextDoc);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function adminListDeciderRecords(
  pageSize = 25,
  lastSnapshot?: DocumentSnapshot | null
): Promise<{ rows: DeciderRecordDoc[]; lastSnap: DocumentSnapshot | null; hasMore: boolean }> {
  const path = 'deciderRecords';
  try {
    let q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(pageSize + 1));
    if (lastSnapshot) {
      q = query(collection(db, path), orderBy('updatedAt', 'desc'), startAfter(lastSnapshot), limit(pageSize + 1));
    }
    const snap = await getDocs(q);
    const docs = snap.docs;
    const hasMore = docs.length > pageSize;
    const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;
    const rows = pageDocs.map((d) => d.data() as DeciderRecordDoc);
    const lastSnap = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;

    return { rows, lastSnap, hasMore };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return { rows: [], lastSnap: null, hasMore: false };
  }
}

export async function adminSubscribeUnseenDeciderCount(callback: (count: number) => void): Promise<() => void> {
  const { onSnapshot } = await import('firebase/firestore');
  const q = query(collection(db, 'deciderRecords'), where('seen', '==', false), limit(26));
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.size);
    },
    () => {
      callback(0);
    }
  );
}

export async function adminMarkDeciderRecordSeen(uid: string): Promise<void> {
  const path = `deciderRecords/${uid}`;
  try {
    await updateDoc(doc(db, 'deciderRecords', uid), { seen: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminDeleteDeciderRecord(uid: string): Promise<void> {
  const path = `deciderRecords/${uid}`;
  try {
    await deleteDoc(doc(db, 'deciderRecords', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

export function reconstructSessionFromSlot(
  uid: string,
  slot: CompactDeciderSlotData,
  email: string
): DeciderSessionState {
  const decodedModeA = decodeDeciderAnswersCode(slot.answersCode);
  const v = slot.variableValues;

  const modeA: ModeAAnswers = {
    hasClass12Maths: decodedModeA.hasClass12Maths || 'yes',
    primarySubject: decodedModeA.primarySubject || 'skip',
    secondarySubjects: decodedModeA.secondarySubjects || [],
    careerGoal: decodedModeA.careerGoal || 'skip',
    btechBranch: decodedModeA.btechBranch || 'skip',
    btechBranchStrict: decodedModeA.btechBranchStrict || 'skip',
    scienceVsBranchChoice: decodedModeA.scienceVsBranchChoice || '',
    firstPriorityStrength: decodedModeA.firstPriorityStrength || 3,
    instituteImportance: decodedModeA.instituteImportance || 3,
    nearHomeImportance: decodedModeA.nearHomeImportance || 3,
    economicsInterest: decodedModeA.economicsInterest || 'skip',
    cdsPreference: decodedModeA.cdsPreference || 'skip',
    explicitPicks: decodedModeA.explicitPicks || [],
    explicitPickRatings: {},
    explicitPickConditionAccepted: true,
    explicitPickCriteriaAcknowledged: true,
    explicitPickPlacementChoice: '',
    explicitPickSubWarningAck: true,
    degreeTrack: 'all',
    btechFallback: 'skip',
    expectedMarksBeforeExam: v.expectedMarks !== null ? String(v.expectedMarks) : '',
    codingComfort: 'skip',
    campusSetting: 'skip',
    preferredRegion: 'Anywhere',
    homeState: v.homeState || '',
    distancePref: 'skip',
    weatherPref: 'skip',
    nirfImportance: 3,
    campusAgePref: 'skip',
    mattersMore: 'Equal',
  };

  const modeB: ModeBAnswers = {
    studentName: v.studentName || '',
    category: (v.category as ModeBAnswers['category']) || 'General',
    marks: v.marks !== null ? String(v.marks) : '',
    crlRank: v.crlRank || '',
    categoryRank: v.categoryRank || '',
    ratings: v.ratings || { bio: 3, che: 3, phy: 3, mat: 3, env: 3, cs: 3, eng: 3, eco: 3 },
    notes: v.notes || '',
  };

  return {
    mode: slot.mode,
    modeA,
    modeB,
    customOrderIds: slot.customOrderIds,
    customOrderRulesVersion: 1,
    saveToCloudAgreed: true,
    helpfulFeedback: '',
    counsellingCode: slot.counsellingCode,
    beforeExamCode: slot.mode === 'before_exam' ? slot.counsellingCode : undefined,
    afterExamCode: slot.mode === 'after_exam' ? slot.counsellingCode : undefined,
    updatedAtIso: slot.updatedAtIso || new Date().toISOString(),
  };
}
