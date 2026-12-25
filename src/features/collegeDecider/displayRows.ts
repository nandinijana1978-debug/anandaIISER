import type { ModeAAnswers, ScoredProgramResult } from './types';

export const BTECH_PROGRAM_IDS = [10, 9, 11] as const;

const BTECH_BRANCH_SHORT: Record<number, string> = {
  10: 'DSE',
  9: 'EECS',
  11: 'Chemical',
};

export const BTECH_PORTAL_ENTRY_NOTE =
  'Enter DSE, EECS, and Chemical Engineering as three separate choices on the official IISER counselling portal (in your preferred branch order).';

export interface DisplayPreferenceRow {
  /** 1-based display position (e.g., 1..11 when B.Tech is grouped, 1..13 when separate). */
  displayRank: number;
  /** Stable React key. */
  key: string;
  /** True when this row represents the grouped 3-branch IISER Bhopal B.Tech entry. */
  isGroupedBtech: boolean;
  /** Underlying programme IDs in exact order (always 3 IDs when grouped, 1 otherwise). */
  programIds: number[];
  /** Underlying ScoredProgramResult entries. */
  items: ScoredProgramResult[];
  /** Primary display name (e.g., "IISER Bhopal B.Tech (DSE, EECS, Chemical)"). */
  displayName: string;
  /** Representative state/region for subtitle. */
  state: string;
  region: string;
  eligibleMaths: boolean;
  mathsRequired: boolean;
  ruleMoved: boolean;
  /** Single chance label when individual or uniform across all 3 grouped branches. */
  chanceLabel: string | null;
  /** Per-branch chance summary when grouped and branches differ. */
  chanceSummary: string | null;
  /** Combined display reasons. */
  reasons: string[];
  /** Optional portal entry reminder for grouped B.Tech rows. */
  portalNote: string | null;
}

function resolvePreferredBtechId(branch: ModeAAnswers['btechBranch']): number | null {
  if (branch === 'dse') return 10;
  if (branch === 'eecs') return 9;
  if (branch === 'chem') return 11;
  return null;
}

function isBtechId(id: number): boolean {
  return id === 9 || id === 10 || id === 11;
}

function shouldSplitBtechBranches(modeA: ModeAAnswers): boolean {
  // Single branch explicitly rejected ("Only this branch")
  const preferredId = resolvePreferredBtechId(modeA.btechBranch);
  if (
    preferredId !== null &&
    (modeA.btechBranchStrict === 'only_this' || modeA.btechFallback === 'only_desired_branch')
  ) {
    return true;
  }

  // Partial explicit pick of 1 or 2 B.Tech branches (not all 3)
  const picks = Array.isArray(modeA.explicitPicks) ? modeA.explicitPicks : [];
  const pickedBtechCount = picks.filter((id) => isBtechId(id)).length;
  if (pickedBtechCount > 0 && pickedBtechCount < 3) {
    return true;
  }

  return false;
}

/**
 * Groups the three IISER Bhopal B.Tech branches (DSE, EECS, Chemical) into one display row
 * whenever they are contiguous, share Maths eligibility, and are not split by a single-branch
 * pick or single-branch rejection. Keeps all 13 underlying IDs separate for data & saved orders.
 */
export function buildDisplayRows(
  ordered: ScoredProgramResult[],
  modeA: ModeAAnswers
): DisplayPreferenceRow[] {
  const splitBtech = shouldSplitBtechBranches(modeA);
  const preferredId = resolvePreferredBtechId(modeA.btechBranch);
  const rows: DisplayPreferenceRow[] = [];

  let i = 0;
  while (i < ordered.length) {
    const item = ordered[i];

    // Check whether items [i, i+1, i+2] are all 3 Bhopal B.Tech branches with same eligibility
    if (!splitBtech && i + 2 < ordered.length && isBtechId(item.program.id)) {
      const slice = [ordered[i], ordered[i + 1], ordered[i + 2]];
      const uniqueIds = new Set(slice.map((s) => s.program.id));
      const allBtech = slice.every((s) => isBtechId(s.program.id)) && uniqueIds.size === 3;
      const sameElig = slice.every((s) => s.eligibleMaths === item.eligibleMaths);

      if (allBtech && sameElig) {
        // Preferred branch first, preserving relative order of the remaining two
        const sortedSlice =
          preferredId !== null && slice.some((s) => s.program.id === preferredId)
            ? [
                slice.find((s) => s.program.id === preferredId)!,
                ...slice.filter((s) => s.program.id !== preferredId),
              ]
            : slice;

        const branchLabels = sortedSlice.map((s) => BTECH_BRANCH_SHORT[s.program.id] ?? s.program.shortName);
        const displayName = `IISER Bhopal B.Tech (${branchLabels.join(', ')})`;

        const distinctChances = Array.from(
          new Set(
            sortedSlice
              .map((s) => (s.eligibleMaths ? s.chanceLabel : null))
              .filter((c): c is NonNullable<typeof c> => Boolean(c))
          )
        );
        const uniformChance = distinctChances.length === 1 ? distinctChances[0] : null;
        const chanceSummary =
          !item.eligibleMaths
            ? null
            : uniformChance
              ? null
              : sortedSlice.some((s) => Boolean(s.chanceLabel))
                ? sortedSlice
                    .map((s) => `${BTECH_BRANCH_SHORT[s.program.id]}: ${s.chanceLabel ?? 'Not estimated'}`)
                    .join(' · ')
                : null;

        // Deduplicate reasons across the 3 branches while keeping branch-specific notes
        const mergedReasons: string[] = [];
        const seen = new Set<string>();
        for (const s of sortedSlice) {
          for (const r of s.reasons) {
            if (!seen.has(r)) {
              seen.add(r);
              mergedReasons.push(r);
            }
          }
        }
        mergedReasons.push(BTECH_PORTAL_ENTRY_NOTE);

        rows.push({
          displayRank: rows.length + 1,
          key: 'btech-group-10-9-11',
          isGroupedBtech: true,
          programIds: sortedSlice.map((s) => s.program.id),
          items: sortedSlice,
          displayName,
          state: 'Madhya Pradesh',
          region: 'Central',
          eligibleMaths: item.eligibleMaths,
          mathsRequired: true,
          ruleMoved: sortedSlice.some((s) => s.ruleMoved),
          chanceLabel: uniformChance,
          chanceSummary,
          reasons: mergedReasons,
          portalNote: BTECH_PORTAL_ENTRY_NOTE,
        });
        i += 3;
        continue;
      }
    }

    rows.push({
      displayRank: rows.length + 1,
      key: `prog-${item.program.id}`,
      isGroupedBtech: false,
      programIds: [item.program.id],
      items: [item],
      displayName: item.program.name,
      state: item.program.state,
      region: item.program.region,
      eligibleMaths: item.eligibleMaths,
      mathsRequired: item.program.mathsRequired,
      ruleMoved: Boolean(item.ruleMoved),
      chanceLabel: item.eligibleMaths ? item.chanceLabel : null,
      chanceSummary: null,
      reasons: item.reasons,
      portalNote: null,
    });
    i += 1;
  }

  return rows;
}

/**
 * Moves a display row (including a grouped 3-branch B.Tech block) up or down by one display slot,
 * returning the updated flat 13-ID array so saved orders stay completely compatible.
 */
export function moveDisplayRow(
  rows: DisplayPreferenceRow[],
  rowIndex: number,
  direction: -1 | 1
): number[] {
  const targetIndex = rowIndex + direction;
  if (targetIndex < 0 || targetIndex >= rows.length) {
    return rows.flatMap((r) => r.programIds);
  }
  const nextRows = [...rows];
  const temp = nextRows[rowIndex];
  nextRows[rowIndex] = nextRows[targetIndex];
  nextRows[targetIndex] = temp;
  return nextRows.flatMap((r) => r.programIds);
}

export function getIneligibleDisplayRange(rows: DisplayPreferenceRow[]): {
  start: number;
  end: number;
  countRows: number;
  countPrograms: number;
} | null {
  const ineligibleIndices: number[] = [];
  let countPrograms = 0;
  rows.forEach((row, idx) => {
    if (!row.eligibleMaths) {
      ineligibleIndices.push(idx + 1);
      countPrograms += row.programIds.length;
    }
  });
  if (ineligibleIndices.length === 0) return null;
  return {
    start: ineligibleIndices[0],
    end: ineligibleIndices[ineligibleIndices.length - 1],
    countRows: ineligibleIndices.length,
    countPrograms,
  };
}
