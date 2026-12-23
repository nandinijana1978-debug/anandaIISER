import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PageId } from '../data/iatxPortalData';

export type PopupAdType = 'none' | 'youtube' | 'counselling' | 'feature-launch';

export type PopupTargetPage =
  | 'internship-hunt'
  | 'college-space'
  | 'notice-board'
  | 'counselling'
  | 'institutes'
  | 'subscription'
  | 'custom';

export interface YouTubeAdContent {
  videoUrl: string;
  badgeLabel: string;
  headline: string;
  description: string;
  ctaLabel: string;
  showCreatorFace: boolean;
}

export interface CounsellingAdContent {
  badgeLabel: string;
  headline: string;
  description: string;
  dateText: string;
  priceText: string;
  originalPriceText: string;
  discountText: string;
  ctaLabel: string;
  ctaUrl: string;
  showIiserLogos: boolean;
  showCreatorFace: boolean;
}

export interface FeatureLaunchAdContent {
  badgeLabel: string;
  headline: string;
  description: string;
  highlightText: string;
  ctaLabel: string;
  targetPage: PopupTargetPage;
  customUrl: string;
}

export interface PopupAdConfig {
  activeAdType: PopupAdType;
  showOnNoticeBoard: boolean;
  youtube: YouTubeAdContent;
  counselling: CounsellingAdContent;
  featureLaunch: FeatureLaunchAdContent;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const POPUP_TARGET_PAGE_OPTIONS: { value: PopupTargetPage; label: string; pageId?: PageId }[] = [
  { value: 'internship-hunt', label: 'Internship Hunt (/internship-hunt)', pageId: 'internship-hunt' },
  { value: 'college-space', label: 'College Space (#college-space)', pageId: 'college-space' },
  { value: 'notice-board', label: 'Notice Board (/notice-board)', pageId: 'notice-board' },
  { value: 'counselling', label: 'IISER Counselling (#counselling)', pageId: 'counselling' },
  { value: 'institutes', label: 'Institutes Directory (#institutes)', pageId: 'institutes' },
  { value: 'subscription', label: 'Subscription Plans (#subscription)', pageId: 'subscription' },
  { value: 'custom', label: 'Custom External URL (https://)' },
];

export const DEFAULT_POPUP_AD_CONFIG: PopupAdConfig = {
  activeAdType: 'none',
  showOnNoticeBoard: true,
  youtube: {
    videoUrl: '',
    badgeLabel: 'Featured Video',
    headline: 'Watch Our Latest Strategy Guide',
    description: 'Essential IISER preparation, choice-filling logic, and real campus guidance straight from the channel.',
    ctaLabel: 'Watch on YouTube',
    showCreatorFace: false,
  },
  counselling: {
    badgeLabel: 'NSICGP · Season 2 Advance Booking',
    headline: 'NSICGP Season 2 Advance Booking Is Open',
    description:
      'Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027. Includes choice filling PDF, Telegram & Discord groups, and IISER mentor support.',
    dateText: 'Counselling begins 7 June 2027',
    priceText: '₹139',
    originalPriceText: '',
    discountText: '',
    ctaLabel: 'Advance Book (₹139)',
    ctaUrl: '/counselling',
    showIiserLogos: true,
    showCreatorFace: false,
  },
  featureLaunch: {
    badgeLabel: 'New Feature Launch',
    headline: 'IN-HUNT Is Live',
    description: 'Discover curated research internships, company career portals, and direct application links built for science & tech undergrads.',
    highlightText: 'Direct portals · Live expiry tracking · Updated by IATX Edge™',
    ctaLabel: 'Explore IN-HUNT',
    targetPage: 'internship-hunt',
    customUrl: '',
  },
};

export function extractYouTubeVideoId(rawUrl: string): string | null {
  const input = rawUrl.trim();
  if (!input) return null;

  // Bare 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  let parsed: URL;
  try {
    parsed = new URL(input.startsWith('http') ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const vParam = parsed.searchParams.get('v') ?? '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
      return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
    }
  }

  return null;
}

export function getYouTubeThumbnailUrl(
  videoId: string,
  quality: 'maxres' | 'hq' = 'maxres'
): string {
  const safeId = encodeURIComponent(videoId);
  return quality === 'maxres'
    ? `https://i.ytimg.com/vi/${safeId}/maxresdefault.jpg`
    : `https://i.ytimg.com/vi/${safeId}/hqdefault.jpg`;
}

function cleanText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function cleanOptionalHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 512);
  if (!trimmed) return '';
  if (!trimmed.startsWith('https://')) {
    throw new Error('URLs must start with https:// (or leave blank).');
  }
  return trimmed;
}

function cleanCounsellingLink(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim().slice(0, 512);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    /^\/[a-zA-Z0-9_\-/]*$/.test(trimmed) ||
    /^#[a-zA-Z0-9_\-/]*$/.test(trimmed)
  ) {
    return trimmed;
  }
  throw new Error('Counselling link must be an internal path (like /counselling) or an https:// URL.');
}

function mapAdType(raw: unknown): PopupAdType {
  if (raw === 'youtube' || raw === 'counselling' || raw === 'feature-launch') {
    return raw;
  }
  return 'none';
}

function mapTargetPage(raw: unknown): PopupTargetPage {
  if (
    raw === 'internship-hunt' ||
    raw === 'college-space' ||
    raw === 'notice-board' ||
    raw === 'counselling' ||
    raw === 'institutes' ||
    raw === 'subscription' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return 'internship-hunt';
}

export async function loadPopupAdConfig(): Promise<PopupAdConfig> {
  const path = 'siteConfig/popupAd';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'popupAd'));
    if (!snap.exists()) {
      return DEFAULT_POPUP_AD_CONFIG;
    }
    const data = snap.data();
    const yt = (data.youtube && typeof data.youtube === 'object' ? data.youtube : {}) as Record<string, unknown>;
    const cs = (data.counselling && typeof data.counselling === 'object' ? data.counselling : {}) as Record<string, unknown>;
    const fl = (data.featureLaunch && typeof data.featureLaunch === 'object' ? data.featureLaunch : {}) as Record<string, unknown>;

    return {
      activeAdType: mapAdType(data.activeAdType),
      showOnNoticeBoard:
        typeof data.showOnNoticeBoard === 'boolean' ? data.showOnNoticeBoard : true,
      youtube: {
        videoUrl: cleanText(yt.videoUrl, 512, DEFAULT_POPUP_AD_CONFIG.youtube.videoUrl),
        badgeLabel: cleanText(yt.badgeLabel, 60, DEFAULT_POPUP_AD_CONFIG.youtube.badgeLabel),
        headline: cleanText(yt.headline, 140, DEFAULT_POPUP_AD_CONFIG.youtube.headline),
        description: cleanText(yt.description, 360, DEFAULT_POPUP_AD_CONFIG.youtube.description),
        ctaLabel: cleanText(yt.ctaLabel, 60, DEFAULT_POPUP_AD_CONFIG.youtube.ctaLabel),
        showCreatorFace: Boolean(yt.showCreatorFace),
      },
      counselling: {
        badgeLabel: cleanText(cs.badgeLabel, 60, DEFAULT_POPUP_AD_CONFIG.counselling.badgeLabel),
        headline: cleanText(cs.headline, 140, DEFAULT_POPUP_AD_CONFIG.counselling.headline),
        description: cleanText(cs.description, 360, DEFAULT_POPUP_AD_CONFIG.counselling.description),
        dateText: cleanText(cs.dateText, 100, DEFAULT_POPUP_AD_CONFIG.counselling.dateText),
        priceText: cleanText(cs.priceText, 32, DEFAULT_POPUP_AD_CONFIG.counselling.priceText),
        originalPriceText: cleanText(cs.originalPriceText, 32, ''),
        discountText: cleanText(cs.discountText, 40, ''),
        ctaLabel: cleanText(cs.ctaLabel, 60, DEFAULT_POPUP_AD_CONFIG.counselling.ctaLabel),
        ctaUrl: cleanText(cs.ctaUrl, 512, DEFAULT_POPUP_AD_CONFIG.counselling.ctaUrl),
        showIiserLogos: typeof cs.showIiserLogos === 'boolean' ? cs.showIiserLogos : true,
        showCreatorFace: Boolean(cs.showCreatorFace),
      },
      featureLaunch: {
        badgeLabel: cleanText(fl.badgeLabel, 60, DEFAULT_POPUP_AD_CONFIG.featureLaunch.badgeLabel),
        headline: cleanText(fl.headline, 140, DEFAULT_POPUP_AD_CONFIG.featureLaunch.headline),
        description: cleanText(fl.description, 360, DEFAULT_POPUP_AD_CONFIG.featureLaunch.description),
        highlightText: cleanText(fl.highlightText, 120, ''),
        ctaLabel: cleanText(fl.ctaLabel, 60, DEFAULT_POPUP_AD_CONFIG.featureLaunch.ctaLabel),
        targetPage: mapTargetPage(fl.targetPage),
        customUrl: cleanText(fl.customUrl, 512, ''),
      },
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
      updatedAt: data.updatedAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function adminSavePopupAdConfig(
  adminUid: string,
  config: PopupAdConfig
): Promise<PopupAdConfig> {
  const activeAdType = mapAdType(config.activeAdType);
  const ytVideoUrl = cleanOptionalHttpsUrl(config.youtube.videoUrl);
  const counsellingUrl = cleanCounsellingLink(config.counselling.ctaUrl);
  const featureCustomUrl = cleanOptionalHttpsUrl(config.featureLaunch.customUrl);

  if (activeAdType === 'youtube') {
    if (!ytVideoUrl || !extractYouTubeVideoId(ytVideoUrl)) {
      throw new Error('Please paste a valid YouTube video URL before activating the YouTube ad.');
    }
  }

  const sanitized: PopupAdConfig = {
    activeAdType,
    showOnNoticeBoard:
      typeof config.showOnNoticeBoard === 'boolean' ? config.showOnNoticeBoard : true,
    youtube: {
      videoUrl: ytVideoUrl,
      badgeLabel: cleanText(config.youtube.badgeLabel, 60, 'Featured Video'),
      headline: cleanText(config.youtube.headline, 140, 'Watch Our Latest Strategy Guide'),
      description: cleanText(config.youtube.description, 360, ''),
      ctaLabel: cleanText(config.youtube.ctaLabel, 60, 'Watch on YouTube'),
      showCreatorFace: Boolean(config.youtube.showCreatorFace),
    },
    counselling: {
      badgeLabel: cleanText(config.counselling.badgeLabel, 60, 'NSICGP · Season 2 Advance Booking'),
      headline: cleanText(config.counselling.headline, 140, 'NSICGP Season 2 Advance Booking Is Open'),
      description: cleanText(config.counselling.description, 360, ''),
      dateText: cleanText(config.counselling.dateText, 100, 'Counselling begins 7 June 2027'),
      priceText: cleanText(config.counselling.priceText, 32, '₹139'),
      originalPriceText: cleanText(config.counselling.originalPriceText, 32, ''),
      discountText: cleanText(config.counselling.discountText, 40, ''),
      ctaLabel: cleanText(config.counselling.ctaLabel, 60, 'Advance Book (₹139)'),
      ctaUrl: counsellingUrl || '/counselling',
      showIiserLogos: Boolean(config.counselling.showIiserLogos),
      showCreatorFace: Boolean(config.counselling.showCreatorFace),
    },
    featureLaunch: {
      badgeLabel: cleanText(config.featureLaunch.badgeLabel, 60, 'New Feature Launch'),
      headline: cleanText(config.featureLaunch.headline, 140, 'IN-HUNT Is Live'),
      description: cleanText(config.featureLaunch.description, 360, ''),
      highlightText: cleanText(config.featureLaunch.highlightText, 120, ''),
      ctaLabel: cleanText(config.featureLaunch.ctaLabel, 60, 'Explore Now'),
      targetPage: mapTargetPage(config.featureLaunch.targetPage),
      customUrl: featureCustomUrl,
    },
    updatedBy: adminUid,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteConfig', 'popupAd'), {
    ...sanitized,
    updatedAt: serverTimestamp(),
  });

  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  batch.set(doc(db, 'adminLogs', logId), {
    adminUid,
    action: 'update_popup_ad',
    targetType: 'siteConfig',
    targetId: 'popupAd',
    note: `Active popup set to: ${activeAdType}`.slice(0, 400),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/popupAd');
  }

  return sanitized;
}
