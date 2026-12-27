import { DECIDER_PROGRAMS } from './programs';
import type { ModeAAnswers } from './types';

export const HIGH_REP_CORE_IDS: readonly number[] = [1, 2, 4, 5]; // Pune, Kolkata BS-MS, Mohali, Bhopal BS-MS
export const MAX_EXPLICIT_PICKS = 3;
export const DARK_BLUE_FIRST_PICK_HEX = '#1E3A8A';
export const DARK_BLUE_FIRST_PICK_RGB: [number, number, number] = [30, 58, 138];
export const FIRST_PICK_LEGEND_TEXT = 'Dark blue marks your first pick.';

export const BTECH_PROGRAM_IDS: readonly number[] = [9, 10, 11];
export const ECON_PROGRAM_IDS: readonly number[] = [12, 13];

export function isHighReputationProgram(programId: number): boolean {
  return HIGH_REP_CORE_IDS.includes(programId);
}

export function getExplicitPickRating(modeA: ModeAAnswers, programId: number): number | null {
  const ratings = modeA.explicitPickRatings;
  if (!ratings) return null;
  const val = ratings[programId];
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 5
    ? Math.floor(val)
    : null;
}

export function getFirstPickFreezeNote(actualDisplayRank: number): string {
  if (actualDisplayRank === 1) {
    return 'First-pick note: Since this college is already at #1, there is nothing higher to upgrade to.';
  }
  return 'First-pick note: If you freeze this college, you give up upgrades to every college listed above it.';
}

export interface ExplicitPickContradiction {
  programId: number;
  programName: string;
  reason: string;
  earlierStepHint: string;
}

export function getExplicitPickContradictions(modeA: ModeAAnswers): ExplicitPickContradiction[] {
  const picks = Array.isArray(modeA.explicitPicks) ? modeA.explicitPicks : [];
  if (picks.length === 0) return [];

  const isBsmsOnly =
    modeA.degreeTrack === 'bs_ms' ||
    modeA.btechFallback === 'prefer_bsms_instead' ||
    modeA.btechBranch === 'not_interested';

  const branchMap: Record<string, number> = {
    eecs: 9,
    dse: 10,
    chem: 11,
  };
  const chosenBranchId = branchMap[modeA.btechBranch] ?? null;
  const isStrictBranch = modeA.btechBranchStrict === 'only_this' && chosenBranchId !== null;
  const isNoEcon = modeA.economicsInterest === 'not_interested';

  const contradictions: ExplicitPickContradiction[] = [];

  for (const id of picks) {
    const prog = DECIDER_PROGRAMS.find((p) => p.id === id);
    if (!prog) continue;

    if (isBsmsOnly && BTECH_PROGRAM_IDS.includes(id)) {
      contradictions.push({
        programId: id,
        programName: prog.name,
        reason: 'Contradicts your earlier choice to move B.Tech to the end (or not interested in B.Tech).',
        earlierStepHint: 'Question E (B.Tech branch)',
      });
      continue;
    }

    if (isStrictBranch && BTECH_PROGRAM_IDS.includes(id) && id !== chosenBranchId) {
      const chosenProg = DECIDER_PROGRAMS.find((p) => p.id === chosenBranchId);
      contradictions.push({
        programId: id,
        programName: prog.name,
        reason: `Contradicts your strict branch restriction (only ${chosenProg?.shortName ?? 'selected B.Tech branch'}).`,
        earlierStepHint: 'Question F (Branch flexibility)',
      });
      continue;
    }

    if (isNoEcon && ECON_PROGRAM_IDS.includes(id)) {
      contradictions.push({
        programId: id,
        programName: prog.name,
        reason: 'Contradicts your earlier "Not interested in Economics" choice.',
        earlierStepHint: 'Question J (Economics interest)',
      });
    }
  }

  return contradictions;
}

export interface FirstPickDisplayState {
  activeFirstPickId: number | null;
  isFirstPickEligible: boolean;
  actualDisplayRank: number | null;
  freezeNote: string | null;
  showDarkBlueLegend: boolean;
}

/**
 * Evaluates dark-blue highlighting, legend visibility, and dynamic First-pick note
 * strictly from the ACTIVE displayed rows (including any manual arrow reorders).
 *
 * If pick #1 is ineligible because of Maths (or condition not accepted), returns:
 * - activeFirstPickId: null (no dark blue highlight)
 * - showDarkBlueLegend: false (no legend)
 * - freezeNote: null (no First-pick note)
 */
export function getFirstPickDisplayState(params: {
  modeA: ModeAAnswers;
  displayRows: { displayRank: number; programIds: number[]; eligibleMaths: boolean }[];
}): FirstPickDisplayState {
  const { modeA, displayRows } = params;
  const firstPickId = modeA.explicitPicks?.[0];

  if (
    modeA.explicitPickConditionAccepted !== true ||
    typeof firstPickId !== 'number'
  ) {
    return {
      activeFirstPickId: null,
      isFirstPickEligible: false,
      actualDisplayRank: null,
      freezeNote: null,
      showDarkBlueLegend: false,
    };
  }

  const prog = DECIDER_PROGRAMS.find((p) => p.id === firstPickId);
  if (!prog) {
    return {
      activeFirstPickId: null,
      isFirstPickEligible: false,
      actualDisplayRank: null,
      freezeNote: null,
      showDarkBlueLegend: false,
    };
  }

  if (modeA.hasClass12Maths === 'no' && prog.mathsRequired) {
    return {
      activeFirstPickId: null,
      isFirstPickEligible: false,
      actualDisplayRank: null,
      freezeNote: null,
      showDarkBlueLegend: false,
    };
  }

  const matchedRow = displayRows.find((r) => r.programIds.includes(firstPickId));
  if (!matchedRow || !matchedRow.eligibleMaths) {
    return {
      activeFirstPickId: null,
      isFirstPickEligible: false,
      actualDisplayRank: null,
      freezeNote: null,
      showDarkBlueLegend: false,
    };
  }

  return {
    activeFirstPickId: firstPickId,
    isFirstPickEligible: true,
    actualDisplayRank: matchedRow.displayRank,
    freezeNote: getFirstPickFreezeNote(matchedRow.displayRank),
    showDarkBlueLegend: true,
  };
}
