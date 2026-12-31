import type { CSSProperties } from 'react';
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
import {
  DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
  HOME_TOOLS_SHOWCASE_CARD_META,
  sanitizeHomeToolsShowcaseThemes,
  type HomeToolsCardKey,
  type HomeToolsCardThemeId,
  type HomeToolsShowcaseThemesMap,
} from './toolsShowcaseTheme';

export {
  DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
  HOME_TOOLS_SHOWCASE_CARD_META,
  sanitizeHomeToolsShowcaseThemes,
  type HomeToolsCardKey,
  type HomeToolsCardThemeId,
  type HomeToolsShowcaseThemesMap,
};

export type HeroButtonsThemeId =
  | 'status-badges'
  | 'halftone-silver'
  | 'glow-pills'
  | 'custom-5-themes'
  | 'full-width-cards';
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

export type HeroWideCardSurfaceThemeId =
  | 'obsidian-bento'
  | 'obsidian-blue-shimmer'
  | 'frosted-glass'
  | 'light-gray'
  | 'black-to-gray'
  | SnapshotAutoGradientThemeId;

export interface HeroWideCardSurfaceThemeMeta {
  id: HeroWideCardSurfaceThemeId;
  label: string;
  tagline: string;
  isLightSurface: boolean;
  hasShimmerBorder?: boolean;
  style: CSSProperties;
}

export const HERO_WIDE_CARD_SURFACE_THEMES: HeroWideCardSurfaceThemeMeta[] = [
  {
    id: 'obsidian-bento',
    label: 'Matte Dark Bento',
    tagline: 'Attached reference dark charcoal surface with hairline rim',
    isLightSurface: false,
    style: {
      background:
        'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(255, 255, 255, 0.09)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 14px 30px -16px rgba(0, 0, 0, 0.88)',
    },
  },
  {
    id: 'obsidian-blue-shimmer',
    label: 'Obsidian Blue Shimmer',
    tagline: 'Frosted dark obsidian surface with slow #1a38ff metallic rim shimmer & sheen',
    isLightSurface: false,
    hasShimmerBorder: true,
    style: {
      background:
        'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(26, 56, 255, 0.36)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 14px 30px -16px rgba(26, 56, 255, 0.45)',
    },
  },
  {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    tagline: 'Translucent smoked glass blur with hairline rim',
    isLightSurface: false,
    style: {
      background:
        'linear-gradient(165deg, rgba(255, 255, 255, 0.11) 0%, rgba(255, 255, 255, 0.03) 100%)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(255, 255, 255, 0.16)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 12px 26px -14px rgba(0, 0, 0, 0.72)',
    },
  },
  {
    id: 'light-gray',
    label: 'Light Gray',
    tagline: 'Crisp studio light gray surface with dark ink text',
    isLightSurface: true,
    style: {
      background:
        'linear-gradient(165deg, #f4f4f5 0%, #e4e4e7 60%, #d4d4d8 100%)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(255, 255, 255, 0.85)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 12px 26px -14px rgba(0, 0, 0, 0.55)',
    },
  },
  {
    id: 'black-to-gray',
    label: 'Black to Light Gray',
    tagline: 'Obsidian black fading smoothly into metallic light gray',
    isLightSurface: false,
    style: {
      background:
        'linear-gradient(135deg, #09090b 0%, #18181b 38%, #52525b 76%, #a1a1aa 100%)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(212, 212, 216, 0.34)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 14px 28px -14px rgba(0, 0, 0, 0.8)',
    },
  },
  ...SNAPSHOT_AUTO_GRADIENT_THEMES.map((t) => ({
    id: t.id as HeroWideCardSurfaceThemeId,
    label: t.label,
    tagline: t.tagline,
    isLightSurface: t.isLightSurface,
    style: t.style,
  })),
];

const WIDE_CARD_SURFACE_MAP = new Map<
  HeroWideCardSurfaceThemeId,
  HeroWideCardSurfaceThemeMeta
>(HERO_WIDE_CARD_SURFACE_THEMES.map((t) => [t.id, t]));

export interface HeroWideCardItemConfig {
  title: string;
  description: string;
  surfaceTheme: HeroWideCardSurfaceThemeId;
}

export type HeroWideCardsMap = Record<HeroButtonSlotKey, HeroWideCardItemConfig>;

export interface HeroWideCardsSettings {
  cardHeightPx: number;
  cardMinWidthPx: number;
  borderRadiusPx: number;
  cards: HeroWideCardsMap;
}

export const HERO_WIDE_CARD_SURFACE_THEMES_END = true;

export const DEFAULT_HERO_WIDE_CARDS_SETTINGS: HeroWideCardsSettings = {
  cardHeightPx: 130,
  cardMinWidthPx: 320,
  borderRadiusPx: 8,
  cards: {
    counselling: {
      title: 'Counselling Help',
      description: 'NSICGP Season 2 guides, free checklists & preference order support.',
      surfaceTheme: 'obsidian-blue-shimmer',
    },
    rankPredictor: {
      title: 'Rank Predictor',
      description: 'Estimate your IAT 2027 rank & safe IISER campus targets from marks.',
      surfaceTheme: 'obsidian-bento',
    },
    collegeSpace: {
      title: 'College Space',
      description: 'Free 10-degree workspace with roadmaps, CGPA tools & study links.',
      surfaceTheme: 'obsidian-bento',
    },
    videoGuides: {
      title: 'Video Guides',
      description: 'Curated IISER strategy, campus life & coding videos sorted by topic.',
      surfaceTheme: 'obsidian-bento',
    },
    noticeBoard: {
      title: 'Notice Board',
      description: 'Latest IISER admission dates, counselling alerts & official circulars.',
      surfaceTheme: 'obsidian-bento',
    },
  },
};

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

function clampWideInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function mapWideSurfaceTheme(
  val: unknown,
  fallback: HeroWideCardSurfaceThemeId
): HeroWideCardSurfaceThemeId {
  if (typeof val === 'string' && WIDE_CARD_SURFACE_MAP.has(val as HeroWideCardSurfaceThemeId)) {
    return val as HeroWideCardSurfaceThemeId;
  }
  return fallback;
}

function sanitizeWideCardItem(
  raw: unknown,
  defaults: HeroWideCardItemConfig
): HeroWideCardItemConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawTitle = typeof obj.title === 'string' ? obj.title.trim().slice(0, 40) : '';
  const rawDesc = typeof obj.description === 'string' ? obj.description.trim().slice(0, 140) : '';
  return {
    title: rawTitle || defaults.title,
    description: typeof obj.description === 'string' ? rawDesc : defaults.description,
    surfaceTheme: mapWideSurfaceTheme(obj.surfaceTheme, defaults.surfaceTheme),
  };
}

export function sanitizeHeroWideCardsSettings(raw: unknown): HeroWideCardsSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cardsObj =
    obj.cards && typeof obj.cards === 'object'
      ? (obj.cards as Record<string, unknown>)
      : {};
  const d = DEFAULT_HERO_WIDE_CARDS_SETTINGS;
  return {
    cardHeightPx: clampWideInt(obj.cardHeightPx, 80, 150, d.cardHeightPx),
    cardMinWidthPx: clampWideInt(obj.cardMinWidthPx, 200, 420, d.cardMinWidthPx),
    borderRadiusPx: clampWideInt(obj.borderRadiusPx, 0, 8, d.borderRadiusPx),
    cards: {
      counselling: sanitizeWideCardItem(cardsObj.counselling, d.cards.counselling),
      rankPredictor: sanitizeWideCardItem(cardsObj.rankPredictor, d.cards.rankPredictor),
      collegeSpace: sanitizeWideCardItem(cardsObj.collegeSpace, d.cards.collegeSpace),
      videoGuides: sanitizeWideCardItem(cardsObj.videoGuides, d.cards.videoGuides),
      noticeBoard: sanitizeWideCardItem(cardsObj.noticeBoard, d.cards.noticeBoard),
    },
  };
}

export function getHeroWideCardSurfaceThemeMeta(
  id: HeroWideCardSurfaceThemeId
): HeroWideCardSurfaceThemeMeta {
  return WIDE_CARD_SURFACE_MAP.get(id) ?? HERO_WIDE_CARD_SURFACE_THEMES[0];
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
  wideCardsSettings: HeroWideCardsSettings;
  toolsShowcaseThemes?: HomeToolsShowcaseThemesMap;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_HERO_BUTTONS_THEME: HeroButtonsThemeConfig = {
  themeId: 'status-badges',
  institutePng: 'iisc',
  headlineMode: 'default',
  showHeadlineIiserLogos: true,
  buttonCustomThemes: { ...DEFAULT_HERO_BUTTON_CUSTOM_THEMES },
  wideCardsSettings: sanitizeHeroWideCardsSettings(DEFAULT_HERO_WIDE_CARDS_SETTINGS),
  toolsShowcaseThemes: { ...DEFAULT_HOME_TOOLS_SHOWCASE_THEMES },
};

const STORAGE_KEY = 'iatx_hero_buttons_theme_id';
const INSTITUTE_STORAGE_KEY = 'iatx_hero_institute_png_id';
const HEADLINE_STORAGE_KEY = 'iatx_hero_headline_mode';
const HEADLINE_LOGOS_STORAGE_KEY = 'iatx_hero_headline_iiser_logos';
const BUTTON_CUSTOM_THEMES_STORAGE_KEY = 'iatx_hero_button_custom_themes';
const WIDE_CARDS_SETTINGS_STORAGE_KEY = 'iatx_hero_wide_cards_settings';
const TOOLS_SHOWCASE_THEMES_STORAGE_KEY = 'iatx_hero_tools_showcase_themes';

export const HERO_BUTTONS_THEME_UPDATED_EVENT = 'iatx:hero-buttons-theme-updated';

function mapThemeId(val: unknown): HeroButtonsThemeId {
  if (val === 'halftone-silver') return 'halftone-silver';
  if (val === 'glow-pills') return 'glow-pills';
  if (val === 'custom-5-themes') return 'custom-5-themes';
  if (val === 'full-width-cards') return 'full-width-cards';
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
      const wideCardsSettings = sanitizeHeroWideCardsSettings(data.wideCardsSettings);
      const toolsShowcaseThemes = sanitizeHomeToolsShowcaseThemes(data.toolsShowcaseThemes);
      try {
        localStorage.setItem(STORAGE_KEY, themeId);
        localStorage.setItem(INSTITUTE_STORAGE_KEY, institutePng);
        localStorage.setItem(HEADLINE_STORAGE_KEY, headlineMode);
        localStorage.setItem(HEADLINE_LOGOS_STORAGE_KEY, String(showHeadlineIiserLogos));
        localStorage.setItem(
          BUTTON_CUSTOM_THEMES_STORAGE_KEY,
          JSON.stringify(buttonCustomThemes)
        );
        localStorage.setItem(
          WIDE_CARDS_SETTINGS_STORAGE_KEY,
          JSON.stringify(wideCardsSettings)
        );
        localStorage.setItem(
          TOOLS_SHOWCASE_THEMES_STORAGE_KEY,
          JSON.stringify(toolsShowcaseThemes)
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
        wideCardsSettings,
        toolsShowcaseThemes,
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
  let fallbackWideCards: HeroWideCardsSettings = sanitizeHeroWideCardsSettings(
    DEFAULT_HERO_WIDE_CARDS_SETTINGS
  );
  let fallbackToolsThemes: HomeToolsShowcaseThemesMap = {
    ...DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
  };
  try {
    const localTheme = localStorage.getItem(STORAGE_KEY);
    if (
      localTheme === 'halftone-silver' ||
      localTheme === 'status-badges' ||
      localTheme === 'glow-pills' ||
      localTheme === 'custom-5-themes' ||
      localTheme === 'full-width-cards'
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
    const localWideRaw = localStorage.getItem(WIDE_CARDS_SETTINGS_STORAGE_KEY);
    if (localWideRaw) {
      fallbackWideCards = sanitizeHeroWideCardsSettings(JSON.parse(localWideRaw));
    }
    const localToolsRaw = localStorage.getItem(TOOLS_SHOWCASE_THEMES_STORAGE_KEY);
    if (localToolsRaw) {
      fallbackToolsThemes = sanitizeHomeToolsShowcaseThemes(JSON.parse(localToolsRaw));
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
    wideCardsSettings: fallbackWideCards,
    toolsShowcaseThemes: fallbackToolsThemes,
  };
}

export async function adminSaveHeroButtonsThemeConfig(
  adminUid: string,
  themeId: HeroButtonsThemeId,
  institutePng: HeroInstitutePngId = 'iisc',
  headlineMode: HeroHeadlineMode = 'default',
  showHeadlineIiserLogos: boolean = true,
  buttonCustomThemes: HeroButtonCustomThemesMap = DEFAULT_HERO_BUTTON_CUSTOM_THEMES,
  wideCardsSettings: HeroWideCardsSettings = DEFAULT_HERO_WIDE_CARDS_SETTINGS
): Promise<HeroButtonsThemeConfig> {
  const validThemeId = mapThemeId(themeId);
  const validInstitutePng = mapInstitutePngId(institutePng);
  const validHeadlineMode = mapHeadlineMode(headlineMode);
  const validShowLogos = Boolean(showHeadlineIiserLogos);
  const validCustomThemes = sanitizeHeroButtonCustomThemes(buttonCustomThemes);
  const validWideCards = sanitizeHeroWideCardsSettings(wideCardsSettings);
  const path = 'siteConfig/heroButtonsTheme';

  try {
    const ref = doc(db, 'siteConfig', 'heroButtonsTheme');
    await setDoc(ref, {
      themeId: validThemeId,
      institutePng: validInstitutePng,
      headlineMode: validHeadlineMode,
      showHeadlineIiserLogos: validShowLogos,
      buttonCustomThemes: validCustomThemes,
      wideCardsSettings: validWideCards,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    try {
      localStorage.setItem(STORAGE_KEY, validThemeId);
      localStorage.setItem(INSTITUTE_STORAGE_KEY, validInstitutePng);
      localStorage.setItem(HEADLINE_STORAGE_KEY, validHeadlineMode);
      localStorage.setItem(HEADLINE_LOGOS_STORAGE_KEY, String(validShowLogos));
      localStorage.setItem(
        BUTTON_CUSTOM_THEMES_STORAGE_KEY,
        JSON.stringify(validCustomThemes)
      );
      localStorage.setItem(
        WIDE_CARDS_SETTINGS_STORAGE_KEY,
        JSON.stringify(validWideCards)
      );
    } catch {
      // Ignore local storage errors
    }

    const savedConfig: HeroButtonsThemeConfig = {
      themeId: validThemeId,
      institutePng: validInstitutePng,
      headlineMode: validHeadlineMode,
      showHeadlineIiserLogos: validShowLogos,
      buttonCustomThemes: validCustomThemes,
      wideCardsSettings: validWideCards,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<HeroButtonsThemeConfig>(HERO_BUTTONS_THEME_UPDATED_EVENT, {
          detail: savedConfig,
        })
      );
    }

    return savedConfig;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return {
      themeId: validThemeId,
      institutePng: validInstitutePng,
      headlineMode: validHeadlineMode,
      showHeadlineIiserLogos: validShowLogos,
      buttonCustomThemes: validCustomThemes,
      wideCardsSettings: validWideCards,
      updatedBy: adminUid,
    };
  }
}
