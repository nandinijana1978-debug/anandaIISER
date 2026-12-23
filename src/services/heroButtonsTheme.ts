import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type HeroButtonsThemeId = 'status-badges' | 'halftone-silver';

export interface HeroButtonsThemeConfig {
  themeId: HeroButtonsThemeId;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_HERO_BUTTONS_THEME: HeroButtonsThemeConfig = {
  themeId: 'status-badges',
};

const STORAGE_KEY = 'iatx_hero_buttons_theme_id';

function mapThemeId(val: unknown): HeroButtonsThemeId {
  return val === 'halftone-silver' ? 'halftone-silver' : 'status-badges';
}

export async function loadHeroButtonsThemeConfig(): Promise<HeroButtonsThemeConfig> {
  const path = 'siteConfig/heroButtonsTheme';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'heroButtonsTheme'));
    if (snap.exists()) {
      const data = snap.data();
      const themeId = mapThemeId(data.themeId);
      try {
        localStorage.setItem(STORAGE_KEY, themeId);
      } catch {
        // Ignore local storage errors in private browsing
      }
      return {
        themeId,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
        updatedAt: data.updatedAt,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  // Fallback to local storage if available
  try {
    const local = localStorage.getItem(STORAGE_KEY);
    if (local === 'halftone-silver' || local === 'status-badges') {
      return { themeId: local };
    }
  } catch {
    // Ignore storage read error
  }

  return DEFAULT_HERO_BUTTONS_THEME;
}

export async function adminSaveHeroButtonsThemeConfig(
  adminUid: string,
  themeId: HeroButtonsThemeId
): Promise<HeroButtonsThemeConfig> {
  const validThemeId = mapThemeId(themeId);
  const path = 'siteConfig/heroButtonsTheme';

  try {
    localStorage.setItem(STORAGE_KEY, validThemeId);
  } catch {
    // Ignore local storage errors
  }

  try {
    const ref = doc(db, 'siteConfig', 'heroButtonsTheme');
    await setDoc(
      ref,
      {
        themeId: validThemeId,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return {
      themeId: validThemeId,
      updatedBy: adminUid,
      updatedAt: new Date(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    // Return optimistic config even if write failed
    return {
      themeId: validThemeId,
      updatedBy: adminUid,
    };
  }
}
