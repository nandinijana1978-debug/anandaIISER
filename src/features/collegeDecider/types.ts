export type DeciderMode = 'before_exam' | 'after_exam';

export type TagKey = 'bio' | 'che' | 'phy' | 'mat' | 'env' | 'cs' | 'eng' | 'eco';

export type DeciderTrack = 'economics' | 'data_science' | 'engineering' | 'science_default';

export type RegionName = 'North' | 'East' | 'West' | 'Central' | 'South';

export type MattersMoreOption = 'Branch' | 'Institute' | 'Home' | 'Equal';

export type TrackPreference = 'bs_ms' | 'btech' | 'bs_econ' | 'all' | 'none' | 'skip';

export type CampusSettingPref = 'legacy' | 'tech_growth' | 'scenic_quiet' | 'no_pref' | 'none' | 'skip';

export type CareerGoalPref =
  | 'research_phd'
  | 'tech_data'
  | 'engineering'
  | 'finance_policy'
  | 'exploring'
  | 'none'
  | 'skip'
  | '';

export type BtechBranchChoice =
  | 'dse'
  | 'eecs'
  | 'chem'
  | 'any'
  | 'not_interested'
  | 'none'
  | 'skip'
  | '';

export type BtechBranchStrictPref = 'only_this' | 'other_fine' | 'skip' | '';

export type ScienceVsBranchPref = 'subject' | 'branch' | '';

export type EconomicsInterestPref =
  | 'want'
  | 'open'
  | 'not_interested'
  // Legacy enum values kept accepted for backward-compatible migration
  | 'first_priority'
  | 'interested_with_subjects'
  | 'backup_only'
  | 'no_economics'
  | 'skip'
  | '';

export type CdsPreference =
  | 'open_cds'
  | 'only_pure_bsms'
  // Legacy enum values kept accepted for backward-compatible migration
  | 'yes_prefer'
  | 'open_mix'
  | 'no_pure_science'
  | 'skip'
  | '';

export type BtechFallbackPref =
  | 'take_btech_any'
  | 'prefer_bsms_instead'
  | 'only_desired_branch'
  | 'skip'
  | '';

export type DeciderAccessMode = 'subscribers_only' | 'subscribers_and_selected' | 'all_verified';

export interface DeciderAccessConfig {
  accessMode: DeciderAccessMode;
  allowedUserIds: string[];
  updatedBy?: string;
  updatedAt?: unknown;
}

export type TagScoreMatrix = Record<number, Record<TagKey, number>>;

export interface ProgramMeta {
  id: number;
  name: string;
  shortName: string;
  campus: string;
  state: string;
  region: RegionName;
  mathsRequired: boolean;
  degreeGroup: 'bs_ms' | 'btech' | 'bs_econ';
  legacyTier: 'settled' | 'mid' | 'newer';
  climateTag: 'cool_winter' | 'coastal_humid' | 'warm_dry';
  campusStyle: 'legacy' | 'tech_growth' | 'scenic_quiet';
}

export interface ProgramPremiumCard {
  id: number;
  whatItOffers: string;
  researchAreas: string[];
  goodFor: string;
  checkBeforeChoosing: string;
  campusTip: string;
}

export interface SubjectStrengthNudgeConfig {
  enabled: boolean;
  /** Optional 0–5 strength rating per programme ID (1–13) and subject tag. Unset or 3 = neutral. */
  scores: Record<number, Partial<Record<TagKey, number>>>;
}

export interface CounsellingHelperContent {
  floatGuide: string;
  freezeGuide: string;
  rejectGuide: string;
  withdrawGuide: string;
  seatAcceptanceFeeNote: string;
  documentChecklist: string[];
  deadlines: { label: string; dateText: string }[];
  roundTips: string[];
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
  subjectStrengthNudge?: SubjectStrengthNudgeConfig;
}

export interface PremiumDeciderContent {
  version: number;
  verified2027: boolean;
  unverifiedBannerText: string;
  tagMatrix: TagScoreMatrix;
  programCards: Record<number, ProgramPremiumCard>;
  counselling: CounsellingHelperContent;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface ModeAAnswers {
  hasClass12Maths: 'yes' | 'no' | '';
  primarySubject: TagKey | 'none' | 'skip' | '';
  secondarySubjects: TagKey[]; // Question C (excluding B)
  careerGoal: CareerGoalPref;
  btechBranch: BtechBranchChoice; // Question E
  btechBranchStrict: BtechBranchStrictPref; // Question F
  scienceVsBranchChoice: ScienceVsBranchPref; // Conflict question
  firstPriorityStrength: number | 'skip' | ''; // Question G (1..5, default 3)
  instituteImportance: number | 'skip' | ''; // Question H (1..5, default 3)
  nearHomeImportance: number | 'skip' | ''; // Question I (1..5, default 3)
  economicsInterest: EconomicsInterestPref; // Question J
  cdsPreference: CdsPreference; // Question K
  explicitPicks?: number[]; // Question L (up to 3 programme IDs)
  explicitPickRatings?: Record<number, number>; // Rating 0..5 keyed by programme ID
  explicitPickConditionAccepted?: boolean | null; // null/undefined for legacy unconfirmed picks
  explicitPickCriteriaAcknowledged?: boolean;
  explicitPickPlacementChoice?: 'exact_first' | 'place_at_2' | '';
  explicitPickSubWarningAck?: boolean;
  // Kept for BS-MS only check & legacy non-ordering PDF context
  degreeTrack: TrackPreference | '';
  btechFallback: BtechFallbackPref;
  expectedMarksBeforeExam: string; // 0..240 reported by student in Before Exam
  codingComfort: 'love' | 'learn' | 'basic' | 'lab' | 'none' | 'skip' | '';
  campusSetting: CampusSettingPref | '';
  preferredRegion: RegionName | 'Anywhere' | 'none' | 'skip' | '';
  homeState: string;
  distancePref: 'same_state' | 'nearby_state' | 'anywhere' | 'none' | 'skip' | '';
  weatherPref: 'cool_winter' | 'coastal_humid' | 'warm_dry' | 'adjust' | 'none' | 'skip' | '';
  nirfImportance: number | 'none' | 'skip' | ''; // 1..5 (context only)
  campusAgePref: 'settled' | 'balanced' | 'newer' | 'none' | 'skip' | '';
  /** Explicit 1–5 interest ratings entered by the student (absent for legacy records — never invented). */
  subjectInterestRatings?: Partial<Record<'bio' | 'che' | 'phy' | 'mat' | 'cs', number>>;
  mattersMore: MattersMoreOption | 'none' | 'skip' | '';
}

export interface ModeBAnswers {
  studentName: string;
  category: 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS' | 'PwD' | 'KM' | '';
  marks: string; // 0..240 exact marks scored in exam
  crlRank: string;
  categoryRank: string;
  ratings: Record<TagKey, number>; // 1..5 (default 3)
  notes: string;
}

export interface DeciderSessionState {
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
  customOrderRulesVersion?: number | null;
  saveToCloudAgreed: boolean | null;
  archiveConsentVersion?: string;
  helpfulFeedback: 'yes' | 'partly' | 'no' | '';
  counsellingCode?: string;
  beforeExamCode?: string;
  afterExamCode?: string;
  updatedAtIso: string;
}

export type ChanceLabel = 'Likely' | 'Borderline' | 'Less likely, but possible' | 'Not estimated';

export interface ScoredProgramResult {
  program: ProgramMeta;
  fitScore: number;
  confidencePct: number;
  eligibleMaths: boolean;
  reasons: string[];
  ruleMoved?: boolean;
  defaultRank?: number;
  chanceLabel: ChanceLabel | null;
  chanceDetail: string | null;
  closingRankText: string | null;
  targetMarksText: string | null;
}

export interface CappedPickNotice {
  programId: number;
  programName: string;
  keptPosition: number;
  message: string;
}

export interface DeciderEvaluationResult {
  track: DeciderTrack;
  ordered: ScoredProgramResult[];
  suggestedOrderIds: number[];
  activeOrderIds: number[];
  notices: string[];
  nearHomeNote: string | null;
  nirfReminder: boolean;
  mathsExcludedCount: number;
  cappedPickNotices?: CappedPickNotice[];
  marksLockApplied?: boolean;
  repLockApplied?: boolean;
  ratingContradictionNote?: string | null;
}

export interface DeciderSubmissionRecord {
  ownerId: string;
  studentName: string;
  mode: DeciderMode;
  homeState: string;
  hasClass12Maths: boolean;
  category: string;
  marks: number | null;
  expectedMarks: number | null;
  crlRank: string;
  mattersMore: string;
  economicsInterest: string;
  cdsPreference: string;
  btechFallback: string;
  finalOrderIds: number[];
  notes: string;
  modeASummary: Record<string, string>;
  ratings: Record<TagKey, number>;
  counsellingCode?: string;
  beforeExamCode?: string;
  afterExamCode?: string;
  updatedAt?: unknown;
}

export interface DeciderUsageRecord {
  userId: string;
  studentName: string;
  email: string;
  usedCollegeDecider: boolean;
  pdfDownloaded: boolean;
  adminSeen: boolean;
  lastUsedAt?: unknown;
}

export interface DeciderCodeRecord {
  userId: string;
  beforeExamBaseCode?: string;
  beforeExamNumber?: number;
  beforeExamEditCount?: number;
  beforeExamLatestCode?: string;
  afterExamBaseCode?: string;
  afterExamNumber?: number;
  afterExamEditCount?: number;
  afterExamLatestCode?: string;
  legacyCode?: string;
  updatedAt?: unknown;
}

export interface DeciderModeCounters {
  beforeExamIssued: number;
  afterExamIssued: number;
}
