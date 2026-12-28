import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  NOTICE_ALLOWED_INTERNAL_PAGE_IDS,
  NOTICE_THEME_CATALOG,
  sanitizeNoticeAssetKey,
  sanitizeNoticeCardLayout,
  sanitizeNoticeCardRadius,
  sanitizeNoticeCardSpan,
  sanitizeNoticeImageFit,
  sanitizeNoticeImagePosition,
  sanitizeNoticeImageSize,
  type NoticeButtonTargetType,
  type NoticeCardLayout,
  type NoticeCardRadius,
  type NoticeCardSpan,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
  type NoticeTheme,
} from '../config/noticeControlConfig';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type ResourceCardDesign = 'banner' | 'compact' | 'split' | 'toggle';
export type ResourceCardTheme = 'white' | 'dark' | NoticeTheme;
export type ResourceCardAudience = 'selected' | 'all_users' | 'all_subscribers';

const VALID_NOTICE_THEME_IDS = new Set<string>(NOTICE_THEME_CATALOG.map((t) => t.id));

export function sanitizeResourceCardTheme(raw: unknown): ResourceCardTheme {
  if (raw === 'white' || raw === 'dark') return raw;
  if (typeof raw === 'string' && VALID_NOTICE_THEME_IDS.has(raw)) {
    return raw as NoticeTheme;
  }
  return 'white';
}

export interface ResourceCardButton {
  id: string;
  label: string;
  note: string;
  url: string;
  targetType?: NoticeButtonTargetType;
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
  badgeLabel: string;
  expiresAt: Timestamp | Date | null;
  cardSpan: NoticeCardSpan;
  cardRadius: NoticeCardRadius;
  cardLayout: NoticeCardLayout;
  imageAssetKey: string;
  imageFit: NoticeImageFit;
  imageSize: NoticeImageSize;
  imagePosition: NoticeImagePosition;
  createdBy: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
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
  badgeLabel?: string;
  expiresAtDate?: Date | null;
  cardSpan?: NoticeCardSpan;
  cardRadius?: NoticeCardRadius;
  cardLayout?: NoticeCardLayout;
  imageAssetKey?: string;
  imageFit?: NoticeImageFit;
  imageSize?: NoticeImageSize;
  imagePosition?: NoticeImagePosition;
}

export type UpdateSharedResourceCardInput = Omit<CreateSharedResourceCardInput, 'adminUid'>;

function getTimeMillis(val?: Timestamp | Date | null): number {
  if (!val) return 0;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (val instanceof Date) {
    return val.getTime();
  }
  return 0;
}

export function isResourceCardExpired(card: Pick<SharedResourceCard, 'expiresAt'>): boolean {
  if (!card.expiresAt) return false;
  const ms = getTimeMillis(card.expiresAt);
  return ms > 0 && ms <= Date.now();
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

export function isValidResourceCardTarget(
  rawUrl: string,
  targetType: NoticeButtonTargetType = 'external'
): boolean {
  if (targetType === 'internal') {
    return NOTICE_ALLOWED_INTERNAL_PAGE_IDS.has(rawUrl.trim());
  }
  return isValidResourceCardUrl(rawUrl);
}

function sanitizeCardDoc(id: string, data: Record<string, unknown>): SharedResourceCard {
  const rawButtons = Array.isArray(data.buttons) ? data.buttons : [];
  const buttons: ResourceCardButton[] = rawButtons
    .slice(0, 3)
    .map((item, idx) => {
      const b = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const targetType: NoticeButtonTargetType =
        b.targetType === 'internal' ? 'internal' : 'external';
      return {
        id: typeof b.id === 'string' && b.id.trim() ? b.id.trim().slice(0, 40) : `btn_${idx + 1}`,
        label: typeof b.label === 'string' ? b.label.trim().slice(0, 60) : 'Open Link',
        note: typeof b.note === 'string' ? b.note.trim().slice(0, 200) : '',
        url: typeof b.url === 'string' ? b.url.trim().slice(0, 512) : '',
        targetType,
      };
    })
    .filter((b) => isValidResourceCardTarget(b.url, b.targetType));

  const design: ResourceCardDesign =
    data.design === 'compact' || data.design === 'split' || data.design === 'toggle'
      ? data.design
      : 'banner';
  const theme = sanitizeResourceCardTheme(data.theme);
  const audience: ResourceCardAudience =
    data.audience === 'all_users' || data.audience === 'all_subscribers'
      ? data.audience
      : 'selected';

  const expiresAt =
    data.expiresAt instanceof Timestamp
      ? data.expiresAt
      : data.expiresAt instanceof Date
        ? data.expiresAt
        : null;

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
    badgeLabel: typeof data.badgeLabel === 'string' ? data.badgeLabel.trim().slice(0, 40) : '',
    expiresAt,
    cardSpan: sanitizeNoticeCardSpan(data.cardSpan),
    cardRadius: sanitizeNoticeCardRadius(data.cardRadius),
    cardLayout: sanitizeNoticeCardLayout(data.cardLayout),
    imageAssetKey: sanitizeNoticeAssetKey(data.imageAssetKey),
    imageFit: sanitizeNoticeImageFit(data.imageFit),
    imageSize: sanitizeNoticeImageSize(data.imageSize),
    imagePosition: sanitizeNoticeImagePosition(data.imagePosition),
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as Timestamp | undefined) ?? null,
    updatedAt: (data.updatedAt as Timestamp | undefined) ?? null,
  };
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

  return Array.from(merged.values())
    .filter((card) => !isResourceCardExpired(card))
    .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
}

export async function adminLoadAllSharedResourceCards(): Promise<SharedResourceCard[]> {
  const path = 'sharedResourceCards';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((docSnap) => sanitizeCardDoc(docSnap.id, docSnap.data()))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    throw err;
  }
}

function validateAndNormalizeCardFields(input: UpdateSharedResourceCardInput) {
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 2 || title.length > 140) {
    throw new Error('Card title must be between 2 and 140 characters.');
  }
  if (description.length > 600) {
    throw new Error('Card description must be 600 characters or fewer.');
  }

  const cleanedButtons: ResourceCardButton[] = input.buttons.slice(0, 3).map((btn, idx) => {
    const targetType: NoticeButtonTargetType =
      btn.targetType === 'internal' ? 'internal' : 'external';
    return {
      id: (btn.id || `btn_${idx + 1}`).trim().slice(0, 40),
      label: btn.label.trim().slice(0, 60),
      note: btn.note.trim().slice(0, 200),
      url: btn.url.trim().slice(0, 512),
      targetType,
    };
  });

  if (cleanedButtons.length < 1 || cleanedButtons.length > 3) {
    throw new Error('Each card must include between 1 and 3 action buttons.');
  }

  for (let i = 0; i < cleanedButtons.length; i += 1) {
    const btn = cleanedButtons[i];
    if (!btn.label) {
      throw new Error(`Button ${i + 1} requires a button label.`);
    }
    if (!isValidResourceCardTarget(btn.url, btn.targetType)) {
      throw new Error(
        btn.targetType === 'internal'
          ? `Button ${i + 1} requires a valid internal portal page.`
          : `Button ${i + 1} requires a valid https:// URL.`
      );
    }
  }

  const uniqueRecipients =
    input.audience === 'selected'
      ? Array.from(new Set(input.recipientIds.map((id) => id.trim()).filter(Boolean))).slice(0, 500)
      : [];

  if (input.audience === 'selected' && uniqueRecipients.length === 0) {
    throw new Error('Select at least one user or choose a shortcut audience.');
  }

  const expiresAtTs =
    input.expiresAtDate instanceof Date && !Number.isNaN(input.expiresAtDate.getTime())
      ? Timestamp.fromDate(input.expiresAtDate)
      : null;

  return {
    title,
    description,
    design: input.design,
    theme: sanitizeResourceCardTheme(input.theme),
    audience: input.audience,
    recipientIds: uniqueRecipients,
    buttons: cleanedButtons,
    badgeLabel: (input.badgeLabel ?? '').trim().slice(0, 40),
    expiresAt: expiresAtTs,
    cardSpan: sanitizeNoticeCardSpan(input.cardSpan),
    cardRadius: sanitizeNoticeCardRadius(input.cardRadius),
    cardLayout: sanitizeNoticeCardLayout(input.cardLayout),
    imageAssetKey: sanitizeNoticeAssetKey(input.imageAssetKey),
    imageFit: sanitizeNoticeImageFit(input.imageFit),
    imageSize: sanitizeNoticeImageSize(input.imageSize),
    imagePosition: sanitizeNoticeImagePosition(input.imagePosition),
  };
}

export async function adminCreateSharedResourceCard(
  input: CreateSharedResourceCardInput
): Promise<SharedResourceCard> {
  const fields = validateAndNormalizeCardFields(input);
  const cardId = `rc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `sharedResourceCards/${cardId}`;

  const payload = {
    ...fields,
    createdBy: input.adminUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sharedResourceCards', cardId), payload);
    return {
      id: cardId,
      ...fields,
      createdBy: input.adminUid,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

export async function adminUpdateSharedResourceCard(
  cardId: string,
  input: UpdateSharedResourceCardInput
): Promise<Omit<SharedResourceCard, 'id' | 'createdBy' | 'createdAt'>> {
  const fields = validateAndNormalizeCardFields(input);
  const path = `sharedResourceCards/${cardId}`;
  try {
    await updateDoc(doc(db, 'sharedResourceCards', cardId), {
      ...fields,
      updatedAt: serverTimestamp(),
    });
    return {
      ...fields,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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
