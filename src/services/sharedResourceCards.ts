import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type ResourceCardDesign = 'banner' | 'compact' | 'split' | 'toggle';
export type ResourceCardTheme = 'white' | 'dark';
export type ResourceCardAudience = 'selected' | 'all_users' | 'all_subscribers';

export interface ResourceCardButton {
  id: string;
  label: string;
  note: string;
  url: string;
}

export interface SharedResourceCard {
  id: string;
  title: string;
  description: string;
  design: ResourceCardDesign;
  theme: ResourceCardTheme;
  audience: ResourceCardAudience;
  recipientIds: string[];
  buttons: ResourceCardButton[];
  createdBy: string;
  createdAt?: Timestamp | Date | null;
}

export interface CreateSharedResourceCardInput {
  adminUid: string;
  title: string;
  description: string;
  design: ResourceCardDesign;
  theme: ResourceCardTheme;
  audience: ResourceCardAudience;
  recipientIds: string[];
  buttons: ResourceCardButton[];
}

function getCreatedAtMillis(val: SharedResourceCard['createdAt']): number {
  if (!val) return 0;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (val instanceof Date) {
    return val.getTime();
  }
  return 0;
}

function sanitizeCardDoc(id: string, data: Record<string, unknown>): SharedResourceCard {
  const rawButtons = Array.isArray(data.buttons) ? data.buttons : [];
  const buttons: ResourceCardButton[] = rawButtons
    .slice(0, 3)
    .map((item, idx) => {
      const b = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      return {
        id: typeof b.id === 'string' && b.id.trim() ? b.id.trim().slice(0, 40) : `btn_${idx + 1}`,
        label: typeof b.label === 'string' ? b.label.trim().slice(0, 60) : 'Open Link',
        note: typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '',
        url: typeof b.url === 'string' ? b.url.trim().slice(0, 512) : '',
      };
    })
    .filter((b) => /^https:\/\/.+/i.test(b.url));

  const design: ResourceCardDesign =
    data.design === 'compact' || data.design === 'split' || data.design === 'toggle'
      ? data.design
      : 'banner';
  const theme: ResourceCardTheme = data.theme === 'dark' ? 'dark' : 'white';
  const audience: ResourceCardAudience =
    data.audience === 'all_users' || data.audience === 'all_subscribers'
      ? data.audience
      : 'selected';

  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Shared Resource',
    description: typeof data.description === 'string' ? data.description : '',
    design,
    theme,
    audience,
    recipientIds: Array.isArray(data.recipientIds)
      ? data.recipientIds.filter((uid): uid is string => typeof uid === 'string')
      : [],
    buttons,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
  };
}

export function isValidResourceCardUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 512) return false;
  if (!/^https:\/\/.+/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const RESOURCE_POPUP_PREF_EVENT = 'iatx:resource-popup-pref';

function getResourcePopupMutedKey(uid: string): string {
  return `iatx_rb_popup_muted_${uid}`;
}

export function isResourcePopupMuted(uid: string): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getResourcePopupMutedKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function setResourcePopupMuted(uid: string, muted: boolean): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    if (muted) {
      window.localStorage.setItem(getResourcePopupMutedKey(uid), '1');
    } else {
      window.localStorage.removeItem(getResourcePopupMutedKey(uid));
    }
    window.dispatchEvent(
      new CustomEvent(RESOURCE_POPUP_PREF_EVENT, { detail: { uid, muted } })
    );
  } catch {
    // ignore storage errors (e.g. private browsing restrictions)
  }
}

export async function loadMySharedResourceCards(
  uid: string,
  isSubscribed: boolean
): Promise<SharedResourceCard[]> {
  if (!uid) return [];
  const col = collection(db, 'sharedResourceCards');
  const merged = new Map<string, SharedResourceCard>();

  const queries = [
    query(col, where('recipientIds', 'array-contains', uid), limit(50)),
    query(col, where('audience', '==', 'all_users'), limit(50)),
    ...(isSubscribed
      ? [query(col, where('audience', '==', 'all_subscribers'), limit(50))]
      : []),
  ];

  await Promise.all(
    queries.map(async (q) => {
      try {
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          merged.set(docSnap.id, sanitizeCardDoc(docSnap.id, docSnap.data()));
        }
      } catch {
        // Isolate individual query failures (e.g., unverified email on subscriber query)
      }
    })
  );

  return Array.from(merged.values()).sort(
    (a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt)
  );
}

export async function adminLoadAllSharedResourceCards(): Promise<SharedResourceCard[]> {
  const path = 'sharedResourceCards';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((docSnap) => sanitizeCardDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

export async function adminCreateSharedResourceCard(
  input: CreateSharedResourceCardInput
): Promise<SharedResourceCard> {
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 2 || title.length > 140) {
    throw new Error('Card title must be between 2 and 140 characters.');
  }
  if (description.length > 600) {
    throw new Error('Card description must be 600 characters or fewer.');
  }

  const cleanedButtons = input.buttons.slice(0, 3).map((btn, idx) => ({
    id: (btn.id || `btn_${idx + 1}`).trim().slice(0, 40),
    label: btn.label.trim().slice(0, 60),
    note: btn.note.trim().slice(0, 200),
    url: btn.url.trim(),
  }));

  if (cleanedButtons.length < 1 || cleanedButtons.length > 3) {
    throw new Error('Each card must include between 1 and 3 link buttons.');
  }

  for (let i = 0; i < cleanedButtons.length; i += 1) {
    const btn = cleanedButtons[i];
    if (!btn.label) {
      throw new Error(`Button ${i + 1} requires a button label.`);
    }
    if (!isValidResourceCardUrl(btn.url)) {
      throw new Error(`Button ${i + 1} requires a valid https:// URL.`);
    }
  }

  const uniqueRecipients =
    input.audience === 'selected'
      ? Array.from(new Set(input.recipientIds.map((id) => id.trim()).filter(Boolean))).slice(0, 500)
      : [];

  if (input.audience === 'selected' && uniqueRecipients.length === 0) {
    throw new Error('Select at least one user or choose a shortcut audience.');
  }

  const cardId = `rc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `sharedResourceCards/${cardId}`;

  const payload = {
    title,
    description,
    design: input.design,
    theme: input.theme,
    audience: input.audience,
    recipientIds: uniqueRecipients,
    buttons: cleanedButtons,
    createdBy: input.adminUid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sharedResourceCards', cardId), payload);
    return {
      id: cardId,
      title,
      description,
      design: input.design,
      theme: input.theme,
      audience: input.audience,
      recipientIds: uniqueRecipients,
      buttons: cleanedButtons,
      createdBy: input.adminUid,
      createdAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

export async function adminUpdateSharedResourceCardRecipients(
  cardId: string,
  audience: ResourceCardAudience,
  recipientIds: string[]
): Promise<{ audience: ResourceCardAudience; recipientIds: string[] }> {
  const uniqueRecipients =
    audience === 'selected'
      ? Array.from(new Set(recipientIds.map((id) => id.trim()).filter(Boolean))).slice(0, 500)
      : [];

  if (audience === 'selected' && uniqueRecipients.length === 0) {
    throw new Error('Select at least one user or choose a shortcut audience.');
  }

  const path = `sharedResourceCards/${cardId}`;
  try {
    await updateDoc(doc(db, 'sharedResourceCards', cardId), {
      audience,
      recipientIds: uniqueRecipients,
    });
    return { audience, recipientIds: uniqueRecipients };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminDeleteSharedResourceCard(cardId: string): Promise<void> {
  const path = `sharedResourceCards/${cardId}`;
  try {
    await deleteDoc(doc(db, 'sharedResourceCards', cardId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}
