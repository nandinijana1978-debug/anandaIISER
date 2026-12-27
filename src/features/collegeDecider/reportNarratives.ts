import { DEFAULT_TAG_MATRIX, TAG_LABELS } from './programs';
import { getExplicitStrengthScore } from './subjectBadges';
import { computeHomeCloseness } from './scoring';
import { resolveCounsellingSettings } from './settings';
import type {
  DeciderEvaluationResult,
  DeciderSessionState,
  PremiumDeciderContent,
  ProgramMeta,
  ScoredProgramResult,
  TagKey,
} from './types';

function isSet(val: unknown): val is string {
  return typeof val === 'string' && val.trim() !== '' && val !== 'none' && val !== 'skip';
}

function formatEnglishList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function getSubjectLabel(key: string): string {
  if (!isSet(key)) return '';
  return TAG_LABELS.find((t) => t.key === key)?.label ?? key;
}

export function formatCareerGoalLabel(goal: string): string {
  switch (goal) {
    case 'research_phd':
      return 'Research & Academia (PhD / Scientist)';
    case 'tech_data':
      return 'Tech & Data Science';
    case 'engineering':
      return 'Engineering';
    case 'finance_policy':
      return 'Economics, Finance & Public Policy';
    case 'exploring':
      return 'Not sure / Exploring';
    default:
      return '';
  }
}

export function formatDegreeTrackLabel(track: string): string {
  switch (track) {
    case 'bs_ms':
      return '5-Year BS-MS Dual Degree';
    case 'btech':
      return '4-Year B.Tech (IISER Bhopal)';
    case 'bs_econ':
      return '4-Year BS Economic Sciences';
    case 'all':
      return 'Open to All Degree Formats';
    default:
      return '';
  }
}

export function formatBtechBranchLabel(branch: string): string {
  switch (branch) {
    case 'dse':
      return 'Data Science and Engineering (DSE)';
    case 'eecs':
      return 'Electrical Engineering and Computer Science (EECS)';
    case 'chem':
      return 'Chemical Engineering';
    case 'any':
      return 'Any B.Tech branch';
    case 'not_interested':
      return 'Not interested in B.Tech';
    default:
      return '';
  }
}

export function formatBtechStrictLabel(strict: string): string {
  switch (strict) {
    case 'only_this':
      return 'Only this branch (move other branches to bottom)';
    case 'other_fine':
      return 'Other B.Tech branches are fine';
    default:
      return '';
  }
}

export function formatEconomicsInterestText(val: string): string {
  switch (val) {
    case 'want':
    case 'first_priority':
      return 'Want it / First priority';
    case 'open':
    case 'interested_with_subjects':
      return 'Open to Economics';
    case 'not_interested':
    case 'no_economics':
      return 'Not interested';
    case 'backup_only':
      return 'Backup option only';
    default:
      return '';
  }
}

export function formatCdsPreferenceText(val: string): string {
  switch (val) {
    case 'open_cds':
    case 'yes_prefer':
    case 'open_mix':
      return 'Open to Kolkata CDS';
    case 'only_pure_bsms':
    case 'no_pure_science':
      return 'Only pure BS-MS';
    default:
      return '';
  }
}

export function formatBtechFallbackText(val: string): string {
  switch (val) {
    case 'take_btech_any':
      return 'Open to any Bhopal B.Tech branch';
    case 'prefer_bsms_instead':
      return 'Prefer BS-MS over an unwanted B.Tech branch';
    case 'only_desired_branch':
      return 'Only exact matching B.Tech branch';
    default:
      return '';
  }
}

export function generateCounsellingCode(session: DeciderSessionState): string {
  if (session.mode === 'before_exam' && session.beforeExamCode && session.beforeExamCode.trim()) {
    return session.beforeExamCode.trim();
  }
  if (session.mode === 'after_exam' && session.afterExamCode && session.afterExamCode.trim()) {
    return session.afterExamCode.trim();
  }
  if (session.counsellingCode && session.counsellingCode.trim()) {
    return session.counsellingCode.trim();
  }
  const seed = `${session.modeB.studentName}|${session.modeA.homeState}|${session.modeB.category}|${session.updatedAtIso}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(5, '0').slice(0, 5);
  return `NSI27-${suffix}`;
}

const CAMPUS_DISTINCTION_NOTES: Record<number, string> = {
  1: 'IISER Pune (Maharashtra) is a mature campus situated near major national labs (NCL, IUCAA, TIFR-NCRA) with strong research exposure across natural sciences.',
  2: 'IISER Kolkata (Mohanpur, West Bengal) is a settled residential campus known for deep research output across natural sciences and Earth Sciences, separate from its CDS track.',
  3: 'IISER Kolkata’s 5-year BS-MS Computational & Data Sciences (CDS) is a dedicated quantitative computing track, distinct from its standard natural-science BS-MS.',
  4: 'IISER Mohali (Punjab, Chandigarh region) is a settled permanent campus well-regarded across core sciences as well as Earth and Environmental Sciences.',
  5: 'IISER Bhopal (Madhya Pradesh) is a large permanent campus uniquely co-housing BS-MS, B.Tech, and Economic Sciences under one roof.',
  6: 'IISER Thiruvananthapuram (Vithura campus in the Western Ghats, Kerala) is an established campus notable for ecological biodiversity proximity alongside physical and chemical labs.',
  7: 'IISER Tirupati (Andhra Pradesh) operates on its permanent campus alongside its BS Economics & Statistical Sciences degree and regional IIT Tirupati collaborations.',
  8: 'IISER Berhampur (coastal Odisha) is a developing permanent campus offering growing research labs and distinctive coastal/marine and earth-system access.',
  9: 'IISER Bhopal B.Tech in Electrical Engineering & Computer Science (EECS) focuses on circuits, systems engineering, and computing over four years.',
  10: 'IISER Bhopal B.Tech in Data Science & Engineering (DSE) focuses on machine learning, optimization, databases, and scalable data systems over four years.',
  11: 'IISER Bhopal B.Tech in Chemical Engineering focuses on process design, thermodynamics, reaction engineering, and materials over four years.',
  12: 'IISER Bhopal BS in Economic Sciences covers micro/macro theory, econometrics, finance, and quantitative policy modelling over four years.',
  13: 'IISER Tirupati BS in Economics & Statistical Sciences (started August 2025) pairs formal economic theory tightly with probability and statistical inference over four years.',
};

const BSMS_SUBJECT_ANGLES: Record<number, string> = {
  1: 'through flexible modular electives without a rigid Year-1 branch lock',
  2: 'alongside large active PhD cohorts in its Mohanpur departmental labs',
  4: 'after completing its broad two-year PCMB core before declaring a major',
  5: 'with the option to add B.Tech or Economics cross-department electives',
  6: 'including pathways into its thematic i²-Sciences interdisciplinary streams (i² Data Sciences, i² Earth, Environmental & Sustainability Sciences, and others)',
  7: 'across core natural-science departments on its permanent campus',
  8: 'with research labs on a newer campus',
};

function getFallbackProgramFact(program: ProgramMeta): string {
  const mathsClause = program.mathsRequired
    ? 'Class 12 Mathematics is mandatory for eligibility.'
    : 'Open to both Maths and non-Maths Class 12 backgrounds.';

  const distinction = CAMPUS_DISTINCTION_NOTES[program.id];
  if (distinction) {
    return `${distinction} ${mathsClause}`;
  }

  return `${program.campus} in ${program.state} offers the ${program.shortName}. ${mathsClause}`;
}

function getSubjectFitSentence(
  program: ProgramMeta,
  session: DeciderSessionState,
  content: PremiumDeciderContent | null
): string | null {
  const matrixRow =
    content?.tagMatrix?.[program.id] ?? DEFAULT_TAG_MATRIX[program.id];
  const primary = session.modeA.primarySubject;
  const secondaries = session.modeA.secondarySubjects;

  const parts: string[] = [];
  const bsmsAngle =
    program.degreeGroup === 'bs_ms'
      ? program.id === 5 && session.modeA.hasClass12Maths === 'no'
        ? 'across its core natural-science departments'
        : BSMS_SUBJECT_ANGLES[program.id]
      : undefined;

  if (isSet(primary)) {
    const label = getSubjectLabel(primary);
    const explicitPrimary = getExplicitStrengthScore(content, program.id, primary as TagKey);
    const strength =
      explicitPrimary !== null
        ? explicitPrimary >= 4
          ? 3
          : explicitPrimary === 3
            ? 2
            : explicitPrimary >= 1
              ? 1
              : 0
        : (matrixRow?.[primary as TagKey] ?? 0);
    if (strength >= 3) {
      if (bsmsAngle) {
        parts.push(`Supports your primary ${label} focus ${bsmsAngle}.`);
      } else {
        parts.push(`Directly matches your primary interest in ${label} within a specialized curriculum.`);
      }
    } else if (strength === 2) {
      parts.push(
        bsmsAngle
          ? `Gives supporting coursework in ${label} ${bsmsAngle}, though it is not the sole core focus here.`
          : `Provides supporting exposure to ${label}, though it is not the primary specialization here.`
      );
    } else if (strength === 1) {
      parts.push(`Your main interest in ${label} has only limited coverage in this track.`);
    } else {
      parts.push(`Your primary interest in ${label} is not a core focus of this programme, making this a weak subject match.`);
    }
  }

  if (secondaries.length > 0) {
    const matchedSecs: string[] = [];
    const weakSecs: string[] = [];
    for (const sec of secondaries) {
      const sLabel = getSubjectLabel(sec);
      const explicitSec = getExplicitStrengthScore(content, program.id, sec);
      const sVal =
        explicitSec !== null
          ? explicitSec >= 4
            ? 3
            : explicitSec === 3
              ? 2
              : explicitSec >= 1
                ? 1
                : 0
          : (matrixRow?.[sec] ?? 0);
      if (sVal >= 2) matchedSecs.push(sLabel);
      else weakSecs.push(sLabel);
    }
    if (matchedSecs.length > 0) {
      if (program.degreeGroup === 'bs_ms') {
        const explorePhrase =
          program.id === 6
            ? 'electives, or a minor if you take a basic-science major'
            : 'minor/elective options';
        parts.push(
          `Your secondary interest in ${matchedSecs.join(' and ')} can also be explored alongside it via ${program.campus}’s ${explorePhrase}.`
        );
      } else {
        parts.push(`It also touches your secondary preference in ${matchedSecs.join(' and ')}.`);
      }
    } else if (weakSecs.length > 0 && isSet(primary)) {
      parts.push(`Secondary preference in ${weakSecs.join(' and ')} is lightly represented here.`);
    }
  }

  const explicitRatings = session.modeA.subjectInterestRatings;
  if (explicitRatings) {
    const primaryRating =
      primary === 'bio' || primary === 'che' || primary === 'phy' || primary === 'mat' || primary === 'cs'
        ? explicitRatings[primary]
        : undefined;
    if (isSet(primary) && typeof primaryRating === 'number') {
      const pLabel = getSubjectLabel(primary);
      if (primaryRating >= 4) {
        parts.push(`Your explicit interest rating in ${pLabel} is high (${primaryRating}/5).`);
      } else if (primaryRating <= 2) {
        parts.push(
          `Note: you rated your first subject (${pLabel}) at ${primaryRating}/5 — confirm it genuinely leads your preferences.`
        );
      }
    }

    if (parts.length === 0) {
      const ratedHigh = (['bio', 'che', 'phy', 'mat', 'cs'] as const)
        .filter((k) => typeof explicitRatings[k] === 'number' && (explicitRatings[k] as number) >= 4)
        .filter((k) => (matrixRow?.[k] ?? 0) >= 2)
        .map((k) => `${getSubjectLabel(k)} (${explicitRatings[k]}/5)`);
      if (ratedHigh.length > 0) {
        parts.push(
          bsmsAngle
            ? `Coursework aligns with your higher-rated areas (${ratedHigh.slice(0, 2).join(', ')}) ${bsmsAngle}.`
            : `Coursework matches your higher-rated subject areas (${ratedHigh.slice(0, 2).join(', ')}).`
        );
      }
    }
  }

  return parts.length > 0 ? parts.join(' ') : null;
}

function getGoalAndTrackFitSentence(
  program: ProgramMeta,
  session: DeciderSessionState
): string | null {
  const {
    careerGoal,
    degreeTrack,
    btechBranch,
    btechBranchStrict,
    economicsInterest,
    cdsPreference,
    codingComfort,
  } = session.modeA;
  const bits: string[] = [];

  if (isSet(degreeTrack) && degreeTrack !== 'all') {
    if (degreeTrack === program.degreeGroup) {
      bits.push(`Matches your preferred ${formatDegreeTrackLabel(degreeTrack)} structure.`);
    } else if (degreeTrack === 'bs_ms' && program.degreeGroup === 'btech') {
      bits.push('You chose to move B.Tech to the end, so B.Tech programmes were placed toward the bottom.');
    } else {
      bits.push(
        `Differs from your stated ${formatDegreeTrackLabel(degreeTrack)} preference, so confirm curriculum flexibility before ranking it high.`
      );
    }
  }

  if (program.degreeGroup === 'bs_econ') {
    if (economicsInterest === 'want' || economicsInterest === 'first_priority') {
      bits.push('Economics was placed in an elevated track position because you marked Economics as a priority.');
    } else if (economicsInterest === 'open' || economicsInterest === 'interested_with_subjects') {
      bits.push('Because you are open to Economics, Tirupati & Bhopal Economics are positioned ahead of unchosen B.Tech branches.');
    } else if (economicsInterest === 'not_interested' || economicsInterest === 'no_economics') {
      bits.push('You opted against Economics tracks, so BS Economics options stay at the bottom.');
    }
  }

  if (program.id === 3) {
    const expressedCdsInterest =
      cdsPreference === 'open_cds' ||
      cdsPreference === 'yes_prefer' ||
      cdsPreference === 'open_mix' ||
      session.modeA.primarySubject === 'cs' ||
      session.modeA.secondarySubjects.includes('cs') ||
      careerGoal === 'tech_data';
    if (cdsPreference === 'only_pure_bsms' || cdsPreference === 'no_pure_science') {
      bits.push('You preferred pure BS-MS only, so Kolkata CDS was moved to the end (above other rejected options if applicable).');
    } else if (expressedCdsInterest) {
      bits.push('CDS is a 5-year BS-MS degree focused on computational and data sciences.');
    }
  } else if (
    program.id === 10 &&
    (session.modeA.primarySubject === 'cs' ||
      session.modeA.secondarySubjects.includes('cs') ||
      cdsPreference === 'open_cds' ||
      cdsPreference === 'yes_prefer')
  ) {
    bits.push('4-year B.Tech engineering degree focused on data science and computing.');
  }

  if (program.degreeGroup === 'btech') {
    if (btechBranch === 'not_interested') {
      bits.push('You opted out of B.Tech, so engineering tracks were moved to the bottom.');
    } else if (
      (btechBranch === 'dse' && program.id === 10) ||
      (btechBranch === 'eecs' && program.id === 9) ||
      (btechBranch === 'chem' && program.id === 11)
    ) {
      bits.push(`Matches your selected B.Tech branch (${formatBtechBranchLabel(btechBranch)}).`);
    } else if (btechBranchStrict === 'only_this' && (btechBranch === 'dse' || btechBranch === 'eecs' || btechBranch === 'chem')) {
      bits.push('Moved toward the bottom because you asked for your selected B.Tech branch only.');
    }
  }

  if (isSet(careerGoal)) {
    if (careerGoal === 'research_phd') {
      if (program.degreeGroup === 'bs_ms') {
        bits.push('The 5-year BS-MS thesis year supports your Research/PhD goal.');
      } else {
        bits.push('You can still pursue research/MS-PhD from a 4-year track, though the undergraduate curriculum is less research-thesis centric than a 5-year BS-MS.');
      }
    } else if (careerGoal === 'tech_data' || careerGoal === 'engineering') {
      if ([3, 9, 10, 11].includes(program.id)) {
        bits.push(`Strong quantitative/technical alignment for your ${formatCareerGoalLabel(careerGoal)} goal.`);
      } else if (program.id === 1 || program.id === 6) {
        bits.push('Check computing minor/i² Data Science electives here to bridge core science with your technical career goal.');
      } else {
        bits.push('To connect this core-science track with a technical goal, add programming, systems, and quantitative electives early.');
      }
    } else if (careerGoal === 'finance_policy') {
      if (program.degreeGroup === 'bs_econ' || program.id === 3 || program.id === 10) {
        bits.push('Relevant quantitative background for Economics, Finance, or Policy careers.');
      } else {
        bits.push('Less directly tailored to Finance & Policy than an Economics track unless paired with quantitative/economics electives.');
      }
    }
  }

  if (codingComfort === 'lab' && [3, 9, 10].includes(program.id)) {
    bits.push('Note: you prefer wet-lab/theoretical work over heavy coding, whereas this track is coding-intensive.');
  } else if (codingComfort === 'love' && [3, 9, 10].includes(program.id)) {
    bits.push('Matches your preference for heavy coding & computational work.');
  }

  return bits.length > 0 ? bits.join(' ') : null;
}

function getLocationFitSentence(
  program: ProgramMeta,
  session: DeciderSessionState
): string | null {
  const { homeState, nearHomeImportance, distancePref, preferredRegion } = session.modeA;
  const bits: string[] = [];

  if (homeState.trim()) {
    const close = computeHomeCloseness(homeState, program);
    if (close >= 1.0) {
      bits.push(`Located in your home state (${program.state}).`);
    } else if (close >= 0.6) {
      bits.push(`Campus in ${program.state}, neighbouring ${homeState.trim()} (near-home preference never changes the order).`);
    } else if (close >= 0.3) {
      bits.push(`Located in ${program.state} within your ${program.region} region (context only; does not change the order).`);
    } else if ((typeof nearHomeImportance === 'number' && nearHomeImportance >= 4) || distancePref === 'same_state' || distancePref === 'nearby_state') {
      bits.push(
        `Located in ${program.state} (${program.region} India), outside ${homeState.trim()} (near-home preference never changes the order).`
      );
    }
  }

  if (isSet(preferredRegion) && preferredRegion !== 'Anywhere') {
    if (program.region === preferredRegion) {
      if (bits.length === 0) {
        bits.push(`In your noted ${preferredRegion} region (${program.state}) — region preference is for reference only and did not change the order.`);
      }
    } else if (bits.length === 0) {
      bits.push(`Located in ${program.region} India (${program.state}), outside your noted ${preferredRegion} region (reference only; did not change the order).`);
    }
  }

  return bits.length > 0 ? bits.join(' ') : null;
}

export function buildProgrammeJustificationParagraph(
  item: ScoredProgramResult,
  session: DeciderSessionState,
  content: PremiumDeciderContent | null
): string {
  const card = content?.programCards?.[item.program.id];
  const factParts: string[] = [];

  const hasMaths = session.modeA.hasClass12Maths !== 'no';

  if (card?.whatItOffers) {
    let whatOffers = card.whatItOffers.trim();
    if (!item.eligibleMaths) {
      whatOffers = whatOffers.replace(/,\s*a Maths-mandatory interdisciplinary track/i, '');
    }
    if (item.program.id === 5 && !hasMaths) {
      whatOffers = whatOffers
        .replace(/\s*with exposure to both pure sciences and adjacent engineering\/economics ecosystems/i, ' across core natural sciences')
        .replace(/\s*and adjacent engineering\/economics ecosystems/i, '');
    }
    factParts.push(whatOffers);
    if (
      item.program.id === 13 &&
      !/august\s*2025/i.test(card.whatItOffers) &&
      !/august\s*2025/i.test(card.checkBeforeChoosing || '')
    ) {
      factParts.push('This programme started in August 2025.');
    }
    if (card.campusTip?.trim()) {
      let tip = card.campusTip.trim();
      if (!item.eligibleMaths) {
        tip = tip
          .replace(/^Maths mandatory;\s*/i, '')
          .replace(/Requires Class 12 Maths\.?\s*/i, '')
          .trim();
        if (tip) {
          tip = tip.charAt(0).toUpperCase() + tip.slice(1);
        }
      }
      if (item.program.id === 6) {
        // Campus is in the hills (Western Ghats): drop coastal/repeated monsoon weather sentence
        tip = tip
          .replace(/;\s*expect tropical coastal-humid monsoons\.?/i, '.')
          .replace(/\bcoastal[-\s]?humid\b/gi, '')
          .replace(/\bcoastal\b/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (tip && !/[.!?]$/.test(tip)) tip = `${tip}.`;
      }
      if (item.program.id === 8) {
        tip = tip.replace(/\bsmaller class cohorts\b/gi, 'growing research labs').trim();
      }
      if (tip) factParts.push(tip);
    } else if (CAMPUS_DISTINCTION_NOTES[item.program.id] && item.program.degreeGroup === 'bs_ms') {
      const distNote =
        item.program.id === 5 && !hasMaths
          ? 'IISER Bhopal (Madhya Pradesh) is a large permanent campus offering the 5-year BS-MS programme across natural sciences.'
          : CAMPUS_DISTINCTION_NOTES[item.program.id];
      factParts.push(distNote);
    }
    if (card.researchAreas && card.researchAreas.length > 0) {
      const areas = card.researchAreas.slice(0, 5).map((a) =>
        item.program.id === 6 && /^Data & Interdisciplinary i² tracks$/i.test(a.trim())
          ? 'i² Data Sciences & i² Earth, Environmental & Sustainability Sciences'
          : a.trim()
      );
      if (
        item.program.id === 8 &&
        !areas.some((a) => /earth|environmental/i.test(a))
      ) {
        areas.push('Earth & Environmental Sciences');
      }
      if (
        item.program.id === 6 &&
        !areas.some((a) => /i²\s*earth|sustainability/i.test(a))
      ) {
        areas.push('i² Earth, Environmental & Sustainability Sciences');
      }
      factParts.push(`Key areas: ${areas.join(', ')}.`);
    }
    if (card.checkBeforeChoosing) {
      let check = card.checkBeforeChoosing.trim();
      if (!item.eligibleMaths) {
        check = check
          .replace(/^(Mandatory Class 12 Mathematics|Requires Class 12 Maths)\.\s*/i, '')
          .replace(/\s*(Mandatory Class 12 Mathematics|Requires Class 12 Maths)\.?/i, '');
      }
      // Strip Kolkata CDS comparison from Bhopal DSE card unless student showed CDS interest and is eligible
      if (item.program.id === 10) {
        const cdsRelevant =
          item.eligibleMaths &&
          session.modeA.cdsPreference !== 'only_pure_bsms' &&
          session.modeA.cdsPreference !== 'no_pure_science' &&
          (session.modeA.cdsPreference === 'open_cds' ||
            session.modeA.cdsPreference === 'yes_prefer' ||
            session.modeA.primarySubject === 'cs' ||
            session.modeA.secondarySubjects.includes('cs'));
        if (!cdsRelevant) {
          check = check.replace(/\s*Compare curriculum overlap with Kolkata CDS[^.]*\./gi, '').trim();
        }
      }
      // Strip outdated placement/cohort/salary figures (e.g., Pune) and point to the official website
      if (/cohort of \d+|median package|\bLPA\b|\d+\s*students placed/i.test(check)) {
        check = check
          .replace(/In a recent graduating cohort[^.]*\./gi, '')
          .replace(/[^.]*\b(median package|LPA|students placed)[^.]*\./gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (item.program.id === 1) {
          check = check
            ? `${check} For current placement and higher-studies details, visit https://www.iiserpune.ac.in.`
            : 'For the latest curriculum, placements, and higher-studies details, check the official IISER Pune website: https://www.iiserpune.ac.in.';
        }
      }
      // Remove placement-guideline wording from B.Tech card
      check = check.replace(/\bexit\/placement guidelines\b/gi, 'curriculum and exit guidelines');
      // Sanitize TVM distance & coastal/monsoon wording even if stale in live Firestore
      if (item.program.id === 6) {
        check = check
          .replace(/~?\s*45\s*km/gi, 'about 40 km')
          .replace(/\s*with warm,\s*humid monsoon weather/gi, '')
          .replace(/\bcoastal[-\s]?humid\b/gi, '')
          .replace(/\bcoastal\b/gi, '')
          .replace(/iisertvm\.ac\.in/gi, 'https://www.iisertvm.ac.in')
          .replace(/https:\/\/www\.https:\/\/www\./gi, 'https://www.')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (!/no minor option|do not have a minor/i.test(check)) {
          check = `${check.replace(/\.?$/, '')} (note: i² students do not have a minor option).`;
        }
      }
      // Remove unverified mentoring/cohort claim for Tirupati
      if (item.program.id === 7) {
        check = check
          .replace(/smaller student-faculty cohort that enables closer lab mentoring\.?/gi, '')
          .replace(/close faculty interaction[^.]*\./gi, '')
          .trim();
      }
      // Remove smaller-class-cohort claim for Berhampur
      if (item.program.id === 8) {
        check = check
          .replace(/smaller class cohorts[^.]*\./gi, '')
          .trim();
      }
      // Remove B.Tech / BS Economics comparison on Bhopal BS-MS for non-Maths students
      if (item.program.id === 5 && !hasMaths) {
        check = check
          .replace(/Verify whether you prefer Bhopal BS-MS[\s\S]*?(?:4-year tracks\)\.?|\.\s*$|\.$)/gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (!check) {
          check = 'Check the latest 5-year BS-MS curriculum and major details on https://www.iiserb.ac.in.';
        }
      }
      if (check) factParts.push(check);
    }
  } else {
    const fallbackFact =
      item.program.id === 5 && !hasMaths
        ? 'IISER Bhopal (Madhya Pradesh) is a large permanent campus offering the 5-year BS-MS programme across natural sciences.'
        : !item.eligibleMaths
          ? `${CAMPUS_DISTINCTION_NOTES[item.program.id] ?? `${item.program.campus} in ${item.program.state} offers the ${item.program.shortName}.`}`
          : getFallbackProgramFact(item.program);
    factParts.push(fallbackFact);
  }

  const personalParts: string[] = [];

  if (!item.eligibleMaths) {
    const eligUrl = resolveCounsellingSettings(content).eligibilityUrl;
    personalParts.push(
      `Generally, without Class 12 Mathematics, admission to this programme is not possible, so no admission chance is shown and it is listed at the bottom. For more information, check the 2027 eligibility criteria here: ${eligUrl}`
    );
  } else {
    // Always lead with the exact recorded rule reason (from steps 2-6 or default position)
    if (item.reasons.length > 0) {
      personalParts.push(`Ranking reason: ${item.reasons.join(' ')}`);
    }

    const subjFit = getSubjectFitSentence(item.program, session, content);
    if (subjFit) personalParts.push(subjFit);

    const goalTrack = getGoalAndTrackFitSentence(item.program, session);
    if (goalTrack) personalParts.push(goalTrack);

    const locFit = getLocationFitSentence(item.program, session);
    if (locFit) personalParts.push(locFit);

    const { campusAgePref, campusSetting, weatherPref } = session.modeA;
    const contextNotes: string[] = [];
    if (
      isSet(campusAgePref) &&
      ((campusAgePref === 'newer' && item.program.legacyTier === 'newer') ||
        (campusAgePref === 'settled' && item.program.legacyTier === 'settled'))
    ) {
      contextNotes.push(
        campusAgePref === 'newer'
          ? 'newer campus age'
          : 'established campus age'
      );
    }
    if (isSet(campusSetting) && campusSetting !== 'no_pref' && campusSetting === item.program.campusStyle) {
      contextNotes.push(
        campusSetting === 'scenic_quiet'
          ? 'scenic & quiet setting'
          : campusSetting === 'tech_growth'
            ? 'tech & growth-focused setting'
            : 'legacy research setting'
      );
    }
    if (
      isSet(weatherPref) &&
      weatherPref !== 'adjust' &&
      weatherPref === item.program.climateTag &&
      !(item.program.id === 6 && weatherPref === 'coastal_humid')
    ) {
      contextNotes.push(
        weatherPref === 'coastal_humid'
          ? 'coastal/tropical climate'
          : weatherPref === 'cool_winter'
            ? 'cool-winter climate'
            : 'warm/dry climate'
      );
    }
    if (contextNotes.length > 0) {
      personalParts.push(
        `Context note (did not change rank): matches your noted ${contextNotes.join(', ')}.`
      );
    }

    if (session.mode === 'after_exam' && item.chanceLabel && item.chanceLabel !== 'Not estimated') {
      personalParts.push(
        `Prior-cycle chance indicator: ${item.chanceLabel} (kept independent of your preference ranking).`
      );
    }
  }

  return [...factParts, ...personalParts].join(' ');
}

export function buildFinalCounsellingAdviceParagraphs(
  session: DeciderSessionState,
  evaluation: DeciderEvaluationResult
): string[] {
  const { mode, modeA, modeB } = session;
  const paras: string[] = [];

  // 1. Marks, rank, and chance posture
  if (mode === 'after_exam') {
    const catText = modeB.category || 'your selected category';
    const marksStr = modeB.marks.trim();
    const crlStr = modeB.crlRank.trim();
    const likelyCount = evaluation.ordered.filter((o) => o.eligibleMaths && o.chanceLabel === 'Likely').length;
    const borderlineCount = evaluation.ordered.filter((o) => o.eligibleMaths && o.chanceLabel === 'Borderline').length;

    if (marksStr || crlStr) {
      const scoreDesc = [
        marksStr ? `${marksStr}/240 marks` : '',
        crlStr ? `CRL ${crlStr}` : '',
      ]
        .filter(Boolean)
        .join(' and ');

      if (likelyCount >= 4) {
        paras.push(
          `With ${scoreDesc}${modeB.category ? ` in the ${catText} category` : ''}, several options in your list fall into the Likely band based on prior-cycle estimates. Keep your top academic choices ordered purely by what you want most — never drop a campus you truly prefer out of caution.`
        );
      } else if (likelyCount > 0 || borderlineCount > 0) {
        paras.push(
          `With ${scoreDesc}${modeB.category ? ` (${catText})` : ''}, your list spans a mix of Likely (${likelyCount}) and Borderline (${borderlineCount}) estimates across later rounds. List every acceptable preference above any fallback you want less, and be ready to use Float across multiple rounds as cutoffs shift.`
        );
      } else {
        paras.push(
          `With ${scoreDesc}${modeB.category ? ` (${catText})` : ''}, most higher-ranked choices show Less likely, but possible or unestimated bands against prior closing trends. Still submit a complete, realistic preference order ranking your genuine choices from #1 downward, and keep parallel backup applications active outside IISER counselling.`
        );
      }
    } else {
      paras.push(
        'Since final marks or CRL rank were not entered yet, focus first on locking an honest preference sequence ordered by curriculum fit and campus comfort rather than estimated cutoffs.'
      );
    }
  } else {
    const expStr = modeA.expectedMarksBeforeExam.trim();
    if (expStr) {
      paras.push(
        `You reported expecting around ${expStr}/240 in IAT 2027. Use this target to refine accuracy and mock-test consistency now, knowing that final counselling preference order must always reflect your genuine academic priority rather than predicted cutoffs.`
      );
    } else {
      paras.push(
        'Since this is a Before-Exam exploration plan, focus on locking your true academic curiosity across IISER programmes first and revisit counselling strategy once final IAT marks and CRL rank are released.'
      );
    }
  }

  // 2. Category certificate reminder (only when relevant)
  if (modeB.category && modeB.category !== 'General') {
    const isCentralTimed = modeB.category === 'OBC-NCL' || modeB.category === 'EWS';
    paras.push(
      isCentralTimed
        ? `Category verification reminder (${modeB.category}): Prepare your valid central-government format ${modeB.category} certificate issued within the validity window specified in the 2027 IAT information brochure; state-only or expired certificates frequently trigger seat cancellation during round verification.`
        : `Category verification reminder (${modeB.category}): Keep your original central-format ${modeB.category} supporting documents scanned and ready ahead of Round 1 upload deadlines.`
    );
  }

  // 3. Home state & near-home reminder
  if (evaluation.nearHomeNote) {
    paras.push(evaluation.nearHomeNote);
  } else if (modeA.homeState.trim()) {
    paras.push(
      `Regional note: Living in ${modeA.homeState.trim()} gives zero admission quota or advantage — all IISER seats are allotted strictly on national merit, and near-home preference never changes your preference order.`
    );
  }

  // 4. First subject/branch strength (G) vs Institute reputation (H)
  const gVal = typeof modeA.firstPriorityStrength === 'number' ? modeA.firstPriorityStrength : 3;
  const hVal = typeof modeA.instituteImportance === 'number' ? modeA.instituteImportance : 3;
  if (evaluation.track === 'data_science' || evaluation.track === 'engineering') {
    if (evaluation.marksLockApplied && evaluation.repLockApplied) {
      paras.push(
        `Institute vs branch balance: Both your reported marks (150+) and institute importance rating (${hVal}/5 vs subject/branch priority rating ${gVal}/5) placed settled campuses (Pune, Kolkata, Mohali, Bhopal BS-MS) at the top. Double-check Year-2 major allocation flexibility if your goal is coding/engineering.`
      );
    } else if (evaluation.marksLockApplied) {
      paras.push(
        'Institute vs branch balance: Your reported marks (150+) placed settled campuses (Pune, Kolkata, Mohali, Bhopal BS-MS) at the top. Double-check Year-2 major allocation flexibility if your goal is coding/engineering.'
      );
    } else if (evaluation.repLockApplied) {
      paras.push(
        `Institute vs branch balance: Your institute importance rating (${hVal}/5) exceeded your subject/branch priority rating (${gVal}/5), placing settled campuses (Pune, Kolkata, Mohali, Bhopal BS-MS) at the top. Double-check Year-2 major allocation flexibility if your goal is coding/engineering.`
      );
    } else if (gVal === 5) {
      paras.push(
        'Institute vs branch balance: Because you rated your first branch/subject as an absolute must (5/5), your specialized track stays ahead of settled general BS-MS campuses even with high marks.'
      );
    }
  } else if (isSet(modeA.mattersMore)) {
    if (modeA.mattersMore === 'Branch') {
      paras.push(
        modeA.hasClass12Maths === 'no'
          ? 'Branch vs Institute focus: Confirm second-year major allocation rules (GPA/seat caps if any) across the 7 eligible BS-MS campuses to ensure your preferred science major is accessible.'
          : 'Branch vs Institute focus: Confirm second-year major allocation rules (GPA/seat caps if any) at each BS-MS campus, and keep specialized 4-year B.Tech or BS Economics tracks aligned with whether you want a locked major from Year 1.'
      );
    } else if (modeA.mattersMore === 'Institute') {
      paras.push(
        modeA.hasClass12Maths === 'no'
          ? 'Branch vs Institute focus: Remember that 5-year BS-MS campuses let you explore PCMB/Earth sciences in initial semesters before locking a major.'
          : 'Branch vs Institute focus: Remember that 5-year BS-MS campuses let you explore PCMB/Earth sciences in initial semesters before locking a major. Specialized 4-year B.Tech and BS Economics are separate admission tracks chosen during counselling — you do not switch into them from BS-MS after joining.'
      );
    }
  }

  // 4b. Rating contradiction note (only when explicit ratings conflict with top subject)
  if (evaluation.ratingContradictionNote) {
    paras.push(evaluation.ratingContradictionNote);
  }

  // 4c. Capped priority picks (show note once even if both newer BS-MS campuses are picked)
  if (evaluation.cappedPickNotices && evaluation.cappedPickNotices.length > 0) {
    const seenMessages = new Set<string>();
    for (const notice of evaluation.cappedPickNotices) {
      if (!seenMessages.has(notice.message)) {
        seenMessages.add(notice.message);
        paras.push(notice.message);
      }
    }
  }

  if (modeA.hasClass12Maths === 'no') {
    paras.push(
      'Not eligible: needs Class 12 Maths — the 6 Maths-mandatory programmes (Kolkata CDS, Bhopal B.Tech EECS/DSE/ChemE, and BS Economics tracks at Bhopal & Tirupati) remain at the bottom without admission chances under current rules. Focus your counselling strategy squarely on the 7 eligible BS-MS programmes.'
    );
  }

  // 5. Response to student's typed concerns/notes
  const rawNotes = modeB.notes.trim();
  if (rawNotes) {
    const n = rawNotes.toLowerCase();
    const responses: string[] = [];
    if (/place|package|job|salary|career|industry/.test(n)) {
      const btechOk =
        modeA.hasClass12Maths !== 'no' &&
        modeA.degreeTrack !== 'bs_ms' &&
        modeA.btechBranch !== 'not_interested' &&
        modeA.btechFallback !== 'prefer_bsms_instead';
      const cdsOk =
        modeA.hasClass12Maths !== 'no' &&
        modeA.cdsPreference !== 'only_pure_bsms' &&
        modeA.cdsPreference !== 'no_pure_science';
      const econOk =
        modeA.hasClass12Maths !== 'no' &&
        modeA.economicsInterest !== 'not_interested' &&
        modeA.economicsInterest !== 'no_economics';
      const industryTracks = [
        btechOk ? 'B.Tech' : '',
        cdsOk ? 'CDS' : '',
        econOk ? 'BS Economics' : '',
      ].filter(Boolean);
      const trackClause =
        industryTracks.length > 0
          ? ` (${formatEnglishList(industryTracks)} ${industryTracks.length === 1 ? 'is' : 'are'} more industry-aligned early on)`
          : '';
      responses.push(
        modeA.hasClass12Maths === 'no'
          ? 'Regarding placements & industry outcomes mentioned in your note: IISER BS-MS is primarily a research-oriented degree where most graduates pursue PhD/MS, while students aiming for industry roles often develop quantitative or computational skills alongside laboratory science.'
          : `Regarding placements & industry outcomes mentioned in your note: IISER BS-MS is primarily a research-oriented degree where most graduates pursue PhD/MS, whereas campus placements are smaller cohorts centered around technical, analytical, and R&D roles${trackClause}.`
      );
    }
    if (/math|bio|pcb|branch|major|change/.test(n)) {
      responses.push(
        'Regarding subjects & major selection in your note: verify each IISER’s Year-2 major allotment policy (especially whether there are CGPA cutoffs for popular majors) and note that Maths-mandatory eligibility is strictly checked at admission.'
      );
    }
    if (/fee|hostel|mess|loan|scholarship|cost/.test(n)) {
      responses.push(
        modeA.hasClass12Maths === 'no'
          ? 'Regarding fees and financial planning mentioned in your note: compare semester tuition and hostel fee structures alongside official scholarship norms before finalizing choices.'
          : 'Regarding fees and financial planning mentioned in your note: compare semester tuition/hostel fee structures (4-year B.Tech fees often differ from BS-MS fees) alongside official scholarship norms before finalizing choices.'
      );
    }
    if (/float|freeze|round|rank|cutoff|drop/.test(n)) {
      responses.push(
        'Regarding rounds & float/freeze strategy in your note: keep your genuinely preferred programmes on top even if prior cutoffs look tight, pay SAF on any acceptable seat, and actively re-select FLOAT (or FREEZE) in EVERY subsequent round after each allotment—missing a round risks automatic cancellation.'
      );
    }
    if (responses.length === 0) {
      responses.push(
        `Regarding your note ("${rawNotes.slice(0, 140)}${rawNotes.length > 140 ? '…' : ''}"): verify specific campus policies directly in the official 2027 IISER brochure and campus department pages before locking your final preference list.`
      );
    }
    paras.push(...responses);
  }

  return paras;
}

export function buildFinalCareerAdviceParagraphs(
  session: DeciderSessionState
): string[] {
  const { modeA } = session;
  const primary = isSet(modeA.primarySubject) ? modeA.primarySubject : '';
  const secondaries = modeA.secondarySubjects;
  const goal = isSet(modeA.careerGoal) ? modeA.careerGoal : '';
  const coding = isSet(modeA.codingComfort) ? modeA.codingComfort : '';

  const subjectSet = new Set<string>();
  if (primary) subjectSet.add(primary);
  for (const s of secondaries) subjectSet.add(s);
  const explicitRatings = modeA.subjectInterestRatings;
  if (subjectSet.size === 0 && explicitRatings) {
    const highest = (['bio', 'che', 'phy', 'mat', 'cs'] as const)
      .filter((k) => typeof explicitRatings[k] === 'number' && (explicitRatings[k] as number) >= 4)
      .sort((a, b) => (explicitRatings[b] as number) - (explicitRatings[a] as number))
      .slice(0, 2);
    for (const h of highest) subjectSet.add(h);
  }

  const subjectNames = Array.from(subjectSet).map(getSubjectLabel).filter(Boolean);
  const formattedSubjects = formatEnglishList(subjectNames);
  const paras: string[] = [];

  // Paragraph 1: Career pathway summary
  if (goal === 'research_phd') {
    paras.push(
      `With a Research & Academia goal${formattedSubjects ? ` centered on ${formattedSubjects}` : ''}, prioritize undergraduate research depth from Semester 3 onward. Aim to work consistently with faculty labs, complete a substantial 5th-year MS thesis (or summer research projects if on a 4-year track), and target summer fellowships to test your exact research niche before applying for PhD positions.`
    );
  } else if (goal === 'tech_data' || goal === 'engineering') {
    const btechOk =
      modeA.hasClass12Maths !== 'no' &&
      modeA.degreeTrack !== 'bs_ms' &&
      modeA.btechBranch !== 'not_interested' &&
      modeA.btechFallback !== 'prefer_bsms_instead';
    const cdsOk =
      modeA.hasClass12Maths !== 'no' &&
      modeA.cdsPreference !== 'only_pure_bsms' &&
      modeA.cdsPreference !== 'no_pure_science';
    const dedicatedTracks = [btechOk ? 'B.Tech' : '', cdsOk ? 'CDS' : ''].filter(Boolean);
    const pathwayPhrase =
      dedicatedTracks.length > 0
        ? `Whether you enter a dedicated ${dedicatedTracks.join('/')} programme or a BS-MS campus with computing electives,`
        : 'At a BS-MS campus with computing electives and interdisciplinary coursework,';
    paras.push(
      `With a ${formatCareerGoalLabel(goal)} goal${formattedSubjects ? ` alongside ${formattedSubjects}` : ''}, pair strong ${modeA.hasClass12Maths === 'no' ? 'quantitative' : 'mathematical/quantitative'} fundamentals with real software${modeA.hasClass12Maths === 'no' ? ' or data' : ', engineering, or data'} projects. ${pathwayPhrase} building verified open-source code, algorithmic fluency, and applied project portfolios will drive your internship readiness.`
    );
  } else if (goal === 'finance_policy') {
    paras.push(
      `With an Economics, Finance & Public Policy goal${formattedSubjects ? ` linked with ${formattedSubjects}` : ''}, focus on quantitative econometrics, statistical inference, and policy/market datasets early. Combining economic theory with applied programming in Python or R prepares you well for research analyst roles, RBI/think-tank internships, or graduate Economics/Finance programmes.`
    );
  } else if (goal === 'exploring') {
    paras.push(
      `Since you are open to exploring before choosing a strict specialization${formattedSubjects ? ` (leaning toward ${formattedSubjects})` : ''}, use the first three semesters at an IISER to sample both wet-lab/theoretical science and quantitative computing courses. Keep track of which lab or computational projects energize you before committing to a major.`
    );
  } else if (formattedSubjects) {
    paras.push(
      `Based on your subject interest in ${formattedSubjects}, structure your first two years around core theory while deliberately taking one interdisciplinary elective per semester to discover how research and applied industry paths compare.`
    );
  } else {
    paras.push(
      'Treat your first two undergraduate semesters as an active exploration phase: attend departmental seminars, speak with senior PhD/BS-MS students, and try at least one hands-on lab or coding project early.'
    );
  }

  // Paragraph 2: Concrete skills
  const skillBlocks: string[] = [];
  const hasBioInterest = subjectSet.has('bio') || primary === 'bio';
  const hasDataScienceInterest =
    subjectSet.has('cs') ||
    goal === 'tech_data' ||
    coding === 'love' ||
    (modeA.hasClass12Maths !== 'no' && modeA.btechBranch === 'dse');

  if (hasBioInterest || subjectSet.has('che')) {
    skillBlocks.push(
      'wet-lab experimental design, scientific writing, statistical data analysis, and laboratory methods'
    );
  }
  if (subjectSet.has('phy') || subjectSet.has('mat')) {
    skillBlocks.push(
      'linear algebra, probability, numerical computing (Python/Julia/C++), and LaTeX technical documentation'
    );
  }
  if (hasDataScienceInterest) {
    if (!hasBioInterest || hasDataScienceInterest) {
      skillBlocks.push(
        'Python, SQL, data structures, version control (Git), machine learning fundamentals, and clean reproducible pipelines'
      );
    }
  } else if (!hasBioInterest && (subjectSet.has('eng') || coding === 'learn')) {
    skillBlocks.push(
      'Python, SQL, data structures, version control (Git), machine learning fundamentals, and clean reproducible pipelines'
    );
  }
  if (subjectSet.has('eco')) {
    skillBlocks.push(
      'econometrics, causal inference, R/Stata/Python data analysis, and economic reading/brief writing'
    );
  }
  if (subjectSet.has('env')) {
    skillBlocks.push(
      'GIS mapping, geospatial/climate dataset analysis in Python or R, and field sampling methods'
    );
  }

  if (skillBlocks.length > 0) {
    paras.push(
      `Key skills to build during undergrad: focus on ${skillBlocks.join('; ')}. Maintaining steady semester grades keeps national fellowships and competitive lab placements accessible.`
    );
  }

  // Paragraph 3: Internships to look for (honest, no guarantees)
  const internshipTargets: string[] = [];
  if (goal === 'research_phd' || subjectSet.has('bio') || subjectSet.has('che') || subjectSet.has('phy') || subjectSet.has('env')) {
    internshipTargets.push(
      'IASc–INSA–NASI Summer Research Fellowship, TIFR/NCBS/ICTS/IISc summer programmes, and IISER inter-campus faculty reading/lab projects'
    );
  }
  if (goal === 'tech_data' || goal === 'engineering' || subjectSet.has('cs') || subjectSet.has('eng') || coding === 'love') {
    internshipTargets.push(
      'applied ML/software engineering internships, IIT/IIIT summer research labs, and open-source scientific computing fellowships'
    );
  }
  if (goal === 'finance_policy' || subjectSet.has('eco')) {
    internshipTargets.push(
      'ISI, Delhi School of Economics, and IGIDR research assistantships, RBI/NITI Aayog/public policy internships, and quantitative analytics roles'
    );
  }
  if (internshipTargets.length === 0) {
    internshipTargets.push(
      'IASc–INSA–NASI Summer Research Fellowship, faculty-mentored winter/summer reading projects inside IISERs, and interdisciplinary research internships across IITs/central institutes'
    );
  }

  paras.push(
    `Internships to explore (based on competitive selection, never automatic): ${internshipTargets.join('; ')}. Start emailing professors or preparing short project portfolios 3–4 months ahead of summer windows.`
  );

  return paras;
}
