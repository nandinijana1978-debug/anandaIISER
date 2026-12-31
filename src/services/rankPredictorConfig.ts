import { doc, getDoc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  cloneMarksRankPoints,
  clonePredictorDataset,
  clonePredictorPrograms,
  createDefault2027Dataset,
  sanitizeRankPredictorRecord,
  sanitizeSnapshot,
  validatePredictorDataset,
  type RankPredictorConfigRecord,
  type RankPredictorDataset,
  type RankPredictorSnapshot,
} from '../data/rankPredictorCsv';
import { type MarksRankPoint, type PredictorProgram } from '../data/rankPredictorData';

export { sanitizeRankPredictorRecord, type RankPredictorConfigRecord, type RankPredictorSnapshot };

const SITE_CONFIG_COLLECTION = 'siteConfig';
const RANK_PREDICTOR_DOC_ID = 'rankPredictorConfig';
const STORAGE_KEY = 'iatx_rank_predictor_config_v1';
export const MAX_RANK_PREDICTOR_PAYLOAD_BYTES = 48_000;
export const RANK_PREDICTOR_CONFIG_UPDATED_EVENT = 'iatx:rank-predictor-config-updated';

export class RankPredictorVersionConflictError extends Error {
  expectedVersion: number;
  actualVersion: number;
  latestRecord: RankPredictorConfigRecord;

  constructor(
    expectedVersion: number,
    actualVersion: number,
    latestRecord: RankPredictorConfigRecord
  ) {
    super(
      `Another admin published version v${actualVersion} while you were editing v${expectedVersion}. Reload the latest values before saving.`
    );
    this.name = 'RankPredictorVersionConflictError';
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
    this.latestRecord = latestRecord;
  }
}

export function createDefault2027Record(): RankPredictorConfigRecord {
  const def = createDefault2027Dataset();
  return {
    ...def,
    version: 0,
    previousVersion: null,
    source: 'default',
  };
}

export function readCachedRankPredictorConfig(): RankPredictorConfigRecord {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        const clean = sanitizeRankPredictorRecord(parsed, 'cache');
        if (clean) return clean;
      }
    }
  } catch {
    // Ignore storage read/parse error and fall back safely to 2027 defaults
  }
  return createDefault2027Record();
}

function writeCachedRankPredictorConfig(record: RankPredictorConfigRecord): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        seasonLabel: record.seasonLabel,
        programs: record.programs,
        marksRankPoints: record.marksRankPoints,
        version: record.version,
        previousVersion: record.previousVersion
          ? {
              seasonLabel: record.previousVersion.seasonLabel,
              programs: record.previousVersion.programs,
              marksRankPoints: record.previousVersion.marksRankPoints,
              version: record.previousVersion.version,
              updatedBy: record.previousVersion.updatedBy ?? '',
            }
          : null,
        updatedBy: record.updatedBy ?? '',
      })
    );
  } catch {
    // Ignore localStorage quota/privacy error
  }
}

export async function loadRankPredictorConfig(): Promise<RankPredictorConfigRecord> {
  try {
    const snap = await getDoc(doc(db, SITE_CONFIG_COLLECTION, RANK_PREDICTOR_DOC_ID));
    if (snap.exists()) {
      const clean = sanitizeRankPredictorRecord(snap.data(), 'firestore');
      if (clean) {
        writeCachedRankPredictorConfig(clean);
        return clean;
      }
      console.warn('[RankPredictorConfig] Remote document invalid; falling back to 2027 defaults.');
      return createDefault2027Record();
    }
    return createDefault2027Record();
  } catch (err) {
    console.warn('[RankPredictorConfig] Failed to load remote config; falling back to 2027 defaults:', err);
    return createDefault2027Record();
  }
}

export function subscribeRankPredictorConfig(
  onUpdate: (record: RankPredictorConfigRecord) => void
): () => void {
  let active = true;

  const handleCustomEvent = (evt: Event) => {
    const detail = (evt as CustomEvent<RankPredictorConfigRecord>).detail;
    if (active && detail) {
      onUpdate(detail);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener(RANK_PREDICTOR_CONFIG_UPDATED_EVENT, handleCustomEvent);
  }

  let unsubscribeSnap: () => void = () => {};
  try {
    const ref = doc(db, SITE_CONFIG_COLLECTION, RANK_PREDICTOR_DOC_ID);
    unsubscribeSnap = onSnapshot(
      ref,
      (snap) => {
        if (!active) return;
        if (!snap.exists()) {
          onUpdate(createDefault2027Record());
          return;
        }
        const clean = sanitizeRankPredictorRecord(snap.data(), 'firestore');
        if (clean) {
          writeCachedRankPredictorConfig(clean);
          onUpdate(clean);
        } else {
          console.warn('[RankPredictorConfig] Snapshot data invalid; falling back to 2027 defaults.');
          onUpdate(createDefault2027Record());
        }
      },
      (err) => {
        console.warn('[RankPredictorConfig] Snapshot listener error; falling back to 2027 defaults:', err);
        if (active) onUpdate(createDefault2027Record());
      }
    );
  } catch (err) {
    console.warn('[RankPredictorConfig] Could not attach snapshot listener; falling back to 2027 defaults:', err);
    if (active) onUpdate(createDefault2027Record());
  }

  return () => {
    active = false;
    unsubscribeSnap();
    if (typeof window !== 'undefined') {
      window.removeEventListener(RANK_PREDICTOR_CONFIG_UPDATED_EVENT, handleCustomEvent);
    }
  };
}

function buildPlainDatasetForFirestore(dataset: RankPredictorDataset) {
  return {
    seasonLabel: dataset.seasonLabel.trim().slice(0, 32),
    programs: clonePredictorPrograms(dataset.programs).map((p) => ({
      id: p.id,
      name: p.name,
      shortCampus: p.shortCampus,
      degreeType: p.degreeType,
      targetMarks: { ...p.targetMarks },
      closingRank: { ...p.closingRank },
      pastGeneral: { ...p.pastGeneral },
    })),
    marksRankPoints: cloneMarksRankPoints(dataset.marksRankPoints).map((pt) => ({
      marks: pt.marks,
      rank: pt.rank,
    })),
  };
}

function buildPreviousVersionForFirestore(
  remoteData: Record<string, unknown> | null
): Record<string, unknown> | null {
  if (!remoteData) {
    // Store clean factory 2027 baseline as previousVersion on first save so rollback works immediately
    const def = createDefault2027Dataset();
    return {
      ...buildPlainDatasetForFirestore(def),
      version: 1,
      updatedBy: 'factory_2027',
    };
  }
  const cleanPrev = sanitizeSnapshot(remoteData, 1);
  if (!cleanPrev) return null;
  return {
    ...buildPlainDatasetForFirestore(cleanPrev),
    version: cleanPrev.version,
    updatedBy: cleanPrev.updatedBy ?? '',
    ...(cleanPrev.updatedAt ? { updatedAt: cleanPrev.updatedAt } : {}),
  };
}

export async function adminSaveRankPredictorConfig(params: {
  adminUid: string;
  draft: RankPredictorDataset;
  expectedVersion: number;
}): Promise<RankPredictorConfigRecord> {
  const { adminUid, draft, expectedVersion } = params;
  const check = validatePredictorDataset(draft);
  if (!check.ok) {
    throw new Error(check.errors[0] || 'Rank Predictor configuration failed validation.');
  }

  const cleanDraft = clonePredictorDataset(draft);
  cleanDraft.seasonLabel = cleanDraft.seasonLabel.trim().slice(0, 32);

  const approxBytes = new TextEncoder().encode(JSON.stringify(cleanDraft)).length;
  if (approxBytes > MAX_RANK_PREDICTOR_PAYLOAD_BYTES) {
    throw new Error(
      `Configuration exceeds the ${MAX_RANK_PREDICTOR_PAYLOAD_BYTES.toLocaleString('en-IN')}-byte safety limit.`
    );
  }

  const path = `${SITE_CONFIG_COLLECTION}/${RANK_PREDICTOR_DOC_ID}`;
  const docRef = doc(db, SITE_CONFIG_COLLECTION, RANK_PREDICTOR_DOC_ID);

  try {
    const saved = await runTransaction(db, async (tx) => {
      const snap = await tx.get(docRef);
      const remoteData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
      const remoteVersion = remoteData ? Number(remoteData.version ?? 0) : 0;

      if (remoteVersion !== expectedVersion) {
        const latestClean =
          (remoteData && sanitizeRankPredictorRecord(remoteData, 'firestore')) ||
          createDefault2027Record();
        throw new RankPredictorVersionConflictError(expectedVersion, remoteVersion, latestClean);
      }

      const nextVersion = remoteVersion + 1;
      const prevSnapPayload = remoteData
        ? buildPreviousVersionForFirestore(remoteData)
        : buildPreviousVersionForFirestore(null);

      const plainBody = buildPlainDatasetForFirestore(cleanDraft);

      tx.set(docRef, {
        ...plainBody,
        version: nextVersion,
        previousVersion: prevSnapPayload,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      const prevSanitized = prevSnapPayload ? sanitizeSnapshot(prevSnapPayload, 1) : null;
      const record: RankPredictorConfigRecord = {
        ...plainBody,
        version: nextVersion,
        previousVersion: prevSanitized,
        updatedBy: adminUid,
        updatedAt: new Date(),
        source: 'firestore',
      };
      return record;
    });

    writeCachedRankPredictorConfig(saved);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<RankPredictorConfigRecord>(RANK_PREDICTOR_CONFIG_UPDATED_EVENT, {
          detail: saved,
        })
      );
    }
    return saved;
  } catch (err) {
    if (err instanceof RankPredictorVersionConflictError) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminRollbackRankPredictorConfig(params: {
  adminUid: string;
  currentRecord: RankPredictorConfigRecord;
}): Promise<RankPredictorConfigRecord> {
  const { adminUid, currentRecord } = params;
  if (!currentRecord.previousVersion) {
    throw new Error('No previous published version is available to roll back to.');
  }
  return adminSaveRankPredictorConfig({
    adminUid,
    draft: {
      seasonLabel: currentRecord.previousVersion.seasonLabel,
      programs: clonePredictorPrograms(currentRecord.previousVersion.programs),
      marksRankPoints: cloneMarksRankPoints(currentRecord.previousVersion.marksRankPoints),
    },
    expectedVersion: currentRecord.version,
  });
}
