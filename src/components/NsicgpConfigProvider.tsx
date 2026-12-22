import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { PAYMENT_CONFIG } from '../config/paymentConfig';
import { db } from '../firebase';

export type NsicgpButtonMode = 'advance_booking' | 'book_now';

export interface NsicgpSiteConfig {
  priceInr: number;
  buttonMode: NsicgpButtonMode;
  showDiscountBadge: boolean;
  discountPercent: number;
}

export const DEFAULT_NSICGP_CONFIG: NsicgpSiteConfig = {
  priceInr: PAYMENT_CONFIG.product.amountInr,
  buttonMode: 'advance_booking',
  showDiscountBadge: false,
  discountPercent: 0,
};

const STORAGE_KEY = 'iatx_nsicgp_site_config_v1';

function sanitizeConfig(raw: unknown): NsicgpSiteConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_NSICGP_CONFIG;
  const x = raw as Record<string, unknown>;
  const priceInr =
    typeof x.priceInr === 'number' && Number.isFinite(x.priceInr) && x.priceInr >= 1 && x.priceInr <= 99999
      ? Math.round(x.priceInr)
      : DEFAULT_NSICGP_CONFIG.priceInr;
  const buttonMode: NsicgpButtonMode =
    x.buttonMode === 'book_now' ? 'book_now' : 'advance_booking';
  const showDiscountBadge = Boolean(x.showDiscountBadge);
  const discountPercent =
    typeof x.discountPercent === 'number' &&
    Number.isFinite(x.discountPercent) &&
    x.discountPercent >= 0 &&
    x.discountPercent <= 99
      ? Math.round(x.discountPercent)
      : 0;
  return { priceInr, buttonMode, showDiscountBadge, discountPercent };
}

function readCachedConfig(): NsicgpSiteConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NSICGP_CONFIG;
    return sanitizeConfig(JSON.parse(raw));
  } catch {
    return DEFAULT_NSICGP_CONFIG;
  }
}

function writeCachedConfig(config: NsicgpSiteConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

interface NsicgpConfigContextValue {
  config: NsicgpSiteConfig;
  priceLabel: string;
  buttonLabel: string;
  buttonFullLabel: string;
  refreshConfig: () => Promise<void>;
  applyLocalConfig: (next: NsicgpSiteConfig) => void;
}

const NsicgpConfigContext = createContext<NsicgpConfigContextValue | null>(null);

export function NsicgpConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<NsicgpSiteConfig>(() => readCachedConfig());

  const applyLocalConfig = useCallback((next: NsicgpSiteConfig) => {
    const clean = sanitizeConfig(next);
    setConfig(clean);
    writeCachedConfig(clean);
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'siteConfig', 'nsicgp'));
      if (snap.exists()) {
        const clean = sanitizeConfig(snap.data());
        setConfig(clean);
        writeCachedConfig(clean);
      }
    } catch {
      // Safe fallback to cached or default config so the site never breaks.
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
  }, [refreshConfig]);

  const value = useMemo<NsicgpConfigContextValue>(() => {
    const priceLabel = `₹${config.priceInr}`;
    const buttonLabel = config.buttonMode === 'book_now' ? 'Book Now' : 'Advance Book';
    const buttonFullLabel = `${buttonLabel} (${priceLabel})`;
    return {
      config,
      priceLabel,
      buttonLabel,
      buttonFullLabel,
      refreshConfig,
      applyLocalConfig,
    };
  }, [config, refreshConfig, applyLocalConfig]);

  return (
    <NsicgpConfigContext.Provider value={value}>
      {children}
    </NsicgpConfigContext.Provider>
  );
}

export function useNsicgpConfig(): NsicgpConfigContextValue {
  const ctx = useContext(NsicgpConfigContext);
  if (!ctx) {
    return {
      config: DEFAULT_NSICGP_CONFIG,
      priceLabel: `₹${DEFAULT_NSICGP_CONFIG.priceInr}`,
      buttonLabel: 'Advance Book',
      buttonFullLabel: `Advance Book (₹${DEFAULT_NSICGP_CONFIG.priceInr})`,
      refreshConfig: async () => {},
      applyLocalConfig: () => {},
    };
  }
  return ctx;
}
