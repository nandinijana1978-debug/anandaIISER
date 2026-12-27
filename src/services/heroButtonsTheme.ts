import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { publicAsset } from '../data/channelData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SNAPSHOT_AUTO_GRADIENT_THEMES,
  getAutoGradientThemeMeta,
  type SnapshotAutoGradientThemeId,
  type SnapshotAutoGradientThemeMeta,
} from './snapshotQuickAccess';

export type HeroButtonsThemeId =
  | 'status-badges'
  | 'halftone-silver'
  | 'glow-pills'
  | 'custom-5-themes';
export type HeroInstitutePngId = 'iisc' | 'iiser-tvm' | 'iiser-tvm-festive';
export type HeroHeadlineMode = 'default' | 'counselling-live';

export type HeroButtonSlotKey =
  | 'counselling'
  | 'rankPredictor'
  | 'collegeSpace'
  | 'videoGuides'
  | 'noticeBoard';

export type HeroButtonCustomThemesMap = Record<
  HeroButtonSlotKey,
  SnapshotAutoGradientThemeId
>;

export const HERO_BUTTON_SLOT_META: {
  key: HeroButtonSlotKey;
  label: string;
}[] = [
  { key: 'counselling', label: '1. Counselling Help' },
  { key: 'rankPredictor', label: '2. Rank Predictor' },
  { key: 'collegeSpace', label: '3. College Space' },
  { key: 'videoGuides', label: '4. Video Guides' },
  { key: 'noticeBoard', label: '5. Notice Board' },
];

export const DEFAULT_HERO_BUTTON_CUSTOM_THEMES: HeroButtonCustomThemesMap = {
  counselling: 'frost-sky',
  rankPredictor: 'neon-prism-rim',
  collegeSpace: 'cosmic-nebula',
  videoGuides: 'smoked-amber-mist',
  noticeBoard: 'pastel-aurora',
};

const VALID_AUTO_THEME_IDS = new Set<SnapshotAutoGradientThemeId>(
  SNAPSHOT_AUTO_GRADIENT_THEMES.map((t) => t.id)
);

function mapSingleButtonAutoTheme(
  val: unknown,
  fallback: SnapshotAutoGradientThemeId
): SnapshotAutoGradientThemeId {
  if (typeof val === 'string' && VALID_AUTO_THEME_IDS.has(val as SnapshotAutoGradientThemeId)) {
    return val as SnapshotAutoGradientThemeId;
  }
  return fallback;
}

export function sanitizeHeroButtonCustomThemes(raw: unknown): HeroButtonCustomThemesMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    counselling: mapSingleButtonAutoTheme(
      obj.counselling,
      DEFAULT_HERO_BUTTON_CUSTOM_THEMES.counselling
    ),
    rankPredictor: mapSingleButtonAutoTheme(
      obj.rankPredictor,
      DEFAULT_HERO_BUTTON_CUSTOM_THEMES.rankPredictor
    ),
    collegeSpace: mapSingleButtonAutoTheme(
      obj.collegeSpace,
      DEFAULT_HERO_BUTTON_CUSTOM_THEMES.collegeSpace
    ),
    videoGuides: mapSingleButtonAutoTheme(
      obj.videoGuides,
      DEFAULT_HERO_BUTTON_CUSTOM_THEMES.videoGuides
    ),
    noticeBoard: mapSingleButtonAutoTheme(
      obj.noticeBoard,
      DEFAULT_HERO_BUTTON_CUSTOM_THEMES.noticeBoard
    ),
  };
}

export function resolveHeroButtonCustomThemeMeta(
  slot: HeroButtonSlotKey,
  customThemes?: HeroButtonCustomThemesMap
): SnapshotAutoGradientThemeMeta {
  const id = customThemes?.[slot] ?? DEFAULT_HERO_BUTTON_CUSTOM_THEMES[slot];
  return getAutoGradientThemeMeta(id);
}

export interface HeroInstitutePngOption {
  id: HeroInstitutePngId;
  label: string;
  subtitle: string;
  description: string;
  assetPath: string;
  isDefault?: boolean;
  /** Tailwind overlap offset so the base of each cutout tucks cleanly behind the button box */
  overlapClass: string;
  /** Responsive sizing tuned per sticker aspect ratio */
  sizeClass: string;
}

export const HERO_INSTITUTE_PNG_OPTIONS: HeroInstitutePngOption[] = [
  {
    id: 'iisc',
    label: 'IISC PNG',
    subtitle: 'Snowy Christmas Clocktower',
    description:
      'Default cutout sticker showing the IISc-style clocktower with snow-dusted roofs and festive trees peeking behind the button box.',
    assetPath: 'assets/aistudio/Snowy_Christmas_Clocktower_Building_3f0d90b5.png',
    isDefault: true,
    overlapClass: '-mb-2 sm:-mb-3 lg:-mb-3.5',
    sizeClass: 'w-[260px] sm:w-[360px] lg:w-[410px] xl:w-[440px]',
  },
  {
    id: 'iiser-tvm',
    label: 'IISER TVM PNG',
    subtitle: 'Administrative Complex',
    description:
      'Classic IISER Thiruvananthapuram Administrative Complex sticker illustration rising behind the top edge of the button dock.',
    assetPath: 'assets/aistudio/IISER_Administrative_Complex_Sticker_Illustration_daff7c0a.png',
    overlapClass: '-mb-5 sm:-mb-7 lg:-mb-9',
    sizeClass: 'w-[260px] sm:w-[370px] lg:w-[420px] xl:w-[450px]',
  },
  {
    id: 'iiser-tvm-festive',
    label: 'IISER TVM Festive PNG',
    subtitle: 'Festive Administrative Complex',
    description:
      'Festive IISER Thiruvananthapuram Administrative Complex cutout with garlands, red bows, snow-dusted trees, and gifts peeking behind the button box.',
    assetPath: 'assets/aistudio/Festive_IISER_Administrative_Complex_Cutout_c71fe2e6.png',
    overlapClass: '-mb-2 sm:-mb-3 lg:-mb-3.5',
    sizeClass: 'w-[270px] sm:w-[375px] lg:w-[425px] xl:w-[455px]',
  },
];

export function getHeroInstitutePngOption(id?: HeroInstitutePngId): HeroInstitutePngOption {
  return (
    HERO_INSTITUTE_PNG_OPTIONS.find((opt) => opt.id === id) ?? HERO_INSTITUTE_PNG_OPTIONS[0]
  );
}

export function resolveHeroInstitutePngUrl(id?: HeroInstitutePngId): string {
  return publicAsset(getHeroInstitutePngOption(id).assetPath);
}

export interface HeroButtonsThemeConfig {
  themeId: HeroButtonsThemeId;
  institutePng: HeroInstitutePngId;
  headlineMode: HeroHeadlineMode;
  showHeadlineIiserLogos: boolean;
  buttonCustomThemes: HeroButtonCustomThemesMap;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_HERO_BUTTONS_THEME: HeroButtonsThemeConfig = {
  themeId: 'status-badges',
  institutePng: 'iisc',
  headlineMode: 'default',
  showHeadlineIiserLogos: true,
  buttonCustomThemes: { ...DEFAULT_HERO_BUTTON_CUSTOM_THEMES },
};

const STORAGE_KEY = 'iatx_hero_buttons_theme_id';
const INSTITUTE_STORAGE_KEY = 'iatx_hero_institute_png_id';
const HEADLINE_STORAGE_KEY = 'iatx_hero_headline_mode';
const HEADLINE_LOGOS_STORAGE_KEY = 'iatx_hero_headline_iiser_logos';
const BUTTON_CUSTOM_THEMES_STORAGE_KEY = 'iatx_hero_button_custom_themes';

function mapThemeId(val: unknown): HeroButtonsThemeId {
  if (val === 'halftone-silver') return 'halftone-silver';
  if (val === 'glow-pills') return 'glow-pills';
  if (val === 'custom-5-themes') return 'custom-5-themes';
  return 'status-badges';
}

function mapInstitutePngId(val: unknown): HeroInstitutePngId {
  if (val === 'iiser-tvm') return 'iiser-tvm';
  if (val === 'iiser-tvm-festive') return 'iiser-tvm-festive';
  return 'iisc';
}

function mapHeadlineMode(val: unknown): HeroHeadlineMode {
  return val === 'counselling-live' ? 'counselling-live' : 'default';
}

export async function loadHeroButtonsThemeConfig(): Promise<HeroButtonsThemeConfig> {
  const path = 'siteConfig/heroButtonsTheme';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'heroButtonsTheme'));
    if (snap.exists()) {
      const data = snap.data();
      const themeId = mapThemeId(data.themeId);
      const institutePng = mapInstitutePngId(data.institutePng);
      const headlineMode = mapHeadlineMode(data.headlineMode);
      const showHeadlineIiserLogos =
        typeof data.showHeadlineIiserLogos === 'boolean'
          ? data.showHeadlineIiserLogos
          : DEFAULT_HERO_BUTTONS_THEME.showHeadlineIiserLogos;
      const buttonCustomThemes = sanitizeHeroButtonCustomThemes(data.buttonCustomThemes);
      try {
        localStorage.setItem(STORAGE_KEY, themeId);
        localStorage.setItem(INSTITUTE_STORAGE_KEY, institutePng);
        localStorage.setItem(HEADLINE_STORAGE_KEY, headlineMode);
        localStorage.setItem(HEADLINE_LOGOS_STORAGE_KEY, String(showHeadlineIiserLogos));
        localStorage.setItem(
          BUTTON_CUSTOM_THEMES_STORAGE_KEY,
          JSON.stringify(buttonCustomThemes)
        );
      } catch {
        // Ignore local storage errors in private browsing
      }
      return {
        themeId,
        institutePng,
        headlineMode,
        showHeadlineIiserLogos,
        buttonCustomThemes,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  // Fallback to local storage if available
  let fallbackTheme: HeroButtonsThemeId = DEFAULT_HERO_BUTTONS_THEME.themeId;
  let fallbackInstitute: HeroInstitutePngId = DEFAULT_HERO_BUTTONS_THEME.institutePng;
  let fallbackHeadline: HeroHeadlineMode = DEFAULT_HERO_BUTTONS_THEME.headlineMode;
  let fallbackLogos: boolean = DEFAULT_HERO_BUTTONS_THEME.showHeadlineIiserLogos;
  let fallbackCustomThemes: HeroButtonCustomThemesMap = {
    ...DEFAULT_HERO_BUTTON_CUSTOM_THEMES,
  };
  try {
    const localTheme = localStorage.getItem(STORAGE_KEY);
    if (
      localTheme === 'halftone-silver' ||
      localTheme === 'status-badges' ||
      localTheme === 'glow-pills' ||
      localTheme === 'custom-5-themes'
    ) {
      fallbackTheme = localTheme;
    }
    const localInst = localStorage.getItem(INSTITUTE_STORAGE_KEY);
    if (localInst === 'iisc' || localInst === 'iiser-tvm' || localInst === 'iiser-tvm-festive') {
      fallbackInstitute = localInst;
    }
    const localHeadline = localStorage.getItem(HEADLINE_STORAGE_KEY);
    if (localHeadline === 'counselling-live' || localHeadline === 'default') {
      fallbackHeadline = localHeadline;
    }
    const localLogos = localStorage.getItem(HEADLINE_LOGOS_STORAGE_KEY);
    if (localLogos === 'true' || localLogos === 'false') {
      fallbackLogos = localLogos === 'true';
    }
    const localCustomRaw = localStorage.getItem(BUTTON_CUSTOM_THEMES_STORAGE_KEY);
    if (localCustomRaw) {
      fallbackCustomThemes = sanitizeHeroButtonCustomThemes(JSON.parse(localCustomRaw));
    }
  } catch {
    // Ignore storage read error
  }

  return {
    themeId: fallbackTheme,
    institutePng: fallbackInstitute,
    headlineMode: fallbackHeadline,
    showHeadlineIiserLogos: fallbackLogos,
    buttonCustomThemes: fallbackCustomThemes,
  };
}

export async function adminSaveHeroButtonsThemeConfig(
  adminUid: string,
  themeId: HeroButtonsThemeId,
  institutePng: HeroInstitutePngId = 'iisc',
  headlineMode: HeroHeadlineMode = 'default',
  showHeadlineIiserLogos: boolean = true,
  buttonCustomThemes: HeroButtonCustomThemesMap = DEFAULT_HERO_BUTTON_CUSTOM_THEMES
): Promise<HeroButtonsThemeConfig> {
  const validThemeId = mapThemeId(themeId);
  const validInstitutePng = mapInstitutePngId(institutePng);
  const validHeadlineMode = mapHeadlineMode(headlineMode);
  const validShowLogos = Boolean(showHeadlineIiserLogos);
  const validCustomThemes = sanitizeHeroButtonCustomThemes(buttonCustomThemes);
  const path = 'siteConfig/heroButtonsTheme';

  try {
    localStorage.setItem(STORAGE_KEY, validThemeId);
    localStorage.setItem(INSTITUTE_STORAGE_KEY, validInstitutePng);
    localStorage.setItem(HEADLINE_STORAGE_KEY, validHeadlineMode);
    localStorage.setItem(HEADLINE_LOGOS_STORAGE_KEY, String(validShowLogos));
    localStorage.setItem(
      BUTTON_CUSTOM_THEMES_STORAGE_KEY,
      JSON.stringify(validCustomThemes)
    );
  } catch {
    // Ignore local storage errors
  }

  try {
    const ref = doc(db, 'siteConfig', 'heroButtonsTheme');
    await setDoc(
      ref,
      {
        themeId: validThemeId,
        institutePng: validInstitutePng,
        headlineMode: validHeadlineMode,
        showHeadlineIiserLogos: validShowLogos,
        buttonCustomThemes: validCustomThemes,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return {
      themeId: validThemeId,
      institutePng: validInstitutePng,
      headlineMode: validHeadlineMode,
      showHeadlineIiserLogos: validShowLogos,
      buttonCustomThemes: validCustomThemes,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return {
      themeId: validThemeId,
      institutePng: validInstitutePng,
      headlineMode: validHeadlineMode,
      showHeadlineIiserLogos: validShowLogos,
      buttonCustomThemes: validCustomThemes,
      updatedBy: adminUid,
    };
  }
}
