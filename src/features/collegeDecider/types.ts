export type DeciderMode = 'before_exam' | 'after_exam';

export type TagKey = 'bio' | 'che' | 'phy' | 'mat' | 'env' | 'cs' | 'eng' | 'eco';

export type RegionName = 'North' | 'East' | 'West' | 'Central' | 'South';

export type MattersMoreOption = 'Branch' | 'Institute' | 'Home' | 'Equal';

export type TrackPreference = 'bs_ms' | 'btech' | 'bs_econ' | 'all' | 'none' | 'skip';

export type CampusSettingPref = 'legacy' | 'tech_growth' | 'scenic_quiet' | 'no_pref' | 'none' | 'skip';

export type EconomicsInterestPref =
  | 'first_priority'
  | 'interested_with_subjects'
  | 'backup_only'
  | 'no_economics'
  | 'skip'
  | '';

export type CdsPreference = 'yes_prefer' | 'open_mix' | 'no_pure_science' | 'skip' | '';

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

export interface CounsellingHelperContent {
  floatGuide: string;
  freezeGuide: string;
  rejectGuide: string;
  withdrawGuide: string;
  seatAcceptanceFeeNote: string;
  documentChecklist: string[];
  deadlines: { label: string; dateText: string }[];
  roundTips: string[];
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
  secondarySubjects: TagKey[]; // up to 2
  degreeTrack: TrackPreference | '';
  economicsInterest: EconomicsInterestPref;
  cdsPreference: CdsPreference;
  btechFallback: BtechFallbackPref;
  expectedMarksBeforeExam: string; // 0..240 reported by student in Before Exam
  careerGoal: 'research_phd' | 'tech_data' | 'finance_policy' | 'exploring' | 'none' | 'skip' | '';
  codingComfort: 'love' | 'learn' | 'basic' | 'lab' | 'none' | 'skip' | '';
  campusSetting: CampusSettingPref | '';
  preferredRegion: RegionName | 'Anywhere' | 'none' | 'skip' | '';
  homeState: string;
  distancePref: 'same_state' | 'nearby_state' | 'anywhere' | 'none' | 'skip' | '';
  weatherPref: 'cool_winter' | 'coastal_humid' | 'warm_dry' | 'adjust' | 'none' | 'skip' | '';
  nirfImportance: number | 'none' | 'skip' | ''; // 1..5
  campusAgePref: 'settled' | 'balanced' | 'newer' | 'none' | 'skip' | '';
  mattersMore: MattersMoreOption | 'none' | 'skip' | '';
}

export interface ModeBAnswers {
  studentName: string;
  category: 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS' | 'PwD' | 'KM' | '';
  marks: string; // 0..240 exact marks scored in exam
  crlRank: string;
  categoryRank: string;
  ratings: Record<TagKey, number>; // 1..5
  notes: string;
}

export interface DeciderSessionState {
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  customOrderIds: number[] | null;
  saveToCloudAgreed: boolean | null;
  helpfulFeedback: 'yes' | 'partly' | 'no' | '';
  updatedAtIso: string;
}

export type ChanceLabel = 'Likely' | 'Borderline' | 'Unlikely' | 'Not estimated';

export interface ScoredProgramResult {
  program: ProgramMeta;
  fitScore: number;
  confidencePct: number;
  eligibleMaths: boolean;
  reasons: string[];
  chanceLabel: ChanceLabel | null;
  chanceDetail: string | null;
  closingRankText: string | null;
  targetMarksText: string | null;
}

export interface DeciderEvaluationResult {
  ordered: ScoredProgramResult[];
  suggestedOrderIds: number[];
  activeOrderIds: number[];
  notices: string[];
  nirfReminder: boolean;
  mathsExcludedCount: number;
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
  updatedAt?: unknown;
}
