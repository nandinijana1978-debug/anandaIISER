import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { syncAnalyticsIdentity, trackEvent } from '../services/analytics';
import { loadUserSubscriptions, type UserSubscriptionRecord } from '../services/support';
import { clearDeciderMemoryCaches } from '../features/collegeDecider/storage';
import {
  CAREER_WORKSHOP_PRODUCT_ID,
  isUtcDateUnexpired,
  sanitizeEnrolledCareerTrackIds,
  type CareerTrackType,
} from '../services/career';

const MAX_DISPLAY_NAME_LEN = 120;
const MAX_EMAIL_LEN = 254;
const MAX_PHOTO_URL_LEN = 512;

export type AuthModalMode = 'login' | 'signup' | 'reset';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  subscriptionsLoaded: boolean;
  accountStatus: 'active' | 'pending_verification' | 'suspended';
  careerCertUnread: boolean;
  clearCareerCertUnread: () => Promise<void>;
  isAdmin: boolean;
  adminReady: boolean;
  authBusy: boolean;
  authError: string | null;
  authSuccessMessage: string | null;
  subscriptions: UserSubscriptionRecord[];
  hasActiveSubscription: (productId: string) => boolean;
  /** Separate helper strictly for Career Workshop Pass (career_workshops) using unified UTC expiry. */
  hasActiveWorkshopPass: () => boolean;
  enrolledCareerTrackIds: string[];
  /** True if student is explicitly enrolled in this track OR holds an active Workshop Pass for a workshop. */
  isEnrolledInCareerTrack: (trackId: string, trackType?: CareerTrackType) => boolean;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  authModalReason: string | null;
  openAuthModal: (mode?: AuthModalMode, reason?: string, onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshUserVerification: () => Promise<boolean>;
  refreshSubscriptions: () => Promise<UserSubscriptionRecord[]>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
  clearAuthSuccess: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function sanitizePhotoUrl(url: string | null): string {
  if (!url || !url.startsWith('https://')) return '';
  return url.slice(0, MAX_PHOTO_URL_LEN);
}

function mapFirebaseAuthError(err: unknown, method: 'google' | 'email' = 'email'): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  if (code) {
    console.warn('Firebase Auth error:', code, err);
  }
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in or Continue with Google.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/unauthorized-domain':
      return `Google Sign-In is not authorized for "${host}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return method === 'google'
        ? 'Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.'
        : 'Email/Password sign-in is not enabled in Firebase Console. Use Continue with Google above.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using another sign-in method. Sign in with that method first.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage/cookies required for Google Sign-In are blocked. Allow cookies/popups or open the app in a standalone tab.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and retry.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Allow popups for this site and click Continue with Google again.';
    case 'auth/internal-error':
      return 'Google Sign-In could not open cleanly (auth/internal-error). Allow popups/cookies or verify authorized domains in Firebase Console.';
    default:
      return code
        ? `Authentication could not be completed (${code}). Please try again.`
        : 'Authentication could not be completed. Please try again.';
  }
}

export function isSubscriptionUnexpired(expiryDate: unknown): boolean {
  if (!expiryDate || expiryDate === '') return true;
  if (typeof expiryDate === 'string') {
    const trimmed = expiryDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      return trimmed >= todayIso;
    }
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      return parsed >= Date.now() - 86400000;
    }
    return true;
  }
  if (
    typeof expiryDate === 'object' &&
    expiryDate !== null &&
    'toMillis' in expiryDate &&
    typeof (expiryDate as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (expiryDate as { toMillis: () => number }).toMillis() >= Date.now();
  }
  return true;
}

async function ensureUserProfile(
  user: User
): Promise<{
  status: 'active' | 'pending_verification' | 'suspended';
  careerCertUnread: boolean;
  enrolledCareerTrackIds: string[];
}> {
  if (!user.email) {
    return {
      status: user.emailVerified ? 'active' : 'pending_verification',
      careerCertUnread: false,
      enrolledCareerTrackIds: [],
    };
  }

  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  const displayName = (user.displayName ?? '').trim().slice(0, MAX_DISPLAY_NAME_LEN);
  const email = user.email.trim().slice(0, MAX_EMAIL_LEN);
  const photoURL = sanitizePhotoUrl(user.photoURL);
  const emailVerified = Boolean(user.emailVerified);
  const accountStatus = emailVerified ? 'active' : 'pending_verification';

  let exists = false;
  let careerCertUnread = false;
  let enrolledCareerTrackIds: string[] = [];
  try {
    const snap = await getDoc(profileRef);
    exists = snap.exists();
    if (exists) {
      const data = snap.data();
      careerCertUnread = Boolean(data?.careerCertUnread);
      enrolledCareerTrackIds = sanitizeEnrolledCareerTrackIds(data?.enrolledCareerTrackIds);
      if (data && data.accountStatus === 'suspended') {
        return { status: 'suspended', careerCertUnread, enrolledCareerTrackIds };
      }
      if (
        data &&
        data.displayName === displayName &&
        data.email === email &&
        data.photoURL === photoURL &&
        data.emailVerified === emailVerified &&
        data.accountStatus === accountStatus
      ) {
        return { status: accountStatus, careerCertUnread, enrolledCareerTrackIds };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  try {
    if (!exists) {
      await setDoc(profileRef, {
        ownerId: user.uid,
        uid: user.uid,
        displayName,
        email,
        photoURL,
        emailVerified,
        accountStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        emailVerified,
        accountStatus,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      exists ? OperationType.UPDATE : OperationType.CREATE,
      profilePath
    );
  }
  return { status: accountStatus, careerCertUnread, enrolledCareerTrackIds };
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [subscriptionsLoaded, setSubscriptionsLoaded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminReady, setAdminReady] = useState(false);
  const [accountStatus, setAccountStatus] = useState<'active' | 'pending_verification' | 'suspended'>('pending_verification');
  const [careerCertUnread, setCareerCertUnread] = useState(false);
  const [enrolledCareerTrackIds, setEnrolledCareerTrackIds] = useState<string[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessMessage, setAuthSuccessMessage] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<UserSubscriptionRecord[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const onSuccessCallbackRef = useRef<(() => void) | null>(null);

  const loadSubsForUser = useCallback(async (uid: string | null) => {
    if (!uid) {
      setSubscriptions([]);
      setSubscriptionsLoaded(true);
      return [];
    }
    try {
      const list = await loadUserSubscriptions(uid);
      setSubscriptions(list);
      setSubscriptionsLoaded(true);
      return list;
    } catch {
      setSubscriptions([]);
      setSubscriptionsLoaded(true);
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      clearDeciderMemoryCaches();
      setUser(nextUser);
      setAuthReady(true);
      setProfileReady(false);
      setSubscriptionsLoaded(false);
      setSubscriptions([]);
      setIsAdmin(false);
      setAdminReady(false);
      setAccountStatus(nextUser?.emailVerified ? 'active' : 'pending_verification');
      setCareerCertUnread(false);
      setEnrolledCareerTrackIds([]);

      if (nextUser) {
        let resolvedStatus: 'active' | 'pending_verification' | 'suspended' =
          nextUser.emailVerified ? 'active' : 'pending_verification';
        try {
          const profileResult = await ensureUserProfile(nextUser);
          resolvedStatus = profileResult.status;
          if (active) {
            setAccountStatus(resolvedStatus);
            setCareerCertUnread(profileResult.careerCertUnread);
            setEnrolledCareerTrackIds(profileResult.enrolledCareerTrackIds);
            setProfileReady(true);
          }
        } catch (err) {
          console.error('Failed to sync user profile:', err);
          if (active) setProfileReady(false);
        }

        const subs = await loadSubsForUser(nextUser.uid);
        const hasSub =
          Boolean(nextUser.emailVerified) &&
          resolvedStatus !== 'suspended' &&
          subs.some(
            (s) =>
              s.productId === 'nsicgp_season_2' &&
              s.status === 'active' &&
              isSubscriptionUnexpired(s.expiryDate)
          );
        void syncAnalyticsIdentity(
          nextUser.uid,
          hasSub
            ? 'subscriber'
            : nextUser.emailVerified
              ? 'authenticated'
              : 'registered_unverified'
        );

        if (nextUser.emailVerified) {
          try {
            await getDocs(query(collection(db, 'adminLogs'), limit(1)));
            if (active) setIsAdmin(true);
          } catch {
            if (active) setIsAdmin(false);
          } finally {
            if (active) setAdminReady(true);
          }
        } else if (active) {
          setIsAdmin(false);
          setAdminReady(true);
        }
      } else {
        setSubscriptions([]);
        setSubscriptionsLoaded(true);
        setAccountStatus('pending_verification');
        setIsAdmin(false);
        setAdminReady(true);
        void syncAnalyticsIdentity(null, 'anonymous');
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadSubsForUser]);

  // Live Firestore sync so admin subscription upgrades/revocations & account status updates
  // appear immediately in the student's account without waiting for a manual page reload.
  const activeUid = user?.uid ?? null;
  const activeEmailVerified = Boolean(user?.emailVerified);
  useEffect(() => {
    if (!authReady || !activeUid) return;

    const subsQuery = query(
      collection(db, 'subscriptions'),
      where('userId', '==', activeUid),
      limit(10)
    );
    const unsubSubs = onSnapshot(
      subsQuery,
      (snap) => {
        const liveList: UserSubscriptionRecord[] = snap.docs.map((d) => {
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
        setSubscriptions(liveList);
        setSubscriptionsLoaded(true);
        const hasSub =
          activeEmailVerified &&
          liveList.some(
            (s) =>
              s.productId === 'nsicgp_season_2' &&
              s.status === 'active' &&
              isSubscriptionUnexpired(s.expiryDate)
          );
        void syncAnalyticsIdentity(
          activeUid,
          hasSub
            ? 'subscriber'
            : activeEmailVerified
              ? 'authenticated'
              : 'registered_unverified'
        );
      },
      (err) => {
        console.warn('Live subscriptions sync warning:', err);
      }
    );

    const unsubProfile = onSnapshot(
      doc(db, 'users', activeUid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data?.accountStatus === 'suspended') {
          setAccountStatus('suspended');
        } else if (data?.accountStatus === 'active' || activeEmailVerified) {
          setAccountStatus('active');
        } else {
          setAccountStatus('pending_verification');
        }
        setCareerCertUnread(Boolean(data?.careerCertUnread));
        setEnrolledCareerTrackIds(sanitizeEnrolledCareerTrackIds(data?.enrolledCareerTrackIds));
        setProfileReady(true);
      },
      (err) => {
        console.warn('Live profile sync warning:', err);
      }
    );

    return () => {
      unsubSubs();
      unsubProfile();
    };
  }, [authReady, activeUid, activeEmailVerified]);

  const finishAuthSuccess = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
    const cb = onSuccessCallbackRef.current;
    onSuccessCallbackRef.current = null;
    if (cb) {
      window.setTimeout(cb, 80);
    }
  }, []);

  const openAuthModal = useCallback(
    (mode: AuthModalMode = 'login', reason?: string, onSuccess?: () => void) => {
      setAuthError(null);
      setAuthSuccessMessage(null);
      setAuthModalMode(mode);
      setAuthModalReason(reason ?? null);
      onSuccessCallbackRef.current = onSuccess ?? null;
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthError(null);
    setAuthSuccessMessage(null);
    onSuccessCallbackRef.current = null;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      void trackEvent('login', { method: 'google' });
      finishAuthSuccess();
      return true;
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return false;
      }
      setAuthError(mapFirebaseAuthError(err, 'google'));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [finishAuthSuccess]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      setAuthSuccessMessage(null);
      setAuthBusy(true);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        void trackEvent('login', { method: 'email' });
        finishAuthSuccess();
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    [finishAuthSuccess]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string): Promise<boolean> => {
      setAuthError(null);
      setAuthSuccessMessage(null);
      setAuthBusy(true);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const trimmedName = displayName.trim().slice(0, MAX_DISPLAY_NAME_LEN);
        if (trimmedName) {
          await updateProfile(cred.user, { displayName: trimmedName });
        }
        try {
          await sendEmailVerification(cred.user);
          setAuthSuccessMessage(
            'Account created! A verification email has been sent. Please verify your inbox before purchasing a paid guide.'
          );
        } catch {
          setAuthSuccessMessage(
            'Account created! Use "Resend verification email" below if you do not receive a link.'
          );
        }
        await ensureUserProfile(cred.user);
        void trackEvent('sign_up', { method: 'email' });
        return true;
      } catch (err) {
        setAuthError(mapFirebaseAuthError(err));
        return false;
      } finally {
        setAuthBusy(false);
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setAuthSuccessMessage(
        'If an account exists for that email, a password reset link has been sent.'
      );
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthSuccessMessage('Verification email sent. Please check your inbox and spam folder.');
      return true;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const refreshUserVerification = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      setUser({ ...refreshed } as User);
      const profileResult = await ensureUserProfile(refreshed);
      setAccountStatus(profileResult.status);
      setCareerCertUnread(profileResult.careerCertUnread);
      setProfileReady(true);
      if (refreshed.emailVerified) {
        setAuthSuccessMessage('Email verified! Your account is ready.');
        finishAuthSuccess();
        return true;
      }
      setAuthError('Email is still not verified. Please click the link sent to your inbox first.');
      return false;
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, [finishAuthSuccess]);

  const refreshSubscriptions = useCallback(async (): Promise<UserSubscriptionRecord[]> => {
    const current = auth.currentUser;
    if (current && !current.emailVerified) {
      try {
        await current.reload();
        if (current.emailVerified) {
          await current.getIdToken(true);
          setUser({ ...current } as User);
          const profileResult = await ensureUserProfile(current);
          setAccountStatus(profileResult.status);
          setCareerCertUnread(profileResult.careerCertUnread);
          setProfileReady(true);
        }
      } catch {
        // Ignore transient reload error and still refresh subscriptions
      }
    }
    return loadSubsForUser(auth.currentUser?.uid ?? null);
  }, [loadSubsForUser]);

  const hasActiveSubscription = useCallback(
    (productId: string) =>
      Boolean(user?.emailVerified) &&
      accountStatus !== 'suspended' &&
      subscriptions.some(
        (sub) =>
          sub.productId === productId &&
          sub.status === 'active' &&
          isSubscriptionUnexpired(sub.expiryDate)
      ),
    [user?.emailVerified, accountStatus, subscriptions]
  );

  const hasActiveWorkshopPass = useCallback(
    () =>
      Boolean(user) &&
      accountStatus !== 'suspended' &&
      subscriptions.some(
        (sub) =>
          sub.productId === CAREER_WORKSHOP_PRODUCT_ID &&
          sub.status === 'active' &&
          isUtcDateUnexpired(sub.expiryDate)
      ),
    [user, accountStatus, subscriptions]
  );

  const isEnrolledInCareerTrack = useCallback(
    (trackId: string, trackType?: CareerTrackType) => {
      if (!user || accountStatus === 'suspended') return false;
      if (enrolledCareerTrackIds.includes(trackId)) return true;
      if (trackType === 'workshop' && hasActiveWorkshopPass()) return true;
      return false;
    },
    [user, accountStatus, enrolledCareerTrackIds, hasActiveWorkshopPass]
  );

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setAuthSuccessMessage(null);
    setAuthBusy(true);
    try {
      await signOut(auth);
      clearDeciderMemoryCaches();
      setProfileReady(false);
      setIsAdmin(false);
      setCareerCertUnread(false);
      setEnrolledCareerTrackIds([]);
      setSubscriptions([]);
      setSubscriptionsLoaded(true);
      void trackEvent('logout');
    } catch {
      setAuthError('Could not sign out right now. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearCareerCertUnread = useCallback(async () => {
    setCareerCertUnread(false);
    if (!user?.uid) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        careerCertUnread: false,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Failed to clear careerCertUnread:', err);
    }
  }, [user?.uid]);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearAuthSuccess = useCallback(() => setAuthSuccessMessage(null), []);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      authReady,
      profileReady,
      subscriptionsLoaded,
      accountStatus,
      careerCertUnread,
      clearCareerCertUnread,
      isAdmin,
      adminReady,
      authBusy,
      authError,
      authSuccessMessage,
      subscriptions,
      hasActiveSubscription,
      hasActiveWorkshopPass,
      enrolledCareerTrackIds,
      isEnrolledInCareerTrack,
      authModalOpen,
      authModalMode,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      setAuthModalMode,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshUserVerification,
      refreshSubscriptions,
      signOutUser,
      clearAuthError,
      clearAuthSuccess,
    }),
    [
      user,
      authReady,
      profileReady,
      subscriptionsLoaded,
      accountStatus,
      careerCertUnread,
      clearCareerCertUnread,
      isAdmin,
      adminReady,
      authBusy,
      authError,
      authSuccessMessage,
      subscriptions,
      hasActiveSubscription,
      hasActiveWorkshopPass,
      enrolledCareerTrackIds,
      isEnrolledInCareerTrack,
      authModalOpen,
      authModalMode,
      authModalReason,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshUserVerification,
      refreshSubscriptions,
      signOutUser,
      clearAuthError,
      clearAuthSuccess,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
