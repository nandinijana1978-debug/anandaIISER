import { DECIDER_PROGRAMS } from './programs';
import type { ModeAAnswers, ModeBAnswers } from './types';
import {
  hasActiveWebsiteAccess,
  type CounsellingRequestRecord,
} from './workflowService';

export interface DiffComparableSubmission {
  studentName: string;
  counsellingCode: string;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
}

export interface AnswerDiffRow {
  field: string;
  previousVal: string;
  nextVal: string;
}

const PROGRAM_NAME_BY_ID = new Map(DECIDER_PROGRAMS.map((p) => [p.id, p.shortName || p.name]));

function formatVal(val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if (Array.isArray(val)) return val.length === 0 ? '—' : val.join(', ');
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

function formatProgramIdList(ids: number[] | null | undefined): string {
  if (!ids || ids.length === 0) return '—';
  return ids.map((id) => PROGRAM_NAME_BY_ID.get(id) ?? `#${id}`).join(' → ');
}

function formatRatingsMap(map: Record<string, number> | undefined | null): string {
  if (!map || typeof map !== 'object') return '—';
  const entries = Object.entries(map)
    .filter(([, v]) => typeof v === 'number')
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '—';
  return entries.map(([k, v]) => `${k.toUpperCase()}: ${v}`).join(', ');
}

function formatPickRatingsMap(map: Record<number, number> | undefined | null): string {
  if (!map || typeof map !== 'object') return '—';
  const entries = Object.entries(map)
    .filter(([, v]) => typeof v === 'number')
    .sort(([a], [b]) => Number(a) - Number(b));
  if (entries.length === 0) return '—';
  return entries
    .map(([id, v]) => `${PROGRAM_NAME_BY_ID.get(Number(id)) ?? `#${id}`}: ${v}`)
    .join(', ');
}

export function buildAnswerDiffRows(
  prev: DiffComparableSubmission,
  next: DiffComparableSubmission
): AnswerDiffRow[] {
  const rows: AnswerDiffRow[] = [];
  const push = (field: string, a: string, b: string) => {
    if (a !== b) rows.push({ field, previousVal: a, nextVal: b });
  };
  push('Student Name', formatVal(prev.studentName), formatVal(next.studentName));
  push('Home State', formatVal(prev.modeA.homeState), formatVal(next.modeA.homeState));
  push('Class 12 Maths', formatVal(prev.modeA.hasClass12Maths), formatVal(next.modeA.hasClass12Maths));
  push('Primary Subject', formatVal(prev.modeA.primarySubject), formatVal(next.modeA.primarySubject));
  push(
    'Secondary Subjects',
    formatVal(prev.modeA.secondarySubjects),
    formatVal(next.modeA.secondarySubjects)
  );
  push('Career Goal', formatVal(prev.modeA.careerGoal), formatVal(next.modeA.careerGoal));
  push('B.Tech Branch', formatVal(prev.modeA.btechBranch), formatVal(next.modeA.btechBranch));
  push(
    'B.Tech Strictness',
    formatVal(prev.modeA.btechBranchStrict),
    formatVal(next.modeA.btechBranchStrict)
  );
  push('B.Tech Fallback', formatVal(prev.modeA.btechFallback), formatVal(next.modeA.btechFallback));
  push(
    'Science vs Branch',
    formatVal(prev.modeA.scienceVsBranchChoice),
    formatVal(next.modeA.scienceVsBranchChoice)
  );
  push('Matters More', formatVal(prev.modeA.mattersMore), formatVal(next.modeA.mattersMore));
  push(
    '1st Priority Strength',
    formatVal(prev.modeA.firstPriorityStrength),
    formatVal(next.modeA.firstPriorityStrength)
  );
  push(
    'Institute Importance',
    formatVal(prev.modeA.instituteImportance),
    formatVal(next.modeA.instituteImportance)
  );
  push(
    'Near Home Importance',
    formatVal(prev.modeA.nearHomeImportance),
    formatVal(next.modeA.nearHomeImportance)
  );
  push(
    'Economics Interest',
    formatVal(prev.modeA.economicsInterest),
    formatVal(next.modeA.economicsInterest)
  );
  push('CDS Preference', formatVal(prev.modeA.cdsPreference), formatVal(next.modeA.cdsPreference));
  push('Degree Track', formatVal(prev.modeA.degreeTrack), formatVal(next.modeA.degreeTrack));
  push('Coding Comfort', formatVal(prev.modeA.codingComfort), formatVal(next.modeA.codingComfort));
  push('Campus Setting', formatVal(prev.modeA.campusSetting), formatVal(next.modeA.campusSetting));
  push('Preferred Region', formatVal(prev.modeA.preferredRegion), formatVal(next.modeA.preferredRegion));
  push('Distance Pref', formatVal(prev.modeA.distancePref), formatVal(next.modeA.distancePref));
  push('Weather Pref', formatVal(prev.modeA.weatherPref), formatVal(next.modeA.weatherPref));
  push('NIRF Importance', formatVal(prev.modeA.nirfImportance), formatVal(next.modeA.nirfImportance));
  push('Campus Age Pref', formatVal(prev.modeA.campusAgePref), formatVal(next.modeA.campusAgePref));
  push(
    'Explicit Picks',
    formatProgramIdList(prev.modeA.explicitPicks),
    formatProgramIdList(next.modeA.explicitPicks)
  );
  push(
    'Explicit Pick Ratings',
    formatPickRatingsMap(prev.modeA.explicitPickRatings),
    formatPickRatingsMap(next.modeA.explicitPickRatings)
  );
  push(
    'Subject Interest Ratings',
    formatRatingsMap(prev.modeA.subjectInterestRatings as Record<string, number> | undefined),
    formatRatingsMap(next.modeA.subjectInterestRatings as Record<string, number> | undefined)
  );
  push(
    'Expected Marks (Before Exam)',
    formatVal(prev.modeA.expectedMarksBeforeExam),
    formatVal(next.modeA.expectedMarksBeforeExam)
  );
  push('Category', formatVal(prev.modeB.category), formatVal(next.modeB.category));
  push('Exam Marks', formatVal(prev.modeB.marks), formatVal(next.modeB.marks));
  push('CRL Rank', formatVal(prev.modeB.crlRank), formatVal(next.modeB.crlRank));
  push('Category Rank', formatVal(prev.modeB.categoryRank), formatVal(next.modeB.categoryRank));
  push(
    'Subject Ratings (Mode B)',
    formatRatingsMap(prev.modeB.ratings as Record<string, number>),
    formatRatingsMap(next.modeB.ratings as Record<string, number>)
  );
  push('Student Notes', formatVal(prev.modeB.notes), formatVal(next.modeB.notes));
  push(
    'Custom Preference Order',
    formatProgramIdList(prev.customOrderIds),
    formatProgramIdList(next.customOrderIds)
  );
  return rows;
}

export function isAppliedNeedsReview(req: CounsellingRequestRecord): boolean {
  return (
    req.resubmitState === 'none' &&
    req.resubmitOutcome === 'applied' &&
    req.status !== 'sent' &&
    !hasActiveWebsiteAccess(req)
  );
}

export function isInResubmitQueue(req: CounsellingRequestRecord): boolean {
  return (
    req.resubmitState === 'requested' ||
    req.resubmitState === 'allowed' ||
    isAppliedNeedsReview(req)
  );
}

export interface AdminRequestStageTheme {
  stageLabel: string;
  isResubmitted: boolean;
  hasStagedAnswers: boolean;
  appliedNeedsReview: boolean;
  cardClass: string;
  originBadgeLabel: string;
  originBadgeClass: string;
  reviewButtonLabel: string;
  reviewButtonClass: string;
  allowButtonLabel: string;
  allowButtonClass: string;
  showAllowButtonOnCard: boolean;
}

export function getAdminRequestStageTheme(req: CounsellingRequestRecord): AdminRequestStageTheme {
  const isResubmitted = req.revisionNumber > 1;
  const hasStagedAnswers = Boolean(req.pendingResubmitData);
  const appliedNeedsReview = isAppliedNeedsReview(req);
  const originBadgeLabel = isResubmitted
    ? `Resubmitted · Rev #${req.revisionNumber}`
    : 'First-Time · Rev #1';
  const originBadgeClass = isResubmitted
    ? 'bg-violet-500/20 border-violet-400/40 text-violet-200'
    : 'bg-blue-500/15 border-blue-400/35 text-blue-200';

  if (req.resubmitState === 'requested' && hasStagedAnswers) {
    return {
      stageLabel: 'Quiz Answers Resubmitted — Ready to Apply',
      isResubmitted,
      hasStagedAnswers: true,
      appliedNeedsReview: false,
      cardClass: 'bg-sky-950/35 border-sky-400/45 hover:border-sky-300/65',
      originBadgeLabel,
      originBadgeClass,
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-white/[0.1] hover:bg-white/[0.18] text-white border border-white/[0.16]',
      allowButtonLabel: 'Review & Apply Quiz Answers',
      allowButtonClass: 'bg-sky-600 border-sky-400/60 hover:bg-sky-500 text-white',
      showAllowButtonOnCard: true,
    };
  }

  if (req.resubmitState === 'requested') {
    return {
      stageLabel: 'Outside Resubmit Requested — No New Answers Yet',
      isResubmitted,
      hasStagedAnswers: false,
      appliedNeedsReview: false,
      cardClass: 'bg-amber-950/28 border-amber-400/45 hover:border-amber-300/65',
      originBadgeLabel,
      originBadgeClass,
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-white/[0.1] hover:bg-white/[0.18] text-white border border-white/[0.16]',
      allowButtonLabel: 'Unlock Editing for Student',
      allowButtonClass: 'bg-amber-500/25 border-amber-400/50 hover:bg-amber-500/35 text-amber-100',
      showAllowButtonOnCard: true,
    };
  }

  if (req.resubmitState === 'allowed') {
    return {
      stageLabel: 'Editing Unlocked — Waiting for Student',
      isResubmitted,
      hasStagedAnswers: false,
      appliedNeedsReview: false,
      cardClass: 'bg-emerald-950/28 border-emerald-400/40 hover:border-emerald-300/60',
      originBadgeLabel,
      originBadgeClass,
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-emerald-600 hover:bg-emerald-500 text-white',
      allowButtonLabel: 'Unlock Editing',
      allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
      showAllowButtonOnCard: false,
    };
  }

  if (appliedNeedsReview) {
    return {
      stageLabel: 'New Quiz Answers Applied — Review & Grant Access',
      isResubmitted: true,
      hasStagedAnswers: false,
      appliedNeedsReview: true,
      cardClass: 'bg-violet-950/38 border-violet-400/55 hover:border-violet-300/75',
      originBadgeLabel: `Resubmitted · Rev #${req.revisionNumber}`,
      originBadgeClass: 'bg-violet-500/25 border-violet-400/50 text-violet-100',
      reviewButtonLabel: 'Review & Grant Access',
      reviewButtonClass: 'bg-violet-600 hover:bg-violet-500 text-white',
      allowButtonLabel: 'Unlock Editing Again',
      allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
      showAllowButtonOnCard: false,
    };
  }

  if (req.status === 'pending' && isResubmitted) {
    return {
      stageLabel: 'Resubmitted — Pending Review',
      isResubmitted: true,
      hasStagedAnswers: false,
      appliedNeedsReview: false,
      cardClass: 'bg-violet-950/32 border-violet-400/45 hover:border-violet-300/65',
      originBadgeLabel: `Resubmitted · Rev #${req.revisionNumber}`,
      originBadgeClass: 'bg-violet-500/25 border-violet-400/45 text-violet-100',
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-violet-600 hover:bg-violet-500 text-white',
      allowButtonLabel: 'Unlock Editing',
      allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
      showAllowButtonOnCard: true,
    };
  }

  if (req.status === 'pending') {
    return {
      stageLabel: 'First-Time Submission — Pending Review',
      isResubmitted: false,
      hasStagedAnswers: false,
      appliedNeedsReview: false,
      cardClass: 'bg-blue-950/22 border-blue-400/30 hover:border-blue-300/50',
      originBadgeLabel: 'First-Time · Rev #1',
      originBadgeClass: 'bg-blue-500/20 border-blue-400/40 text-blue-100',
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-blue-600 hover:bg-blue-500 text-white',
      allowButtonLabel: 'Unlock Editing',
      allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
      showAllowButtonOnCard: true,
    };
  }

  if (req.status === 'sent') {
    return {
      stageLabel: 'Sent',
      isResubmitted,
      hasStagedAnswers: false,
      appliedNeedsReview: false,
      cardClass: 'bg-black/30 border-emerald-400/25 hover:border-emerald-400/45',
      originBadgeLabel,
      originBadgeClass,
      reviewButtonLabel: 'Review',
      reviewButtonClass: 'bg-blue-600 hover:bg-blue-500 text-white',
      allowButtonLabel: 'Unlock Editing',
      allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
      showAllowButtonOnCard: true,
    };
  }

  return {
    stageLabel: 'In Review',
    isResubmitted,
    hasStagedAnswers: false,
    appliedNeedsReview: false,
    cardClass: isResubmitted
      ? 'bg-violet-950/22 border-violet-400/30 hover:border-violet-300/50'
      : 'bg-black/30 border-white/[0.12] hover:border-white/25',
    originBadgeLabel,
    originBadgeClass,
    reviewButtonLabel: 'Review',
    reviewButtonClass: isResubmitted
      ? 'bg-violet-600 hover:bg-violet-500 text-white'
      : 'bg-blue-600 hover:bg-blue-500 text-white',
    allowButtonLabel: 'Unlock Editing',
    allowButtonClass: 'bg-white/[0.05] border-white/[0.12] hover:bg-white/[0.1] text-zinc-300',
    showAllowButtonOnCard: true,
  };
}

export interface StudentApprovalStageTheme {
  shellClass: string;
  stageBadgeLabel: string;
  stageBadgeClass: string;
  originBadgeLabel: string | null;
  originBadgeClass: string;
  primaryButtonClass: string;
}

export function getStudentApprovalStageTheme(
  activeReq: CounsellingRequestRecord | null,
  hasDraftChanges: boolean
): StudentApprovalStageTheme {
  if (!activeReq) {
    return {
      shellClass: 'bg-[#F4F5F7] border-[#CBD5E1]',
      stageBadgeLabel: 'Ready to Submit',
      stageBadgeClass: 'bg-blue-50 border-blue-200 text-blue-800',
      originBadgeLabel: null,
      originBadgeClass: '',
      primaryButtonClass:
        'bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45',
    };
  }

  const rs = activeReq.resubmitState ?? 'none';
  const outcome = activeReq.resubmitOutcome ?? 'none';
  const isResubmitted = activeReq.revisionNumber > 1;
  const hasStaged = Boolean(activeReq.pendingResubmitData);

  if (rs === 'allowed') {
    return {
      shellClass: 'bg-emerald-50/80 border-emerald-300',
      stageBadgeLabel: 'Resubmit Unlocked',
      stageBadgeClass: 'bg-emerald-600 border-emerald-700 text-white',
      originBadgeLabel: isResubmitted ? `Resubmitted · Rev #${activeReq.revisionNumber}` : 'First-Time · Rev #1',
      originBadgeClass: isResubmitted
        ? 'bg-violet-100 border-violet-300 text-violet-900'
        : 'bg-blue-100 border-blue-200 text-blue-900',
      primaryButtonClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    };
  }

  if (hasDraftChanges || (rs === 'requested' && hasStaged)) {
    return {
      shellClass: 'bg-sky-50/85 border-sky-300',
      stageBadgeLabel: rs === 'requested' ? 'New Answers Sent' : 'Edited Answers Ready',
      stageBadgeClass: 'bg-sky-700 border-sky-800 text-white',
      originBadgeLabel: isResubmitted ? `Resubmitted · Rev #${activeReq.revisionNumber}` : 'First-Time · Rev #1',
      originBadgeClass: isResubmitted
        ? 'bg-violet-100 border-violet-300 text-violet-900'
        : 'bg-blue-100 border-blue-200 text-blue-900',
      primaryButtonClass: 'bg-sky-700 hover:bg-sky-800 text-white',
    };
  }

  if (rs === 'requested') {
    return {
      shellClass: 'bg-amber-50/85 border-amber-300',
      stageBadgeLabel: 'Unlock Requested',
      stageBadgeClass: 'bg-amber-600 border-amber-700 text-white',
      originBadgeLabel: isResubmitted ? `Resubmitted · Rev #${activeReq.revisionNumber}` : 'First-Time · Rev #1',
      originBadgeClass: isResubmitted
        ? 'bg-violet-100 border-violet-300 text-violet-900'
        : 'bg-blue-100 border-blue-200 text-blue-900',
      primaryButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    };
  }

  if (outcome === 'declined' || outcome === 'revoked') {
    return {
      shellClass: 'bg-rose-50/75 border-rose-300',
      stageBadgeLabel: outcome === 'declined' ? 'Resubmit Declined' : 'Unlock Withdrawn',
      stageBadgeClass: 'bg-rose-600 border-rose-700 text-white',
      originBadgeLabel: isResubmitted ? `Resubmitted · Rev #${activeReq.revisionNumber}` : 'First-Time · Rev #1',
      originBadgeClass: isResubmitted
        ? 'bg-violet-100 border-violet-300 text-violet-900'
        : 'bg-blue-100 border-blue-200 text-blue-900',
      primaryButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    };
  }

  if (isResubmitted) {
    return {
      shellClass: 'bg-violet-50/80 border-violet-300',
      stageBadgeLabel: outcome === 'applied' ? 'Resubmit Applied' : 'Resubmitted Revision',
      stageBadgeClass: 'bg-violet-700 border-violet-800 text-white',
      originBadgeLabel: `Resubmitted · Rev #${activeReq.revisionNumber}`,
      originBadgeClass: 'bg-violet-100 border-violet-300 text-violet-900',
      primaryButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    };
  }

  return {
    shellClass: 'bg-blue-50/55 border-blue-200',
    stageBadgeLabel: 'First-Time Submitted',
    stageBadgeClass: 'bg-blue-700 border-blue-800 text-white',
    originBadgeLabel: 'First-Time · Rev #1',
    originBadgeClass: 'bg-blue-100 border-blue-200 text-blue-900',
    primaryButtonClass: 'bg-amber-600 hover:bg-amber-700 text-white',
  };
}
