import type { CSSProperties } from 'react';
import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import type { PageId } from '../data/iatxPortalData';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type SnapshotQuickAccessTargetPage = Exclude<
  PageId,
  'home' | 'my-account' | 'admin'
>;

export type SnapshotTilePreset = 'default' | 'alternate' | 'custom';
export type SnapshotTileSize = 'sm' | 'md' | 'lg';
export type SnapshotTilesShape = 'cards' | 'pill';
export type SnapshotAutoGradientThemeId =
  | 'frost-sky'
  | 'neon-prism-rim'
  | 'pastel-aurora'
  | 'cosmic-nebula'
  | 'smoked-amber-mist'
  | 'obsidian-blue-shimmer-auto'
  | 'obsidian-supra-green-shimmer-auto'
  | 'simple-frosted-glass-auto';

export type SnapshotTileColorMode = 'default' | 'auto-theme' | 'custom';
export type SnapshotBottomButtonMode = 'archive' | 'telegram';
export type SnapshotBottomColorMode = 'default' | 'telegram-blue' | 'auto-theme' | 'custom';

export interface SnapshotAutoGradientThemeMeta {
  id: SnapshotAutoGradientThemeId;
  label: string;
  tagline: string;
  isLightSurface: boolean;
  style: CSSProperties;
  shimmerShellClass?: string;
  shimmerSheenClass?: string;
}

export const SNAPSHOT_QUICK_ACCESS_UPDATED_EVENT = 'iatx-snapshot-quick-access-updated';

export const SNAPSHOT_AUTO_GRADIENT_THEMES: SnapshotAutoGradientThemeMeta[] = [
  {
    id: 'frost-sky',
    label: 'Frost Sky Aura',
    tagline: 'Ice-white sheen & electric sky glow',
    isLightSurface: true,
    style: {
      background:
        'radial-gradient(85% 130% at 18% 45%, #3b82f6 0%, rgba(96, 165, 250, 0.88) 36%, rgba(226, 232, 240, 0.96) 76%, #f8ebe0 100%) padding-box, linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.75) 100%) border-box',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 -4px 12px rgba(255,255,255,0.85), 0 12px 28px -12px rgba(56, 139, 255, 0.55)',
    },
  },
  {
    id: 'neon-prism-rim',
    label: 'Neon Spectrum Rim',
    tagline: 'Pitch obsidian body & rainbow border',
    isLightSurface: false,
    style: {
      background:
        'linear-gradient(180deg, #0d0d11 0%, #09090c 100%) padding-box, linear-gradient(105deg, #22d3ee 0%, #bef264 34%, #f59e0b 68%, #fb7185 100%) border-box',
      borderWidth: '1.5px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 1px 0 rgba(255,255,255,0.08), 0 12px 26px -14px rgba(251, 113, 133, 0.45)',
    },
  },
  {
    id: 'pastel-aurora',
    label: 'Pastel Mint Orchid',
    tagline: 'Aqua-mint pearl to orchid glow',
    isLightSurface: true,
    style: {
      background:
        'radial-gradient(60% 100% at 50% 95%, rgba(255,255,255,0.95) 0%, transparent 70%), linear-gradient(108deg, #9cf7f4 0%, #b9f9d4 34%, #f5f3ff 62%, #f0b3ff 100%) padding-box, linear-gradient(135deg, rgba(255,255,255,0.92) 0%, rgba(240,179,255,0.68) 100%) border-box',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 -3px 10px rgba(255,255,255,0.8), 0 12px 28px -12px rgba(217, 70, 239, 0.35)',
    },
  },
  {
    id: 'cosmic-nebula',
    label: 'Cosmic Nebula Glass',
    tagline: 'Deep indigo prism, cyan & violet mist',
    isLightSurface: false,
    style: {
      background:
        'radial-gradient(75% 120% at 15% 25%, rgba(94, 234, 212, 0.72) 0%, transparent 55%), radial-gradient(65% 110% at 55% 75%, rgba(99, 102, 241, 0.85) 0%, transparent 62%), radial-gradient(50% 90% at 78% 20%, rgba(226, 232, 240, 0.45) 0%, transparent 55%), linear-gradient(135deg, #0b1021 0%, #151934 55%, #090a12 100%) padding-box, linear-gradient(125deg, rgba(245, 208, 254, 0.85) 0%, rgba(103, 232, 249, 0.55) 50%, rgba(255,255,255,0.85) 100%) border-box',
      borderWidth: '1.2px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 1px 0 rgba(255,255,255,0.35), 0 14px 30px -14px rgba(99, 102, 241, 0.55)',
    },
  },
  {
    id: 'smoked-amber-mist',
    label: 'Smoked Dusk Mist',
    tagline: 'Matte slate with warm olive-rose haze',
    isLightSurface: false,
    style: {
      background:
        'radial-gradient(55% 110% at 32% 65%, rgba(132, 169, 140, 0.34) 0%, transparent 65%), radial-gradient(50% 100% at 58% 35%, rgba(217, 119, 87, 0.38) 0%, transparent 65%), radial-gradient(50% 100% at 85% 65%, rgba(167, 139, 250, 0.3) 0%, transparent 65%), linear-gradient(135deg, #121216 0%, #19181d 100%) padding-box, linear-gradient(110deg, rgba(255,255,255,0.22) 0%, rgba(251,146,60,0.4) 50%, rgba(196,181,253,0.42) 100%) border-box',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 1px 0 rgba(255,255,255,0.16), 0 12px 26px -14px rgba(0, 0, 0, 0.8)',
    },
  },
  {
    id: 'obsidian-blue-shimmer-auto',
    label: 'Obsidian Blue Shimmer',
    tagline: 'Animated moving #1a38ff border beam, inner rim glow & sheen',
    isLightSurface: false,
    shimmerShellClass: 'bento-decider-shell',
    shimmerSheenClass: 'bento-decider-sheen',
    style: {
      background:
        'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(26, 56, 255, 0.55)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 16px 36px -16px rgba(26, 56, 255, 0.55)',
    },
  },
  {
    id: 'obsidian-supra-green-shimmer-auto',
    label: 'Obsidian Supra Green Shimmer',
    tagline: 'Animated electric supra-green 2px moving border beam & sheen',
    isLightSurface: false,
    shimmerShellClass: 'obsidian-supra-green-shimmer-shell',
    shimmerSheenClass: 'obsidian-supra-green-shimmer-sheen',
    style: {
      background:
        'linear-gradient(155deg, #0e1411 0%, #090d0b 58%, #0d1210 100%)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
      borderWidth: '1.5px',
      borderStyle: 'solid',
      borderColor: 'rgba(16, 185, 129, 0.65)',
      boxShadow:
        'inset 0 1px 0 rgba(209, 250, 229, 0.14), 0 18px 42px -18px rgba(16, 185, 129, 0.6)',
    },
  },
  {
    id: 'simple-frosted-glass-auto',
    label: 'Simple Frosted Glass',
    tagline: 'Translucent smoked glass blur with clean hairline rim',
    isLightSurface: false,
    style: {
      background:
        'linear-gradient(165deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.03) 100%)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(255, 255, 255, 0.22)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 14px 30px -16px rgba(0, 0, 0, 0.75)',
    },
  },
];

const AUTO_THEME_MAP = new Map<SnapshotAutoGradientThemeId, SnapshotAutoGradientThemeMeta>(
  SNAPSHOT_AUTO_GRADIENT_THEMES.map((t) => [t.id, t])
);

export function getAutoGradientThemeMeta(
  id: SnapshotAutoGradientThemeId
): SnapshotAutoGradientThemeMeta {
  return AUTO_THEME_MAP.get(id) ?? SNAPSHOT_AUTO_GRADIENT_THEMES[0];
}

export function pickNextAutoThemeId(
  current: SnapshotAutoGradientThemeId
): SnapshotAutoGradientThemeId {
  const idx = SNAPSHOT_AUTO_GRADIENT_THEMES.findIndex((t) => t.id === current);
  const next = SNAPSHOT_AUTO_GRADIENT_THEMES[(idx + 1) % SNAPSHOT_AUTO_GRADIENT_THEMES.length];
  return next.id;
}

export interface SnapshotQuickTileConfig {
  preset: SnapshotTilePreset;
  kickerLabel: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetPage: SnapshotQuickAccessTargetPage;
  size: SnapshotTileSize;
  colorMode: SnapshotTileColorMode;
  autoTheme: SnapshotAutoGradientThemeId;
  colorHue: number;
  colorIntensity: number;
}

export interface SnapshotBottomButtonConfig {
  mode: SnapshotBottomButtonMode;
  label: string;
  subtitle: string;
  telegramUrl: string;
  colorMode: SnapshotBottomColorMode;
  autoTheme: SnapshotAutoGradientThemeId;
  colorHue: number;
  colorIntensity: number;
}

export interface SnapshotQuickAccessConfig {
  tilesShape: SnapshotTilesShape;
  tile1: SnapshotQuickTileConfig;
  tile2: SnapshotQuickTileConfig;
  bottom: SnapshotBottomButtonConfig;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const SNAPSHOT_TARGET_PAGE_OPTIONS: {
  id: SnapshotQuickAccessTargetPage;
  label: string;
}[] = [
  { id: 'internship-hunt', label: 'Internship Hunt' },
  { id: 'college-space', label: 'College Space (Free Hub)' },
  { id: 'college-decider', label: 'College Decider' },
  { id: 'institutes', label: 'Institutes Directory' },
  { id: 'counselling', label: 'Counselling & NSICGP' },
  { id: 'rank-predictor', label: 'Rank Predictor' },
  { id: 'notice-board', label: 'Notice Board' },
  { id: 'subscription', label: 'Free vs. Paid Guide' },
];

export const DEFAULT_TILE_1: SnapshotQuickTileConfig = {
  preset: 'default',
  kickerLabel: 'Internships',
  title: 'IN-HUNT',
  subtitle: 'See open internships',
  ctaLabel: 'Explore Listings',
  targetPage: 'internship-hunt',
  size: 'md',
  colorMode: 'default',
  autoTheme: 'neon-prism-rim',
  colorHue: 155,
  colorIntensity: 60,
};

export const ALTERNATE_TILE_1: SnapshotQuickTileConfig = {
  preset: 'alternate',
  kickerLabel: '2027 Guide',
  title: 'College Decider',
  subtitle: 'Guided preference order',
  ctaLabel: 'Open Decider',
  targetPage: 'college-decider',
  size: 'md',
  colorMode: 'custom',
  autoTheme: 'frost-sky',
  colorHue: 158,
  colorIntensity: 72,
};

export const DEFAULT_TILE_2: SnapshotQuickTileConfig = {
  preset: 'default',
  kickerLabel: 'Free Hub',
  title: 'College Space',
  subtitle: 'CSP · Workspace',
  ctaLabel: 'Open Resource Hub',
  targetPage: 'college-space',
  size: 'md',
  colorMode: 'default',
  autoTheme: 'cosmic-nebula',
  colorHue: 268,
  colorIntensity: 70,
};

export const ALTERNATE_TILE_2: SnapshotQuickTileConfig = {
  preset: 'alternate',
  kickerLabel: '12 Campuses',
  title: 'Research Institutes',
  subtitle: 'Cutoffs, fees & programs',
  ctaLabel: 'Know Institutes',
  targetPage: 'institutes',
  size: 'md',
  colorMode: 'custom',
  autoTheme: 'pastel-aurora',
  colorHue: 215,
  colorIntensity: 70,
};

export const DEFAULT_BOTTOM_BUTTON: SnapshotBottomButtonConfig = {
  mode: 'archive',
  label: '',
  subtitle: 'Titles, topics & direct YouTube links',
  telegramUrl: '',
  colorMode: 'default',
  autoTheme: 'frost-sky',
  colorHue: 155,
  colorIntensity: 65,
};

export const ALTERNATE_TELEGRAM_BOTTOM: SnapshotBottomButtonConfig = {
  mode: 'telegram',
  label: 'Visit us on Telegram',
  subtitle: 'Join our general Telegram group & live updates',
  telegramUrl: 'https://t.me/',
  colorMode: 'telegram-blue',
  autoTheme: 'cosmic-nebula',
  colorHue: 202,
  colorIntensity: 78,
};

export const DEFAULT_SNAPSHOT_QUICK_ACCESS: SnapshotQuickAccessConfig = {
  tilesShape: 'cards',
  tile1: { ...DEFAULT_TILE_1 },
  tile2: { ...DEFAULT_TILE_2 },
  bottom: { ...DEFAULT_BOTTOM_BUTTON },
};

const VALID_PAGES = new Set<SnapshotQuickAccessTargetPage>(
  SNAPSHOT_TARGET_PAGE_OPTIONS.map((o) => o.id)
);

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function cleanText(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function mapPreset(val: unknown): SnapshotTilePreset {
  if (val === 'alternate' || val === 'custom') return val;
  return 'default';
}

function mapSize(val: unknown): SnapshotTileSize {
  if (val === 'sm' || val === 'lg') return val;
  return 'md';
}

function mapTilesShape(val: unknown): SnapshotTilesShape {
  return val === 'pill' ? 'pill' : 'cards';
}

function mapAutoTheme(
  val: unknown,
  fallback: SnapshotAutoGradientThemeId
): SnapshotAutoGradientThemeId {
  if (typeof val === 'string' && AUTO_THEME_MAP.has(val as SnapshotAutoGradientThemeId)) {
    return val as SnapshotAutoGradientThemeId;
  }
  return fallback;
}

function mapTargetPage(
  val: unknown,
  fallback: SnapshotQuickAccessTargetPage
): SnapshotQuickAccessTargetPage {
  if (typeof val === 'string' && VALID_PAGES.has(val as SnapshotQuickAccessTargetPage)) {
    return val as SnapshotQuickAccessTargetPage;
  }
  return fallback;
}

function mapTileColorMode(val: unknown): SnapshotTileColorMode {
  if (val === 'custom' || val === 'auto-theme') return val;
  return 'default';
}

function mapBottomMode(val: unknown): SnapshotBottomButtonMode {
  return val === 'telegram' ? 'telegram' : 'archive';
}

function mapBottomColorMode(val: unknown): SnapshotBottomColorMode {
  if (val === 'telegram-blue' || val === 'auto-theme' || val === 'custom') return val;
  return 'default';
}

export function normalizeTelegramUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 512);
  if (!trimmed) return '';
  if (/^https?:\/\/.+/i.test(trimmed)) return trimmed;
  return '';
}

function sanitizeTile(
  raw: unknown,
  defaults: SnapshotQuickTileConfig
): SnapshotQuickTileConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    preset: mapPreset(obj.preset),
    kickerLabel: cleanText(obj.kickerLabel, 40, defaults.kickerLabel) || defaults.kickerLabel,
    title: cleanText(obj.title, 48, defaults.title) || defaults.title,
    subtitle: cleanText(obj.subtitle, 80, defaults.subtitle) || defaults.subtitle,
    ctaLabel: cleanText(obj.ctaLabel, 40, defaults.ctaLabel) || defaults.ctaLabel,
    targetPage: mapTargetPage(obj.targetPage, defaults.targetPage),
    size: mapSize(obj.size),
    colorMode: mapTileColorMode(obj.colorMode),
    autoTheme: mapAutoTheme(obj.autoTheme, defaults.autoTheme),
    colorHue: clampInt(obj.colorHue, 0, 360, defaults.colorHue),
    colorIntensity: clampInt(obj.colorIntensity, 20, 95, defaults.colorIntensity),
  };
}

function sanitizeBottom(raw: unknown): SnapshotBottomButtonConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const mode = mapBottomMode(obj.mode);
  const label =
    typeof obj.label === 'string'
      ? obj.label.trim().slice(0, 60)
      : mode === 'telegram'
        ? ALTERNATE_TELEGRAM_BOTTOM.label
        : '';
  const subtitle =
    typeof obj.subtitle === 'string' && obj.subtitle.trim().length > 0
      ? obj.subtitle.trim().slice(0, 120)
      : mode === 'telegram'
        ? ALTERNATE_TELEGRAM_BOTTOM.subtitle
        : DEFAULT_BOTTOM_BUTTON.subtitle;

  return {
    mode,
    label,
    subtitle,
    telegramUrl: normalizeTelegramUrl(obj.telegramUrl),
    colorMode: mapBottomColorMode(obj.colorMode),
    autoTheme: mapAutoTheme(obj.autoTheme, DEFAULT_BOTTOM_BUTTON.autoTheme),
    colorHue: clampInt(obj.colorHue, 0, 360, DEFAULT_BOTTOM_BUTTON.colorHue),
    colorIntensity: clampInt(
      obj.colorIntensity,
      20,
      95,
      DEFAULT_BOTTOM_BUTTON.colorIntensity
    ),
  };
}

export interface ResolvedQuickAccessAppearance {
  style: CSSProperties | undefined;
  isLightSurface: boolean;
  shimmerShellClass?: string;
  shimmerSheenClass?: string;
}

export function resolveQuickTileAppearance(
  tile: SnapshotQuickTileConfig
): ResolvedQuickAccessAppearance {
  if (tile.colorMode === 'auto-theme') {
    const meta = getAutoGradientThemeMeta(tile.autoTheme);
    return {
      style: meta.style,
      isLightSurface: meta.isLightSurface,
      shimmerShellClass: meta.shimmerShellClass,
      shimmerSheenClass: meta.shimmerSheenClass,
    };
  }
  if (tile.colorMode === 'custom') {
    const h = clampInt(tile.colorHue, 0, 360, 155);
    const sat = clampInt(tile.colorIntensity, 20, 95, 65);
    const topLight = 21 + Math.round((sat / 100) * 8);
    const botLight = 8 + Math.round((sat / 100) * 4);
    return {
      isLightSurface: false,
      style: {
        background: `radial-gradient(circle at 18% 12%, hsla(${h}, ${sat}%, ${topLight + 10}%, 0.42) 0%, transparent 64%), linear-gradient(148deg, hsla(${h}, ${sat}%, ${topLight}%, 0.94) 0%, hsla(${h}, ${Math.max(18, sat - 14)}%, ${botLight}%, 0.98) 100%)`,
        borderColor: `hsla(${h}, ${Math.min(100, sat + 10)}%, 66%, 0.48)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.22), 0 16px 34px -16px hsla(${h}, ${sat}%, 48%, 0.52)`,
      },
    };
  }
  return { style: undefined, isLightSurface: false };
}

export function resolveBottomButtonAppearance(
  bottom: SnapshotBottomButtonConfig
): ResolvedQuickAccessAppearance {
  if (bottom.colorMode === 'auto-theme') {
    const meta = getAutoGradientThemeMeta(bottom.autoTheme);
    return {
      style: meta.style,
      isLightSurface: meta.isLightSurface,
      shimmerShellClass: meta.shimmerShellClass,
      shimmerSheenClass: meta.shimmerSheenClass,
    };
  }
  if (bottom.colorMode === 'custom') {
    const h = clampInt(bottom.colorHue, 0, 360, 202);
    const sat = clampInt(bottom.colorIntensity, 20, 95, 72);
    return {
      isLightSurface: false,
      style: {
        background: `linear-gradient(135deg, hsla(${h}, ${sat}%, 26%, 0.92) 0%, hsla(${h}, ${Math.max(18, sat - 12)}%, 12%, 0.96) 100%)`,
        borderColor: `hsla(${h}, ${Math.min(100, sat + 10)}%, 64%, 0.48)`,
        boxShadow: `0 12px 28px -14px hsla(${h}, ${sat}%, 50%, 0.55), inset 0 1px 0 rgba(255,255,255,0.2)`,
      },
    };
  }
  if (bottom.mode === 'telegram' || bottom.colorMode === 'telegram-blue') {
    return {
      isLightSurface: false,
      style: {
        background: 'linear-gradient(135deg, rgba(14, 79, 128, 0.92) 0%, rgba(9, 34, 61, 0.97) 100%)',
        borderColor: 'rgba(56, 189, 248, 0.48)',
        boxShadow:
          '0 12px 28px -14px rgba(14, 165, 233, 0.52), inset 0 1px 0 rgba(255,255,255,0.2)',
      },
    };
  }
  return { style: undefined, isLightSurface: false };
}

export function resolveQuickTileCustomStyle(
  tile: SnapshotQuickTileConfig
): CSSProperties | undefined {
  return resolveQuickTileAppearance(tile).style;
}

export function resolveBottomButtonCustomStyle(
  bottom: SnapshotBottomButtonConfig
): CSSProperties | undefined {
  return resolveBottomButtonAppearance(bottom).style;
}

export function getTileGridFrWeight(size: SnapshotTileSize): number {
  if (size === 'sm') return 0.78;
  if (size === 'lg') return 1.32;
  return 1;
}

export async function loadSnapshotQuickAccessConfig(): Promise<SnapshotQuickAccessConfig> {
  const path = 'siteConfig/snapshotQuickAccess';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'snapshotQuickAccess'));
    if (!snap.exists()) {
      return DEFAULT_SNAPSHOT_QUICK_ACCESS;
    }
    const data = snap.data();
    return {
      tilesShape: mapTilesShape(data.tilesShape),
      tile1: sanitizeTile(data.tile1, DEFAULT_TILE_1),
      tile2: sanitizeTile(data.tile2, DEFAULT_TILE_2),
      bottom: sanitizeBottom(data.bottom),
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      updatedAt: data.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return DEFAULT_SNAPSHOT_QUICK_ACCESS;
  }
}

export async function adminSaveSnapshotQuickAccessConfig(
  adminUid: string,
  input: SnapshotQuickAccessConfig
): Promise<SnapshotQuickAccessConfig> {
  const sanitized: SnapshotQuickAccessConfig = {
    tilesShape: mapTilesShape(input.tilesShape),
    tile1: sanitizeTile(input.tile1, DEFAULT_TILE_1),
    tile2: sanitizeTile(input.tile2, DEFAULT_TILE_2),
    bottom: sanitizeBottom(input.bottom),
    updatedBy: adminUid,
  };

  if (sanitized.bottom.mode === 'telegram' && !sanitized.bottom.telegramUrl) {
    throw new Error('Please enter a valid Telegram group URL starting with https://');
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteConfig', 'snapshotQuickAccess'), {
    ...sanitized,
    updatedAt: serverTimestamp(),
  });

  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: 'update_snapshot_quick_access',
    targetType: 'siteConfig',
    targetId: 'snapshotQuickAccess',
    note: `Snapshot quick access updated (${sanitized.tilesShape}): [${sanitized.tile1.title} -> ${sanitized.tile1.targetPage}], [${sanitized.tile2.title} -> ${sanitized.tile2.targetPage}], bottom=${sanitized.bottom.mode}`.slice(
      0,
      400
    ),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/snapshotQuickAccess');
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<SnapshotQuickAccessConfig>(SNAPSHOT_QUICK_ACCESS_UPDATED_EVENT, {
        detail: sanitized,
      })
    );
  }

  return sanitized;
}
