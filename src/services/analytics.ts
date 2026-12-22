import {
  getAnalytics,
  isSupported,
  logEvent,
  setUserId,
  setUserProperties,
  type Analytics,
} from 'firebase/analytics';
import { app } from '../firebase';

const CONSENT_STORAGE_KEY = 'iatx_analytics_consent_v1';

export type AnalyticsConsent = 'granted' | 'denied' | 'unset';

let analyticsInstance: Analytics | null = null;
let initAttempted = false;

export function getAnalyticsConsent(): AnalyticsConsent {
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'granted' || val === 'denied') return val;
  } catch {
    // ignore storage access issues
  }
  return 'unset';
}

export function setAnalyticsConsent(consent: 'granted' | 'denied'): void {
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, consent);
  } catch {
    // ignore storage access issues
  }
  if (consent === 'granted') {
    void ensureAnalyticsReady();
  }
}

async function ensureAnalyticsReady(): Promise<Analytics | null> {
  if (getAnalyticsConsent() !== 'granted') return null;
  if (analyticsInstance) return analyticsInstance;
  if (initAttempted) return null;
  initAttempted = true;
  try {
    const supported = await isSupported();
    if (!supported) return null;
    analyticsInstance = getAnalytics(app);
    return analyticsInstance;
  } catch {
    return null;
  }
}

export async function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): Promise<void> {
  const analytics = await ensureAnalyticsReady();
  if (!analytics) return;
  try {
    logEvent(analytics, eventName, params);
  } catch {
    // analytics failures must never break UX
  }
}

export async function syncAnalyticsIdentity(
  uid: string | null,
  accountTier: 'anonymous' | 'registered_unverified' | 'authenticated' | 'subscriber'
): Promise<void> {
  const analytics = await ensureAnalyticsReady();
  if (!analytics) return;
  try {
    setUserId(analytics, uid ?? '');
    setUserProperties(analytics, { account_tier: accountTier });
  } catch {
    // non-fatal
  }
}
