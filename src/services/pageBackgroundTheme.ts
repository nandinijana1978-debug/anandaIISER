import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type PageBackgroundThemeId =
  | 'obsidian-default'
  | 'arctic-zenith-abyss'
  | 'void-black'
  | 'sopabox';

export type PageBackgroundAttachmentMode = 'scroll' | 'fixed';

export interface PageBackgroundThemeConfig {
  themeId: PageBackgroundThemeId;
  attachmentMode: PageBackgroundAttachmentMode;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface PageBackgroundThemeMeta {
  id: PageBackgroundThemeId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  swatches: string[];
}

export const PAGE_BACKGROUND_THEMES: PageBackgroundThemeMeta[] = [
  {
    id: 'obsidian-default',
    name: 'Classic Obsidian Silver Grid',
    badge: 'Default',
    tagline: 'Deep obsidian black left · Soft silver top-right · 56px math grid',
    description:
      'Preserves the original signature dark obsidian background with subtle top-right silver haze and crisp mathematical grid lines.',
    swatches: ['#09090b', '#27272a', '#d4d4d8'],
  },
  {
    id: 'arctic-zenith-abyss',
    name: 'Arctic Zenith Abyss',
    badge: 'Adaptive Light Top',
    tagline: 'Glacier ice-white zenith · Royal sapphire sweep · Deep midnight base',
    description:
      'Luminous frosted glacier-white top canopy cascading through electric sapphire blue into midnight black, with automatic high-contrast adaptive top ink.',
    swatches: ['#f5f8ff', '#315ce0', '#030612'],
  },
  {
    id: 'void-black',
    name: 'Absolute Void Black',
    badge: 'Pure Black',
    tagline: 'Pure #000000 canvas · Zero grid lines · Zero glow distractions',
    description:
      'Unadulterated deep pitch-black canvas with nothing else—no grid geometry, no corner haze, and no ambient rings.',
    swatches: ['#000000', '#000000', '#09090b'],
  },
  {
    id: 'sopabox',
    name: 'SOPABOX',
    badge: 'Granite Mosaic',
    tagline: 'Top-left silver granite haze · Soft-lit 72px matte square tiles · Pitch obsidian fade',
    description:
      'Monochrome brushed-granite backdrop glowing softly with silver mist from the top-left corner, subtle varied matte-lit grid squares across the center, and deep pitch-black fading along the right and bottom edges.',
    swatches: ['#020203', '#1c1e20', '#a1a6ad'],
  },
];

export const DEFAULT_PAGE_BACKGROUND_THEME: PageBackgroundThemeConfig = {
  themeId: 'obsidian-default',
  attachmentMode: 'scroll',
};

const STORAGE_KEY = 'iatx_page_background_theme_v1';
export const PAGE_BACKGROUND_THEME_UPDATED_EVENT = 'iatx:page-background-theme-updated';

const VALID_THEME_IDS = new Set<PageBackgroundThemeId>([
  'obsidian-default',
  'arctic-zenith-abyss',
  'void-black',
  'sopabox',
]);

export function sanitizePageBackgroundThemeId(raw: unknown): PageBackgroundThemeId {
  if (typeof raw === 'string' && VALID_THEME_IDS.has(raw as PageBackgroundThemeId)) {
    return raw as PageBackgroundThemeId;
  }
  return DEFAULT_PAGE_BACKGROUND_THEME.themeId;
}

export function sanitizePageBackgroundAttachmentMode(
  raw: unknown
): PageBackgroundAttachmentMode {
  return raw === 'fixed' ? 'fixed' : 'scroll';
}

export function getPageBackgroundThemeMeta(id: PageBackgroundThemeId): PageBackgroundThemeMeta {
  return PAGE_BACKGROUND_THEMES.find((t) => t.id === id) ?? PAGE_BACKGROUND_THEMES[0];
}

function writeCachedPageBackgroundThemeConfig(
  themeId: PageBackgroundThemeId,
  attachmentMode: PageBackgroundAttachmentMode
) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ themeId, attachmentMode }));
  } catch {
    // Ignore storage write failure
  }
}

export function readCachedPageBackgroundThemeConfig(): PageBackgroundThemeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw) as { themeId?: unknown; attachmentMode?: unknown };
        return {
          themeId: sanitizePageBackgroundThemeId(parsed.themeId),
          attachmentMode: sanitizePageBackgroundAttachmentMode(parsed.attachmentMode),
        };
      }
      return {
        themeId: sanitizePageBackgroundThemeId(raw),
        attachmentMode: 'scroll',
      };
    }
  } catch {
    // Ignore storage read failure
  }
  return { ...DEFAULT_PAGE_BACKGROUND_THEME };
}

export async function loadPageBackgroundThemeConfig(): Promise<PageBackgroundThemeConfig> {
  const path = 'siteConfig/pageBackgroundTheme';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'pageBackgroundTheme'));
    if (snap.exists()) {
      const data = snap.data();
      const themeId = sanitizePageBackgroundThemeId(data.themeId);
      const attachmentMode = sanitizePageBackgroundAttachmentMode(data.attachmentMode);
      writeCachedPageBackgroundThemeConfig(themeId, attachmentMode);
      return {
        themeId,
        attachmentMode,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  return readCachedPageBackgroundThemeConfig();
}

export async function adminSavePageBackgroundThemeConfig(
  adminUid: string,
  themeIdInput: PageBackgroundThemeId,
  attachmentModeInput: PageBackgroundAttachmentMode = 'scroll'
): Promise<PageBackgroundThemeConfig> {
  const themeId = sanitizePageBackgroundThemeId(themeIdInput);
  const attachmentMode = sanitizePageBackgroundAttachmentMode(attachmentModeInput);
  const path = 'siteConfig/pageBackgroundTheme';

  try {
    const ref = doc(db, 'siteConfig', 'pageBackgroundTheme');
    await setDoc(ref, {
      themeId,
      attachmentMode,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    writeCachedPageBackgroundThemeConfig(themeId, attachmentMode);

    const saved: PageBackgroundThemeConfig = {
      themeId,
      attachmentMode,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<PageBackgroundThemeConfig>(PAGE_BACKGROUND_THEME_UPDATED_EVENT, {
          detail: saved,
        })
      );
    }

    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return {
      themeId,
      attachmentMode,
      updatedBy: adminUid,
    };
  }
}
