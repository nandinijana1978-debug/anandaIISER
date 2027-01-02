import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import {
  sanitizeNoticeAssetKey,
  sanitizeNoticeAudience,
  sanitizeNoticeButtons,
  sanitizeNoticeCardLayout,
  sanitizeNoticeCardRadius,
  sanitizeNoticeCardSpan,
  sanitizeNoticeImageFit,
  sanitizeNoticeImagePosition,
  sanitizeNoticeImageSize,
  sanitizeNoticeTheme,
  type NoticeActionButton,
  type NoticeAudience,
  type NoticeCardLayout,
  type NoticeCardRadius,
  type NoticeCardSpan,
  type NoticeImageFit,
  type NoticeImagePosition,
  type NoticeImageSize,
  type NoticeTheme,
} from '../config/noticeControlConfig';
import { db, handleFirestoreError, isFirestoreOfflineError, OperationType } from '../firebase';

export type {
  NoticeActionButton,
  NoticeAudience,
  NoticeCardLayout,
  NoticeCardRadius,
  NoticeCardSpan,
  NoticeImageFit,
  NoticeImagePosition,
  NoticeImageSize,
  NoticeTheme,
};

export type NoticeCollectionName = 'notices' | 'restrictedNotices';

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'rejected' | 'suspended';
export type AccountStatus = 'pending_verification' | 'active' | 'suspended';
export type ResourceCategory =
  | 'counselling_guide'
  | 'official_link'
  | 'video'
  | 'checklist'
  | 'announcement'
  | 'template';
export type PaymentMethod = 'google_form' | 'razorpay_link' | 'upi_qr' | 'razorpay_checkout';

export interface AdminUserRow {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  accountStatus: AccountStatus;
  createdAt?: unknown;
  careerEnrollPending?: boolean;
  careerEnrollTrackId?: string;
  careerEnrollTrackTitle?: string;
  careerEnrollTrackType?: 'internship' | 'workshop' | '';
  careerEnrollClickedAt?: unknown;
  enrolledCareerTrackIds?: string[];
}

export interface PaymentClaimRecord {
  id: string;
  userId: string;
  userEmail: string;
  productId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  referenceId: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string;
  createdAt?: unknown;
  reviewedAt?: unknown;
}

export interface ManagedSubscription {
  subscriptionId: string;
  userId: string;
  productId: string;
  paymentId: string;
  status: SubscriptionStatus;
  startDate?: unknown;
  expiryDate: string;
  updatedBy: string;
  adminNote: string;
  updatedAt?: unknown;
}

export interface ResourceEntry {
  id: string;
  title: string;
  description: string;
  category: ResourceCategory;
  productId: 'free' | 'nsicgp_season_2';
  externalUrl: string;
  accessLevel: 'public' | 'subscriber';
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface AnnouncementEntry {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'subscribers';
  published: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface NoticeRecord {
  id: string;
  collectionName: NoticeCollectionName;
  title: string;
  description: string;
  link: string;
  theme: NoticeTheme;
  audience: NoticeAudience;
  isOffer: boolean;
  offerLabel: string;
  buttons: NoticeActionButton[];
  cardSpan: NoticeCardSpan;
  cardRadius: NoticeCardRadius;
  cardLayout: NoticeCardLayout;
  imageAssetKey: string;
  imageFit: NoticeImageFit;
  imageSize: NoticeImageSize;
  imagePosition: NoticeImagePosition;
  expiresAt: Timestamp | null;
  likesCount: number;
  dislikesCount: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NoticeReaction = 'like' | 'dislike' | null;

export interface AdminEnquiryRow {
  id: string;
  name: string;
  email: string;
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface AdminFeedbackRow {
  id: string;
  userId: string;
  category: string;
  message: string;
  createdAt?: unknown;
}

export interface AdminLogRow {
  id: string;
  adminUid: string;
  action: string;
  targetType: string;
  targetId: string;
  note: string;
  createdAt?: unknown;
}

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

export function formatFirestoreDate(value: unknown): string {
  if (!value) return '—';
  if (value instanceof Timestamp) {
    return value.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof value === 'string') return value;
  return '—';
}

// ---------- Student Operations ----------

export async function submitPaymentClaim(input: {
  userId: string;
  userEmail: string;
  method: PaymentMethod;
  referenceId: string;
  note: string;
}): Promise<string> {
  const referenceId = input.referenceId.trim().slice(0, 120);
  const note = input.note.trim().slice(0, 300);
  if (referenceId.length < 4) {
    throw new Error('Please enter a valid payment reference / transaction ID (min 4 characters).');
  }
  const claimId = makeDocId('claim');
  const path = `paymentClaims/${claimId}`;
  try {
    await setDoc(doc(db, 'paymentClaims', claimId), {
      userId: input.userId,
      userEmail: input.userEmail,
      productId: PAYMENT_CONFIG.product.id,
      amount: PAYMENT_CONFIG.product.amountInr,
      currency: PAYMENT_CONFIG.product.currency,
      method: input.method,
      referenceId,
      note,
      status: 'pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
    });
    return claimId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadMyPaymentClaims(uid: string): Promise<PaymentClaimRecord[]> {
  const path = 'paymentClaims';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        userEmail: String(data.userEmail ?? ''),
        productId: String(data.productId ?? ''),
        amount: typeof data.amount === 'number' ? data.amount : 0,
        currency: String(data.currency ?? 'INR'),
        method: (data.method as PaymentMethod) || 'upi_qr',
        referenceId: String(data.referenceId ?? ''),
        note: String(data.note ?? ''),
        status: (data.status as PaymentClaimRecord['status']) || 'pending',
        adminNote: String(data.adminNote ?? ''),
        reviewedBy: String(data.reviewedBy ?? ''),
        createdAt: data.createdAt,
        reviewedAt: data.reviewedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadStudentResources(hasActiveNsicgp: boolean): Promise<ResourceEntry[]> {
  const results: ResourceEntry[] = [];
  const seen = new Set<string>();

  const pushSnap = (docs: { id: string; data: () => Record<string, unknown> }[]) => {
    for (const d of docs) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      const data = d.data();
      results.push({
        id: d.id,
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        category: (data.category as ResourceCategory) || 'official_link',
        productId: data.productId === 'nsicgp_season_2' ? 'nsicgp_season_2' : 'free',
        externalUrl: String(data.externalUrl ?? ''),
        accessLevel: data.accessLevel === 'subscriber' ? 'subscriber' : 'public',
        published: Boolean(data.published),
        createdBy: String(data.createdBy ?? ''),
        createdAt: data.createdAt,
      });
    }
  };

  try {
    const publicQ = query(
      collection(db, 'resources'),
      where('published', '==', true),
      where('accessLevel', '==', 'public'),
      limit(30)
    );
    const pubSnap = await getDocs(publicQ);
    pushSnap(pubSnap.docs);

    if (hasActiveNsicgp) {
      const subQ = query(
        collection(db, 'resources'),
        where('published', '==', true),
        where('accessLevel', '==', 'subscriber'),
        where('productId', '==', 'nsicgp_season_2'),
        limit(30)
      );
      const subSnap = await getDocs(subQ);
      pushSnap(subSnap.docs);
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resources');
  }
}

export async function loadStudentAnnouncements(
  hasActiveNsicgp: boolean
): Promise<AnnouncementEntry[]> {
  const results: AnnouncementEntry[] = [];
  const seen = new Set<string>();
  const pushSnap = (docs: { id: string; data: () => Record<string, unknown> }[]) => {
    for (const d of docs) {
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      const data = d.data();
      results.push({
        id: d.id,
        title: String(data.title ?? ''),
        body: String(data.body ?? ''),
        audience: data.audience === 'subscribers' ? 'subscribers' : 'all',
        published: Boolean(data.published),
        createdBy: String(data.createdBy ?? ''),
        createdAt: data.createdAt,
      });
    }
  };
  try {
    const allQ = query(
      collection(db, 'announcements'),
      where('published', '==', true),
      where('audience', '==', 'all'),
      limit(20)
    );
    pushSnap((await getDocs(allQ)).docs);
    if (hasActiveNsicgp) {
      const subQ = query(
        collection(db, 'announcements'),
        where('published', '==', true),
        where('audience', '==', 'subscribers'),
        limit(20)
      );
      pushSnap((await getDocs(subQ)).docs);
    }
    return results;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      console.warn('Firestore offline while loading announcements.');
      return results;
    }
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

function parseNoticeDoc(
  id: string,
  x: Record<string, unknown>,
  collectionName: NoticeCollectionName
): NoticeRecord {
  const exp = x.expiresAt instanceof Timestamp ? x.expiresAt : null;
  const fallbackAudience: NoticeAudience =
    collectionName === 'restrictedNotices' ? 'signed_in' : 'all';
  const rawAudience = sanitizeNoticeAudience(x.audience);
  const audience: NoticeAudience =
    collectionName === 'restrictedNotices'
      ? rawAudience === 'subscribers'
        ? 'subscribers'
        : 'signed_in'
      : 'all';

  return {
    id,
    collectionName,
    title: String(x.title ?? ''),
    description: String(x.description ?? ''),
    link: String(x.link ?? ''),
    theme: sanitizeNoticeTheme(x.theme),
    audience: x.audience ? audience : fallbackAudience,
    isOffer: Boolean(x.isOffer),
    offerLabel: String(x.offerLabel ?? '').trim().slice(0, 40),
    buttons: sanitizeNoticeButtons(x.buttons),
    cardSpan: sanitizeNoticeCardSpan(x.cardSpan),
    cardRadius: sanitizeNoticeCardRadius(x.cardRadius),
    cardLayout: sanitizeNoticeCardLayout(x.cardLayout),
    imageAssetKey: sanitizeNoticeAssetKey(x.imageAssetKey),
    imageFit: sanitizeNoticeImageFit(x.imageFit),
    imageSize: sanitizeNoticeImageSize(x.imageSize),
    imagePosition: sanitizeNoticeImagePosition(x.imagePosition),
    expiresAt: exp,
    likesCount: typeof x.likesCount === 'number' && x.likesCount >= 0 ? Math.floor(x.likesCount) : 0,
    dislikesCount: typeof x.dislikesCount === 'number' && x.dislikesCount >= 0 ? Math.floor(x.dislikesCount) : 0,
    createdBy: String(x.createdBy ?? ''),
    createdAt: x.createdAt,
    updatedAt: x.updatedAt,
  };
}

function sortNoticesNewestFirst(rows: NoticeRecord[]): NoticeRecord[] {
  return [...rows].sort((a, b) => {
    const am = a.createdAt instanceof Timestamp ? a.createdAt.toMillis() : 0;
    const bm = b.createdAt instanceof Timestamp ? b.createdAt.toMillis() : 0;
    return bm - am;
  });
}

/**
 * Loads ONLY public active notices (`notices` collection).
 * Safe for anonymous visitors and the public homepage NoticeRibbon.
 */
export async function loadActiveNotices(): Promise<NoticeRecord[]> {
  const path = 'notices';
  try {
    const q = query(
      collection(db, path),
      where('expiresAt', '>', Timestamp.fromMillis(0)),
      orderBy('expiresAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    const nowMs = Date.now();
    const rows = snap.docs
      .map((d) => parseNoticeDoc(d.id, d.data() as Record<string, unknown>, 'notices'))
      .filter((n) => n.expiresAt !== null && n.expiresAt.toMillis() > nowMs);

    return sortNoticesNewestFirst(rows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Loads public notices PLUS any restricted offer notices the viewer is permitted to read
 * (enforced by Firestore Security Rules on /restrictedNotices).
 */
export async function loadBoardNotices(options: {
  includeSignedIn: boolean;
  includeSubscribers: boolean;
}): Promise<NoticeRecord[]> {
  const nowMs = Date.now();
  const tasks: Promise<NoticeRecord[]>[] = [loadActiveNotices()];

  if (options.includeSignedIn) {
    tasks.push(
      getDocs(
        query(
          collection(db, 'restrictedNotices'),
          where('audience', '==', 'signed_in'),
          limit(50)
        )
      )
        .then((snap) =>
          snap.docs
            .map((d) => parseNoticeDoc(d.id, d.data() as Record<string, unknown>, 'restrictedNotices'))
            .filter((n) => n.expiresAt !== null && n.expiresAt.toMillis() > nowMs)
        )
        .catch(() => [])
    );
  }

  if (options.includeSubscribers) {
    tasks.push(
      getDocs(
        query(
          collection(db, 'restrictedNotices'),
          where('audience', '==', 'subscribers'),
          limit(50)
        )
      )
        .then((snap) =>
          snap.docs
            .map((d) => parseNoticeDoc(d.id, d.data() as Record<string, unknown>, 'restrictedNotices'))
            .filter((n) => n.expiresAt !== null && n.expiresAt.toMillis() > nowMs)
        )
        .catch(() => [])
    );
  }

  const results = await Promise.all(tasks);
  const dedup = new Map<string, NoticeRecord>();
  for (const list of results) {
    for (const item of list) {
      dedup.set(`${item.collectionName}:${item.id}`, item);
    }
  }
  return sortNoticesNewestFirst(Array.from(dedup.values()));
}

// ---------- Admin Operations (Enforced strictly by Firestore Rules isAdmin()) ----------

export async function loadAdminOverviewData(): Promise<{
  users: AdminUserRow[];
  claims: PaymentClaimRecord[];
  subscriptions: ManagedSubscription[];
  resources: ResourceEntry[];
  announcements: AnnouncementEntry[];
  notices: NoticeRecord[];
  enquiries: AdminEnquiryRow[];
  feedback: AdminFeedbackRow[];
  logs: AdminLogRow[];
}> {
  const [
    usersSnap,
    claimsSnap,
    subsSnap,
    resSnap,
    annSnap,
    noticeSnap,
    restrictedNoticeSnap,
    enqSnap,
    fbSnap,
    logSnap,
  ] = await Promise.all([
    getDocs(query(collection(db, 'users'), limit(250))),
    getDocs(query(collection(db, 'paymentClaims'), limit(250))),
    getDocs(query(collection(db, 'subscriptions'), limit(250))),
    getDocs(query(collection(db, 'resources'), limit(100))),
    getDocs(query(collection(db, 'announcements'), limit(50))),
    getDocs(query(collection(db, 'notices'), limit(100))),
    getDocs(query(collection(db, 'restrictedNotices'), limit(100))),
    getDocs(query(collection(db, 'enquiries'), limit(100))),
    getDocs(query(collection(db, 'feedback'), limit(100))),
    getDocs(query(collection(db, 'adminLogs'), limit(50))),
  ]);

  return {
    users: usersSnap.docs.map((d) => {
      const x = d.data();
      return {
        uid: d.id,
        email: String(x.email ?? ''),
        displayName: String(x.displayName ?? ''),
        emailVerified: Boolean(x.emailVerified),
        accountStatus: (x.accountStatus as AccountStatus) || 'active',
        createdAt: x.createdAt,
        careerEnrollPending: Boolean(x.careerEnrollPending),
        careerEnrollTrackId: typeof x.careerEnrollTrackId === 'string' ? x.careerEnrollTrackId : '',
        careerEnrollTrackTitle:
          typeof x.careerEnrollTrackTitle === 'string' ? x.careerEnrollTrackTitle : '',
        careerEnrollTrackType:
          x.careerEnrollTrackType === 'internship' || x.careerEnrollTrackType === 'workshop'
            ? x.careerEnrollTrackType
            : '',
        careerEnrollClickedAt: x.careerEnrollClickedAt,
        enrolledCareerTrackIds: Array.isArray(x.enrolledCareerTrackIds)
          ? x.enrolledCareerTrackIds.filter((id): id is string => typeof id === 'string' && Boolean(id.trim())).slice(0, 50)
          : [],
      };
    }),
    claims: claimsSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        userId: String(x.userId ?? ''),
        userEmail: String(x.userEmail ?? ''),
        productId: String(x.productId ?? ''),
        amount: typeof x.amount === 'number' ? x.amount : 0,
        currency: String(x.currency ?? 'INR'),
        method: (x.method as PaymentMethod) || 'upi_qr',
        referenceId: String(x.referenceId ?? ''),
        note: String(x.note ?? ''),
        status: (x.status as PaymentClaimRecord['status']) || 'pending',
        adminNote: String(x.adminNote ?? ''),
        reviewedBy: String(x.reviewedBy ?? ''),
        createdAt: x.createdAt,
        reviewedAt: x.reviewedAt,
      };
    }),
    subscriptions: subsSnap.docs.map((d) => {
      const x = d.data();
      return {
        subscriptionId: d.id,
        userId: String(x.userId ?? ''),
        productId: String(x.productId ?? ''),
        paymentId: String(x.paymentId ?? ''),
        status: (x.status as SubscriptionStatus) || 'pending',
        startDate: x.startDate,
        expiryDate: String(x.expiryDate ?? ''),
        updatedBy: String(x.updatedBy ?? ''),
        adminNote: String(x.adminNote ?? ''),
        updatedAt: x.updatedAt,
      };
    }),
    resources: resSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title ?? ''),
        description: String(x.description ?? ''),
        category: (x.category as ResourceCategory) || 'official_link',
        productId: x.productId === 'nsicgp_season_2' ? 'nsicgp_season_2' : 'free',
        externalUrl: String(x.externalUrl ?? ''),
        accessLevel: x.accessLevel === 'subscriber' ? 'subscriber' : 'public',
        published: Boolean(x.published),
        createdBy: String(x.createdBy ?? ''),
        createdAt: x.createdAt,
      };
    }),
    announcements: annSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        title: String(x.title ?? ''),
        body: String(x.body ?? ''),
        audience: x.audience === 'subscribers' ? 'subscribers' : 'all',
        published: Boolean(x.published),
        createdBy: String(x.createdBy ?? ''),
        createdAt: x.createdAt,
      };
    }),
    notices: sortNoticesNewestFirst([
      ...noticeSnap.docs.map((d) => parseNoticeDoc(d.id, d.data() as Record<string, unknown>, 'notices')),
      ...restrictedNoticeSnap.docs.map((d) =>
        parseNoticeDoc(d.id, d.data() as Record<string, unknown>, 'restrictedNotices')
      ),
    ]),
    enquiries: enqSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        name: String(x.name ?? ''),
        email: String(x.email ?? ''),
        message: String(x.message ?? ''),
        status: (x.status as AdminEnquiryRow['status']) || 'new',
        createdAt: x.createdAt,
      };
    }),
    feedback: fbSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        userId: String(x.userId ?? ''),
        category: String(x.category ?? 'other'),
        message: String(x.message ?? ''),
        createdAt: x.createdAt,
      };
    }),
    logs: logSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        adminUid: String(x.adminUid ?? ''),
        action: String(x.action ?? ''),
        targetType: String(x.targetType ?? ''),
        targetId: String(x.targetId ?? ''),
        note: String(x.note ?? ''),
        createdAt: x.createdAt,
      };
    }),
  };
}

export async function adminToggleUserStatus(
  adminUid: string,
  targetUid: string,
  nextStatus: AccountStatus
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', targetUid), {
    accountStatus: nextStatus,
    updatedAt: serverTimestamp(),
  });
  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: nextStatus === 'suspended' ? 'suspend_user' : 'reactivate_user',
    targetType: 'user',
    targetId: targetUid,
    note: `Account status changed to ${nextStatus}`,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminReviewPaymentClaim(input: {
  adminUid: string;
  claim: PaymentClaimRecord;
  decision: 'approved' | 'rejected';
  adminNote: string;
  expiryDate: string;
}): Promise<void> {
  const { adminUid, claim, decision, adminNote, expiryDate } = input;
  const cleanNote = adminNote.trim().slice(0, 400);
  const subId = `${claim.userId}_${claim.productId}`;
  const batch = writeBatch(db);

  batch.update(doc(db, 'paymentClaims', claim.id), {
    status: decision,
    adminNote: cleanNote,
    reviewedBy: adminUid,
    reviewedAt: serverTimestamp(),
  });

  if (decision === 'approved') {
    const cleanExpiry = expiryDate.trim().slice(0, 40) || '2027-08-31';
    const paymentId = makeDocId('pay');
    batch.set(doc(db, 'payments', paymentId), {
      paymentId,
      userId: claim.userId,
      productId: claim.productId,
      amount: claim.amount,
      currency: claim.currency,
      provider: claim.method === 'upi_qr' ? 'upi_manual' : 'razorpay',
      providerOrderId: claim.referenceId,
      verificationMode: 'manual_admin',
      verifiedBy: adminUid,
      status: 'verified',
      createdAt: serverTimestamp(),
      verifiedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'subscriptions', subId), {
      subscriptionId: subId,
      userId: claim.userId,
      productId: claim.productId,
      paymentId,
      status: 'active',
      startDate: serverTimestamp(),
      expiryDate: cleanExpiry,
      updatedBy: adminUid,
      adminNote: cleanNote || `Approved manual claim ${claim.referenceId}`,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(doc(db, 'subscriptions', subId), {
      subscriptionId: subId,
      userId: claim.userId,
      productId: claim.productId,
      paymentId: claim.id,
      status: 'rejected',
      startDate: serverTimestamp(),
      expiryDate: '',
      updatedBy: adminUid,
      adminNote: cleanNote || `Rejected manual claim ${claim.referenceId}`,
      updatedAt: serverTimestamp(),
    });
  }

  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: decision === 'approved' ? 'approve_payment_claim' : 'reject_payment_claim',
    targetType: 'paymentClaim',
    targetId: claim.id,
    note: cleanNote || `${decision} for ${claim.userEmail} (${claim.referenceId})`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptions/${subId}`);
  }
}

export async function adminUpsertSubscription(input: {
  adminUid: string;
  userId: string;
  productId: string;
  status: SubscriptionStatus;
  expiryDate: string;
  adminNote: string;
  paymentId?: string;
}): Promise<void> {
  const subId = `${input.userId}_${input.productId}`;
  const cleanNote = input.adminNote.trim().slice(0, 400);
  const paymentRef = (input.paymentId || 'admin_complimentary_grant').slice(0, 128);
  const cleanExpiry =
    input.status === 'active'
      ? input.expiryDate.trim().slice(0, 40) || '2027-08-31'
      : input.expiryDate.trim().slice(0, 40);
  const batch = writeBatch(db);
  batch.set(doc(db, 'subscriptions', subId), {
    subscriptionId: subId,
    userId: input.userId,
    productId: input.productId,
    paymentId: paymentRef,
    status: input.status,
    startDate: serverTimestamp(),
    expiryDate: cleanExpiry,
    updatedBy: input.adminUid,
    adminNote: cleanNote,
    updatedAt: serverTimestamp(),
  });
  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid: input.adminUid,
    action: `subscription_${input.status}`,
    targetType: 'subscription',
    targetId: subId,
    note: cleanNote || `Set status to ${input.status}`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptions/${subId}`);
  }
}

export async function adminSaveResource(
  adminUid: string,
  payload: Omit<ResourceEntry, 'id' | 'createdBy' | 'createdAt'>,
  existingId?: string
): Promise<void> {
  if (!payload.externalUrl.startsWith('https://')) {
    throw new Error('Resource URL must start with https://');
  }
  const id = existingId || makeDocId('res');
  if (existingId) {
    await updateDoc(doc(db, 'resources', id), {
      title: payload.title.trim().slice(0, 140),
      description: payload.description.trim().slice(0, 600),
      category: payload.category,
      productId: payload.productId,
      externalUrl: payload.externalUrl.trim().slice(0, 512),
      accessLevel: payload.accessLevel,
      published: payload.published,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(doc(db, 'resources', id), {
      title: payload.title.trim().slice(0, 140),
      description: payload.description.trim().slice(0, 600),
      category: payload.category,
      productId: payload.productId,
      externalUrl: payload.externalUrl.trim().slice(0, 512),
      accessLevel: payload.accessLevel,
      published: payload.published,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function adminDeleteResource(id: string): Promise<void> {
  await deleteDoc(doc(db, 'resources', id));
}

export async function adminSaveAnnouncement(
  adminUid: string,
  payload: Omit<AnnouncementEntry, 'id' | 'createdBy' | 'createdAt'>,
  existingId?: string
): Promise<void> {
  const id = existingId || makeDocId('ann');
  if (existingId) {
    await updateDoc(doc(db, 'announcements', id), {
      title: payload.title.trim().slice(0, 140),
      body: payload.body.trim().slice(0, 1500),
      audience: payload.audience,
      published: payload.published,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(doc(db, 'announcements', id), {
      title: payload.title.trim().slice(0, 140),
      body: payload.body.trim().slice(0, 1500),
      audience: payload.audience,
      published: payload.published,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  await deleteDoc(doc(db, 'announcements', id));
}

export interface NoticeSavePayload {
  title: string;
  description: string;
  link: string;
  theme: NoticeTheme;
  audience: NoticeAudience;
  isOffer: boolean;
  offerLabel: string;
  buttons: NoticeActionButton[];
  cardSpan: NoticeCardSpan;
  cardRadius: NoticeCardRadius;
  cardLayout: NoticeCardLayout;
  imageAssetKey: string;
  imageFit: NoticeImageFit;
  imageSize: NoticeImageSize;
  imagePosition: NoticeImagePosition;
  expiresAtDate: Date;
}

export async function adminSaveNotice(
  adminUid: string,
  payload: NoticeSavePayload,
  existing?: {
    id: string;
    collectionName: NoticeCollectionName;
    likesCount: number;
    dislikesCount: number;
  }
): Promise<void> {
  const title = payload.title.trim().slice(0, 160);
  const description = payload.description.trim().slice(0, 3000);
  const link = payload.link.trim().slice(0, 512);
  const audience = sanitizeNoticeAudience(payload.audience);
  const theme = sanitizeNoticeTheme(payload.theme);
  const isOffer = Boolean(payload.isOffer);
  const offerLabel = isOffer ? payload.offerLabel.trim().slice(0, 40) : '';
  const buttons = sanitizeNoticeButtons(payload.buttons);
  const cardSpan = sanitizeNoticeCardSpan(payload.cardSpan);
  const cardRadius = sanitizeNoticeCardRadius(payload.cardRadius);
  const cardLayout = sanitizeNoticeCardLayout(payload.cardLayout);
  const imageAssetKey = sanitizeNoticeAssetKey(payload.imageAssetKey);
  const imageFit = sanitizeNoticeImageFit(payload.imageFit);
  const imageSize = sanitizeNoticeImageSize(payload.imageSize);
  const imagePosition = sanitizeNoticeImagePosition(payload.imagePosition);

  if (title.length < 2) throw new Error('Notice title is required (min 2 characters).');
  if (description.length < 5) throw new Error('Notice description is required (min 5 characters).');
  if (link && !link.startsWith('https://')) {
    throw new Error('Optional link must start with https://');
  }
  if (!(payload.expiresAtDate instanceof Date) || Number.isNaN(payload.expiresAtDate.getTime())) {
    throw new Error('Please choose a valid expiry date or duration.');
  }
  const targetCollection: NoticeCollectionName =
    audience === 'all' ? 'notices' : 'restrictedNotices';
  const isMovingCollection = Boolean(existing && existing.collectionName !== targetCollection);

  if ((!existing || isMovingCollection) && payload.expiresAtDate.getTime() <= Date.now()) {
    throw new Error('Expiry date must be in the future.');
  }

  const expiresAt = Timestamp.fromDate(payload.expiresAtDate);
  const id = existing?.id || makeDocId('notice');

  const contentFields = {
    title,
    description,
    link,
    theme,
    audience,
    isOffer,
    offerLabel,
    buttons,
    cardSpan,
    cardRadius,
    cardLayout,
    imageAssetKey,
    imageFit,
    imageSize,
    imagePosition,
    expiresAt,
    updatedAt: serverTimestamp(),
  };

  if (existing && !isMovingCollection) {
    await updateDoc(doc(db, targetCollection, id), contentFields);
    return;
  }

  const batch = writeBatch(db);
  if (existing && isMovingCollection) {
    batch.delete(doc(db, existing.collectionName, existing.id));
  }
  batch.set(doc(db, targetCollection, id), {
    ...contentFields,
    likesCount: existing ? Math.max(0, Math.floor(existing.likesCount)) : 0,
    dislikesCount: existing ? Math.max(0, Math.floor(existing.dislikesCount)) : 0,
    createdBy: adminUid,
    createdAt: serverTimestamp(),
  });
  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: existing ? 'update_notice_audience' : 'publish_notice',
    targetType: 'notice',
    targetId: id,
    note: `${title} (${theme}, ${audience}, expires ${payload.expiresAtDate.toISOString().slice(0, 10)})`.slice(0, 400),
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function reactToNotice(
  noticeId: string,
  likeDelta: -1 | 0 | 1,
  dislikeDelta: -1 | 0 | 1,
  collectionName: NoticeCollectionName = 'notices'
): Promise<void> {
  const patch: Record<string, ReturnType<typeof increment>> = {};
  if (likeDelta !== 0) patch.likesCount = increment(likeDelta);
  if (dislikeDelta !== 0) patch.dislikesCount = increment(dislikeDelta);
  if (Object.keys(patch).length === 0) return;

  try {
    await updateDoc(doc(db, collectionName, noticeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${noticeId}`);
  }
}

export async function adminDeleteNotice(
  adminUid: string,
  id: string,
  title?: string,
  collectionName: NoticeCollectionName = 'notices'
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, collectionName, id));
  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: 'delete_notice',
    targetType: 'notice',
    targetId: id,
    note: title ? `Deleted notice: ${title}`.slice(0, 400) : 'Deleted notice',
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function adminUpdateEnquiryStatus(
  id: string,
  status: AdminEnquiryRow['status']
): Promise<void> {
  await updateDoc(doc(db, 'enquiries', id), { status });
}

export async function adminSaveNsicgpConfig(
  adminUid: string,
  payload: {
    priceInr: number;
    buttonMode: 'advance_booking' | 'book_now';
    showDiscountBadge: boolean;
    discountPercent: number;
  }
): Promise<{
  priceInr: number;
  buttonMode: 'advance_booking' | 'book_now';
  showDiscountBadge: boolean;
  discountPercent: number;
}> {
  const priceInr = Math.round(Number(payload.priceInr));
  if (!Number.isFinite(priceInr) || priceInr < 1 || priceInr > 99999) {
    throw new Error('Price must be a whole number between ₹1 and ₹99,999.');
  }
  const discountPercent = Math.round(Number(payload.discountPercent || 0));
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 99) {
    throw new Error('Discount percentage must be between 0 and 99.');
  }
  const buttonMode = payload.buttonMode === 'book_now' ? 'book_now' : 'advance_booking';
  const showDiscountBadge = Boolean(payload.showDiscountBadge);

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteConfig', 'nsicgp'), {
    priceInr,
    buttonMode,
    showDiscountBadge,
    discountPercent,
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  const logId = makeDocId('log');
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: 'update_nsicgp_config',
    targetType: 'siteConfig',
    targetId: 'nsicgp',
    note: `Price ₹${priceInr}, button=${buttonMode}, discount=${showDiscountBadge ? `${discountPercent}% ON` : 'HIDDEN'}`.slice(0, 400),
    createdAt: serverTimestamp(),
  });
  await batch.commit();

  return { priceInr, buttonMode, showDiscountBadge, discountPercent };
}

