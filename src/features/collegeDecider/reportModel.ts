import { CHANNEL } from '../../data/channelData';
import { DECIDER_PROGRAMS } from './programs';
import {
  buildDisplayRows,
  BTECH_PORTAL_ENTRY_NOTE,
  type DisplayPreferenceRow,
} from './displayRows';
import { evaluateCollegeDecider, LOWER_PICK_NOTE } from './scoring';
import {
  getExplicitPickRating,
  getFirstPickDisplayState,
  type FirstPickDisplayState,
} from './explicitPickRules';
import {
  buildFinalCareerAdviceParagraphs,
  buildFinalCounsellingAdviceParagraphs,
  buildProgrammeJustificationParagraph,
  formatBtechBranchLabel,
  formatBtechFallbackText,
  formatBtechStrictLabel,
  formatCareerGoalLabel,
  formatCdsPreferenceText,
  formatDegreeTrackLabel,
  formatEconomicsInterestText,
  generateCounsellingCode,
  getSubjectLabel,
} from './reportNarratives';
import {
  formatMinMarksLine,
  formatScheduleLine,
  resolveCounsellingSettings,
} from './settings';
import {
  buildPriorityLegend,
  getRowSubjectBadges,
  type PriorityLegend,
  type SubjectBadge,
} from './subjectBadges';
import type {
  DeciderEvaluationResult,
  DeciderSessionState,
  PremiumDeciderContent,
  ProgramMeta,
  TagKey,
} from './types';

function isNonEmpty(val: unknown): val is string {
  return typeof val === 'string' && val.trim() !== '' && val !== 'none' && val !== 'skip';
}

export const BEFORE_EXAM_NOTICE_HEADING =
  'OFFICIAL NOTICE — BEFORE-EXAM PROJECTED OUTCOME ONLY';

export const BEFORE_EXAM_NOTICE_BODY =
  'These preference orders are strictly Before-Exam projected outcomes generated solely for early exploration. They are NOT final counselling advice and may NOT reflect your actual rank, eligibility, cutoffs, seat availability, or real admission outcomes after the exam.';

const RATING_SUBJECT_ORDER: { key: 'bio' | 'che' | 'phy' | 'mat' | 'cs'; label: string }[] = [
  { key: 'bio', label: 'Biology' },
  { key: 'che', label: 'Chemistry' },
  { key: 'phy', label: 'Physics' },
  { key: 'mat', label: 'Maths' },
  { key: 'cs', label: 'Data Science / CS' },
];

export interface ReportOrderEntry {
  rank: number;
  programId: number;
  programIds?: number[];
  isGroupedBtech?: boolean;
  programName: string;
  eligibleMaths: boolean;
  mathsRequired: boolean;
  chanceLabel: string | null;
  chanceSummary?: string | null;
  portalNote?: string | null;
  reasons: string[];
  subjectBadges: SubjectBadge[];
}

export interface ReportJustificationEntry {
  rank: number;
  programName: string;
  isGroupedBtech?: boolean;
  programIds?: number[];
  eligibleMaths: boolean;
  body: string;
}

export interface ReportExplicitPickEntry {
  name: string;
  ineligibleMaths: boolean;
  ratingText?: string;
}

export function mapDisplayRowToOrderEntry(
  row: DisplayPreferenceRow,
  mode: DeciderSessionState['mode'],
  modeA: DeciderSessionState['modeA'],
  content: PremiumDeciderContent | null
): ReportOrderEntry {
  return {
    rank: row.displayRank,
    programId: row.programIds[0],
    programIds: row.programIds,
    isGroupedBtech: row.isGroupedBtech,
    programName: row.displayName,
    eligibleMaths: row.eligibleMaths,
    mathsRequired: row.mathsRequired,
    chanceLabel:
      mode === 'after_exam' && row.eligibleMaths && row.chanceLabel
        ? row.chanceLabel
        : null,
    chanceSummary:
      mode === 'after_exam' && row.eligibleMaths ? row.chanceSummary : null,
    portalNote: row.portalNote,
    reasons: row.reasons,
    subjectBadges: getRowSubjectBadges(row.programIds, row.eligibleMaths, modeA, content),
  };
}

export type CustomPdfNoticePosition = 'after_preferences' | 'footer';

export interface CustomPdfNotice {
  enabled: boolean;
  title: string;
  body: string;
  position: CustomPdfNoticePosition;
}

export interface ResolvedCustomPdfNotice {
  title: string;
  body: string;
  position: CustomPdfNoticePosition;
}

export const CUSTOM_NOTICE_MAX_TITLE = 120;
export const CUSTOM_NOTICE_MAX_BODY = 1200;

export function sanitizeCustomPdfNotice(
  raw: Partial<CustomPdfNotice> | null | undefined
): CustomPdfNotice | null {
  if (!raw || typeof raw !== 'object') return null;
  const enabled = Boolean(raw.enabled);
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, CUSTOM_NOTICE_MAX_TITLE) : '';
  const body =
    typeof raw.body === 'string'
      ? raw.body.replace(/\r\n/g, '\n').trim().slice(0, CUSTOM_NOTICE_MAX_BODY)
      : '';
  const position: CustomPdfNoticePosition = raw.position === 'footer' ? 'footer' : 'after_preferences';
  if (enabled && !title && !body) {
    return null;
  }
  if (!enabled && !title && !body) {
    return null;
  }
  return { enabled, title, body, position };
}

export function resolveActiveCustomNotice(
  raw: CustomPdfNotice | null | undefined
): ResolvedCustomPdfNotice | null {
  const clean = sanitizeCustomPdfNotice(raw);
  if (!clean || !clean.enabled || (!clean.title && !clean.body)) return null;
  return {
    title: clean.title,
    body: clean.body,
    position: clean.position,
  };
}

export interface DeciderReportModel {
  displayName: string;
  counsellingCode: string;
  homeState: string;
  mode: DeciderSessionState['mode'];
  marksHeading: string | null;
  rankLine: string | null;
  category: string;
  careerGoalLabel: string;
  keyPreferencesText: string | null;
  mainOrderTitle: string;
  isCustomOrder: boolean;
  mainOrderItems: ReportOrderEntry[];
  priorityLegend: PriorityLegend;
  firstPickDisplay: FirstPickDisplayState;
  altFirstPickDisplay: FirstPickDisplayState | null;
  nearHomeNote: string | null;
  alternativeView: {
    subjectLabel: string;
    items: ReportOrderEntry[];
  } | null;
  customNotice: ResolvedCustomPdfNotice | null;
  includeVerifiedStamp: boolean;
  verified2027: boolean;
  unverifiedBannerText: string;
  counsellingNoticeLine: string;
  safGeneral: number;
  safReserved: number;
  minMarksGeneral: number;
  minMarksReserved: number;
  eligibilityUrl: string;
  admissionsUrl: string;
  telegramUrl: string;
  otherInstitutesNote: string;
  topPickDisplacedNote: string | null;
  altTopPickDisplacedNote: string | null;
  justifications: ReportJustificationEntry[];
  counsellingAdviceParas: string[];
  careerAdviceParas: string[];
  notices: string[];
  nirfReminder: boolean;
  top3Highlights: ReportOrderEntry[];
  quizRows: [string, string][];
  explicitPickEntries: ReportExplicitPickEntry[];
  studentNotes: string;
  roundTips: string[];
  documentChecklist: string[];
  deadlines: { label: string; dateText: string }[];
  otherInstClauses: string[];
  termsClauses: string[];
  disclaimerHeading: string;
  disclaimerParagraphs: string[];
  importantLinks: { label: string; url: string }[];
  filename: string;
}

export const FULL_TERMS_CLAUSES: readonly string[] = [
  'The counselling guidance, preference orders, programme notes, career suggestions, and analysis provided in this report are based strictly on the information entered in the quiz, including category, domicile state, academic preferences, career goals, and marks or rank if supplied.',
  'NSICGP provides guidance and analytical recommendations only. This document does not claim or promise admission, seat allotment, scholarship award, hostel allocation, or placement into any IISER, NISER, CEBS, IACS, engineering institute, university, or other institution.',
  'Final admission outcomes depend entirely on factors beyond the control of NSICGP, including official counselling procedures, seat availability, category-wise competition, reservation rules, document verification, cutoff trends, institutional policies, and your final portal choices.',
  'All preference orders and recommendations are advisory in nature. The final decision regarding choice filling, preference order submission, seat acceptance, withdrawal, freezing, floating, upgrading, or admission remains solely the responsibility of the student and/or guardian.',
  'NSICGP, IATX Edge, its creators, mentors, and associated contributors shall not be held responsible for any admission outcome, seat allotment result, counselling decision, financial loss, academic consequence, missed opportunity, or dissatisfaction arising from the use of this guide.',
  'Students are strongly advised to independently verify all official information directly through official counselling authorities (iiseradmission.in), institute websites, 2027 admission brochures, and official notifications before making any final decision.',
  'Any cutoff estimates, chance labels, or strategic suggestions are based on historical cycle trends and prior-year reference rules; they must be interpreted strictly as non-binding estimates.',
  'Recommendations depend directly on the accuracy and completeness of quiz answers entered. Changing inputs or skipping questions updates the resulting order and explanations.',
  'Living in an IISER’s home state provides no admission quota or ranking advantage; all IISER seats are allotted strictly on national merit and official category reservation norms.',
  'This report reflects your interactive quiz choices inside IATX Edge for personal planning and advisory reference; always cross-check 2027 rules published officially on iiseradmission.in.',
];

export const FULL_DISCLAIMER_HEADING = 'IMPORTANT DISCLAIMER & LIMITATION OF RESPONSIBILITY';

export const FULL_DISCLAIMER_PARAGRAPHS: readonly string[] = [
  "This report is an educational counselling and decision-support document prepared solely for informational and advisory purposes. College descriptions, academic comparisons, programme details, preference rankings, eligibility assessments, and admission probability estimates are based on available information, historical trends, and the student's submitted responses. They may contain inaccuracies or become outdated as institutional policies and admission rules change.",
  'IATX Edge / NSICGP does not guarantee the accuracy, completeness, or future applicability of every recommendation, nor does it guarantee admission, seat allotment, placements, research opportunities, or any particular academic outcome.',
  'Students and guardians must independently verify all relevant information through official institute websites, admission brochures, and counselling authorities before making decisions.',
  'To the extent permitted by applicable law, IATX Edge / NSICGP shall not be responsible for losses or consequences arising from reliance on advisory estimates or decisions made using this report. Nothing in this disclaimer excludes liability that cannot lawfully be excluded.',
];

export function buildOtherInstClauses(otherInstitutesNote: string): string[] {
  return [
    'This counselling document and the preference orders contained herein are prepared specifically for the IISER admission and counselling process.',
    otherInstitutesNote,
    'NSICGP has not considered these institutions while preparing the preference order and recommendations contained in this document.',
    'Admission offers, merit lists, counselling rounds, document verification procedures, seat allotments, and final admissions for these institutions are conducted independently by the respective institutions and are not part of the IISER counselling process.',
    'Students are strongly advised to regularly monitor the official websites, admission portals, and notifications of the respective institutions for application deadlines, counselling schedules, eligibility requirements, seat matrices, and admission updates.',
    "NSICGP shall not be responsible for any missed application, missed deadline, missed counselling round, or admission opportunity arising from a student's failure to complete institution-specific application requirements or monitor official announcements.",
  ];
}

export function buildRoundTips(params: {
  content: PremiumDeciderContent | null;
  admissionsUrl: string;
  rowCount: number;
  hasGroupedBtech?: boolean;
}): string[] {
  const { content, admissionsUrl, rowCount, hasGroupedBtech = false } = params;
  const baseTips = content?.counselling?.roundTips?.length
    ? [...content.counselling.roundTips]
    : [
        'Keep your preference order based purely on genuine academic & personal preference.',
        'Use Float to wait for higher preferences while holding an allotted seat after paying SAF.',
        `Verify 2027 official rules, fees, and dates directly at ${admissionsUrl} before taking action.`,
      ];
  const normalizedTips = baseTips.map((t) =>
    t
      .replace(/down to #?13\b/gi, 'down to your last choice')
      .replace(/\b1[–-]13\b/g, `1–${rowCount}`)
  );
  if (hasGroupedBtech && !normalizedTips.some((t) => /DSE.*EECS.*Chemical/i.test(t))) {
    normalizedTips.splice(1, 0, BTECH_PORTAL_ENTRY_NOTE);
  }
  const hasPerRoundTip = normalizedTips.some(
    (t) => /every\s+round|each\s+round|re-?select/i.test(t)
  );
  if (!hasPerRoundTip) {
    normalizedTips.splice(
      1,
      0,
      'Important: You must log in and actively re-select FLOAT or FREEZE in EVERY subsequent round after each allotment — missing a round deadline risks automatic withdrawal.'
    );
  }
  return normalizedTips;
}

export function buildDocumentChecklist(params: {
  content: PremiumDeciderContent | null;
  marksLine: string;
}): string[] {
  const { content, marksLine } = params;
  const baseDocs = content?.counselling?.documentChecklist?.length
    ? [...content.counselling.documentChecklist]
    : [
        'IAT 2027 Admit Card & Score / Rank Card',
        'Class 10 & Class 12 Marksheets and Passing Certificates',
        'Valid Government Photo ID (Aadhaar / Passport / Voter ID)',
        'Category Certificate (EWS / OBC-NCL / SC / ST / PwD / KM) in central format if applicable',
      ];
  const hasAggregateRule = baseDocs.some((d) => /60%|55%|minimum of \d+%/i.test(d));
  if (!hasAggregateRule) {
    baseDocs.push(marksLine);
    return baseDocs;
  }
  return baseDocs.map((d) =>
    /Class 10 & Class 12 Marksheets and Passing Certificates/i.test(d) &&
    /60%|55%|minimum of \d+%/i.test(d)
      ? `Class 10 & Class 12 Marksheets and Passing Certificates (${marksLine})`
      : d
  );
}

export function buildQuizAnswerRows(session: DeciderSessionState): [string, string][] {
  const { modeA, modeB, mode } = session;
  const rows: [string, string][] = [
    ['Mode', mode === 'after_exam' ? 'After-Exam Counselling' : 'Before-Exam Exploration'],
    [
      'A. Class 12 Maths',
      modeA.hasClass12Maths === 'no'
        ? 'No'
        : modeA.hasClass12Maths === 'yes'
          ? 'Yes'
          : 'Not answered',
    ],
  ];

  const primary = getSubjectLabel(modeA.primarySubject);
  if (primary) rows.push(['B. First Subject Priority', primary]);

  const validSecondaries = modeA.secondarySubjects.filter((s) => s && s !== modeA.primarySubject);
  if (validSecondaries.length > 0) {
    const secs = validSecondaries.map(getSubjectLabel).filter(Boolean).join(', ');
    if (secs) rows.push(['C. Second Subject Priority', secs]);
  }

  const goalLabel = formatCareerGoalLabel(modeA.careerGoal);
  if (goalLabel) rows.push(['D. Career Goal', goalLabel]);

  const branchLabel = formatBtechBranchLabel(modeA.btechBranch);
  if (branchLabel) rows.push(['E. Bhopal B.Tech Branch', branchLabel]);

  const strictLabel = formatBtechStrictLabel(modeA.btechBranchStrict);
  if (strictLabel) rows.push(['F. Branch Flexibility', strictLabel]);

  if (modeA.scienceVsBranchChoice === 'subject' && primary) {
    rows.push(['Science vs Branch Conflict', `Chose ${primary} (Science/Default track)`]);
  } else if (modeA.scienceVsBranchChoice === 'branch' && branchLabel) {
    rows.push(['Science vs Branch Conflict', `Chose B.Tech ${branchLabel} (Engineering track)`]);
  }

  const degLabel = formatDegreeTrackLabel(modeA.degreeTrack);
  if (degLabel && modeA.degreeTrack !== 'all') rows.push(['Degree Format Preference', degLabel]);

  const econLabel = formatEconomicsInterestText(modeA.economicsInterest);
  if (econLabel) rows.push(['J. Economics Interest', econLabel]);

  const cdsLabel = formatCdsPreferenceText(modeA.cdsPreference);
  if (cdsLabel) rows.push(['K. Kolkata CDS Preference', cdsLabel]);

  if (typeof modeA.firstPriorityStrength === 'number') {
    rows.push(['G. First Priority Rating', `${modeA.firstPriorityStrength} / 5`]);
  }
  if (typeof modeA.instituteImportance === 'number') {
    rows.push(['H. Institute Importance', `${modeA.instituteImportance} / 5`]);
  }
  if (typeof modeA.nearHomeImportance === 'number') {
    rows.push(['I. Near-Home Importance', `${modeA.nearHomeImportance} / 5`]);
  }

  if (isNonEmpty(modeA.codingComfort)) {
    const codingMap: Record<string, string> = {
      love: 'Love heavy coding & data work',
      learn: 'Open to learning programming',
      basic: 'Prefer basic computing only',
      lab: 'Prefer wet-lab / pure theory over coding',
    };
    if (codingMap[modeA.codingComfort]) rows.push(['Coding Comfort', codingMap[modeA.codingComfort]]);
  }

  if (modeA.homeState.trim()) rows.push(['Home State', modeA.homeState.trim()]);
  if (isNonEmpty(modeA.preferredRegion)) rows.push(['Preferred Region', modeA.preferredRegion]);
  if (typeof modeA.nirfImportance === 'number') {
    rows.push(['NIRF Importance', `${modeA.nirfImportance} / 5`]);
  }
  if (isNonEmpty(modeA.campusSetting)) {
    const campusStyleMap: Record<string, string> = {
      legacy: 'Established legacy research campus',
      tech_growth: 'Tech, engineering & growth oriented',
      scenic_quiet: 'Scenic & quiet green campus',
      no_pref: 'No strong preference',
    };
    rows.push(['Campus Style', campusStyleMap[modeA.campusSetting] ?? modeA.campusSetting]);
  }
  if (isNonEmpty(modeA.campusAgePref)) {
    const ageMap: Record<string, string> = {
      settled: 'Established / older campus',
      balanced: 'Balanced / mid-generation',
      newer: 'Newer developing campus',
    };
    rows.push(['Campus Maturity', ageMap[modeA.campusAgePref] ?? modeA.campusAgePref]);
  }
  if (isNonEmpty(modeA.weatherPref)) {
    const weatherMap: Record<string, string> = {
      cool_winter: 'Cool winters / seasonal weather',
      coastal_humid: 'Coastal / tropical climate',
      warm_dry: 'Warm / dry inland climate',
      adjust: 'Adaptable to any climate',
    };
    rows.push(['Weather Preference', weatherMap[modeA.weatherPref] ?? modeA.weatherPref]);
  }

  const pickedIds = modeA.explicitPicks ?? [];
  const pickedEntriesText = pickedIds
    .map((id) => {
      const name = DECIDER_PROGRAMS.find((p) => p.id === id)?.name;
      if (!name) return null;
      const rating = getExplicitPickRating(modeA, id);
      return rating !== null ? `${name} (${rating}/5)` : name;
    })
    .filter((n): n is string => Boolean(n));
  if (pickedEntriesText.length > 0) {
    rows.push(['L. Explicit First Picks', pickedEntriesText.join(' > ')]);
    rows.push([
      'L. Condition Accepted',
      modeA.explicitPickConditionAccepted === true
        ? 'Accepted'
        : modeA.explicitPickConditionAccepted === false
          ? 'Declined'
          : 'Not confirmed',
    ]);
    if (modeA.explicitPickConditionAccepted === true) {
      if (modeA.explicitPickCriteriaAcknowledged === true) {
        rows.push(['L. Criteria Acknowledged', 'Yes (ratings 4–5 move strongly; 0–3 do not)']);
      }
      if (modeA.explicitPickPlacementChoice === 'exact_first') {
        rows.push(['L. Lower-Rep #1 Placement', 'Place exactly #1 (warning confirmed)']);
      } else if (modeA.explicitPickPlacementChoice === 'place_at_2') {
        rows.push(['L. Lower-Rep #1 Placement', 'Place at #2, never #1 (warning confirmed)']);
      }
    }
  }

  const btechFallbackLabel = formatBtechFallbackText(modeA.btechFallback);
  if (btechFallbackLabel) rows.push(['B.Tech Off-Branch Note', btechFallbackLabel]);

  // Print ONLY explicitly entered subject interest ratings (never invent defaults for legacy records)
  const explicitRatings = modeA.subjectInterestRatings;
  if (explicitRatings) {
    const ratingPairs = RATING_SUBJECT_ORDER.filter(
      (entry) => typeof explicitRatings[entry.key] === 'number'
    ).map((entry) => `${entry.label}: ${explicitRatings[entry.key]}/5`);
    if (ratingPairs.length > 0) {
      rows.push(['Subject Interest Ratings', ratingPairs.join(' | ')]);
    }
  }

  if (mode === 'before_exam') {
    if (modeA.expectedMarksBeforeExam.trim()) {
      rows.push([
        'Expected IAT Marks',
        `${modeA.expectedMarksBeforeExam.trim()} / 240 (self-reported)`,
      ]);
    }
  } else {
    if (modeB.category) rows.push(['Category', modeB.category]);
    if (modeB.marks.trim()) rows.push(['Exam IAT Marks', `${modeB.marks.trim()} / 240`]);
    if (modeB.crlRank.trim()) rows.push(['Overall CRL Rank', modeB.crlRank.trim()]);
    if (modeB.categoryRank.trim()) rows.push(['Category Rank', modeB.categoryRank.trim()]);
  }

  return rows;
}

export function buildDeciderReportModel(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): DeciderReportModel {
  const { session, evaluation, content, customPdfNotice, includeVerifiedStamp } = params;
  const displayName = session.modeB.studentName.trim() || 'IAT 2027 Aspirant';
  const counsellingCode = generateCounsellingCode(session);

  let marksHeading: string | null = null;
  if (session.mode === 'before_exam') {
    const exp = session.modeA.expectedMarksBeforeExam.trim();
    if (exp) marksHeading = `IAT Marks (Expected, Self-Reported): ${exp} / 240`;
  } else {
    const exact = session.modeB.marks.trim();
    if (exact) marksHeading = `IAT Marks: ${exact} / 240`;
  }

  let rankLine: string | null = null;
  if (session.mode === 'after_exam') {
    const rankBits: string[] = [];
    if (session.modeB.crlRank.trim()) rankBits.push(`CRL ${session.modeB.crlRank.trim()}`);
    if (session.modeB.categoryRank.trim()) {
      rankBits.push(`Category Rank ${session.modeB.categoryRank.trim()}`);
    }
    if (rankBits.length > 0) rankLine = `Rank: ${rankBits.join(' | ')}`;
  }

  const prefPieces: string[] = [];
  const pKey = session.modeA.primarySubject;
  const pSubj = getSubjectLabel(pKey);
  if (pSubj) prefPieces.push(`Primary Priority: ${pSubj}`);
  const validSecondaries = session.modeA.secondarySubjects.filter((s) => s && s !== pKey);
  if (validSecondaries.length > 0) {
    const sSubj = getSubjectLabel(validSecondaries[0]);
    if (sSubj) prefPieces.push(`Secondary Priority: ${sSubj}`);
    if (validSecondaries.length > 1 && validSecondaries[1] !== validSecondaries[0]) {
      const tSubj = getSubjectLabel(validSecondaries[1]);
      if (tSubj) prefPieces.push(`Tertiary Priority: ${tSubj}`);
    }
  } else {
    const branchLbl = formatBtechBranchLabel(session.modeA.btechBranch);
    if (branchLbl && session.modeA.btechBranch !== 'not_interested') {
      prefPieces.push(`B.Tech Branch: ${branchLbl}`);
    } else if (
      isNonEmpty(session.modeA.economicsInterest) &&
      (session.modeA.economicsInterest === 'want' ||
        session.modeA.economicsInterest === 'open' ||
        session.modeA.economicsInterest === 'first_priority' ||
        session.modeA.economicsInterest === 'interested_with_subjects')
    ) {
      prefPieces.push(`Economics: ${formatEconomicsInterestText(session.modeA.economicsInterest)}`);
    } else if (
      isNonEmpty(session.modeA.cdsPreference) &&
      (session.modeA.cdsPreference === 'open_cds' || session.modeA.cdsPreference === 'yes_prefer')
    ) {
      prefPieces.push('Track: Open to Kolkata CDS');
    }
  }

  const primaryLabel = getSubjectLabel(session.modeA.primarySubject);
  const mainOrderTitle = primaryLabel
    ? `FINAL PREFERENCE ORDER (According to ${primaryLabel})`
    : 'FINAL PREFERENCE ORDER';

  const isCustomOrder =
    Array.isArray(session.customOrderIds) &&
    session.customOrderIds.length === evaluation.ordered.length &&
    session.customOrderIds.some((id, idx) => evaluation.suggestedOrderIds[idx] !== id);

  const displayRows = buildDisplayRows(evaluation.ordered, session.modeA);
  const priorityLegend = buildPriorityLegend(session.modeA);
  const firstPickDisplay = getFirstPickDisplayState({ modeA: session.modeA, displayRows });
  const mainOrderItems: ReportOrderEntry[] = displayRows.map((row) =>
    mapDisplayRowToOrderEntry(row, session.mode, session.modeA, content)
  );
  const hasGroupedBtech = displayRows.some((r) => r.isGroupedBtech && r.eligibleMaths);

  let alternativeView: DeciderReportModel['alternativeView'] = null;
  let altEvalCappedNotices: DeciderEvaluationResult['cappedPickNotices'] = undefined;
  let altFirstPickDisplay: FirstPickDisplayState | null = null;
  const validSecondSubj = session.modeA.secondarySubjects.find(
    (s) => s && s !== session.modeA.primarySubject
  );
  if (validSecondSubj) {
    const altSubjectKey = validSecondSubj as TagKey;
    const altSubjectLabel = getSubjectLabel(altSubjectKey) || altSubjectKey;
    const altModeA = {
      ...session.modeA,
      primarySubject: altSubjectKey,
      secondarySubjects: [],
      scienceVsBranchChoice: '' as const,
      explicitPicks: [],
    };
    const altEval = evaluateCollegeDecider({
      mode: session.mode,
      modeA: altModeA,
      modeB: session.modeB,
      tagMatrix: content?.tagMatrix,
      customOrderIds: null,
    });
    altEvalCappedNotices = altEval.cappedPickNotices;
    const altDisplayRows = buildDisplayRows(altEval.ordered, altModeA);
    altFirstPickDisplay = getFirstPickDisplayState({
      modeA: session.modeA,
      displayRows: altDisplayRows,
    });
    alternativeView = {
      subjectLabel: altSubjectLabel,
      // Always keep the student's ORIGINAL 1st priority (green) and 2nd priority (blue)
      items: altDisplayRows.map((row) =>
        mapDisplayRowToOrderEntry(row, session.mode, session.modeA, content)
      ),
    };
  }

  const justifications: ReportJustificationEntry[] = displayRows.map((row) => {
    if (row.isGroupedBtech) {
      if (!row.eligibleMaths) {
        const eligUrl = resolveCounsellingSettings(content).eligibilityUrl;
        return {
          rank: row.displayRank,
          programName: row.displayName,
          isGroupedBtech: true,
          programIds: row.programIds,
          eligibleMaths: false,
          body: `Covers the three 4-year B.Tech branches at IISER Bhopal (${row.items.map((s) => s.program.shortName).join(', ')}). Generally, without Class 12 Mathematics, admission to this programme is not possible, so no admission chance is shown and it is listed at the bottom. For more information, check the 2027 eligibility criteria here: ${eligUrl}`,
        };
      }
      const branchNotes = row.items.map((branchItem) => {
        const shortLabel = branchItem.program.shortName;
        return `${shortLabel}: ${buildProgrammeJustificationParagraph(branchItem, session, content)}`;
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
      body: buildProgrammeJustificationParagraph(single, session, content),
    };
  });

  const explicitPickEntries: ReportExplicitPickEntry[] = (session.modeA.explicitPicks ?? [])
    .map((id) => DECIDER_PROGRAMS.find((p) => p.id === id))
    .filter((p): p is ProgramMeta => Boolean(p))
    .map((p) => {
      const rating = getExplicitPickRating(session.modeA, p.id);
      return {
        name: p.name,
        ineligibleMaths: session.modeA.hasClass12Maths === 'no' && p.mathsRequired,
        ratingText: rating !== null ? `${rating}/5` : undefined,
      };
    });

  const safeName =
    displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'student';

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

  let topPickDisplacedNote: string | null = null;
  let altTopPickDisplacedNote: string | null = null;
  const firstPickId = session.modeA.explicitPicks?.[0];
  const firstPickProg =
    typeof firstPickId === 'number'
      ? DECIDER_PROGRAMS.find((p) => p.id === firstPickId)
      : undefined;
  const firstPickIsMathsIneligible = Boolean(
    firstPickProg && session.modeA.hasClass12Maths === 'no' && firstPickProg.mathsRequired
  );
  if (
    typeof firstPickId === 'number' &&
    firstPickProg &&
    !firstPickIsMathsIneligible &&
    session.modeA.explicitPickConditionAccepted !== true
  ) {
    const cappedMain = evaluation.cappedPickNotices?.find((n) => n.programId === firstPickId);
    if (cappedMain) {
      topPickDisplacedNote = cappedMain.message;
    } else {
      const mainRank =
        mainOrderItems.findIndex((item) =>
          item.programIds ? item.programIds.includes(firstPickId) : item.programId === firstPickId
        ) + 1;
      if (mainRank > 1) {
        topPickDisplacedNote = LOWER_PICK_NOTE;
      }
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

  return {
    displayName,
    counsellingCode,
    homeState: session.modeA.homeState.trim(),
    mode: session.mode,
    marksHeading,
    rankLine,
    category: session.modeB.category,
    careerGoalLabel: formatCareerGoalLabel(session.modeA.careerGoal),
    keyPreferencesText: prefPieces.length > 0 ? prefPieces.join(' | ') : null,
    mainOrderTitle,
    isCustomOrder,
    mainOrderItems,
    priorityLegend,
    firstPickDisplay,
    altFirstPickDisplay,
    nearHomeNote: evaluation.nearHomeNote,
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
    counsellingAdviceParas: buildFinalCounsellingAdviceParagraphs(session, evaluation),
    careerAdviceParas: buildFinalCareerAdviceParagraphs(session),
    notices: evaluation.notices.map((n) =>
      /minimum of \d+%.*General \/ OBC-NCL \/ EWS/i.test(n) ? formatMinMarksLine(settings) : n
    ),
    nirfReminder: evaluation.nirfReminder,
    top3Highlights: mainOrderItems.slice(0, 3),
    quizRows: buildQuizAnswerRows(session),
    explicitPickEntries,
    studentNotes: session.mode === 'after_exam' ? session.modeB.notes.trim() : '',
    roundTips: buildRoundTips({
      content,
      admissionsUrl,
      rowCount: displayRows.length,
      hasGroupedBtech,
    }),
    documentChecklist: buildDocumentChecklist({
      content,
      marksLine: formatMinMarksLine(settings),
    }),
    deadlines: (content?.counselling?.deadlines ?? []).map((dl) => ({
      label: dl.label,
      dateText: dl.dateText.replace(/Check iiseradmission\.in\s*\(TBD for 2027\)|TBD for 2027/i, formatScheduleLine(settings)),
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
    filename: `nsicgp-2027-college-decider-${safeName}.pdf`,
  };
}
