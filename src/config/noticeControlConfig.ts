import type { CSSProperties } from 'react';
import { publicAsset } from '../data/channelData';
import type { PageId } from '../data/iatxPortalData';

export type NoticeTheme =
  | 'purple'
  | 'silver'
  | 'orange'
  | 'obsidian-bento'
  | 'frosted-glass'
  | 'frost-sky'
  | 'neon-prism-rim';

export type NoticeAudience = 'all' | 'signed_in' | 'subscribers';
export type NoticeCardSpan = 'auto' | 'compact' | 'wide' | 'full';
export type NoticeCardRadius = 'sharp' | 'rounded' | 'soft';
export type NoticeCardLayout = 'standard' | 'split-right' | 'banner-top' | 'sticker-corner';
export type NoticeImageFit = 'contain' | 'cover';
export type NoticeImageSize = 'sm' | 'md' | 'lg';
export type NoticeImagePosition = 'center' | 'top' | 'bottom-right';
export type NoticeButtonTargetType = 'internal' | 'external';
export type NoticeButtonVariant = 'primary' | 'secondary' | 'outline';

export interface NoticeActionButton {
  label: string;
  targetType: NoticeButtonTargetType;
  target: string;
  variant: NoticeButtonVariant;
}

export const NOTICE_ALLOWED_THEMES: NoticeTheme[] = [
  'purple',
  'silver',
  'orange',
  'obsidian-bento',
  'frosted-glass',
  'frost-sky',
  'neon-prism-rim',
];

export const NOTICE_ALLOWED_INTERNAL_PAGES: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'counselling', label: 'Counselling Help' },
  { id: 'rank-predictor', label: 'Rank Predictor' },
  { id: 'college-decider', label: 'College Decider' },
  { id: 'college-space', label: 'College Space' },
  { id: 'institutes', label: 'Institutes Directory' },
  { id: 'internship-hunt', label: 'Internship Hunt' },
  { id: 'subscription', label: 'Subscription / Free vs Paid' },
  { id: 'notice-board', label: 'Notice Board' },
  { id: 'my-account', label: 'My Account' },
];

export const NOTICE_ALLOWED_INTERNAL_PAGE_IDS = new Set<string>(
  NOTICE_ALLOWED_INTERNAL_PAGES.map((p) => p.id)
);

export interface NoticeThemeMeta {
  id: NoticeTheme;
  label: string;
  group: 'halftone' | 'bento';
  isLightSurface: boolean;
  className: string;
  style?: CSSProperties;
  metaTextClass: string;
  bodyTextClass: string;
  titleTextClass: string;
  dividerClass: string;
}

export const NOTICE_THEME_CATALOG: NoticeThemeMeta[] = [
  {
    id: 'purple',
    label: 'Purple Halftone',
    group: 'halftone',
    isLightSurface: false,
    className: 'home-halftone-card home-halftone-purple notice-halftone-border-purple border',
    metaTextClass: 'text-purple-200/90',
    bodyTextClass: 'text-zinc-200/90',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.12]',
  },
  {
    id: 'silver',
    label: 'Silver Halftone',
    group: 'halftone',
    isLightSurface: false,
    className: 'home-halftone-card home-halftone-silver notice-halftone-border-silver border',
    metaTextClass: 'text-zinc-300',
    bodyTextClass: 'text-zinc-200/90',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.12]',
  },
  {
    id: 'orange',
    label: 'Orange Halftone',
    group: 'halftone',
    isLightSurface: false,
    className: 'home-halftone-card notice-halftone-orange notice-halftone-border-orange border',
    metaTextClass: 'text-orange-200/90',
    bodyTextClass: 'text-zinc-200/90',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.12]',
  },
  {
    id: 'obsidian-bento',
    label: 'Matte Dark Bento',
    group: 'bento',
    isLightSurface: false,
    className: 'relative overflow-hidden',
    style: {
      background:
        'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'rgba(255, 255, 255, 0.09)',
      boxShadow:
        'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 14px 30px -16px rgba(0, 0, 0, 0.88)',
    },
    metaTextClass: 'text-zinc-300',
    bodyTextClass: 'text-zinc-300',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.1]',
  },
  {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    group: 'bento',
    isLightSurface: false,
    className: 'relative overflow-hidden',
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
    metaTextClass: 'text-zinc-200',
    bodyTextClass: 'text-zinc-200/90',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.14]',
  },
  {
    id: 'frost-sky',
    label: 'Frost Sky Aura',
    group: 'bento',
    isLightSurface: true,
    className: 'relative overflow-hidden',
    style: {
      background:
        'radial-gradient(85% 130% at 18% 45%, #3b82f6 0%, rgba(96, 165, 250, 0.88) 36%, rgba(226, 232, 240, 0.96) 76%, #f8ebe0 100%) padding-box, linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(147,197,253,0.75) 100%) border-box',
      borderWidth: '1px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 -4px 12px rgba(255,255,255,0.85), 0 12px 28px -12px rgba(56, 139, 255, 0.55)',
    },
    metaTextClass: 'text-slate-800',
    bodyTextClass: 'text-slate-900/90',
    titleTextClass: 'text-slate-950',
    dividerClass: 'border-t border-slate-900/15',
  },
  {
    id: 'neon-prism-rim',
    label: 'Neon Spectrum Rim',
    group: 'bento',
    isLightSurface: false,
    className: 'relative overflow-hidden',
    style: {
      background:
        'linear-gradient(180deg, #0d0d11 0%, #09090c 100%) padding-box, linear-gradient(105deg, #22d3ee 0%, #bef264 34%, #f59e0b 68%, #fb7185 100%) border-box',
      borderWidth: '1.5px',
      borderStyle: 'solid',
      borderColor: 'transparent',
      boxShadow:
        'inset 0 1px 0 rgba(255,255,255,0.08), 0 12px 26px -14px rgba(251, 113, 133, 0.45)',
    },
    metaTextClass: 'text-zinc-300',
    bodyTextClass: 'text-zinc-200/90',
    titleTextClass: 'text-white',
    dividerClass: 'border-t border-white/[0.12]',
  },
];

const NOTICE_THEME_MAP = new Map<NoticeTheme, NoticeThemeMeta>(
  NOTICE_THEME_CATALOG.map((t) => [t.id, t])
);

export function getNoticeThemeMeta(theme: NoticeTheme): NoticeThemeMeta {
  return NOTICE_THEME_MAP.get(theme) ?? NOTICE_THEME_CATALOG[1];
}

export function sanitizeNoticeTheme(raw: unknown): NoticeTheme {
  if (typeof raw === 'string' && NOTICE_THEME_MAP.has(raw as NoticeTheme)) {
    return raw as NoticeTheme;
  }
  return 'silver';
}

export interface NoticeAssetOption {
  key: string;
  label: string;
  category: string;
}

/**
 * Curated catalog of EXISTING homepage assets already stored under /public/assets/aistudio/.
 * Notices persist only the short `key` filename for maximum storage efficiency (zero copies).
 */
export const NOTICE_SHARED_ASSETS: NoticeAssetOption[] = [
  { key: 'Heavy_Price_Drop_Sale_Illustration__1__c45ae5bb.png', label: 'Price Drop Offer', category: 'Offers' },
  { key: 'Counseling_Guidance_Sticker_Illustration__1__9f1fa9bf.png', label: 'Counselling Sticker', category: 'Stickers' },
  { key: 'Rank_Predictor_Achievement_Analytics__1__f35e37d8.png', label: 'Rank Predictor Sticker', category: 'Stickers' },
  { key: 'Neoclassical_University_Hall_Sticker__1__32d368f6.png', label: 'College Space Hall', category: 'Stickers' },
  { key: 'IISER_Administrative_Complex_Sticker_Illustration_daff7c0a.png', label: 'IISc / Institute Cutout', category: 'Stickers' },
  { key: 'Festive_IISER_Administrative_Complex_Cutout_c71fe2e6.png', label: 'Festive Institute', category: 'Stickers' },
  { key: 'Virtual_Classroom_Growth_Sticker__1__0801579f.png', label: 'Virtual Classroom', category: 'Stickers' },
  { key: 'Bright_Classroom_Lecture_Scene__1__92ad65fd.png', label: 'Classroom Lecture', category: 'Scenes' },
  { key: 'Cheering_Graduate_with_Diploma__1__5dff88d1.png', label: 'Graduate Diploma', category: 'Scenes' },
  { key: 'Golden_Star_Award_Badge_Sticker__1__8d1b4f4a.png', label: 'Golden Star Award', category: 'Badges' },
  { key: 'image_262f1b2b.png', label: 'Educator Whiteboard', category: 'Scenes' },
  { key: 'image_26c51a2e.png', label: 'Student Studying', category: 'Scenes' },
  { key: 'image_428480ec.png', label: 'Institutes Map Pin', category: 'Scenes' },
  { key: 'image_7f5294be.png', label: 'Target Marks Badge', category: 'Badges' },
  { key: 'c97dcd2a-1cf6-4cdd-a9fe-9020127c7306_4ca42d8b.png', label: 'NSICGP Guide Banner', category: 'Banners' },
  { key: '0287457e-dfb3-4837-8767-0ec8f1cd2831_226fca6f.png', label: 'Free vs Paid Banner', category: 'Banners' },
  { key: 'Anand_IISER_Cinematic_Channel_Branding_ba65e49d.png', label: 'Channel Banner', category: 'Banners' },
];

export const NOTICE_ASSET_KEYS = new Set<string>(NOTICE_SHARED_ASSETS.map((a) => a.key));

export function resolveNoticeAssetUrl(assetKey?: string): string {
  if (!assetKey || !NOTICE_ASSET_KEYS.has(assetKey)) return '';
  return publicAsset(`assets/aistudio/${assetKey}`);
}

export const NOTICE_AUDIENCE_OPTIONS: { id: NoticeAudience; label: string; hint: string }[] = [
  { id: 'all', label: 'All Students', hint: 'Public board & home ticker' },
  { id: 'signed_in', label: 'Signed-In Users', hint: 'Hidden from signed-out visitors' },
  { id: 'subscribers', label: 'Subscribers Only', hint: 'Active NSICGP members only' },
];

export const NOTICE_SPAN_OPTIONS: { id: NoticeCardSpan; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'compact', label: 'Compact' },
  { id: 'wide', label: 'Wide' },
  { id: 'full', label: 'Full Row' },
];

export const NOTICE_RADIUS_OPTIONS: { id: NoticeCardRadius; label: string; px: string }[] = [
  { id: 'sharp', label: 'Sharp', px: '8px' },
  { id: 'rounded', label: 'Rounded', px: '14px' },
  { id: 'soft', label: 'Soft', px: '22px' },
];

export const NOTICE_LAYOUT_OPTIONS: { id: NoticeCardLayout; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'split-right', label: 'Split Right' },
  { id: 'banner-top', label: 'Top Banner' },
  { id: 'sticker-corner', label: 'Corner Sticker' },
];

export function getNoticeRadiusClass(radius?: NoticeCardRadius): string {
  switch (radius) {
    case 'sharp':
      return 'rounded-[8px]';
    case 'soft':
      return 'rounded-[22px]';
    case 'rounded':
    default:
      return 'rounded-[14px]';
  }
}

export function sanitizeNoticeAudience(raw: unknown): NoticeAudience {
  if (raw === 'signed_in' || raw === 'subscribers') return raw;
  return 'all';
}

export function sanitizeNoticeCardSpan(raw: unknown): NoticeCardSpan {
  if (raw === 'compact' || raw === 'wide' || raw === 'full') return raw;
  return 'auto';
}

export function sanitizeNoticeCardRadius(raw: unknown): NoticeCardRadius {
  if (raw === 'sharp' || raw === 'soft') return raw;
  return 'rounded';
}

export function sanitizeNoticeCardLayout(raw: unknown): NoticeCardLayout {
  if (raw === 'split-right' || raw === 'banner-top' || raw === 'sticker-corner') return raw;
  return 'standard';
}

export function sanitizeNoticeImageFit(raw: unknown): NoticeImageFit {
  return raw === 'cover' ? 'cover' : 'contain';
}

export function sanitizeNoticeImageSize(raw: unknown): NoticeImageSize {
  if (raw === 'sm' || raw === 'lg') return raw;
  return 'md';
}

export function sanitizeNoticeImagePosition(raw: unknown): NoticeImagePosition {
  if (raw === 'top' || raw === 'bottom-right') return raw;
  return 'center';
}

export function sanitizeNoticeAssetKey(raw: unknown): string {
  if (typeof raw === 'string' && NOTICE_ASSET_KEYS.has(raw)) return raw;
  return '';
}

export function sanitizeNoticeButtons(raw: unknown): NoticeActionButton[] {
  if (!Array.isArray(raw)) return [];
  const clean: NoticeActionButton[] = [];
  for (const item of raw.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = String(obj.label ?? '').trim().slice(0, 36);
    const targetType: NoticeButtonTargetType =
      obj.targetType === 'external' ? 'external' : 'internal';
    const rawTarget = String(obj.target ?? '').trim().slice(0, 512);
    const variant: NoticeButtonVariant =
      obj.variant === 'primary' || obj.variant === 'outline' ? obj.variant : 'secondary';
    if (!label) continue;
    if (targetType === 'internal') {
      if (!NOTICE_ALLOWED_INTERNAL_PAGE_IDS.has(rawTarget)) continue;
    } else {
      if (!rawTarget.startsWith('https://')) continue;
    }
    clean.push({ label, targetType, target: rawTarget, variant });
  }
  return clean;
}
