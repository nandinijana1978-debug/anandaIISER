import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { publicAsset } from '../data/channelData';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type CollegeSpaceCutoutPngId =
  | 'university-hall'
  | 'cheering-graduate'
  | 'bright-classroom'
  | 'virtual-growth'
  | 'clocktower'
  | 'iiser-admin'
  | 'none';

export type CollegeSpaceDegreeId =
  | 'data-science-ai-ml'
  | 'iiser-physics'
  | 'iiser-chemistry'
  | 'iiser-biology'
  | 'iiser-mathematics'
  | 'earth-science'
  | 'btech-cse'
  | 'btech-civil'
  | 'btech-biotech'
  | 'optometry';

export type CollegeSpaceDegreeCardThemeId =
  | 'purple-halftone'
  | 'silver-halftone'
  | 'obsidian-blue-shimmer';

export type CollegeSpaceDegreeThemesMap = Record<
  CollegeSpaceDegreeId,
  CollegeSpaceDegreeCardThemeId
>;

export interface CollegeSpaceCutoutOption {
  id: CollegeSpaceCutoutPngId;
  label: string;
  subtitle: string;
  assetPath: string;
  isDefault?: boolean;
}

export const COLLEGE_SPACE_CUTOUT_OPTIONS: CollegeSpaceCutoutOption[] = [
  {
    id: 'university-hall',
    label: 'University Hall PNG',
    subtitle: 'Neoclassical campus hall sticker (Default)',
    assetPath: 'assets/aistudio/Neoclassical_University_Hall_Sticker__1__32d368f6.png',
    isDefault: true,
  },
  {
    id: 'cheering-graduate',
    label: 'Graduate Diploma PNG',
    subtitle: 'Cheering graduate with diploma sticker',
    assetPath: 'assets/aistudio/Cheering_Graduate_with_Diploma__1__5dff88d1.png',
  },
  {
    id: 'bright-classroom',
    label: 'Classroom Lecture PNG',
    subtitle: 'Bright lecture hall learning sticker',
    assetPath: 'assets/aistudio/Bright_Classroom_Lecture_Scene__1__92ad65fd.png',
  },
  {
    id: 'virtual-growth',
    label: 'Classroom Growth PNG',
    subtitle: 'Virtual classroom progress sticker',
    assetPath: 'assets/aistudio/Virtual_Classroom_Growth_Sticker__1__0801579f.png',
  },
  {
    id: 'clocktower',
    label: 'Clocktower PNG',
    subtitle: 'IISc-style clocktower sticker',
    assetPath: 'assets/aistudio/Snowy_Christmas_Clocktower_Building_3f0d90b5.png',
  },
  {
    id: 'iiser-admin',
    label: 'IISER Admin PNG',
    subtitle: 'IISER TVM administrative complex sticker',
    assetPath: 'assets/aistudio/IISER_Administrative_Complex_Sticker_Illustration_daff7c0a.png',
  },
  {
    id: 'none',
    label: 'Hide Cutout PNG',
    subtitle: 'Show centered text headline only',
    assetPath: '',
  },
];

export const COLLEGE_SPACE_DEGREE_IDS: CollegeSpaceDegreeId[] = [
  'data-science-ai-ml',
  'iiser-physics',
  'iiser-chemistry',
  'iiser-biology',
  'iiser-mathematics',
  'earth-science',
  'btech-cse',
  'btech-civil',
  'btech-biotech',
  'optometry',
];

export const DEFAULT_COLLEGE_SPACE_DEGREE_THEMES: CollegeSpaceDegreeThemesMap = {
  'data-science-ai-ml': 'purple-halftone',
  'iiser-physics': 'silver-halftone',
  'iiser-chemistry': 'silver-halftone',
  'iiser-biology': 'silver-halftone',
  'iiser-mathematics': 'silver-halftone',
  'earth-science': 'silver-halftone',
  'btech-cse': 'purple-halftone',
  'btech-civil': 'silver-halftone',
  'btech-biotech': 'silver-halftone',
  optometry: 'purple-halftone',
};

export interface CollegeSpaceSiteConfig {
  heroCutoutPng: CollegeSpaceCutoutPngId;
  degreeCardThemes: CollegeSpaceDegreeThemesMap;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_COLLEGE_SPACE_CONFIG: CollegeSpaceSiteConfig = {
  heroCutoutPng: 'university-hall',
  degreeCardThemes: { ...DEFAULT_COLLEGE_SPACE_DEGREE_THEMES },
};

const STORAGE_KEY = 'iatx_college_space_site_config_v1';
export const COLLEGE_SPACE_CONFIG_UPDATED_EVENT = 'iatx:college-space-config-updated';

const VALID_CUTOUT_IDS = new Set<CollegeSpaceCutoutPngId>(
  COLLEGE_SPACE_CUTOUT_OPTIONS.map((o) => o.id)
);
const VALID_DEGREE_THEME_IDS = new Set<CollegeSpaceDegreeCardThemeId>([
  'purple-halftone',
  'silver-halftone',
  'obsidian-blue-shimmer',
]);

export function mapCollegeSpaceCutoutPngId(val: unknown): CollegeSpaceCutoutPngId {
  if (typeof val === 'string' && VALID_CUTOUT_IDS.has(val as CollegeSpaceCutoutPngId)) {
    return val as CollegeSpaceCutoutPngId;
  }
  return DEFAULT_COLLEGE_SPACE_CONFIG.heroCutoutPng;
}

export function getCollegeSpaceCutoutOption(
  id?: CollegeSpaceCutoutPngId
): CollegeSpaceCutoutOption {
  return (
    COLLEGE_SPACE_CUTOUT_OPTIONS.find((opt) => opt.id === id) ??
    COLLEGE_SPACE_CUTOUT_OPTIONS[0]
  );
}

export function resolveCollegeSpaceCutoutUrl(id?: CollegeSpaceCutoutPngId): string | null {
  const opt = getCollegeSpaceCutoutOption(id);
  if (!opt.assetPath) return null;
  return publicAsset(opt.assetPath);
}

export function sanitizeCollegeSpaceDegreeThemes(
  raw: unknown
): CollegeSpaceDegreeThemesMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = {} as CollegeSpaceDegreeThemesMap;
  for (const id of COLLEGE_SPACE_DEGREE_IDS) {
    const candidate = obj[id];
    if (
      typeof candidate === 'string' &&
      VALID_DEGREE_THEME_IDS.has(candidate as CollegeSpaceDegreeCardThemeId)
    ) {
      result[id] = candidate as CollegeSpaceDegreeCardThemeId;
    } else {
      result[id] = DEFAULT_COLLEGE_SPACE_DEGREE_THEMES[id];
    }
  }
  return result;
}

export function resolveDegreeCardTheme(
  degreeId: string,
  map?: Partial<Record<string, CollegeSpaceDegreeCardThemeId>>
): CollegeSpaceDegreeCardThemeId {
  const candidate = map?.[degreeId];
  if (candidate && VALID_DEGREE_THEME_IDS.has(candidate)) {
    return candidate;
  }
  if ((COLLEGE_SPACE_DEGREE_IDS as string[]).includes(degreeId)) {
    return DEFAULT_COLLEGE_SPACE_DEGREE_THEMES[degreeId as CollegeSpaceDegreeId];
  }
  return 'silver-halftone';
}

export async function loadCollegeSpaceConfig(): Promise<CollegeSpaceSiteConfig> {
  const path = 'siteConfig/collegeSpaceConfig';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'collegeSpaceConfig'));
    if (snap.exists()) {
      const data = snap.data();
      const cfg: CollegeSpaceSiteConfig = {
        heroCutoutPng: mapCollegeSpaceCutoutPngId(data.heroCutoutPng),
        degreeCardThemes: sanitizeCollegeSpaceDegreeThemes(data.degreeCardThemes),
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            heroCutoutPng: cfg.heroCutoutPng,
            degreeCardThemes: cfg.degreeCardThemes,
          })
        );
      } catch {
        // ignore storage quota/private mode error
      }
      return cfg;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return {
        heroCutoutPng: mapCollegeSpaceCutoutPngId(parsed.heroCutoutPng),
        degreeCardThemes: sanitizeCollegeSpaceDegreeThemes(parsed.degreeCardThemes),
      };
    }
  } catch {
    // ignore storage read error
  }

  return {
    heroCutoutPng: DEFAULT_COLLEGE_SPACE_CONFIG.heroCutoutPng,
    degreeCardThemes: { ...DEFAULT_COLLEGE_SPACE_DEGREE_THEMES },
  };
}

export async function adminSaveCollegeSpaceConfig(
  adminUid: string,
  config: Pick<CollegeSpaceSiteConfig, 'heroCutoutPng' | 'degreeCardThemes'>
): Promise<CollegeSpaceSiteConfig> {
  const heroCutoutPng = mapCollegeSpaceCutoutPngId(config.heroCutoutPng);
  const degreeCardThemes = sanitizeCollegeSpaceDegreeThemes(config.degreeCardThemes);
  const path = 'siteConfig/collegeSpaceConfig';

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ heroCutoutPng, degreeCardThemes })
    );
  } catch {
    // ignore local storage errors
  }

  try {
    const ref = doc(db, 'siteConfig', 'collegeSpaceConfig');
    await setDoc(ref, {
      heroCutoutPng,
      degreeCardThemes,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    const saved: CollegeSpaceSiteConfig = {
      heroCutoutPng,
      degreeCardThemes,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<CollegeSpaceSiteConfig>(COLLEGE_SPACE_CONFIG_UPDATED_EVENT, {
          detail: saved,
        })
      );
    }

    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return {
      heroCutoutPng,
      degreeCardThemes,
      updatedBy: adminUid,
    };
  }
}
