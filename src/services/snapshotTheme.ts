import type { CSSProperties } from 'react';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type SnapshotThemeId = 'default' | 'christmas';

export type SnapshotBackgroundPreset =
  | 'default'
  | 'pine-green'
  | 'crimson-night'
  | 'midnight-snow'
  | 'custom';

export interface SnapshotThemeConfig {
  themeId: SnapshotThemeId;
  expiresAt: Timestamp | null;
  backgroundPreset: SnapshotBackgroundPreset;
  customGradientFrom: string;
  customGradientTo: string;
  showSantaHat: boolean;
  showSnowCap: boolean;
  showGiftBoxes: boolean;
  showOrnaments: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const SNAPSHOT_BG_PRESETS: {
  id: SnapshotBackgroundPreset;
  label: string;
  description: string;
  from: string;
  to: string;
  borderColor: string;
}[] = [
  {
    id: 'default',
    label: 'Default Obsidian',
    description: 'Keep the original dark smoked glass card surface',
    from: '',
    to: '',
    borderColor: '',
  },
  {
    id: 'pine-green',
    label: 'Pine Forest',
    description: 'Deep emerald Christmas green inspired by festive evergreens',
    from: '#1d5739',
    to: '#0d261a',
    borderColor: 'rgba(134, 239, 172, 0.28)',
  },
  {
    id: 'crimson-night',
    label: 'Crimson Velvet',
    description: 'Warm burgundy-red glow fading into deep velvet charcoal',
    from: '#5e1620',
    to: '#190b0f',
    borderColor: 'rgba(252, 165, 165, 0.26)',
  },
  {
    id: 'midnight-snow',
    label: 'Winter Midnight',
    description: 'Frosty slate-blue night sky fading into obsidian',
    from: '#1a2f4d',
    to: '#0b1220',
    borderColor: 'rgba(186, 230, 253, 0.26)',
  },
  {
    id: 'custom',
    label: 'Custom Gradient',
    description: 'Pick your own top-left and bottom-right hex colors',
    from: '#1a4f34',
    to: '#0c2418',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
];

export const DEFAULT_SNAPSHOT_THEME: SnapshotThemeConfig = {
  themeId: 'default',
  expiresAt: null,
  backgroundPreset: 'pine-green',
  customGradientFrom: '#1d5739',
  customGradientTo: '#0d261a',
  showSantaHat: true,
  showSnowCap: true,
  showGiftBoxes: true,
  showOrnaments: true,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function mapThemeId(raw: unknown): SnapshotThemeId {
  return raw === 'christmas' ? 'christmas' : 'default';
}

function mapBackgroundPreset(raw: unknown): SnapshotBackgroundPreset {
  if (
    raw === 'default' ||
    raw === 'pine-green' ||
    raw === 'crimson-night' ||
    raw === 'midnight-snow' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return 'pine-green';
}

export function isSnapshotThemeActive(
  config: SnapshotThemeConfig | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!config || config.themeId === 'default') return false;
  if (config.expiresAt === null) return true;
  if (typeof config.expiresAt?.toMillis === 'function') {
    return config.expiresAt.toMillis() > nowMs;
  }
  return true;
}

export function resolveSnapshotBackgroundStyle(
  config: SnapshotThemeConfig
): CSSProperties | undefined {
  if (config.themeId === 'default' || config.backgroundPreset === 'default') {
    return undefined;
  }

  if (config.backgroundPreset === 'custom') {
    const from = normalizeHexColor(config.customGradientFrom, '#1d5739');
    const to = normalizeHexColor(config.customGradientTo, '#0d261a');
    return {
      background: `radial-gradient(circle at 18% 12%, ${from}dd 0%, transparent 62%), linear-gradient(155deg, ${from} 0%, ${to} 100%)`,
      borderColor: 'rgba(255, 255, 255, 0.24)',
      boxShadow: `0 24px 56px -22px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 0 0 1px rgba(255, 255, 255, 0.06)`,
    };
  }

  const preset = SNAPSHOT_BG_PRESETS.find((p) => p.id === config.backgroundPreset);
  if (!preset || !preset.from || !preset.to) return undefined;

  return {
    background: `radial-gradient(circle at 16% 10%, ${preset.from}e6 0%, transparent 62%), linear-gradient(155deg, ${preset.from} 0%, ${preset.to} 100%)`,
    borderColor: preset.borderColor,
    boxShadow: `0 24px 56px -20px rgba(0, 0, 0, 0.92), inset 0 1px 0 rgba(255, 255, 255, 0.22)`,
  };
}

export async function loadSnapshotThemeConfig(): Promise<SnapshotThemeConfig> {
  const path = 'siteConfig/snapshotTheme';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'snapshotTheme'));
    if (!snap.exists()) {
      return DEFAULT_SNAPSHOT_THEME;
    }
    const data = snap.data();
    const rawExpires = data.expiresAt;
    const expiresAt =
      rawExpires instanceof Timestamp
        ? rawExpires
        : rawExpires && typeof rawExpires.toMillis === 'function'
          ? (rawExpires as Timestamp)
          : null;

    return {
      themeId: mapThemeId(data.themeId),
      expiresAt,
      backgroundPreset: mapBackgroundPreset(data.backgroundPreset),
      customGradientFrom: normalizeHexColor(
        data.customGradientFrom,
        DEFAULT_SNAPSHOT_THEME.customGradientFrom
      ),
      customGradientTo: normalizeHexColor(
        data.customGradientTo,
        DEFAULT_SNAPSHOT_THEME.customGradientTo
      ),
      showSantaHat: typeof data.showSantaHat === 'boolean' ? data.showSantaHat : true,
      showSnowCap: typeof data.showSnowCap === 'boolean' ? data.showSnowCap : true,
      showGiftBoxes: typeof data.showGiftBoxes === 'boolean' ? data.showGiftBoxes : true,
      showOrnaments: typeof data.showOrnaments === 'boolean' ? data.showOrnaments : true,
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      updatedAt: data.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export interface SaveSnapshotThemeInput {
  themeId: SnapshotThemeId;
  expiresAtDate: Date | null;
  backgroundPreset: SnapshotBackgroundPreset;
  customGradientFrom: string;
  customGradientTo: string;
  showSantaHat: boolean;
  showSnowCap: boolean;
  showGiftBoxes: boolean;
  showOrnaments: boolean;
}

export async function adminSaveSnapshotThemeConfig(
  adminUid: string,
  input: SaveSnapshotThemeInput
): Promise<SnapshotThemeConfig> {
  const themeId = mapThemeId(input.themeId);
  const backgroundPreset = mapBackgroundPreset(input.backgroundPreset);
  const customGradientFrom = normalizeHexColor(
    input.customGradientFrom,
    DEFAULT_SNAPSHOT_THEME.customGradientFrom
  );
  const customGradientTo = normalizeHexColor(
    input.customGradientTo,
    DEFAULT_SNAPSHOT_THEME.customGradientTo
  );

  if (backgroundPreset === 'custom' && (!customGradientFrom || !customGradientTo)) {
    throw new Error('Custom gradient requires valid 6-digit hex colors (e.g. #1d5739).');
  }

  const expiresAt =
    input.expiresAtDate && Number.isFinite(input.expiresAtDate.getTime())
      ? Timestamp.fromDate(input.expiresAtDate)
      : null;

  const sanitized: SnapshotThemeConfig = {
    themeId,
    expiresAt,
    backgroundPreset,
    customGradientFrom,
    customGradientTo,
    showSantaHat: Boolean(input.showSantaHat),
    showSnowCap: Boolean(input.showSnowCap),
    showGiftBoxes: Boolean(input.showGiftBoxes),
    showOrnaments: Boolean(input.showOrnaments),
    updatedBy: adminUid,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteConfig', 'snapshotTheme'), {
    ...sanitized,
    updatedAt: serverTimestamp(),
  });

  const expirySummary = expiresAt
    ? `expires ${expiresAt.toDate().toISOString().slice(0, 10)}`
    : 'no expiry';
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: 'update_snapshot_theme',
    targetType: 'siteConfig',
    targetId: 'snapshotTheme',
    note: `Snapshot card theme set to ${themeId} (${backgroundPreset}, ${expirySummary})`.slice(0, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/snapshotTheme');
  }

  return sanitized;
}
