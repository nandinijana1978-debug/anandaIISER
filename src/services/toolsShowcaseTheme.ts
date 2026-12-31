import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type HomeToolsCardKey =
  | 'nsicgp'
  | 'subscription'
  | 'institutes'
  | 'college-space'
  | 'rank-predictor';

export type HomeToolsCardThemeId = 'default' | 'obsidian-blue-shimmer';

export type HomeToolsShowcaseThemesMap = Record<HomeToolsCardKey, HomeToolsCardThemeId>;

export interface ToolsShowcaseSiteConfig {
  themes: HomeToolsShowcaseThemesMap;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const HOME_TOOLS_SHOWCASE_CARD_META: {
  key: HomeToolsCardKey;
  label: string;
  subline: string;
}[] = [
  {
    key: 'nsicgp',
    label: 'Counselling & NSICGP Guide',
    subline: 'Opens 7 June 2027 · Checklists & Preference PDF',
  },
  {
    key: 'subscription',
    label: 'Free vs. Paid Guide',
    subline: 'Clear Plan Breakdown · Free vs. NSICGP',
  },
  {
    key: 'institutes',
    label: 'Institutes Directory',
    subline: '12 Campuses · Cutoffs, Fees & Programs',
  },
  {
    key: 'college-space',
    label: 'College Space',
    subline: '10 Degrees · Roadmaps, Tools & CGPA',
  },
  {
    key: 'rank-predictor',
    label: 'IAT Rank Predictor',
    subline: '2027 Target Marks & Rank Estimate',
  },
];

export const DEFAULT_HOME_TOOLS_SHOWCASE_THEMES: HomeToolsShowcaseThemesMap = {
  nsicgp: 'default',
  subscription: 'default',
  institutes: 'default',
  'college-space': 'default',
  'rank-predictor': 'default',
};

export const DEFAULT_TOOLS_SHOWCASE_CONFIG: ToolsShowcaseSiteConfig = {
  themes: { ...DEFAULT_HOME_TOOLS_SHOWCASE_THEMES },
};

const STORAGE_KEY = 'iatx_home_tools_showcase_themes_v2';
const LEGACY_STORAGE_KEY = 'iatx_hero_tools_showcase_themes';
export const TOOLS_SHOWCASE_THEMES_UPDATED_EVENT = 'iatx:tools-showcase-themes-updated';

export function sanitizeHomeToolsShowcaseThemes(
  raw: unknown
): HomeToolsShowcaseThemesMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const mapCard = (val: unknown): HomeToolsCardThemeId =>
    val === 'obsidian-blue-shimmer' ? 'obsidian-blue-shimmer' : 'default';
  return {
    nsicgp: mapCard(obj.nsicgp),
    subscription: mapCard(obj.subscription),
    institutes: mapCard(obj.institutes),
    'college-space': mapCard(obj['college-space']),
    'rank-predictor': mapCard(obj['rank-predictor']),
  };
}

export async function loadToolsShowcaseThemesConfig(): Promise<ToolsShowcaseSiteConfig> {
  const path = 'siteConfig/toolsShowcaseThemes';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'toolsShowcaseThemes'));
    if (snap.exists()) {
      const data = snap.data();
      const themes = sanitizeHomeToolsShowcaseThemes(data.themes);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(themes));
      } catch {
        // Ignore storage quota/private mode error
      }
      return {
        themes,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      return {
        themes: sanitizeHomeToolsShowcaseThemes(JSON.parse(raw)),
      };
    }
  } catch {
    // Ignore storage read error
  }

  return {
    themes: { ...DEFAULT_HOME_TOOLS_SHOWCASE_THEMES },
  };
}

export async function adminSaveToolsShowcaseThemesConfig(
  adminUid: string,
  themesInput: HomeToolsShowcaseThemesMap
): Promise<ToolsShowcaseSiteConfig> {
  const themes = sanitizeHomeToolsShowcaseThemes(themesInput);
  const path = 'siteConfig/toolsShowcaseThemes';

  try {
    const ref = doc(db, 'siteConfig', 'toolsShowcaseThemes');
    await setDoc(ref, {
      themes,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(themes));
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(themes));
    } catch {
      // Ignore local storage errors
    }

    const saved: ToolsShowcaseSiteConfig = {
      themes,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<ToolsShowcaseSiteConfig>(TOOLS_SHOWCASE_THEMES_UPDATED_EVENT, {
          detail: saved,
        })
      );
    }

    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return {
      themes,
      updatedBy: adminUid,
    };
  }
}
