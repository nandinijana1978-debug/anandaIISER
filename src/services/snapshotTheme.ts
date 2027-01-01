import type { CSSProperties } from 'react';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type SnapshotThemeId = 'default' | 'christmas' | 'new-year';

export type SnapshotBackgroundPreset =
  | 'default'
  | 'midnight-gold'
  | 'royal-amethyst'
  | 'champagne-noir'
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
  showPartyPopper?: boolean;
  showConfetti?: boolean;
  showFireworks?: boolean;
  showYearBadge?: boolean;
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
    id: 'midnight-gold',
    label: 'Midnight & Gold',
    description: 'Deep starry midnight navy with radiant golden amber shimmer',
    from: '#0f172a',
    to: '#07090e',
    borderColor: 'rgba(250, 204, 21, 0.38)',
  },
  {
    id: 'royal-amethyst',
    label: 'Royal Amethyst',
    description: 'Regal celebratory purple fading into midnight with champagne light',
    from: '#3b124d',
    to: '#0e0414',
    borderColor: 'rgba(216, 180, 254, 0.36)',
  },
  {
    id: 'champagne-noir',
    label: 'Champagne Bronze',
    description: 'Warm champagne luxury glow fading into deep obsidian charcoal',
    from: '#38220f',
    to: '#0d0804',
    borderColor: 'rgba(253, 224, 71, 0.38)',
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
  backgroundPreset: 'midnight-gold',
  customGradientFrom: '#0f172a',
  customGradientTo: '#07090e',
  showSantaHat: true,
  showSnowCap: true,
  showGiftBoxes: true,
  showOrnaments: true,
  showPartyPopper: true,
  showConfetti: true,
  showFireworks: true,
  showYearBadge: true,
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function mapThemeId(raw: unknown): SnapshotThemeId {
  if (raw === 'christmas') return 'christmas';
  if (raw === 'new-year') return 'new-year';
  return 'default';
}

function mapBackgroundPreset(raw: unknown): SnapshotBackgroundPreset {
  if (
    raw === 'default' ||
    raw === 'midnight-gold' ||
    raw === 'royal-amethyst' ||
    raw === 'champagne-noir' ||
    raw === 'pine-green' ||
    raw === 'crimson-night' ||
    raw === 'midnight-snow' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return 'midnight-gold';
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

  if (config.backgroundPreset === 'midnight-gold') {
    return {
      background:
        'radial-gradient(circle at 18% 12%, rgba(250, 204, 21, 0.22) 0%, transparent 58%), radial-gradient(circle at 85% 80%, rgba(99, 102, 241, 0.2) 0%, transparent 60%), linear-gradient(155deg, #0f172a 0%, #060810 100%)',
      borderColor: 'rgba(250, 204, 21, 0.38)',
      boxShadow:
        '0 24px 56px -20px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(254, 240, 138, 0.35), 0 0 24px -6px rgba(250, 204, 21, 0.15)',
    };
  }

  if (config.backgroundPreset === 'royal-amethyst') {
    return {
      background:
        'radial-gradient(circle at 20% 15%, rgba(216, 180, 254, 0.26) 0%, transparent 62%), radial-gradient(circle at 80% 85%, rgba(244, 114, 182, 0.18) 0%, transparent 60%), linear-gradient(155deg, #3b124d 0%, #0e0414 100%)',
      borderColor: 'rgba(216, 180, 254, 0.36)',
      boxShadow:
        '0 24px 56px -20px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(245, 208, 254, 0.32), 0 0 24px -6px rgba(168, 85, 247, 0.18)',
    };
  }

  if (config.backgroundPreset === 'champagne-noir') {
    return {
      background:
        'radial-gradient(circle at 18% 12%, rgba(253, 224, 71, 0.28) 0%, transparent 60%), radial-gradient(circle at 82% 82%, rgba(217, 119, 6, 0.22) 0%, transparent 60%), linear-gradient(155deg, #38220f 0%, #0d0804 100%)',
      borderColor: 'rgba(253, 224, 71, 0.38)',
      boxShadow:
        '0 24px 56px -20px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(254, 249, 195, 0.36), 0 0 24px -6px rgba(234, 179, 8, 0.18)',
    };
  }

  if (config.backgroundPreset === 'custom') {
    const from = normalizeHexColor(config.customGradientFrom, '#0f172a');
    const to = normalizeHexColor(config.customGradientTo, '#07090e');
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
      showPartyPopper: typeof data.showPartyPopper === 'boolean' ? data.showPartyPopper : true,
      showConfetti: typeof data.showConfetti === 'boolean' ? data.showConfetti : true,
      showFireworks: typeof data.showFireworks === 'boolean' ? data.showFireworks : true,
      showYearBadge: typeof data.showYearBadge === 'boolean' ? data.showYearBadge : true,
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
  showSantaHat?: boolean;
  showSnowCap?: boolean;
  showGiftBoxes?: boolean;
  showOrnaments?: boolean;
  showPartyPopper?: boolean;
  showConfetti?: boolean;
  showFireworks?: boolean;
  showYearBadge?: boolean;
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
    throw new Error('Custom gradient requires valid 6-digit hex colors (e.g. #0f172a).');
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
    showSantaHat: input.showSantaHat !== undefined ? Boolean(input.showSantaHat) : true,
    showSnowCap: input.showSnowCap !== undefined ? Boolean(input.showSnowCap) : true,
    showGiftBoxes: input.showGiftBoxes !== undefined ? Boolean(input.showGiftBoxes) : true,
    showOrnaments: input.showOrnaments !== undefined ? Boolean(input.showOrnaments) : true,
    showPartyPopper: input.showPartyPopper !== undefined ? Boolean(input.showPartyPopper) : true,
    showConfetti: input.showConfetti !== undefined ? Boolean(input.showConfetti) : true,
    showFireworks: input.showFireworks !== undefined ? Boolean(input.showFireworks) : true,
    showYearBadge: input.showYearBadge !== undefined ? Boolean(input.showYearBadge) : true,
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
