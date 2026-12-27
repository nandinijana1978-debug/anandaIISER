import { buildDisplayRows, type DisplayPreferenceRow } from './displayRows';
import { getExplicitPickRating } from './explicitPickRules';
import { CURRENT_DECIDER_RULES_VERSION, DECIDER_PROGRAMS } from './programs';
import {
  formatBtechBranchLabel,
  formatBtechFallbackText,
  formatBtechStrictLabel,
  formatCareerGoalLabel,
  formatCdsPreferenceText,
  formatDegreeTrackLabel,
  formatEconomicsInterestText,
  getSubjectLabel,
} from './reportNarratives';
import { evaluateCollegeDecider } from './scoring';
import type { DeciderMode, ModeAAnswers, PremiumDeciderContent, TagKey } from './types';
import {
  CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION,
  getRequestTimestampMs,
  type CounsellingRequestRecord,
  type CounsellingRequestStatus,
  type CounsellingResubmitState,
} from './workflowService';

const RATING_SUBJECT_ORDER: { key: 'bio' | 'che' | 'phy' | 'mat' | 'cs'; label: string }[] = [
  { key: 'bio', label: 'Biology' },
  { key: 'che', label: 'Chemistry' },
  { key: 'phy', label: 'Physics' },
  { key: 'mat', label: 'Mathematics' },
  { key: 'cs', label: 'Computer Science' },
];

const AFTER_EXAM_RATING_COLS: { key: TagKey; header: string }[] = [
  { key: 'bio', header: 'Rating: Biology' },
  { key: 'che', header: 'Rating: Chemistry' },
  { key: 'phy', header: 'Rating: Physics' },
  { key: 'mat', header: 'Rating: Mathematics' },
  { key: 'env', header: 'Rating: Environmental Science' },
  { key: 'cs', header: 'Rating: Computer Science' },
  { key: 'eng', header: 'Rating: Engineering' },
  { key: 'eco', header: 'Rating: Economics' },
];

const CODING_COMFORT_MAP: Record<string, string> = {
  love: 'Love heavy coding & data work',
  learn: 'Open to learning programming',
  basic: 'Prefer basic computing only',
  lab: 'Prefer wet-lab / pure theory over coding',
};

const CAMPUS_STYLE_MAP: Record<string, string> = {
  legacy: 'Established legacy research campus',
  tech_growth: 'Tech, engineering & growth oriented',
  scenic_quiet: 'Scenic & quiet green campus',
  no_pref: 'No strong preference',
};

const CAMPUS_AGE_MAP: Record<string, string> = {
  settled: 'Established / older campus',
  balanced: 'Balanced / mid-generation',
  newer: 'Newer developing campus',
};

const WEATHER_PREF_MAP: Record<string, string> = {
  cool_winter: 'Cool winters / seasonal weather',
  coastal_humid: 'Coastal / tropical climate',
  warm_dry: 'Warm / dry inland climate',
  adjust: 'Adaptable to any climate',
};

export interface RequestSlaInfo {
  daysSinceSubmitted: number | null;
  daysLabel: string;
  slaStatus: string;
  isOverdue: boolean;
  overdueFlag: 'YES' | 'NO';
}

export interface GeneratedCsvResult {
  mode: DeciderMode;
  statusScopeLabel: string;
  headers: string[];
  previewRows: string[][];
  rowCount: number;
  columnCount: number;
  overdueCount: number;
  legacyRowCount: number;
  missingFieldsSummary: { field: string; count: number }[];
  filename: string;
  csvContent: string;
}

export function parseReviewWindowDays(reviewWindowText?: string): number {
  if (!reviewWindowText) return 2;
  const text = reviewWindowText.trim().toLowerCase();
  const numMatch = text.match(/(\d+(?:\.\d+)?)/);
  if (!numMatch) return 2;
  const num = Number.parseFloat(numMatch[1]);
  if (!Number.isFinite(num) || num <= 0) return 2;
  if (text.includes('hour')) {
    return Math.max(0.25, Math.round((num / 24) * 10) / 10);
  }
  if (text.includes('week')) {
    return Math.round(num * 7 * 10) / 10;
  }
  return Math.max(0.5, num);
}

export function computeRequestSla(
  req: CounsellingRequestRecord,
  slaDaysThreshold: number,
  nowMs = Date.now()
): RequestSlaInfo {
  const submittedMs = getRequestTimestampMs(req.submittedAt);
  if (!submittedMs) {
    return {
      daysSinceSubmitted: null,
      daysLabel: '—',
      slaStatus: 'Unknown timestamp',
      isOverdue: false,
      overdueFlag: 'NO',
    };
  }

  if (req.status === 'sent') {
    const sentMs = getRequestTimestampMs(req.sentAt);
    if (sentMs && sentMs >= submittedMs) {
      const turnaround = Math.max(0, (sentMs - submittedMs) / 86_400_000);
      return {
        daysSinceSubmitted: Number(turnaround.toFixed(1)),
        daysLabel: turnaround.toFixed(1),
        slaStatus: 'Sent (Completed)',
        isOverdue: false,
        overdueFlag: 'NO',
      };
    }
    return {
      daysSinceSubmitted: null,
      daysLabel: '—',
      slaStatus: 'Sent (Completed)',
      isOverdue: false,
      overdueFlag: 'NO',
    };
  }

  const elapsed = Math.max(0, (nowMs - submittedMs) / 86_400_000);
  const rounded = Number(elapsed.toFixed(1));
  if (elapsed > slaDaysThreshold) {
    return {
      daysSinceSubmitted: rounded,
      daysLabel: rounded.toFixed(1),
      slaStatus: `Overdue (> ${slaDaysThreshold}d)`,
      isOverdue: true,
      overdueFlag: 'YES',
    };
  }
  if (elapsed >= Math.max(0.5, slaDaysThreshold - 1)) {
    return {
      daysSinceSubmitted: rounded,
      daysLabel: rounded.toFixed(1),
      slaStatus: 'Due Soon',
      isOverdue: false,
      overdueFlag: 'NO',
    };
  }
  return {
    daysSinceSubmitted: rounded,
    daysLabel: rounded.toFixed(1),
    slaStatus: 'On Track',
    isOverdue: false,
    overdueFlag: 'NO',
  };
}

export function formatStatusLabel(status: CounsellingRequestStatus): string {
  if (status === 'sent') return 'Sent';
  if (status === 'in_review') return 'In Review';
  return 'Pending';
}

export function formatResubmitStateLabel(state: CounsellingResubmitState): string {
  if (state === 'requested') return 'Resubmit Requested';
  if (state === 'allowed') return 'Allowed to Resubmit';
  return 'Locked (None)';
}

function formatCsvTimestamp(value: unknown): string {
  const ms = getRequestTimestampMs(value);
  if (!ms) return '';
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isNonEmptyPref(val: string | undefined): val is string {
  return Boolean(val && val !== 'none' && val !== 'skip' && val.trim() !== '');
}

/** Neutralizes spreadsheet formula injection and applies RFC 4180 quoting. */
export function escapeCsvCell(raw: string): string {
  let val = String(raw ?? '');
  // Prefix dangerous formula starters while leaving safe lists like "1. IISER Pune" untouched.
  if (val.length > 0 && /^[=+\-@\t\r]/.test(val)) {
    val = `'${val}`;
  }
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function formatPreferenceListSingleCell(rows: DisplayPreferenceRow[]): string {
  return rows
    .map(
      (row) =>
        `${row.displayRank}. ${row.displayName}${!row.eligibleMaths ? ' [Not eligible: needs Class 12 Maths]' : ''}`
    )
    .join('\n');
}

function buildCoreHeaders(): string[] {
  return [
    'Student Name',
    'Email ID',
    'Counselling Code',
    'User ID',
    'Mode',
    'Status',
    'Revision #',
    'Resubmit State',
    'Resubmit Requested At',
    'Resubmit Allowed At',
    'Order Adjusted By Admin',
    'Submitted At',
    'Updated At',
    'Sent At',
    'Days Since Submitted',
    'SLA Status',
    'Overdue Flag',
    'Schema Version',
    'Missing / Legacy Fields',
    '1st Subject Priority',
    '1st Subject Preference Order (Final Saved)',
    '2nd Subject Priority',
    '2nd Subject Preference Order',
  ];
}

const SHARED_QUIZ_HEADERS: string[] = [
  'A. Class 12 Maths',
  'B. First Subject Priority',
  'C. Second Subject Priority',
  'D. Career Goal',
  'E. Bhopal B.Tech Branch',
  'F. Branch Flexibility',
  'Science vs Branch Conflict',
  'Degree Format Preference',
  'G. First Priority Rating',
  'H. Institute Importance',
  'I. Near-Home Importance',
  'J. Economics Interest',
  'K. Kolkata CDS Preference',
  'L. Explicit First Picks',
  'L. Condition Accepted',
  'L. Criteria Acknowledged',
  'L. Lower-Rep #1 Placement',
  'B.Tech Off-Branch Note',
  'Subject Interest Ratings',
  'Coding Comfort',
  'Home State',
  'Preferred Region',
  'NIRF Importance',
  'Campus Style',
  'Campus Maturity',
  'Weather Preference',
];

const BEFORE_EXAM_EXTRA_HEADERS: string[] = ['Expected IAT Marks'];

const AFTER_EXAM_EXTRA_HEADERS: string[] = [
  'Category',
  'Exam IAT Marks',
  'Overall CRL Rank',
  'Category Rank',
  'Student Notes / Questions',
  ...AFTER_EXAM_RATING_COLS.map((c) => c.header),
];

function extractExplicitPicksText(modeA: ModeAAnswers): string {
  const pickedIds = modeA.explicitPicks ?? [];
  return pickedIds
    .map((id) => {
      const name = DECIDER_PROGRAMS.find((p) => p.id === id)?.name;
      if (!name) return null;
      const rating = getExplicitPickRating(modeA, id);
      return rating !== null ? `${name} (${rating}/5)` : name;
    })
    .filter((item): item is string => Boolean(item))
    .join(' > ');
}

function detectMissingFields(req: CounsellingRequestRecord): string[] {
  const missing: string[] = [];
  if (!req.modeA.hasClass12Maths) missing.push('A. Class 12 Maths');
  if (!isNonEmptyPref(req.modeA.primarySubject)) missing.push('B. First Subject Priority');
  if (!isNonEmptyPref(req.modeA.careerGoal)) missing.push('D. Career Goal');
  if (!req.modeA.homeState.trim()) missing.push('Home State');
  if (req.mode === 'after_exam') {
    if (!req.modeB.category) missing.push('Category');
    if (!req.modeB.marks.trim()) missing.push('Exam IAT Marks');
  }
  return missing;
}

function buildSharedQuizValues(modeA: ModeAAnswers): string[] {
  const primary = getSubjectLabel(modeA.primarySubject) || '';
  const validSecondaries = modeA.secondarySubjects.filter((s) => s && s !== modeA.primarySubject);
  const secondaryText = validSecondaries.map(getSubjectLabel).filter(Boolean).join(', ');
  const branchLabel = formatBtechBranchLabel(modeA.btechBranch) || '';

  let conflictText = '';
  if (modeA.scienceVsBranchChoice === 'subject' && primary) {
    conflictText = `Chose ${primary} (Science/Default track)`;
  } else if (modeA.scienceVsBranchChoice === 'branch' && branchLabel) {
    conflictText = `Chose B.Tech ${branchLabel} (Engineering track)`;
  }

  const degLabel =
    modeA.degreeTrack && modeA.degreeTrack !== 'all'
      ? formatDegreeTrackLabel(modeA.degreeTrack) || ''
      : '';

  const pickedEntriesText = extractExplicitPicksText(modeA);
  const conditionText =
    pickedEntriesText.length > 0
      ? modeA.explicitPickConditionAccepted === true
        ? 'Accepted'
        : modeA.explicitPickConditionAccepted === false
          ? 'Declined'
          : 'Not confirmed'
      : '';
  const criteriaText =
    pickedEntriesText.length > 0 &&
    modeA.explicitPickConditionAccepted === true &&
    modeA.explicitPickCriteriaAcknowledged === true
      ? 'Yes (ratings 4-5 move strongly; 0-3 do not)'
      : '';
  const placementText =
    pickedEntriesText.length > 0 && modeA.explicitPickConditionAccepted === true
      ? modeA.explicitPickPlacementChoice === 'exact_first'
        ? 'Place exactly #1 (warning confirmed)'
        : modeA.explicitPickPlacementChoice === 'place_at_2'
          ? 'Place at #2, never #1 (warning confirmed)'
          : ''
      : '';

  const explicitRatings = modeA.subjectInterestRatings;
  const ratingSummary = explicitRatings
    ? RATING_SUBJECT_ORDER.filter((entry) => typeof explicitRatings[entry.key] === 'number')
        .map((entry) => `${entry.label}: ${explicitRatings[entry.key]}/5`)
        .join(' | ')
    : '';

  const codingText = isNonEmptyPref(modeA.codingComfort)
    ? CODING_COMFORT_MAP[modeA.codingComfort] ?? ''
    : '';
  const campusStyleText = isNonEmptyPref(modeA.campusSetting)
    ? CAMPUS_STYLE_MAP[modeA.campusSetting] ?? modeA.campusSetting
    : '';
  const campusAgeText = isNonEmptyPref(modeA.campusAgePref)
    ? CAMPUS_AGE_MAP[modeA.campusAgePref] ?? modeA.campusAgePref
    : '';
  const weatherText = isNonEmptyPref(modeA.weatherPref)
    ? WEATHER_PREF_MAP[modeA.weatherPref] ?? modeA.weatherPref
    : '';

  return [
    modeA.hasClass12Maths === 'no' ? 'No' : modeA.hasClass12Maths === 'yes' ? 'Yes' : '',
    primary,
    secondaryText,
    formatCareerGoalLabel(modeA.careerGoal) || '',
    branchLabel,
    formatBtechStrictLabel(modeA.btechBranchStrict) || '',
    conflictText,
    degLabel,
    typeof modeA.firstPriorityStrength === 'number' ? `${modeA.firstPriorityStrength} / 5` : '',
    typeof modeA.instituteImportance === 'number' ? `${modeA.instituteImportance} / 5` : '',
    typeof modeA.nearHomeImportance === 'number' ? `${modeA.nearHomeImportance} / 5` : '',
    formatEconomicsInterestText(modeA.economicsInterest) || '',
    formatCdsPreferenceText(modeA.cdsPreference) || '',
    pickedEntriesText,
    conditionText,
    criteriaText,
    placementText,
    formatBtechFallbackText(modeA.btechFallback) || '',
    ratingSummary,
    codingText,
    modeA.homeState.trim(),
    isNonEmptyPref(modeA.preferredRegion) ? modeA.preferredRegion : '',
    typeof modeA.nirfImportance === 'number' ? `${modeA.nirfImportance} / 5` : '',
    campusStyleText,
    campusAgeText,
    weatherText,
  ];
}

export function generateRequestsCsv(params: {
  requests: CounsellingRequestRecord[];
  mode: DeciderMode;
  statusScopeLabel: string;
  content: PremiumDeciderContent | null;
  reviewWindowText?: string;
}): GeneratedCsvResult {
  const { requests, mode, statusScopeLabel, content, reviewWindowText } = params;
  const slaDays = parseReviewWindowDays(reviewWindowText);
  const nowMs = Date.now();

  const headers = [
    ...buildCoreHeaders(),
    ...SHARED_QUIZ_HEADERS,
    ...(mode === 'before_exam' ? BEFORE_EXAM_EXTRA_HEADERS : AFTER_EXAM_EXTRA_HEADERS),
  ];

  const missingCounter = new Map<string, number>();
  let overdueCount = 0;
  let legacyRowCount = 0;

  const dataRows: string[][] = requests.map((req) => {
    const sla = computeRequestSla(req, slaDays, nowMs);
    if (sla.isOverdue) overdueCount += 1;

    const missingFields = detectMissingFields(req);
    const isLegacySchema = req.schemaVersion < CURRENT_COUNSELLING_REQUEST_SCHEMA_VERSION;
    if (isLegacySchema || missingFields.length > 0) {
      legacyRowCount += 1;
    }
    for (const f of missingFields) {
      missingCounter.set(f, (missingCounter.get(f) ?? 0) + 1);
    }

    // 1st subject final saved order (admin-adjusted > student saved > suggested)
    const effectiveOrder = req.adminCustomOrderIds ?? req.customOrderIds ?? null;
    const primaryEval = evaluateCollegeDecider({
      mode: req.mode,
      modeA: req.modeA,
      modeB: req.modeB,
      tagMatrix: content?.tagMatrix,
      customOrderIds: effectiveOrder,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
    });
    const primaryDisplayRows = buildDisplayRows(primaryEval.ordered, req.modeA);
    const primaryPrefCell = formatPreferenceListSingleCell(primaryDisplayRows);
    const primarySubjectLabel = getSubjectLabel(req.modeA.primarySubject) || '';

    // 2nd subject alternative view (exact match to reportModel.ts lines 414-450)
    let secondSubjectLabel = '';
    let secondPrefCell = '';
    const validSecondSubj = req.modeA.secondarySubjects.find(
      (s) => s && s !== req.modeA.primarySubject
    );
    if (validSecondSubj) {
      const altSubjectKey = validSecondSubj as TagKey;
      secondSubjectLabel = getSubjectLabel(altSubjectKey) || altSubjectKey;
      const altModeA: ModeAAnswers = {
        ...req.modeA,
        primarySubject: altSubjectKey,
        secondarySubjects: [],
        scienceVsBranchChoice: '',
        explicitPicks: [],
      };
      const altEval = evaluateCollegeDecider({
        mode: req.mode,
        modeA: altModeA,
        modeB: req.modeB,
        tagMatrix: content?.tagMatrix,
        customOrderIds: null,
      });
      const altDisplayRows = buildDisplayRows(altEval.ordered, altModeA);
      secondPrefCell = formatPreferenceListSingleCell(altDisplayRows);
    }

    const coreValues = [
      req.studentName || '',
      req.studentEmail || '',
      req.counsellingCode || '',
      req.userId || '',
      req.mode === 'after_exam' ? 'After Exam' : 'Before Exam',
      formatStatusLabel(req.status),
      String(req.revisionNumber),
      formatResubmitStateLabel(req.resubmitState),
      formatCsvTimestamp(req.resubmitRequestedAt),
      formatCsvTimestamp(req.resubmitAllowedAt),
      Array.isArray(req.adminCustomOrderIds) && req.adminCustomOrderIds.length > 0 ? 'Yes' : 'No',
      formatCsvTimestamp(req.submittedAt),
      formatCsvTimestamp(req.updatedAt),
      formatCsvTimestamp(req.sentAt),
      sla.daysLabel,
      sla.slaStatus,
      sla.overdueFlag,
      `v${req.schemaVersion}${isLegacySchema ? ' (legacy)' : ''}`,
      missingFields.join('; '),
      primarySubjectLabel,
      primaryPrefCell,
      secondSubjectLabel,
      secondPrefCell,
    ];

    const sharedValues = buildSharedQuizValues(req.modeA);
    const modeExtraValues =
      mode === 'before_exam'
        ? [req.modeA.expectedMarksBeforeExam.trim() ? `${req.modeA.expectedMarksBeforeExam.trim()} / 240` : '']
        : [
            req.modeB.category || '',
            req.modeB.marks.trim() ? `${req.modeB.marks.trim()} / 240` : '',
            req.modeB.crlRank.trim(),
            req.modeB.categoryRank.trim(),
            req.modeB.notes.trim(),
            ...AFTER_EXAM_RATING_COLS.map((c) => {
              const val = req.modeB.ratings?.[c.key];
              return typeof val === 'number' && val > 0 ? `${val} / 5` : '';
            }),
          ];

    return [...coreValues, ...sharedValues, ...modeExtraValues];
  });

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...dataRows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const today = new Date().toISOString().slice(0, 10);
  const modeSlug = mode === 'after_exam' ? 'after-exam' : 'before-exam';
  const missingFieldsSummary = Array.from(missingCounter.entries())
    .map(([field, count]) => ({ field, count }))
    .sort((a, b) => b.count - a.count);

  return {
    mode,
    statusScopeLabel,
    headers,
    previewRows: dataRows,
    rowCount: dataRows.length,
    columnCount: headers.length,
    overdueCount,
    legacyRowCount,
    missingFieldsSummary,
    filename: `counselling-requests-${modeSlug}-${today}.csv`,
    csvContent: csvLines.join('\r\n'),
  };
}

export function downloadCsvString(csvContent: string, filename: string): void {
  // UTF-8 BOM ensures Excel parses Unicode and multi-line wrapped cells accurately.
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
