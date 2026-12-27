import type { PremiumDeciderContent } from './types';

export const DEFAULT_SAF_GENERAL = 35000;
export const DEFAULT_SAF_RESERVED = 17500;
export const DEFAULT_MIN_MARKS_GENERAL = 60;
export const DEFAULT_MIN_MARKS_RESERVED = 55;
export const DEFAULT_ELIGIBILITY_URL = 'https://www.iiseradmission.in/eligibility';
export const DEFAULT_ADMISSIONS_URL = 'https://iiseradmission.in';
export const DEFAULT_TELEGRAM_URL = 'https://t.me/+ot0Ak3JrX0liMDhl';
export const DEFAULT_OTHER_INSTITUTES_NOTE =
  'Students who wish to seek admission through the IISER Aptitude Test (IAT) score to other participating institutions such as the Indian Association for the Cultivation of Science (IACS), Kolkata, the Indian Institute of Engineering Science and Technology (IIEST), Shibpur, the Indian Institute of Technology (IIT) Madras, the Indian Institute of Technology (IIT) Guwahati, or any other institution accepting IAT scores must ensure that they have separately completed the application and registration process required by the respective institution within the prescribed deadlines.';

export interface ResolvedCounsellingSettings {
  safGeneral: number;
  safReserved: number;
  minMarksGeneral: number;
  minMarksReserved: number;
  eligibilityUrl: string;
  admissionsUrl: string;
  telegramUrl: string;
  counsellingNoticeLine: string;
  otherInstitutesNote: string;
  disableBeforeExam: boolean;
}

function positiveIntOrDefault(value: unknown, fallback: number, max?: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  if (typeof max === 'number' && num > max) return fallback;
  return Math.round(num);
}

function httpsUrlOrDefault(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return fallback;
  return trimmed;
}

function textOrDefault(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

export function resolveCounsellingSettings(
  content: PremiumDeciderContent | null | undefined
): ResolvedCounsellingSettings {
  const c = content?.counselling;
  const safGeneral = positiveIntOrDefault(c?.safGeneral, DEFAULT_SAF_GENERAL);
  const safReserved = positiveIntOrDefault(c?.safReserved, DEFAULT_SAF_RESERVED);
  const minMarksGeneral = positiveIntOrDefault(c?.minMarksGeneral, DEFAULT_MIN_MARKS_GENERAL, 100);
  const minMarksReserved = positiveIntOrDefault(c?.minMarksReserved, DEFAULT_MIN_MARKS_RESERVED, 100);
  const eligibilityUrl = httpsUrlOrDefault(c?.eligibilityUrl, DEFAULT_ELIGIBILITY_URL);
  const admissionsUrl = httpsUrlOrDefault(c?.admissionsUrl, DEFAULT_ADMISSIONS_URL);
  const telegramUrl = httpsUrlOrDefault(c?.telegramUrl, DEFAULT_TELEGRAM_URL);
  const defaultNotice = `Generally, counselling rules, fees and dates can change from year to year. For more information, check the 2027 counselling details here: ${admissionsUrl}`;
  const counsellingNoticeLine = textOrDefault(c?.counsellingNoticeLine, defaultNotice);
  const otherInstitutesNote = textOrDefault(c?.otherInstitutesNote, DEFAULT_OTHER_INSTITUTES_NOTE);

  return {
    safGeneral,
    safReserved,
    minMarksGeneral,
    minMarksReserved,
    eligibilityUrl,
    admissionsUrl,
    telegramUrl,
    counsellingNoticeLine,
    otherInstitutesNote,
    disableBeforeExam: Boolean(c?.disableBeforeExam),
  };
}

export function formatMinMarksLine(settings: ResolvedCounsellingSettings): string {
  return `Generally, a minimum of ${settings.minMarksGeneral}% (General / OBC-NCL / EWS) or ${settings.minMarksReserved}% (SC / ST / PwD) in Class 12 is required. For more information, check the 2027 eligibility criteria here: ${settings.eligibilityUrl}`;
}

export function formatScheduleLine(settings: ResolvedCounsellingSettings): string {
  return `For the latest dates, check the 2027 schedule here: ${settings.admissionsUrl}`;
}

export interface EditableCounsellingSettingsDraft {
  safGeneral: string;
  safReserved: string;
  minMarksGeneral: string;
  minMarksReserved: string;
  eligibilityUrl: string;
  admissionsUrl: string;
  telegramUrl: string;
  counsellingNoticeLine: string;
  otherInstitutesNote: string;
  disableBeforeExam: boolean;
}

export type EditableSettingsErrors = Partial<Record<keyof EditableCounsellingSettingsDraft, string>>;

export function getDefaultCounsellingNoticeLine(admissionsUrl = DEFAULT_ADMISSIONS_URL): string {
  return `Generally, counselling rules, fees and dates can change from year to year. For more information, check the 2027 counselling details here: ${admissionsUrl}`;
}

export function getDefaultEditableSettingsDraft(): EditableCounsellingSettingsDraft {
  return {
    safGeneral: String(DEFAULT_SAF_GENERAL),
    safReserved: String(DEFAULT_SAF_RESERVED),
    minMarksGeneral: String(DEFAULT_MIN_MARKS_GENERAL),
    minMarksReserved: String(DEFAULT_MIN_MARKS_RESERVED),
    eligibilityUrl: DEFAULT_ELIGIBILITY_URL,
    admissionsUrl: DEFAULT_ADMISSIONS_URL,
    telegramUrl: DEFAULT_TELEGRAM_URL,
    counsellingNoticeLine: getDefaultCounsellingNoticeLine(DEFAULT_ADMISSIONS_URL),
    otherInstitutesNote: DEFAULT_OTHER_INSTITUTES_NOTE,
    disableBeforeExam: false,
  };
}

export function getEditableSettingsDraftFromContent(
  content: PremiumDeciderContent | null | undefined
): EditableCounsellingSettingsDraft {
  const c = content?.counselling;
  return {
    safGeneral: typeof c?.safGeneral === 'number' && Number.isFinite(c.safGeneral) ? String(c.safGeneral) : '',
    safReserved: typeof c?.safReserved === 'number' && Number.isFinite(c.safReserved) ? String(c.safReserved) : '',
    minMarksGeneral:
      typeof c?.minMarksGeneral === 'number' && Number.isFinite(c.minMarksGeneral)
        ? String(c.minMarksGeneral)
        : '',
    minMarksReserved:
      typeof c?.minMarksReserved === 'number' && Number.isFinite(c.minMarksReserved)
        ? String(c.minMarksReserved)
        : '',
    eligibilityUrl: typeof c?.eligibilityUrl === 'string' ? c.eligibilityUrl : '',
    admissionsUrl: typeof c?.admissionsUrl === 'string' ? c.admissionsUrl : '',
    telegramUrl: typeof c?.telegramUrl === 'string' ? c.telegramUrl : '',
    counsellingNoticeLine: typeof c?.counsellingNoticeLine === 'string' ? c.counsellingNoticeLine : '',
    otherInstitutesNote: typeof c?.otherInstitutesNote === 'string' ? c.otherInstitutesNote : '',
    disableBeforeExam: Boolean(c?.disableBeforeExam),
  };
}

function validatePositiveWholeNumber(raw: string, label: string, max?: number): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null; // Blank cleanly falls back to default
  if (!/^\d+$/.test(trimmed)) {
    return `${label} must be a whole number${max ? ` between 1 and ${max}` : ' greater than 0'}.`;
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1) {
    return `${label} must be at least 1.`;
  }
  if (typeof max === 'number' && num > max) {
    return `${label} must be ${max} or less.`;
  }
  return null;
}

function validateHttpsUrl(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null; // Blank cleanly falls back to default
  if (!/^https:\/\//i.test(trimmed)) {
    return `${label} must start with https://`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) {
      return `Enter a valid https:// link for ${label}.`;
    }
  } catch {
    return `Enter a valid https:// link for ${label}.`;
  }
  return null;
}

export function validateEditableSettingsDraft(
  draft: EditableCounsellingSettingsDraft
): EditableSettingsErrors {
  const errors: EditableSettingsErrors = {};

  const eSafGen = validatePositiveWholeNumber(draft.safGeneral, 'General group fee');
  if (eSafGen) errors.safGeneral = eSafGen;

  const eSafRes = validatePositiveWholeNumber(draft.safReserved, 'SC / ST fee');
  if (eSafRes) errors.safReserved = eSafRes;

  const eMinGen = validatePositiveWholeNumber(draft.minMarksGeneral, 'General group marks', 100);
  if (eMinGen) errors.minMarksGeneral = eMinGen;

  const eMinRes = validatePositiveWholeNumber(draft.minMarksReserved, 'SC / ST / PwD marks', 100);
  if (eMinRes) errors.minMarksReserved = eMinRes;

  const eElig = validateHttpsUrl(draft.eligibilityUrl, 'Eligibility link');
  if (eElig) errors.eligibilityUrl = eElig;

  const eAdm = validateHttpsUrl(draft.admissionsUrl, 'Admissions link');
  if (eAdm) errors.admissionsUrl = eAdm;

  const eTg = validateHttpsUrl(draft.telegramUrl, 'Telegram link');
  if (eTg) errors.telegramUrl = eTg;

  if (draft.counsellingNoticeLine.trim().length > 400) {
    errors.counsellingNoticeLine = 'Counselling notice line must be 400 characters or fewer.';
  }
  if (draft.otherInstitutesNote.trim().length > 1200) {
    errors.otherInstitutesNote = 'Other institutes note must be 1,200 characters or fewer.';
  }

  return errors;
}

export interface EditableSettingsPatch {
  safGeneral?: number;
  safReserved?: number;
  minMarksGeneral?: number;
  minMarksReserved?: number;
  eligibilityUrl?: string;
  admissionsUrl?: string;
  telegramUrl?: string;
  counsellingNoticeLine?: string;
  otherInstitutesNote?: string;
  disableBeforeExam?: boolean;
}

export function draftToCounsellingSettingsPatch(
  draft: EditableCounsellingSettingsDraft
): EditableSettingsPatch {
  const toOptInt = (raw: string): number | undefined => {
    const t = raw.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
  };
  const toOptStr = (raw: string): string | undefined => {
    const t = raw.trim();
    return t ? t : undefined;
  };

  return {
    safGeneral: toOptInt(draft.safGeneral),
    safReserved: toOptInt(draft.safReserved),
    minMarksGeneral: toOptInt(draft.minMarksGeneral),
    minMarksReserved: toOptInt(draft.minMarksReserved),
    eligibilityUrl: toOptStr(draft.eligibilityUrl),
    admissionsUrl: toOptStr(draft.admissionsUrl),
    telegramUrl: toOptStr(draft.telegramUrl),
    counsellingNoticeLine: toOptStr(draft.counsellingNoticeLine),
    otherInstitutesNote: toOptStr(draft.otherInstitutesNote),
    disableBeforeExam: draft.disableBeforeExam,
  };
}

export function isEditableSettingsDraftDirty(
  draft: EditableCounsellingSettingsDraft,
  savedContent: PremiumDeciderContent | null | undefined
): boolean {
  const baseline = getEditableSettingsDraftFromContent(savedContent);
  const stringKeys: (keyof Omit<EditableCounsellingSettingsDraft, 'disableBeforeExam'>)[] = [
    'safGeneral',
    'safReserved',
    'minMarksGeneral',
    'minMarksReserved',
    'eligibilityUrl',
    'admissionsUrl',
    'telegramUrl',
    'counsellingNoticeLine',
    'otherInstitutesNote',
  ];
  const stringDirty = stringKeys.some((key) => draft[key].trim() !== baseline[key].trim());
  return stringDirty || draft.disableBeforeExam !== baseline.disableBeforeExam;
}

export function resolveSettingsFromDraft(
  baseContent: PremiumDeciderContent | null | undefined,
  draft: EditableCounsellingSettingsDraft
): ResolvedCounsellingSettings {
  const patch = draftToCounsellingSettingsPatch(draft);
  const mergedContent: PremiumDeciderContent = baseContent
    ? {
        ...baseContent,
        counselling: {
          ...baseContent.counselling,
          ...patch,
        },
      }
    : {
        version: 1,
        verified2027: false,
        unverifiedBannerText: '',
        tagMatrix: {},
        programCards: {},
        counselling: {
          floatGuide: '',
          freezeGuide: '',
          rejectGuide: '',
          withdrawGuide: '',
          seatAcceptanceFeeNote: '',
          documentChecklist: [],
          deadlines: [],
          roundTips: [],
          ...patch,
        },
      };
  return resolveCounsellingSettings(mergedContent);
}

