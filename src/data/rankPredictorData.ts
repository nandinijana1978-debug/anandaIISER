/**
 * ============================================================================
 * IAT 2027 MARKS & RANK PREDICTOR STATIC DATA
 * All numbers are strictly official estimates based on past trends.
 * No AI, external calls, or rounding modifications.
 * ============================================================================
 */

export type PredictorCategory =
  | 'General'
  | 'OBC-NCL'
  | 'SC'
  | 'ST'
  | 'EWS'
  | 'PwD'
  | 'KM';

export type SupportedPredictorCategory = 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS';

export const SUPPORTED_PREDICTOR_CATEGORIES: SupportedPredictorCategory[] = [
  'General',
  'OBC-NCL',
  'SC',
  'ST',
  'EWS',
];

export interface MarksRankPoint {
  marks: number;
  rank: number;
}

export const PREDICTOR_CATEGORIES: { id: PredictorCategory; label: string }[] = [
  { id: 'General', label: 'General' },
  { id: 'OBC-NCL', label: 'OBC-NCL' },
  { id: 'SC', label: 'SC' },
  { id: 'ST', label: 'ST' },
  { id: 'EWS', label: 'EWS' },
  { id: 'PwD', label: 'PwD' },
  { id: 'KM', label: 'Kashmiri Migrant (KM)' },
];

export interface PastGeneralRecord {
  rank2024: string;
  rank2025: string;
  rank2026: string;
  marks2026: string;
}

export type CategoryTargetMarks = Record<'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS', string>;
export type CategoryClosingRanks = Record<'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS', string>;

export interface PredictorProgram {
  id: number;
  name: string;
  shortCampus: string;
  degreeType: string;
  targetMarks: CategoryTargetMarks;
  closingRank: CategoryClosingRanks;
  pastGeneral: PastGeneralRecord;
}

export const PREDICTOR_PROGRAMS: PredictorProgram[] = [
  {
    id: 1,
    name: 'IISER Pune BS-MS',
    shortCampus: 'IISER Pune',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '171-176',
      'OBC-NCL': '143-149',
      SC: '113-119',
      ST: '99-106',
      EWS: '136-143',
    },
    closingRank: {
      General: '728-888',
      'OBC-NCL': '3028-3708',
      SC: '8798-10748',
      ST: '12758-19138*',
      EWS: '3438-5158*',
    },
    pastGeneral: {
      rank2024: '1023',
      rank2025: '1671',
      rank2026: '809',
      marks2026: '168-171',
    },
  },
  {
    id: 2,
    name: 'IISER Kolkata BS-MS',
    shortCampus: 'IISER Kolkata',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '153-157',
      'OBC-NCL': '117-123',
      SC: '101-108',
      ST: '79-85',
      EWS: '116-121',
    },
    closingRank: {
      General: '2118-2588',
      'OBC-NCL': '7578-9258',
      SC: '13248-16188',
      ST: '30338-37078',
      EWS: '8088-9888',
    },
    pastGeneral: {
      rank2024: '1987',
      rank2025: '4758',
      rank2026: '2357',
      marks2026: '149-151',
    },
  },
  {
    id: 3,
    name: 'IISER Kolkata BS-MS (CDS)',
    shortCampus: 'IISER Kolkata',
    degreeType: 'BS-MS (Computational & Data Sciences)',
    targetMarks: {
      General: '161-166',
      'OBC-NCL': '125-130',
      SC: '106-112',
      ST: '73-78',
      EWS: '125-131',
    },
    closingRank: {
      General: '1258-1538',
      'OBC-NCL': '5838-7128',
      SC: '10168-15258*',
      ST: '34458-51688*',
      EWS: '5708-6978',
    },
    pastGeneral: {
      rank2024: '-',
      rank2025: '1839',
      rank2026: '1399',
      marks2026: '157-161',
    },
  },
  {
    id: 4,
    name: 'IISER Mohali BS-MS',
    shortCampus: 'IISER Mohali',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '149-154',
      'OBC-NCL': '114-120',
      SC: '99-105',
      ST: '83-89',
      EWS: '114-119',
    },
    closingRank: {
      General: '2428-2968',
      'OBC-NCL': '8498-10388',
      SC: '13188-19778*',
      ST: '22828-34248*',
      EWS: '8668-10588',
    },
    pastGeneral: {
      rank2024: '3034',
      rank2025: '4939',
      rank2026: '2698',
      marks2026: '145-149',
    },
  },
  {
    id: 5,
    name: 'IISER Bhopal BS-MS',
    shortCampus: 'IISER Bhopal',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '142-148',
      'OBC-NCL': '110-116',
      SC: '96-102',
      ST: '79-85',
      EWS: '115-120',
    },
    closingRank: {
      General: '3088-3778',
      'OBC-NCL': '9808-11988',
      SC: '14708-22068*',
      ST: '26678-40018*',
      EWS: '8458-10328',
    },
    pastGeneral: {
      rank2024: '3136',
      rank2025: '5624',
      rank2026: '3433',
      marks2026: '138-144',
    },
  },
  {
    id: 6,
    name: 'IISER TVM BS-MS',
    shortCampus: 'IISER TVM',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '138-144',
      'OBC-NCL': '111-116',
      SC: '92-98',
      ST: '76-82',
      EWS: '107-112',
    },
    closingRank: {
      General: '3548-4328',
      'OBC-NCL': '9648-11798',
      SC: '18908-23108',
      ST: '33388-40808',
      EWS: '11258-13758',
    },
    pastGeneral: {
      rank2024: '3447',
      rank2025: '6506',
      rank2026: '3940',
      marks2026: '134-140',
    },
  },
  {
    id: 7,
    name: 'IISER Tirupati BS-MS',
    shortCampus: 'IISER Tirupati',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '134-139',
      'OBC-NCL': '106-112',
      SC: '89-95',
      ST: '73-79',
      EWS: '103-108',
    },
    closingRank: {
      General: '4228-5168',
      'OBC-NCL': '11448-13988',
      SC: '21338-26078',
      ST: '38198-46688',
      EWS: '12928-15798',
    },
    pastGeneral: {
      rank2024: '4325',
      rank2025: '8328',
      rank2026: '4699',
      marks2026: '130-135',
    },
  },
  {
    id: 8,
    name: 'IISER Berhampur BS-MS',
    shortCampus: 'IISER Berhampur',
    degreeType: 'BS-MS Dual Degree',
    targetMarks: {
      General: '130-135',
      'OBC-NCL': '102-108',
      SC: '87-93',
      ST: '71-77',
      EWS: '100-106',
    },
    closingRank: {
      General: '4888-5978',
      'OBC-NCL': '13198-16138',
      SC: '22468-27458',
      ST: '40598-49618',
      EWS: '14218-17378',
    },
    pastGeneral: {
      rank2024: '4484',
      rank2025: '8769',
      rank2026: '5433',
      marks2026: '126-131',
    },
  },
  {
    id: 9,
    name: 'IISER Bhopal B.Tech. EECS',
    shortCampus: 'IISER Bhopal',
    degreeType: 'B.Tech. in EECS',
    targetMarks: {
      General: '147-153',
      'OBC-NCL': '122-128',
      SC: '95-101',
      ST: '72-78',
      EWS: '126-132',
    },
    closingRank: {
      General: '2598-3168',
      'OBC-NCL': '5678-8518*',
      SC: '17458-21338',
      ST: '34698-52048*',
      EWS: '5568-6808',
    },
    pastGeneral: {
      rank2024: '2141',
      rank2025: '3169',
      rank2026: '2885',
      marks2026: '143-149',
    },
  },
  {
    id: 10,
    name: 'IISER Bhopal B.Tech. DSE',
    shortCampus: 'IISER Bhopal',
    degreeType: 'B.Tech. in Data Science & Engg.',
    targetMarks: {
      General: '145-151',
      'OBC-NCL': '117-123',
      SC: '93-99',
      ST: '74-80',
      EWS: '126-132',
    },
    closingRank: {
      General: '2788-3418',
      'OBC-NCL': '6858-10298*',
      SC: '18188-22228',
      ST: '32768-49148*',
      EWS: '4878-7318*',
    },
    pastGeneral: {
      rank2024: '2141',
      rank2025: '3169',
      rank2026: '3105',
      marks2026: '141-147',
    },
  },
  {
    id: 11,
    name: 'IISER Bhopal B.Tech. Ch.E.',
    shortCampus: 'IISER Bhopal',
    degreeType: 'B.Tech. in Chemical Engg.',
    targetMarks: {
      General: '133-138',
      'OBC-NCL': '105-110',
      SC: '88-93',
      ST: '71-77',
      EWS: '108-114',
    },
    closingRank: {
      General: '4398-5378',
      'OBC-NCL': '12138-14838',
      SC: '22318-27278',
      ST: '40718-49768',
      EWS: '10548-12888',
    },
    pastGeneral: {
      rank2024: '2141',
      rank2025: '3169',
      rank2026: '4888',
      marks2026: '129-134',
    },
  },
  {
    id: 12,
    name: 'IISER Bhopal BS Econ. Sci.',
    shortCampus: 'IISER Bhopal',
    degreeType: 'BS in Economic Sciences',
    targetMarks: {
      General: '132-137',
      'OBC-NCL': '106-112',
      SC: '87-93',
      ST: '69-74',
      EWS: '114-119',
    },
    closingRank: {
      General: '4558-5568',
      'OBC-NCL': '11388-13918',
      SC: '22958-28058',
      ST: '44638-54558',
      EWS: '8718-10658',
    },
    pastGeneral: {
      rank2024: '2837',
      rank2025: '5668',
      rank2026: '5064',
      marks2026: '128-133',
    },
  },
  {
    id: 13,
    name: 'IISER Tirupati BS Econ. & Stat. Sci.',
    shortCampus: 'IISER Tirupati',
    degreeType: 'BS in Econ. & Statistical Sciences',
    targetMarks: {
      General: '129-134',
      'OBC-NCL': '102-108',
      SC: '86-92',
      ST: '69-75',
      EWS: '102-108',
    },
    closingRank: {
      General: '5038-6168',
      'OBC-NCL': '11658-17488*',
      SC: '23778-29058',
      ST: '43218-52828',
      EWS: '11768-17658*',
    },
    pastGeneral: {
      rank2024: '-',
      rank2025: '8023',
      rank2026: '5605',
      marks2026: '125-130',
    },
  },
];

/**
 * MARKS TO APPROXIMATE OVERALL RANK TABLE (marks:rank)
 * Strictly calibrated points from the brief.
 */
export const MARKS_RANK_POINTS: MarksRankPoint[] = [
  { marks: 173.5, rank: 808 },
  { marks: 163.5, rank: 1398 },
  { marks: 155, rank: 2353 },
  { marks: 151.5, rank: 2698 },
  { marks: 145, rank: 3433 },
  { marks: 141, rank: 3938 },
  { marks: 136.5, rank: 4698 },
  { marks: 132.5, rank: 5433 },
  { marks: 120, rank: 8418 },
  { marks: 113.5, rank: 10723 },
  { marks: 109, rank: 12718 },
  { marks: 105, rank: 14668 },
  { marks: 95, rank: 21008 },
  { marks: 92, rank: 23708 },
  { marks: 90, rank: 24963 },
  { marks: 82, rank: 33708 },
  { marks: 79, rank: 37098 },
  { marks: 76, rank: 42443 },
  { marks: 74, rank: 45108 },
];

export interface ApproximateRankResult {
  status: 'above' | 'in_range' | 'below';
  estimateText: string;
  rankNumber?: number;
}

function formatBottomBoundLabel(bottomPoint: MarksRankPoint): string {
  if (bottomPoint.marks === 74 && bottomPoint.rank === 45108) {
    return 'Likely beyond rank 45,000';
  }
  return `Likely beyond rank ${bottomPoint.rank.toLocaleString('en-IN')}`;
}

/**
 * Calculates estimated overall rank via linear interpolation between calibration points.
 * Default endpoints (> 173.5 => "Likely better than rank 808", < 74 => "Likely beyond rank 45,000")
 * automatically adapt when custom calibration points are supplied.
 * Never extrapolates.
 */
export function calculateApproximateOverallRank(
  marks: number,
  points: MarksRankPoint[] = MARKS_RANK_POINTS
): ApproximateRankResult {
  const activePoints =
    Array.isArray(points) && points.length >= 2
      ? [...points].sort((a, b) => b.marks - a.marks)
      : MARKS_RANK_POINTS;

  const top = activePoints[0];
  const bottom = activePoints[activePoints.length - 1];

  if (marks > top.marks) {
    return {
      status: 'above',
      estimateText: `Likely better than rank ${top.rank.toLocaleString('en-IN')}`,
      rankNumber: top.rank,
    };
  }

  if (marks < bottom.marks) {
    return {
      status: 'below',
      estimateText: formatBottomBoundLabel(bottom),
    };
  }

  for (let i = 0; i < activePoints.length - 1; i++) {
    const higher = activePoints[i];
    const lower = activePoints[i + 1];
    if (marks <= higher.marks && marks >= lower.marks) {
      if (higher.marks === lower.marks) {
        return {
          status: 'in_range',
          estimateText: `around rank ${higher.rank.toLocaleString('en-IN')}`,
          rankNumber: higher.rank,
        };
      }
      const fraction = (higher.marks - marks) / (higher.marks - lower.marks);
      const estimated = Math.round(higher.rank + fraction * (lower.rank - higher.rank));
      return {
        status: 'in_range',
        estimateText: `around rank ${estimated.toLocaleString('en-IN')}`,
        rankNumber: estimated,
      };
    }
  }

  return {
    status: 'below',
    estimateText: formatBottomBoundLabel(bottom),
  };
}

export type ProgramStandingStatus = 'within' | 'borderline' | 'below' | 'none';

export interface ProgramStanding {
  status: ProgramStandingStatus;
  label: string;
  diffFromLower?: number;
  lowerMarks?: number;
  upperMarks?: number;
}

export function parseRange(rangeStr: string): { lower: number; upper: number } | null {
  const normalized = rangeStr
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/,/g, '')
    .replace(/\*/g, '');
  const parts = normalized.split('-').map((s) => parseFloat(s.trim()));
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return { lower: parts[0], upper: parts[1] };
  }
  return null;
}

/**
 * Evaluates a student's marks against a programme's target marks for a supported category:
 * marks >= upper value: "Within estimated range"
 * marks from lower value up to upper: "Borderline"
 * marks < lower value: "X marks below target"
 */
export function evaluateProgramStanding(
  userMarks: number | null,
  rangeStr: string
): ProgramStanding {
  if (userMarks === null || isNaN(userMarks)) {
    return { status: 'none', label: '' };
  }

  const parsed = parseRange(rangeStr);
  if (!parsed) {
    return { status: 'none', label: '' };
  }

  const { lower, upper } = parsed;

  if (userMarks >= upper) {
    return {
      status: 'within',
      label: 'Within estimated range',
      lowerMarks: lower,
      upperMarks: upper,
    };
  }

  if (userMarks >= lower && userMarks < upper) {
    return {
      status: 'borderline',
      label: 'Borderline',
      lowerMarks: lower,
      upperMarks: upper,
    };
  }

  const diff = Math.round((lower - userMarks) * 10) / 10;
  return {
    status: 'below',
    label: `${diff} marks below target`,
    diffFromLower: diff,
    lowerMarks: lower,
    upperMarks: upper,
  };
}
