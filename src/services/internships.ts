import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INSTITUTES } from '../data/iatxPortalData';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type InternshipCategory = 'Research' | 'Company';
export type StipendType = 'Paid' | 'Unpaid' | 'Not specified';
export type InternshipMode = 'Online' | 'Offline' | 'Hybrid';
export type PublicationStatus = 'draft' | 'published' | 'unpublished';
export type AvailabilityStatus = 'Upcoming' | 'Open' | 'Closing Soon' | 'Expired';
export type OrganizationType = 'Research Institute' | 'University' | 'Company' | 'Other';

export const ACADEMIC_DOMAINS = [
  'Computer Science',
  'Data Science',
  'Artificial Intelligence / Machine Learning',
  'Mathematics / Statistics',
  'Physics',
  'Chemistry',
  'Biology',
  'Earth Science',
  'Electronics',
  'Engineering',
  'Interdisciplinary',
  'Other',
] as const;

export type AcademicDomain = (typeof ACADEMIC_DOMAINS)[number];

export interface OrganizationLogoRecord {
  id: string;
  organizationName: string;
  shortName: string;
  aliases: string[];
  organizationType: OrganizationType;
  logoUrl: string;
  officialWebsite: string;
  isActive: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
  lastUpdated: Timestamp | null;
}

export interface OrganizationLogoInput {
  id?: string;
  organizationName: string;
  shortName: string;
  aliases: string[];
  organizationType: OrganizationType;
  logoUrl: string;
  officialWebsite: string;
  isActive: boolean;
}

export interface InternshipRecord {
  id: string;
  title: string;
  organizationId: string;
  internshipCategory: InternshipCategory;
  role: string;
  mentorName: string;
  description: string;
  subjects: string[];
  eligibility: string;
  duration: string;
  stipendType: StipendType;
  stipendAmount: string;
  mode: InternshipMode;
  location: string;
  applicationUrl: string;
  applicationOpenDate: Timestamp | null;
  applicationDeadline: Timestamp | null;
  expiryDate: Timestamp | null;
  closingSoonDays: number;
  listingDate: Timestamp | null;
  lastUpdated: Timestamp | null;
  status: PublicationStatus;
  createdBy: string;
}

export interface InternshipInput {
  id?: string;
  title: string;
  organizationId: string;
  internshipCategory: InternshipCategory;
  role: string;
  mentorName: string;
  description: string;
  subjects: string[];
  eligibility: string;
  duration: string;
  stipendType: StipendType;
  stipendAmount: string;
  mode: InternshipMode;
  location: string;
  applicationUrl: string;
  applicationOpenDate: Timestamp | null;
  applicationDeadline: Timestamp | null;
  expiryDate: Timestamp | null;
  closingSoonDays: number;
  status: PublicationStatus;
}

export const INTERNSHIP_HUNT_DISCLAIMER =
  "Internship Hunt is an independent internship discovery platform. We curate internship opportunities for students but do not provide internships, conduct recruitment, process applications, or guarantee selection. Applications must be submitted through the respective organization's official portal.";

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 120);
}

function slugifyId(text: string): string {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || makeDocId('org');
}

function asTimestampOrNull(val: unknown): Timestamp | null {
  if (!val) return null;
  if (val instanceof Timestamp) return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return val as Timestamp;
  }
  return null;
}

function normalizeStringList(items: unknown, maxItems: number): string[] {
  if (!Array.isArray(items)) return [];
  const cleaned: string[] = [];
  for (const entry of items) {
    if (typeof entry === 'string') {
      const trimmed = entry.trim().slice(0, 128);
      if (trimmed && !cleaned.includes(trimmed)) {
        cleaned.push(trimmed);
      }
    }
    if (cleaned.length >= maxItems) break;
  }
  return cleaned;
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 512) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isValidOptionalHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return isValidHttpsUrl(trimmed);
}

export function verifyImageLoads(
  url: string,
  timeoutMs = 7000
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = url.trim();
  if (!isValidHttpsUrl(trimmed)) {
    return Promise.resolve({
      ok: false,
      error: 'Enter a valid external https:// image URL.',
    });
  }

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        ok: false,
        error: 'Image timed out while loading. Verify the URL is publicly accessible.',
      });
    }, timeoutMs);

    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (img.naturalWidth === 0 && img.naturalHeight === 0) {
        resolve({ ok: false, error: 'URL did not render a valid image.' });
        return;
      }
      resolve({ ok: true });
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve({
        ok: false,
        error: 'Could not load image from this URL. Check that it links directly to a public image.',
      });
    };
    img.src = trimmed;
  });
}

export function dateInputToStartTimestamp(dateStr: string): Timestamp | null {
  const clean = dateStr.trim();
  if (!clean) return null;
  const parsed = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return Timestamp.fromDate(parsed);
}

export function dateInputToEndTimestamp(dateStr: string): Timestamp | null {
  const clean = dateStr.trim();
  if (!clean) return null;
  const parsed = new Date(`${clean}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) return null;
  return Timestamp.fromDate(parsed);
}

export function timestampToDateInput(ts: Timestamp | null): string {
  if (!ts) return '';
  const d = ts.toDate();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatInternshipDate(ts: Timestamp | null, fallback = 'Not specified'): string {
  if (!ts) return fallback;
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function computeAvailabilityStatus(
  item: Pick<InternshipRecord, 'applicationOpenDate' | 'applicationDeadline' | 'expiryDate' | 'closingSoonDays'>,
  nowMs: number = Date.now()
): AvailabilityStatus {
  const expiryMs = item.expiryDate ? item.expiryDate.toMillis() : null;
  const deadlineMs = item.applicationDeadline ? item.applicationDeadline.toMillis() : null;
  const openMs = item.applicationOpenDate ? item.applicationOpenDate.toMillis() : null;

  if (expiryMs !== null && nowMs >= expiryMs) {
    return 'Expired';
  }
  if (deadlineMs !== null && nowMs > deadlineMs) {
    return 'Expired';
  }
  if (openMs !== null && nowMs < openMs) {
    return 'Upcoming';
  }

  const closingWindowDays = Math.min(60, Math.max(1, item.closingSoonDays || 7));
  const closingThresholdMs = closingWindowDays * 24 * 60 * 60 * 1000;
  const targetMs = deadlineMs ?? expiryMs;
  if (targetMs !== null && targetMs - nowMs <= closingThresholdMs) {
    return 'Closing Soon';
  }

  return 'Open';
}

export function isPubliclyActiveInternship(
  item: InternshipRecord,
  nowMs: number = Date.now()
): boolean {
  if (item.status !== 'published') return false;
  if (!item.expiryDate || item.expiryDate.toMillis() <= nowMs) return false;
  return computeAvailabilityStatus(item, nowMs) !== 'Expired';
}

export function isAdminExpiredInternship(
  item: InternshipRecord,
  nowMs: number = Date.now()
): boolean {
  if (item.expiryDate && item.expiryDate.toMillis() <= nowMs) return true;
  if (item.applicationDeadline && item.applicationDeadline.toMillis() < nowMs) return true;
  return false;
}

export function getOrganizationMonogram(name: string, shortName?: string): string {
  const base = (shortName || name || 'ORG').trim();
  const words = base.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 4).toUpperCase();
  }
  return words
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

function mapOrganizationLogo(id: string, raw: Record<string, unknown>): OrganizationLogoRecord {
  const orgType = raw.organizationType;
  const normalizedType: OrganizationType =
    orgType === 'Research Institute' ||
    orgType === 'University' ||
    orgType === 'Company' ||
    orgType === 'Other'
      ? orgType
      : 'Other';

  return {
    id,
    organizationName: String(raw.organizationName || ''),
    shortName: String(raw.shortName || ''),
    aliases: normalizeStringList(raw.aliases, 15),
    organizationType: normalizedType,
    logoUrl: String(raw.logoUrl || ''),
    officialWebsite: String(raw.officialWebsite || ''),
    isActive: raw.isActive !== false,
    createdBy: String(raw.createdBy || ''),
    createdAt: asTimestampOrNull(raw.createdAt),
    lastUpdated: asTimestampOrNull(raw.lastUpdated),
  };
}

function mapInternship(id: string, raw: Record<string, unknown>): InternshipRecord {
  const cat = raw.internshipCategory === 'Company' ? 'Company' : 'Research';
  const stipendType: StipendType =
    raw.stipendType === 'Paid' || raw.stipendType === 'Unpaid' || raw.stipendType === 'Not specified'
      ? raw.stipendType
      : 'Not specified';
  const mode: InternshipMode =
    raw.mode === 'Online' || raw.mode === 'Offline' || raw.mode === 'Hybrid' ? raw.mode : 'Offline';
  const status: PublicationStatus =
    raw.status === 'published' || raw.status === 'unpublished' || raw.status === 'draft'
      ? raw.status
      : 'draft';
  const closingRaw = Number(raw.closingSoonDays);
  const closingSoonDays =
    Number.isFinite(closingRaw) && closingRaw >= 1 && closingRaw <= 60 ? Math.round(closingRaw) : 7;

  return {
    id,
    title: String(raw.title || ''),
    organizationId: String(raw.organizationId || ''),
    internshipCategory: cat,
    role: String(raw.role || ''),
    mentorName: String(raw.mentorName || ''),
    description: String(raw.description || ''),
    subjects: normalizeStringList(raw.subjects, 12),
    eligibility: String(raw.eligibility || ''),
    duration: String(raw.duration || ''),
    stipendType,
    stipendAmount: String(raw.stipendAmount || ''),
    mode,
    location: String(raw.location || ''),
    applicationUrl: String(raw.applicationUrl || ''),
    applicationOpenDate: asTimestampOrNull(raw.applicationOpenDate),
    applicationDeadline: asTimestampOrNull(raw.applicationDeadline),
    expiryDate: asTimestampOrNull(raw.expiryDate),
    closingSoonDays,
    listingDate: asTimestampOrNull(raw.listingDate),
    lastUpdated: asTimestampOrNull(raw.lastUpdated),
    status,
    createdBy: String(raw.createdBy || ''),
  };
}

async function writeAdminLog(
  adminUid: string,
  action: string,
  targetType: string,
  targetId: string,
  note: string
): Promise<void> {
  const logId = makeDocId('log');
  await setDoc(doc(db, 'adminLogs', logId), {
    adminUid,
    action: action.slice(0, 80),
    targetType: targetType.slice(0, 40),
    targetId: targetId.slice(0, 192),
    note: note.slice(0, 400),
    createdAt: serverTimestamp(),
  });
}

// ---------- Public Queries ----------

export async function loadActiveOrganizationLogos(): Promise<OrganizationLogoRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'organizationLogos'), where('isActive', '==', true), limit(200))
    );
    return snap.docs
      .map((d) => mapOrganizationLogo(d.id, d.data()))
      .sort((a, b) => a.organizationName.localeCompare(b.organizationName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'organizationLogos');
  }
}

export async function loadPublicInternships(): Promise<InternshipRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'internships'),
        where('status', '==', 'published'),
        limit(100)
      )
    );
    const nowMs = Date.now();
    return snap.docs
      .map((d) => mapInternship(d.id, d.data()))
      .filter((item) => isPubliclyActiveInternship(item, nowMs))
      .sort((a, b) => (b.listingDate?.toMillis() ?? 0) - (a.listingDate?.toMillis() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'internships');
  }
}

// ---------- Admin Queries & Mutations ----------

export async function loadAllOrganizationLogos(): Promise<OrganizationLogoRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'organizationLogos'), limit(200)));
    return snap.docs
      .map((d) => mapOrganizationLogo(d.id, d.data()))
      .sort((a, b) => a.organizationName.localeCompare(b.organizationName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'organizationLogos');
  }
}

export async function loadAdminInternships(): Promise<InternshipRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'internships'), limit(200)));
    return snap.docs
      .map((d) => mapInternship(d.id, d.data()))
      .sort((a, b) => (b.lastUpdated?.toMillis() ?? 0) - (a.lastUpdated?.toMillis() ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'internships');
  }
}

export async function adminSaveOrganizationLogo(
  adminUid: string,
  input: OrganizationLogoInput,
  existingRecord?: OrganizationLogoRecord
): Promise<string> {
  const organizationName = input.organizationName.trim().slice(0, 160);
  const shortName = input.shortName.trim().slice(0, 60);
  const aliases = normalizeStringList(input.aliases, 15);
  const logoUrl = input.logoUrl.trim().slice(0, 512);
  const officialWebsite = input.officialWebsite.trim().slice(0, 512);

  if (organizationName.length < 2) {
    throw new Error('Organization name must be at least 2 characters.');
  }
  if (shortName.length < 1) {
    throw new Error('Short name is required.');
  }
  if (!isValidOptionalHttpsUrl(logoUrl)) {
    throw new Error('Logo URL must be empty or a valid https:// image URL.');
  }
  if (!isValidOptionalHttpsUrl(officialWebsite)) {
    throw new Error('Official website must be empty or a valid https:// URL.');
  }
  if (logoUrl) {
    const check = await verifyImageLoads(logoUrl);
    if (!check.ok) {
      throw new Error(check.error || 'Logo URL could not be loaded as an image.');
    }
  }

  const orgId = existingRecord?.id || input.id || slugifyId(shortName || organizationName);
  const path = `organizationLogos/${orgId}`;

  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'organizationLogos', orgId), {
        organizationName,
        shortName,
        aliases,
        organizationType: input.organizationType,
        logoUrl,
        officialWebsite,
        isActive: input.isActive,
        lastUpdated: serverTimestamp(),
      });
      await writeAdminLog(
        adminUid,
        'update_organization_logo',
        'organizationLogos',
        orgId,
        `Updated organization ${organizationName}`
      );
    } else {
      await setDoc(doc(db, 'organizationLogos', orgId), {
        organizationName,
        shortName,
        aliases,
        organizationType: input.organizationType,
        logoUrl,
        officialWebsite,
        isActive: input.isActive,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      });
      await writeAdminLog(
        adminUid,
        'create_organization_logo',
        'organizationLogos',
        orgId,
        `Added organization ${organizationName}`
      );
    }
    return orgId;
  } catch (err) {
    handleFirestoreError(err, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adminToggleOrganizationActive(
  adminUid: string,
  org: OrganizationLogoRecord,
  isActive: boolean
): Promise<void> {
  const path = `organizationLogos/${org.id}`;
  try {
    await updateDoc(doc(db, 'organizationLogos', org.id), {
      isActive,
      lastUpdated: serverTimestamp(),
    });
    await writeAdminLog(
      adminUid,
      isActive ? 'activate_organization_logo' : 'deactivate_organization_logo',
      'organizationLogos',
      org.id,
      `${isActive ? 'Activated' : 'Deactivated'} ${org.organizationName}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface SeedOrganizationEntry {
  id: string;
  organizationName: string;
  shortName: string;
  aliases: string[];
  officialWebsite: string;
  logoUrl: string;
}

export const IIT_LOGO_SEEDS: SeedOrganizationEntry[] = [
  {
    id: 'iit-bombay',
    organizationName: 'Indian Institute of Technology Bombay',
    shortName: 'IIT Bombay',
    aliases: ['IITB', 'Bombay', 'Mumbai'],
    officialWebsite: 'https://www.iitb.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitb.ac.in&sz=256',
  },
  {
    id: 'iit-delhi',
    organizationName: 'Indian Institute of Technology Delhi',
    shortName: 'IIT Delhi',
    aliases: ['IITD', 'Delhi', 'New Delhi'],
    officialWebsite: 'https://home.iitd.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitd.ac.in&sz=256',
  },
  {
    id: 'iit-madras',
    organizationName: 'Indian Institute of Technology Madras',
    shortName: 'IIT Madras',
    aliases: ['IITM', 'Madras', 'Chennai'],
    officialWebsite: 'https://www.iitm.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitm.ac.in&sz=256',
  },
  {
    id: 'iit-kanpur',
    organizationName: 'Indian Institute of Technology Kanpur',
    shortName: 'IIT Kanpur',
    aliases: ['IITK', 'Kanpur'],
    officialWebsite: 'https://www.iitk.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitk.ac.in&sz=256',
  },
  {
    id: 'iit-kharagpur',
    organizationName: 'Indian Institute of Technology Kharagpur',
    shortName: 'IIT Kharagpur',
    aliases: ['IITKGP', 'KGP', 'Kharagpur'],
    officialWebsite: 'https://www.iitkgp.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitkgp.ac.in&sz=256',
  },
  {
    id: 'iit-roorkee',
    organizationName: 'Indian Institute of Technology Roorkee',
    shortName: 'IIT Roorkee',
    aliases: ['IITR', 'Roorkee'],
    officialWebsite: 'https://www.iitr.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitr.ac.in&sz=256',
  },
  {
    id: 'iit-guwahati',
    organizationName: 'Indian Institute of Technology Guwahati',
    shortName: 'IIT Guwahati',
    aliases: ['IITG', 'Guwahati'],
    officialWebsite: 'https://www.iitg.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitg.ac.in&sz=256',
  },
  {
    id: 'iit-hyderabad',
    organizationName: 'Indian Institute of Technology Hyderabad',
    shortName: 'IIT Hyderabad',
    aliases: ['IITH', 'Hyderabad'],
    officialWebsite: 'https://www.iith.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iith.ac.in&sz=256',
  },
  {
    id: 'iit-gandhinagar',
    organizationName: 'Indian Institute of Technology Gandhinagar',
    shortName: 'IIT Gandhinagar',
    aliases: ['IITGN', 'Gandhinagar'],
    officialWebsite: 'https://iitgn.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitgn.ac.in&sz=256',
  },
  {
    id: 'iit-bhubaneswar',
    organizationName: 'Indian Institute of Technology Bhubaneswar',
    shortName: 'IIT Bhubaneswar',
    aliases: ['IITBBS', 'Bhubaneswar'],
    officialWebsite: 'https://www.iitbbs.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitbbs.ac.in&sz=256',
  },
  {
    id: 'iit-ropar',
    organizationName: 'Indian Institute of Technology Ropar',
    shortName: 'IIT Ropar',
    aliases: ['IITRPR', 'Ropar'],
    officialWebsite: 'https://www.iitrpr.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitrpr.ac.in&sz=256',
  },
  {
    id: 'iit-patna',
    organizationName: 'Indian Institute of Technology Patna',
    shortName: 'IIT Patna',
    aliases: ['IITP', 'Patna'],
    officialWebsite: 'https://www.iitp.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitp.ac.in&sz=256',
  },
  {
    id: 'iit-jodhpur',
    organizationName: 'Indian Institute of Technology Jodhpur',
    shortName: 'IIT Jodhpur',
    aliases: ['IITJ', 'Jodhpur'],
    officialWebsite: 'https://iitj.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitj.ac.in&sz=256',
  },
  {
    id: 'iit-mandi',
    organizationName: 'Indian Institute of Technology Mandi',
    shortName: 'IIT Mandi',
    aliases: ['Mandi', 'Himachal'],
    officialWebsite: 'https://www.iitmandi.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitmandi.ac.in&sz=256',
  },
  {
    id: 'iit-indore',
    organizationName: 'Indian Institute of Technology Indore',
    shortName: 'IIT Indore',
    aliases: ['IITI', 'Indore'],
    officialWebsite: 'https://www.iiti.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iiti.ac.in&sz=256',
  },
  {
    id: 'iit-bhu-varanasi',
    organizationName: 'Indian Institute of Technology (BHU) Varanasi',
    shortName: 'IIT (BHU) Varanasi',
    aliases: ['IIT BHU', 'IITBHU', 'Varanasi', 'Banaras'],
    officialWebsite: 'https://www.iitbhu.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitbhu.ac.in&sz=256',
  },
  {
    id: 'iit-ism-dhanbad',
    organizationName: 'Indian Institute of Technology (Indian School of Mines) Dhanbad',
    shortName: 'IIT (ISM) Dhanbad',
    aliases: ['IIT ISM', 'IITISM', 'ISM Dhanbad', 'Dhanbad'],
    officialWebsite: 'https://www.iitism.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitism.ac.in&sz=256',
  },
  {
    id: 'iit-tirupati',
    organizationName: 'Indian Institute of Technology Tirupati',
    shortName: 'IIT Tirupati',
    aliases: ['IITTP', 'Tirupati'],
    officialWebsite: 'https://www.iittp.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iittp.ac.in&sz=256',
  },
  {
    id: 'iit-palakkad',
    organizationName: 'Indian Institute of Technology Palakkad',
    shortName: 'IIT Palakkad',
    aliases: ['IITPKD', 'Palakkad'],
    officialWebsite: 'https://iitpkd.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitpkd.ac.in&sz=256',
  },
  {
    id: 'iit-jammu',
    organizationName: 'Indian Institute of Technology Jammu',
    shortName: 'IIT Jammu',
    aliases: ['IITJMU', 'Jammu'],
    officialWebsite: 'https://www.iitjammu.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitjammu.ac.in&sz=256',
  },
  {
    id: 'iit-dharwad',
    organizationName: 'Indian Institute of Technology Dharwad',
    shortName: 'IIT Dharwad',
    aliases: ['IITDH', 'Dharwad'],
    officialWebsite: 'https://www.iitdh.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitdh.ac.in&sz=256',
  },
  {
    id: 'iit-bhilai',
    organizationName: 'Indian Institute of Technology Bhilai',
    shortName: 'IIT Bhilai',
    aliases: ['Bhilai'],
    officialWebsite: 'https://www.iitbhilai.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitbhilai.ac.in&sz=256',
  },
  {
    id: 'iit-goa',
    organizationName: 'Indian Institute of Technology Goa',
    shortName: 'IIT Goa',
    aliases: ['Goa'],
    officialWebsite: 'https://iitgoa.ac.in/',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://iitgoa.ac.in&sz=256',
  },
];

export async function adminSeedAllIits(
  adminUid: string,
  existingOrgs: OrganizationLogoRecord[]
): Promise<{ addedCount: number; skippedCount: number }> {
  const existingIds = new Set(existingOrgs.map((o) => o.id));
  const existingShortNames = new Set(existingOrgs.map((o) => o.shortName.trim().toLowerCase()));
  const existingNames = new Set(existingOrgs.map((o) => o.organizationName.trim().toLowerCase()));
  const batch = writeBatch(db);
  let addedCount = 0;
  let skippedCount = 0;

  for (const iit of IIT_LOGO_SEEDS) {
    if (
      existingIds.has(iit.id) ||
      existingShortNames.has(iit.shortName.trim().toLowerCase()) ||
      existingNames.has(iit.organizationName.trim().toLowerCase())
    ) {
      skippedCount += 1;
      continue;
    }

    batch.set(doc(db, 'organizationLogos', iit.id), {
      organizationName: iit.organizationName.slice(0, 160),
      shortName: iit.shortName.slice(0, 60),
      aliases: normalizeStringList(iit.aliases, 15),
      organizationType: 'University',
      logoUrl: iit.logoUrl.slice(0, 512),
      officialWebsite: iit.officialWebsite.slice(0, 512),
      isActive: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
    });
    addedCount += 1;
  }

  if (addedCount === 0) {
    return { addedCount: 0, skippedCount };
  }

  try {
    await batch.commit();
    await writeAdminLog(
      adminUid,
      'seed_all_iits',
      'organizationLogos',
      'batch_23_iits',
      `Imported ${addedCount} IIT logos (${skippedCount} already existed)`
    );
    return { addedCount, skippedCount };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'organizationLogos');
  }
}

export interface CompanyPortalSeedEntry {
  orgId: string;
  internshipId: string;
  organizationName: string;
  shortName: string;
  aliases: string[];
  logoUrl: string;
  officialWebsite: string;
  applicationUrl: string;
}

export const COMPANY_PORTAL_SEEDS: CompanyPortalSeedEntry[] = [
  {
    orgId: 'google',
    internshipId: 'company-portal-google-2027',
    organizationName: 'Google',
    shortName: 'Google',
    aliases: ['Alphabet', 'Google India', 'Google Careers'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://careers.google.com&sz=256',
    officialWebsite: 'https://www.google.com/about/careers/applications/',
    applicationUrl: 'https://www.google.com/about/careers/applications/',
  },
  {
    orgId: 'microsoft',
    internshipId: 'company-portal-microsoft-2027',
    organizationName: 'Microsoft',
    shortName: 'Microsoft',
    aliases: ['MSFT', 'Microsoft India', 'Microsoft Research'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://careers.microsoft.com&sz=256',
    officialWebsite: 'https://careers.microsoft.com/v2/global/en/home.html',
    applicationUrl: 'https://careers.microsoft.com/v2/global/en/home.html',
  },
  {
    orgId: 'amazon',
    internshipId: 'company-portal-amazon-2027',
    organizationName: 'Amazon',
    shortName: 'Amazon',
    aliases: ['AWS', 'Amazon India', 'Amazon Science'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.amazon.jobs&sz=256',
    officialWebsite: 'https://www.amazon.jobs/en/',
    applicationUrl: 'https://www.amazon.jobs/en/',
  },
  {
    orgId: 'adobe',
    internshipId: 'company-portal-adobe-2027',
    organizationName: 'Adobe',
    shortName: 'Adobe',
    aliases: ['Adobe Research', 'Adobe India'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://careers.adobe.com&sz=256',
    officialWebsite: 'https://careers.adobe.com/',
    applicationUrl: 'https://careers.adobe.com/',
  },
  {
    orgId: 'nvidia',
    internshipId: 'company-portal-nvidia-2027',
    organizationName: 'NVIDIA',
    shortName: 'NVIDIA',
    aliases: ['Nvidia India', 'CUDA', 'GPU'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.nvidia.com&sz=256',
    officialWebsite: 'https://www.nvidia.com/en-us/about-nvidia/careers/',
    applicationUrl: 'https://www.nvidia.com/en-us/about-nvidia/careers/',
  },
  {
    orgId: 'qualcomm',
    internshipId: 'company-portal-qualcomm-2027',
    organizationName: 'Qualcomm',
    shortName: 'Qualcomm',
    aliases: ['Qualcomm India', 'QCT'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://careers.qualcomm.com&sz=256',
    officialWebsite: 'https://careers.qualcomm.com/',
    applicationUrl: 'https://careers.qualcomm.com/',
  },
  {
    orgId: 'intel',
    internshipId: 'company-portal-intel-2027',
    organizationName: 'Intel',
    shortName: 'Intel',
    aliases: ['Intel India', 'Intel Labs'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://jobs.intel.com&sz=256',
    officialWebsite: 'https://jobs.intel.com/',
    applicationUrl: 'https://jobs.intel.com/',
  },
  {
    orgId: 'ibm',
    internshipId: 'company-portal-ibm-2027',
    organizationName: 'IBM',
    shortName: 'IBM',
    aliases: ['IBM Research', 'IBM India'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.ibm.com&sz=256',
    officialWebsite: 'https://www.ibm.com/careers',
    applicationUrl: 'https://www.ibm.com/careers',
  },
  {
    orgId: 'atlassian',
    internshipId: 'company-portal-atlassian-2027',
    organizationName: 'Atlassian',
    shortName: 'Atlassian',
    aliases: ['Atlassian India', 'Jira'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.atlassian.com&sz=256',
    officialWebsite: 'https://www.atlassian.com/company/careers',
    applicationUrl: 'https://www.atlassian.com/company/careers',
  },
  {
    orgId: 'jpmorgan-chase',
    internshipId: 'company-portal-jpmorgan-2027',
    organizationName: 'JPMorgan Chase',
    shortName: 'JPMorgan Chase',
    aliases: ['JPMC', 'JP Morgan', 'JPMorgan'],
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.jpmorgan.com&sz=256',
    officialWebsite: 'https://careers.jpmorgan.com/global/en/students/programs',
    applicationUrl: 'https://careers.jpmorgan.com/global/en/students/programs',
  },
];

export async function adminSeedCompanyInternshipPortals(
  adminUid: string,
  existingOrgs: OrganizationLogoRecord[],
  existingInternships: InternshipRecord[]
): Promise<{ addedInternships: number; addedLogos: number; skippedInternships: number }> {
  const existingOrgById = new Map(existingOrgs.map((o) => [o.id, o]));
  const existingOrgByName = new Map(
    existingOrgs.map((o) => [o.organizationName.trim().toLowerCase(), o])
  );
  const existingInternshipIds = new Set(existingInternships.map((i) => i.id));
  const existingPortalUrls = new Set(
    existingInternships.map((i) => i.applicationUrl.trim().toLowerCase())
  );

  const sixMonthExpiry = dateInputToEndTimestamp('2027-06-30')!;

  const logoBatch = writeBatch(db);
  const internshipBatch = writeBatch(db);
  let addedInternships = 0;
  let addedLogos = 0;
  let skippedInternships = 0;

  for (const entry of COMPANY_PORTAL_SEEDS) {
    const matchedOrg =
      existingOrgById.get(entry.orgId) ||
      existingOrgByName.get(entry.organizationName.trim().toLowerCase());
    const resolvedOrgId = matchedOrg ? matchedOrg.id : entry.orgId;

    if (!matchedOrg) {
      logoBatch.set(doc(db, 'organizationLogos', resolvedOrgId), {
        organizationName: entry.organizationName.slice(0, 160),
        shortName: entry.shortName.slice(0, 60),
        aliases: normalizeStringList(entry.aliases, 15),
        organizationType: 'Company',
        logoUrl: entry.logoUrl.slice(0, 512),
        officialWebsite: entry.officialWebsite.slice(0, 512),
        isActive: true,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      });
      addedLogos += 1;
    }

    if (
      existingInternshipIds.has(entry.internshipId) ||
      existingPortalUrls.has(entry.applicationUrl.trim().toLowerCase())
    ) {
      skippedInternships += 1;
      continue;
    }

    internshipBatch.set(doc(db, 'internships', entry.internshipId), {
      title: `${entry.shortName} — CS, Data Science & AI/ML Internships (Careers Portal)`.slice(
        0,
        180
      ),
      organizationId: resolvedOrgId,
      internshipCategory: 'Company',
      role: 'SWE Intern / ML & AI Intern / Data Science Intern / Research Intern',
      mentorName: `${entry.shortName} Official Careers Portal`,
      description:
        `Official ${entry.organizationName} careers portal shortlisted for CS, Data Science, AI/ML, Computer Vision, Deep Learning, Generative AI, and Applied Research roles (target window: May–July 2027). Search for Software Engineering Intern, Machine Learning, AI, Data Science, or Research Intern postings.\n\n` +
        `Accuracy note: This entry links to the official careers portal — not a verified live vacancy. Exact dates, location/mode, stipend, duration, and eligibility must be confirmed on the specific live requisition. Automatically expires 6 months after listing.`,
      subjects: [
        'Computer Science',
        'Data Science',
        'Artificial Intelligence / Machine Learning',
      ],
      eligibility:
        'Verify India, degree & year eligibility directly on the specific posting (Target: May–July 2027).',
      duration: 'Confirm on specific posting',
      stipendType: 'Not specified',
      stipendAmount: 'Not specified',
      mode: 'Hybrid',
      location: 'Check India / onsite / hybrid / remote in posting',
      applicationUrl: entry.applicationUrl.slice(0, 512),
      applicationOpenDate: null,
      applicationDeadline: null,
      expiryDate: sixMonthExpiry,
      closingSoonDays: 7,
      listingDate: serverTimestamp(),
      lastUpdated: serverTimestamp(),
      status: 'published',
      createdBy: adminUid,
    });
    addedInternships += 1;
  }

  if (addedInternships === 0 && addedLogos === 0) {
    return { addedInternships: 0, addedLogos: 0, skippedInternships };
  }

  // Commit logos BEFORE internships so Firestore's exists() check on
  // /organizationLogos/{organizationId} sees the newly created logo docs.
  if (addedLogos > 0) {
    try {
      await logoBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'organizationLogos');
    }
  }

  if (addedInternships > 0) {
    try {
      await internshipBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'internships');
    }
  }

  try {
    await writeAdminLog(
      adminUid,
      'seed_company_portals',
      'internships',
      'batch_10_company_portals',
      `Imported ${addedInternships} company portals & ${addedLogos} logos (${skippedInternships} skipped); 6-month expiry set`
    );
    return { addedInternships, addedLogos, skippedInternships };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'adminLogs');
  }
}

interface VerifiedOngoingInternshipSeed {
  internshipId: string;
  orgId: string;
  organizationName: string;
  shortName: string;
  aliases: string[];
  organizationType: OrganizationType;
  logoUrl: string;
  officialWebsite: string;
  title: string;
  internshipCategory: InternshipCategory;
  role: string;
  mentorName: string;
  description: string;
  subjects: string[];
  eligibility: string;
  duration: string;
  stipendType: StipendType;
  stipendAmount: string;
  mode: InternshipMode;
  location: string;
  applicationUrl: string;
  applicationDeadline: string | null; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD (10 days after deadline; 2027-06-30 when no deadline)
}

export const VERIFIED_ONGOING_INTERNSHIP_SEEDS: VerifiedOngoingInternshipSeed[] = [
  {
    internshipId: 'planet-8458657',
    orgId: 'planet',
    organizationName: 'Planet',
    shortName: 'Planet',
    aliases: ['Planet Labs', 'Planetlabs'],
    organizationType: 'Company',
    logoUrl:
      'https://recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/000/001/526/original/Planet_logo_RGB.jpg?1605629176',
    officialWebsite: 'https://www.planet.com',
    title: 'Intern, Machine Learning & AI',
    internshipCategory: 'Company',
    role: 'AI Research Intern — Machine Learning & AI',
    mentorName: 'Planet AI Research Team',
    description:
      'Build and evaluate ML models that fuse Synthetic Aperture Radar (SAR) and optical satellite imagery.\n\n' +
      'Department: AI Research\n' +
      'Category: AI/ML\n' +
      'Required skills: SAR payload hands-on experience; SAR signal processing; Optical satellite imagery; Python; PyTorch or TensorFlow; GDAL/GeoPandas/Rasterio/SNAP.\n' +
      'Additional benefits: Commuter benefits; Paid company holidays; Internet reimbursement; LinkedIn Learning.\n' +
      'Work details: In office 5 days a week. Rolling review, may close early. Export-control (EAR/ITAR) access requirement; travel and lodging are the intern\'s responsibility.\n' +
      'Careers page: https://job-boards.greenhouse.io/planetlabs',
    subjects: [
      'Artificial Intelligence / Machine Learning',
      'Computer Science',
      'Remote Sensing',
      'Electrical Engineering',
      'Aerospace Engineering',
      'Physics',
    ],
    eligibility:
      'Currently pursuing PhD in Electrical Engineering, Aerospace Engineering, Remote Sensing, Computer Science, Physics, or related quantitative field. Export-control (EAR/ITAR) requirement applies.',
    duration: '10 weeks (7 Jun–13 Aug 2027 or 21 Jun–27 Aug 2027)',
    stipendType: 'Paid',
    stipendAmount: 'USD 63/hour',
    mode: 'Offline',
    location: 'San Francisco, California, United States',
    applicationUrl: 'https://job-boards.greenhouse.io/planetlabs/jobs/8458657',
    applicationDeadline: '2027-02-01',
    expiryDate: '2027-02-11',
  },
  {
    internshipId: 'cern-SUMM-2027',
    orgId: 'cern',
    organizationName: 'CERN',
    shortName: 'CERN',
    aliases: ['European Organization for Nuclear Research'],
    organizationType: 'Research Institute',
    logoUrl: 'https://careers.cern/wp-content/uploads/2025/01/logo-menu.svg',
    officialWebsite: 'https://home.cern/',
    title: 'CERN Summer Student Programme 2027 (Member and Non-Member State)',
    internshipCategory: 'Research',
    role: 'Summer Student — Physics / Engineering / CS',
    mentorName: 'CERN Research & Technical Teams',
    description:
      'Contribute to a scientific or technical project at CERN and attend lectures.\n\n' +
      'Category: Physics / Engineering\n' +
      'Start date: 2027-06-14\n' +
      'Stipend & benefits: Up to CHF 94 per day.\n' +
      'Eligible countries: All nationalities (nationals of Canada, Japan and USA must also apply via separate sites). International applicants allowed.\n' +
      'Required skills: Good knowledge of English; Teamwork and communication.\n' +
      'Other conditions: Full-time student during the stay; no previous CERN summer studentship.\n' +
      'Careers page: https://careers.cern/jobs/',
    subjects: ['Physics', 'Engineering', 'Computer Science'],
    eligibility:
      'Bachelor\'s or Master\'s students (not PhD) in Physics, Engineering, Computer Science, or related fields with at least 6 semesters completed by summer. Full-time student; no prior CERN summer studentship.',
    duration: 'About 2 months (starts 14 Jun 2027)',
    stipendType: 'Paid',
    stipendAmount: 'Up to CHF 94/day',
    mode: 'Offline',
    location: 'Geneva, Switzerland',
    applicationUrl:
      'https://careers.cern/jobs/cern-summer-student-programme-2026-member-and-non-member-state/',
    applicationDeadline: '2027-01-21',
    expiryDate: '2027-01-31',
  },
  {
    internshipId: 'cern-SUM-OPENLAB-2027',
    orgId: 'cern',
    organizationName: 'CERN',
    shortName: 'CERN',
    aliases: ['European Organization for Nuclear Research'],
    organizationType: 'Research Institute',
    logoUrl: 'https://careers.cern/wp-content/uploads/2025/01/logo-menu.svg',
    officialWebsite: 'https://home.cern/',
    title: 'CERN OPENLAB Summer Student Programme 2027',
    internshipCategory: 'Research',
    role: 'OPENLAB Summer Student — IT / Scientific Computing',
    mentorName: 'CERN IT Department',
    description:
      'Work on a computing project with a CERN team and attend science and IT lectures.\n\n' +
      'Department: IT Department\n' +
      'Category: Software / Scientific Computing\n' +
      'Start date: 2027-06-21\n' +
      'Additional benefits: 94 CHF per calendar day net; Health insurance; Travel expenses (depending on circumstances); Accommodation assistance.\n' +
      'Required skills: Good knowledge of English; Fundamentals of the field.\n' +
      'Other conditions: Full-time student; not previously a CERN summer student; no more than 3 months at CERN before.\n' +
      'Official page: https://careers.cern/jobs/cern-openlab-summer-student-programme-2027/',
    subjects: ['Computer Science', 'Information Technology', 'Scientific Computing'],
    eligibility:
      'Bachelor\'s or Master\'s students (not PhD) in IT, Computer Science, or related fields with at least 6 semesters completed by summer. Full-time student; no prior CERN summer studentship; <=3 months at CERN before.',
    duration: '2 months / 9 weeks (starts 21 Jun 2027)',
    stipendType: 'Paid',
    stipendAmount: 'CHF 94/calendar day (net)',
    mode: 'Offline',
    location: 'Geneva, Switzerland',
    applicationUrl:
      'https://jobs.smartrecruiters.com/oneclick-ui/company/CERN/publication/d0306d4e-d29b-43ef-944d-1572ea294ad3?dcr_ci=CERN',
    applicationDeadline: '2027-01-21',
    expiryDate: '2027-01-31',
  },
  {
    internshipId: 'jncasr-srfp-2027',
    orgId: 'jncasr',
    organizationName: 'Jawaharlal Nehru Centre for Advanced Scientific Research (JNCASR)',
    shortName: 'JNCASR',
    aliases: ['JNCASR Bengaluru', 'JNCASR Bangalore'],
    organizationType: 'Research Institute',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.jncasr.ac.in&sz=256',
    officialWebsite: 'https://www.jncasr.ac.in',
    title: 'Summer Research Fellowship Programme (SRFP) - 2027',
    internshipCategory: 'Research',
    role: 'Summer Research Fellow',
    mentorName: 'JNCASR Faculty & Scientists',
    description:
      'Two-month research training with JNCASR scientists in science and engineering areas.\n\n' +
      'Department: Fellowships & Extension Programmes\n' +
      'Category: Science Research (Physics/Chemistry/Biology/Materials)\n' +
      'Additional benefits: 3AC train fare (secondary sources).\n' +
      'Notes: Marks and year-of-study rules apply — check official guidelines. Sources disagree on an application fee (Rs 500 or none). Stipend figure is from secondary sources.\n' +
      'Official page: https://www.jncasr.ac.in/fandeprogrammes',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Materials Science', 'Engineering'],
    eligibility:
      'Undergraduate and Master\'s students in Science, Engineering, Technology, Medicine, or Veterinary Sciences (India). Marks and year-of-study rules apply — check official guidelines.',
    duration: '2 months (April–July 2027)',
    stipendType: 'Paid',
    stipendAmount: 'INR 12,500/month (secondary sources)',
    mode: 'Offline',
    location: 'Bengaluru, Karnataka, India',
    applicationUrl: 'https://srfp.aitchnu.tech/',
    applicationDeadline: '2027-01-15',
    expiryDate: '2027-01-25',
  },
  {
    internshipId: 'jncasr-nesrf-2027',
    orgId: 'jncasr',
    organizationName: 'Jawaharlal Nehru Centre for Advanced Scientific Research (JNCASR)',
    shortName: 'JNCASR',
    aliases: ['JNCASR Bengaluru', 'JNCASR Bangalore'],
    organizationType: 'Research Institute',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.jncasr.ac.in&sz=256',
    officialWebsite: 'https://www.jncasr.ac.in',
    title: 'North - East Summer Research Fellowship (NE - SRF) - 2027',
    internshipCategory: 'Research',
    role: 'North-East Summer Research Fellow',
    mentorName: 'JNCASR Faculty & Scientists',
    description:
      'Summer research fellowship at JNCASR for students from India\'s North-East.\n\n' +
      'Department: Fellowships & Extension Programmes\n' +
      'Category: Science Research (region-restricted)\n' +
      'Other conditions: Only for students domiciled in the seven sister states of North-East India.\n' +
      'Official page: https://www.jncasr.ac.in/fandeprogrammes',
    subjects: ['Science Research', 'Physics', 'Chemistry', 'Biology', 'Engineering'],
    eligibility:
      'Only for students domiciled in the seven sister states of North-East India. Check official JNCASR guidelines for degree, year & marks rules.',
    duration: 'Not specified',
    stipendType: 'Not specified',
    stipendAmount: 'Not specified',
    mode: 'Offline',
    location: 'Bengaluru, Karnataka, India',
    applicationUrl: 'https://nesrf.aitchnu.tech/',
    applicationDeadline: '2027-01-15',
    expiryDate: '2027-01-25',
  },
  {
    internshipId: 'wayground-bceb284f',
    orgId: 'wayground',
    organizationName: 'Wayground (formerly Quizizz)',
    shortName: 'Wayground',
    aliases: ['Quizizz', 'Wayground India'],
    organizationType: 'Company',
    logoUrl: 'https://www.google.com/s2/favicons?domain_url=https://www.wayground.com&sz=256',
    officialWebsite: 'https://www.wayground.com',
    title: 'Software Engineer, Intern',
    internshipCategory: 'Company',
    role: 'Software Engineer Intern — Applied AI / Product Engineering',
    mentorName: 'Wayground Technology - Engineering',
    description:
      'Build product features end to end, including LLM and AI-agent workflows.\n\n' +
      'Department: Technology - Engineering\n' +
      'Category: SWE / Applied AI\n' +
      'Required skills: Data structures and algorithms; AI coding tools; LLM APIs and agents.\n' +
      'Work details: Bangalore office, 5 days a week.\n' +
      'Verification note: Listed as posted 2026-12-01 per job sites; medium confidence (page not opened directly). No application deadline specified — website expiry defaulted to 2027-06-30.\n' +
      'Careers page: https://jobs.lever.co/Wayground',
    subjects: ['Computer Science', 'Software Engineering', 'Artificial Intelligence / Machine Learning'],
    eligibility: 'Check live Lever posting for degree, year, and graduation eligibility.',
    duration: '6 months, full-time',
    stipendType: 'Not specified',
    stipendAmount: 'Not specified',
    mode: 'Offline',
    location: 'Bengaluru, Karnataka, India',
    applicationUrl: 'https://jobs.lever.co/Wayground/bceb284f-56bd-48a1-9c46-dec05d28dc18',
    applicationDeadline: null,
    expiryDate: '2027-06-30',
  },
];

export async function adminSeedVerifiedOngoingInternships(
  adminUid: string,
  existingOrgs: OrganizationLogoRecord[],
  existingInternships: InternshipRecord[]
): Promise<{ addedInternships: number; addedLogos: number; skippedInternships: number }> {
  const existingOrgById = new Map(existingOrgs.map((o) => [o.id.toLowerCase(), o]));
  const existingOrgByName = new Map<string, OrganizationLogoRecord>();
  for (const o of existingOrgs) {
    existingOrgByName.set(o.organizationName.trim().toLowerCase(), o);
    existingOrgByName.set(o.shortName.trim().toLowerCase(), o);
    for (const alias of o.aliases) {
      const a = alias.trim().toLowerCase();
      if (a) existingOrgByName.set(a, o);
    }
  }

  const existingInternshipIds = new Set(existingInternships.map((i) => i.id));
  const existingAppUrls = new Set(
    existingInternships.map((i) => i.applicationUrl.trim().toLowerCase())
  );

  const logoBatch = writeBatch(db);
  const internshipBatch = writeBatch(db);
  const queuedLogoIds = new Set<string>();
  let addedInternships = 0;
  let addedLogos = 0;
  let skippedInternships = 0;

  for (const entry of VERIFIED_ONGOING_INTERNSHIP_SEEDS) {
    const matchedOrg =
      existingOrgById.get(entry.orgId.toLowerCase()) ||
      existingOrgByName.get(entry.organizationName.trim().toLowerCase()) ||
      existingOrgByName.get(entry.shortName.trim().toLowerCase()) ||
      entry.aliases
        .map((a) => existingOrgByName.get(a.trim().toLowerCase()))
        .find(Boolean);

    const resolvedOrgId = matchedOrg ? matchedOrg.id : entry.orgId;

    if (!matchedOrg && !queuedLogoIds.has(resolvedOrgId)) {
      logoBatch.set(doc(db, 'organizationLogos', resolvedOrgId), {
        organizationName: entry.organizationName.slice(0, 160),
        shortName: entry.shortName.slice(0, 60),
        aliases: normalizeStringList(entry.aliases, 15),
        organizationType: entry.organizationType,
        logoUrl: entry.logoUrl.slice(0, 512),
        officialWebsite: entry.officialWebsite.slice(0, 512),
        isActive: true,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        lastUpdated: serverTimestamp(),
      });
      queuedLogoIds.add(resolvedOrgId);
      addedLogos += 1;
    }

    if (
      existingInternshipIds.has(entry.internshipId) ||
      existingAppUrls.has(entry.applicationUrl.trim().toLowerCase())
    ) {
      skippedInternships += 1;
      continue;
    }

    const deadlineTs = entry.applicationDeadline
      ? dateInputToEndTimestamp(entry.applicationDeadline)
      : null;
    const expiryTs = dateInputToEndTimestamp(entry.expiryDate)!;

    internshipBatch.set(doc(db, 'internships', entry.internshipId), {
      title: entry.title.slice(0, 180),
      organizationId: resolvedOrgId,
      internshipCategory: entry.internshipCategory,
      role: entry.role.slice(0, 140),
      mentorName: entry.mentorName.slice(0, 160),
      description: entry.description.slice(0, 4000),
      subjects: normalizeStringList(entry.subjects, 12),
      eligibility: entry.eligibility.slice(0, 600),
      duration: entry.duration.slice(0, 100),
      stipendType: entry.stipendType,
      stipendAmount: entry.stipendAmount.slice(0, 100),
      mode: entry.mode,
      location: entry.location.slice(0, 160),
      applicationUrl: entry.applicationUrl.slice(0, 512),
      applicationOpenDate: null,
      applicationDeadline: deadlineTs,
      expiryDate: expiryTs,
      closingSoonDays: 7,
      listingDate: serverTimestamp(),
      lastUpdated: serverTimestamp(),
      status: 'published',
      createdBy: adminUid,
    });
    addedInternships += 1;
  }

  if (addedInternships === 0 && addedLogos === 0) {
    return { addedInternships: 0, addedLogos: 0, skippedInternships };
  }

  // Commit logos FIRST so Firestore exists() checks on /organizationLogos/{orgId} succeed
  if (addedLogos > 0) {
    try {
      await logoBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'organizationLogos');
    }
  }

  if (addedInternships > 0) {
    try {
      await internshipBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'internships');
    }
  }

  try {
    await writeAdminLog(
      adminUid,
      'seed_verified_ongoing_internships',
      'internships',
      'batch_6_verified_internships',
      `Imported ${addedInternships} verified internships & ${addedLogos} logos (${skippedInternships} skipped); expiry set +10d after deadline`
    );
    return { addedInternships, addedLogos, skippedInternships };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'adminLogs');
  }
}

export async function adminUpdateInternshipDates(
  adminUid: string,
  item: InternshipRecord,
  expiryDateStr: string,
  applicationDeadlineStr: string
): Promise<void> {
  const nextExpiry = dateInputToEndTimestamp(expiryDateStr);
  if (!nextExpiry) {
    throw new Error('Select a valid website expiry date.');
  }
  const cleanDeadline = applicationDeadlineStr.trim();
  const nextDeadline = cleanDeadline ? dateInputToEndTimestamp(cleanDeadline) : null;
  if (cleanDeadline && !nextDeadline) {
    throw new Error('Company application deadline must be a valid date or left blank.');
  }

  const path = `internships/${item.id}`;
  try {
    await updateDoc(doc(db, 'internships', item.id), {
      expiryDate: nextExpiry,
      applicationDeadline: nextDeadline,
      lastUpdated: serverTimestamp(),
    });
    await writeAdminLog(
      adminUid,
      'update_internship_dates',
      'internships',
      item.id,
      `Updated dates for "${item.title}" — expiry: ${expiryDateStr}, company deadline: ${cleanDeadline || 'unspecified'}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminBulkSetInternshipExpiryDate(
  adminUid: string,
  items: InternshipRecord[],
  expiryDateStr: string
): Promise<{ updatedCount: number; skippedCount: number }> {
  const nextExpiry = dateInputToEndTimestamp(expiryDateStr);
  if (!nextExpiry) {
    throw new Error('Select a valid website expiry date.');
  }

  const batch = writeBatch(db);
  let updatedCount = 0;
  let skippedCount = 0;

  for (const item of items) {
    const currentDateStr = timestampToDateInput(item.expiryDate);
    if (currentDateStr === expiryDateStr) {
      skippedCount += 1;
      continue;
    }
    batch.update(doc(db, 'internships', item.id), {
      expiryDate: nextExpiry,
      lastUpdated: serverTimestamp(),
    });
    updatedCount += 1;
  }

  if (updatedCount === 0) {
    return { updatedCount: 0, skippedCount };
  }

  try {
    await batch.commit();
    await writeAdminLog(
      adminUid,
      'bulk_set_internship_expiry',
      'internships',
      `bulk_expiry_${expiryDateStr.replace(/-/g, '')}`,
      `Set website expiry date to ${expiryDateStr} for ${updatedCount} existing internship(s) (${skippedCount} already matched)`
    );
    return { updatedCount, skippedCount };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'internships');
  }
}

export async function adminSeedVerifiedInstitutes(
  adminUid: string,
  existingOrgs: OrganizationLogoRecord[]
): Promise<{ addedCount: number; skippedCount: number }> {
  const existingIds = new Set(existingOrgs.map((o) => o.id));
  const batch = writeBatch(db);
  let addedCount = 0;
  let skippedCount = 0;

  for (const inst of INSTITUTES) {
    if (existingIds.has(inst.id)) {
      skippedCount += 1;
      continue;
    }
    const orgType: OrganizationType = inst.category === 'iit-cmi' ? 'University' : 'Research Institute';
    const cityAlias = inst.location.split(',')[0]?.trim() || '';
    const aliases = normalizeStringList(
      [inst.monogram, inst.shortName, cityAlias].filter(
        (v) => v && v.toLowerCase() !== inst.name.toLowerCase()
      ),
      15
    );

    batch.set(doc(db, 'organizationLogos', inst.id), {
      organizationName: inst.name.slice(0, 160),
      shortName: inst.shortName.slice(0, 60),
      aliases,
      organizationType: orgType,
      logoUrl: inst.logoUrl.slice(0, 512),
      officialWebsite: inst.officialUrl.slice(0, 512),
      isActive: true,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      lastUpdated: serverTimestamp(),
    });
    addedCount += 1;
  }

  if (addedCount === 0) {
    return { addedCount: 0, skippedCount };
  }

  try {
    await batch.commit();
    await writeAdminLog(
      adminUid,
      'seed_verified_institutes',
      'organizationLogos',
      'batch_12_institutes',
      `Imported ${addedCount} verified institute logos (${skippedCount} already existed)`
    );
    return { addedCount, skippedCount };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'organizationLogos');
  }
}

export function validateInternshipForPublish(input: InternshipInput): string | null {
  if (input.title.trim().length < 2) {
    return 'Internship title must be at least 2 characters before publishing.';
  }
  if (!input.organizationId.trim()) {
    return 'Select an organization from the Logo Inventory before publishing.';
  }
  if (input.mentorName.trim().length < 2) {
    return 'Mentor / Instructor / Program Lead name is required before publishing.';
  }
  if (input.description.trim().length < 10) {
    return 'Description must be at least 10 characters before publishing.';
  }
  if (!isValidHttpsUrl(input.applicationUrl)) {
    return 'A valid official https:// application URL is required before publishing.';
  }
  if (!input.expiryDate) {
    return 'Expiry date is required before publishing.';
  }
  if (input.expiryDate.toMillis() <= Date.now()) {
    return 'Expiry date must be in the future to publish an active listing.';
  }
  return null;
}

export async function adminSaveInternship(
  adminUid: string,
  input: InternshipInput,
  existingRecord?: InternshipRecord
): Promise<string> {
  const title = input.title.trim().slice(0, 180);
  const organizationId = input.organizationId.trim().slice(0, 128);
  const role = input.role.trim().slice(0, 140);
  const mentorName = input.mentorName.trim().slice(0, 160);
  const description = input.description.trim().slice(0, 4000);
  const subjects = normalizeStringList(input.subjects, 12);
  const eligibility = input.eligibility.trim().slice(0, 600);
  const duration = input.duration.trim().slice(0, 100);
  const stipendAmount =
    input.stipendType === 'Paid'
      ? input.stipendAmount.trim().slice(0, 100) || 'Not specified'
      : input.stipendType === 'Unpaid'
        ? 'Unpaid'
        : 'Not specified';
  const location = input.location.trim().slice(0, 160);
  const applicationUrl = input.applicationUrl.trim().slice(0, 512);
  const closingSoonDays = Math.min(60, Math.max(1, Math.round(input.closingSoonDays || 7)));

  if (title.length < 1) {
    throw new Error('Enter an internship title (even for drafts).');
  }
  if (!isValidOptionalHttpsUrl(applicationUrl)) {
    throw new Error('Official application URL must be empty or start with https://.');
  }
  if (input.status === 'published') {
    const publishError = validateInternshipForPublish({
      ...input,
      title,
      organizationId,
      mentorName,
      description,
      applicationUrl,
    });
    if (publishError) {
      throw new Error(publishError);
    }
  }

  const internshipId = existingRecord?.id || input.id || makeDocId('int');
  const path = `internships/${internshipId}`;

  const mutablePayload = {
    title,
    organizationId,
    internshipCategory: input.internshipCategory,
    role,
    mentorName,
    description,
    subjects,
    eligibility,
    duration,
    stipendType: input.stipendType,
    stipendAmount,
    mode: input.mode,
    location,
    applicationUrl,
    applicationOpenDate: input.applicationOpenDate ?? null,
    applicationDeadline: input.applicationDeadline ?? null,
    expiryDate: input.expiryDate ?? null,
    closingSoonDays,
    lastUpdated: serverTimestamp(),
    status: input.status,
  };

  try {
    if (existingRecord) {
      await updateDoc(doc(db, 'internships', internshipId), mutablePayload);
      await writeAdminLog(
        adminUid,
        `update_internship_${input.status}`,
        'internships',
        internshipId,
        `Updated internship "${title}" (${input.status})`
      );
    } else {
      await setDoc(doc(db, 'internships', internshipId), {
        ...mutablePayload,
        listingDate: serverTimestamp(),
        createdBy: adminUid,
      });
      await writeAdminLog(
        adminUid,
        `create_internship_${input.status}`,
        'internships',
        internshipId,
        `Created internship "${title}" (${input.status})`
      );
    }
    return internshipId;
  } catch (err) {
    handleFirestoreError(err, existingRecord ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function adminUpdateInternshipStatus(
  adminUid: string,
  item: InternshipRecord,
  nextStatus: PublicationStatus
): Promise<void> {
  if (nextStatus === 'published') {
    const publishError = validateInternshipForPublish({
      ...item,
      status: 'published',
    });
    if (publishError) {
      throw new Error(publishError);
    }
  }
  const path = `internships/${item.id}`;
  try {
    await updateDoc(doc(db, 'internships', item.id), {
      status: nextStatus,
      lastUpdated: serverTimestamp(),
    });
    await writeAdminLog(
      adminUid,
      `internship_status_${nextStatus}`,
      'internships',
      item.id,
      `Changed "${item.title}" to ${nextStatus}`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminDeleteInternship(
  adminUid: string,
  item: InternshipRecord
): Promise<void> {
  const path = `internships/${item.id}`;
  try {
    await deleteDoc(doc(db, 'internships', item.id));
    await writeAdminLog(
      adminUid,
      'delete_internship',
      'internships',
      item.id,
      `Deleted internship "${item.title}"`
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
