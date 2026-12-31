import {
  addDoc,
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
import { auth, db, handleFirestoreError, OperationType } from '../../firebase';
import type { DeciderMode } from './types';

export const REQUIRED_CONSENT_VERSION = 'v2_database_12m';
export const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB
export const MANDATORY_CONSENT_NOTICE =
  'Your answers, report and PDF are saved in our database and can be seen by the admin. They are deleted after 12 months or when you ask. If you are under 18, your parent or guardian must agree.';
export const PENDING_DELETION_STUDENT_MSG = 'Your deletion is still being processed';

export type ArchiveCategory = 'before_exam' | 'after_exam';

export interface ArchiveConfigRecord {
  appsScriptUrl: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface ArchiveConsentRecord {
  userId: string;
  consentVersion: string;
  under18ParentAgreed: boolean;
  acceptedAt?: unknown;
}

export interface ArchiveFailureRecord {
  id: string;
  userId: string;
  mode: DeciderMode;
  counsellingCode: string;
  reason: string;
  createdAt?: unknown;
}

export interface ArchiveSheetRow {
  rowIndex: number;
  date: string;
  mode: ArchiveCategory | string;
  counselling_code: string;
  name: string;
  email: string;
  user_id: string;
  file_id: string;
  status: string;
  sheetId?: string;
}

export interface PendingDeletionRecord {
  id: string;
  targetUserId: string;
  requestedBy: string;
  requestedAt: string;
  retryCount: number;
  lastError: string;
  pendingFileIds: string[];
  pendingSheetKeys: string[];
}

export interface LinkHistorySummary {
  beforeFolderId: string;
  afterFolderId: string;
  spreadsheetId: string;
  beforeFolderHistory: string[];
  afterFolderHistory: string[];
  sheetHistory: string[];
}

export interface RemoteDeleteResult {
  ok: boolean;
  status: 'deleted' | 'pending' | 'skipped' | 'error';
  deletedFileCount: number;
  deletedRowCount: number;
  pendingFileCount: number;
  pendingRowCount: number;
  pendingId?: string;
  message?: string;
}

export interface ArchiveListResult {
  ok: boolean;
  rows: ArchiveSheetRow[];
  pendingDeletions: PendingDeletionRecord[];
  links: LinkHistorySummary | null;
  warnings: string[];
}

export interface ArchiveVerifyResult {
  ok: boolean;
  targetType: 'before_folder' | 'after_folder' | 'sheet';
  parsedId: string;
  name?: string;
  error?: string;
}

interface CachedConfig {
  url: string;
  loadedAt: number;
}

let cachedConfig: CachedConfig | null = null;
const CONFIG_TTL_MS = 60_000;

export function clearArchiveMemoryCache(): void {
  cachedConfig = null;
}

function normalizeWebhookUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function extractGoogleResourceId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // Bare ID
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(trimmed)) return trimmed;
  // Drive folder URL: /folders/<ID>
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{15,120})/);
  if (folderMatch) return folderMatch[1];
  // Google Sheets URL: /spreadsheets/d/<ID>
  const sheetMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,120})/);
  if (sheetMatch) return sheetMatch[1];
  // Generic ?id=<ID>
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,120})/);
  if (idParamMatch) return idParamMatch[1];
  return '';
}

export function isValidConsentRecord(record: ArchiveConsentRecord | null): boolean {
  return Boolean(
    record &&
      record.under18ParentAgreed === true &&
      record.consentVersion === REQUIRED_CONSENT_VERSION
  );
}

export async function loadArchiveConfig(): Promise<ArchiveConfigRecord | null> {
  const path = 'siteConfig/archiveConfig';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'archiveConfig'));
    if (!snap.exists()) {
      const envFallback = normalizeWebhookUrl(
        String((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ARCHIVE_WEBHOOK_URL ?? '')
      );
      if (envFallback) {
        cachedConfig = { url: envFallback, loadedAt: Date.now() };
        return { appsScriptUrl: envFallback };
      }
      return null;
    }
    const d = snap.data() as Record<string, unknown>;
    const appsScriptUrl = normalizeWebhookUrl(String(d.appsScriptUrl ?? ''));
    if (appsScriptUrl) {
      cachedConfig = { url: appsScriptUrl, loadedAt: Date.now() };
    }
    return {
      appsScriptUrl,
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt: d.updatedAt,
    };
  } catch (err) {
    // Do not throw for students if archive config is missing or unreadable; non-blocking by design.
    console.warn(`Unable to load ${path}:`, err);
    return null;
  }
}

async function resolveWebhookUrl(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedConfig && Date.now() - cachedConfig.loadedAt < CONFIG_TTL_MS) {
    return cachedConfig.url;
  }
  const cfg = await loadArchiveConfig();
  if (cfg?.appsScriptUrl) return cfg.appsScriptUrl;
  const envFallback = normalizeWebhookUrl(
    String((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_ARCHIVE_WEBHOOK_URL ?? '')
  );
  if (envFallback) {
    cachedConfig = { url: envFallback, loadedAt: Date.now() };
    return envFallback;
  }
  return '';
}

export async function adminSaveArchiveConfig(adminUid: string, rawUrl: string): Promise<string> {
  const cleanUrl = normalizeWebhookUrl(rawUrl);
  if (
    !cleanUrl ||
    cleanUrl.length > 256 ||
    !/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(cleanUrl)
  ) {
    throw new Error(
      'Please enter a valid Apps Script Web App URL (https://script.google.com/macros/s/.../exec).'
    );
  }
  const path = 'siteConfig/archiveConfig';
  try {
    await setDoc(doc(db, 'siteConfig', 'archiveConfig'), {
      appsScriptUrl: cleanUrl,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    cachedConfig = { url: cleanUrl, loadedAt: Date.now() };
    return cleanUrl;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function loadMyArchiveConsent(uid: string): Promise<ArchiveConsentRecord | null> {
  if (!uid) return null;
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderConsents', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      userId: String(d.userId ?? uid),
      consentVersion: String(d.consentVersion ?? ''),
      under18ParentAgreed: Boolean(d.under18ParentAgreed),
      acceptedAt: d.acceptedAt,
    };
  } catch {
    return null;
  }
}

export async function loadMyArchiveConsentStrict(uid: string): Promise<{
  record: ArchiveConsentRecord | null;
  readError: Error | null;
}> {
  if (!uid) return { record: null, readError: null };
  try {
    const snap = await getDoc(doc(db, 'collegeDeciderConsents', uid));
    if (!snap.exists()) return { record: null, readError: null };
    const d = snap.data() as Record<string, unknown>;
    return {
      record: {
        userId: String(d.userId ?? uid),
        consentVersion: String(d.consentVersion ?? ''),
        under18ParentAgreed: Boolean(d.under18ParentAgreed),
        acceptedAt: d.acceptedAt,
      },
      readError: null,
    };
  } catch (err) {
    return {
      record: null,
      readError: err instanceof Error ? err : new Error('Could not verify consent record.'),
    };
  }
}

export async function saveMyArchiveConsent(uid: string): Promise<ArchiveConsentRecord> {
  const path = `collegeDeciderConsents/${uid}`;
  try {
    await setDoc(doc(db, 'collegeDeciderConsents', uid), {
      userId: uid,
      consentVersion: REQUIRED_CONSENT_VERSION,
      under18ParentAgreed: true,
      acceptedAt: serverTimestamp(),
    });
    return {
      userId: uid,
      consentVersion: REQUIRED_CONSENT_VERSION,
      under18ParentAgreed: true,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export async function deleteMyArchiveConsent(uid: string): Promise<void> {
  if (!uid) return;
  await deleteDoc(doc(db, 'collegeDeciderConsents', uid));
}

export async function recordArchiveFailure(params: {
  userId: string;
  mode: DeciderMode;
  counsellingCode: string;
  reason: string;
}): Promise<void> {
  if (!params.userId) return;
  try {
    await addDoc(collection(db, 'collegeDeciderArchiveFailures'), {
      userId: params.userId,
      mode: params.mode,
      counsellingCode: (params.counsellingCode || 'UNKNOWN').slice(0, 40),
      reason: (params.reason || 'Unexpected error').slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking: failure logging must never interrupt the student flow.
  }
}

export async function adminLoadArchiveFailures(): Promise<ArchiveFailureRecord[]> {
  const path = 'collegeDeciderArchiveFailures';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const rows = snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        userId: String(d.userId ?? ''),
        mode: (d.mode === 'after_exam' ? 'after_exam' : 'before_exam') as DeciderMode,
        counsellingCode: String(d.counsellingCode ?? ''),
        reason: String(d.reason ?? ''),
        createdAt: d.createdAt,
      };
    });
    rows.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function adminDeleteArchiveFailure(failureId: string): Promise<void> {
  const path = `collegeDeciderArchiveFailures/${failureId}`;
  try {
    await deleteDoc(doc(db, 'collegeDeciderArchiveFailures', failureId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

function getMillis(value: unknown): number {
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

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode PDF'));
    reader.readAsDataURL(blob);
  });
}

export function base64ToBlob(base64: string, mimeType = 'application/pdf'): Blob {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

interface WebhookResponse {
  ok?: boolean;
  error?: string;
  code?: string;
  [key: string]: unknown;
}

async function callArchiveWebhook<T extends WebhookResponse>(
  action: string,
  payload: Record<string, unknown>,
  options?: { timeoutMs?: number; overrideUrl?: string; retriedAuth?: boolean }
): Promise<T> {
  const url = options?.overrideUrl ? normalizeWebhookUrl(options.overrideUrl) : await resolveWebhookUrl();
  if (!url) {
    throw new Error('Archive service URL is not configured.');
  }
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required.');
  }

  const idToken = await currentUser.getIdToken(Boolean(options?.retriedAuth));
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 25_000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Use text/plain to prevent CORS OPTIONS preflight against Apps Script Web Apps.
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action,
        idToken,
        payload,
      }),
      redirect: 'follow',
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: T;
    try {
      parsed = JSON.parse(text) as T;
    } catch {
      throw new Error('Invalid response from archive service.');
    }

    if (
      !parsed.ok &&
      !options?.retriedAuth &&
      (parsed.code === 'UNAUTHENTICATED' || /token|expired|auth/i.test(String(parsed.error ?? '')))
    ) {
      return callArchiveWebhook<T>(action, payload, { ...options, retriedAuth: true });
    }

    return parsed;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function archiveGeneratedPdf(params: {
  uid: string;
  mode: DeciderMode;
  counsellingCode: string;
  studentName: string;
  filename: string;
  pdfBlob: Blob;
}): Promise<{ ok: boolean; status: string }> {
  const { uid, mode, counsellingCode, studentName, filename, pdfBlob } = params;
  if (!uid) return { ok: false, status: 'no_user' };

  try {
    // Strictly block uploads unless the user has accepted the required consent version.
    const consent = await loadMyArchiveConsent(uid);
    if (!isValidConsentRecord(consent)) {
      return { ok: false, status: 'consent_required' };
    }

    if (!pdfBlob || pdfBlob.size === 0 || pdfBlob.size > MAX_PDF_BYTES) {
      await recordArchiveFailure({
        userId: uid,
        mode,
        counsellingCode,
        reason: `[size_check] PDF size ${pdfBlob?.size ?? 0} bytes exceeds limit (${MAX_PDF_BYTES}).`,
      });
      return { ok: false, status: 'invalid_size' };
    }

    const url = await resolveWebhookUrl();
    if (!url) {
      await recordArchiveFailure({
        userId: uid,
        mode,
        counsellingCode,
        reason: '[config] Archive endpoint URL not configured.',
      });
      return { ok: false, status: 'not_configured' };
    }

    const pdfBase64 = await blobToBase64(pdfBlob);
    const res = await callArchiveWebhook<WebhookResponse>(
      'archive_pdf',
      {
        mode,
        counsellingCode,
        studentName: studentName.trim().slice(0, 120),
        filename: filename.trim().slice(0, 140),
        pdfBase64,
        consentVersion: REQUIRED_CONSENT_VERSION,
      },
      { timeoutMs: 30_000, overrideUrl: url }
    );

    if (!res.ok) {
      await recordArchiveFailure({
        userId: uid,
        mode,
        counsellingCode,
        reason: `[${String(res.code ?? 'upload')}] ${String(res.error ?? 'Save failed in archive service.')}`,
      });
      return { ok: false, status: String(res.code ?? 'failed') };
    }

    return { ok: true, status: String(res.status ?? 'saved') };
  } catch (err) {
    await recordArchiveFailure({
      userId: uid,
      mode,
      counsellingCode,
      reason: `[network] ${err instanceof Error ? err.message : 'Network error while saving PDF.'}`,
    });
    return { ok: false, status: 'network_error' };
  }
}

export async function deleteMyRemoteArchives(): Promise<RemoteDeleteResult> {
  try {
    const url = await resolveWebhookUrl();
    if (!url) {
      return {
        ok: false,
        status: 'pending',
        deletedFileCount: 0,
        deletedRowCount: 0,
        pendingFileCount: 0,
        pendingRowCount: 0,
        message: PENDING_DELETION_STUDENT_MSG,
      };
    }
    const res = await callArchiveWebhook<WebhookResponse>('delete_my_archives', {}, { timeoutMs: 30_000, overrideUrl: url });
    if (!res.ok) {
      return {
        ok: false,
        status: 'pending',
        deletedFileCount: Number(res.deletedFileCount ?? 0),
        deletedRowCount: Number(res.deletedRowCount ?? 0),
        pendingFileCount: Number(res.pendingFileCount ?? 1),
        pendingRowCount: Number(res.pendingRowCount ?? 0),
        pendingId: typeof res.pendingId === 'string' ? res.pendingId : undefined,
        message: PENDING_DELETION_STUDENT_MSG,
      };
    }
    const status = res.status === 'pending' ? 'pending' : 'deleted';
    return {
      ok: true,
      status,
      deletedFileCount: Number(res.deletedFileCount ?? 0),
      deletedRowCount: Number(res.deletedRowCount ?? 0),
      pendingFileCount: Number(res.pendingFileCount ?? 0),
      pendingRowCount: Number(res.pendingRowCount ?? 0),
      pendingId: typeof res.pendingId === 'string' ? res.pendingId : undefined,
      message: status === 'pending' ? PENDING_DELETION_STUDENT_MSG : 'Your saved data has been deleted from our database.',
    };
  } catch {
    return {
      ok: false,
      status: 'pending',
      deletedFileCount: 0,
      deletedRowCount: 0,
      pendingFileCount: 0,
      pendingRowCount: 0,
      message: PENDING_DELETION_STUDENT_MSG,
    };
  }
}

export async function adminDeleteUserRemoteArchives(targetUserId: string): Promise<RemoteDeleteResult> {
  try {
    const res = await callArchiveWebhook<WebhookResponse>(
      'admin_delete_user_archives',
      { targetUserId },
      { timeoutMs: 35_000 }
    );
    if (!res.ok) {
      return {
        ok: false,
        status: res.status === 'pending' ? 'pending' : 'error',
        deletedFileCount: Number(res.deletedFileCount ?? 0),
        deletedRowCount: Number(res.deletedRowCount ?? 0),
        pendingFileCount: Number(res.pendingFileCount ?? 0),
        pendingRowCount: Number(res.pendingRowCount ?? 0),
        pendingId: typeof res.pendingId === 'string' ? res.pendingId : undefined,
        message: String(res.error ?? 'Remote deletion failed.'),
      };
    }
    const status = res.status === 'pending' ? 'pending' : 'deleted';
    return {
      ok: true,
      status,
      deletedFileCount: Number(res.deletedFileCount ?? 0),
      deletedRowCount: Number(res.deletedRowCount ?? 0),
      pendingFileCount: Number(res.pendingFileCount ?? 0),
      pendingRowCount: Number(res.pendingRowCount ?? 0),
      pendingId: typeof res.pendingId === 'string' ? res.pendingId : undefined,
      message: typeof res.message === 'string' ? res.message : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      deletedFileCount: 0,
      deletedRowCount: 0,
      pendingFileCount: 0,
      pendingRowCount: 0,
      message: err instanceof Error ? err.message : 'Could not reach archive service.',
    };
  }
}

export async function adminListArchive(params: {
  category: ArchiveCategory;
  search?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<ArchiveListResult> {
  const res = await callArchiveWebhook<WebhookResponse>(
    'list_archive',
    {
      category: params.category,
      search: params.search ?? '',
      status: params.status ?? '',
      dateFrom: params.dateFrom ?? '',
      dateTo: params.dateTo ?? '',
    },
    { timeoutMs: 30_000 }
  );
  if (!res.ok) {
    throw new Error(String(res.error ?? 'Failed to load archive records.'));
  }
  return {
    ok: true,
    rows: Array.isArray(res.rows) ? (res.rows as ArchiveSheetRow[]) : [],
    pendingDeletions: Array.isArray(res.pendingDeletions) ? (res.pendingDeletions as PendingDeletionRecord[]) : [],
    links: (res.links as LinkHistorySummary | null) ?? null,
    warnings: Array.isArray(res.warnings) ? res.warnings.map(String) : [],
  };
}

export async function adminGetArchivedPdf(params: {
  category: ArchiveCategory;
  driveFileId: string;
}): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  const res = await callArchiveWebhook<WebhookResponse>(
    'get_pdf',
    {
      category: params.category,
      fileId: params.driveFileId,
    },
    { timeoutMs: 35_000 }
  );
  if (!res.ok || typeof res.pdfBase64 !== 'string') {
    throw new Error(String(res.error ?? 'Failed to stream archived PDF.'));
  }
  const mimeType = typeof res.mimeType === 'string' ? res.mimeType : 'application/pdf';
  const filename = typeof res.filename === 'string' ? res.filename : `counselling-${params.driveFileId}.pdf`;
  return {
    blob: base64ToBlob(res.pdfBase64, mimeType),
    filename,
    mimeType,
  };
}

export async function adminVerifyArchiveLink(params: {
  targetType: 'before_folder' | 'after_folder' | 'sheet';
  value: string;
  overrideUrl?: string;
}): Promise<ArchiveVerifyResult> {
  const parsedId = extractGoogleResourceId(params.value);
  if (!parsedId) {
    return {
      ok: false,
      targetType: params.targetType,
      parsedId: '',
      error: 'Could not extract a valid Google ID from that value.',
    };
  }
  const res = await callArchiveWebhook<WebhookResponse>(
    'verify_link',
    {
      targetType: params.targetType,
      value: parsedId,
    },
    { timeoutMs: 25_000, overrideUrl: params.overrideUrl }
  );
  if (!res.ok) {
    return {
      ok: false,
      targetType: params.targetType,
      parsedId,
      error: String(res.error ?? 'Verification failed.'),
    };
  }
  return {
    ok: true,
    targetType: params.targetType,
    parsedId: String(res.parsedId ?? parsedId),
    name: typeof res.name === 'string' ? res.name : undefined,
  };
}

export async function adminSaveArchiveLinks(params: {
  beforeFolderId: string;
  afterFolderId: string;
  spreadsheetId: string;
  overrideUrl?: string;
}): Promise<LinkHistorySummary> {
  const res = await callArchiveWebhook<WebhookResponse>(
    'save_links',
    {
      beforeFolderId: extractGoogleResourceId(params.beforeFolderId),
      afterFolderId: extractGoogleResourceId(params.afterFolderId),
      spreadsheetId: extractGoogleResourceId(params.spreadsheetId),
    },
    { timeoutMs: 30_000, overrideUrl: params.overrideUrl }
  );
  if (!res.ok) {
    throw new Error(String(res.error ?? 'Could not save archive destination links.'));
  }
  return res.links as LinkHistorySummary;
}

export async function adminRunPendingDeletionsNow(): Promise<{
  ok: boolean;
  processed: number;
  resolved: number;
  remaining: number;
  pendingDeletions: PendingDeletionRecord[];
}> {
  const res = await callArchiveWebhook<WebhookResponse>(
    'run_pending_deletions',
    {},
    { timeoutMs: 35_000 }
  );
  if (!res.ok) {
    throw new Error(String(res.error ?? 'Failed to retry pending deletions.'));
  }
  return {
    ok: true,
    processed: Number(res.processed ?? 0),
    resolved: Number(res.resolved ?? 0),
    remaining: Number(res.remaining ?? 0),
    pendingDeletions: Array.isArray(res.pendingDeletions) ? (res.pendingDeletions as PendingDeletionRecord[]) : [],
  };
}
