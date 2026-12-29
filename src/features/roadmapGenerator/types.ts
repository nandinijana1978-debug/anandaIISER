/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ExamTrackCode = 1 | 2 | 3 | 4;
// 1 = IAT only
// 2 = IAT + JEE Main
// 3 = IAT + JEE Advanced (full IAT + JEE Main + JEE Advanced track)
// 4 = Legacy IAT + NEET (kept strictly for reading older stored student documents)

export type PlanLengthMonths = 3 | 4 | 5;
export type StudentStatusCode = 1 | 2; // 1 = Class 12, 2 = Dropper
export type SubjectsStudiedCode = 1 | 2 | 3; // 1 = PCM, 2 = PCB, 3 = PCMB
export type ConfidenceCode = 1 | 2 | 3; // 1 = weak, 2 = okay, 3 = strong
export type StudyHoursCode = 1 | 2 | 3 | 4; // Legacy buckets: 1 = 1.5h, 2 = 3h, 3 = 5h, 4 = 7h
export type MockExpCode = 1 | 2 | 3; // 1 = none, 2 = a few, 3 = regular
export type StruggleCode = 1 | 2 | 3 | 4; // 1 = concepts, 2 = speed, 3 = accuracy, 4 = consistency
export type RestDayCode = 1 | 2 | 3; // 1 = none, 2 = Sunday, 3 = Saturday

export type SubjectKey = 'physics' | 'chemistry' | 'maths' | 'biology';
export type DailyFormatId = 'two-per-day' | 'two-plus-recall' | 'all-four';
export type StudyDaysPerWeek = 5 | 6 | 7;

export interface CustomExamDatesInput {
  iatDate?: string; // YYYY-MM-DD
  jeeMainS1?: string; // YYYY-MM-DD
  jeeMainS2?: string; // YYYY-MM-DD
  jeeAdvDate?: string; // YYYY-MM-DD
}

export interface RoadmapQuizAnswers {
  examTrack: ExamTrackCode;
  planLengthMonths: PlanLengthMonths;
  studentStatus: StudentStatusCode;
  subjectsStudied: SubjectsStudiedCode;
  // Legacy confidence digits (kept synchronized for 13-char code compatibility)
  physicsConfidence: ConfidenceCode;
  chemistryConfidence: ConfidenceCode;
  mathsConfidence: ConfidenceCode;
  biologyConfidence: ConfidenceCode;
  // Legacy hour buckets (derived from numeric currentDailyHours on v2)
  weekdayHours: StudyHoursCode;
  weekendHours: StudyHoursCode;
  mockExperience: MockExpCode;
  biggestStruggle: StruggleCode;
  restDay: RestDayCode;

  // v2 Extended Inputs
  weakSubjects?: SubjectKey[]; // empty array = None / Fairly even
  currentDailyHours?: number; // e.g. 2..10
  targetDailyHours?: number; // e.g. 6..10
  studyDaysPerWeek?: StudyDaysPerWeek; // 5 | 6 | 7
  preferredFormat?: DailyFormatId;
  boardExamStart?: string; // YYYY-MM-DD (Class 12 optional)
  boardExamEnd?: string; // YYYY-MM-DD (Class 12 optional)
  customExamDates?: CustomExamDatesInput;
}

export interface RoadmapExamDatesConfig {
  iatDate: string; // YYYY-MM-DD
  iatSyllabusPending: boolean;
  mockSprintDays?: number; // Days before IAT for mock sprint (default 21)
  defaultBoardStart?: string; // Default Class 12 Board window start YYYY-MM-DD
  defaultBoardEnd?: string; // Default Class 12 Board window end YYYY-MM-DD
  jeeMainS1Start: string;
  jeeMainS1End: string;
  jeeMainS2Start: string;
  jeeMainS2End: string;
  jeeMainS2RegistrationClosedNote: string;
  jeeMainSyllabusPending: boolean;
  jeeAdvDate: string;
  jeeAdvOrganizer: string;
  jeeAdvSyllabusPending: boolean;
  neetDate: string;
  neetProvisional: boolean;
  neetSyllabusPending: boolean;
  officialLinks: {
    iat: string;
    jeeMain: string;
    jeeAdv: string;
    neet: string;
  };
}

export interface RoadmapFeatureConfig {
  enabled: boolean;
  seasonLabel: string;
  contentVersionLabel: string;
  examDates: RoadmapExamDatesConfig;
  updatedBy: string;
  updatedAt: string;
}

export interface StudentRoadmapDoc {
  v: number; // 1 (rules enforce v == 1; extended v2 inputs serialized cleanly into `p`)
  a: string; // 13-character summary code
  d: string; // start date YYYY-MM-DD
  t: unknown; // server timestamp
  seen: boolean;
  p: string; // compact v2 extension payload (empty in legacy v1)
  refId?: string; // Final formatted reference ID: RG-NSI-<YY>-<NAME4>-<SEQ4>[-ED-<N>]
  baseRefId?: string; // Immutable base ID: RG-NSI-<YY>-<NAME4>-<SEQ4>
  seq?: number; // Monotonic 1-based student sequence number
  ed?: number; // Edit revision counter (0 for original, +1 per edit/retake)
  name?: string; // Student display name stored at save time
}

export interface StudentRoadmapRecord extends StudentRoadmapDoc {
  uid: string;
  userEmail?: string;
  userDisplayName?: string;
}

export interface SubjectHourSplit {
  subject: SubjectKey;
  label: string;
  isWeakSelected: boolean;
  priorityTag: 'Weak Priority' | 'Maintenance' | 'Foundation' | 'Balanced';
  confidenceLabel: 'Weak' | 'Moderate' | 'Strong';
  comfortPlainLabel: string;
  targetWeeklyHours: number;
  currentWeeklyHours: number;
  dailyFormatHoursLabel: string; // Tailored to student's chosen daily format
  dailyTwoSubjectHours: string;
  dailyAllFourHours: string;
  hoursPhase1: number;
  hoursPhase2?: number;
  note: string;
  isMaintenanceBlock?: boolean;
  isIatOnly?: boolean;
}

export interface PhaseTimelineItem {
  phaseNumber: number;
  title: string;
  startDate: string;
  endDate: string;
  focusText: string;
  examMarker?: string;
  isBoardWindow?: boolean;
}

export interface TimelineMilestonePin {
  id: string;
  markerKey: string; // e.g. '1', '2', '3' for point pins or 'B1', 'B2' for span bands
  label: string;
  dateText: string;
  dateIso: string;
  endDateIso?: string;
  percentStart: number; // 0..100
  percentEnd?: number; // for range spans (e.g. Board Exam Window / Mock Sprint)
  kind: 'start' | 'board' | 'jee_main' | 'jee_adv' | 'mock_phase' | 'iat';
  isCustom?: boolean;
}

export interface RampStepPoint {
  weekNumber: number;
  dateLabel: string;
  hoursPerDay: number;
  isBoardPlateau: boolean;
  note: string;
}

export interface SubjectTopicsCard {
  subject: SubjectKey;
  label: string;
  hoursText: string;
  priorityTag: string;
  studyOnce: string[];
  extras: string[];
  notAsked: string[];
  foundationNote?: string;
}

export interface Week1DayTask {
  dayName: string;
  hoursLabel: string;
  primarySubject?: SubjectKey;
  secondarySubject?: SubjectKey;
  subjectsInvolved: SubjectKey[];
  planText: string;
  doneWhenText: string;
  isRest?: boolean;
  isBoardPause?: boolean;
}

export interface DemoWeekPlan {
  weekNumber: 1 | 2;
  title: string;
  subtitle: string;
  dailyHoursLabel: string;
  days: Week1DayTask[];
}

export interface WeeklyChapterPlanRow {
  weekNumber: number;
  dateRangeLabel: string;
  phaseLabel: string;
  dailyHoursLabel: string;
  weeklyHoursTotal: number;
  isBoardPlateau: boolean;
  isMockSprint: boolean;
  physicsChapter: string;
  chemistryChapter: string;
  mathsChapter: string;
  biologyChapter: string;
  weeklyTargetCheck: string;
}

export interface DailyFormatOption {
  id: DailyFormatId;
  title: string;
  badge: 'Selected' | 'Recommended' | 'Alternative' | 'Less Recommended';
  isChosen: boolean;
  dailySplitExample: string;
  summary: string;
  bestFor: string;
}

export interface CheckpointItem {
  dateText: string;
  adviceText: string;
}

export interface WeeklySummaryModel {
  totalWeeklyHours: number;
  currentDailyHours: number;
  weekdayHoursPerDay: number;
  weekendHoursPerDay: number;
  activeWeekendDays: number;
  targetWeeklyHours: number;
  activeStudyDaysPerWeek: StudyDaysPerWeek;
  targetDailyCapHours: number;
  preferredFormat: DailyFormatId;
  preferredFormatLabel: string;
  restDayLabel: string;
  weakSubjectsLabels: string[];
  boardWindowLabel?: string;
  weeklyRhythmNotes: string[];
  missedDayRule: string;
}

export interface DailySuggestedBlock {
  blockLabel: string;
  durationLabel: string;
  focusArea: string;
}

export interface DailySuggestedModel {
  weekdayTitle: string;
  weekdayBlocks: DailySuggestedBlock[];
  weekendTitle: string;
  weekendSummary: string;
  restDayRule: string;
}

export interface StudyHourRampGuidance {
  recommendedBenchmarkLabel: string;
  currentDailyHours: number;
  targetDailyHours: number;
  currentWeekdayHours: number;
  currentWeekendHours: number;
  weekdayGapHours: number;
  weekendGapHours: number;
  weeksToTarget: number;
  hasBoardPlateau: boolean;
  boardPlateauSummary?: string;
  headline: string;
  suggestionSummary: string;
  weeklyStepPath: string;
  rampSteps: RampStepPoint[];
  autonomyNote: string;
}

export interface RoadmapOutputModel {
  engineVersion: number;
  seasonLabel: string;
  referenceId: string;
  codeString: string;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  trackCode: ExamTrackCode;
  trackTitle: string;
  trackBadgeLabel: string;
  isCompressed: boolean;
  compressionNote?: string;
  crowdedWarning?: string;
  whyThisPlan: string;
  practiceStyleNote: string;
  youSummaryLine: string;
  keyDatesSummary: { label: string; dateText: string; isCustom?: boolean }[];
  timelineMilestones: TimelineMilestonePin[];
  weeklySummary: WeeklySummaryModel;
  studyHourRamp: StudyHourRampGuidance;
  formatOptions: DailyFormatOption[];
  dailySuggested: DailySuggestedModel;
  hourSplits: SubjectHourSplit[];
  timelinePhases: PhaseTimelineItem[];
  subjectCards: SubjectTopicsCard[];
  week1Days: Week1DayTask[];
  demoWeeks: DemoWeekPlan[];
  weeklyChapterPlan: WeeklyChapterPlanRow[];
  demoPlanNotice: string;
  checkpoints: CheckpointItem[];
  disclaimer: string;
  wasTruncatedToFit: boolean;
  syllabusStatusNotes: string[];
  officialLinks: { label: string; url: string }[];
  contentVersionLabel: string;
}
