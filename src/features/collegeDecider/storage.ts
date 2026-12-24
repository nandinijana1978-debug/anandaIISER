import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { EMPTY_MODE_A, EMPTY_MODE_B } from './programs';
import type {
  DeciderAccessConfig,
  DeciderAccessMode,
  DeciderSessionState,
  DeciderSubmissionRecord,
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
    accessConfig,
  } = params;
  if (!authReady || !accessLoaded) return false;
  if (!user || !user.emailVerified) return false;
  if (!profileReady || !subscriptionsLoaded) return false;
  if (accountStatus === 'suspended') return false;
  if (accessConfig.accessMode === 'all_verified') return true;
  if (accessConfig.accessMode === 'subscribers_and_selected') {
    return isSubscriber || accessConfig.allowedUserIds.includes(user.uid);
  }
  return isSubscriber;
}

let cachedPremiumContent: PremiumDeciderContent | null = null;
let cachedAccessConfig: DeciderAccessConfig | null = null;

export function clearDeciderMemoryCaches(): void {
  cachedPremiumContent = null;
  cachedAccessConfig = null;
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
    saveToCloudAgreed: null,
    helpfulFeedback: '',
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadLocalDeciderDraft(uid: string | null | undefined): DeciderSessionState | null {
  if (!uid) return null;
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DeciderSessionState>;
    const base = createInitialSessionState();
    return {
      ...base,
      ...parsed,
      modeA: { ...base.modeA, ...(parsed.modeA ?? {}) },
      modeB: {
        ...base.modeB,
        ...(parsed.modeB ?? {}),
        ratings: { ...base.modeB.ratings, ...(parsed.modeB?.ratings ?? {}) },
      },
      customOrderIds: Array.isArray(parsed.customOrderIds) ? parsed.customOrderIds : null,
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

export async function loadPremiumDeciderContent(forceRefresh = false): Promise<PremiumDeciderContent | null> {
  if (cachedPremiumContent && !forceRefresh) return cachedPremiumContent;
  const path = 'collegeDeciderContent/main';
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderContent', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const parsed = {
      version: typeof data.version === 'number' ? data.version : 1,
      verified2027: Boolean(data.verified2027),
      unverifiedBannerText: String(
        data.unverifiedBannerText ??
          '2027 rules not yet confirmed. Steps shown are prior-cycle reference only.'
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
    } satisfies PremiumDeciderContent;
    cachedPremiumContent = parsed;
    return parsed;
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
  try {
    await setDoc(doc(db, 'collegeDeciderContent', 'main'), {
      version: content.version || 1,
      verified2027: Boolean(content.verified2027),
      unverifiedBannerText: content.unverifiedBannerText.trim().slice(0, 300),
      tagMatrix: content.tagMatrix,
      programCards: content.programCards,
      counselling: content.counselling,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    cachedPremiumContent = {
      ...content,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
    return cachedPremiumContent;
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
        updatedAt: d.updatedAt,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}
