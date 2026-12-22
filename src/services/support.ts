import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type FeedbackCategory = 'bug' | 'feature' | 'content' | 'counselling' | 'other';

export interface UserPaymentRecord {
  id: string;
  productId: string;
  amount: number;
  currency: string;
  provider: string;
  providerOrderId: string;
  status: string;
  createdAt?: unknown;
}

export interface UserSubscriptionRecord {
  id: string;
  productId: string;
  paymentId: string;
  status: string;
  startDate?: unknown;
  expiryDate?: unknown;
}

function makeSafeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

export async function submitEnquiry(input: {
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  const cleanName = input.name.trim().slice(0, 100);
  const cleanEmail = input.email.trim().slice(0, 254);
  const cleanMessage = input.message.trim().slice(0, 2000);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanMessage.length < 5) {
    throw new Error('Please enter a message of at least 5 characters.');
  }

  const docId = makeSafeDocId('enq');
  const path = `enquiries/${docId}`;
  try {
    await setDoc(doc(db, 'enquiries', docId), {
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitFeedback(input: {
  userId: string | null;
  category: FeedbackCategory;
  message: string;
}): Promise<void> {
  const cleanMessage = input.message.trim().slice(0, 2000);
  if (cleanMessage.length < 5) {
    throw new Error('Please enter feedback of at least 5 characters.');
  }
  const docId = makeSafeDocId('fb');
  const path = `feedback/${docId}`;
  try {
    await setDoc(doc(db, 'feedback', docId), {
      userId: input.userId ?? '',
      category: input.category,
      message: cleanMessage,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadUserSubscriptions(uid: string): Promise<UserSubscriptionRecord[]> {
  const path = 'subscriptions';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        productId: String(data.productId ?? ''),
        paymentId: String(data.paymentId ?? ''),
        status: String(data.status ?? ''),
        startDate: data.startDate,
        expiryDate: data.expiryDate,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserPayments(uid: string): Promise<UserPaymentRecord[]> {
  const path = 'payments';
  try {
    const q = query(collection(db, path), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        productId: String(data.productId ?? ''),
        amount: typeof data.amount === 'number' ? data.amount : 0,
        currency: String(data.currency ?? 'INR'),
        provider: String(data.provider ?? 'razorpay'),
        providerOrderId: String(data.providerOrderId ?? ''),
        status: String(data.status ?? 'pending'),
        createdAt: data.createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
