/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DEFAULT_ROADMAP_FEATURE_CONFIG,
  MANDATORY_DISCLAIMER_TEXT,
  SYLLABUS_CATALOG,
} from './syllabusContent';
import {
  CheckpointItem,
  ConfidenceCode,
  ExamTrackCode,
  MockExpCode,
  PhaseTimelineItem,
  PlanLengthMonths,
  RestDayCode,
  RoadmapFeatureConfig,
  RoadmapOutputModel,
  RoadmapQuizAnswers,
  StruggleCode,
  StudentStatusCode,
  StudyHoursCode,
  SubjectHourSplit,
  SubjectKey,
  SubjectsStudiedCode,
  SubjectTopicsCard,
  Week1DayTask,
} from './types';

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
  };
}

export function formatAnswersToCode(answers: RoadmapQuizAnswers): string {
  return [
    answers.examTrack,
    answers.planLengthMonths,
    answers.studentStatus,
    answers.subjectsStudied,
    answers.physicsConfidence,
    answers.chemistryConfidence,
    answers.mathsConfidence,
    answers.biologyConfidence,
    answers.weekdayHours,
    answers.weekendHours,
    answers.mockExperience,
    answers.biggestStruggle,
    answers.restDay,
  ].join('');
}

const HOURS_MAP: Record<StudyHoursCode, number> = {
  1: 1.5,
  2: 3.0,
  3: 5.0,
  4: 7.0,
};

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
  // Pure math calculation without relying on local timezone anomalies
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

// Pure function: deterministic distribution of hours rounding to 0.5
function allocateHours(
  totalHours: number,
  weights: { subject: SubjectKey; weight: number; minFloorPct: number }[]
): Record<SubjectKey, number> {
  const result: Record<SubjectKey, number> = {
    physics: 0,
    chemistry: 0,
    maths: 0,
    biology: 0,
  };

  // Step 1: Assign floor hours
  let assignedHours = 0;
  const remainingWeights: { subject: SubjectKey; weight: number }[] = [];

  for (const item of weights) {
    const floorRaw = (totalHours * item.minFloorPct) / 100;
    const floor = Math.max(0.5, Math.round(floorRaw * 2) / 2);
    result[item.subject] = floor;
    assignedHours += floor;
    remainingWeights.push({ subject: item.subject, weight: item.weight });
  }

  // Step 2: Distribute remaining hours
  const pool = Math.max(0, totalHours - assignedHours);
  const totalWeight = remainingWeights.reduce((acc, curr) => acc + curr.weight, 0);

  if (totalWeight > 0 && pool > 0) {
    for (const item of remainingWeights) {
      const shareRaw = (pool * item.weight) / totalWeight;
      const share = Math.round(shareRaw * 2) / 2;
      result[item.subject] += share;
    }
  }

  // Reconcile rounding difference to match exact totalHours
  let currentSum = result.physics + result.chemistry + result.maths + result.biology;
  const sortedByWeight = [...weights].sort((a, b) => b.weight - a.weight);

  while (Math.abs(currentSum - totalHours) >= 0.25) {
    if (currentSum < totalHours) {
      const topSub = sortedByWeight[0].subject;
      result[topSub] = Math.round((result[topSub] + 0.5) * 2) / 2;
      currentSum += 0.5;
    } else {
      // Find a subject that has more than its minimum floor
      const subToReduce =
        sortedByWeight.find((item) => result[item.subject] > 1.0)?.subject ?? sortedByWeight[0].subject;
      result[subToReduce] = Math.max(0.5, Math.round((result[subToReduce] - 0.5) * 2) / 2);
      currentSum -= 0.5;
    }
  }

  return result;
}

/**
 * Pure Deterministic Roadmap Generator
 * No AI calls, no Math.random(), no current Date() inside.
 */
export function generateRoadmap(
  version: number,
  answersCode: string,
  startDateIso: string,
  customConfig?: RoadmapFeatureConfig
): RoadmapOutputModel {
  const config = customConfig ?? DEFAULT_ROADMAP_FEATURE_CONFIG;
  const answers = parseAnswersCode(answersCode) ?? {
    examTrack: 1,
    planLengthMonths: 4,
    studentStatus: 1,
    subjectsStudied: 1,
    physicsConfidence: 2,
    chemistryConfidence: 2,
    mathsConfidence: 2,
    biologyConfidence: 2,
    weekdayHours: 2,
    weekendHours: 2,
    mockExperience: 1,
    biggestStruggle: 1,
    restDay: 2,
  };

  const iatDate = config.examDates.iatDate || '2027-06-06';
  const jeeMainS1End = config.examDates.jeeMainS1End || '2027-01-28';
  const jeeMainS2Start = config.examDates.jeeMainS2Start || '2027-04-02';
  const jeeMainS2End = config.examDates.jeeMainS2End || '2027-04-07';
  const jeeAdvDate = config.examDates.jeeAdvDate || '2027-05-23';
  const neetDate = config.examDates.neetDate || '2027-05-02';

  // 1. Calculate available weekly hours
  const weekdayHours = HOURS_MAP[answers.weekdayHours];
  const weekendHours = HOURS_MAP[answers.weekendHours];
  const activeWeekendDays = answers.restDay === 1 ? 2 : 1;
  const weeklyHours = 5 * weekdayHours + activeWeekendDays * weekendHours;

  // 2. Track & Title
  let trackTitle = 'IAT 2027';
  let multiExamCount = 1;
  if (answers.examTrack === 2) {
    trackTitle = 'IAT 2027 + JEE Main';
    multiExamCount = 2;
  } else if (answers.examTrack === 3) {
    trackTitle = 'IAT 2027 + JEE Main + JEE Advanced';
    multiExamCount = 3;
  } else if (answers.examTrack === 4) {
    trackTitle = 'IAT 2027 + NEET UG';
    multiExamCount = 2;
  }

  // 3. Compression & Dates Calculation
  const nominalDays = answers.planLengthMonths * 30;
  const daysUntilIat = Math.max(7, daysDiff(startDateIso, iatDate));
  let isCompressed = false;
  let compressionNote: string | undefined;

  let totalWeeks = Math.max(1, Math.round(nominalDays / 7));
  let planEndDate = addDaysToIso(startDateIso, nominalDays);

  if (daysUntilIat < nominalDays) {
    isCompressed = true;
    totalWeeks = Math.max(1, Math.round(daysUntilIat / 7));
    planEndDate = iatDate;
    const cutWeeks = Math.max(1, Math.round((nominalDays - daysUntilIat) / 7));
    compressionNote = `Plan compressed by ${cutWeeks} week${cutWeeks > 1 ? 's' : ''} to fit IAT exam date (${formatReadableDate(iatDate)}). Advanced sub-topics and secondary drill sessions were omitted to guarantee core chapters and mock revisions are completed.`;
  }

  const crowdedWarning =
    multiExamCount >= 3 || (answers.examTrack === 2 && answers.subjectsStudied === 2)
      ? 'The last 5 weeks before IAT will be heavily crowded with overlapping revisions. Protect your daily recovery day.'
      : undefined;

  const CONF_LABEL: Record<ConfidenceCode, 'Weak' | 'Moderate' | 'Strong'> = {
    1: 'Weak',
    2: 'Moderate',
    3: 'Strong',
  };

  const CONF_WEIGHT: Record<ConfidenceCode, number> = {
    1: 3.0, // Weak -> more hours for foundation repair
    2: 2.0, // Moderate -> steady practice
    3: 1.2, // Strong -> maintenance & timed drills
  };

  // Foundation subject flags
  const bioIsFoundation = answers.subjectsStudied === 1; // PCM student
  const mathIsFoundation = answers.subjectsStudied === 2; // PCB student

  const pWeight = CONF_WEIGHT[answers.physicsConfidence];
  const cWeight = CONF_WEIGHT[answers.chemistryConfidence];
  const mWeight = mathIsFoundation ? Math.max(CONF_WEIGHT[answers.mathsConfidence], 2.5) : CONF_WEIGHT[answers.mathsConfidence];
  const bWeight = bioIsFoundation ? Math.max(CONF_WEIGHT[answers.biologyConfidence], 2.5) : CONF_WEIGHT[answers.biologyConfidence];

  // 5. Hour splits by phase
  const hasIntermediateExam = answers.examTrack === 2 || answers.examTrack === 3 || answers.examTrack === 4;
  const hourSplits: SubjectHourSplit[] = [];

  if (!hasIntermediateExam) {
    // Single exam (IAT only)
    const alloc = allocateHours(weeklyHours, [
      { subject: 'physics', weight: pWeight, minFloorPct: 10 },
      { subject: 'chemistry', weight: cWeight, minFloorPct: 10 },
      { subject: 'maths', weight: mWeight, minFloorPct: 10 },
      { subject: 'biology', weight: bWeight, minFloorPct: 10 },
    ]);

    hourSplits.push(
      {
        subject: 'physics',
        label: 'Physics',
        confidenceLabel: CONF_LABEL[answers.physicsConfidence],
        hoursPhase1: alloc.physics,
      },
      {
        subject: 'chemistry',
        label: 'Chemistry',
        confidenceLabel: CONF_LABEL[answers.chemistryConfidence],
        hoursPhase1: alloc.chemistry,
      },
      {
        subject: 'maths',
        label: 'Mathematics',
        confidenceLabel: CONF_LABEL[answers.mathsConfidence],
        hoursPhase1: alloc.maths,
        note: mathIsFoundation ? 'Starts with Class 11 NCERT core units' : undefined,
      },
      {
        subject: 'biology',
        label: 'Biology',
        confidenceLabel: CONF_LABEL[answers.biologyConfidence],
        hoursPhase1: alloc.biology,
        note: bioIsFoundation ? 'Starts with Class 11 NCERT core units' : undefined,
      }
    );
  } else if (answers.examTrack === 2 || answers.examTrack === 3) {
    // IAT + JEE Main (or + JEE Adv)
    const allocP1 = allocateHours(weeklyHours, [
      { subject: 'physics', weight: pWeight * 1.5, minFloorPct: 20 },
      { subject: 'chemistry', weight: cWeight * 1.2, minFloorPct: 20 },
      { subject: 'maths', weight: mWeight * 1.5, minFloorPct: 20 },
      { subject: 'biology', weight: 0.5, minFloorPct: 10 }, // 10% floor for IAT Biology
    ]);

    const allocP2 = allocateHours(weeklyHours, [
      { subject: 'physics', weight: pWeight, minFloorPct: 10 },
      { subject: 'chemistry', weight: cWeight, minFloorPct: 10 },
      { subject: 'maths', weight: mWeight, minFloorPct: 10 },
      { subject: 'biology', weight: bioIsFoundation ? 3.5 : bWeight * 1.4, minFloorPct: 15 },
    ]);

    hourSplits.push(
      {
        subject: 'physics',
        label: 'Physics',
        confidenceLabel: CONF_LABEL[answers.physicsConfidence],
        hoursPhase1: allocP1.physics,
        hoursPhase2: allocP2.physics,
      },
      {
        subject: 'chemistry',
        label: 'Chemistry',
        confidenceLabel: CONF_LABEL[answers.chemistryConfidence],
        hoursPhase1: allocP1.chemistry,
        hoursPhase2: allocP2.chemistry,
      },
      {
        subject: 'maths',
        label: 'Mathematics',
        confidenceLabel: CONF_LABEL[answers.mathsConfidence],
        hoursPhase1: allocP1.maths,
        hoursPhase2: allocP2.maths,
      },
      {
        subject: 'biology',
        label: 'Biology',
        confidenceLabel: CONF_LABEL[answers.biologyConfidence],
        hoursPhase1: allocP1.biology,
        hoursPhase2: allocP2.biology,
        note: 'IAT-only (10% floor before JEE; scaled up after)',
        isIatOnly: true,
      }
    );
  } else {
    // IAT + NEET
    const allocP1 = allocateHours(weeklyHours, [
      { subject: 'physics', weight: pWeight * 1.2, minFloorPct: 20 },
      { subject: 'chemistry', weight: cWeight * 1.2, minFloorPct: 20 },
      { subject: 'biology', weight: bWeight * 1.8, minFloorPct: 30 },
      { subject: 'maths', weight: 0.5, minFloorPct: 10 }, // 10% floor for IAT Maths
    ]);

    const allocP2 = allocateHours(weeklyHours, [
      { subject: 'physics', weight: pWeight, minFloorPct: 10 },
      { subject: 'chemistry', weight: cWeight, minFloorPct: 10 },
      { subject: 'maths', weight: mathIsFoundation ? 3.5 : mWeight * 1.4, minFloorPct: 15 },
      { subject: 'biology', weight: bWeight, minFloorPct: 10 },
    ]);

    hourSplits.push(
      {
        subject: 'biology',
        label: 'Biology',
        confidenceLabel: CONF_LABEL[answers.biologyConfidence],
        hoursPhase1: allocP1.biology,
        hoursPhase2: allocP2.biology,
      },
      {
        subject: 'physics',
        label: 'Physics',
        confidenceLabel: CONF_LABEL[answers.physicsConfidence],
        hoursPhase1: allocP1.physics,
        hoursPhase2: allocP2.physics,
      },
      {
        subject: 'chemistry',
        label: 'Chemistry',
        confidenceLabel: CONF_LABEL[answers.chemistryConfidence],
        hoursPhase1: allocP1.chemistry,
        hoursPhase2: allocP2.chemistry,
      },
      {
        subject: 'maths',
        label: 'Mathematics',
        confidenceLabel: CONF_LABEL[answers.mathsConfidence],
        hoursPhase1: allocP1.maths,
        hoursPhase2: allocP2.maths,
        note: 'IAT-only (10% floor before NEET; scaled up after)',
        isIatOnly: true,
      }
    );
  }

  // 6. Timeline Phases Construction (avoid repeating "Phase X:" inside title)
  const timelinePhases: PhaseTimelineItem[] = [];
  const effectiveDays = Math.min(nominalDays, daysUntilIat);

  if (answers.examTrack === 1) {
    const p1End = addDaysToIso(startDateIso, Math.max(3, Math.round(effectiveDays * 0.35)));
    const p2End = addDaysToIso(p1End, Math.max(3, Math.round(effectiveDays * 0.35)));
    const p3End = addDaysToIso(p2End, Math.max(2, Math.round(effectiveDays * 0.15)));

    timelinePhases.push(
      {
        phaseNumber: 1,
        title: 'Diagnose & Repair',
        startDate: startDateIso,
        endDate: p1End,
        focusText: 'Fix foundation gaps, Class 11 core units, formula & terminology journals.',
      },
      {
        phaseNumber: 2,
        title: 'Full Coverage & Mixed Sets',
        startDate: addDaysToIso(p1End, 1),
        endDate: p2End,
        focusText: 'Class 12 syllabus completion, multi-chapter problem sets, timed drills.',
      },
      {
        phaseNumber: 3,
        title: 'Sectional Tests & PYQs',
        startDate: addDaysToIso(p2End, 1),
        endDate: p3End,
        focusText: 'PYQ variations, accuracy error-log audits, and sectional speed benchmarks.',
      },
      {
        phaseNumber: 4,
        title: 'Full Mocks & Final Revision',
        startDate: addDaysToIso(p3End, 1),
        endDate: planEndDate,
        focusText: 'Full 60-question (3-hr) 4-subject mocks, rapid flashcard recall & exam calm.',
        examMarker: `IAT on ${formatReadableDate(iatDate)}`,
      }
    );
  } else if (answers.examTrack === 2 || answers.examTrack === 3) {
    const jeeMainS1Passed = daysDiff(startDateIso, jeeMainS1End) < 0;
    const s1Note = jeeMainS1Passed
      ? `Target JEE Main Session 2 (${formatReadableDateRange(jeeMainS2Start, config.examDates.jeeMainS2End)}).`
      : `First milestone: JEE Main Session 1 (${formatReadableDate(config.examDates.jeeMainS1Start)}).`;

    timelinePhases.push(
      {
        phaseNumber: 1,
        title: 'JEE Main Priority',
        startDate: startDateIso,
        endDate: addDaysToIso(jeeMainS2Start, -1),
        focusText: `Physics, Chemistry, Maths coverage & speed. Biology kept alive at 10% floor. ${s1Note}`,
      },
      {
        phaseNumber: 2,
        title: 'JEE Main Exam Window',
        startDate: jeeMainS2Start,
        endDate: config.examDates.jeeMainS2End,
        focusText: 'Light formula review & rest. Avoid starting unfamiliar heavy chapters.',
        examMarker: `JEE Main S2 (${formatReadableDateRange(jeeMainS2Start, config.examDates.jeeMainS2End)})`,
      }
    );

    if (answers.examTrack === 3) {
      timelinePhases.push(
        {
          phaseNumber: 3,
          title: 'JEE Advanced & Bio Scale-Up',
          startDate: addDaysToIso(jeeMainS2End, 1),
          endDate: jeeAdvDate,
          focusText: 'Multi-concept problem depth for JEE Advanced while scaling NCERT Biology units.',
          examMarker: `JEE Adv (${formatReadableDate(jeeAdvDate)})`,
        },
        {
          phaseNumber: 4,
          title: 'IAT 4-Subject Mocks',
          startDate: addDaysToIso(jeeAdvDate, 1),
          endDate: iatDate,
          focusText: '60-question 4-subject computer mocks, error log consolidation & Bio diagrams.',
          examMarker: `IAT (${formatReadableDate(iatDate)})`,
        }
      );
    } else {
      const midDate = addDaysToIso(jeeMainS2End, Math.max(14, Math.round(daysDiff(jeeMainS2End, iatDate) * 0.65)));
      timelinePhases.push(
        {
          phaseNumber: 3,
          title: 'IAT Biology & Math Extras',
          startDate: addDaysToIso(jeeMainS2End, 1),
          endDate: midDate,
          focusText: 'Biology from NCERT foundations; 3D planes & linear inequalities for Maths.',
        },
        {
          phaseNumber: 4,
          title: 'IAT Mocks & Final Revision',
          startDate: addDaysToIso(midDate, 1),
          endDate: iatDate,
          focusText: 'Full 4-subject IAT mocks, error log audits, and rapid NCERT flashcards.',
          examMarker: `IAT (${formatReadableDate(iatDate)})`,
        }
      );
    }
  } else {
    timelinePhases.push(
      {
        phaseNumber: 1,
        title: 'NEET Priority Build',
        startDate: startDateIso,
        endDate: addDaysToIso(neetDate, -1),
        focusText: 'Intense Biology NCERT recall & PCB problem volume. Maths kept active at 10% floor.',
      },
      {
        phaseNumber: 2,
        title: 'NEET Exam & Transition',
        startDate: neetDate,
        endDate: addDaysToIso(neetDate, 2),
        focusText: 'NEET UG exam day, brief recovery, and switch to equal 4-subject IAT mode.',
        examMarker: `NEET UG (${formatReadableDate(neetDate)}*)`,
      },
      {
        phaseNumber: 3,
        title: 'IAT Maths Foundation Build',
        startDate: addDaysToIso(neetDate, 3),
        endDate: addDaysToIso(iatDate, -14),
        focusText: 'Class 11/12 core Maths (Sets, Vectors, Matrices, Stats) & analytical PCM.',
      },
      {
        phaseNumber: 4,
        title: 'IAT 4-Subject Mocks',
        startDate: addDaysToIso(iatDate, -13),
        endDate: iatDate,
        focusText: 'Full 180-min IAT mocks balancing speed & accuracy across all 4 subjects.',
        examMarker: `IAT (${formatReadableDate(iatDate)})`,
      }
    );
  }

  // 7. Practice Style Note
  let practiceStyleNote =
    'IAT tests conceptual reasoning equally across 4 subjects (15 questions / 60 marks each).';
  if (answers.examTrack === 2) {
    practiceStyleNote =
      'JEE Main emphasizes formula speed; IAT tests deeper cross-topic reasoning across all 4 subjects equally.';
  } else if (answers.examTrack === 3) {
    practiceStyleNote =
      'JEE Main tests speed; JEE Advanced tests multi-concept depth (with on-screen basic calculator); IAT balances all 4 subjects equally.';
  } else if (answers.examTrack === 4) {
    practiceStyleNote =
      'NEET tests rapid NCERT recall (90 Biology Qs); IAT tests conceptual reasoning equally across Physics, Chemistry, Maths & Biology.';
  }

  // 8. "Why this plan" summary
  const struggleLabels: Record<StruggleCode, string> = {
    1: 'conceptual clarity (start chapters with solved NCERT/core examples before timed sets)',
    2: 'speed & pacing (use strict countdown timers during practice blocks)',
    3: 'accuracy & negative marks (end each session by logging every mistake and its cause)',
    4: 'daily consistency (use fixed shorter study blocks with a clear daily stop line)',
  };

  const sortedByPhase1Hours = [...hourSplits].sort((a, b) => b.hoursPhase1 - a.hoursPhase1);
  const topSubjectsNames = sortedByPhase1Hours
    .slice(0, 2)
    .map((s) => s.label)
    .join(' & ');

  const whyThisPlan = `${topSubjectsNames} receive the largest Phase 1 share (${sortedByPhase1Hours[0].hoursPhase1}h and ${sortedByPhase1Hours[1].hoursPhase1}h/wk) based on your ${trackTitle} track and subject confidence. Every session adapts for ${struggleLabels[answers.biggestStruggle]}.`;

  const statusText = answers.studentStatus === 1 ? 'Class 12 (Board Buffers Active)' : 'Dropper (Full-Time Prep)';
  const streamText = answers.subjectsStudied === 1 ? 'PCM' : answers.subjectsStudied === 2 ? 'PCB' : 'PCMB';
  const youSummaryLine = `${trackTitle} · ${answers.planLengthMonths} Months (${totalWeeks} Wks) · ${statusText} · Stream: ${streamText} · Total: ${weeklyHours}h/week`;

  // 9. Weekly Suggested & Daily Suggested Models
  const restDayLabel =
    answers.restDay === 2 ? 'Sunday' : answers.restDay === 3 ? 'Saturday' : 'None (Light review on Sunday)';

  const mockRhythmText =
    answers.mockExperience === 1
      ? 'Start with 1 short 30-min sectional test every weekend; move to full 3-hr mocks in Phase 3.'
      : answers.mockExperience === 2
        ? 'Take 1 timed topic/sectional test weekly plus 1 full mock every alternate weekend.'
        : 'Take 1 full 3-hr mock every active weekend and spend 60 mins logging mistakes in your error book.';

  const statusRhythmText =
    answers.studentStatus === 1
      ? 'During Feb–March school board weeks, pause new JEE/IAT extras and keep only 30–45 mins daily NCERT recall.'
      : 'Maintain fixed morning and afternoon desk blocks matching exam slot hours (9 AM–12 PM).';

  const weeklySummary = {
    totalWeeklyHours: weeklyHours,
    weekdayHoursPerDay: weekdayHours,
    weekendHoursPerDay: weekendHours,
    activeWeekendDays,
    restDayLabel,
    weeklyRhythmNotes: [
      `Target ${weeklyHours}h focused self-study per week (${weekdayHours}h × 5 weekdays + ${weekendHours}h × ${activeWeekendDays} weekend day${activeWeekendDays > 1 ? 's' : ''}).`,
      mockRhythmText,
      statusRhythmText,
    ],
    missedDayRule:
      'Never quit the plan after a missed day. Shift incomplete chapters to your weekend catch-up slot; if >3 days behind, reduce extra problem counts rather than skipping core concepts.',
  };

  // Daily Suggested Breakdown (exact match to weekdayHours)
  const weekdayBlocks = (() => {
    if (weekdayHours <= 1.5) {
      return [
        {
          blockLabel: 'Block 1 (Concept + Core Qs)',
          durationLabel: '1.0h',
          focusArea: `${sortedByPhase1Hours[0].label}: theory notes + 12 solved problems.`,
        },
        {
          blockLabel: 'Block 2 (Quick Recall / 2nd Subject)',
          durationLabel: '0.5h',
          focusArea: `${sortedByPhase1Hours[1].label} or Foundation subject NCERT revision & error log.`,
        },
      ];
    }
    if (weekdayHours <= 3.0) {
      return [
        {
          blockLabel: 'Block 1 (Primary Focus)',
          durationLabel: '1.5h',
          focusArea: `${sortedByPhase1Hours[0].label}: core concept study + 15–20 practice questions.`,
        },
        {
          blockLabel: 'Block 2 (Secondary Focus)',
          durationLabel: '1.0h',
          focusArea: `${sortedByPhase1Hours[1].label}: chapter examples & problem drill.`,
        },
        {
          blockLabel: 'Block 3 (Daily Recall / Foundation)',
          durationLabel: '0.5h',
          focusArea: `Formula flashcards + ${sortedByPhase1Hours[3].label} NCERT basics.`,
        },
      ];
    }
    if (weekdayHours <= 5.0) {
      return [
        {
          blockLabel: 'Block 1 (Primary Subject Depth)',
          durationLabel: '2.0h',
          focusArea: `${sortedByPhase1Hours[0].label}: complete 1 sub-topic + 25 mixed problems.`,
        },
        {
          blockLabel: 'Block 2 (Secondary Subject Practice)',
          durationLabel: '2.0h',
          focusArea: `${sortedByPhase1Hours[1].label} & ${sortedByPhase1Hours[2].label}: alternating theory & problem drills.`,
        },
        {
          blockLabel: 'Block 3 (4th Subject + Error Log)',
          durationLabel: '1.0h',
          focusArea: `${sortedByPhase1Hours[3].label} foundation NCERT + mistake review.`,
        },
      ];
    }
    return [
      {
        blockLabel: 'Block 1 (Morning Heavy Concept)',
        durationLabel: '2.5h',
        focusArea: `${sortedByPhase1Hours[0].label}: deep derivations & level-2 problems.`,
      },
      {
        blockLabel: 'Block 2 (Afternoon Problem Drill)',
        durationLabel: '2.5h',
        focusArea: `${sortedByPhase1Hours[1].label} & ${sortedByPhase1Hours[2].label}: timed problem sets.`,
      },
      {
        blockLabel: 'Block 3 (Foundation / 4th Subject)',
        durationLabel: '1.5h',
        focusArea: `${sortedByPhase1Hours[3].label} NCERT reading & diagram mastery.`,
      },
      {
        blockLabel: 'Block 4 (Nightly Review)',
        durationLabel: '0.5h',
        focusArea: 'Error journal audit & formula flashcard check before sleep.',
      },
    ];
  })();

  const dailySuggested = {
    weekdayTitle: `Weekday Routine (Mon–Fri · ${weekdayHours}h/day)`,
    weekdayBlocks,
    weekendTitle: `Active Weekend Routine (${weekendHours}h/day)`,
    weekendSummary:
      answers.mockExperience === 1
        ? `Spend ${Math.max(1, Math.round((weekendHours * 0.5) * 2) / 2)}h revising weekday chapters + 0.5h sectional mini-test + remaining time in error analysis & catch-up.`
        : `Spend 1.5h on timed sectional/full mock testing, 1.0h deep mistake logging, and ${Math.max(0.5, weekendHours - 2.5)}h clearing any pending weekly backlog.`,
    restDayRule:
      answers.restDay === 1
        ? 'No full off-day chosen: keep Sunday strictly to light formula revision & clearing backlogs so burnout does not build.'
        : `${restDayLabel} is your Recovery & Buffer Day: zero heavy new syllabus; use up to 1 hour only if catching up on missed weekday tasks.`,
  };

  // 10. Subject Cards (Full readable descriptions, zero hidden ellipsis)
  const subjectOrder: SubjectKey[] = ['physics', 'chemistry', 'maths', 'biology'];
  const subjectCards: SubjectTopicsCard[] = subjectOrder.map((subKey) => {
    const catalog = SYLLABUS_CATALOG[subKey];
    const split = hourSplits.find((h) => h.subject === subKey);
    const hoursText = split
      ? split.hoursPhase2 !== undefined && split.hoursPhase2 !== split.hoursPhase1
        ? `Ph1: ${split.hoursPhase1}h/wk → Ph2: ${split.hoursPhase2}h/wk`
        : `${split.hoursPhase1}h / week`
      : '3h / week';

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
    const trimmedExtras = extras.slice(0, 3);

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
    const trimmedNotAsked = notAsked.slice(0, 2);

    let foundationNote: string | undefined;
    if (subKey === 'biology' && bioIsFoundation) {
      foundationNote = 'PCM student note: Start from Class 11 NCERT Diversity, Cell & Physiology for high-yield IAT marks.';
    } else if (subKey === 'maths' && mathIsFoundation) {
      foundationNote = 'PCB student note: Prioritize Sets, Matrices, Determinants, Vectors & Statistics first.';
    }

    const labels: Record<SubjectKey, string> = {
      physics: 'Physics',
      chemistry: 'Chemistry',
      maths: 'Mathematics',
      biology: 'Biology',
    };

    return {
      subject: subKey,
      label: labels[subKey],
      hoursText,
      studyOnce,
      extras: trimmedExtras,
      notAsked: trimmedNotAsked,
      foundationNote,
    };
  });

  // 11. Sample Week 1 (Day-by-Day Mon–Sun dynamically scaled to exact daily hours & priorities)
  const restDayName = answers.restDay === 2 ? 'Sunday' : answers.restDay === 3 ? 'Saturday' : null;
  const doneSuffix =
    answers.biggestStruggle === 2
      ? 'solved under strict timer'
      : answers.biggestStruggle === 3
        ? 'errors logged in mistake book'
        : answers.biggestStruggle === 4
          ? 'completed in distraction-free block'
          : 'core solved examples checked';

  // Split weekday hours cleanly into 2 parts (primary + secondary)
  const pSlot = Math.max(0.5, Math.round((weekdayHours * 0.6) * 2) / 2);
  const sSlot = Math.max(0.5, Math.round((weekdayHours - pSlot) * 2) / 2);

  // Determine starter chapters per track/stream
  const isNeetTrack = answers.examTrack === 4;
  const isJeeTrack = answers.examTrack === 2 || answers.examTrack === 3;

  const starterBySubject: Record<SubjectKey, string[]> = {
    physics: ['Kinematics & Vectors', 'Laws of Motion & Friction'],
    chemistry: ['Mole Concept & Stoichiometry', 'Atomic Structure & Bonding'],
    maths: mathIsFoundation
      ? ['Sets, Relations & Basic Inequalities', 'Matrices & Determinants basics']
      : ['Functions & Quadratics', 'Sequences & Series'],
    biology: bioIsFoundation
      ? ['Biological Classification (NCERT)', 'Cell: The Unit of Life']
      : ['Diversity & Cell Biology', 'Human Physiology Core'],
  };

  const daySchedulePairs: { day: string; subA: SubjectKey; chA: string; subB: SubjectKey; chB: string }[] = isNeetTrack
    ? [
        { day: 'Monday', subA: 'biology', chA: starterBySubject.biology[0], subB: 'physics', chB: starterBySubject.physics[0] },
        { day: 'Tuesday', subA: 'chemistry', chA: starterBySubject.chemistry[0], subB: 'biology', chB: starterBySubject.biology[1] },
        { day: 'Wednesday', subA: 'physics', chA: starterBySubject.physics[1], subB: 'chemistry', chB: starterBySubject.chemistry[1] },
        { day: 'Thursday', subA: 'biology', chA: 'Biomolecules & Cell Cycle', subB: 'physics', chB: 'Kinematics Graphs & Problems' },
        { day: 'Friday', subA: 'chemistry', chA: 'Organic General Principles', subB: 'maths', chB: starterBySubject.maths[0] },
      ]
    : isJeeTrack
      ? [
          { day: 'Monday', subA: 'physics', chA: starterBySubject.physics[0], subB: 'chemistry', chB: starterBySubject.chemistry[0] },
          { day: 'Tuesday', subA: 'maths', chA: starterBySubject.maths[0], subB: 'physics', chB: starterBySubject.physics[1] },
          { day: 'Wednesday', subA: 'chemistry', chA: starterBySubject.chemistry[1], subB: 'maths', chB: starterBySubject.maths[1] },
          { day: 'Thursday', subA: 'physics', chA: 'Work, Energy & Power', subB: 'maths', chB: 'Complex Numbers / Calculus Prep' },
          { day: 'Friday', subA: 'chemistry', chA: 'GOC & Periodicity', subB: 'biology', chB: starterBySubject.biology[0] },
        ]
      : [
          { day: 'Monday', subA: sortedByPhase1Hours[0].subject, chA: starterBySubject[sortedByPhase1Hours[0].subject][0], subB: sortedByPhase1Hours[1].subject, chB: starterBySubject[sortedByPhase1Hours[1].subject][0] },
          { day: 'Tuesday', subA: sortedByPhase1Hours[2].subject, chA: starterBySubject[sortedByPhase1Hours[2].subject][0], subB: sortedByPhase1Hours[0].subject, chB: starterBySubject[sortedByPhase1Hours[0].subject][1] },
          { day: 'Wednesday', subA: sortedByPhase1Hours[1].subject, chA: starterBySubject[sortedByPhase1Hours[1].subject][1], subB: sortedByPhase1Hours[3].subject, chB: starterBySubject[sortedByPhase1Hours[3].subject][0] },
          { day: 'Thursday', subA: sortedByPhase1Hours[0].subject, chA: 'NCERT Solved Examples + Core PYQs', subB: sortedByPhase1Hours[2].subject, chB: starterBySubject[sortedByPhase1Hours[2].subject][1] },
          { day: 'Friday', subA: sortedByPhase1Hours[3].subject, chA: starterBySubject[sortedByPhase1Hours[3].subject][1], subB: sortedByPhase1Hours[1].subject, chB: 'Formula & Reaction Sheet Audit' },
        ];

  const subTitle: Record<SubjectKey, string> = {
    physics: 'Physics',
    chemistry: 'Chemistry',
    maths: 'Maths',
    biology: 'Biology',
  };

  const weekdayProblemCount = weekdayHours <= 1.5 ? 12 : weekdayHours <= 3 ? 20 : weekdayHours <= 5 ? 30 : 40;

  const week1Days: Week1DayTask[] = [
    ...daySchedulePairs.map((entry) => ({
      dayName: entry.day,
      hoursLabel: `${weekdayHours}h`,
      planText: `${subTitle[entry.subA]}: ${entry.chA} (${pSlot}h) + ${subTitle[entry.subB]}: ${entry.chB} (${sSlot}h)`,
      doneWhenText: `${weekdayProblemCount} questions practiced & ${doneSuffix}`,
    })),
    // Saturday
    restDayName === 'Saturday'
      ? {
          dayName: 'Saturday',
          hoursLabel: 'Rest / Buffer',
          planText: 'Scheduled Rest & Mental Recovery (optional 1h backlog buffer only if needed).',
          doneWhenText: 'Zero pending tasks; refreshed for Sunday study',
          isRest: true,
        }
      : {
          dayName: 'Saturday',
          hoursLabel: `${weekendHours}h`,
          planText:
            answers.mockExperience === 1
              ? `Weekly Revision (${Math.max(0.5, weekendHours - 1)}h) + 30-min Sectional Mini-Test + Error Review (0.5h)`
              : `Cumulative Problem Drill (${Math.max(0.5, weekendHours - 1.5)}h) + Timed Topic Test & Mistake Audit (1.5h)`,
          doneWhenText: 'Test score analyzed & weak sub-topics marked',
        },
    // Sunday
    restDayName === 'Sunday'
      ? {
          dayName: 'Sunday',
          hoursLabel: 'Rest / Buffer',
          planText: 'Scheduled Rest & Mental Recovery (optional 1h backlog catch-up only if behind).',
          doneWhenText: 'Week 1 complete; desk reset for Week 2',
          isRest: true,
        }
      : {
          dayName: 'Sunday',
          hoursLabel: `${weekendHours}h`,
          planText: `Mixed 4-Subject Recap (${Math.max(0.5, weekendHours - 1)}h) + Weekly Formula Audit & Backlog Clear (1h)`,
          doneWhenText: 'Week 1 notes consolidated; ready for Week 2',
        },
  ];

  // 12. Checkpoints
  const cp1Date = addDaysToIso(startDateIso, Math.max(7, Math.round(effectiveDays * 0.3)));
  const cp2Date = addDaysToIso(startDateIso, Math.max(14, Math.round(effectiveDays * 0.7)));

  const checkpoints: CheckpointItem[] = [
    {
      dateText: formatReadableDate(cp1Date),
      adviceText:
        'Audit your mistake journal. For any chapter below 60% accuracy, redo NCERT solved examples before moving forward.',
    },
    {
      dateText: formatReadableDate(cp2Date),
      adviceText:
        'Verify full 3-hour mock pacing. Ensure all 4 subjects receive balanced attempts in IAT simulations.',
    },
  ];

  const wasTruncatedToFit = false;

  // 13. Syllabus status notes
  const syllabusStatusNotes: string[] = [];
  if (config.examDates.iatSyllabusPending) {
    syllabusStatusNotes.push('IAT 2027 syllabus pending official bulletin (using 2026 NCERT rationalized list).');
  }
  if (config.examDates.jeeAdvSyllabusPending && answers.examTrack === 3) {
    syllabusStatusNotes.push('JEE Advanced 2027 brochure pending (using IIT Delhi outline & 2026 topics).');
  }
  if (config.examDates.neetProvisional && answers.examTrack === 4) {
    syllabusStatusNotes.push('NEET UG 2 May 2027 date is provisional.');
  }

  const officialLinks = [
    { label: 'IAT Portal', url: config.examDates.officialLinks.iat },
  ];
  if (answers.examTrack === 2 || answers.examTrack === 3) {
    officialLinks.push({ label: 'JEE Main', url: config.examDates.officialLinks.jeeMain });
  }
  if (answers.examTrack === 3) {
    officialLinks.push({ label: 'JEE Adv', url: config.examDates.officialLinks.jeeAdv });
  }
  if (answers.examTrack === 4) {
    officialLinks.push({ label: 'NEET UG', url: config.examDates.officialLinks.neet });
  }

  return {
    engineVersion: version || 1,
    codeString: answersCode,
    startDate: startDateIso,
    endDate: planEndDate,
    totalWeeks,
    trackTitle,
    isCompressed,
    compressionNote,
    crowdedWarning,
    whyThisPlan,
    practiceStyleNote,
    youSummaryLine,
    weeklySummary,
    dailySuggested,
    hourSplits,
    timelinePhases,
    subjectCards,
    week1Days,
    checkpoints,
    disclaimer: MANDATORY_DISCLAIMER_TEXT,
    wasTruncatedToFit,
    syllabusStatusNotes,
    officialLinks,
    contentVersionLabel: config.contentVersionLabel || 'Content v1 · Draft checked 28 Dec 2026',
  };
}
