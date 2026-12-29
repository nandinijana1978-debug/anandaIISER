/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DEFAULT_ROADMAP_FEATURE_CONFIG,
  FULL_DURATION_CHAPTER_SEQUENCE,
  MANDATORY_DISCLAIMER_TEXT,
  SYLLABUS_CATALOG,
} from './syllabusContent';
import {
  CheckpointItem,
  ConfidenceCode,
  CustomExamDatesInput,
  DailyFormatId,
  DailyFormatOption,
  DemoWeekPlan,
  ExamTrackCode,
  MockExpCode,
  PhaseTimelineItem,
  PlanLengthMonths,
  RampStepPoint,
  RestDayCode,
  RoadmapFeatureConfig,
  RoadmapOutputModel,
  RoadmapQuizAnswers,
  StruggleCode,
  StudentStatusCode,
  StudyDaysPerWeek,
  StudyHourRampGuidance,
  StudyHoursCode,
  SubjectHourSplit,
  SubjectKey,
  SubjectsStudiedCode,
  SubjectTopicsCard,
  TimelineMilestonePin,
  Week1DayTask,
  WeeklyChapterPlanRow,
} from './types';

const ALL_SUBJECTS: SubjectKey[] = ['physics', 'chemistry', 'maths', 'biology'];

const HOURS_MAP: Record<StudyHoursCode, number> = {
  1: 1.5,
  2: 3.0,
  3: 5.0,
  4: 7.0,
};

const SUB_CODE_CHAR: Record<SubjectKey, string> = {
  physics: 'p',
  chemistry: 'c',
  maths: 'm',
  biology: 'b',
};

const CHAR_TO_SUB: Record<string, SubjectKey> = {
  p: 'physics',
  c: 'chemistry',
  m: 'maths',
  b: 'biology',
};

const FORMAT_LABELS: Record<DailyFormatId, string> = {
  'two-per-day': '2 Subjects / Day (Alternating)',
  'two-plus-recall': '2 Main Subjects + 1 Recall Block',
  'all-four': 'All 4 Subjects Daily',
};

function hoursToBucket(hours: number): StudyHoursCode {
  if (hours <= 2.25) return 1;
  if (hours <= 4.0) return 2;
  if (hours <= 6.0) return 3;
  return 4;
}

export function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

/**
 * Extracts last 2 digits of the configured season year (e.g. '2027' -> '27', '2028' -> '28').
 */
export function extractSeasonYear2Digits(seasonLabel?: string): string {
  const digits = (seasonLabel || '').replace(/\D/g, '');
  if (digits.length >= 2) {
    return digits.slice(-2);
  }
  return '27';
}

/**
 * Extracts 4 uppercase ASCII letters from student name (falling back to email prefix, padded with 'X').
 * Examples:
 * - 'Anand Jana' -> 'ANAN'
 * - 'Om' -> 'OMXX'
 * - 'A. K.' -> 'AKXX'
 * - '' (with email 'priya123@example.com') -> 'PRIY'
 * - '' (no email letters) -> 'STDX'
 */
export function extractNamePrefix4(
  studentName?: string | null,
  studentEmail?: string | null
): string {
  const nameLetters = (studentName || '').replace(/[^A-Za-z]/g, '').toUpperCase();
  const emailLocal = (studentEmail || '').split('@')[0] || '';
  const emailLetters = emailLocal.replace(/[^A-Za-z]/g, '').toUpperCase();
  const source = nameLetters.length > 0 ? nameLetters : emailLetters;
  if (!source) return 'STDX';
  return source.slice(0, 4).padEnd(4, 'X');
}

/**
 * Formats a permanent sequential Roadmap Reference ID:
 * - Initial: RG-NSI-<YY>-<NAME4>-<SEQ4> (e.g. RG-NSI-27-ANAN-0001)
 * - Edits:   RG-NSI-<YY>-<NAME4>-<SEQ4>-ED-<N> (e.g. RG-NSI-27-ANAN-0001-ED-1)
 */
export function formatRoadmapReferenceId(params: {
  seasonLabel?: string;
  studentName?: string | null;
  studentEmail?: string | null;
  sequenceNumber: number;
  editCount?: number;
}): {
  baseRefId: string;
  refId: string;
  yy: string;
  name4: string;
  seq4: string;
} {
  const yy = extractSeasonYear2Digits(params.seasonLabel);
  const name4 = extractNamePrefix4(params.studentName, params.studentEmail);
  const safeSeq = Math.max(1, Math.floor(params.sequenceNumber || 1));
  const seq4 = String(safeSeq).padStart(4, '0');
  const baseRefId = `RG-NSI-${yy}-${name4}-${seq4}`;
  const safeEdit = Math.max(0, Math.floor(params.editCount ?? 0));
  const refId = safeEdit > 0 ? `${baseRefId}-ED-${safeEdit}` : baseRefId;
  return { baseRefId, refId, yy, name4, seq4 };
}

/**
 * Keeps the legacy 13-character code in sync with v2 fields so firestore.rules
 * (`a.size() == 13`) and existing admin summary columns remain 100% compatible.
 */
export function syncQuizAnswersToLegacyCode(answers: RoadmapQuizAnswers): RoadmapQuizAnswers {
  const weakSet = new Set<SubjectKey>(answers.weakSubjects ?? []);
  const hasExplicitWeakList = Array.isArray(answers.weakSubjects);

  const currentHrs =
    typeof answers.currentDailyHours === 'number' && !Number.isNaN(answers.currentDailyHours)
      ? Math.max(1.5, Math.min(10, answers.currentDailyHours))
      : HOURS_MAP[answers.weekdayHours];

  const studyDays: StudyDaysPerWeek =
    answers.studyDaysPerWeek === 5 || answers.studyDaysPerWeek === 6 || answers.studyDaysPerWeek === 7
      ? answers.studyDaysPerWeek
      : answers.restDay === 1
        ? 7
        : 6;

  const restDay: RestDayCode =
    studyDays === 7 ? 1 : answers.restDay === 3 ? 3 : 2;

  const confFor = (sub: SubjectKey, fallback: ConfidenceCode): ConfidenceCode => {
    if (!hasExplicitWeakList) return fallback;
    return weakSet.has(sub) ? 1 : 2;
  };

  return {
    ...answers,
    physicsConfidence: confFor('physics', answers.physicsConfidence),
    chemistryConfidence: confFor('chemistry', answers.chemistryConfidence),
    mathsConfidence: confFor('maths', answers.mathsConfidence),
    biologyConfidence: confFor('biology', answers.biologyConfidence),
    weekdayHours: hoursToBucket(currentHrs),
    weekendHours: hoursToBucket(currentHrs),
    restDay,
    studyDaysPerWeek: studyDays,
    currentDailyHours: currentHrs,
    targetDailyHours: Math.max(
      4,
      Math.min(11, typeof answers.targetDailyHours === 'number' ? answers.targetDailyHours : 10)
    ),
    preferredFormat: answers.preferredFormat ?? 'two-per-day',
  };
}

interface CompactV2Payload {
  v: 2;
  w?: string; // e.g. 'pb' or '' for none
  ch?: number;
  th?: number;
  sd?: StudyDaysPerWeek;
  f?: DailyFormatId;
  bs?: string;
  be?: string;
  jm1?: string;
  jm2?: string;
  ja?: string;
  iat?: string;
}

/**
 * Serializes v2 extended inputs into compact JSON string for Firestore field `p`
 * (< 160 bytes, keeping total doc well within Spark quota).
 */
export function encodeAnswersPayload(answers: RoadmapQuizAnswers): string {
  const synced = syncQuizAnswersToLegacyCode(answers);
  const weakStr = (synced.weakSubjects ?? []).map((s) => SUB_CODE_CHAR[s]).join('');
  const payload: CompactV2Payload = {
    v: 2,
    w: weakStr,
    ch: synced.currentDailyHours,
    th: synced.targetDailyHours,
    sd: synced.studyDaysPerWeek,
    f: synced.preferredFormat,
  };

  if (synced.studentStatus === 1 && isValidIsoDate(synced.boardExamStart) && isValidIsoDate(synced.boardExamEnd)) {
    payload.bs = synced.boardExamStart;
    payload.be = synced.boardExamEnd;
  }

  const ce = synced.customExamDates;
  if (ce) {
    if (isValidIsoDate(ce.jeeMainS1) && (synced.examTrack === 2 || synced.examTrack === 3)) {
      payload.jm1 = ce.jeeMainS1;
    }
    if (isValidIsoDate(ce.jeeMainS2) && (synced.examTrack === 2 || synced.examTrack === 3)) {
      payload.jm2 = ce.jeeMainS2;
    }
    if (isValidIsoDate(ce.jeeAdvDate) && synced.examTrack === 3) {
      payload.ja = ce.jeeAdvDate;
    }
    if (isValidIsoDate(ce.iatDate)) {
      payload.iat = ce.iatDate;
    }
  }

  return JSON.stringify(payload);
}

export function decodeAnswersPayload(payloadStr?: string): Partial<RoadmapQuizAnswers> | null {
  if (!payloadStr || typeof payloadStr !== 'string') return null;
  const trimmed = payloadStr.trim();
  if (!trimmed.startsWith('{')) return null;

  try {
    const parsed = JSON.parse(trimmed) as Partial<CompactV2Payload>;
    if (!parsed || typeof parsed !== 'object') return null;

    const weakSubjects: SubjectKey[] = [];
    if (typeof parsed.w === 'string') {
      for (const ch of parsed.w.toLowerCase()) {
        const sub = CHAR_TO_SUB[ch];
        if (sub && !weakSubjects.includes(sub)) {
          weakSubjects.push(sub);
        }
      }
    }

    const customExamDates: CustomExamDatesInput = {};
    if (isValidIsoDate(parsed.jm1)) customExamDates.jeeMainS1 = parsed.jm1;
    if (isValidIsoDate(parsed.jm2)) customExamDates.jeeMainS2 = parsed.jm2;
    if (isValidIsoDate(parsed.ja)) customExamDates.jeeAdvDate = parsed.ja;
    if (isValidIsoDate(parsed.iat)) customExamDates.iatDate = parsed.iat;

    return {
      weakSubjects,
      currentDailyHours:
        typeof parsed.ch === 'number' && parsed.ch >= 1 && parsed.ch <= 12 ? parsed.ch : undefined,
      targetDailyHours:
        typeof parsed.th === 'number' && parsed.th >= 4 && parsed.th <= 12 ? parsed.th : undefined,
      studyDaysPerWeek:
        parsed.sd === 5 || parsed.sd === 6 || parsed.sd === 7 ? parsed.sd : undefined,
      preferredFormat:
        parsed.f === 'two-per-day' || parsed.f === 'two-plus-recall' || parsed.f === 'all-four'
          ? parsed.f
          : undefined,
      boardExamStart: isValidIsoDate(parsed.bs) ? parsed.bs : undefined,
      boardExamEnd: isValidIsoDate(parsed.be) ? parsed.be : undefined,
      customExamDates: Object.keys(customExamDates).length > 0 ? customExamDates : undefined,
    };
  } catch {
    return null;
  }
}

export function parseAnswersCode(code: string): RoadmapQuizAnswers | null {
  if (!code || typeof code !== 'string') return null;
  const clean = code.trim();
  if (clean.length !== 13) return null;
  const digits = clean.split('').map((ch) => parseInt(ch, 10));
  if (digits.some((d) => isNaN(d))) return null;

  const [t, m, st, sub, cp, cc, cm, cb, hw, he, mk, str, rd] = digits;
  if (![1, 2, 3, 4].includes(t)) return null;
  if (![3, 4, 5].includes(m)) return null;
  if (![1, 2].includes(st)) return null;
  if (![1, 2, 3].includes(sub)) return null;
  if (![1, 2, 3].includes(cp) || ![1, 2, 3].includes(cc) || ![1, 2, 3].includes(cm) || ![1, 2, 3].includes(cb)) {
    return null;
  }
  if (![1, 2, 3, 4].includes(hw) || ![1, 2, 3, 4].includes(he)) return null;
  if (![1, 2, 3].includes(mk)) return null;
  if (![1, 2, 3, 4].includes(str)) return null;
  if (![1, 2, 3].includes(rd)) return null;

  const weakSubjects: SubjectKey[] = [];
  if (cp === 1) weakSubjects.push('physics');
  if (cc === 1) weakSubjects.push('chemistry');
  if (cm === 1) weakSubjects.push('maths');
  if (cb === 1) weakSubjects.push('biology');

  return {
    examTrack: t as ExamTrackCode,
    planLengthMonths: m as PlanLengthMonths,
    studentStatus: st as StudentStatusCode,
    subjectsStudied: sub as SubjectsStudiedCode,
    physicsConfidence: cp as ConfidenceCode,
    chemistryConfidence: cc as ConfidenceCode,
    mathsConfidence: cm as ConfidenceCode,
    biologyConfidence: cb as ConfidenceCode,
    weekdayHours: hw as StudyHoursCode,
    weekendHours: he as StudyHoursCode,
    mockExperience: mk as MockExpCode,
    biggestStruggle: str as StruggleCode,
    restDay: rd as RestDayCode,
    weakSubjects,
    currentDailyHours: HOURS_MAP[hw as StudyHoursCode],
    targetDailyHours: 10,
    studyDaysPerWeek: rd === 1 ? 7 : 6,
    preferredFormat: 'two-per-day',
  };
}

export function hydrateQuizAnswers(code: string, payloadStr?: string): RoadmapQuizAnswers {
  const base = parseAnswersCode(code) ?? {
    examTrack: 1,
    planLengthMonths: 4,
    studentStatus: 1,
    subjectsStudied: 3,
    physicsConfidence: 2,
    chemistryConfidence: 2,
    mathsConfidence: 2,
    biologyConfidence: 2,
    weekdayHours: 3,
    weekendHours: 3,
    mockExperience: 1,
    biggestStruggle: 1,
    restDay: 2,
    weakSubjects: [],
    currentDailyHours: 5,
    targetDailyHours: 10,
    studyDaysPerWeek: 6,
    preferredFormat: 'two-per-day',
  };

  const ext = decodeAnswersPayload(payloadStr);
  if (!ext) return base;

  return {
    ...base,
    ...ext,
    weakSubjects: ext.weakSubjects ?? base.weakSubjects ?? [],
    currentDailyHours: ext.currentDailyHours ?? base.currentDailyHours ?? 5,
    targetDailyHours: ext.targetDailyHours ?? base.targetDailyHours ?? 10,
    studyDaysPerWeek: ext.studyDaysPerWeek ?? base.studyDaysPerWeek ?? (base.restDay === 1 ? 7 : 6),
    preferredFormat: ext.preferredFormat ?? base.preferredFormat ?? 'two-per-day',
  };
}

export function formatAnswersToCode(answers: RoadmapQuizAnswers): string {
  const s = syncQuizAnswersToLegacyCode(answers);
  return [
    s.examTrack,
    s.planLengthMonths,
    s.studentStatus,
    s.subjectsStudied,
    s.physicsConfidence,
    s.chemistryConfidence,
    s.mathsConfidence,
    s.biologyConfidence,
    s.weekdayHours,
    s.weekendHours,
    s.mockExperience,
    s.biggestStruggle,
    s.restDay,
  ].join('');
}

function parseIsoDate(isoStr: string): { year: number; month: number; day: number } {
  const parts = isoStr.split('-').map((p) => parseInt(p, 10));
  return { year: parts[0] || 2027, month: (parts[1] || 1) - 1, day: parts[2] || 1 };
}

function formatDate(y: number, m: number, d: number): string {
  const mm = String(m + 1).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatReadableDate(isoStr: string): string {
  const { year, month, day } = parseIsoDate(isoStr);
  return `${day} ${MONTH_NAMES[month]} ${year}`;
}

export function formatReadableDateRange(startIso: string, endIso: string): string {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${MONTH_NAMES[s.month]} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${MONTH_NAMES[s.month]} – ${e.day} ${MONTH_NAMES[e.month]} ${s.year}`;
  }
  return `${formatReadableDate(startIso)} – ${formatReadableDate(endIso)}`;
}

function addDaysToIso(isoStr: string, daysToAdd: number): string {
  const { year, month, day } = parseIsoDate(isoStr);
  const utcDate = new Date(Date.UTC(year, month, day + daysToAdd));
  return formatDate(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
}

function daysDiff(startIso: string, endIso: string): number {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  const sUtc = Date.UTC(s.year, s.month, s.day);
  const eUtc = Date.UTC(e.year, e.month, e.day);
  return Math.round((eUtc - sUtc) / (1000 * 60 * 60 * 24));
}

function roundHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

export function fmtH(val: number): string {
  const r = roundHalf(val);
  return Number.isInteger(r) ? `${r}h` : `${r.toFixed(1)}h`;
}

/**
 * Reconciles exact 0.5h weekly hours across a subset of subjects to match `totalBudget` precisely.
 */
function reconcileExactHalfHours(
  weights: Record<SubjectKey, number>,
  totalBudget: number,
  fixedSubjects: Partial<Record<SubjectKey, number>> = {}
): Record<SubjectKey, number> {
  const result: Record<SubjectKey, number> = {
    physics: 0,
    chemistry: 0,
    maths: 0,
    biology: 0,
  };

  let remaining = roundHalf(totalBudget);
  const active: SubjectKey[] = [];

  for (const sub of ALL_SUBJECTS) {
    const fixed = fixedSubjects[sub];
    if (typeof fixed === 'number') {
      result[sub] = roundHalf(fixed);
      remaining = roundHalf(remaining - result[sub]);
    } else {
      active.push(sub);
    }
  }

  if (active.length === 0) return result;

  const weightSum = active.reduce((acc, sub) => acc + Math.max(0.1, weights[sub]), 0);
  for (const sub of active) {
    const share = (Math.max(0.1, weights[sub]) / weightSum) * remaining;
    result[sub] = Math.max(1, roundHalf(share));
  }

  const orderedHigh = [...active].sort((a, b) => weights[b] - weights[a]);
  const orderedLow = [...orderedHigh].reverse();

  let currentActiveSum = active.reduce((acc, sub) => acc + result[sub], 0);
  let guard = 0;
  while (Math.abs(currentActiveSum - remaining) >= 0.25 && guard < 40) {
    guard += 1;
    if (currentActiveSum < remaining) {
      const target = orderedHigh[guard % orderedHigh.length];
      result[target] = roundHalf(result[target] + 0.5);
      currentActiveSum = roundHalf(currentActiveSum + 0.5);
    } else {
      const target = orderedLow.find((s) => result[s] >= 1.5) ?? orderedLow[0];
      result[target] = roundHalf(result[target] - 0.5);
      currentActiveSum = roundHalf(currentActiveSum - 0.5);
    }
  }

  return result;
}

/**
 * Computes exact track-specific subject weekly hours summing strictly to `weeklyBudget`.
 * Guarantees:
 * - Track 1 (IAT Only): Equal 25% base across PCMB; weak subjects get visible +2h..+5h edge.
 * - Track 2 (IAT + JEE Main): Core PCM boosted; Biology steady at ~16–20% (or higher if weak).
 * - Track 3 (IAT + JEE Advanced): Biology MUST be a fixed smaller maintenance block (4–6h/wk)
 *   so Physics, Chemistry, and Maths receive deep Advanced problem-solving hours.
 * - Legacy Track 4 (IAT + NEET): PCB focused with Maths foundation block.
 */
function computeTrackSubjectAllocation(
  track: ExamTrackCode,
  weeklyBudget: number,
  studyDays: StudyDaysPerWeek,
  weakSet: Set<SubjectKey>,
  subjectsStudied: SubjectsStudiedCode
): { hours: Record<SubjectKey, number>; bioMaintenanceTarget: number } {
  const bioIsFoundation = subjectsStudied === 1;
  const mathIsFoundation = subjectsStudied === 2;

  // Base multipliers per subject before reconciliation
  const weights: Record<SubjectKey, number> = {
    physics: 10,
    chemistry: 10,
    maths: 10,
    biology: 10,
  };

  if (track === 3) {
    // IAT + JEE Advanced -> fixed Biology maintenance block (4..6h/wk)
    const baseBio = studyDays === 5 ? 4 : studyDays === 6 ? 5 : 6;
    const bioMaintenance = weakSet.has('biology') ? Math.min(6.5, baseBio + 1) : baseBio;
    const cappedBio = Math.min(bioMaintenance, roundHalf(weeklyBudget * 0.14));

    // Apply weak boosts across P, C, M
    for (const s of ['physics', 'chemistry', 'maths'] as SubjectKey[]) {
      if (weakSet.has(s)) weights[s] += 2.6;
    }
    if (mathIsFoundation) weights.maths += 0.8;

    return {
      hours: reconcileExactHalfHours(weights, weeklyBudget, { biology: cappedBio }),
      bioMaintenanceTarget: cappedBio,
    };
  }

  if (track === 2) {
    // IAT + JEE Main -> PCM stronger pre-Main, Biology steady at ~16-19%
    weights.physics = 11.2;
    weights.chemistry = 10.8;
    weights.maths = 11.2;
    weights.biology = 6.8;

    if (weakSet.has('physics')) weights.physics += 2.5;
    if (weakSet.has('chemistry')) weights.chemistry += 2.5;
    if (weakSet.has('maths')) weights.maths += 2.5;
    if (weakSet.has('biology')) weights.biology += 2.5;
    if (bioIsFoundation) weights.biology += 0.8;
    if (mathIsFoundation) weights.maths += 0.8;

    return {
      hours: reconcileExactHalfHours(weights, weeklyBudget),
      bioMaintenanceTarget: 0,
    };
  }

  if (track === 4) {
    // Legacy IAT + NEET
    weights.biology = 13.5;
    weights.physics = 10;
    weights.chemistry = 10.5;
    weights.maths = 6.0;
    for (const s of ALL_SUBJECTS) {
      if (weakSet.has(s)) weights[s] += 2.5;
    }
    return {
      hours: reconcileExactHalfHours(weights, weeklyBudget),
      bioMaintenanceTarget: 0,
    };
  }

  // Track 1 (IAT Only) -> Equal 25% base across all 4 subjects; weak boost stands out cleanly
  for (const s of ALL_SUBJECTS) {
    if (weakSet.has(s)) weights[s] += 2.8;
  }
  if (bioIsFoundation && !weakSet.has('biology')) weights.biology += 0.6;
  if (mathIsFoundation && !weakSet.has('maths')) weights.maths += 0.6;

  return {
    hours: reconcileExactHalfHours(weights, weeklyBudget),
    bioMaintenanceTarget: 0,
  };
}

/**
 * Pure Deterministic Roadmap Generator v2
 * No randomness, no AI calls, deterministic output for identical inputs.
 */
export function generateRoadmap(
  version: number,
  answersCode: string,
  startDateIso: string,
  customConfig?: RoadmapFeatureConfig,
  payloadExtension?: string,
  referenceId?: string
): RoadmapOutputModel {
  const config = customConfig ?? DEFAULT_ROADMAP_FEATURE_CONFIG;
  const seasonLabel = (config.seasonLabel || '2027').trim() || '2027';
  const resolvedRefId =
    referenceId && referenceId.trim().length > 0 ? referenceId.trim() : answersCode;
  const answers = hydrateQuizAnswers(answersCode, payloadExtension);
  const weakSet = new Set<SubjectKey>(answers.weakSubjects ?? []);

  // Resolve confirmed exam dates (student custom override > admin config)
  const ce = answers.customExamDates;
  const hasCustomIat = Boolean(isValidIsoDate(ce?.iatDate));
  const hasCustomJeeS1 = Boolean(isValidIsoDate(ce?.jeeMainS1));
  const hasCustomJeeS2 = Boolean(isValidIsoDate(ce?.jeeMainS2));
  const hasCustomJeeAdv = Boolean(isValidIsoDate(ce?.jeeAdvDate));

  const iatDate = (hasCustomIat ? ce?.iatDate : config.examDates.iatDate) || `${seasonLabel}-06-06`;
  const jeeMainS1Start = (hasCustomJeeS1 ? ce?.jeeMainS1 : config.examDates.jeeMainS1Start) || `${seasonLabel}-01-20`;
  const jeeMainS1End = hasCustomJeeS1 && ce?.jeeMainS1 ? ce.jeeMainS1 : (config.examDates.jeeMainS1End || `${seasonLabel}-01-28`);
  const jeeMainS2Start = (hasCustomJeeS2 ? ce?.jeeMainS2 : config.examDates.jeeMainS2Start) || `${seasonLabel}-04-02`;
  const jeeMainS2End = hasCustomJeeS2 && ce?.jeeMainS2 ? ce.jeeMainS2 : (config.examDates.jeeMainS2End || `${seasonLabel}-04-07`);
  const jeeAdvDate = (hasCustomJeeAdv ? ce?.jeeAdvDate : config.examDates.jeeAdvDate) || `${seasonLabel}-05-23`;
  const neetDate = config.examDates.neetDate || `${seasonLabel}-05-02`;

  // Study Time & Days Parameters
  const currentDailyHours = roundHalf(
    Math.max(1.5, Math.min(10, answers.currentDailyHours ?? HOURS_MAP[answers.weekdayHours]))
  );
  const targetDailyHours = roundHalf(
    Math.max(4, Math.min(11, answers.targetDailyHours ?? 10))
  );
  const studyDaysPerWeek: StudyDaysPerWeek =
    answers.studyDaysPerWeek === 5 || answers.studyDaysPerWeek === 6 || answers.studyDaysPerWeek === 7
      ? answers.studyDaysPerWeek
      : answers.restDay === 1
        ? 7
        : 6;

  const preferredFormat: DailyFormatId = answers.preferredFormat ?? 'two-per-day';
  const preferredFormatLabel = FORMAT_LABELS[preferredFormat];

  const currentWeeklyHours = roundHalf(currentDailyHours * studyDaysPerWeek);
  const targetWeeklyHours = roundHalf(targetDailyHours * studyDaysPerWeek);

  // Track Metadata
  let trackTitle = `IAT ${seasonLabel} (IAT Only)`;
  let trackBadgeLabel = 'IAT ONLY';
  if (answers.examTrack === 2) {
    trackTitle = `IAT ${seasonLabel} + JEE Main`;
    trackBadgeLabel = 'IAT + JEE MAIN';
  } else if (answers.examTrack === 3) {
    trackTitle = `IAT ${seasonLabel} + JEE Advanced`;
    trackBadgeLabel = 'IAT + JEE ADV';
  } else if (answers.examTrack === 4) {
    trackTitle = `IAT ${seasonLabel} + NEET UG (Legacy)`;
    trackBadgeLabel = 'IAT + NEET';
  }

  // Timeline Horizon & Compression
  const nominalDays = answers.planLengthMonths * 30;
  const daysUntilIat = Math.max(14, daysDiff(startDateIso, iatDate));
  let isCompressed = false;
  let compressionNote: string | undefined;

  let effectiveDays = nominalDays;
  let planEndDate = addDaysToIso(startDateIso, nominalDays);

  if (daysUntilIat < nominalDays) {
    isCompressed = true;
    effectiveDays = daysUntilIat;
    planEndDate = iatDate;
    const cutWeeks = Math.max(1, Math.round((nominalDays - daysUntilIat) / 7));
    compressionNote = `Timeline trimmed by ${cutWeeks} week${cutWeeks > 1 ? 's' : ''} to align cleanly with IAT exam date (${formatReadableDate(iatDate)}). Lower-yield extras are deferred so core chapters and mocks finish ahead of exam day.`;
  }

  const totalWeeks = Math.max(4, Math.min(22, Math.round(effectiveDays / 7)));

  const crowdedWarning =
    answers.examTrack === 3
      ? 'JEE Main, JEE Advanced, and IAT cluster tightly in the final stretch. Guard your weekly rest slot to prevent burnout.'
      : undefined;

  // Board Exam Window & Automatic Ramp Plateau (student custom dates override Admin default boards)
  const hasCustomBoardWindow =
    answers.studentStatus === 1 &&
    isValidIsoDate(answers.boardExamStart) &&
    isValidIsoDate(answers.boardExamEnd) &&
    daysDiff(answers.boardExamStart, answers.boardExamEnd) >= 0;

  const hasAdminDefaultBoardWindow =
    answers.studentStatus === 1 &&
    isValidIsoDate(config.examDates.defaultBoardStart) &&
    isValidIsoDate(config.examDates.defaultBoardEnd) &&
    daysDiff(config.examDates.defaultBoardStart!, config.examDates.defaultBoardEnd!) >= 0;

  const boardStart = hasCustomBoardWindow
    ? answers.boardExamStart!
    : hasAdminDefaultBoardWindow
      ? config.examDates.defaultBoardStart!
      : undefined;
  const boardEnd = hasCustomBoardWindow
    ? answers.boardExamEnd!
    : hasAdminDefaultBoardWindow
      ? config.examDates.defaultBoardEnd!
      : undefined;
  const boardWindowLabel =
    boardStart && boardEnd ? formatReadableDateRange(boardStart, boardEnd) : undefined;

  const weekOverlapsBoard = (weekNum: number): boolean => {
    if (!boardStart || !boardEnd) return false;
    const wStart = addDaysToIso(startDateIso, (weekNum - 1) * 7);
    const wEnd = addDaysToIso(wStart, 6);
    return daysDiff(wStart, boardEnd) >= 0 && daysDiff(boardStart, wEnd) >= 0;
  };

  // Build week-by-week Ramp Steps (+1h/wk up to targetDailyHours; single -1h trim on entering Board Window, held flat across boards, resuming +1h/wk after)
  const rampSteps: RampStepPoint[] = [];
  let runningDaily = currentDailyHours;
  let boardWeeksCount = 0;
  let inBoardSegment = false;
  let boardHeldDaily: number | null = null;

  for (let w = 1; w <= totalWeeks; w++) {
    const wStart = addDaysToIso(startDateIso, (w - 1) * 7);
    const inBoards = weekOverlapsBoard(w);
    if (inBoards) {
      boardWeeksCount += 1;
      if (!inBoardSegment) {
        const trimmedHrs =
          runningDaily <= 4
            ? runningDaily
            : Math.max(4, roundHalf(runningDaily - 1));
        boardHeldDaily = trimmedHrs;
        runningDaily = trimmedHrs;
        inBoardSegment = true;
      }
      const heldHrs = boardHeldDaily ?? runningDaily;
      rampSteps.push({
        weekNumber: w,
        dateLabel: formatReadableDate(wStart),
        hoursPerDay: heldHrs,
        isBoardPlateau: true,
        note: 'Board Trim (-1h once, held across boards; +1h/wk resumes after)',
      });
    } else {
      inBoardSegment = false;
      boardHeldDaily = null;
      if (w > 1 && runningDaily < targetDailyHours) {
        runningDaily = Math.min(targetDailyHours, roundHalf(runningDaily + 1));
      }
      rampSteps.push({
        weekNumber: w,
        dateLabel: formatReadableDate(wStart),
        hoursPerDay: runningDaily,
        isBoardPlateau: false,
        note:
          runningDaily >= targetDailyHours
            ? `At ${fmtH(targetDailyHours)}/day peak`
            : `Step-up to ${fmtH(runningDaily)}/day`,
      });
    }
  }

  // Subject Allocations (Exact Reconciliation)
  const targetResult = computeTrackSubjectAllocation(
    answers.examTrack,
    targetWeeklyHours,
    studyDaysPerWeek,
    weakSet,
    answers.subjectsStudied
  );
  const currentResult = computeTrackSubjectAllocation(
    answers.examTrack,
    currentWeeklyHours,
    studyDaysPerWeek,
    weakSet,
    answers.subjectsStudied
  );

  const subLabels: Record<SubjectKey, string> = {
    physics: 'Physics',
    chemistry: 'Chemistry',
    maths: 'Mathematics',
    biology: 'Biology',
  };

  const bioIsFoundation = answers.subjectsStudied === 1;
  const mathIsFoundation = answers.subjectsStudied === 2;

  // Tailored, non-repetitive subject focus guidance
  const buildTailoredSubjectNote = (sub: SubjectKey, weeklyHrs: number, isMaintenance: boolean): string => {
    const isWeak = weakSet.has(sub);
    if (sub === 'biology' && isMaintenance) {
      return `Fixed ${fmtH(weeklyHrs)}/wk NCERT maintenance block (Cells, Physiology, Genetics) while PCM carries JEE Advanced load; shifts upward after Advanced.`;
    }
    if (sub === 'biology' && answers.examTrack === 2) {
      return isWeak
        ? `Weak-marked Bio gets ${fmtH(weeklyHrs)}/wk with Class 11 NCERT Diversity & Cell fundamentals; expands further post-JEE Main.`
        : `Steady ${fmtH(weeklyHrs)}/wk high-yield NCERT Biology block so you retain IAT score equity alongside JEE Main.`;
    }
    if (sub === 'biology' && answers.examTrack === 1) {
      return isWeak
        ? `Prioritized at ${fmtH(weeklyHrs)}/wk: build line-by-line NCERT diagrams, Genetics & Human Physiology without shortcuts.`
        : `Equal 1:1 IAT core (${fmtH(weeklyHrs)}/wk): conceptual physiology, experimental reasoning & ecology statements.`;
    }
    if (sub === 'maths' && mathIsFoundation) {
      return `PCB bridge plan (${fmtH(weeklyHrs)}/wk): secure high-yield IAT scoring chapters first (Sets, Matrices, Vectors, Statistics).`;
    }
    if (sub === 'physics') {
      if (isWeak) {
        return `Priority boost (${fmtH(weeklyHrs)}/wk): drill Mechanics & Electrostatics solved NCERT/DC examples before mixed sets.`;
      }
      return answers.examTrack === 3
        ? `Deep Advanced block (${fmtH(weeklyHrs)}/wk): Rotational collisions, RC transients & multi-concept derivation problems.`
        : `Concept-first block (${fmtH(weeklyHrs)}/wk): visual FBD analysis, wave optics & conceptual IAT reasoning.`;
    }
    if (sub === 'chemistry') {
      if (isWeak) {
        return `Priority boost (${fmtH(weeklyHrs)}/wk): lock Equilibrium thermodynamics numericals & daily GOC mechanism flowcharts.`;
      }
      return `Balanced Physical + Organic + NCERT Inorganic split (${fmtH(weeklyHrs)}/wk) with reagent flashcards.`;
    }
    if (sub === 'maths') {
      if (isWeak) {
        return `Priority boost (${fmtH(weeklyHrs)}/wk): step-by-step Calculus, Quadratics & Coordinate Geometry worked examples.`;
      }
      return answers.examTrack === 1
        ? `IAT analytical Maths (${fmtH(weeklyHrs)}/wk): Functions, Calculus reasoning, 3D lines/planes & Probability.`
        : `Core problem depth (${fmtH(weeklyHrs)}/wk): Multi-concept Calculus, Conics & Vectors problem blocks.`;
    }
    return `Structured NCERT + PYQ practice block (${fmtH(weeklyHrs)}/wk).`;
  };

  const orderedSubjects: SubjectKey[] =
    answers.examTrack === 4
      ? ['biology', 'physics', 'chemistry', 'maths']
      : ['physics', 'chemistry', 'maths', 'biology'];

  const nonWeakCount = orderedSubjects.filter((s) => !weakSet.has(s)).length;

  const hourSplits: SubjectHourSplit[] = orderedSubjects.map((sub) => {
    const targetHrs = targetResult.hours[sub];
    const currentHrs = currentResult.hours[sub];
    const isWeak = weakSet.has(sub);
    const isMaintenance = answers.examTrack === 3 && sub === 'biology';

    const twoSubAppearances = isMaintenance ? 2 : studyDaysPerWeek / 2;
    const twoSubDaily = roundHalf(targetHrs / twoSubAppearances);
    const allFourDaily = roundHalf(targetHrs / studyDaysPerWeek);

    let dailyFormatHoursLabel = `${fmtH(twoSubDaily)} × ${isMaintenance ? 2 : roundHalf(twoSubAppearances)}d/wk`;
    if (preferredFormat === 'two-plus-recall') {
      dailyFormatHoursLabel = isMaintenance
        ? `${fmtH(targetHrs)}/wk (recall slots)`
        : `${fmtH(roundHalf(targetHrs / (studyDaysPerWeek / 2)))} main + recall`;
    } else if (preferredFormat === 'all-four') {
      dailyFormatHoursLabel = `${fmtH(allFourDaily)} / day`;
    }

    const priorityTag: SubjectHourSplit['priorityTag'] = isMaintenance
      ? 'Maintenance'
      : isWeak
        ? 'Weak Priority'
        : (sub === 'biology' && bioIsFoundation) || (sub === 'maths' && mathIsFoundation)
          ? 'Foundation'
          : 'Balanced';

    const comfortPlainLabel = isMaintenance
      ? 'Fixed Bio Maintenance'
      : isWeak
        ? 'Weak Priority (+Edge)'
        : nonWeakCount === 4
          ? 'Fairly Even'
          : 'Steady Core';

    return {
      subject: sub,
      label: subLabels[sub],
      isWeakSelected: isWeak,
      priorityTag,
      confidenceLabel: isWeak ? 'Weak' : 'Moderate',
      comfortPlainLabel,
      targetWeeklyHours: targetHrs,
      currentWeeklyHours: currentHrs,
      dailyFormatHoursLabel,
      dailyTwoSubjectHours: `${fmtH(twoSubDaily)} / session`,
      dailyAllFourHours: `${fmtH(allFourDaily)} / day`,
      hoursPhase1: targetHrs,
      note: buildTailoredSubjectNote(sub, targetHrs, isMaintenance),
      isMaintenanceBlock: isMaintenance,
      isIatOnly:
        (sub === 'biology' && (answers.examTrack === 2 || answers.examTrack === 3)) ||
        (sub === 'maths' && answers.examTrack === 4),
    };
  });

  // Exact reconciled breakdown string for Why This Plan so prose == table 100%
  const breakdownPhrase = hourSplits
    .map((h) => `${h.label} ${fmtH(h.targetWeeklyHours)}`)
    .join(', ');

  const weakNames = orderedSubjects.filter((s) => weakSet.has(s)).map((s) => subLabels[s]);
  const weakClause =
    weakNames.length > 0
      ? `Weak-subject priority is applied directly in the table above for ${weakNames.join(' & ')}.`
      : 'No single weak subject was flagged, so hours follow a steady track balance.';

  const trackStrategyClause =
    answers.examTrack === 3
      ? `Because you selected ${trackTitle}, Biology is scoped as a compact ${fmtH(targetResult.hours.biology)}/wk maintenance block so Physics, Chemistry, and Maths sustain Advanced depth.`
      : answers.examTrack === 1
        ? `Because you selected ${trackTitle}, all JEE-specific speed/cutoff tactics are removed and Biology retains full equal IAT weight (${fmtH(targetResult.hours.biology)}/wk) all the way to exam day.`
        : `Your ${trackTitle} track prioritizes JEE Main PCM readiness while preserving ${fmtH(targetResult.hours.biology)}/wk of steady Biology coverage.`;

  const struggleFocus: Record<StruggleCode, string> = {
    1: 'conceptual clarity with worked NCERT examples before timed drills',
    2: 'strict block timers to close speed gaps cleanly',
    3: 'error-log audits to cut negative marks',
    4: 'fixed start/stop blocks to sustain daily consistency',
  };

  const whyThisPlan = `Your ${fmtH(targetWeeklyHours)}/week target (${fmtH(targetDailyHours)}/day × ${studyDaysPerWeek} days) reconciles exactly across your subjects: ${breakdownPhrase} (= ${fmtH(targetWeeklyHours)}/wk). ${trackStrategyClause} ${weakClause} Daily blocks emphasize ${struggleFocus[answers.biggestStruggle]}.`;

  // Practice Style Note (strictly drop JEE speed/MCQ language for Track 1)
  let practiceStyleNote =
    `IAT ${seasonLabel} tests multi-step conceptual reasoning equally across Physics, Chemistry, Mathematics, and Biology (15 questions / 60 marks per subject). Focus on deep conceptual derivation rather than rote MCQ tricks.`;
  if (answers.examTrack === 2) {
    practiceStyleNote =
      'JEE Main emphasizes rapid formula application across PCM, whereas IAT weights all 4 subjects equally with deeper experimental and analytical reasoning.';
  } else if (answers.examTrack === 3) {
    practiceStyleNote =
      'JEE Advanced demands multi-concept depth (using the on-screen basic calculator), JEE Main tests accuracy under pressure, and IAT brings all 4 subjects back to equal 25% parity post-Advanced.';
  }

  // Timeline Phases & Proportional Visual Milestones
  const timelinePhases: PhaseTimelineItem[] = [];
  if (answers.examTrack === 1) {
    const p1End = addDaysToIso(startDateIso, Math.max(5, Math.round(effectiveDays * 0.32)));
    const p2End = addDaysToIso(p1End, Math.max(5, Math.round(effectiveDays * 0.36)));
    const p3End = addDaysToIso(p2End, Math.max(4, Math.round(effectiveDays * 0.17)));
    timelinePhases.push(
      {
        phaseNumber: 1,
        title: 'Concept Repair & Core Build',
        startDate: startDateIso,
        endDate: p1End,
        focusText: 'Strengthen weak-flagged chapters, complete Class 11 foundations & build formula notebooks.',
      },
      {
        phaseNumber: 2,
        title: 'Full 4-Subject Coverage',
        startDate: addDaysToIso(p1End, 1),
        endDate: p2End,
        focusText: 'Finish Class 12 chapters, diagram reasoning & equal 4-subject conceptual problem sets.',
      },
      {
        phaseNumber: 3,
        title: 'Sectional Sets & Past IAT Papers',
        startDate: addDaysToIso(p2End, 1),
        endDate: p3End,
        focusText: 'Solve authentic IAT previous-year questions and audit conceptual weak spots.',
      },
      {
        phaseNumber: 4,
        title: 'Full 60-Q Mocks & Calm Revision',
        startDate: addDaysToIso(p3End, 1),
        endDate: planEndDate,
        focusText: 'Take full 3-hour 4-subject IAT simulations twice weekly with deep mistake reviews.',
        examMarker: `IAT (${formatReadableDate(iatDate)})`,
      }
    );
  } else if (answers.examTrack === 2 || answers.examTrack === 3) {
    const jeeMainEndEffective = daysDiff(startDateIso, jeeMainS2Start) > 7 ? jeeMainS2Start : jeeMainS1End;
    timelinePhases.push({
      phaseNumber: 1,
      title: 'Core PCM Build + Bio Maintenance',
      startDate: startDateIso,
      endDate: addDaysToIso(jeeMainEndEffective, -1),
      focusText: `Build full Physics, Chemistry, Maths proficiency while maintaining ${fmtH(targetResult.hours.biology)}/wk Biology continuity.`,
    });
    if (answers.examTrack === 3) {
      timelinePhases.push(
        {
          phaseNumber: 2,
          title: 'JEE Main → JEE Advanced Depth',
          startDate: jeeMainEndEffective,
          endDate: jeeAdvDate,
          focusText: 'High-depth PCM problem solving through JEE Advanced while holding Biology maintenance steady.',
          examMarker: `JEE Adv (${formatReadableDate(jeeAdvDate)})`,
        },
        {
          phaseNumber: 3,
          title: 'Post-Advanced IAT Bio & Mock Pivot',
          startDate: addDaysToIso(jeeAdvDate, 1),
          endDate: planEndDate,
          focusText: 'Scale NCERT Biology daily and run full 60-question 4-subject IAT simulations.',
          examMarker: `IAT (${formatReadableDate(iatDate)})`,
        }
      );
    } else {
      const mockStart = addDaysToIso(planEndDate, -Math.max(14, Math.round(effectiveDays * 0.2)));
      timelinePhases.push(
        {
          phaseNumber: 2,
          title: 'JEE Main S2 & Bio Ramp-Up',
          startDate: jeeMainEndEffective,
          endDate: addDaysToIso(mockStart, -1),
          focusText: 'Complete JEE Main Session 2, expand Biology NCERT mastery, and add IAT 3D/LPP Math topics.',
          examMarker: `JEE Main S2 (${formatReadableDateRange(jeeMainS2Start, jeeMainS2End)})`,
        },
        {
          phaseNumber: 3,
          title: 'IAT 4-Subject Full Mock Sprint',
          startDate: mockStart,
          endDate: planEndDate,
          focusText: 'Full 180-minute 4-subject IAT tests, diagram audits & final high-yield revision.',
          examMarker: `IAT (${formatReadableDate(iatDate)})`,
        }
      );
    }
  } else {
    timelinePhases.push(
      {
        phaseNumber: 1,
        title: 'NEET & Core Science Build',
        startDate: startDateIso,
        endDate: addDaysToIso(neetDate, -1),
        focusText: 'Deep PCB NCERT mastery while retaining core Maths formulas weekly.',
      },
      {
        phaseNumber: 2,
        title: 'IAT Maths Pivot & Mocks',
        startDate: neetDate,
        endDate: planEndDate,
        focusText: 'Add Sets, Matrices, Vectors & full 4-subject IAT simulations.',
        examMarker: `IAT (${formatReadableDate(iatDate)})`,
      }
    );
  }

  // Visual Timeline Milestone Pins (0..100%) with non-overlapping marker keys
  const spanTotalDays = Math.max(14, daysDiff(startDateIso, planEndDate));
  const pct = (iso: string) => {
    const raw = (daysDiff(startDateIso, iso) / spanTotalDays) * 100;
    return Math.max(0, Math.min(100, Math.round(raw * 10) / 10));
  };

  const configuredSprintDays =
    typeof config.examDates.mockSprintDays === 'number' && !Number.isNaN(config.examDates.mockSprintDays)
      ? Math.max(7, Math.min(45, Math.round(config.examDates.mockSprintDays)))
      : 21;
  const effectiveSprintDays = Math.min(configuredSprintDays, Math.max(7, spanTotalDays - 3));
  const mockPhaseStartIso = addDaysToIso(planEndDate, -effectiveSprintDays);

  const rawMilestones: Omit<TimelineMilestonePin, 'markerKey'>[] = [
    {
      id: 'start',
      label: 'Plan Start',
      dateText: formatReadableDate(startDateIso),
      dateIso: startDateIso,
      percentStart: 0,
      kind: 'start',
      isCustom: false,
    },
  ];

  if (boardStart && boardEnd && daysDiff(startDateIso, boardEnd) >= 0 && daysDiff(boardStart, planEndDate) >= 0) {
    rawMilestones.push({
      id: 'board',
      label: 'Board Exam Window',
      dateText: formatReadableDateRange(boardStart, boardEnd),
      dateIso: boardStart,
      endDateIso: boardEnd,
      percentStart: pct(boardStart),
      percentEnd: Math.max(pct(boardStart) + 4, pct(boardEnd)),
      kind: 'board',
      isCustom: hasCustomBoardWindow,
    });
  }

  if ((answers.examTrack === 2 || answers.examTrack === 3) && daysDiff(startDateIso, jeeMainS1End) >= -7) {
    rawMilestones.push({
      id: 'jm1',
      label: `JEE Main ${seasonLabel} S1`,
      dateText: hasCustomJeeS1 ? formatReadableDate(jeeMainS1Start) : formatReadableDateRange(jeeMainS1Start, jeeMainS1End),
      dateIso: jeeMainS1Start,
      percentStart: pct(jeeMainS1Start),
      kind: 'jee_main',
      isCustom: hasCustomJeeS1,
    });
  }
  if ((answers.examTrack === 2 || answers.examTrack === 3) && daysDiff(startDateIso, jeeMainS2End) >= 0) {
    rawMilestones.push({
      id: 'jm2',
      label: `JEE Main ${seasonLabel} S2`,
      dateText: hasCustomJeeS2 ? formatReadableDate(jeeMainS2Start) : formatReadableDateRange(jeeMainS2Start, jeeMainS2End),
      dateIso: jeeMainS2Start,
      percentStart: pct(jeeMainS2Start),
      kind: 'jee_main',
      isCustom: hasCustomJeeS2,
    });
  }
  if (answers.examTrack === 3 && daysDiff(startDateIso, jeeAdvDate) >= 0) {
    rawMilestones.push({
      id: 'jadv',
      label: `JEE Advanced ${seasonLabel}`,
      dateText: formatReadableDate(jeeAdvDate),
      dateIso: jeeAdvDate,
      percentStart: pct(jeeAdvDate),
      kind: 'jee_adv',
      isCustom: hasCustomJeeAdv,
    });
  }

  rawMilestones.push({
    id: 'mocks',
    label: `IAT Mock Sprint (${effectiveSprintDays}d)`,
    dateText: formatReadableDateRange(mockPhaseStartIso, planEndDate),
    dateIso: mockPhaseStartIso,
    endDateIso: planEndDate,
    percentStart: pct(mockPhaseStartIso),
    percentEnd: 100,
    kind: 'mock_phase',
    isCustom: false,
  });

  rawMilestones.push({
    id: 'iat',
    label: `IAT ${seasonLabel} Exam`,
    dateText: formatReadableDate(iatDate),
    dateIso: iatDate,
    percentStart: 100,
    kind: 'iat',
    isCustom: hasCustomIat,
  });

  let pointIndex = 0;
  let bandIndex = 0;
  const bandLetters = ['A', 'B', 'C'];
  const timelineMilestones: TimelineMilestonePin[] = rawMilestones.map((m) => {
    if (m.kind === 'board' || m.kind === 'mock_phase') {
      const letter = bandLetters[bandIndex] ?? String(bandIndex + 1);
      bandIndex += 1;
      return { ...m, markerKey: letter };
    }
    pointIndex += 1;
    return { ...m, markerKey: String(pointIndex) };
  });

  const keyDatesSummary: { label: string; dateText: string; isCustom?: boolean }[] = [];
  if (boardWindowLabel) {
    keyDatesSummary.push({ label: 'Boards', dateText: boardWindowLabel, isCustom: hasCustomBoardWindow });
  }
  if (answers.examTrack === 2 || answers.examTrack === 3) {
    keyDatesSummary.push({
      label: 'JEE Main S2',
      dateText: hasCustomJeeS2 ? formatReadableDate(jeeMainS2Start) : formatReadableDateRange(jeeMainS2Start, jeeMainS2End),
      isCustom: hasCustomJeeS2,
    });
  }
  if (answers.examTrack === 3) {
    keyDatesSummary.push({
      label: 'JEE Adv',
      dateText: formatReadableDate(jeeAdvDate),
      isCustom: hasCustomJeeAdv,
    });
  }
  keyDatesSummary.push({
    label: `IAT ${seasonLabel}`,
    dateText: formatReadableDate(iatDate),
    isCustom: hasCustomIat,
  });

  // Format Options (highlighting student's actual selected format!)
  const formatOptions: DailyFormatOption[] = [
    {
      id: 'two-per-day',
      title: 'Format 1: 2 Subjects Per Day (Alternating Pairs)',
      badge: preferredFormat === 'two-per-day' ? 'Selected' : 'Recommended',
      isChosen: preferredFormat === 'two-per-day',
      dailySplitExample: `At ${fmtH(targetDailyHours)}/day: ~${fmtH(roundHalf(targetDailyHours / 2))} Subject A + ~${fmtH(roundHalf(targetDailyHours / 2))} Subject B`,
      summary: `Deep focus on 2 subjects per day rotating across ${studyDaysPerWeek} study days.`,
      bestFor: 'Ideal for completing whole chapters and 30–40 questions without context switching.',
    },
    {
      id: 'two-plus-recall',
      title: 'Format 2: 2 Main Subjects + 1 Quick Recall Block',
      badge: preferredFormat === 'two-plus-recall' ? 'Selected' : 'Alternative',
      isChosen: preferredFormat === 'two-plus-recall',
      dailySplitExample: `At ${fmtH(targetDailyHours)}/day: ~${fmtH(roundHalf((targetDailyHours - 1) / 2))} + ~${fmtH(roundHalf((targetDailyHours - 1) / 2))} + 1h Recall`,
      summary: 'Two long conceptual blocks paired with a fixed 45–60 min NCERT/formula recall finale.',
      bestFor: 'Ideal for keeping Biology or Organic chemistry fresh daily.',
    },
    {
      id: 'all-four',
      title: 'Format 3: All 4 Subjects Every Day',
      badge: preferredFormat === 'all-four' ? 'Selected' : 'Less Recommended',
      isChosen: preferredFormat === 'all-four',
      dailySplitExample:
        answers.examTrack === 3
          ? `At ${fmtH(targetDailyHours)}/day: ~${fmtH(roundHalf((targetDailyHours - 1) / 3))} each PCM + 1h Bio`
          : `At ${fmtH(targetDailyHours)}/day: ~${fmtH(roundHalf(targetDailyHours / 4))} per subject`,
      summary: 'Touch every subject every active day in shorter focused sprints.',
      bestFor: 'Useful only if you strongly prefer daily variety over multi-hour blocks.',
    },
  ];

  // Study-Hour Ramp Guidance (Single authoritative source—zero prose duplication!)
  const restDayLabel =
    studyDaysPerWeek === 7
      ? 'None (7 study days)'
      : studyDaysPerWeek === 5
        ? 'Saturday & Sunday Buffer'
        : answers.restDay === 3
          ? 'Saturday'
          : 'Sunday';

  const gapHours = Math.max(0, roundHalf(targetDailyHours - currentDailyHours));
  const targetHitStep = rampSteps.find((pt) => !pt.isBoardPlateau && pt.hoursPerDay >= targetDailyHours);
  const weeksToTarget = targetHitStep
    ? targetHitStep.weekNumber
    : Math.max(1, Math.ceil(gapHours)) + boardWeeksCount;

  const targetSummaryTag =
    targetDailyHours === 11 ? '11h (Intensive)' : fmtH(targetDailyHours);

  const headline =
    gapHours > 0
      ? `Study-Hour Progression: ${fmtH(currentDailyHours)}/day → ${targetSummaryTag}/day (+1h/wk)`
      : `Target Pace Achieved: Maintain ${targetSummaryTag}/day (${fmtH(targetWeeklyHours)}/wk)`;

  const boardPlateauSummary =
    boardWeeksCount > 0 && boardWindowLabel
      ? `Board Exam Pacing (${boardWindowLabel}): Applies a single -1h/day trim (min 4h) upon entering boards and holds steady across those ${boardWeeksCount} week${boardWeeksCount > 1 ? 's' : ''}, then resumes +1h/wk afterward. Pacing Note: 8–9h+/day alongside active board exams is heavy—treat this as a ceiling, not a minimum floor, and scale down further on exam days or when fatigued.`
      : undefined;

  const suggestionSummary =
    gapHours > 0
      ? `Stepping up gradually by +1 hr/week keeps retention high without burnout across ${studyDaysPerWeek} days/week. Weeks 1–2 below show your live transition using ${preferredFormatLabel}.`
      : `You already meet your ${targetSummaryTag}/day goal across ${studyDaysPerWeek} days/week. ${studyDaysPerWeek < 7 ? `Keep your ${restDayLabel} buffer protected.` : 'Keep Sunday lighter for recovery and mock audits.'}`;

  const weeklyStepPath = rampSteps
    .slice(0, 7)
    .map((pt) => `W${pt.weekNumber}:${fmtH(pt.hoursPerDay)}${pt.isBoardPlateau ? '(Board)' : ''}`)
    .join(' → ');

  const studyHourRamp: StudyHourRampGuidance = {
    recommendedBenchmarkLabel: `${targetSummaryTag}/day (${fmtH(targetWeeklyHours)}/wk)`,
    currentDailyHours,
    targetDailyHours,
    currentWeekdayHours: currentDailyHours,
    currentWeekendHours: currentDailyHours,
    weekdayGapHours: gapHours,
    weekendGapHours: gapHours,
    weeksToTarget,
    hasBoardPlateau: boardWeeksCount > 0,
    boardPlateauSummary,
    headline,
    suggestionSummary,
    weeklyStepPath,
    rampSteps,
    autonomyNote:
      'Advised upper ceiling—adjust daily load around school/coaching classes, sleep, and exam fatigue.',
  };

  // Daily Suggested Blocks reflecting student's CHOSEN daily format
  const sortedByHours = [...hourSplits].sort((a, b) => b.targetWeeklyHours - a.targetWeeklyHours);
  const w1BlockHrs = Math.min(11, currentDailyHours);
  const weekdayBlocks =
    preferredFormat === 'all-four'
      ? orderedSubjects.map((sub, i) => ({
          blockLabel: `Slot ${i + 1}: ${subLabels[sub]}`,
          durationLabel: fmtH(Math.max(0.5, roundHalf(currentResult.hours[sub] / studyDaysPerWeek))),
          focusArea: `${hourSplits.find((h) => h.subject === sub)?.note ?? 'Concept + practice set'}`,
        }))
      : preferredFormat === 'two-plus-recall'
        ? [
            {
              blockLabel: 'Block 1 (Primary Deep Theory + Problems)',
              durationLabel: fmtH(Math.max(1, roundHalf((w1BlockHrs - 1) * 0.5))),
              focusArea: `${sortedByHours[0].label}: concept mastery + 15–20 worked examples.`,
            },
            {
              blockLabel: 'Block 2 (Secondary Practice + Error Audit)',
              durationLabel: fmtH(Math.max(1, roundHalf(w1BlockHrs - 1 - roundHalf((w1BlockHrs - 1) * 0.5)))),
              focusArea: `${sortedByHours[1].label}: timed problem set + mistake log check.`,
            },
            {
              blockLabel: 'Block 3 (Daily Quick Recall Slot)',
              durationLabel: w1BlockHrs >= 3 ? '1h' : '0.5h',
              focusArea:
                answers.examTrack === 3
                  ? 'Daily Biology NCERT flashcards or Inorganic reactions review.'
                  : 'Daily Biology NCERT reading, Inorganic trends, or formula sheet drill.',
            },
          ]
        : [
            {
              blockLabel: 'Session 1 (Deep Concept + Worked Examples)',
              durationLabel: fmtH(Math.max(0.5, roundHalf(w1BlockHrs * 0.55))),
              focusArea: `${sortedByHours[0].label} or Pair A: core theory + 15–20 solved examples.`,
            },
            {
              blockLabel: 'Session 2 (2nd Subject Practice + Error Audit)',
              durationLabel: fmtH(Math.max(0.5, roundHalf(w1BlockHrs - roundHalf(w1BlockHrs * 0.55)))),
              focusArea: `${sortedByHours[1].label} or Pair B: timed practice + 15-min error review.`,
            },
          ];

  const dailySuggested = {
    weekdayTitle: `Chosen Format Execution: ${preferredFormatLabel} (Starts ${fmtH(w1BlockHrs)}/day → ${fmtH(targetDailyHours)}/day)`,
    weekdayBlocks,
    weekendTitle: `Weekend Testing & Synthesis`,
    weekendSummary:
      answers.mockExperience === 1
        ? 'Include one 45-min chapter quiz on your final study day of the week to lock formulas.'
        : 'Reserve 1.5–3h on your weekend study day for a timed sectional/full mock + mistake review.',
    restDayRule:
      studyDaysPerWeek === 7
        ? '7-day study rhythm selected: keep Sunday lighter on new syllabus—focus on revision and mock analysis.'
        : `${restDayLabel} is protected as recovery buffer (optional max 1h light catch-up only if needed).`,
  };

  // Profile Summary Line (concise single line for metadata compatibility)
  const statusText = answers.studentStatus === 1 ? 'Class 12' : 'Dropper';
  const streamText = answers.subjectsStudied === 1 ? 'PCM' : answers.subjectsStudied === 2 ? 'PCB' : 'PCMB';
  const youSummaryLine = `${trackTitle} · ${answers.planLengthMonths} Mo (${totalWeeks} Wks) · ${statusText} (${streamText}) · ${fmtH(currentDailyHours)} → ${fmtH(targetDailyHours)}/day · ${studyDaysPerWeek}d/wk · ${preferredFormatLabel}`;

  // =====================================================================
  // TIER 1: FORMAT-DRIVEN WEEK 1 & WEEK 2 DETAILED DAILY EXECUTION TABLES
  // =====================================================================
  const shortSub: Record<SubjectKey, string> = {
    physics: 'Physics',
    chemistry: 'Chemistry',
    maths: 'Maths',
    biology: 'Biology',
  };

  const getWeekDayPlan = (weekNum: 1 | 2): DemoWeekPlan => {
    const stepPoint = rampSteps[weekNum - 1] ?? rampSteps[0];
    const dayHours = stepPoint.hoursPerDay;
    const isBoardWk = stepPoint.isBoardPlateau;

    const allDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const restDayIndices = new Set<number>();
    if (studyDaysPerWeek === 5) {
      restDayIndices.add(5); // Saturday buffer
      restDayIndices.add(6); // Sunday rest
    } else if (studyDaysPerWeek === 6) {
      restDayIndices.add(answers.restDay === 3 ? 5 : 6);
    }

    const activeDayIndices = [0, 1, 2, 3, 4, 5, 6].filter((i) => !restDayIndices.has(i));
    const chIdx = weekNum - 1;

    // Pairs rotation depending on track
    const pairCycle: [SubjectKey, SubjectKey][] =
      answers.examTrack === 3
        ? [
            ['physics', 'maths'],
            ['chemistry', 'physics'],
            ['maths', 'chemistry'],
            ['physics', 'biology'], // Bio maintenance slot 1
            ['maths', 'chemistry'],
            ['chemistry', 'biology'], // Bio maintenance slot 2
            ['physics', 'maths'],
          ]
        : [
            ['physics', 'chemistry'],
            ['maths', 'biology'],
            ['physics', 'maths'],
            ['chemistry', 'biology'],
            ['physics', 'biology'],
            ['chemistry', 'maths'],
            ['physics', 'chemistry'],
          ];

    const recallCycle: SubjectKey[] =
      answers.examTrack === 3 ? ['biology', 'chemistry', 'biology', 'maths', 'biology', 'chemistry', 'biology'] : ['biology', 'chemistry', 'maths', 'biology', 'chemistry', 'physics', 'biology'];

    const days: Week1DayTask[] = allDays.map((dayName, dayIdx) => {
      if (restDayIndices.has(dayIdx)) {
        const isFirstBuffer = dayIdx === 5 && studyDaysPerWeek === 5;
        return {
          dayName,
          hoursLabel: isFirstBuffer ? '1h Buffer' : 'Rest',
          subjectsInvolved: [],
          planText: isFirstBuffer
            ? 'Optional 1h catch-up for unfinished weekday problems + light flashcard review.'
            : 'Full mental recovery day—no heavy new chapters; keep sleep & clarity sharp.',
          doneWhenText: isFirstBuffer ? 'Backlog cleared cleanly' : 'Mind rested for next week',
          isRest: true,
        };
      }

      const activeSlot = activeDayIndices.indexOf(dayIdx);
      const chapP = FULL_DURATION_CHAPTER_SEQUENCE.physics[chIdx] ?? 'Core Physics';
      const chapC = FULL_DURATION_CHAPTER_SEQUENCE.chemistry[chIdx] ?? 'Core Chemistry';
      const chapM = FULL_DURATION_CHAPTER_SEQUENCE.maths[chIdx] ?? 'Core Maths';
      const chapB = FULL_DURATION_CHAPTER_SEQUENCE.biology[chIdx] ?? 'Core Biology';
      const chapMap: Record<SubjectKey, string> = {
        physics: chapP,
        chemistry: chapC,
        maths: chapM,
        biology: chapB,
      };

      const isLastStudyDay = activeSlot === activeDayIndices.length - 1;
      const quizSuffix = isLastStudyDay ? ' + 45m Weekly Quiz' : '';

      if (preferredFormat === 'all-four') {
        // Split dayHours across all 4 subjects cleanly (smaller Bio block on Track 3)
        const bioPart =
          answers.examTrack === 3 ? Math.min(1, roundHalf(dayHours * 0.15)) : roundHalf(dayHours / 4);
        const rem = Math.max(1.5, roundHalf(dayHours - bioPart));
        const pPart = roundHalf(rem / 3);
        const cPart = roundHalf(rem / 3);
        const mPart = Math.max(0.5, roundHalf(rem - pPart - cPart));

        return {
          dayName,
          hoursLabel: fmtH(dayHours),
          primarySubject: 'physics',
          secondarySubject: 'chemistry',
          subjectsInvolved: ['physics', 'chemistry', 'maths', 'biology'],
          planText: `Physics (${fmtH(pPart)}): ${chapP} · Chem (${fmtH(cPart)}): ${chapC} · Maths (${fmtH(mPart)}): ${chapM} · Bio (${fmtH(bioPart)}): ${chapB}${quizSuffix}`,
          doneWhenText: isBoardWk ? 'NCERT board clarity + 20 Qs' : 'All 4 subject logs checked',
          isBoardPause: isBoardWk,
        };
      }

      if (preferredFormat === 'two-plus-recall') {
        const [sA, sB] = pairCycle[activeSlot % pairCycle.length];
        const sR = recallCycle[activeSlot % recallCycle.length];
        const recallDur = dayHours >= 3 ? 1 : 0.5;
        const mainBudget = Math.max(1, roundHalf(dayHours - recallDur));
        const hA = roundHalf(mainBudget * 0.52);
        const hB = Math.max(0.5, roundHalf(mainBudget - hA));
        return {
          dayName,
          hoursLabel: fmtH(dayHours),
          primarySubject: sA,
          secondarySubject: sB,
          subjectsInvolved: Array.from(new Set([sA, sB, sR])),
          planText: `${shortSub[sA]} (${fmtH(hA)}): ${chapMap[sA]} + ${shortSub[sB]} (${fmtH(hB)}): ${chapMap[sB]} + ${shortSub[sR]} Recall (${fmtH(recallDur)})${quizSuffix}`,
          doneWhenText: isBoardWk ? 'Board + recall notes verified' : '2 deep blocks + recall logged',
          isBoardPause: isBoardWk,
        };
      }

      // Format 1: Two Subjects / Day
      const [sA, sB] = pairCycle[activeSlot % pairCycle.length];
      let hA = roundHalf(dayHours * 0.52);
      let hB = Math.max(0.5, roundHalf(dayHours - hA));
      if (answers.examTrack === 3 && sB === 'biology') {
        hB = Math.min(2.5, Math.max(1, roundHalf(dayHours * 0.28)));
        hA = Math.max(0.5, roundHalf(dayHours - hB));
      }

      return {
        dayName,
        hoursLabel: fmtH(dayHours),
        primarySubject: sA,
        secondarySubject: sB,
        subjectsInvolved: [sA, sB],
        planText: `${shortSub[sA]} (${fmtH(hA)}): ${chapMap[sA]} + ${shortSub[sB]} (${fmtH(hB)}): ${chapMap[sB]}${quizSuffix}`,
        doneWhenText: isBoardWk ? 'Board focus + 20 IAT Qs' : 'Solved examples & error audit done',
        isBoardPause: isBoardWk,
      };
    });

    return {
      weekNumber: weekNum,
      title: `Week ${weekNum}: ${preferredFormatLabel} · ${fmtH(dayHours)}/day${isBoardWk ? ' (Board Trim -1h)' : ''}`,
      subtitle:
        weekNum === 1
          ? `Current starting pace (${studyDaysPerWeek} active days/wk${studyDaysPerWeek < 7 ? `, ${restDayLabel} buffer` : ''})`
          : isBoardWk
            ? `One-time -1h/day trim holds steady across board weeks to protect school preparation`
            : dayHours > currentDailyHours
              ? `+1 hr/day step-up shown live across ${studyDaysPerWeek} study days`
              : `Steady target execution across ${studyDaysPerWeek} study days`,
      dailyHoursLabel: `${fmtH(dayHours)}/day`,
      days,
    };
  };

  const week1Demo = getWeekDayPlan(1);
  const week2Demo = getWeekDayPlan(2);
  const demoWeeks: DemoWeekPlan[] = [week1Demo, week2Demo];

  // =====================================================================
  // TIER 2: FULL-DURATION WEEK 3 TO WEEK N CHAPTER PROGRESSION TABLE
  // =====================================================================
  const weeklyChapterPlan: WeeklyChapterPlanRow[] = [];
  for (let w = 3; w <= totalWeeks; w++) {
    const wStart = addDaysToIso(startDateIso, (w - 1) * 7);
    const wEnd = w === totalWeeks ? planEndDate : addDaysToIso(wStart, 6);
    const rampPt = rampSteps[w - 1] ?? rampSteps[rampSteps.length - 1];
    const isBoardWk = rampPt.isBoardPlateau;
    const isMockSprint = !isBoardWk && daysDiff(mockPhaseStartIso, wEnd) >= 0;

    const chapIdx = Math.min(FULL_DURATION_CHAPTER_SEQUENCE.physics.length - 1, w - 1);
    const pChap = FULL_DURATION_CHAPTER_SEQUENCE.physics[chapIdx];
    const cChap = FULL_DURATION_CHAPTER_SEQUENCE.chemistry[chapIdx];
    const mChap = FULL_DURATION_CHAPTER_SEQUENCE.maths[chapIdx];
    const bChap = FULL_DURATION_CHAPTER_SEQUENCE.biology[chapIdx];

    // Match phase name from timelinePhases
    const matchedPhase =
      timelinePhases.find(
        (ph) => daysDiff(ph.startDate, wEnd) >= 0 && daysDiff(wStart, ph.endDate) >= 0
      ) ?? timelinePhases[timelinePhases.length - 1];

    const isTrack3PreAdv =
      answers.examTrack === 3 && daysDiff(wStart, jeeAdvDate) <= 0;

    weeklyChapterPlan.push({
      weekNumber: w,
      dateRangeLabel: formatReadableDateRange(wStart, wEnd),
      phaseLabel: isBoardWk
        ? 'Board Trim (-1h)'
        : isMockSprint
          ? 'Full Mock Sprint'
          : `P${matchedPhase.phaseNumber}: ${matchedPhase.title.split(' ')[0]}`,
      dailyHoursLabel: `${fmtH(rampPt.hoursPerDay)}/day`,
      weeklyHoursTotal: roundHalf(rampPt.hoursPerDay * studyDaysPerWeek),
      isBoardPlateau: isBoardWk,
      isMockSprint,
      physicsChapter: isBoardWk ? `Board NCERT Ch: ${pChap}` : pChap,
      chemistryChapter: isBoardWk ? `NCERT Core: ${cChap}` : cChap,
      mathsChapter: isBoardWk ? `NCERT Board: ${mChap}` : mChap,
      biologyChapter: isTrack3PreAdv ? `Maint (${fmtH(targetResult.hours.biology)}/wk): ${bChap}` : bChap,
      weeklyTargetCheck: isBoardWk
        ? 'Light 30m formula recall + rest'
        : isMockSprint
          ? '2× Full 3h IAT Mocks + Error Audit'
          : w % 2 === 0
            ? '1 Full Sectional Test + Log Review'
            : '45 Qs/subject + Sunday Error Audit',
    });
  }

  const demoPlanNotice = `Weeks 1–2 below show exact daily blocks formatted for "${preferredFormatLabel}" across ${studyDaysPerWeek} study days/week. Weeks 3–${totalWeeks} map your complete chapter-by-chapter schedule up to ${formatReadableDate(planEndDate)}.`;

  // Checkpoints
  const cp1Date = addDaysToIso(startDateIso, Math.max(14, Math.round(effectiveDays * 0.35)));
  const cp2Date = addDaysToIso(startDateIso, Math.max(21, Math.round(effectiveDays * 0.72)));
  const checkpoints: CheckpointItem[] = [
    {
      dateText: formatReadableDate(cp1Date),
      adviceText:
        weakNames.length > 0
          ? `Audit your weak-subject accuracy (${weakNames.join(', ')}). Re-solve missed NCERT examples before accelerating mock frequency.`
          : 'Audit your mistake journal across all 4 subjects and verify weekly hours match your target schedule.',
    },
    {
      dateText: formatReadableDate(cp2Date),
      adviceText:
        answers.examTrack === 3
          ? 'Transition from JEE Advanced depth to equal 4-subject IAT full-length 180-min mocks including Biology diagrams.'
          : 'Run full 60-question (3-hour) 4-subject IAT simulations and tighten negative-marking discipline.',
    },
  ];

  // Weekly Summary Notes (concise, zero duplicate ramp prose)
  const weeklyRhythmNotes = [
    `Active rhythm: ${studyDaysPerWeek} study days/week (${fmtH(targetDailyHours)}/day goal = ${fmtH(targetWeeklyHours)}/wk)${studyDaysPerWeek < 7 ? ` with ${restDayLabel} buffer` : ''}.`,
    answers.mockExperience === 1
      ? 'Testing rhythm: Start with 1 weekly 45-min chapter quiz; transition to full 3h IAT mocks in Phase 3.'
      : 'Testing rhythm: Take 1 full 3-hour timed mock every weekend plus 45-min mistake logging.',
  ];
  if (boardWindowLabel) {
    weeklyRhythmNotes.push(
      `Board Protection (${boardWindowLabel}): Applies a single -1h/day trim (min 4h) held steady during boards, then resumes +1h/wk; scale down further on active exam days if fatigued.`
    );
  }

  const syllabusStatusNotes: string[] = [];
  if (config.examDates.iatSyllabusPending) {
    syllabusStatusNotes.push(`IAT ${seasonLabel} official bulletin pending (aligned to latest NCERT rationalized list).`);
  }
  if (config.examDates.jeeAdvSyllabusPending && answers.examTrack === 3) {
    syllabusStatusNotes.push(`JEE Advanced ${seasonLabel} brochure pending (aligned to current syllabus & ${config.examDates.jeeAdvOrganizer || 'conducting IIT'} guidelines).`);
  }

  const officialLinks = [{ label: 'IAT Portal', url: config.examDates.officialLinks.iat }];
  if (answers.examTrack === 2 || answers.examTrack === 3) {
    officialLinks.push({ label: 'JEE Main', url: config.examDates.officialLinks.jeeMain });
  }
  if (answers.examTrack === 3) {
    officialLinks.push({ label: 'JEE Adv', url: config.examDates.officialLinks.jeeAdv });
  }
  if (answers.examTrack === 4) {
    officialLinks.push({ label: 'NEET UG', url: config.examDates.officialLinks.neet });
  }

  const subjectCards: SubjectTopicsCard[] = orderedSubjects.map((subKey) => {
    const catalog = SYLLABUS_CATALOG[subKey];
    const split = hourSplits.find((h) => h.subject === subKey)!;
    const studyOnce = catalog.studyOnceAll.slice(0, 4);

    const extras: string[] = [];
    if (answers.examTrack === 2 || answers.examTrack === 3) {
      extras.push(...catalog.jeeMainExtras);
      if (answers.examTrack === 3) {
        extras.push(...catalog.jeeAdvExtras);
      }
    }
    if (answers.examTrack === 4) {
      extras.push(...catalog.neetExtras);
    }
    extras.push(...catalog.iatExtras);

    const notAsked: string[] = [];
    if (answers.examTrack === 3) {
      notAsked.push(
        ...catalog.notAskedDeleted.filter(
          (item) => !item.toLowerCase().includes('solid state') && !item.toLowerCase().includes('polymers')
        )
      );
    } else {
      notAsked.push(...catalog.notAskedDeleted);
    }

    let foundationNote: string | undefined;
    if (subKey === 'biology' && bioIsFoundation) {
      foundationNote = 'PCM foundation path: Begin with Class 11 Cell Biology, Physiology & Ecology NCERT.';
    } else if (subKey === 'maths' && mathIsFoundation) {
      foundationNote = 'PCB foundation path: Focus first on Sets, Matrices, Determinants, Vectors & Stats.';
    }

    return {
      subject: subKey,
      label: subLabels[subKey],
      hoursText: `${fmtH(split.targetWeeklyHours)}/wk (${split.dailyFormatHoursLabel})`,
      priorityTag: split.priorityTag,
      studyOnce,
      extras: extras.slice(0, 3),
      notAsked: notAsked.slice(0, 2),
      foundationNote,
    };
  });

  return {
    engineVersion: 2,
    seasonLabel,
    referenceId: resolvedRefId,
    codeString: answersCode,
    startDate: startDateIso,
    endDate: planEndDate,
    totalWeeks,
    trackCode: answers.examTrack,
    trackTitle,
    trackBadgeLabel,
    isCompressed,
    compressionNote,
    crowdedWarning,
    whyThisPlan,
    practiceStyleNote,
    youSummaryLine,
    keyDatesSummary,
    timelineMilestones,
    weeklySummary: {
      totalWeeklyHours: currentWeeklyHours,
      currentDailyHours,
      weekdayHoursPerDay: currentDailyHours,
      weekendHoursPerDay: currentDailyHours,
      activeWeekendDays: studyDaysPerWeek === 7 ? 2 : studyDaysPerWeek === 6 ? 1 : 0,
      targetWeeklyHours,
      activeStudyDaysPerWeek: studyDaysPerWeek,
      targetDailyCapHours: targetDailyHours,
      preferredFormat,
      preferredFormatLabel,
      restDayLabel,
      weakSubjectsLabels: weakNames.length > 0 ? weakNames : ['None / Fairly Even'],
      boardWindowLabel,
      weeklyRhythmNotes,
      missedDayRule:
        studyDaysPerWeek === 7
          ? 'If you miss a day, re-allocate Sunday afternoon to clear unfinished chapters rather than overloading weekdays.'
          : `If you miss a day, use your ${restDayLabel} 1-hour buffer slot rather than cramming past ${fmtH(targetDailyHours)}/day.`,
    },
    studyHourRamp,
    formatOptions,
    dailySuggested,
    hourSplits,
    timelinePhases,
    subjectCards,
    week1Days: week1Demo.days,
    demoWeeks,
    weeklyChapterPlan,
    demoPlanNotice,
    checkpoints,
    disclaimer: MANDATORY_DISCLAIMER_TEXT,
    wasTruncatedToFit: false,
    syllabusStatusNotes,
    officialLinks,
    contentVersionLabel: config.contentVersionLabel || 'Content v2 · Updated Dec 2026',
  };
}
