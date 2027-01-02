import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { PageId } from '../data/iatxPortalData';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type SwappableSlotId = 'institutes' | 'internship-hunt' | 'college-space';

export interface CareerGate {
  enabled: boolean;
  closesAt: string | null;
  version: number;
}

export interface NavItemConfig {
  slotId: string;
  targetPage: PageId;
  label: string;
  isSwappable: boolean;
  allowedTargets?: PageId[];
}

export interface NavbarConfig {
  items: NavItemConfig[];
  careerGate?: CareerGate;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const SWAPPABLE_SLOT_TARGET_LABELS: Record<string, string> = {
  institutes: 'Institutes',
  'internship-hunt': 'Internship Hunt',
  'college-space': 'College Space',
  career: 'Career',
  'rank-predictor': 'Rank Predictor',
  'college-decider': 'College Decider',
};

export const DEFAULT_NAVBAR_ITEMS: NavItemConfig[] = [
  {
    slotId: 'home',
    targetPage: 'home',
    label: 'Home',
    isSwappable: false,
  },
  {
    slotId: 'counselling',
    targetPage: 'counselling',
    label: 'IISER Counselling',
    isSwappable: false,
  },
  {
    slotId: 'institutes',
    targetPage: 'institutes',
    label: 'Institutes',
    isSwappable: true,
    allowedTargets: ['institutes', 'rank-predictor', 'college-decider'],
  },
  {
    slotId: 'internship-hunt',
    targetPage: 'internship-hunt',
    label: 'Internship Hunt',
    isSwappable: true,
    allowedTargets: ['internship-hunt', 'rank-predictor', 'college-decider'],
  },
  {
    slotId: 'notice-board',
    targetPage: 'notice-board',
    label: 'Notice Board',
    isSwappable: false,
  },
  {
    slotId: 'college-space',
    targetPage: 'college-space',
    label: 'College Space',
    isSwappable: true,
    allowedTargets: ['college-space', 'career', 'rank-predictor', 'college-decider'],
  },
  {
    slotId: 'subscription',
    targetPage: 'subscription',
    label: 'Subscription',
    isSwappable: false,
  },
];

export const DEFAULT_CAREER_GATE: CareerGate = {
  enabled: false,
  closesAt: null,
  version: 0,
};

export const DEFAULT_NAVBAR_CONFIG: NavbarConfig = {
  items: DEFAULT_NAVBAR_ITEMS,
  careerGate: DEFAULT_CAREER_GATE,
};

const STORAGE_KEY = 'iatx_navbar_config_v1';

export function sanitizeCareerGate(raw: unknown): CareerGate {
  if (!raw || typeof raw !== 'object') return DEFAULT_CAREER_GATE;
  const g = raw as Partial<CareerGate>;
  return {
    enabled: Boolean(g.enabled),
    closesAt: typeof g.closesAt === 'string' && g.closesAt.trim() ? g.closesAt.trim().slice(0, 40) : null,
    version:
      typeof g.version === 'number' && Number.isInteger(g.version) && g.version >= 0
        ? g.version
        : 0,
  };
}

function isGateLive(gate?: CareerGate | null): boolean {
  if (!gate || !gate.enabled) return false;
  if (gate.closesAt) {
    const closesMs = Date.parse(gate.closesAt);
    if (!Number.isNaN(closesMs) && closesMs <= Date.now()) {
      return false;
    }
  }
  return true;
}

/** Helper to derive appropriate button label from target page or slot */
export function getNavTargetLabel(target: PageId, fallbackLabel?: string): string {
  if (SWAPPABLE_SLOT_TARGET_LABELS[target]) {
    return SWAPPABLE_SLOT_TARGET_LABELS[target];
  }
  if (fallbackLabel) return fallbackLabel;
  switch (target) {
    case 'home':
      return 'Home';
    case 'counselling':
      return 'IISER Counselling';
    case 'notice-board':
      return 'Notice Board';
    case 'subscription':
      return 'Subscription';
    case 'career':
      return 'Career';
    default:
      return target;
  }
}

/**
 * Sanitize and validate incoming navbar items array.
 * If `careerGate` is supplied and inactive/expired, any `'career'` slot target
 * automatically reverts to `'college-space'` so disabled Career leaves zero trace.
 */
export function sanitizeNavbarItems(
  rawItems: unknown,
  careerGate?: CareerGate | null
): NavItemConfig[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return DEFAULT_NAVBAR_ITEMS;
  }

  const careerAllowed = careerGate === undefined ? true : isGateLive(careerGate);
  const result: NavItemConfig[] = [];
  const validSlotIds = new Set(DEFAULT_NAVBAR_ITEMS.map((d) => d.slotId));
  const seenSlotIds = new Set<string>();

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Partial<NavItemConfig>;
    if (!r.slotId || typeof r.slotId !== 'string' || !validSlotIds.has(r.slotId)) continue;
    if (seenSlotIds.has(r.slotId)) continue; // avoid duplicates

    const def = DEFAULT_NAVBAR_ITEMS.find((d) => d.slotId === r.slotId);
    if (!def) continue;

    seenSlotIds.add(r.slotId);

    if (def.isSwappable) {
      const allowed = def.allowedTargets || [def.targetPage, 'rank-predictor', 'college-decider'];
      let target = (allowed.includes(r.targetPage as PageId) ? r.targetPage : def.targetPage) as PageId;
      if (target === 'career' && !careerAllowed) {
        target = def.targetPage; // auto-revert to college-space when Career is off/expired
      }
      result.push({
        slotId: def.slotId,
        targetPage: target,
        label: getNavTargetLabel(target, r.label || def.label),
        isSwappable: true,
        allowedTargets: allowed,
      });
    } else {
      result.push({
        slotId: def.slotId,
        targetPage: def.targetPage,
        label: def.label,
        isSwappable: false,
      });
    }
  }

  for (const def of DEFAULT_NAVBAR_ITEMS) {
    if (!seenSlotIds.has(def.slotId)) {
      result.push({ ...def });
    }
  }

  return result;
}

export function getCachedNavbarConfig(): NavbarConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        const careerGate = sanitizeCareerGate(parsed.careerGate);
        return {
          items: sanitizeNavbarItems(parsed.items, careerGate),
          careerGate,
          updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : undefined,
          updatedAt: parsed.updatedAt,
        };
      }
    }
  } catch {
    // ignore localStorage errors
  }
  return DEFAULT_NAVBAR_CONFIG;
}

export function cacheNavbarConfig(config: NavbarConfig): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: config.items,
        careerGate: config.careerGate || DEFAULT_CAREER_GATE,
        updatedBy: config.updatedBy,
        updatedAt: config.updatedAt,
      })
    );
  } catch {
    // ignore localStorage errors
  }
}

export async function loadNavbarConfig(): Promise<NavbarConfig> {
  const path = 'siteConfig/navbarConfig';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'navbarConfig'));
    if (snap.exists()) {
      const data = snap.data();
      const careerGate = sanitizeCareerGate(data.careerGate);
      const sanitized = sanitizeNavbarItems(data.items, careerGate);
      const config: NavbarConfig = {
        items: sanitized,
        careerGate,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
      cacheNavbarConfig(config);
      return config;
    }
  } catch (err) {
    console.error(`Firestore Error (${OperationType.GET} ${path}):`, err);
  }

  return getCachedNavbarConfig();
}

/** Subscribe to live real-time updates for navbar configuration (carries lightweight careerGate) */
export function subscribeNavbarConfig(
  onUpdate: (config: NavbarConfig) => void
): () => void {
  const path = 'siteConfig/navbarConfig';
  try {
    const ref = doc(db, 'siteConfig', 'navbarConfig');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const careerGate = sanitizeCareerGate(data.careerGate);
          const sanitized = sanitizeNavbarItems(data.items, careerGate);
          const config: NavbarConfig = {
            items: sanitized,
            careerGate,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            updatedAt: data.updatedAt,
          };
          cacheNavbarConfig(config);
          onUpdate(config);
        } else {
          onUpdate(DEFAULT_NAVBAR_CONFIG);
        }
      },
      (err) => {
        console.error(`Firestore Error (${OperationType.GET} ${path}):`, err);
        onUpdate(getCachedNavbarConfig());
      }
    );
  } catch (err) {
    console.error(`Firestore Error (${OperationType.GET} ${path}):`, err);
    onUpdate(getCachedNavbarConfig());
    return () => {};
  }
}

export async function adminSaveNavbarConfig(
  adminUid: string,
  items: NavItemConfig[],
  careerGate?: CareerGate
): Promise<NavbarConfig> {
  const gate = careerGate || getCachedNavbarConfig().careerGate || DEFAULT_CAREER_GATE;
  const sanitized = sanitizeNavbarItems(items, gate);
  const path = 'siteConfig/navbarConfig';

  const cleanItems = sanitized.map((item) => ({
    slotId: item.slotId,
    targetPage: item.targetPage,
    label: item.label,
    isSwappable: Boolean(item.isSwappable),
  }));

  const localConfig: NavbarConfig = {
    items: sanitized,
    careerGate: gate,
    updatedBy: adminUid,
    updatedAt: new Date().toISOString(),
  };

  cacheNavbarConfig(localConfig);

  try {
    const ref = doc(db, 'siteConfig', 'navbarConfig');
    await setDoc(
      ref,
      {
        items: cleanItems,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return {
      items: sanitized,
      careerGate: gate,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return localConfig;
  }
}
