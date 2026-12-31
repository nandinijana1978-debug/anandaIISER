import { CHANNEL } from '../../data/channelData';
import {
  DECIDER_PROGRAMS,
  EMPTY_MODE_A,
  EMPTY_MODE_B,
  INDIAN_STATES_AND_UTS,
} from './programs';
import {
  buildDisplayRows,
  BTECH_PORTAL_ENTRY_NOTE,
} from './displayRows';
import {
  getExplicitPickRating,
  getFirstPickDisplayState,
  type FirstPickDisplayState,
} from './explicitPickRules';
import {
  buildDocumentChecklist,
  buildOtherInstClauses,
  buildQuizAnswerRows,
  buildRoundTips,
  CUSTOM_NOTICE_MAX_BODY,
  CUSTOM_NOTICE_MAX_TITLE,
  FULL_DISCLAIMER_HEADING,
  FULL_DISCLAIMER_PARAGRAPHS,
  FULL_TERMS_CLAUSES,
  mapDisplayRowToOrderEntry,
  resolveActiveCustomNotice,
  sanitizeCustomPdfNotice,
  type CustomPdfNotice,
  type CustomPdfNoticePosition,
  type DeciderReportModel,
  type ReportExplicitPickEntry,
  type ReportJustificationEntry,
  type ReportOrderEntry,
} from './reportModel';
import {
  buildFinalCareerAdviceParagraphs,
  buildFinalCounsellingAdviceParagraphs,
  buildProgrammeJustificationParagraph,
  formatBtechBranchLabel,
  formatCareerGoalLabel,
  formatEconomicsInterestText,
  getSubjectLabel,
} from './reportNarratives';
import {
  evaluateCollegeDecider,
  getNearHomeAdvisory,
  LOWER_PICK_NOTE,
} from './scoring';
import {
  formatMinMarksLine,
  formatScheduleLine,
  resolveCounsellingSettings,
} from './settings';
import { buildPriorityLegend } from './subjectBadges';
import type {
  ChanceLabel,
  DeciderEvaluationResult,
  DeciderMode,
  DeciderSessionState,
  ModeAAnswers,
  ModeBAnswers,
  PremiumDeciderContent,
  ProgramMeta,
  ScoredProgramResult,
  TagKey,
} from './types';

export const COMPACT_ANSWERS_SCHEMA_VERSION = 1;
export const FIXED_RESULT_SCHEMA_VERSION = 1;
export const COMPLAINT_MAX_WORDS = 30;
export const COMPLAINT_MAX_CHARS = 200;

export type DeliveryMethod = 'none' | 'email' | 'website';
export type ComplaintStatus = 'open' | 'resolved';
export {
  CUSTOM_NOTICE_MAX_BODY,
  CUSTOM_NOTICE_MAX_TITLE,
  resolveActiveCustomNotice,
  sanitizeCustomPdfNotice,
  type CustomPdfNotice,
  type CustomPdfNoticePosition,
};

/**
 * Storage-efficient compact representation of a student's quiz answers.
 * Stores small integer option codes and numeric values only — never question text or labels.
 * Stored natively as a Firestore map (no JSON stringification, no duplicate text).
 */
export interface CompactAnswersPayload {
  v: number;
  c: number[]; // 28 fixed-slot small integer option codes
  m: number | null; // Mode B exact marks (0..240)
  em: number | null; // Mode A expected marks (0..240)
  p: number[]; // explicit pick program IDs (0..3 ints, 1..13)
  pr: number[]; // explicit pick ratings paired with p (0..5)
  sec: number[]; // secondary subject codes (0..3 ints)
  r: number[]; // 8 Mode B ratings (bio,che,phy,mat,env,cs,eng,eco)
  sr: number[]; // 5 Mode A subject interest ratings (-1 = unset, 1..5)
}

/**
 * Locked ("fixed") snapshot created atomically by an admin.
 * Student PDFs are rebuilt strictly from this record + compactAnswers,
 * never recomputed from the live scoring engine.
 */
export interface FixedResultSnapshot {
  v: number;
  mode: DeciderMode;
  orderIds: number[];
  chanceCodes: number[];
  ineligibleMaths: boolean;
  marks: number | null;
  expectedMarks: number | null;
  categoryCode: number;
  answersVersion: number;
  builtFromRevision: number;
  counsellingCode: string;
  studentName: string;
  lockedAt: unknown;
  lockedByUid: string;
  lockedByName: string;
}

export interface ComplaintRecord {
  text: string;
  status: ComplaintStatus;
  createdAt: unknown;
  resolvedAt: unknown | null;
  resolvedBy: string | null;
}

/* -------------------------------------------------------------------------- */
/* Small Integer Code Tables (append-only so older schema versions stay valid) */
/* -------------------------------------------------------------------------- */

const SUBJECT_CODES: readonly (TagKey | 'none' | 'skip' | '')[] = [
  '',
  'bio',
  'che',
  'phy',
  'mat',
  'env',
  'cs',
  'eng',
  'eco',
  'none',
  'skip',
];

const MODE_B_RATING_KEYS: readonly TagKey[] = [
  'bio',
  'che',
  'phy',
  'mat',
  'env',
  'cs',
  'eng',
  'eco',
];

const MODE_A_RATING_KEYS: readonly ('bio' | 'che' | 'phy' | 'mat' | 'cs')[] = [
  'bio',
  'che',
  'phy',
  'mat',
  'cs',
];

const CAREER_GOAL_CODES = [
  '',
  'research_phd',
  'tech_data',
  'engineering',
  'finance_policy',
  'exploring',
  'none',
  'skip',
] as const;

const BTECH_BRANCH_CODES = [
  '',
  'dse',
  'eecs',
  'chem',
  'any',
  'not_interested',
  'none',
  'skip',
] as const;

const BTECH_STRICT_CODES = ['', 'only_this', 'other_fine', 'skip'] as const;
const CONFLICT_CODES = ['', 'subject', 'branch'] as const;
const ECON_CODES = [
  '',
  'want',
  'open',
  'not_interested',
  'first_priority',
  'interested_with_subjects',
  'backup_only',
  'no_economics',
  'skip',
] as const;
const CDS_CODES = [
  '',
  'open_cds',
  'only_pure_bsms',
  'yes_prefer',
  'open_mix',
  'no_pure_science',
  'skip',
] as const;
const PLACEMENT_CODES = ['', 'exact_first', 'place_at_2'] as const;
const DEGREE_TRACK_CODES = ['', 'bs_ms', 'btech', 'bs_econ', 'all', 'none', 'skip'] as const;
const BTECH_FALLBACK_CODES = [
  '',
  'take_btech_any',
  'prefer_bsms_instead',
  'only_desired_branch',
  'skip',
] as const;
const CODING_CODES = ['', 'love', 'learn', 'basic', 'lab', 'none', 'skip'] as const;
const REGION_CODES = ['', 'North', 'East', 'West', 'Central', 'South', 'Anywhere', 'none', 'skip'] as const;
const DISTANCE_CODES = ['', 'same_state', 'nearby_state', 'anywhere', 'none', 'skip'] as const;
const WEATHER_CODES = ['', 'cool_winter', 'coastal_humid', 'warm_dry', 'adjust', 'none', 'skip'] as const;
const CAMPUS_AGE_CODES = ['', 'settled', 'balanced', 'newer', 'none', 'skip'] as const;
const CAMPUS_SETTING_CODES = ['', 'legacy', 'tech_growth', 'scenic_quiet', 'no_pref', 'none', 'skip'] as const;
const MATTERS_CODES = ['', 'Branch', 'Institute', 'Home', 'Equal', 'none', 'skip'] as const;
export const CATEGORY_CODES = ['', 'General', 'OBC-NCL', 'SC', 'ST', 'EWS', 'PwD', 'KM'] as const;

export const CHANCE_CODE_TO_LABEL: Record<number, ChanceLabel | null> = {
  0: null,
  1: 'Likely',
  2: 'Borderline',
  3: 'Less likely, but possible',
  4: 'Not estimated',
};

export function chanceLabelToCode(label: ChanceLabel | string | null | undefined): number {
  if (!label) return 0;
  if (label === 'Likely') return 1;
  if (label === 'Borderline') return 2;
  if (label === 'Less likely, but possible') return 3;
  if (label === 'Not estimated') return 4;
  return 0;
}

export function categoryToCode(category: string | null | undefined): number {
  const idx = CATEGORY_CODES.indexOf((category || '') as (typeof CATEGORY_CODES)[number]);
  return idx >= 0 ? idx : 0;
}

export function codeToCategory(code: number | null | undefined): ModeBAnswers['category'] {
  if (typeof code !== 'number' || !Number.isInteger(code)) return '';
  return (CATEGORY_CODES[code] ?? '') as ModeBAnswers['category'];
}

function encodeEnum<T extends readonly string[]>(list: T, val: string | undefined | null): number {
  const idx = list.indexOf((val ?? '') as T[number]);
  return idx >= 0 ? idx : 0;
}

function decodeEnum<T extends readonly string[]>(list: T, code: number | undefined): T[number] {
  if (typeof code !== 'number' || !Number.isInteger(code) || code < 0 || code >= list.length) {
    return list[0];
  }
  return list[code];
}

function encodeRatingScale(val: number | 'skip' | 'none' | '' | undefined): number {
  if (val === 'none') return 6;
  if (val === 'skip') return 7;
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.min(5, Math.max(1, Math.round(val)));
  }
  return 0;
}

function decodeRatingScale(code: number | undefined): number | 'skip' | 'none' | '' {
  if (typeof code !== 'number' || !Number.isInteger(code)) return '';
  if (code >= 1 && code <= 5) return code;
  if (code === 6) return 'none';
  if (code === 7) return 'skip';
  return '';
}

function parseMarksNumber(raw: string | null | undefined): number | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < 0 || rounded > 240) return null;
  return rounded;
}

/* -------------------------------------------------------------------------- */
/* Encode / Decode Compact Quiz Answers                                        */
/* -------------------------------------------------------------------------- */

export function encodeCompactAnswers(params: {
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
}): CompactAnswersPayload {
  const { mode, modeA, modeB } = params;
  const stateIdx = INDIAN_STATES_AND_UTS.findIndex(
    (s) => s.name.toLowerCase() === (modeA.homeState || '').trim().toLowerCase()
  );

  const picks = (modeA.explicitPicks ?? [])
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= 13)
    .slice(0, 3);
  const pickRatings = picks.map((id) => {
    const r = modeA.explicitPickRatings?.[id];
    if (typeof r === 'number' && Number.isFinite(r)) {
      return Math.min(5, Math.max(0, Math.round(r)));
    }
    return -1;
  });

  const secCodes = (modeA.secondarySubjects ?? [])
    .map((s) => encodeEnum(SUBJECT_CODES, s))
    .filter((code) => code >= 1 && code <= 8)
    .slice(0, 3);

  const c: number[] = [
    mode === 'after_exam' ? 1 : 0, // 0
    modeA.hasClass12Maths === 'yes' ? 1 : modeA.hasClass12Maths === 'no' ? 2 : 0, // 1
    encodeEnum(SUBJECT_CODES, modeA.primarySubject), // 2
    encodeEnum(CAREER_GOAL_CODES, modeA.careerGoal), // 3
    encodeEnum(BTECH_BRANCH_CODES, modeA.btechBranch), // 4
    encodeEnum(BTECH_STRICT_CODES, modeA.btechBranchStrict), // 5
    encodeEnum(CONFLICT_CODES, modeA.scienceVsBranchChoice), // 6
    encodeRatingScale(modeA.firstPriorityStrength), // 7
    encodeRatingScale(modeA.instituteImportance), // 8
    encodeRatingScale(modeA.nearHomeImportance), // 9
    encodeEnum(ECON_CODES, modeA.economicsInterest), // 10
    encodeEnum(CDS_CODES, modeA.cdsPreference), // 11
    modeA.explicitPickConditionAccepted === true
      ? 1
      : modeA.explicitPickConditionAccepted === false
        ? 2
        : 0, // 12
    modeA.explicitPickCriteriaAcknowledged === true ? 1 : 0, // 13
    encodeEnum(PLACEMENT_CODES, modeA.explicitPickPlacementChoice), // 14
    encodeEnum(DEGREE_TRACK_CODES, modeA.degreeTrack), // 15
    encodeEnum(BTECH_FALLBACK_CODES, modeA.btechFallback), // 16
    encodeEnum(CODING_CODES, modeA.codingComfort), // 17
    encodeEnum(REGION_CODES, modeA.preferredRegion), // 18
    stateIdx >= 0 ? stateIdx + 1 : 0, // 19
    encodeEnum(DISTANCE_CODES, modeA.distancePref), // 20
    encodeEnum(WEATHER_CODES, modeA.weatherPref), // 21
    encodeEnum(CAMPUS_AGE_CODES, modeA.campusAgePref), // 22
    encodeRatingScale(modeA.nirfImportance), // 23
    encodeEnum(CAMPUS_SETTING_CODES, modeA.campusSetting), // 24
    encodeEnum(MATTERS_CODES, modeA.mattersMore), // 25
    categoryToCode(modeB.category), // 26
    modeA.explicitPickSubWarningAck === true ? 1 : 0, // 27
  ];

  const r = MODE_B_RATING_KEYS.map((k) => {
    const val = modeB.ratings?.[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.min(5, Math.max(1, Math.round(val)));
    }
    return 3;
  });

  const sr = MODE_A_RATING_KEYS.map((k) => {
    const val = modeA.subjectInterestRatings?.[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.min(5, Math.max(1, Math.round(val)));
    }
    return -1;
  });

  return {
    v: COMPACT_ANSWERS_SCHEMA_VERSION,
    c,
    m: parseMarksNumber(modeB.marks),
    em: parseMarksNumber(modeA.expectedMarksBeforeExam),
    p: picks,
    pr: pickRatings,
    sec: secCodes,
    r,
    sr,
  };
}

/**
 * Decodes compact integer answers back into ModeAAnswers / ModeBAnswers.
 * Handles current schema v1 and older/partial records (e.g. v0 or shorter `c` arrays)
 * gracefully without throwing or inventing ratings for missing entries.
 */
export function decodeCompactAnswers(
  compact: CompactAnswersPayload | null | undefined,
  options?: {
    fallbackMode?: DeciderMode;
    fallbackStudentName?: string;
    fallbackModeA?: Partial<ModeAAnswers> | null;
    fallbackModeB?: Partial<ModeBAnswers> | null;
  }
): {
  schemaVersion: number;
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
} {
  if (!compact || typeof compact !== 'object' || !Array.isArray(compact.c)) {
    return {
      schemaVersion: 0,
      mode: options?.fallbackMode ?? 'after_exam',
      modeA: { ...EMPTY_MODE_A, ...(options?.fallbackModeA ?? {}) },
      modeB: {
        ...EMPTY_MODE_B,
        ...(options?.fallbackModeB ?? {}),
        studentName:
          options?.fallbackModeB?.studentName ?? options?.fallbackStudentName ?? '',
      },
    };
  }

  const c = compact.c;
  const v = typeof compact.v === 'number' && Number.isInteger(compact.v) ? compact.v : 0;
  const mode: DeciderMode = c[0] === 1 ? 'after_exam' : c[0] === 0 ? 'before_exam' : (options?.fallbackMode ?? 'after_exam');

  const secondarySubjects: TagKey[] = Array.isArray(compact.sec)
    ? compact.sec
        .map((code) => decodeEnum(SUBJECT_CODES, code))
        .filter((k): k is TagKey => Boolean(k) && k !== 'none' && k !== 'skip')
    : [];

  const explicitPicks: number[] = Array.isArray(compact.p)
    ? compact.p.filter((id) => Number.isInteger(id) && id >= 1 && id <= 13).slice(0, 3)
    : [];

  const explicitPickRatings: Record<number, number> = {};
  if (Array.isArray(compact.pr)) {
    explicitPicks.forEach((id, idx) => {
      const rating = compact.pr[idx];
      if (typeof rating === 'number' && Number.isFinite(rating) && rating >= 0 && rating <= 5) {
        explicitPickRatings[id] = Math.round(rating);
      }
    });
  }

  const stateIdx = typeof c[19] === 'number' && Number.isInteger(c[19]) ? c[19] - 1 : -1;
  const homeState = stateIdx >= 0 && stateIdx < INDIAN_STATES_AND_UTS.length
    ? INDIAN_STATES_AND_UTS[stateIdx].name
    : '';

  const subjectInterestRatings: Partial<Record<'bio' | 'che' | 'phy' | 'mat' | 'cs', number>> = {};
  let hasAnySr = false;
  if (Array.isArray(compact.sr)) {
    MODE_A_RATING_KEYS.forEach((key, idx) => {
      const val = compact.sr[idx];
      if (typeof val === 'number' && val >= 1 && val <= 5) {
        subjectInterestRatings[key] = Math.round(val);
        hasAnySr = true;
      }
    });
  }

  const firstRating = decodeRatingScale(c[7]);
  const instRating = decodeRatingScale(c[8]);
  const nearRating = decodeRatingScale(c[9]);

  const modeA: ModeAAnswers = {
    ...EMPTY_MODE_A,
    ...(options?.fallbackModeA ?? {}),
    hasClass12Maths: c[1] === 1 ? 'yes' : c[1] === 2 ? 'no' : '',
    primarySubject: decodeEnum(SUBJECT_CODES, c[2]),
    secondarySubjects,
    careerGoal: decodeEnum(CAREER_GOAL_CODES, c[3]),
    btechBranch: decodeEnum(BTECH_BRANCH_CODES, c[4]),
    btechBranchStrict: decodeEnum(BTECH_STRICT_CODES, c[5]),
    scienceVsBranchChoice: decodeEnum(CONFLICT_CODES, c[6]),
    firstPriorityStrength: firstRating === 'none' ? '' : firstRating,
    instituteImportance: instRating === 'none' ? '' : instRating,
    nearHomeImportance: nearRating === 'none' ? '' : nearRating,
    economicsInterest: decodeEnum(ECON_CODES, c[10]),
    cdsPreference: decodeEnum(CDS_CODES, c[11]),
    explicitPicks,
    explicitPickRatings,
    explicitPickConditionAccepted: c[12] === 1 ? true : c[12] === 2 ? false : null,
    explicitPickCriteriaAcknowledged: c[13] === 1,
    explicitPickPlacementChoice: decodeEnum(PLACEMENT_CODES, c[14]),
    explicitPickSubWarningAck: c[27] === 1,
    degreeTrack: decodeEnum(DEGREE_TRACK_CODES, c[15]),
    btechFallback: decodeEnum(BTECH_FALLBACK_CODES, c[16]),
    expectedMarksBeforeExam: typeof compact.em === 'number' ? String(compact.em) : '',
    codingComfort: decodeEnum(CODING_CODES, c[17]),
    preferredRegion: decodeEnum(REGION_CODES, c[18]),
    homeState,
    distancePref: decodeEnum(DISTANCE_CODES, c[20]),
    weatherPref: decodeEnum(WEATHER_CODES, c[21]),
    campusAgePref: decodeEnum(CAMPUS_AGE_CODES, c[22]),
    nirfImportance: decodeRatingScale(c[23]),
    campusSetting: decodeEnum(CAMPUS_SETTING_CODES, c[24]),
    mattersMore: decodeEnum(MATTERS_CODES, c[25]),
    ...(hasAnySr ? { subjectInterestRatings } : { subjectInterestRatings: undefined }),
  };

  const ratings = { ...EMPTY_MODE_B.ratings };
  if (Array.isArray(compact.r)) {
    MODE_B_RATING_KEYS.forEach((key, idx) => {
      const val = compact.r[idx];
      if (typeof val === 'number' && val >= 1 && val <= 5) {
        ratings[key] = Math.round(val);
      }
    });
  }

  const modeB: ModeBAnswers = {
    ...EMPTY_MODE_B,
    ...(options?.fallbackModeB ?? {}),
    studentName: options?.fallbackStudentName ?? options?.fallbackModeB?.studentName ?? '',
    category: codeToCategory(c[26]),
    marks: typeof compact.m === 'number' ? String(compact.m) : '',
    ratings,
  };

  return { schemaVersion: v, mode, modeA, modeB };
}

/* -------------------------------------------------------------------------- */
/* Complaint Validation (<= 30 words AND <= 200 characters)                    */
/* -------------------------------------------------------------------------- */

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function validateComplaintText(text: string): {
  ok: boolean;
  error: string | null;
  words: number;
  chars: number;
  trimmed: string;
} {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  const words = countWords(trimmed);
  const chars = trimmed.length;
  if (!trimmed) {
    return {
      ok: false,
      error: 'Please write a short note before submitting your complaint.',
      words,
      chars,
      trimmed,
    };
  }
  if (chars > COMPLAINT_MAX_CHARS) {
    return {
      ok: false,
      error: `Keep your complaint under ${COMPLAINT_MAX_CHARS} characters (currently ${chars}).`,
      words,
      chars,
      trimmed,
    };
  }
  if (words > COMPLAINT_MAX_WORDS) {
    return {
      ok: false,
      error: `Keep your complaint within ${COMPLAINT_MAX_WORDS} words (currently ${words}).`,
      words,
      chars,
      trimmed,
    };
  }
  return { ok: true, error: null, words, chars, trimmed };
}

/* -------------------------------------------------------------------------- */
/* Build FixedResultSnapshot from an admin-reviewed evaluation order           */
/* -------------------------------------------------------------------------- */

export function buildFixedResultSnapshot(params: {
  mode: DeciderMode;
  ordered: { program: ProgramMeta; eligibleMaths: boolean; chanceLabel: ChanceLabel | null }[];
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  revisionNumber: number;
  answersVersion: number;
  counsellingCode: string;
  studentName: string;
  lockedByUid: string;
  lockedByName: string;
  lockedAt: unknown;
}): FixedResultSnapshot {
  const { ordered } = params;
  const orderIds = ordered.map((o) => o.program.id).slice(0, 13);
  const chanceCodes = ordered
    .slice(0, 13)
    .map((o) => (o.eligibleMaths && params.mode === 'after_exam' ? chanceLabelToCode(o.chanceLabel) : 0));

  return {
    v: FIXED_RESULT_SCHEMA_VERSION,
    mode: params.mode,
    orderIds,
    chanceCodes,
    ineligibleMaths: params.modeA.hasClass12Maths === 'no',
    marks: parseMarksNumber(params.modeB.marks),
    expectedMarks: parseMarksNumber(params.modeA.expectedMarksBeforeExam),
    categoryCode: categoryToCode(params.modeB.category),
    answersVersion: params.answersVersion,
    builtFromRevision: params.revisionNumber,
    counsellingCode: (params.counsellingCode || '').slice(0, 40),
    studentName: (params.studentName || 'IAT 2027 Aspirant').slice(0, 120),
    lockedAt: params.lockedAt,
    lockedByUid: (params.lockedByUid || '').slice(0, 128),
    lockedByName: (params.lockedByName || 'Admin').slice(0, 80),
  };
}

/* -------------------------------------------------------------------------- */
/* Fixed-Data-Only Report Model Builder (NEVER calls live scoring engine)      */
/* -------------------------------------------------------------------------- */

export function buildReportModelFromFixedResult(params: {
  fixedResult: FixedResultSnapshot;
  compactAnswers: CompactAnswersPayload | null | undefined;
  content: PremiumDeciderContent | null;
  fallbackModeB?: Partial<ModeBAnswers> | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): DeciderReportModel {
  const { fixedResult, compactAnswers, content, fallbackModeB, customPdfNotice, includeVerifiedStamp } = params;
  const decoded = decodeCompactAnswers(compactAnswers, {
    fallbackMode: fixedResult.mode,
    fallbackStudentName: fixedResult.studentName,
    fallbackModeB,
  });

  const displayName = fixedResult.studentName.trim() || 'IAT 2027 Aspirant';
  const mode = fixedResult.mode;
  const modeA = decoded.modeA;
  const modeB: ModeBAnswers = {
    ...decoded.modeB,
    studentName: displayName,
    category: codeToCategory(fixedResult.categoryCode) || decoded.modeB.category,
    marks: fixedResult.marks !== null ? String(fixedResult.marks) : decoded.modeB.marks,
  };

  const sessionForLabels: DeciderSessionState = {
    mode,
    modeA: {
      ...modeA,
      expectedMarksBeforeExam:
        fixedResult.expectedMarks !== null
          ? String(fixedResult.expectedMarks)
          : modeA.expectedMarksBeforeExam,
    },
    modeB,
    customOrderIds: fixedResult.orderIds,
    saveToCloudAgreed: true,
    helpfulFeedback: '',
    counsellingCode: fixedResult.counsellingCode,
    updatedAtIso: new Date().toISOString(),
  };

  let marksHeading: string | null = null;
  if (mode === 'before_exam' && fixedResult.expectedMarks !== null) {
    marksHeading = `IAT Marks (Expected, Self-Reported): ${fixedResult.expectedMarks} / 240`;
  } else if (mode === 'after_exam' && fixedResult.marks !== null) {
    marksHeading = `IAT Marks: ${fixedResult.marks} / 240`;
  }

  let rankLine: string | null = null;
  if (mode === 'after_exam') {
    const rankBits: string[] = [];
    if (modeB.crlRank.trim()) rankBits.push(`CRL ${modeB.crlRank.trim()}`);
    if (modeB.categoryRank.trim()) {
      rankBits.push(`Category Rank ${modeB.categoryRank.trim()}`);
    }
    if (rankBits.length > 0) rankLine = `Rank: ${rankBits.join(' | ')}`;
  }

  const prefPieces: string[] = [];
  const pKey = modeA.primarySubject;
  const pSubj = getSubjectLabel(pKey);
  if (pSubj) prefPieces.push(`Primary Priority: ${pSubj}`);
  const validSecondaries = modeA.secondarySubjects.filter((s) => s && s !== pKey);
  if (validSecondaries.length > 0) {
    const sSubj = getSubjectLabel(validSecondaries[0]);
    if (sSubj) prefPieces.push(`Secondary Priority: ${sSubj}`);
    if (validSecondaries.length > 1 && validSecondaries[1] !== validSecondaries[0]) {
      const tSubj = getSubjectLabel(validSecondaries[1]);
      if (tSubj) prefPieces.push(`Tertiary Priority: ${tSubj}`);
    }
  } else {
    const branchLbl = formatBtechBranchLabel(modeA.btechBranch);
    if (branchLbl && modeA.btechBranch !== 'not_interested') {
      prefPieces.push(`B.Tech Branch: ${branchLbl}`);
    } else if (
      modeA.economicsInterest === 'want' ||
      modeA.economicsInterest === 'open' ||
      modeA.economicsInterest === 'first_priority' ||
      modeA.economicsInterest === 'interested_with_subjects'
    ) {
      prefPieces.push(`Economics: ${formatEconomicsInterestText(modeA.economicsInterest)}`);
    } else if (
      modeA.cdsPreference === 'open_cds' ||
      modeA.cdsPreference === 'yes_prefer'
    ) {
      prefPieces.push('Track: Open to Kolkata CDS');
    }
  }

  const settings = resolveCounsellingSettings(content);
  const {
    safGeneral,
    safReserved,
    minMarksGeneral,
    minMarksReserved,
    eligibilityUrl,
    admissionsUrl,
    telegramUrl,
    counsellingNoticeLine,
    otherInstitutesNote,
  } = settings;

  const chanceById = new Map<number, ChanceLabel | null>();
  fixedResult.orderIds.forEach((id, idx) => {
    const code = fixedResult.chanceCodes[idx] ?? 0;
    chanceById.set(id, CHANCE_CODE_TO_LABEL[code] ?? null);
  });

  // Build locked rows strictly from fixedResult.orderIds & fixedResult.chanceCodes,
  // then group contiguous Bhopal B.Tech branches via buildDisplayRows just like live PDFs.
  const lockedScoredItems: ScoredProgramResult[] = [];
  fixedResult.orderIds.forEach((id, idx) => {
    const prog = DECIDER_PROGRAMS.find((p) => p.id === id);
    if (!prog) return;
    const eligibleMaths = !(fixedResult.ineligibleMaths && prog.mathsRequired);
    const chanceLabel = mode === 'after_exam' && eligibleMaths ? (chanceById.get(id) ?? null) : null;
    const reasonText = eligibleMaths
      ? `Locked at preference #${idx + 1} by the admin after manual review of your submitted answers.`
      : 'Requires Class 12 Mathematics for eligibility under current admission rules.';
    lockedScoredItems.push({
      program: prog,
      fitScore: 0,
      confidencePct: 0,
      eligibleMaths,
      reasons: [reasonText],
      chanceLabel,
      chanceDetail: null,
      closingRankText: null,
      targetMarksText: null,
    });
  });

  const displayRows = buildDisplayRows(lockedScoredItems, modeA);
  const mainOrderItems: ReportOrderEntry[] = displayRows.map((row) =>
    mapDisplayRowToOrderEntry(row, mode, modeA, content)
  );
  const hasGroupedBtech = displayRows.some((r) => r.isGroupedBtech && r.eligibleMaths);

  // Also restore Second Priority Subject preference order ("Alternative View")
  let alternativeView: DeciderReportModel['alternativeView'] = null;
  let altEvalCappedNotices: DeciderEvaluationResult['cappedPickNotices'] = undefined;
  let altFirstPickDisplay: FirstPickDisplayState | null = null;
  const validSecondSubj = modeA.secondarySubjects.find(
    (s) => s && s !== modeA.primarySubject
  );
  if (validSecondSubj) {
    const altSubjectKey = validSecondSubj as TagKey;
    const altSubjectLabel = getSubjectLabel(altSubjectKey) || altSubjectKey;
    const altModeA: ModeAAnswers = {
      ...modeA,
      primarySubject: altSubjectKey,
      secondarySubjects: [],
      scienceVsBranchChoice: '' as const,
      explicitPicks: [],
    };
    const altEval = evaluateCollegeDecider({
      mode,
      modeA: altModeA,
      modeB,
      tagMatrix: content?.tagMatrix,
      customOrderIds: null,
    });
    altEvalCappedNotices = altEval.cappedPickNotices;
    const altLockedOrdered: ScoredProgramResult[] = altEval.ordered.map((item) => {
      const eligibleMaths = !(fixedResult.ineligibleMaths && item.program.mathsRequired);
      const lockedChance =
        mode === 'after_exam' && eligibleMaths
          ? (chanceById.has(item.program.id) ? (chanceById.get(item.program.id) ?? null) : item.chanceLabel)
          : null;
      return {
        ...item,
        eligibleMaths,
        chanceLabel: lockedChance,
      };
    });
    const altDisplayRows = buildDisplayRows(altLockedOrdered, altModeA);
    altFirstPickDisplay = getFirstPickDisplayState({
      modeA,
      displayRows: altDisplayRows,
    });
    alternativeView = {
      subjectLabel: altSubjectLabel,
      items: altDisplayRows.map((row) =>
        mapDisplayRowToOrderEntry(row, mode, modeA, content)
      ),
    };
  }

  const justifications: ReportJustificationEntry[] = displayRows.map((row) => {
    if (row.isGroupedBtech) {
      if (!row.eligibleMaths) {
        return {
          rank: row.displayRank,
          programName: row.displayName,
          isGroupedBtech: true,
          programIds: row.programIds,
          eligibleMaths: false,
          body: `Covers the three 4-year B.Tech branches at IISER Bhopal (${row.items.map((s) => s.program.shortName).join(', ')}). Generally, without Class 12 Mathematics, admission to this programme is not possible, so no admission chance is shown and it is listed at the bottom. For more information, check the 2027 eligibility criteria here: ${eligibilityUrl}`,
        };
      }
      const branchNotes = row.items.map((branchItem) => {
        const shortLabel = branchItem.program.shortName;
        return `${shortLabel}: ${buildProgrammeJustificationParagraph(branchItem, sessionForLabels, content)}`;
      });
      return {
        rank: row.displayRank,
        programName: row.displayName,
        isGroupedBtech: true,
        programIds: row.programIds,
        eligibleMaths: true,
        body: `${branchNotes.join('  ')}  ${BTECH_PORTAL_ENTRY_NOTE}`,
      };
    }

    const single = row.items[0];
    return {
      rank: row.displayRank,
      programName: row.displayName,
      isGroupedBtech: false,
      programIds: row.programIds,
      eligibleMaths: row.eligibleMaths,
      body: buildProgrammeJustificationParagraph(single, sessionForLabels, content),
    };
  });

  const lockedEvalForAdvice: DeciderEvaluationResult = {
    track: 'science_default',
    ordered: lockedScoredItems,
    suggestedOrderIds: [...fixedResult.orderIds],
    activeOrderIds: [...fixedResult.orderIds],
    notices: [],
    nearHomeNote: getNearHomeAdvisory(modeA),
    nirfReminder: typeof modeA.nirfImportance === 'number' && modeA.nirfImportance >= 4,
    mathsExcludedCount: lockedScoredItems.filter((item) => !item.eligibleMaths).length,
  };

  const priorityLegend = buildPriorityLegend(modeA);
  const firstPickDisplay = getFirstPickDisplayState({
    modeA,
    displayRows,
  });

  let topPickDisplacedNote: string | null = null;
  let altTopPickDisplacedNote: string | null = null;
  const firstPickId = modeA.explicitPicks?.[0];
  const firstPickProg =
    typeof firstPickId === 'number'
      ? DECIDER_PROGRAMS.find((p) => p.id === firstPickId)
      : undefined;
  const firstPickIsMathsIneligible = Boolean(
    firstPickProg && fixedResult.ineligibleMaths && firstPickProg.mathsRequired
  );
  if (
    typeof firstPickId === 'number' &&
    firstPickProg &&
    !firstPickIsMathsIneligible &&
    modeA.explicitPickConditionAccepted !== true
  ) {
    const mainRank =
      mainOrderItems.findIndex((item) =>
        item.programIds ? item.programIds.includes(firstPickId) : item.programId === firstPickId
      ) + 1;
    if (mainRank > 1) {
      topPickDisplacedNote = LOWER_PICK_NOTE;
    }

    if (alternativeView) {
      const cappedAlt = altEvalCappedNotices?.find((n) => n.programId === firstPickId);
      if (cappedAlt) {
        altTopPickDisplacedNote = cappedAlt.message;
      } else {
        const altRank =
          alternativeView.items.findIndex((item) =>
            item.programIds ? item.programIds.includes(firstPickId) : item.programId === firstPickId
          ) + 1;
        if (altRank > 1) {
          altTopPickDisplacedNote = LOWER_PICK_NOTE;
        }
      }
    }
  }

  const explicitPickEntries: ReportExplicitPickEntry[] = (modeA.explicitPicks ?? [])
    .map((id) => DECIDER_PROGRAMS.find((p) => p.id === id))
    .filter((p): p is ProgramMeta => Boolean(p))
    .map((p) => {
      const rating = getExplicitPickRating(modeA, p.id);
      return {
        name: p.name,
        ineligibleMaths: fixedResult.ineligibleMaths && p.mathsRequired,
        ratingText: rating !== null ? `${rating}/5` : undefined,
      };
    });

  const safeName =
    displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'student';

  const primaryLabel = getSubjectLabel(modeA.primarySubject);
  const marksLine = formatMinMarksLine(settings);

  return {
    displayName,
    counsellingCode: fixedResult.counsellingCode || 'FIXED',
    homeState: modeA.homeState.trim(),
    mode,
    marksHeading,
    rankLine,
    category: modeB.category,
    careerGoalLabel: formatCareerGoalLabel(modeA.careerGoal),
    keyPreferencesText: prefPieces.length > 0 ? prefPieces.join(' | ') : null,
    mainOrderTitle: primaryLabel
      ? `FIXED PREFERENCE ORDER (Reviewed — ${primaryLabel})`
      : 'FIXED PREFERENCE ORDER (Admin Reviewed)',
    isCustomOrder: true,
    mainOrderItems,
    priorityLegend,
    firstPickDisplay,
    altFirstPickDisplay,
    nearHomeNote: lockedEvalForAdvice.nearHomeNote,
    alternativeView,
    customNotice: resolveActiveCustomNotice(customPdfNotice),
    includeVerifiedStamp: Boolean(includeVerifiedStamp),
    verified2027: Boolean(content?.verified2027),
    unverifiedBannerText: counsellingNoticeLine,
    counsellingNoticeLine,
    safGeneral,
    safReserved,
    minMarksGeneral,
    minMarksReserved,
    eligibilityUrl,
    admissionsUrl,
    telegramUrl,
    otherInstitutesNote,
    topPickDisplacedNote,
    altTopPickDisplacedNote,
    justifications,
    counsellingAdviceParas: [
      `This document was generated strictly from your admin-reviewed and locked preference order (Revision #${fixedResult.builtFromRevision}, fixed by ${fixedResult.lockedByName}). It does not change when live predictor formulas update.`,
      ...buildFinalCounsellingAdviceParagraphs(sessionForLabels, lockedEvalForAdvice),
    ],
    careerAdviceParas: buildFinalCareerAdviceParagraphs(sessionForLabels),
    notices: [
      `Locked snapshot built from Revision #${fixedResult.builtFromRevision} (answers schema v${fixedResult.answersVersion}).`,
      marksLine,
    ],
    nirfReminder: lockedEvalForAdvice.nirfReminder,
    top3Highlights: mainOrderItems.slice(0, 3),
    quizRows: buildQuizAnswerRows(sessionForLabels),
    explicitPickEntries,
    studentNotes: mode === 'after_exam' ? modeB.notes.trim() : '',
    roundTips: buildRoundTips({
      content,
      admissionsUrl,
      rowCount: displayRows.length,
      hasGroupedBtech,
    }),
    documentChecklist: buildDocumentChecklist({
      content,
      marksLine,
    }),
    deadlines: (content?.counselling?.deadlines ?? []).map((dl) => ({
      label: dl.label,
      dateText: dl.dateText.replace(
        /Check iiseradmission\.in\s*\(TBD for 2027\)|TBD for 2027/i,
        formatScheduleLine(settings)
      ),
    })),
    otherInstClauses: buildOtherInstClauses(otherInstitutesNote),
    termsClauses: [...FULL_TERMS_CLAUSES],
    disclaimerHeading: FULL_DISCLAIMER_HEADING,
    disclaimerParagraphs: [...FULL_DISCLAIMER_PARAGRAPHS],
    importantLinks: [
      { label: 'IATX Edge Platform', url: 'https://iatx-edge.web.app/' },
      { label: 'Official Telegram Group', url: telegramUrl },
      { label: 'Official IISER Admissions Portal', url: admissionsUrl },
      { label: 'NIRF Official Rankings', url: 'https://nirfindia.org' },
      { label: 'Anand IISERwallah YouTube Search', url: CHANNEL.channelUrl },
    ],
    filename: `nsicgp-2027-fixed-guide-${safeName}.pdf`,
  };
}

/**
 * Estimates approximate UTF-8 JSON byte size of the additive fields per student record.
 */
export function estimateAdditiveFieldsBytes(sample: {
  compactAnswers: CompactAnswersPayload;
  fixedResult: FixedResultSnapshot;
  complaint?: ComplaintRecord | null;
}): number {
  const payload = {
    compactAnswers: sample.compactAnswers,
    fixedResult: sample.fixedResult,
    fixedOutdated: false,
    deliveryMethod: 'website',
    websiteAccessGranted: true,
    websiteAccessUpdatedBy: 'admin_uid_28_chars_example00',
    websiteAccessUpdatedByName: 'Admin',
    studentDeliveryPref: 'website',
    complaint: sample.complaint ?? null,
  };
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}
