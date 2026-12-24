import {
  calculateApproximateOverallRank,
  evaluateProgramStanding,
  parseRange,
  PREDICTOR_PROGRAMS,
} from '../../data/rankPredictorData';
import {
  DECIDER_PROGRAMS,
  DEFAULT_TAG_MATRIX,
  INDIAN_STATES_AND_UTS,
  STATE_NEIGHBOURS,
  TAG_LABELS,
} from './programs';
import type {
  ChanceLabel,
  DeciderEvaluationResult,
  DeciderMode,
  ModeAAnswers,
  ModeBAnswers,
  ProgramMeta,
  RegionName,
  ScoredProgramResult,
  TagKey,
  TagScoreMatrix,
} from './types';

type SupportedRankCategory = 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS';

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

/**
 * Exact Home Closeness:
 * 1.0 = same state, 0.6 = neighbour, 0.3 = same region, 0 = otherwise.
 */
export function computeHomeCloseness(homeState: string, program: ProgramMeta): number {
  const cleanHome = homeState.trim();
  if (!cleanHome) return 0;
  if (cleanHome.toLowerCase() === program.state.toLowerCase()) return 1.0;
  if (isNeighbourState(cleanHome, program.state)) return 0.6;
  const homeRegion = getStateRegion(cleanHome);
  if (homeRegion && homeRegion === program.region) return 0.3;
  return 0;
}

function getDynamicWeights(mattersMore: ModeAAnswers['mattersMore']): {
  branch: number;
  institute: number;
  home: number;
} {
  switch (mattersMore) {
    case 'Branch':
      return { branch: 0.62, institute: 0.25, home: 0.13 };
    case 'Institute':
      return { branch: 0.34, institute: 0.52, home: 0.14 };
    case 'Home':
      return { branch: 0.32, institute: 0.24, home: 0.44 };
    case 'Equal':
    default:
      return { branch: 0.45, institute: 0.35, home: 0.20 };
  }
}

function computeTagAffinityVector(
  mode: DeciderMode,
  modeA: ModeAAnswers,
  modeB: ModeBAnswers
): Record<TagKey, number> {
  const vec: Record<TagKey, number> = {
    bio: 0.4,
    che: 0.4,
    phy: 0.4,
    mat: 0.4,
    env: 0.35,
    cs: 0.35,
    eng: 0.35,
    eco: 0.35,
  };

  if (modeA.primarySubject && modeA.primarySubject !== 'none' && modeA.primarySubject !== 'skip') {
    vec[modeA.primarySubject] = 1.0;
  }

  for (const sec of modeA.secondarySubjects) {
    vec[sec] = Math.max(vec[sec], 0.78);
  }

  if (modeA.codingComfort === 'love') {
    vec.cs = Math.min(1.0, vec.cs + 0.35);
    vec.eng = Math.min(1.0, vec.eng + 0.2);
  } else if (modeA.codingComfort === 'learn') {
    vec.cs = Math.min(1.0, vec.cs + 0.18);
  } else if (modeA.codingComfort === 'lab') {
    vec.bio = Math.min(1.0, vec.bio + 0.22);
    vec.che = Math.min(1.0, vec.che + 0.22);
    vec.cs = Math.max(0.1, vec.cs - 0.18);
  }

  if (modeA.careerGoal === 'research_phd') {
    vec.bio = Math.min(1.0, vec.bio + 0.16);
    vec.che = Math.min(1.0, vec.che + 0.16);
    vec.phy = Math.min(1.0, vec.phy + 0.16);
    vec.mat = Math.min(1.0, vec.mat + 0.12);
  } else if (modeA.careerGoal === 'tech_data') {
    vec.cs = Math.min(1.0, vec.cs + 0.3);
    vec.eng = Math.min(1.0, vec.eng + 0.25);
    vec.mat = Math.min(1.0, vec.mat + 0.15);
  } else if (modeA.careerGoal === 'finance_policy') {
    vec.eco = Math.min(1.0, vec.eco + 0.38);
    vec.mat = Math.min(1.0, vec.mat + 0.16);
    vec.cs = Math.min(1.0, vec.cs + 0.12);
  }

  // Special Course Economics preference (applies in BOTH modes)
  if (modeA.economicsInterest === 'first_priority') {
    vec.eco = 1.0;
    vec.mat = Math.max(vec.mat, 0.72);
  } else if (modeA.economicsInterest === 'interested_with_subjects') {
    vec.eco = Math.max(vec.eco, 0.8);
  } else if (modeA.economicsInterest === 'no_economics') {
    vec.eco = 0.05;
  }

  // Special Course CDS / Data preference (applies in BOTH modes)
  if (modeA.cdsPreference === 'yes_prefer') {
    vec.cs = Math.min(1.0, vec.cs + 0.28);
    vec.mat = Math.min(1.0, vec.mat + 0.15);
  } else if (modeA.cdsPreference === 'no_pure_science') {
    vec.bio = Math.min(1.0, vec.bio + 0.12);
    vec.che = Math.min(1.0, vec.che + 0.12);
    vec.phy = Math.min(1.0, vec.phy + 0.12);
  }

  if (mode === 'after_exam') {
    // Blend Mode B 1-5 explicit ratings strongly (normalized 0..1)
    for (const { key } of TAG_LABELS) {
      const rating = modeB.ratings[key] ?? 3;
      const normalized = Math.max(0, Math.min(1, (rating - 1) / 4));
      vec[key] = vec[key] * 0.38 + normalized * 0.62;
    }
  }

  return vec;
}

function computeBranchScore(
  program: ProgramMeta,
  matrix: TagScoreMatrix,
  userVec: Record<TagKey, number>,
  modeA: ModeAAnswers
): number {
  const row = matrix[program.id] ?? DEFAULT_TAG_MATRIX[program.id];
  let weightedSum = 0;
  let maxPossible = 0;

  for (const { key } of TAG_LABELS) {
    const tagStrength = row[key] ?? 0; // 0..3
    const userAff = userVec[key] ?? 0.35; // 0..1
    weightedSum += (tagStrength / 3) * userAff;
    maxPossible += tagStrength / 3;
  }

  let base = maxPossible > 0 ? weightedSum / maxPossible : 0.45;

  // Degree track alignment
  if (modeA.degreeTrack && modeA.degreeTrack !== 'all' && modeA.degreeTrack !== 'none' && modeA.degreeTrack !== 'skip') {
    if (modeA.degreeTrack === program.degreeGroup) {
      base = Math.min(1.0, base + 0.22);
    } else {
      base = Math.max(0.05, base - 0.14);
    }
  }

  // Dedicated Economics decision adjustment
  if (program.degreeGroup === 'bs_econ') {
    if (modeA.economicsInterest === 'first_priority') {
      base = Math.min(1.0, base + 0.32);
    } else if (modeA.economicsInterest === 'interested_with_subjects') {
      base = Math.min(1.0, base + 0.14);
    } else if (modeA.economicsInterest === 'backup_only') {
      base = Math.max(0.08, base - 0.12);
    } else if (modeA.economicsInterest === 'no_economics') {
      base = Math.max(0.02, base - 0.35);
    }
  }

  // Dedicated CDS / Data specialization adjustment (Kolkata CDS #3, Bhopal DSE #10)
  if (program.id === 3 || program.id === 10) {
    if (modeA.cdsPreference === 'yes_prefer') {
      base = Math.min(1.0, base + 0.2);
    } else if (modeA.cdsPreference === 'no_pure_science') {
      base = Math.max(0.05, base - 0.16);
    }
  }

  // IISER Bhopal B.Tech non-desired branch decision adjustment (#9 EECS, #10 DSE, #11 Chemical Engg)
  if (program.degreeGroup === 'btech') {
    const wantsEngOrChem =
      modeA.primarySubject === 'eng' ||
      modeA.primarySubject === 'cs' ||
      (program.id === 11 && modeA.primarySubject === 'che');

    if (modeA.btechFallback === 'take_btech_any') {
      // Student accepts Bhopal B.Tech even in an off-choice branch over lower BS-MS options
      base = Math.min(1.0, base + (program.id === 11 ? 0.2 : 0.14));
    } else if (modeA.btechFallback === 'prefer_bsms_instead') {
      // If branch isn't exact target, keep BS-MS pure sciences ahead
      if (!wantsEngOrChem || program.id === 11) {
        base = Math.max(0.04, base - 0.26);
      }
    } else if (modeA.btechFallback === 'only_desired_branch') {
      if (program.id === 11 && modeA.primarySubject !== 'che' && modeA.primarySubject !== 'eng') {
        base = Math.max(0.03, base - 0.34);
      } else if (!wantsEngOrChem) {
        base = Math.max(0.04, base - 0.22);
      }
    }
  }

  // Dedicated primary subject boost
  if (modeA.primarySubject === 'cs' && (program.id === 3 || program.id === 10 || program.id === 9)) {
    base = Math.min(1.0, base + 0.12);
  }
  if (modeA.primarySubject === 'eng' && (program.id === 9 || program.id === 10 || program.id === 11)) {
    base = Math.min(1.0, base + 0.14);
  }
  if (modeA.primarySubject === 'eco' && (program.id === 12 || program.id === 13)) {
    base = Math.min(1.0, base + 0.16);
  }
  if (modeA.primarySubject === 'env' && (program.id === 2 || program.id === 4)) {
    base = Math.min(1.0, base + 0.1);
  }

  return Math.max(0, Math.min(1, base));
}

function computeInstituteScore(
  program: ProgramMeta,
  modeA: ModeAAnswers
): number {
  let score = 0.55;

  if (modeA.campusAgePref === 'settled') {
    if (program.legacyTier === 'settled') score += 0.22;
    else if (program.legacyTier === 'mid') score += 0.08;
    else score -= 0.08;
  } else if (modeA.campusAgePref === 'newer') {
    if (program.legacyTier === 'newer') score += 0.2;
    else if (program.legacyTier === 'mid') score += 0.1;
  } else {
    if (program.legacyTier === 'settled') score += 0.08;
    else if (program.legacyTier === 'mid') score += 0.04;
  }

  if (modeA.campusSetting && modeA.campusSetting !== 'no_pref' && modeA.campusSetting !== 'none' && modeA.campusSetting !== 'skip') {
    if (modeA.campusSetting === program.campusStyle) score += 0.16;
    else score -= 0.04;
  }

  if (modeA.weatherPref && modeA.weatherPref !== 'adjust' && modeA.weatherPref !== 'none' && modeA.weatherPref !== 'skip') {
    if (modeA.weatherPref === program.climateTag) score += 0.1;
    else score -= 0.05;
  }

  if (modeA.cdsPreference === 'yes_prefer' && [3, 10, 12, 13].includes(program.id)) {
    score += 0.08;
  }

  return Math.max(0.05, Math.min(1, score));
}

function computeHomeAndRegionScore(program: ProgramMeta, modeA: ModeAAnswers): number {
  const closeness = modeA.homeState ? computeHomeCloseness(modeA.homeState, program) : 0.3;

  let regionMatch = 0.4;
  if (modeA.preferredRegion && modeA.preferredRegion !== 'Anywhere' && modeA.preferredRegion !== 'none' && modeA.preferredRegion !== 'skip') {
    regionMatch = program.region === modeA.preferredRegion ? 1.0 : 0.15;
  }

  let distFactor = 0.5;
  if (modeA.distancePref === 'same_state') {
    distFactor = closeness >= 1.0 ? 1.0 : closeness >= 0.6 ? 0.45 : 0.1;
  } else if (modeA.distancePref === 'nearby_state') {
    distFactor = closeness >= 0.6 ? 0.95 : closeness >= 0.3 ? 0.55 : 0.2;
  } else if (modeA.distancePref === 'anywhere') {
    distFactor = 0.6;
  }

  const combined = closeness * 0.45 + regionMatch * 0.25 + distFactor * 0.3;
  return Math.max(0, Math.min(1, combined));
}

function evaluateChanceForProgram(
  programId: number,
  mode: DeciderMode,
  modeB: ModeBAnswers
): {
  chanceLabel: ChanceLabel | null;
  chanceDetail: string | null;
  closingRankText: string | null;
  targetMarksText: string | null;
} {
  if (mode !== 'after_exam') {
    return { chanceLabel: null, chanceDetail: null, closingRankText: null, targetMarksText: null };
  }

  const predProg = PREDICTOR_PROGRAMS.find((p) => p.id === programId);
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
  const validMarks = marksVal !== null && Number.isFinite(marksVal) && marksVal >= 0 && marksVal <= 240 ? marksVal : null;
  const crlVal = modeB.crlRank.trim() === '' ? null : Number(modeB.crlRank.replace(/,/g, ''));
  const validCrl = crlVal !== null && Number.isFinite(crlVal) && crlVal > 0 ? crlVal : null;

  if (validMarks === null && validCrl === null) {
    return {
      chanceLabel: 'Not estimated',
      chanceDetail: 'Enter your exact marks or overall CRL rank to view an estimate. Estimate, not a guarantee.',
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
        chanceLabel: 'Unlikely',
        chanceDetail: `CRL ${validCrl.toLocaleString('en-IN')} is above the ${supportedCat} closing CRL estimate (${closingRangeStr}). Still keep it above options you want less. Estimate, not a guarantee.`,
        closingRankText: closingRangeStr,
        targetMarksText: targetRangeStr,
      };
    }
  }

  if (validMarks !== null) {
    const standing = evaluateProgramStanding(validMarks, targetRangeStr);
    const rankEst = calculateApproximateOverallRank(validMarks);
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
      return {
        chanceLabel: 'Unlikely',
        chanceDetail: `${validMarks} marks is ${standing.diffFromLower ?? ''} marks below ${supportedCat} target (${targetRangeStr}). Keep higher if you truly want it. Estimate, not a guarantee.`,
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

function buildReasonsForProgram(
  program: ProgramMeta,
  eligibleMaths: boolean,
  matrix: TagScoreMatrix,
  modeA: ModeAAnswers,
  mode: DeciderMode,
  modeB: ModeBAnswers
): string[] {
  if (!eligibleMaths) {
    return [
      'Needs Class 12 Mathematics for eligibility.',
      'Placed below your eligible options automatically.',
    ];
  }

  const reasons: string[] = [];
  const row = matrix[program.id] ?? DEFAULT_TAG_MATRIX[program.id];

  if (modeA.primarySubject && modeA.primarySubject !== 'none' && modeA.primarySubject !== 'skip') {
    const label = TAG_LABELS.find((t) => t.key === modeA.primarySubject)?.label ?? modeA.primarySubject;
    const strength = row[modeA.primarySubject] ?? 0;
    if (strength >= 3) {
      reasons.push(`Strong match for your main interest in ${label}.`);
    } else if (strength === 2) {
      reasons.push(`Offers solid exposure to ${label}.`);
    }
  }

  if (program.degreeGroup === 'bs_econ') {
    if (modeA.economicsInterest === 'first_priority') {
      reasons.push('Prioritised because you placed Economics as a first-priority track.');
    } else if (modeA.economicsInterest === 'interested_with_subjects') {
      reasons.push('Included higher as you are open to Economics alongside your core subjects.');
    } else if (modeA.economicsInterest === 'no_economics') {
      reasons.push('Ranked lower since you opted against Economics tracks.');
    }
  }

  if (program.degreeGroup === 'btech') {
    if (modeA.btechFallback === 'take_btech_any') {
      reasons.push('Boosted as you are open to IISER Bhopal B.Tech even outside your first branch.');
    } else if (modeA.btechFallback === 'prefer_bsms_instead' || modeA.btechFallback === 'only_desired_branch') {
      reasons.push('Adjusted based on your strict B.Tech branch vs BS-MS preference.');
    } else {
      reasons.push('4-year B.Tech engineering pathway at IISER Bhopal.');
    }
  } else if (program.id === 3) {
    reasons.push(
      modeA.cdsPreference === 'yes_prefer'
        ? 'Boosted for Computational & Data Sciences preference inside a 5-yr BS-MS.'
        : 'Focused Computational & Data Sciences BS-MS pathway.'
    );
  } else if (modeA.careerGoal === 'research_phd' && program.degreeGroup === 'bs_ms') {
    reasons.push('5-year BS-MS structure well suited for research and PhD readiness.');
  }

  if (modeA.homeState) {
    const closeness = computeHomeCloseness(modeA.homeState, program);
    if (closeness >= 1.0) {
      reasons.push(`Located in your home state (${program.state}).`);
    } else if (closeness >= 0.6) {
      reasons.push(`In ${program.state}, neighbouring ${modeA.homeState}.`);
    } else if (closeness >= 0.3) {
      reasons.push(`Within your home region (${program.region} India).`);
    }
  }

  if (reasons.length < 2 && mode === 'after_exam') {
    const topRated = TAG_LABELS.slice()
      .sort((a, b) => (modeB.ratings[b.key] ?? 3) - (modeB.ratings[a.key] ?? 3))
      .find((t) => (row[t.key] ?? 0) >= 2 && (modeB.ratings[t.key] ?? 3) >= 4);
    if (topRated) {
      reasons.push(`Aligns with your high rating (${modeB.ratings[topRated.key]}/5) for ${topRated.label}.`);
    }
  }

  if (reasons.length < 2) {
    reasons.push(
      program.legacyTier === 'settled'
        ? `Established campus in ${program.state} (${program.region} India).`
        : `Growing campus in ${program.state} (${program.region} India) with flexible academic pathways.`
    );
  }

  return reasons.slice(0, 3);
}

export function evaluateCollegeDecider(params: {
  mode: DeciderMode;
  modeA: ModeAAnswers;
  modeB: ModeBAnswers;
  tagMatrix?: TagScoreMatrix;
  customOrderIds?: number[] | null;
}): DeciderEvaluationResult {
  const { mode, modeA, modeB, tagMatrix = DEFAULT_TAG_MATRIX, customOrderIds } = params;
  const hasMaths = modeA.hasClass12Maths !== 'no';
  const weights = getDynamicWeights(modeA.mattersMore);
  const userVec = computeTagAffinityVector(mode, modeA, modeB);

  const scored = DECIDER_PROGRAMS.map((program) => {
    const eligibleMaths = hasMaths || !program.mathsRequired;

    const branchScore = computeBranchScore(program, tagMatrix, userVec, modeA);
    const instituteScore = computeInstituteScore(program, modeA);
    const homeScore = computeHomeAndRegionScore(program, modeA);

    const rawFit =
      branchScore * weights.branch +
      instituteScore * weights.institute +
      homeScore * weights.home;

    const confidencePct = eligibleMaths
      ? Math.max(50, Math.min(79, Math.round(48 + rawFit * 31)))
      : 50;

    const chance = evaluateChanceForProgram(program.id, mode, modeB);
    const reasons = buildReasonsForProgram(program, eligibleMaths, tagMatrix, modeA, mode, modeB);

    return {
      program,
      fitScore: eligibleMaths ? rawFit : -1,
      confidencePct,
      eligibleMaths,
      reasons,
      chanceLabel: chance.chanceLabel,
      chanceDetail: chance.chanceDetail,
      closingRankText: chance.closingRankText,
      targetMarksText: chance.targetMarksText,
    } satisfies ScoredProgramResult;
  });

  const suggestedSorted = [...scored].sort((a, b) => {
    if (a.eligibleMaths !== b.eligibleMaths) return a.eligibleMaths ? -1 : 1;
    if (b.fitScore !== a.fitScore) return b.fitScore - a.fitScore;
    return a.program.id - b.program.id;
  });

  const suggestedOrderIds = suggestedSorted.map((s) => s.program.id);

  let finalOrdered = suggestedSorted;
  if (customOrderIds && customOrderIds.length === DECIDER_PROGRAMS.length) {
    const byId = new Map(suggestedSorted.map((item) => [item.program.id, item]));
    const customList = customOrderIds
      .map((id) => byId.get(id))
      .filter((item): item is ScoredProgramResult => Boolean(item));
    if (customList.length === DECIDER_PROGRAMS.length) {
      finalOrdered = customList;
    }
  }

  const activeOrderIds = finalOrdered.map((s) => s.program.id);

  const notices: string[] = [];
  if (!hasMaths) {
    notices.push(
      'Without Class 12 Maths, 6 Maths-required options (CDS, B.Tech & BS Econ) are moved to the bottom.'
    );
  } else {
    notices.push('All 13 IISER BS-MS, B.Tech & BS Economics options are predicted purely from your answers.');
  }

  if (modeA.economicsInterest === 'first_priority') {
    notices.push('Economics BS tracks are ranked strongly as you marked Economics as a first priority.');
  } else if (modeA.btechFallback === 'prefer_bsms_instead' && hasMaths) {
    notices.push('BS-MS science campuses stay prioritised over an unwanted IISER Bhopal B.Tech branch.');
  } else if (modeA.btechFallback === 'take_btech_any' && hasMaths) {
    notices.push('IISER Bhopal B.Tech tracks stay competitive even outside your first branch choice.');
  } else if (modeA.mattersMore === 'Home' && modeA.homeState) {
    notices.push(
      `Home proximity (${modeA.homeState}) carries strong weight — remember living in a state gives no admission advantage.`
    );
  } else if (modeA.primarySubject && modeA.primarySubject !== 'none' && modeA.primarySubject !== 'skip') {
    const subjLabel = TAG_LABELS.find((t) => t.key === modeA.primarySubject)?.label ?? modeA.primarySubject;
    notices.push(`Your strongest academic pull is ${subjLabel}; predicted order reflects that fit.`);
  } else {
    notices.push('Your predicted order balances subject fit, campus setting, and regional comfort.');
  }

  if (mode === 'after_exam') {
    notices.push(
      'Preference order stays based on what you want — chance labels never push a college down.'
    );
  } else {
    notices.push(
      'Before-exam marks entered are recorded on your report; they do not restrict your preference order.'
    );
  }

  const nirfReminder =
    typeof modeA.nirfImportance === 'number' && modeA.nirfImportance >= 4;

  return {
    ordered: finalOrdered,
    suggestedOrderIds,
    activeOrderIds,
    notices: notices.slice(0, 3),
    nirfReminder,
    mathsExcludedCount: hasMaths ? 0 : 6,
  };
}
