/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ExamTrackCode = 1 | 2 | 3 | 4;
// 1 = IAT only
// 2 = IAT + JEE Main
// 3 = IAT + JEE Main + JEE Advanced
// 4 = IAT + NEET

export type PlanLengthMonths = 3 | 4 | 5;
export type StudentStatusCode = 1 | 2; // 1 = Class 12, 2 = Dropper
export type SubjectsStudiedCode = 1 | 2 | 3; // 1 = PCM, 2 = PCB, 3 = PCMB
export type ConfidenceCode = 1 | 2 | 3; // 1 = weak, 2 = okay, 3 = strong
export type StudyHoursCode = 1 | 2 | 3 | 4; // 1 = under 2h (1.5), 2 = about 3h (3), 3 = about 5h (5), 4 = over 6h (7)
export type MockExpCode = 1 | 2 | 3; // 1 = none, 2 = a few, 3 = regular
export type StruggleCode = 1 | 2 | 3 | 4; // 1 = concepts, 2 = speed, 3 = accuracy, 4 = consistency
export type RestDayCode = 1 | 2 | 3; // 1 = none, 2 = Sunday, 3 = Saturday

export interface RoadmapQuizAnswers {
  examTrack: ExamTrackCode;
  planLengthMonths: PlanLengthMonths;
  studentStatus: StudentStatusCode;
  subjectsStudied: SubjectsStudiedCode;
  physicsConfidence: ConfidenceCode;
  chemistryConfidence: ConfidenceCode;
  mathsConfidence: ConfidenceCode;
  biologyConfidence: ConfidenceCode;
  weekdayHours: StudyHoursCode;
  weekendHours: StudyHoursCode;
  mockExperience: MockExpCode;
  biggestStruggle: StruggleCode;
  restDay: RestDayCode;
}

export interface RoadmapExamDatesConfig {
  iatDate: string; // YYYY-MM-DD (e.g. '2027-06-06')
  iatSyllabusPending: boolean;
  jeeMainS1Start: string; // '2027-01-20'
  jeeMainS1End: string; // '2027-01-28'
  jeeMainS2Start: string; // '2027-04-02'
  jeeMainS2End: string; // '2027-04-07'
  jeeMainS2RegistrationClosedNote: string;
  jeeMainSyllabusPending: boolean;
  jeeAdvDate: string; // '2027-05-23'
  jeeAdvOrganizer: string; // 'IIT Delhi'
  jeeAdvSyllabusPending: boolean;
  neetDate: string; // '2027-05-02'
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
  enabled: boolean; // default false
  seasonLabel: string; // e.g. '2027'
  contentVersionLabel: string; // e.g. 'Content v1 · Draft checked 28 Dec 2026'
  examDates: RoadmapExamDatesConfig;
  updatedBy: string;
  updatedAt: string; // ISO string or firestore timestamp representation
}

export interface StudentRoadmapDoc {
  v: number; // engine version (1)
  a: string; // 13-character code e.g. "1412231323122"
  d: string; // start date YYYY-MM-DD
  t: unknown; // server timestamp
  seen: boolean;
  p: string; // progress, compact string (empty in v1)
}

export interface StudentRoadmapRecord extends StudentRoadmapDoc {
  uid: string;
  userEmail?: string;
  userDisplayName?: string;
}

export type SubjectKey = 'physics' | 'chemistry' | 'maths' | 'biology';

export interface SubjectHourSplit {
  subject: SubjectKey;
  label: string;
  confidenceLabel: 'Weak' | 'Moderate' | 'Strong';
  hoursPhase1: number;
  hoursPhase2?: number; // if split across exams
  note?: string;
  isIatOnly?: boolean;
}

export interface PhaseTimelineItem {
  phaseNumber: number;
  title: string;
  startDate: string;
  endDate: string;
  focusText: string;
  examMarker?: string;
}

export interface SubjectTopicsCard {
  subject: SubjectKey;
  label: string;
  hoursText: string;
  studyOnce: string[]; // Core shared
  extras: string[]; // Track-specific depth
  notAsked: string[]; // Excluded from IAT
  foundationNote?: string;
}

export interface Week1DayTask {
  dayName: string;
  hoursLabel: string;
  planText: string;
  doneWhenText: string;
  isRest?: boolean;
}

export interface CheckpointItem {
  dateText: string;
  adviceText: string;
}

export interface WeeklySummaryModel {
  totalWeeklyHours: number;
  weekdayHoursPerDay: number;
  weekendHoursPerDay: number;
  activeWeekendDays: number;
  restDayLabel: string;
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

export interface RoadmapOutputModel {
  engineVersion: number;
  codeString: string;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  trackTitle: string;
  isCompressed: boolean;
  compressionNote?: string;
  crowdedWarning?: string;
  whyThisPlan: string;
  practiceStyleNote: string;
  youSummaryLine: string;
  weeklySummary: WeeklySummaryModel;
  dailySuggested: DailySuggestedModel;
  hourSplits: SubjectHourSplit[];
  timelinePhases: PhaseTimelineItem[];
  subjectCards: SubjectTopicsCard[];
  week1Days: Week1DayTask[];
  checkpoints: CheckpointItem[];
  disclaimer: string;
  wasTruncatedToFit: boolean;
  syllabusStatusNotes: string[];
  officialLinks: { label: string; url: string }[];
  contentVersionLabel: string;
}
