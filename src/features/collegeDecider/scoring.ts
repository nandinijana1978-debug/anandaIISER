import {
  calculateApproximateOverallRank,
  evaluateProgramStanding,
  parseRange,
  PREDICTOR_PROGRAMS,
  type MarksRankPoint,
  type PredictorProgram,
} from '../../data/rankPredictorData';
import {
  CURRENT_DECIDER_RULES_VERSION,
  DECIDER_PROGRAMS,
  DEFAULT_PREFERENCE_ORDER_IDS,
  HOME_STATE_IISER_NAME,
  INDIAN_STATES_AND_UTS,
  STATE_NEIGHBOURS,
} from './programs';
import { buildDisplayRows, getIneligibleDisplayRange } from './displayRows';
import {
  getExplicitPickRating,
  isHighReputationProgram,
  MAX_EXPLICIT_PICKS,
} from './explicitPickRules';
import type {
  BtechBranchChoice,
  CappedPickNotice,
  CdsPreference,
  ChanceLabel,
  DeciderEvaluationResult,
  DeciderMode,
  DeciderTrack,
  EconomicsInterestPref,
  ModeAAnswers,
  ModeBAnswers,
  ProgramMeta,
  RegionName,
  ScoredProgramResult,
  TagKey,
  TagScoreMatrix,
} from './types';

type SupportedRankCategory = 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS';

const BTECH_IDS = [10, 9, 11] as const;

export const LOWER_PICK_NOTE =
  'Your chosen college may appear lower in this suggested list than you expected. This can happen with newer BS-MS campuses (for example, IISER Tirupati or IISER Berhampur). You may list it higher on the official portal if you truly prefer it. If you genuinely want a specific college, keep it as high as possible in your priority list and freeze it once you get it, if you are happy to stop further upgrades.';

const RATING_SUBJECT_LABELS: Record<'bio' | 'che' | 'phy' | 'mat' | 'cs', string> = {
  bio: 'Biology',
  che: 'Chemistry',
  phy: 'Physics',
  mat: 'Mathematics',
  cs: 'Data Science / CS',
};

const TRACK_LABELS: Record<DeciderTrack, string> = {
  science_default: 'Science / Default',
  data_science: 'Data Science',
  engineering: 'Engineering',
  economics: 'Economics',
};

const SUBJECT_REFERENCE_LISTS: Partial<Record<TagKey, number[]>> = {
  // PUN, MOH, KOL, TVM, BHO, BPR, TIR, CDS, BT(DSE,EECS,Chem), TEco, BEco
  bio: [1, 4, 2, 6, 5, 8, 7, 3, 10, 9, 11, 13, 12],
  // KOL, PUN, MOH, BHO, TVM, BPR, TIR, CDS, BT(DSE,EECS,Chem), TEco, BEco
  che: [2, 1, 4, 5, 6, 8, 7, 3, 10, 9, 11, 13, 12],
  // PUN, KOL, MOH, BHO, TVM, CDS, BT(DSE,EECS,Chem), TIR, BPR, TEco, BEco
  phy: [1, 2, 4, 5, 6, 3, 10, 9, 11, 7, 8, 13, 12],
};

const TRACK_STARTING_LISTS: Record<DeciderTrack, number[]> = {
  science_default: [1, 2, 4, 5, 6, 7, 8, 3, 10, 9, 11, 12, 13],
  // BT(DSE,EECS,Chem), CDS, PUN, KOL, MOH, BHO, TVM, TIR, BPR, TEco, BEco
  data_science: [10, 9, 11, 3, 1, 2, 4, 5, 6, 7, 8, 13, 12],
  engineering: [10, 9, 11, 6, 3, 1, 2, 4, 5, 7, 8, 13, 12],
  economics: [13, 12, 3, 10, 9, 11, 1, 2, 4, 5, 6, 7, 8],
};

function getStateRegion(stateName: string): RegionName | null {
  const found = INDIAN_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase()
  );
  return found ? found.region : null;
}

function isNeighbourState(homeState: string, campusState: string): boolean {
  if (!homeState || !campusState) return false;
  const normHome = homeState.trim();
  const normCampus = campusState.trim();
  const listA = STATE_NEIGHBOURS[normCampus] ?? [];
  if (listA.some((s) => s.toLowerCase() === normHome.toLowerCase())) return true;
  const listB = STATE_NEIGHBOURS[normHome] ?? [];
  return listB.some((s) => s.toLowerCase() === normCampus.toLowerCase());
}

export function computeHomeCloseness(homeState: string, program: ProgramMeta): number {
  const cleanHome = homeState.trim();
  if (!cleanHome) return 0;
  if (cleanHome.toLowerCase() === program.state.toLowerCase()) return 1.0;
  if (isNeighbourState(cleanHome, program.state)) return 0.6;
  const homeRegion = getStateRegion(cleanHome);
  if (homeRegion && homeRegion === program.region) return 0.3;
  return 0;
}

export function getHomeStateIiserName(homeState: string): string | null {
  const clean = homeState.trim().toLowerCase();
  if (!clean) return null;
  const key = Object.keys(HOME_STATE_IISER_NAME).find(
    (st) => st.toLowerCase() === clean
  );
  return key ? HOME_STATE_IISER_NAME[key] : null;
}

export function getNearHomeAdvisory(modeA: ModeAAnswers): string | null {
  const nearHome =
    typeof modeA.nearHomeImportance === 'number' ? modeA.nearHomeImportance : 3;
  if (nearHome < 4) return null;
  const homeIiser = getHomeStateIiserName(modeA.homeState);
  if (!homeIiser) return null;
  return `Near-home note: If studying near home is truly your priority, choose FREEZE when you are allotted ${homeIiser}. FREEZE ends all further upgrades, including to colleges ranked higher in your list.`;
}

export function resolveChosenBtechBranchId(branch: BtechBranchChoice): number | null {
  if (branch === 'dse') return 10;
  if (branch === 'eecs') return 9;
  if (branch === 'chem') return 11;
  return null;
}

export function normalizeEconomicsPref(
  val: EconomicsInterestPref
): 'want' | 'open' | 'not_interested' | '' {
  if (val === 'want' || val === 'first_priority' || val === 'interested_with_subjects') {
    return 'want';
  }
  if (val === 'open' || val === 'backup_only') {
    return 'open';
  }
  if (val === 'not_interested' || val === 'no_economics') {
    return 'not_interested';
  }
  return '';
}

export function normalizeCdsPreference(
  val: CdsPreference
): 'open_cds' | 'only_pure_bsms' | '' {
  if (val === 'only_pure_bsms' || val === 'no_pure_science') {
    return 'only_pure_bsms';
  }
  if (val === 'open_cds' || val === 'yes_prefer' || val === 'open_mix') {
    return 'open_cds';
  }
  return '';
}

function getReportedNumericMarks(
  mode: DeciderMode,
  modeA: ModeAAnswers,
  modeB: ModeBAnswers
): number | null {
  const primaryStr =
    mode === 'after_exam' ? modeB.marks.trim() : modeA.expectedMarksBeforeExam.trim();
  const rawStr = primaryStr || (mode === 'after_exam' ? modeA.expectedMarksBeforeExam.trim() : '');
  if (!rawStr) return null;
  const val = Number(rawStr);
  return Number.isFinite(val) && val >= 0 && val <= 240 ? val : null;
}

function evaluateChanceForProgram(
  programId: number,
  mode: DeciderMode,
  modeB: ModeBAnswers,
  eligibleMaths: boolean,
  predictorPrograms?: PredictorProgram[],
  marksRankPoints?: MarksRankPoint[]
): {
  chanceLabel: ChanceLabel | null;
  chanceDetail: string | null;
  closingRankText: string | null;
  targetMarksText: string | null;
} {
  if (!eligibleMaths || mode !== 'after_exam') {
    return { chanceLabel: null, chanceDetail: null, closingRankText: null, targetMarksText: null };
  }

  const activePrograms =
    Array.isArray(predictorPrograms) && predictorPrograms.length === 13
      ? predictorPrograms
      : PREDICTOR_PROGRAMS;
  const predProg = activePrograms.find((p) => p.id === programId);
  if (!predProg) {
    return {
      chanceLabel: 'Not estimated',
      chanceDetail: 'Estimate, not a guarantee.',
      closingRankText: null,
      targetMarksText: null,
    };
  }

  const cat = modeB.category;
  if (!cat || cat === 'PwD' || cat === 'KM') {
    return {
      chanceLabel: 'Not estimated',
      chanceDetail:
        cat === 'PwD' || cat === 'KM'
          ? `No reliable cutoff estimate for ${cat} yet. Estimate, not a guarantee.`
          : 'Select category and marks/rank to check chance. Estimate, not a guarantee.',
      closingRankText: null,
      targetMarksText: null,
    };
  }

  const supportedCat = cat as SupportedRankCategory;
  const targetRangeStr = predProg.targetMarks[supportedCat];
  const closingRangeStr = predProg.closingRank[supportedCat];

  const marksVal = modeB.marks.trim() === '' ? null : Number(modeB.marks);
  const validMarks =
    marksVal !== null && Number.isFinite(marksVal) && marksVal >= 0 && marksVal <= 240
      ? marksVal
      : null;
  const crlVal = modeB.crlRank.trim() === '' ? null : Number(modeB.crlRank.replace(/,/g, ''));
  const validCrl = crlVal !== null && Number.isFinite(crlVal) && crlVal > 0 ? crlVal : null;

  if (validMarks === null && validCrl === null) {
    return {
      chanceLabel: 'Not estimated',
      chanceDetail:
        'Enter your exact marks or overall CRL rank to view an estimate. Estimate, not a guarantee.',
      closingRankText: closingRangeStr,
      targetMarksText: targetRangeStr,
    };
  }

  if (validCrl !== null) {
    const cleanClosing = closingRangeStr.replace('*', '').trim();
    const parsedClosing = parseRange(cleanClosing);
    if (parsedClosing) {
      if (validCrl <= parsedClosing.lower) {
        return {
          chanceLabel: 'Likely',
          chanceDetail: `CRL ${validCrl.toLocaleString('en-IN')} is inside the ${supportedCat} closing CRL estimate (${closingRangeStr}). Estimate, not a guarantee.`,
          closingRankText: closingRangeStr,
          targetMarksText: targetRangeStr,
        };
      }
      if (validCrl <= parsedClosing.upper * 1.12) {
        return {
          chanceLabel: 'Borderline',
          chanceDetail: `CRL ${validCrl.toLocaleString('en-IN')} sits near the ${supportedCat} closing CRL band (${closingRangeStr}). Estimate, not a guarantee.`,
          closingRankText: closingRangeStr,
          targetMarksText: targetRangeStr,
        };
      }
      return {
        chanceLabel: 'Less likely, but possible',
        chanceDetail: `CRL ${validCrl.toLocaleString('en-IN')} sits beyond the ${supportedCat} closing CRL estimate (${closingRangeStr}). Later rounds can still shift—keep it above options you want less. Estimate, not a guarantee.`,
        closingRankText: closingRangeStr,
        targetMarksText: targetRangeStr,
      };
    }
  }

  if (validMarks !== null) {
    const standing = evaluateProgramStanding(validMarks, targetRangeStr);
    const rankEst = calculateApproximateOverallRank(validMarks, marksRankPoints);
    if (standing.status === 'within') {
      return {
        chanceLabel: 'Likely',
        chanceDetail: `${validMarks} marks (website estimate: ${rankEst.estimateText}) reaches the ${supportedCat} target range (${targetRangeStr}). Estimate, not a guarantee.`,
        closingRankText: closingRangeStr,
        targetMarksText: targetRangeStr,
      };
    }
    if (standing.status === 'borderline') {
      return {
        chanceLabel: 'Borderline',
        chanceDetail: `${validMarks} marks sits in the ${supportedCat} borderline band (${targetRangeStr}). Estimate, not a guarantee.`,
        closingRankText: closingRangeStr,
        targetMarksText: targetRangeStr,
      };
    }
    if (standing.status === 'below') {
      if (standing.diffFromLower !== undefined && standing.diffFromLower <= 5) {
        return {
          chanceLabel: 'Borderline',
          chanceDetail: `${validMarks} marks is ${standing.diffFromLower} mark${standing.diffFromLower === 1 ? '' : 's'} below the ${supportedCat} target band (${targetRangeStr}), within the 5-mark late-round borderline window. Estimate, not a guarantee.`,
          closingRankText: closingRangeStr,
          targetMarksText: targetRangeStr,
        };
      }
      return {
        chanceLabel: 'Less likely, but possible',
        chanceDetail: `${validMarks} marks is ${standing.diffFromLower ?? ''} marks below ${supportedCat} target (${targetRangeStr}). Still keep it above options you want less in case later rounds drop. Estimate, not a guarantee.`,
        closingRankText: closingRangeStr,
        targetMarksText: targetRangeStr,
      };
    }
  }

  return {
    chanceLabel: 'Not estimated',
    chanceDetail: 'Estimate, not a guarantee.',
    closingRankText: closingRangeStr,
    targetMarksText: targetRangeStr,
  };
}

function normalizeCompleteOrder(ids: number[]): number[] {
  const validSet = new Set<number>(DEFAULT_PREFERENCE_ORDER_IDS);
  const seen = new Set<number>();
  const clean: number[] = [];
  for (const id of ids) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
    }
  }
  for (const fallbackId of DEFAULT_PREFERENCE_ORDER_IDS) {
    if (!seen.has(fallbackId)) {
      seen.add(fallbackId);
      clean.push(fallbackId);
    }
  }
  return clean;
}

/**
 * STEP 1: Choose exactly ONE track in strict order:
 * Economics -> Data Science -> Engineering -> Science/Default.
 */
export function chooseDeciderTrack(modeA: ModeAAnswers): DeciderTrack {
  const b = modeA.primarySubject;
  const bEmpty = !b || b === 'none' || b === 'skip';
  const d = modeA.careerGoal;
  const hasMaths = modeA.hasClass12Maths !== 'no';
  const chosenBranchId = resolveChosenBtechBranchId(modeA.btechBranch);
  const gRating =
    typeof modeA.firstPriorityStrength === 'number' ? modeA.firstPriorityStrength : 3;

  // 1. ECONOMICS
  if (b === 'eco' || (bEmpty && d === 'finance_policy')) {
    return 'economics';
  }

  // 2. DATA SCIENCE
  if (b === 'cs' || (bEmpty && d === 'tech_data')) {
    return 'data_science';
  }

  // 3. ENGINEERING
  if (b === 'eng' || (bEmpty && d === 'engineering')) {
    return 'engineering';
  }

  const isCoreScienceB = b === 'bio' || b === 'che' || b === 'phy' || b === 'env';
  if (isCoreScienceB) {
    // A branch may override a science subject ONLY through the conflict question answer.
    if (chosenBranchId !== null && hasMaths && modeA.scienceVsBranchChoice === 'branch') {
      return 'engineering';
    }
  } else if (chosenBranchId !== null && gRating >= 4) {
    // B is empty/Not sure (or Maths), E picked a specific branch, and G is 4 or 5
    return 'engineering';
  }

  // 4. SCIENCE/DEFAULT
  return 'science_default';
}

export function evaluateCollegeDecider(params: {
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  tagMatrix?: TagScoreMatrix;
  customOrderIds?: number[] | null;
  customOrderRulesVersion?: number | null;
  predictorPrograms?: PredictorProgram[];
  marksRankPoints?: MarksRankPoint[];
}): DeciderEvaluationResult {
  const {
    mode,
    modeA,
    modeB,
    customOrderIds,
    customOrderRulesVersion,
    predictorPrograms,
    marksRankPoints,
  } = params;
  const programById = new Map<number, ProgramMeta>(DECIDER_PROGRAMS.map((p) => [p.id, p]));
  const validIdSet = new Set<number>(DEFAULT_PREFERENCE_ORDER_IDS);
  const defaultIndexById = new Map<number, number>(
    DEFAULT_PREFERENCE_ORDER_IDS.map((id, idx) => [id, idx])
  );
  const hasMaths = modeA.hasClass12Maths !== 'no';

  const ruleReasonsById = new Map<number, string[]>();
  const recordReason = (id: number, text: string) => {
    const existing = ruleReasonsById.get(id) ?? [];
    if (!existing.includes(text)) {
      existing.push(text);
      ruleReasonsById.set(id, existing);
    }
  };

function computeRatingContradictionNote(modeA: ModeAAnswers): string | null {
  const ratings = modeA.subjectInterestRatings;
  if (!ratings) return null;
  const primary = modeA.primarySubject;
  if (
    primary !== 'bio' &&
    primary !== 'che' &&
    primary !== 'phy' &&
    primary !== 'mat' &&
    primary !== 'cs'
  ) {
    return null;
  }
  const primaryVal = ratings[primary];
  if (typeof primaryVal !== 'number') return null;

  const higherOthers = (Object.keys(RATING_SUBJECT_LABELS) as ('bio' | 'che' | 'phy' | 'mat' | 'cs')[])
    .filter((key) => key !== primary)
    .map((key) => ({ key, val: ratings[key] }))
    .filter(
      (entry): entry is { key: 'bio' | 'che' | 'phy' | 'mat' | 'cs'; val: number } =>
        typeof entry.val === 'number' &&
        ((primaryVal <= 2 && entry.val >= 4) || entry.val - primaryVal >= 2)
    )
    .sort((a, b) => b.val - a.val);

  if (higherOthers.length === 0) return null;

  const primaryLabel = RATING_SUBJECT_LABELS[primary];
  const higherList = higherOthers
    .map((entry) => `${RATING_SUBJECT_LABELS[entry.key]} (${entry.val}/5)`)
    .join(', ');

  return `Interest rating check: You selected ${primaryLabel} as your first subject priority, but rated it ${primaryVal}/5 while rating ${higherList}. Your preference order still follows your stated first subject (${primaryLabel}) — review your priority choice if your ratings better reflect what you want to study.`;
}

function getStartingOrderForEval(track: DeciderTrack, modeA: ModeAAnswers): {
  list: number[];
  label: string;
} {
  if (track === 'science_default') {
    const subjList = SUBJECT_REFERENCE_LISTS[modeA.primarySubject as TagKey];
    if (subjList) {
      const subjLabel =
        modeA.primarySubject === 'bio'
          ? 'Biology'
          : modeA.primarySubject === 'che'
            ? 'Chemistry'
            : modeA.primarySubject === 'phy'
              ? 'Physics'
              : TRACK_LABELS[track];
      return { list: [...subjList], label: `${subjLabel} reference` };
    }
  }
  return { list: [...TRACK_STARTING_LISTS[track]], label: TRACK_LABELS[track] };
}

  // STEP 1 & STEP 2: Track & Starting List
  const track = chooseDeciderTrack(modeA);
  const startingOrderInfo = getStartingOrderForEval(track, modeA);
  let order: number[] = startingOrderInfo.list;
  const notices: string[] = [`Order built using the ${startingOrderInfo.label} list.`];

  const b = modeA.primarySubject;
  const chosenBranchId = resolveChosenBtechBranchId(modeA.btechBranch);
  const econPref = normalizeEconomicsPref(modeA.economicsInterest);
  const cdsPref = normalizeCdsPreference(modeA.cdsPreference);
  const gRating =
    typeof modeA.firstPriorityStrength === 'number' ? modeA.firstPriorityStrength : 3;
  const hRating =
    typeof modeA.instituteImportance === 'number' ? modeA.instituteImportance : 3;
  // Never invent a default Maths rating for legacy records without explicit ratings
  const mathsRating =
    typeof modeA.subjectInterestRatings?.mat === 'number'
      ? modeA.subjectInterestRatings.mat
      : null;

  // STEP 3.1: Branch — put the chosen branch first among the B.Tech slots, without moving other programmes.
  if (chosenBranchId !== null) {
    const btechSlotIndices: number[] = [];
    const currentBtechInSlots: number[] = [];
    for (let idx = 0; idx < order.length; idx++) {
      const id = order[idx];
      if ((BTECH_IDS as readonly number[]).includes(id)) {
        btechSlotIndices.push(idx);
        currentBtechInSlots.push(id);
      }
    }
    if (btechSlotIndices.length > 0 && currentBtechInSlots.includes(chosenBranchId)) {
      const reorderedBtech = [
        chosenBranchId,
        ...currentBtechInSlots.filter((id) => id !== chosenBranchId),
      ];
      for (let k = 0; k < btechSlotIndices.length; k++) {
        order[btechSlotIndices[k]] = reorderedBtech[k];
      }
      const chosenProg = programById.get(chosenBranchId);
      recordReason(
        chosenBranchId,
        `Placed first among IISER Bhopal B.Tech slots based on your chosen branch (${chosenProg?.shortName ?? chosenBranchId}).`
      );
    }
  }

  // STEP 3.2: Coding boost (Science/Default only): if C is Coding/Data or heavy coding, move 3, 10, 9 directly after 6.
  if (
    track === 'science_default' &&
    (modeA.secondarySubjects.includes('cs') || modeA.codingComfort === 'love')
  ) {
    const boostIds = [3, 10, 9];
    order = order.filter((id) => !boostIds.includes(id));
    const tvmIdx = order.indexOf(6);
    if (tvmIdx !== -1) {
      order.splice(tvmIdx + 1, 0, ...boostIds);
    } else {
      order.splice(4, 0, ...boostIds);
    }
    for (const id of boostIds) {
      recordReason(
        id,
        'Moved directly after IISER TVM because Coding/Data is your second priority or you enjoy heavy coding.'
      );
    }
    notices.push('Boosted Kolkata CDS, Bhopal DSE, and EECS right after IISER TVM for coding focus.');
  }

  // STEP 3.3: Economics when it is not B (keep 13 before 12)
  if (b !== 'eco' && track !== 'economics') {
    const econWant = modeA.secondarySubjects.includes('eco') || econPref === 'want';
    const econOpenTriggered =
      !econWant &&
      econPref === 'open' &&
      (track === 'data_science' || b === 'mat' || mathsRating === 5);

    if (econWant) {
      const ecoIds = [13, 12];
      order = order.filter((id) => !ecoIds.includes(id));
      const targetIdx = track === 'data_science' ? 4 : 7; // 5-6 for DS, 8-9 otherwise
      order.splice(targetIdx, 0, ...ecoIds);

      // Check computed rank relative to core BS-MS options (IDs 1, 2, 4, 5, 6, 7, 8)
      const bsmsIds = [1, 2, 4, 5, 6, 7, 8];
      const minBsmsIdx = Math.min(...bsmsIds.map((id) => order.indexOf(id)).filter((i) => i >= 0));
      const maxEcoIdx = Math.max(...ecoIds.map((id) => order.indexOf(id)));
      const genuinelyLower = maxEcoIdx > minBsmsIdx;

      for (const id of ecoIds) {
        if (track === 'data_science') {
          recordReason(
            id,
            genuinelyLower
              ? 'Placed higher in the list because Economics is your second priority / wanted track alongside Data Science.'
              : 'Placed by the Data Science reference list.'
          );
        } else if (genuinelyLower) {
          recordReason(id, 'Placed lower in the list because Economics is your second priority / wanted track.');
        }
      }
      if (track === 'data_science') {
        notices.push(
          genuinelyLower
            ? 'Placed Tirupati & Bhopal Economics higher in the list for Economics interest.'
            : 'Placed Tirupati & Bhopal Economics by the Data Science reference list.'
        );
      } else {
        notices.push(
          genuinelyLower
            ? 'Placed Tirupati & Bhopal Economics lower in the list for Economics interest.'
            : 'You are interested in Economics tracks alongside your core BS-MS options.'
        );
      }
    } else if (econOpenTriggered) {
      const ecoIds = [13, 12];
      order = order.filter((id) => !ecoIds.includes(id));
      order.splice(7, 0, ...ecoIds); // positions 8-9

      const bsmsIds = [1, 2, 4, 5, 6, 7, 8];
      const minBsmsIdx = Math.min(...bsmsIds.map((id) => order.indexOf(id)).filter((i) => i >= 0));
      const maxEcoIdx = Math.max(...ecoIds.map((id) => order.indexOf(id)));
      const genuinelyLower = maxEcoIdx > minBsmsIdx;

      for (const id of ecoIds) {
        if (genuinelyLower) {
          recordReason(
            id,
            'Placed lower in the list because you are open to Economics with a quantitative/Data Science profile.'
          );
        }
      }
      if (genuinelyLower) {
        notices.push('Placed Tirupati & Bhopal Economics lower in the list, after the eligible BS-MS programmes, reflecting your openness to Economics + quantitative profile.');
      } else {
        notices.push("You're open to Economics tracks alongside your core BS-MS options.");
      }
    }
  }

  // STEP 3.4: Institute lock (Data Science and Engineering tracks only)
  // If marks are 150+ OR H > G, put 1, 2, 4, 5 at top in that order. Never apply when G is 5.
  const reportedMarks = getReportedNumericMarks(mode, modeA, modeB);
  const marksLock = reportedMarks !== null && reportedMarks >= 150;
  const repLock = hRating > gRating;
  let marksLockApplied = false;
  let repLockApplied = false;
  if (
    (track === 'data_science' || track === 'engineering') &&
    gRating !== 5 &&
    (marksLock || repLock)
  ) {
    marksLockApplied = marksLock;
    repLockApplied = repLock;
    const topFour = [1, 2, 4, 5];
    order = order.filter((id) => !topFour.includes(id));
    order.splice(0, 0, ...topFour);
    const reasonText = marksLock
      ? 'Moved to the top four (Pune, Kolkata, Mohali, Bhopal BS-MS) for 150+ marks institute lock.'
      : 'Moved to the top four (Pune, Kolkata, Mohali, Bhopal BS-MS) because institute reputation outweighs first-subject/branch weight (H > G).';
    for (const id of topFour) {
      recordReason(id, reasonText);
    }
    notices.push(
      marksLock
        ? 'Applied 150+ marks institute lock (Pune, Kolkata, Mohali, Bhopal BS-MS on top).'
        : 'Applied institute reputation lock (H > G) placing Pune, Kolkata, Mohali, Bhopal BS-MS on top.'
    );
  }

  // STEP 3.5: Rejections — move rejected programmes to the end, keeping their current relative order.
  const rejectedReasons = new Map<number, string>();
  const isBsmsOnly =
    modeA.degreeTrack === 'bs_ms' ||
    modeA.btechFallback === 'prefer_bsms_instead' ||
    modeA.btechBranch === 'not_interested';

  if (isBsmsOnly) {
    for (const id of BTECH_IDS) {
      rejectedReasons.set(
        id,
        'Moved to the end because you chose to move B.Tech to the end (or are not interested in B.Tech).'
      );
    }
  }

  const onlyChosenBranch =
    modeA.btechBranchStrict === 'only_this' || modeA.btechFallback === 'only_desired_branch';
  if (chosenBranchId !== null && onlyChosenBranch) {
    const chosenShort = programById.get(chosenBranchId)?.shortName ?? 'your chosen branch';
    for (const id of BTECH_IDS) {
      if (id !== chosenBranchId && !rejectedReasons.has(id)) {
        rejectedReasons.set(
          id,
          `Moved to the end because you specified "Only this branch" (${chosenShort}).`
        );
      }
    }
  }

  if (cdsPref === 'only_pure_bsms') {
    rejectedReasons.set(
      3,
      'Moved to the end because you selected "Only pure BS-MS" over Kolkata CDS.'
    );
  }

  if (econPref === 'not_interested') {
    for (const id of [12, 13]) {
      rejectedReasons.set(
        id,
        'Moved to the end because you selected "Not interested" in Economics.'
      );
    }
  }

  if (rejectedReasons.size > 0) {
    const accepted = order.filter((id) => !rejectedReasons.has(id));
    const rejectedInRelativeOrder = order.filter((id) => rejectedReasons.has(id));
    order = [...accepted, ...rejectedInRelativeOrder];
    for (const id of rejectedInRelativeOrder) {
      const msg = rejectedReasons.get(id);
      if (msg) recordReason(id, msg);
    }
  }

  // STEP 3.6: Explicit picks from L (scoped minimal update).
  // - Only applies when the student accepted the warning condition (explicitPickConditionAccepted === true).
  // - Supports up to 3 unique picks (#1, #2, #3).
  // - Pick #1 moves only if eligible for Maths and rated 4 or 5:
  //     * High-reputation core (Pune, Kolkata BS-MS, Mohali, Bhopal BS-MS) -> #1
  //     * Lower-reputation -> #1 only if exact_first + sub-warning ack; otherwise #2 (never #1)
  // - Picks #2 and #3 move only if eligible for Maths and rated 4 or 5:
  //     * Placed in pick order directly after pick #1 (never above it).
  //     * If pick #1 does not move (or is Maths-ineligible), placed from position #2 (never #1).
  // - Unaccepted / legacy picks without acceptance and picks rated 0–3 do not force-move.
  const cappedPickIds: number[] = [];
  const movedExplicitPickMeta = new Map<
    number,
    { pickNumber: number; rating: number; overrodeRejection: boolean }
  >();
  if (
    modeA.explicitPickConditionAccepted === true &&
    Array.isArray(modeA.explicitPicks) &&
    modeA.explicitPicks.length > 0
  ) {
    const picks: number[] = [];
    for (const rawId of modeA.explicitPicks) {
      if (validIdSet.has(rawId) && !picks.includes(rawId)) {
        picks.push(rawId);
        if (picks.length >= MAX_EXPLICIT_PICKS) break;
      }
    }

    const firstPickId = picks[0];
    const laterPicks = picks.slice(1);

    const firstPickProg = programById.get(firstPickId);
    const firstPickEligible = Boolean(firstPickProg && (hasMaths || !firstPickProg.mathsRequired));
    const firstPickRating = getExplicitPickRating(modeA, firstPickId);
    const firstPickStrong = firstPickRating !== null && firstPickRating >= 4;

    let firstPickTargetPos: 0 | 1 | null = null;
    if (firstPickEligible && firstPickStrong) {
      if (isHighReputationProgram(firstPickId)) {
        firstPickTargetPos = 0;
      } else if (
        modeA.explicitPickPlacementChoice === 'exact_first' &&
        modeA.explicitPickSubWarningAck === true
      ) {
        firstPickTargetPos = 0;
      } else {
        firstPickTargetPos = 1;
      }
    }

    const movingLaterPicks = laterPicks.filter((id) => {
      const prog = programById.get(id);
      const elig = Boolean(prog && (hasMaths || !prog.mathsRequired));
      const rating = getExplicitPickRating(modeA, id);
      return elig && rating !== null && rating >= 4;
    });

    const movingIds = new Set<number>([
      ...(firstPickTargetPos !== null ? [firstPickId] : []),
      ...movingLaterPicks,
    ]);

    if (movingIds.size > 0) {
      const remaining = order.filter((id) => !movingIds.has(id));
      const isElig = (id: number) => hasMaths || !programById.get(id)?.mathsRequired;

      if (firstPickTargetPos === 0) {
        order = [firstPickId, ...movingLaterPicks, ...remaining];
      } else {
        // Place at position #2 (after the first eligible remaining programme), never #1.
        // Anchoring on the first eligible item ensures Step 3.7 (Maths-required to bottom)
        // never promotes pick #2/#3 (or a lower-rep #1) into position #1.
        const firstEligIdx = remaining.findIndex(isElig);
        const anchorIdx = firstEligIdx !== -1 ? firstEligIdx : 0;
        const movingBlock =
          firstPickTargetPos === 1 ? [firstPickId, ...movingLaterPicks] : [...movingLaterPicks];
        if (remaining.length > 0) {
          order = [
            ...remaining.slice(0, anchorIdx + 1),
            ...movingBlock,
            ...remaining.slice(anchorIdx + 1),
          ];
        } else {
          order = movingBlock;
        }
      }

      for (const movedId of movingIds) {
        const pickNumber = picks.indexOf(movedId) + 1;
        const rating = getExplicitPickRating(modeA, movedId) ?? 4;
        movedExplicitPickMeta.set(movedId, {
          pickNumber,
          rating,
          overrodeRejection: rejectedReasons.has(movedId),
        });
      }
    }
  }

  // STEP 3.7: No Maths — programmes requiring Maths go to the bottom keeping relative order.
  if (!hasMaths) {
    const eligibleIds = order.filter((id) => !programById.get(id)?.mathsRequired);
    const ineligibleIds = order.filter((id) => Boolean(programById.get(id)?.mathsRequired));
    order = [...eligibleIds, ...ineligibleIds];
  }

  const suggestedOrderIds = normalizeCompleteOrder(order);
  const suggestedIndexById = new Map<number, number>(
    suggestedOrderIds.map((id, idx) => [id, idx])
  );

  const preDisplayItems: ScoredProgramResult[] = suggestedOrderIds.map((id) => {
    const program = programById.get(id)!;
    return {
      program,
      fitScore: 0,
      confidencePct: 0,
      eligibleMaths: hasMaths || !program.mathsRequired,
      reasons: [],
      chanceLabel: null,
      chanceDetail: null,
      closingRankText: null,
      targetMarksText: null,
    };
  });
  const suggestedDisplayRows = buildDisplayRows(preDisplayItems, modeA);
  const displayRankById = new Map<number, number>();
  for (const row of suggestedDisplayRows) {
    for (const pid of row.programIds) {
      displayRankById.set(pid, row.displayRank);
    }
  }

  const cappedPickNotices: CappedPickNotice[] = [];
  for (const cappedId of cappedPickIds) {
    const program = programById.get(cappedId);
    if (!program) continue;
    const keptPos = displayRankById.get(cappedId) ?? (suggestedIndexById.get(cappedId) ?? 5) + 1;
    cappedPickNotices.push({
      programId: cappedId,
      programName: program.name,
      keptPosition: keptPos,
      message: LOWER_PICK_NOTE,
    });
    recordReason(cappedId, LOWER_PICK_NOTE);
    if (!notices.includes(LOWER_PICK_NOTE)) {
      notices.push(LOWER_PICK_NOTE);
    }
  }

  if (!hasMaths) {
    const ineligRange = getIneligibleDisplayRange(suggestedDisplayRows);
    if (ineligRange) {
      const rangeText =
        ineligRange.start === ineligRange.end
          ? `position ${ineligRange.start}`
          : `positions ${ineligRange.start}–${ineligRange.end}`;
      notices.unshift(
        `Without Class 12 Maths, programmes at ${rangeText} are ineligible and placed at the bottom.`
      );
    }
  }

  const ratingContradictionNote = computeRatingContradictionNote(modeA);
  if (ratingContradictionNote) {
    notices.push(ratingContradictionNote);
  }

  const suggestedItems: ScoredProgramResult[] = suggestedOrderIds.map((id) => {
    const program = programById.get(id)!;
    const eligibleMaths = hasMaths || !program.mathsRequired;
    const recorded = ruleReasonsById.get(id) ?? [];
    const defaultIdx = defaultIndexById.get(id) ?? 0;
    const suggestedIdx = suggestedIndexById.get(id) ?? 0;
    const displayPos = displayRankById.get(id) ?? suggestedIdx + 1;
    const explicitMeta = movedExplicitPickMeta.get(id);
    const ruleMoved = recorded.length > 0 || Boolean(explicitMeta);

    let reasons: string[];
    if (!eligibleMaths) {
      reasons = ['Not eligible: needs Class 12 Maths. Moved to the bottom under Maths eligibility rules.'];
    } else if (explicitMeta) {
      reasons = [
        explicitMeta.overrodeRejection
          ? `Moved to #${displayPos} because you selected it as your #${explicitMeta.pickNumber} pick in Question L (rated ${explicitMeta.rating}/5), overriding an earlier rejection.`
          : `Moved to #${displayPos} because you selected it as your #${explicitMeta.pickNumber} pick in Question L (rated ${explicitMeta.rating}/5).`,
      ];
    } else if (recorded.length > 0) {
      reasons = [...recorded];
    } else {
      reasons = [
        `Placed at #${displayPos} by the ${startingOrderInfo.label} list.`,
      ];
    }

    // For Data Science track students, include TVM third-semester note
    if (id === 6 && track === 'data_science') {
      reasons.push(
        'i² Data Science can be taken only after the third semester. It is not direct admission to data science.'
      );
    }

    const chance = evaluateChanceForProgram(
      program.id,
      mode,
      modeB,
      eligibleMaths,
      predictorPrograms,
      marksRankPoints
    );

    return {
      program,
      fitScore: eligibleMaths ? suggestedOrderIds.length - suggestedIdx : -1,
      confidencePct: 0,
      eligibleMaths,
      reasons,
      ruleMoved,
      defaultRank: defaultIdx + 1,
      chanceLabel: chance.chanceLabel,
      chanceDetail: chance.chanceDetail,
      closingRankText: chance.closingRankText,
      targetMarksText: chance.targetMarksText,
    };
  });

  // Only honour manual reorders created under current rule version (or unsupplied in live calls after migration)
  const canUseCustomOrder =
    (customOrderRulesVersion === undefined ||
      customOrderRulesVersion === null ||
      customOrderRulesVersion === CURRENT_DECIDER_RULES_VERSION) &&
    Array.isArray(customOrderIds) &&
    customOrderIds.length === DECIDER_PROGRAMS.length;

  let finalOrdered: ScoredProgramResult[] = suggestedItems;
  if (canUseCustomOrder && customOrderIds) {
    const uniqueCustom = new Set(customOrderIds);
    if (uniqueCustom.size === DECIDER_PROGRAMS.length) {
      const byId = new Map(suggestedItems.map((item) => [item.program.id, item]));
      const customList = customOrderIds
        .map((id) => byId.get(id))
        .filter((item): item is ScoredProgramResult => Boolean(item));
      if (customList.length === DECIDER_PROGRAMS.length) {
        finalOrdered = customList.map((item, idx) => {
          const suggestedIdx = suggestedIndexById.get(item.program.id) ?? idx;
          if (idx !== suggestedIdx) {
            return {
              ...item,
              reasons: ['Manually reordered by you using arrows.', ...item.reasons],
            };
          }
          return item;
        });
      }
    }
  }

  const activeOrderIds = finalOrdered.map((s) => s.program.id);
  const nearHomeNote = getNearHomeAdvisory(modeA);
  const nirfReminder =
    typeof modeA.nirfImportance === 'number' && modeA.nirfImportance >= 4;

  notices.push(
    'Generally, a minimum of 60% (General / OBC-NCL / EWS) or 55% (SC / ST / PwD) in Class 12 is required. For more information, check the 2027 eligibility criteria here: https://www.iiseradmission.in/eligibility'
  );

  return {
    track,
    ordered: finalOrdered,
    suggestedOrderIds,
    activeOrderIds,
    notices: notices.slice(0, 8),
    nearHomeNote,
    nirfReminder,
    mathsExcludedCount: hasMaths ? 0 : 6,
    cappedPickNotices,
    marksLockApplied,
    repLockApplied,
    ratingContradictionNote,
  };
}
