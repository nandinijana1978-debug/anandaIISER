import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { clearArchiveMemoryCache } from './archiveService';
import { clearWorkflowMemoryCache, getCounsellingRequestDocId } from './workflowService';
import { CURRENT_DECIDER_RULES_VERSION, EMPTY_MODE_A, EMPTY_MODE_B } from './programs';
import type { EditableSettingsPatch } from './settings';
import type {
  DeciderAccessConfig,
  DeciderAccessMode,
  DeciderSessionState,
  DeciderSubmissionRecord,
  DeciderUsageRecord,
  ModeAAnswers,
  PremiumDeciderContent,
  TagKey,
} from './types';

const DRAFT_STORAGE_KEY_PREFIX = 'iatx_college_decider_draft_v2';

export const DEFAULT_ACCESS_CONFIG: DeciderAccessConfig = {
  accessMode: 'subscribers_only',
  allowedUserIds: [],
};

export function canAccessCollegeDecider(params: {
  authReady: boolean;
  profileReady: boolean;
  subscriptionsLoaded: boolean;
  accessLoaded: boolean;
  user: { uid: string; emailVerified: boolean } | null;
  accountStatus: 'active' | 'pending_verification' | 'suspended';
  isSubscriber: boolean;
  isAdmin?: boolean;
  accessConfig: DeciderAccessConfig;
}): boolean {
  const {
    authReady,
    profileReady,
    subscriptionsLoaded,
    accessLoaded,
    user,
    accountStatus,
    isSubscriber,
    isAdmin,
    accessConfig,
  } = params;
  if (!authReady || !accessLoaded) return false;
  if (!user || !user.emailVerified) return false;
  if (!profileReady || !subscriptionsLoaded) return false;
  if (accountStatus === 'suspended') return false;
  if (isAdmin) return true;
  if (accessConfig.accessMode === 'all_verified') return true;
  if (accessConfig.accessMode === 'subscribers_and_selected') {
    return isSubscriber || accessConfig.allowedUserIds.includes(user.uid);
  }
  return isSubscriber;
}

let cachedAccessConfig: DeciderAccessConfig | null = null;

export function clearDeciderMemoryCaches(): void {
  cachedAccessConfig = null;
  clearArchiveMemoryCache();
  clearWorkflowMemoryCache();
}

function getDraftStorageKey(uid: string | null | undefined): string {
  return `${DRAFT_STORAGE_KEY_PREFIX}_${uid || 'guest'}`;
}

export function createInitialSessionState(studentName = ''): DeciderSessionState {
  return {
    mode: 'before_exam',
    modeA: { ...EMPTY_MODE_A },
    modeB: {
      ...EMPTY_MODE_B,
      studentName,
    },
    customOrderIds: null,
    customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
    saveToCloudAgreed: null,
    helpfulFeedback: '',
    updatedAtIso: new Date().toISOString(),
  };
}

function migrateLegacyModeA(raw: Partial<ModeAAnswers> | undefined): ModeAAnswers {
  const merged: ModeAAnswers = { ...EMPTY_MODE_A, ...(raw ?? {}) };

  // Exclude primarySubject from secondarySubjects if previously saved together
  if (Array.isArray(merged.secondarySubjects)) {
    merged.secondarySubjects = merged.secondarySubjects.filter(
      (s) => Boolean(s) && s !== merged.primarySubject
    );
  } else {
    merged.secondarySubjects = [];
  }

  // Migrate Economics interest legacy enums -> want / open / not_interested
  if (
    merged.economicsInterest === 'first_priority' ||
    merged.economicsInterest === 'interested_with_subjects'
  ) {
    merged.economicsInterest = 'want';
  } else if (merged.economicsInterest === 'backup_only') {
    merged.economicsInterest = 'open';
  } else if (merged.economicsInterest === 'no_economics') {
    merged.economicsInterest = 'not_interested';
  }

  // Migrate CDS preference legacy enums -> open_cds / only_pure_bsms
  if (merged.cdsPreference === 'yes_prefer' || merged.cdsPreference === 'open_mix') {
    merged.cdsPreference = 'open_cds';
  } else if (merged.cdsPreference === 'no_pure_science') {
    merged.cdsPreference = 'only_pure_bsms';
  }

  // Migrate B.Tech branch / strictness from legacy btechFallback if unset
  if (!merged.btechBranch) {
    if (merged.btechFallback === 'prefer_bsms_instead' || merged.degreeTrack === 'bs_ms') {
      merged.btechBranch = 'not_interested';
    } else if (merged.btechFallback === 'take_btech_any') {
      merged.btechBranch = 'any';
    }
  } else if (
    merged.btechBranch === 'dse' ||
    merged.btechBranch === 'eecs' ||
    merged.btechBranch === 'chem' ||
    merged.btechBranch === 'any' ||
    merged.degreeTrack === 'all'
  ) {
    merged.btechFallback = '';
  }
  if (!merged.btechBranchStrict && merged.btechFallback === 'only_desired_branch') {
    merged.btechBranchStrict = 'only_this';
  }

  // Migrate legacy distancePref -> nearHomeImportance (I: 1-5) if unset
  if (typeof merged.nearHomeImportance !== 'number') {
    if (merged.distancePref === 'same_state') merged.nearHomeImportance = 5;
    else if (merged.distancePref === 'nearby_state') merged.nearHomeImportance = 3;
    else if (merged.distancePref === 'anywhere') merged.nearHomeImportance = 1;
  }

  // Migrate legacy mattersMore -> G / H / I if unset
  if (merged.mattersMore === 'Institute' && typeof merged.instituteImportance !== 'number') {
    merged.instituteImportance = 4;
  } else if (merged.mattersMore === 'Branch' && typeof merged.firstPriorityStrength !== 'number') {
    merged.firstPriorityStrength = 4;
  } else if (merged.mattersMore === 'Home' && typeof merged.nearHomeImportance !== 'number') {
    merged.nearHomeImportance = 4;
  }

  // Guard against contradictory saved answers
  if (merged.primarySubject === 'eco' && merged.economicsInterest === 'not_interested') {
    merged.economicsInterest = '';
  }
  if (merged.primarySubject === 'eng' && merged.btechBranch === 'not_interested') {
    merged.btechBranch = '';
  }

  return merged;
}

export function loadLocalDeciderDraft(uid: string | null | undefined): DeciderSessionState | null {
  if (!uid) return null;
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeciderSessionState>;
    const base = createInitialSessionState();
    const isCurrentManualOrder =
      parsed.customOrderRulesVersion === CURRENT_DECIDER_RULES_VERSION &&
      Array.isArray(parsed.customOrderIds);

    return {
      ...base,
      ...parsed,
      modeA: migrateLegacyModeA(parsed.modeA),
      modeB: {
        ...base.modeB,
        ...(parsed.modeB ?? {}),
        ratings: { ...base.modeB.ratings, ...(parsed.modeB?.ratings ?? {}) },
      },
      // Keep old answers, but discard manual orders made under old rules
      customOrderIds: isCurrentManualOrder ? parsed.customOrderIds ?? null : null,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
    };
  } catch {
    return null;
  }
}

export function saveLocalDeciderDraft(uid: string | null | undefined, state: DeciderSessionState): void {
  if (!uid) return;
  try {
    const nextState: DeciderSessionState = {
      ...state,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
      updatedAtIso: new Date().toISOString(),
    };
    window.localStorage.setItem(getDraftStorageKey(uid), JSON.stringify(nextState));
  } catch {
    // Ignore localStorage quota / private browsing errors cleanly
  }
}

export function clearLocalDeciderDraft(uid: string | null | undefined): void {
  if (!uid) return;
  try {
    window.localStorage.removeItem(getDraftStorageKey(uid));
  } catch {
    // Ignore storage issues
  }
}

export async function loadDeciderAccessConfig(forceRefresh = false): Promise<DeciderAccessConfig> {
  if (cachedAccessConfig && !forceRefresh) return cachedAccessConfig;
  const path = 'siteConfig/collegeDeciderAccess';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'collegeDeciderAccess'));
    if (snap.exists()) {
      const data = snap.data();
      const rawMode = data.accessMode;
      const accessMode: DeciderAccessMode =
        rawMode === 'subscribers_and_selected' || rawMode === 'all_verified'
          ? rawMode
          : 'subscribers_only';
      const allowedUserIds = Array.isArray(data.allowedUserIds)
        ? data.allowedUserIds.filter((x): x is string => typeof x === 'string').slice(0, 150)
        : [];
      cachedAccessConfig = {
        accessMode,
        allowedUserIds,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
      return cachedAccessConfig;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
  cachedAccessConfig = { ...DEFAULT_ACCESS_CONFIG };
  return cachedAccessConfig;
}

export async function adminSaveDeciderAccessConfig(
  adminUid: string,
  accessMode: DeciderAccessMode,
  allowedUserIds: string[]
): Promise<DeciderAccessConfig> {
  const cleanIds = Array.from(
    new Set(allowedUserIds.map((s) => s.trim()).filter((s) => /^[a-zA-Z0-9_-]{1,128}$/.test(s)))
  ).slice(0, 150);
  const path = 'siteConfig/collegeDeciderAccess';
  try {
    await setDoc(doc(db, 'siteConfig', 'collegeDeciderAccess'), {
      accessMode,
      allowedUserIds: cleanIds,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    cachedAccessConfig = {
      accessMode,
      allowedUserIds: cleanIds,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
    return cachedAccessConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

function parsePremiumDeciderContent(data: Record<string, unknown>): PremiumDeciderContent {
  return {
    version: typeof data.version === 'number' ? data.version : 1,
    verified2027: Boolean(data.verified2027),
    unverifiedBannerText: String(
      data.unverifiedBannerText ??
        'Generally, counselling rules, fees and dates can change from year to year. For more information, check the 2027 counselling details here: https://iiseradmission.in'
    ),
    tagMatrix: (data.tagMatrix as PremiumDeciderContent['tagMatrix']) ?? {},
    programCards: (data.programCards as PremiumDeciderContent['programCards']) ?? {},
    counselling: (data.counselling as PremiumDeciderContent['counselling']) ?? {
      floatGuide: '',
      freezeGuide: '',
      rejectGuide: '',
      withdrawGuide: '',
      seatAcceptanceFeeNote: '',
      documentChecklist: [],
      deadlines: [],
      roundTips: [],
    },
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    updatedAt: data.updatedAt,
  };
}

export function subscribePremiumDeciderContent(
  onData: (content: PremiumDeciderContent | null, meta: { exists: boolean; fromCache: boolean }) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'collegeDeciderContent/main';
  return onSnapshot(
    doc(db, 'collegeDeciderContent', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(null, { exists: false, fromCache: snap.metadata.fromCache });
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onData(parsePremiumDeciderContent(data), {
        exists: true,
        fromCache: snap.metadata.fromCache,
      });
    },
    (err) => {
      console.error(`Firestore Error (${OperationType.GET} ${path}):`, err);
      onError?.(err);
    }
  );
}

export async function loadPremiumDeciderContent(_forceRefresh = false): Promise<PremiumDeciderContent | null> {
  const path = 'collegeDeciderContent/main';
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderContent', 'main'));
    if (!snap.exists()) return null;
    return parsePremiumDeciderContent(snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function adminSavePremiumDeciderContent(
  adminUid: string,
  content: PremiumDeciderContent
): Promise<PremiumDeciderContent> {
  const path = 'collegeDeciderContent/main';
  const cleanCounselling = Object.fromEntries(
    Object.entries(content.counselling).filter(([, val]) => val !== undefined)
  ) as PremiumDeciderContent['counselling'];
  try {
    await setDoc(doc(db, 'collegeDeciderContent', 'main'), {
      version: content.version || 1,
      verified2027: Boolean(content.verified2027),
      unverifiedBannerText: content.unverifiedBannerText.trim().slice(0, 300),
      tagMatrix: content.tagMatrix,
      programCards: content.programCards,
      counselling: cleanCounselling,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    return {
      ...content,
      counselling: cleanCounselling,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

const EDITABLE_SETTING_KEYS: (keyof EditableSettingsPatch)[] = [
  'safGeneral',
  'safReserved',
  'minMarksGeneral',
  'minMarksReserved',
  'eligibilityUrl',
  'admissionsUrl',
  'telegramUrl',
  'counsellingNoticeLine',
  'otherInstitutesNote',
  'disableBeforeExam',
];

export async function adminSaveEditableSettings(
  adminUid: string,
  patch: EditableSettingsPatch,
  existingDoc: PremiumDeciderContent | null
): Promise<PremiumDeciderContent> {
  const path = 'collegeDeciderContent/main';
  let baseDoc = existingDoc;
  if (!baseDoc) {
    const mod = await import('./adminSeed');
    baseDoc = structuredClone(mod.INITIAL_PREMIUM_DECIDER_CONTENT);
  }

  const nextCounselling: Record<string, unknown> = { ...baseDoc.counselling };
  for (const key of EDITABLE_SETTING_KEYS) {
    const val = patch[key];
    if (val === undefined) {
      delete nextCounselling[key];
    } else {
      nextCounselling[key] = val;
    }
  }
  const cleanCounselling = Object.fromEntries(
    Object.entries(nextCounselling).filter(([, val]) => val !== undefined)
  ) as unknown as PremiumDeciderContent['counselling'];

  const nextContent: PremiumDeciderContent = {
    version: baseDoc.version || 1,
    verified2027: Boolean(baseDoc.verified2027),
    unverifiedBannerText: (baseDoc.unverifiedBannerText || '').trim().slice(0, 300),
    tagMatrix: baseDoc.tagMatrix,
    programCards: baseDoc.programCards,
    counselling: cleanCounselling,
  };

  try {
    await setDoc(doc(db, 'collegeDeciderContent', 'main'), {
      ...nextContent,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    return {
      ...nextContent,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function loadMyDeciderSubmission(uid: string): Promise<DeciderSubmissionRecord | null> {
  const path = `collegeDeciderSubmissions/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderSubmissions', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      ownerId: String(d.ownerId ?? uid),
      studentName: String(d.studentName ?? ''),
      mode: d.mode === 'after_exam' ? 'after_exam' : 'before_exam',
      homeState: String(d.homeState ?? ''),
      hasClass12Maths: Boolean(d.hasClass12Maths),
      category: String(d.category ?? ''),
      marks: typeof d.marks === 'number' ? d.marks : null,
      expectedMarks: typeof d.expectedMarks === 'number' ? d.expectedMarks : null,
      crlRank: String(d.crlRank ?? ''),
      mattersMore: String(d.mattersMore ?? ''),
      economicsInterest: String(d.economicsInterest ?? ''),
      cdsPreference: String(d.cdsPreference ?? ''),
      btechFallback: String(d.btechFallback ?? ''),
      finalOrderIds: Array.isArray(d.finalOrderIds)
        ? d.finalOrderIds.filter((x): x is number => typeof x === 'number')
        : [],
      notes: String(d.notes ?? ''),
      modeASummary: (d.modeASummary as Record<string, string>) ?? {},
      ratings: (d.ratings as Record<TagKey, number>) ?? {
        bio: 3,
        che: 3,
        phy: 3,
        mat: 3,
        env: 3,
        cs: 3,
        eng: 3,
        eco: 3,
      },
      counsellingCode: typeof d.counsellingCode === 'string' ? d.counsellingCode : undefined,
      beforeExamCode: typeof d.beforeExamCode === 'string' ? d.beforeExamCode : undefined,
      afterExamCode: typeof d.afterExamCode === 'string' ? d.afterExamCode : undefined,
      updatedAt: d.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

export async function saveMyDeciderSubmission(
  uid: string,
  payload: Omit<DeciderSubmissionRecord, 'ownerId' | 'updatedAt'>
): Promise<void> {
  const path = `collegeDeciderSubmissions/${uid}`;
  try {
    await setDoc(doc(db, 'collegeDeciderSubmissions', uid), {
      ownerId: uid,
      studentName: payload.studentName.trim().slice(0, 120),
      mode: payload.mode,
      homeState: payload.homeState.trim().slice(0, 80),
      hasClass12Maths: Boolean(payload.hasClass12Maths),
      category: payload.category.trim().slice(0, 32),
      marks: payload.marks,
      expectedMarks: payload.expectedMarks,
      crlRank: payload.crlRank.trim().slice(0, 32),
      mattersMore: payload.mattersMore.trim().slice(0, 32),
      economicsInterest: payload.economicsInterest.trim().slice(0, 48),
      cdsPreference: payload.cdsPreference.trim().slice(0, 48),
      btechFallback: payload.btechFallback.trim().slice(0, 48),
      finalOrderIds: payload.finalOrderIds.slice(0, 13),
      notes: payload.notes.trim().slice(0, 600),
      modeASummary: payload.modeASummary,
      ratings: payload.ratings,
      ...(payload.counsellingCode
        ? { counsellingCode: payload.counsellingCode.trim().slice(0, 40) }
        : {}),
      ...(payload.beforeExamCode
        ? { beforeExamCode: payload.beforeExamCode.trim().slice(0, 40) }
        : {}),
      ...(payload.afterExamCode
        ? { afterExamCode: payload.afterExamCode.trim().slice(0, 40) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function deleteMyDeciderSubmission(uid: string): Promise<void> {
  const path = `collegeDeciderSubmissions/${uid}`;
  try {
    await deleteDoc(doc(db, 'collegeDeciderSubmissions', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

export async function adminLoadDeciderSubmissions(): Promise<DeciderSubmissionRecord[]> {
  const path = 'collegeDeciderSubmissions';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        ownerId: String(d.ownerId ?? docSnap.id),
        studentName: String(d.studentName ?? ''),
        mode: d.mode === 'after_exam' ? 'after_exam' : 'before_exam',
        homeState: String(d.homeState ?? ''),
        hasClass12Maths: Boolean(d.hasClass12Maths),
        category: String(d.category ?? ''),
        marks: typeof d.marks === 'number' ? d.marks : null,
        expectedMarks: typeof d.expectedMarks === 'number' ? d.expectedMarks : null,
        crlRank: String(d.crlRank ?? ''),
        mattersMore: String(d.mattersMore ?? ''),
        economicsInterest: String(d.economicsInterest ?? ''),
        cdsPreference: String(d.cdsPreference ?? ''),
        btechFallback: String(d.btechFallback ?? ''),
        finalOrderIds: Array.isArray(d.finalOrderIds)
          ? d.finalOrderIds.filter((x): x is number => typeof x === 'number')
          : [],
        notes: String(d.notes ?? ''),
        modeASummary: (d.modeASummary as Record<string, string>) ?? {},
        ratings: (d.ratings as Record<TagKey, number>) ?? {
          bio: 3,
          che: 3,
          phy: 3,
          mat: 3,
          env: 3,
          cs: 3,
          eng: 3,
          eco: 3,
        },
        counsellingCode: typeof d.counsellingCode === 'string' ? d.counsellingCode : undefined,
        beforeExamCode: typeof d.beforeExamCode === 'string' ? d.beforeExamCode : undefined,
        afterExamCode: typeof d.afterExamCode === 'string' ? d.afterExamCode : undefined,
        updatedAt: d.updatedAt,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

function getTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value && typeof (value as { seconds: unknown }).seconds === 'number') {
    return (value as { seconds: number }).seconds * 1000;
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return 0;
}

export async function recordDeciderUsage(params: {
  uid: string;
  studentName: string;
  email: string;
  pdfDownloaded: boolean;
}): Promise<void> {
  const { uid, studentName, email, pdfDownloaded } = params;
  const cleanEmail = email.trim().slice(0, 180);
  if (!uid || !cleanEmail) return;
  const docRef = doc(db, 'collegeDeciderUsage', uid);
  try {
    let existingPdfDownloaded = false;
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        existingPdfDownloaded = Boolean(existingSnap.data()?.pdfDownloaded);
      }
    } catch {
      if (!pdfDownloaded) {
        return;
      }
    }
    await setDoc(docRef, {
      userId: uid,
      studentName: (studentName.trim() || 'Aspirant').slice(0, 120),
      email: cleanEmail,
      usedCollegeDecider: true,
      pdfDownloaded: existingPdfDownloaded || Boolean(pdfDownloaded),
      adminSeen: false,
      lastUsedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking by design: usage record errors must never block saving or downloading PDFs.
  }
}

export async function adminLoadDeciderUsage(): Promise<DeciderUsageRecord[]> {
  const path = 'collegeDeciderUsage';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const rows = snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        userId: String(d.userId ?? docSnap.id),
        studentName: String(d.studentName ?? ''),
        email: String(d.email ?? ''),
        usedCollegeDecider: Boolean(d.usedCollegeDecider),
        pdfDownloaded: Boolean(d.pdfDownloaded),
        adminSeen: Boolean(d.adminSeen),
        lastUsedAt: d.lastUsedAt,
      };
    });
    rows.sort((a, b) => getTimestampMillis(b.lastUsedAt) - getTimestampMillis(a.lastUsedAt));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function adminMarkDeciderUsageSeen(uid: string): Promise<void> {
  const path = `collegeDeciderUsage/${uid}`;
  try {
    await updateDoc(doc(db, 'collegeDeciderUsage', uid), {
      adminSeen: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

/**
 * Deletes ONLY College Decider records for a student (usage + saved answers/order).
 * Never touches user accounts, subscriptions, payments, or payment claims.
 */
export async function adminDeleteStudentDeciderData(uid: string): Promise<void> {
  const results = await Promise.allSettled([
    deleteDoc(doc(db, 'collegeDeciderUsage', uid)),
    deleteDoc(doc(db, 'collegeDeciderSubmissions', uid)),
    deleteDoc(doc(db, 'deciderRecords', uid)),
    deleteDoc(doc(db, 'collegeDeciderConsents', uid)),
    deleteDoc(doc(db, 'counsellingRequests', getCounsellingRequestDocId(uid, 'before_exam'))),
    deleteDoc(doc(db, 'counsellingRequests', getCounsellingRequestDocId(uid, 'after_exam'))),
  ]);
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length > 0) {
    const firstErr = failed[0].reason;
    handleFirestoreError(firstErr, OperationType.DELETE, `collegeDeciderUsage/${uid}`);
    throw firstErr;
  }
}

/**
 * Deletes all Firestore College Decider records owned by the current student
 * (saved answers, System 3 record, usage record, consent record, and approval requests) with per-document status.
 */
export async function deleteMyAllDeciderFirestoreData(uid: string): Promise<{
  ok: boolean;
  failedCollections: string[];
}> {
  const targets = [
    { name: 'collegeDeciderSubmissions', ref: doc(db, 'collegeDeciderSubmissions', uid) },
    { name: 'deciderRecords', ref: doc(db, 'deciderRecords', uid) },
    { name: 'collegeDeciderUsage', ref: doc(db, 'collegeDeciderUsage', uid) },
    { name: 'collegeDeciderConsents', ref: doc(db, 'collegeDeciderConsents', uid) },
    {
      name: 'counsellingRequests_before_exam',
      ref: doc(db, 'counsellingRequests', getCounsellingRequestDocId(uid, 'before_exam')),
    },
    {
      name: 'counsellingRequests_after_exam',
      ref: doc(db, 'counsellingRequests', getCounsellingRequestDocId(uid, 'after_exam')),
    },
  ];
  const results = await Promise.allSettled(targets.map((t) => deleteDoc(t.ref)));
  const failedCollections: string[] = [];
  results.forEach((res, idx) => {
    if (res.status === 'rejected') {
      failedCollections.push(targets[idx].name);
    }
  });
  return {
    ok: failedCollections.length === 0,
    failedCollections,
  };
}


