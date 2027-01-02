import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CareerGate, NavItemConfig } from './navbarConfig';
import { DEFAULT_NAVBAR_ITEMS, sanitizeNavbarItems } from './navbarConfig';

export type CareerTrackType = 'internship' | 'workshop';
export type CareerThumbnailPreset = 'sticker-trio' | 'badge-grid' | 'bauhaus-tile' | 'nordic-star';
export type CareerThumbnailPalette = 'coral' | 'amber' | 'emerald' | 'cobalt' | 'lavender' | 'cream';
export type CareerCardDesign = 'amber-panel' | 'cobalt-chips' | 'coral-deck' | 'emerald-aurora';

/** Dedicated subscription product ID for the Career Workshop Pass (separate from Counselling Guide). */
export const CAREER_WORKSHOP_PRODUCT_ID = 'career_workshops';

/**
 * Single unified UTC YYYY-MM-DD expiry check matching Firestore Security Rules:
 * `timestamp.date(Y, M, D) + duration.value(24, 'h') > request.time`
 * Treats empty/missing expiry as unexpired so admin-granted records without a date remain valid.
 */
export function isUtcDateUnexpired(expiryDate: unknown): boolean {
  if (!expiryDate || expiryDate === '') return true;
  if (typeof expiryDate !== 'string') return false;
  const trimmed = expiryDate.trim();
  if (trimmed === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const now = new Date();
  const todayUtcIso = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  return trimmed >= todayUtcIso;
}

export type WorkshopPassStatus = 'active' | 'expired' | 'none';

export function getWorkshopPassStatus(
  sub: { status?: string; expiryDate?: unknown } | null | undefined
): WorkshopPassStatus {
  if (!sub || !sub.status) return 'none';
  if (sub.status === 'active') {
    return isUtcDateUnexpired(sub.expiryDate) ? 'active' : 'expired';
  }
  if (sub.status === 'expired' || sub.status === 'suspended' || sub.status === 'rejected') {
    return 'expired';
  }
  return 'none';
}

export interface CareerWorkshopMilestone {
  id: string;
  label: string;
  completed: boolean;
}

export interface CareerTagPresetGroup {
  id: string;
  name: string;
  priceInr: number;
  previousPriceInr: number | null;
  discountLabel: string;
  extraTags: string[];
}

export interface CareerTrack {
  id: string;
  type: CareerTrackType;
  title: string;
  shortTagline: string;
  description: string;
  durationLabel: string;
  modeLabel: string;
  thumbnailPreset: CareerThumbnailPreset;
  thumbnailPalette: CareerThumbnailPalette;
  thumbnailBadge: string;
  /** Vertical mesh-gradient card design shown in the Career split workspace */
  cardDesign: CareerCardDesign;
  /** External HTTPS URL (Google Form, Razorpay link, registration URL, etc.) */
  actionUrl: string;
  actionButtonLabel: string;
  /** Workshops only (internships are always unpaid) */
  priceInr: number | null;
  previousPriceInr: number | null;
  discountLabel: string;
  extraTags: string[];
  /** Workshops only — admin-tickable milestone progress bar */
  milestones: CareerWorkshopMilestone[];
  /** Optional default certificate line shown on preview and pre-filled for admin */
  defaultCertificateText: string;
  /** Display order */
  order: number;
  /** Whether the card is visible on the Career page */
  isActive: boolean;
  /** Short meta tags shown in the inline card window (internships or workshops) */
  highlights: string[];
  /** Internships only — take-home assignment or practical deliverables expected */
  takeHomeWork: string;
}

export interface CareerConfig {
  enabled: boolean;
  opensAt: string | null;
  closesAt: string | null;
  headline: string;
  subheadline: string;
  version: number;
  tagPresetGroups: CareerTagPresetGroup[];
  tracks: CareerTrack[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export type CareerCertStatus = 'pending' | 'granted' | 'revoked';

export interface CareerCertRequest {
  requestId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  trackId: string;
  trackType: CareerTrackType;
  trackTitle: string;
  status: CareerCertStatus;
  websiteAccessGranted: boolean;
  customCertificateText: string;
  certificateId: string | null;
  issuedAt: unknown;
  grantedBy: string | null;
  requestedAt: unknown;
  updatedAt: unknown;
}

export const CAREER_CERT_SEAL_URL =
  '/assets/aistudio/image__1__27fd4168.png';

export const DEFAULT_TAG_PRESET_GROUPS: CareerTagPresetGroup[] = [
  {
    id: 'early-bird-499',
    name: 'Early Bird ₹499',
    priceInr: 499,
    previousPriceInr: 999,
    discountLabel: '50% OFF',
    extraTags: ['Live Cohort', 'Verified Certificate', 'Recording Included'],
  },
  {
    id: 'pro-workshop-999',
    name: 'Lab Series ₹999',
    priceInr: 999,
    previousPriceInr: 1799,
    discountLabel: '44% OFF',
    extraTags: ['Hands-on Projects', 'Q&A Support', 'Verified Certificate'],
  },
];

export const DEFAULT_CAREER_CONFIG: CareerConfig = {
  enabled: false,
  opensAt: null,
  closesAt: null,
  headline: 'Career Openings & Skill Workshops',
  subheadline:
    'Unpaid research & creator internships alongside hands-on paid workshops from Anand IISER. Complete any track to request a verified landscape certificate.',
  version: 1,
  tagPresetGroups: DEFAULT_TAG_PRESET_GROUPS,
  tracks: [],
};

const CAREER_CACHE_KEY = 'iatx_career_config_cache_v1';

interface CachedCareerEnvelope {
  version: number;
  config: CareerConfig;
  cachedAt: number;
}

/** Strict URL validator permitting only https:// or http:// URLs (blocks javascript:, data:, etc.) */
export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/** Pure helper checking if Career gate metadata (already inside navbarConfig) is currently live. */
export function isCareerGateActive(
  gate?: Partial<CareerGate> | null,
  nowMs: number = Date.now()
): boolean {
  if (!gate || !gate.enabled) return false;
  if (gate.closesAt) {
    const closesMs = Date.parse(gate.closesAt);
    if (!Number.isNaN(closesMs) && closesMs <= nowMs) {
      return false;
    }
  }
  return true;
}

/**
 * Formats remaining window duration strictly with days, hours, minutes, and seconds
 * (e.g. `2d 05h 14m 09s`) for the top-right countdown flag on opening cards.
 */
export function formatCareerCountdownFull(
  closesAt?: string | null,
  nowMs: number = Date.now()
): string {
  if (!closesAt) return 'Live Window';
  const target = Date.parse(closesAt);
  if (Number.isNaN(target)) return 'Live Window';
  const diff = Math.max(0, target - nowMs);
  if (diff === 0) return '0d 00h 00m 00s';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

/** Generates a random human-readable certificate ID without needing a Firestore counter doc. */
export function generateRandomCertificateId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const year = new Date().getFullYear();
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(8);
    crypto.getRandomValues(buf);
    for (let i = 0; i < buf.length; i += 1) {
      suffix += alphabet[buf[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 8; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `AIX-${year}-${suffix}`;
}

/** Masks a student name for anti-copy certificate preview (e.g. "Aarav Sharma" -> "Aa*** Sh***"). */
export function maskStudentNameForPreview(fullName?: string | null): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'Your Name Here';
  return clean
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => {
      if (part.length <= 2) return `${part[0] || ''}*`;
      return `${part.slice(0, 2)}${'•'.repeat(Math.min(5, part.length - 2))}`;
    })
    .join(' ');
}

export function formatCareerDate(value: unknown, withTime = false): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) date = new Date(parsed);
  } else if (value instanceof Date) {
    date = value;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const sec = (value as { seconds?: number }).seconds;
    if (typeof sec === 'number') date = new Date(sec * 1000);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return withTime
    ? date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
}

export function computeWorkshopProgress(track: CareerTrack): {
  completed: number;
  total: number;
  percent: number;
} {
  if (track.type !== 'workshop' || !Array.isArray(track.milestones) || track.milestones.length === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const total = track.milestones.length;
  const completed = track.milestones.filter((m) => m.completed).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

function readCachedCareerEnvelope(): CachedCareerEnvelope | null {
  try {
    const raw = localStorage.getItem(CAREER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCareerEnvelope;
    if (!parsed || typeof parsed.version !== 'number' || !parsed.config) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedCareerEnvelope(config: CareerConfig): void {
  try {
    const envelope: CachedCareerEnvelope = {
      version: config.version,
      config,
      cachedAt: Date.now(),
    };
    localStorage.setItem(CAREER_CACHE_KEY, JSON.stringify(envelope));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeTrack(raw: unknown, index: number): CareerTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Partial<CareerTrack>;
  const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : `track-${index + 1}`;
  const type: CareerTrackType = t.type === 'workshop' ? 'workshop' : 'internship';
  const rawPreset = t.thumbnailPreset as string | undefined;
  const preset: CareerThumbnailPreset =
    rawPreset === 'sticker-trio' ||
    rawPreset === 'badge-grid' ||
    rawPreset === 'bauhaus-tile' ||
    rawPreset === 'nordic-star'
      ? rawPreset
      : rawPreset === 'hiring-trio'
        ? 'badge-grid'
        : rawPreset === 'clipboard-editorial'
          ? 'bauhaus-tile'
          : 'sticker-trio';
  const rawPalette = t.thumbnailPalette as string | undefined;
  const palette: CareerThumbnailPalette =
    rawPalette === 'coral' ||
    rawPalette === 'amber' ||
    rawPalette === 'emerald' ||
    rawPalette === 'cobalt' ||
    rawPalette === 'lavender' ||
    rawPalette === 'cream'
      ? rawPalette
      : 'cream';

  const milestones: CareerWorkshopMilestone[] =
    type === 'workshop' && Array.isArray(t.milestones)
      ? t.milestones
          .filter((m): m is CareerWorkshopMilestone => Boolean(m && typeof m === 'object' && typeof m.label === 'string'))
          .map((m, mi) => ({
            id: typeof m.id === 'string' && m.id ? m.id : `ms-${mi + 1}`,
            label: m.label.slice(0, 120),
            completed: Boolean(m.completed),
          }))
      : [];

  const rawDesign = t.cardDesign as string | undefined;
  const fallbackWorkshopDesigns: CareerCardDesign[] = ['amber-panel', 'cobalt-chips', 'coral-deck'];
  const fallbackInternshipDesigns: CareerCardDesign[] = ['emerald-aurora', 'cobalt-chips', 'coral-deck'];
  const cardDesign: CareerCardDesign =
    rawDesign === 'amber-panel' ||
    rawDesign === 'cobalt-chips' ||
    rawDesign === 'coral-deck' ||
    rawDesign === 'emerald-aurora'
      ? rawDesign
      : type === 'workshop'
        ? fallbackWorkshopDesigns[index % fallbackWorkshopDesigns.length]
        : fallbackInternshipDesigns[index % fallbackInternshipDesigns.length];

  return {
    id,
    type,
    title: typeof t.title === 'string' ? t.title.slice(0, 160) : 'Untitled Track',
    shortTagline: typeof t.shortTagline === 'string' ? t.shortTagline.slice(0, 160) : '',
    description: typeof t.description === 'string' ? t.description.slice(0, 1500) : '',
    durationLabel: typeof t.durationLabel === 'string' ? t.durationLabel.slice(0, 48) : '4 Weeks',
    modeLabel: typeof t.modeLabel === 'string' ? t.modeLabel.slice(0, 48) : 'Online',
    thumbnailPreset: preset,
    thumbnailPalette: palette,
    thumbnailBadge: typeof t.thumbnailBadge === 'string' ? t.thumbnailBadge.slice(0, 32) : type === 'workshop' ? 'WORKSHOP' : 'INTERNSHIP',
    cardDesign,
    actionUrl: typeof t.actionUrl === 'string' ? sanitizeExternalUrl(t.actionUrl) : '',
    actionButtonLabel:
      typeof t.actionButtonLabel === 'string' && t.actionButtonLabel.trim()
        ? t.actionButtonLabel.slice(0, 48)
        : type === 'workshop'
          ? 'Enroll & Pay'
          : 'Apply Now',
    priceInr: type === 'workshop' && typeof t.priceInr === 'number' && Number.isFinite(t.priceInr) && t.priceInr >= 0 ? Math.round(t.priceInr) : null,
    previousPriceInr:
      type === 'workshop' && typeof t.previousPriceInr === 'number' && Number.isFinite(t.previousPriceInr) && t.previousPriceInr >= 0
        ? Math.round(t.previousPriceInr)
        : null,
    discountLabel: type === 'workshop' && typeof t.discountLabel === 'string' ? t.discountLabel.slice(0, 40) : '',
    extraTags: Array.isArray(t.extraTags)
      ? t.extraTags.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map((x) => x.trim().slice(0, 40)).slice(0, 8)
      : [],
    milestones,
    defaultCertificateText:
      typeof t.defaultCertificateText === 'string'
        ? t.defaultCertificateText.slice(0, 500)
        : '',
    order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : index,
    isActive: t.isActive !== false,
    highlights: Array.isArray(t.highlights)
      ? t.highlights.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map((x) => x.trim().slice(0, 80)).slice(0, 6)
      : [],
    takeHomeWork:
      type === 'internship' && typeof t.takeHomeWork === 'string'
        ? t.takeHomeWork.slice(0, 1000)
        : '',
  };
}

function normalizeTagGroup(raw: unknown, index: number): CareerTagPresetGroup | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<CareerTagPresetGroup>;
  return {
    id: typeof g.id === 'string' && g.id.trim() ? g.id.trim() : `group-${index + 1}`,
    name: typeof g.name === 'string' && g.name.trim() ? g.name.trim().slice(0, 48) : `Preset ${index + 1}`,
    priceInr: typeof g.priceInr === 'number' && Number.isFinite(g.priceInr) && g.priceInr >= 0 ? Math.round(g.priceInr) : 0,
    previousPriceInr:
      typeof g.previousPriceInr === 'number' && Number.isFinite(g.previousPriceInr) && g.previousPriceInr >= 0
        ? Math.round(g.previousPriceInr)
        : null,
    discountLabel: typeof g.discountLabel === 'string' ? g.discountLabel.slice(0, 40) : '',
    extraTags: Array.isArray(g.extraTags)
      ? g.extraTags.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map((x) => x.trim().slice(0, 40)).slice(0, 8)
      : [],
  };
}

function normalizeCareerConfig(raw: Record<string, unknown>): CareerConfig {
  const tracks = Array.isArray(raw.tracks)
    ? raw.tracks
        .map((item, idx) => normalizeTrack(item, idx))
        .filter((item): item is CareerTrack => item !== null)
        .sort((a, b) => a.order - b.order)
    : [];

  const tagPresetGroups = Array.isArray(raw.tagPresetGroups)
    ? raw.tagPresetGroups
        .map((item, idx) => normalizeTagGroup(item, idx))
        .filter((item): item is CareerTagPresetGroup => item !== null)
    : DEFAULT_TAG_PRESET_GROUPS;

  return {
    enabled: Boolean(raw.enabled),
    opensAt: typeof raw.opensAt === 'string' && raw.opensAt.trim() ? raw.opensAt.trim() : null,
    closesAt: typeof raw.closesAt === 'string' && raw.closesAt.trim() ? raw.closesAt.trim() : null,
    headline:
      typeof raw.headline === 'string' && raw.headline.trim()
        ? raw.headline.slice(0, 120)
        : DEFAULT_CAREER_CONFIG.headline,
    subheadline:
      typeof raw.subheadline === 'string' && raw.subheadline.trim()
        ? raw.subheadline.slice(0, 280)
        : DEFAULT_CAREER_CONFIG.subheadline,
    version:
      typeof raw.version === 'number' && Number.isInteger(raw.version) && raw.version >= 1
        ? raw.version
        : 1,
    tagPresetGroups,
    tracks,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedAt: raw.updatedAt,
  };
}

/**
 * Loads full `siteConfig/careerConfig` ONLY when called (Career page or Admin Career tab).
 * Uses `expectedVersion` from `navbarConfig.careerGate` to serve from localStorage cache
 * without spending a Firestore read unless the admin published a newer version.
 */
export async function loadCareerConfig(
  expectedVersion?: number | null,
  forceRefresh = false
): Promise<CareerConfig> {
  if (!forceRefresh && typeof expectedVersion === 'number' && expectedVersion >= 1) {
    const cached = readCachedCareerEnvelope();
    if (cached && cached.version === expectedVersion) {
      return cached.config;
    }
  }

  const path = 'siteConfig/careerConfig';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'careerConfig'));
    if (snap.exists()) {
      const normalized = normalizeCareerConfig(snap.data() as Record<string, unknown>);
      writeCachedCareerEnvelope(normalized);
      return normalized;
    }
    writeCachedCareerEnvelope(DEFAULT_CAREER_CONFIG);
    return DEFAULT_CAREER_CONFIG;
  } catch (err) {
    console.error(`Firestore Error (${OperationType.GET} ${path}):`, err);
    const cached = readCachedCareerEnvelope();
    if (cached) return cached.config;
    return DEFAULT_CAREER_CONFIG;
  }
}

/**
 * Atomically saves `siteConfig/careerConfig` AND updates the lightweight `careerGate`
 * field inside `siteConfig/navbarConfig` with an incremented `version`.
 * Visitors only see `careerGate` on site load (0 extra reads).
 */
export async function adminSaveCareerConfig(
  adminUid: string,
  nextConfig: Omit<CareerConfig, 'version' | 'updatedBy' | 'updatedAt'>,
  currentVersion: number,
  currentNavbarItems?: NavItemConfig[]
): Promise<CareerConfig> {
  const path = 'siteConfig/careerConfig';
  const nextVersion = Math.max(1, Math.floor(currentVersion || 0) + 1);

  const sanitizedTracks: CareerTrack[] = nextConfig.tracks.slice(0, 60).map((t, idx) => ({
    id: (t.id || `track-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || `track-${idx + 1}`,
    type: (t.type === 'workshop' ? 'workshop' : 'internship') as CareerTrackType,
    title: (t.title || 'Untitled Track').trim().slice(0, 160),
    shortTagline: (t.shortTagline || '').trim().slice(0, 160),
    description: (t.description || '').trim().slice(0, 1500),
    durationLabel: (t.durationLabel || '4 Weeks').trim().slice(0, 48),
    modeLabel: (t.modeLabel || 'Online').trim().slice(0, 48),
    thumbnailPreset: t.thumbnailPreset,
    thumbnailPalette: t.thumbnailPalette,
    thumbnailBadge: (t.thumbnailBadge || (t.type === 'workshop' ? 'WORKSHOP' : 'INTERNSHIP')).trim().slice(0, 32),
    cardDesign: t.cardDesign,
    actionUrl: sanitizeExternalUrl(t.actionUrl || ''),
    actionButtonLabel: (t.actionButtonLabel || (t.type === 'workshop' ? 'Enroll & Pay' : 'Apply Now')).trim().slice(0, 48),
    priceInr: t.type === 'workshop' && t.priceInr !== null && Number.isFinite(t.priceInr) ? Math.max(0, Math.round(t.priceInr)) : null,
    previousPriceInr:
      t.type === 'workshop' && t.previousPriceInr !== null && Number.isFinite(t.previousPriceInr)
        ? Math.max(0, Math.round(t.previousPriceInr))
        : null,
    discountLabel: t.type === 'workshop' ? (t.discountLabel || '').trim().slice(0, 40) : '',
    extraTags: (t.extraTags || []).map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 8),
    milestones:
      t.type === 'workshop'
        ? (t.milestones || []).slice(0, 20).map((m, mi) => ({
            id: m.id || `ms-${mi + 1}`,
            label: m.label.trim().slice(0, 120),
            completed: Boolean(m.completed),
          }))
        : [],
    defaultCertificateText: (t.defaultCertificateText || '').trim().slice(0, 500),
    order: idx,
    isActive: Boolean(t.isActive),
    highlights: (t.highlights || []).map((h) => h.trim().slice(0, 80)).filter(Boolean).slice(0, 6),
    takeHomeWork:
      t.type === 'internship' ? (t.takeHomeWork || '').trim().slice(0, 1000) : '',
  }));

  const sanitizedGroups = nextConfig.tagPresetGroups.slice(0, 30).map((g, idx) => ({
    id: (g.id || `group-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `group-${idx + 1}`,
    name: (g.name || `Preset ${idx + 1}`).trim().slice(0, 48),
    priceInr: Math.max(0, Math.round(Number(g.priceInr) || 0)),
    previousPriceInr:
      g.previousPriceInr !== null && Number.isFinite(g.previousPriceInr)
        ? Math.max(0, Math.round(g.previousPriceInr))
        : null,
    discountLabel: (g.discountLabel || '').trim().slice(0, 40),
    extraTags: (g.extraTags || []).map((tag) => tag.trim().slice(0, 40)).filter(Boolean).slice(0, 8),
  }));

  const careerGate: CareerGate = {
    enabled: Boolean(nextConfig.enabled),
    closesAt: nextConfig.closesAt ? nextConfig.closesAt.slice(0, 40) : null,
    version: nextVersion,
  };

  // Ensure navbarConfig has a valid items array (reverts 'career' slot automatically if disabled)
  const navSnap = currentNavbarItems ? null : await getDoc(doc(db, 'siteConfig', 'navbarConfig'));
  const rawNavItems = currentNavbarItems
    ? currentNavbarItems
    : navSnap && navSnap.exists()
      ? navSnap.data().items
      : DEFAULT_NAVBAR_ITEMS;
  const sanitizedNavItems = sanitizeNavbarItems(rawNavItems, careerGate).map((item) => ({
    slotId: item.slotId,
    targetPage: item.targetPage,
    label: item.label,
    isSwappable: Boolean(item.isSwappable),
  }));

  const payload: CareerConfig = {
    enabled: careerGate.enabled,
    opensAt: nextConfig.opensAt ? nextConfig.opensAt.slice(0, 40) : null,
    closesAt: careerGate.closesAt,
    headline: (nextConfig.headline || DEFAULT_CAREER_CONFIG.headline).trim().slice(0, 120),
    subheadline: (nextConfig.subheadline || DEFAULT_CAREER_CONFIG.subheadline).trim().slice(0, 280),
    version: nextVersion,
    tagPresetGroups: sanitizedGroups,
    tracks: sanitizedTracks,
    updatedBy: adminUid,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'siteConfig', 'careerConfig'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'siteConfig', 'navbarConfig'),
      {
        items: sanitizedNavItems,
        careerGate,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();

    const saved: CareerConfig = {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    writeCachedCareerEnvelope(saved);
    return saved;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    throw err;
  }
}

export function buildCareerCertRequestId(userId: string, trackId: string): string {
  return `${userId}_${trackId}`;
}

/**
 * Student declares track completion.
 * Deterministic doc ID `{uid}_{trackId}` prevents duplicate requests without any counter or transaction.
 */
export async function submitCareerCertDeclaration(params: {
  userId: string;
  studentName: string;
  studentEmail: string;
  track: CareerTrack;
}): Promise<CareerCertRequest> {
  const requestId = buildCareerCertRequestId(params.userId, params.track.id);
  const path = `careerCertRequests/${requestId}`;

  const docPayload = {
    requestId,
    userId: params.userId,
    studentName: (params.studentName || params.studentEmail.split('@')[0] || 'Student').trim().slice(0, 120),
    studentEmail: params.studentEmail.trim().slice(0, 254),
    trackId: params.track.id.slice(0, 80),
    trackType: params.track.type,
    trackTitle: params.track.title.trim().slice(0, 160),
    status: 'pending' as CareerCertStatus,
    websiteAccessGranted: false,
    customCertificateText: '',
    certificateId: null,
    issuedAt: null,
    grantedBy: null,
  };

  try {
    await setDoc(doc(db, 'careerCertRequests', requestId), {
      ...docPayload,
      requestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...docPayload,
      requestedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

/** Query student's own certificate requests ONLY when Career or Account/Certificates opens. */
export async function loadMyCareerCertRequests(userId: string): Promise<CareerCertRequest[]> {
  if (!userId) return [];
  const path = 'careerCertRequests';
  try {
    const q = query(
      collection(db, 'careerCertRequests'),
      where('userId', '==', userId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CareerCertRequest)
      .sort((a, b) => {
        const toMs = (val: unknown): number => {
          if (!val) return 0;
          if (typeof val === 'string') return Date.parse(val) || 0;
          if (typeof val === 'object' && val !== null && 'seconds' in val) {
            return Number((val as { seconds: number }).seconds) * 1000;
          }
          return 0;
        };
        return toMs(b.updatedAt) - toMs(a.updatedAt);
      });
  } catch (err) {
    console.error(`Firestore Error (${OperationType.LIST} ${path}):`, err);
    return [];
  }
}

/** Admin list query (capped at 50 reads per manual fetch). */
export async function adminListCareerCertRequests(): Promise<CareerCertRequest[]> {
  const path = 'careerCertRequests';
  try {
    const q = query(collection(db, 'careerCertRequests'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CareerCertRequest)
      .sort((a, b) => {
        // Pending first, then newest updated
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (b.status === 'pending' && a.status !== 'pending') return 1;
        const at =
          typeof a.updatedAt === 'object' && a.updatedAt && 'seconds' in a.updatedAt
            ? Number((a.updatedAt as { seconds: number }).seconds)
            : 0;
        const bt =
          typeof b.updatedAt === 'object' && b.updatedAt && 'seconds' in b.updatedAt
            ? Number((b.updatedAt as { seconds: number }).seconds)
            : 0;
        return bt - at;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

/**
 * Grants website certificate download access.
 * Snapshots `trackTitle` and `customCertificateText` permanently so editing/deleting tracks
 * never breaks issued certificates. Also sets `careerCertUnread: true` on `users/{userId}`
 * so the Navbar red dot + Account red alert box trigger with ZERO extra site-load queries.
 */
export async function adminGrantCareerCertificate(params: {
  adminUid: string;
  request: CareerCertRequest;
  trackTitleSnapshot: string;
  customCertificateText: string;
  certificateId?: string;
}): Promise<CareerCertRequest> {
  const path = `careerCertRequests/${params.request.requestId}`;
  const certificateId = (params.certificateId || params.request.certificateId || generateRandomCertificateId())
    .trim()
    .slice(0, 40);
  const trackTitle = (params.trackTitleSnapshot || params.request.trackTitle).trim().slice(0, 160);
  const customCertificateText = (params.customCertificateText || '').trim().slice(0, 500);

  const reqRef = doc(db, 'careerCertRequests', params.request.requestId);
  const userRef = doc(db, 'users', params.request.userId);

  try {
    const batch = writeBatch(db);
    batch.update(reqRef, {
      trackTitle,
      customCertificateText,
      certificateId,
      status: 'granted',
      websiteAccessGranted: true,
      grantedBy: params.adminUid,
      issuedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(userRef, {
      careerCertUnread: true,
      careerCertUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...params.request,
      trackTitle,
      customCertificateText,
      certificateId,
      status: 'granted',
      websiteAccessGranted: true,
      grantedBy: params.adminUid,
      issuedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminRevokeCareerCertificate(
  adminUid: string,
  request: CareerCertRequest
): Promise<CareerCertRequest> {
  const path = `careerCertRequests/${request.requestId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'careerCertRequests', request.requestId), {
      status: 'revoked',
      websiteAccessGranted: false,
      grantedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...request,
      status: 'revoked',
      websiteAccessGranted: false,
      grantedBy: adminUid,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function adminDeleteCareerCertRequest(requestId: string): Promise<void> {
  const path = `careerCertRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'careerCertRequests', requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}

/**
 * Flags a signed-in student's profile when they click Enroll / Apply so the admin sees a
 * manual red review indicator under Admin -> Users -> Workshop & Internship.
 * Never throws or blocks opening the external registration/application link.
 */
export async function recordCareerEnrollClick(
  userId: string,
  track: CareerTrack
): Promise<void> {
  if (!userId) return;
  try {
    await updateDoc(doc(db, 'users', userId), {
      careerEnrollPending: true,
      careerEnrollTrackId: (track.id || '').slice(0, 80),
      careerEnrollTrackTitle: (track.title || 'Career Opening').trim().slice(0, 160),
      careerEnrollTrackType: track.type,
      careerEnrollClickedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not record Career Enroll/Apply flag:', err);
  }
}

/**
 * Admin manually clears the red review flag after checking a student's Enroll/Apply click.
 */
export async function adminClearCareerEnrollFlag(targetUid: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      careerEnrollPending: false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

/** Deduplicates and clamps Career track IDs to match Firestore rules (max 50 items, <= 80 chars). */
export function sanitizeEnrolledCareerTrackIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 80);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
    if (cleaned.length >= 50) break;
  }
  return cleaned;
}

/**
 * Admin-only update of a student's enrolled Workshop & Internship track IDs.
 * Optionally clears the red `careerEnrollPending` review flag in the same write.
 */
export async function adminUpdateUserCareerEnrollments(
  targetUid: string,
  trackIds: string[],
  alsoClearPendingFlag = false
): Promise<string[]> {
  const path = `users/${targetUid}`;
  const cleaned = sanitizeEnrolledCareerTrackIds(trackIds);
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      enrolledCareerTrackIds: cleaned,
      ...(alsoClearPendingFlag ? { careerEnrollPending: false } : {}),
      updatedAt: serverTimestamp(),
    });
    return cleaned;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}
