import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const MAX_SAVED_IDS = 200;
export const MAX_SKILL_IDS = 200;
export const MAX_ITEM_ID_LEN = 128;
export const MAX_SUBJECT_ROWS = 30;
export const MAX_SEMESTER_ROWS = 16;
export const MAX_ROW_LABEL_LEN = 80;
export const MAX_NUMERIC_STR_LEN = 16;

const ALLOWED_SCALES = new Set(['10', '4', '5']);

export interface WorkspacePreferencesData {
  savedResourceIds: string[];
  checkedSkillIds: string[];
}

export interface SyncedSubjectRow {
  id: number;
  name: string;
  credits: string;
  gradePoint: string;
}

export interface SyncedSemesterRow {
  id: number;
  label: string;
  sgpa: string;
  credits: string;
}

export interface CgpaSheetData {
  scaleMax: string;
  cgpaInput: string;
  offset: string;
  multiplier: string;
  subjects: SyncedSubjectRow[];
  semesters: SyncedSemesterRow[];
}

function sanitizeStringIds(ids: string[], maxItems: number): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, MAX_ITEM_ID_LEN);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
    if (unique.length >= maxItems) break;
  }
  return unique;
}

export function sanitizeWorkspacePrefs(data: WorkspacePreferencesData): WorkspacePreferencesData {
  return {
    savedResourceIds: sanitizeStringIds(data.savedResourceIds, MAX_SAVED_IDS),
    checkedSkillIds: sanitizeStringIds(data.checkedSkillIds, MAX_SKILL_IDS),
  };
}

export async function loadWorkspacePreferences(
  uid: string
): Promise<WorkspacePreferencesData | null> {
  const path = `users/${uid}/preferences/workspace`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'workspace'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeWorkspacePrefs({
      savedResourceIds: Array.isArray(data.savedResourceIds) ? data.savedResourceIds : [],
      checkedSkillIds: Array.isArray(data.checkedSkillIds) ? data.checkedSkillIds : [],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWorkspacePreferences(
  uid: string,
  payload: WorkspacePreferencesData,
  docExists: boolean
): Promise<void> {
  const path = `users/${uid}/preferences/workspace`;
  const ref = doc(db, 'users', uid, 'preferences', 'workspace');
  const clean = sanitizeWorkspacePrefs(payload);
  try {
    if (!docExists) {
      await setDoc(ref, {
        ownerId: uid,
        savedResourceIds: clean.savedResourceIds,
        checkedSkillIds: clean.checkedSkillIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        savedResourceIds: clean.savedResourceIds,
        checkedSkillIds: clean.checkedSkillIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      docExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export function sanitizeCgpaSheet(data: CgpaSheetData): CgpaSheetData {
  const scaleMax = ALLOWED_SCALES.has(data.scaleMax) ? data.scaleMax : '10';
  const subjects: SyncedSubjectRow[] = data.subjects.slice(0, MAX_SUBJECT_ROWS).map((row, idx) => ({
    id: Number.isInteger(row.id) ? row.id : idx + 1,
    name: String(row.name ?? '').slice(0, MAX_ROW_LABEL_LEN),
    credits: String(row.credits ?? '').slice(0, MAX_NUMERIC_STR_LEN),
    gradePoint: String(row.gradePoint ?? '').slice(0, MAX_NUMERIC_STR_LEN),
  }));
  const semesters: SyncedSemesterRow[] = data.semesters.slice(0, MAX_SEMESTER_ROWS).map((row, idx) => ({
    id: Number.isInteger(row.id) ? row.id : idx + 1,
    label: String(row.label ?? '').slice(0, MAX_ROW_LABEL_LEN),
    sgpa: String(row.sgpa ?? '').slice(0, MAX_NUMERIC_STR_LEN),
    credits: String(row.credits ?? '').slice(0, MAX_NUMERIC_STR_LEN),
  }));
  return {
    scaleMax,
    cgpaInput: String(data.cgpaInput ?? '').slice(0, MAX_NUMERIC_STR_LEN),
    offset: String(data.offset ?? '').slice(0, MAX_NUMERIC_STR_LEN),
    multiplier: String(data.multiplier ?? '').slice(0, MAX_NUMERIC_STR_LEN),
    subjects,
    semesters,
  };
}

export async function loadCgpaSheet(uid: string): Promise<CgpaSheetData | null> {
  const path = `users/${uid}/cgpa/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'cgpa', 'default'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return sanitizeCgpaSheet({
      scaleMax: typeof data.scaleMax === 'string' ? data.scaleMax : '10',
      cgpaInput: typeof data.cgpaInput === 'string' ? data.cgpaInput : '8.5',
      offset: typeof data.offset === 'string' ? data.offset : '0.5',
      multiplier: typeof data.multiplier === 'string' ? data.multiplier : '10',
      subjects: Array.isArray(data.subjects) ? (data.subjects as SyncedSubjectRow[]) : [],
      semesters: Array.isArray(data.semesters) ? (data.semesters as SyncedSemesterRow[]) : [],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCgpaSheet(
  uid: string,
  payload: CgpaSheetData,
  docExists: boolean
): Promise<void> {
  const path = `users/${uid}/cgpa/default`;
  const ref = doc(db, 'users', uid, 'cgpa', 'default');
  const clean = sanitizeCgpaSheet(payload);
  try {
    if (!docExists) {
      await setDoc(ref, {
        ownerId: uid,
        scaleMax: clean.scaleMax,
        cgpaInput: clean.cgpaInput,
        offset: clean.offset,
        multiplier: clean.multiplier,
        subjects: clean.subjects,
        semesters: clean.semesters,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        scaleMax: clean.scaleMax,
        cgpaInput: clean.cgpaInput,
        offset: clean.offset,
        multiplier: clean.multiplier,
        subjects: clean.subjects,
        semesters: clean.semesters,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      docExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}
