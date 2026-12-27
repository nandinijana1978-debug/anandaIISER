import type { ModeAAnswers, ModeBAnswers, ProgramMeta, RegionName, TagKey, TagScoreMatrix } from './types';

export const TAG_LABELS: { key: TagKey; label: string; short: string }[] = [
  { key: 'bio', label: 'Biology', short: 'Bio' },
  { key: 'che', label: 'Chemistry', short: 'Chem' },
  { key: 'phy', label: 'Physics', short: 'Physics' },
  { key: 'mat', label: 'Maths', short: 'Maths' },
  { key: 'env', label: 'Earth & Climate', short: 'Earth' },
  { key: 'cs', label: 'Coding & Data', short: 'CS/Data' },
  { key: 'eng', label: 'Engineering', short: 'Engg' },
  { key: 'eco', label: 'Economics', short: 'Econ' },
];

/**
 * Exact 13 IISER admission options (IDs 1-13 matching PREDICTOR_PROGRAMS in rankPredictorData.ts).
 * NOTE: Contains only public structural metadata; zero Section 8 premium descriptions.
 */
export const DECIDER_PROGRAMS: ProgramMeta[] = [
  {
    id: 1,
    name: 'IISER Pune BS-MS',
    shortName: 'Pune BS-MS',
    campus: 'IISER Pune',
    state: 'Maharashtra',
    region: 'West',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'legacy',
  },
  {
    id: 2,
    name: 'IISER Kolkata BS-MS',
    shortName: 'Kolkata BS-MS',
    campus: 'IISER Kolkata',
    state: 'West Bengal',
    region: 'East',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'settled',
    climateTag: 'coastal_humid',
    campusStyle: 'legacy',
  },
  {
    id: 3,
    name: 'IISER Kolkata BS-MS (CDS)',
    shortName: 'Kolkata CDS',
    campus: 'IISER Kolkata',
    state: 'West Bengal',
    region: 'East',
    mathsRequired: true,
    degreeGroup: 'bs_ms',
    legacyTier: 'settled',
    climateTag: 'coastal_humid',
    campusStyle: 'tech_growth',
  },
  {
    id: 4,
    name: 'IISER Mohali BS-MS',
    shortName: 'Mohali BS-MS',
    campus: 'IISER Mohali',
    state: 'Punjab',
    region: 'North',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'settled',
    climateTag: 'cool_winter',
    campusStyle: 'legacy',
  },
  {
    id: 5,
    name: 'IISER Bhopal BS-MS',
    shortName: 'Bhopal BS-MS',
    campus: 'IISER Bhopal',
    state: 'Madhya Pradesh',
    region: 'Central',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'legacy',
  },
  {
    id: 6,
    name: 'IISER TVM BS-MS',
    shortName: 'TVM BS-MS',
    campus: 'IISER Thiruvananthapuram',
    state: 'Kerala',
    region: 'South',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'mid',
    climateTag: 'coastal_humid',
    campusStyle: 'scenic_quiet',
  },
  {
    id: 7,
    name: 'IISER Tirupati BS-MS',
    shortName: 'Tirupati BS-MS',
    campus: 'IISER Tirupati',
    state: 'Andhra Pradesh',
    region: 'South',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'newer',
    climateTag: 'warm_dry',
    campusStyle: 'scenic_quiet',
  },
  {
    id: 8,
    name: 'IISER Berhampur BS-MS',
    shortName: 'Berhampur BS-MS',
    campus: 'IISER Berhampur',
    state: 'Odisha',
    region: 'East',
    mathsRequired: false,
    degreeGroup: 'bs_ms',
    legacyTier: 'newer',
    climateTag: 'coastal_humid',
    campusStyle: 'scenic_quiet',
  },
  {
    id: 9,
    name: 'IISER Bhopal B.Tech EECS',
    shortName: 'Bhopal B.Tech EECS',
    campus: 'IISER Bhopal',
    state: 'Madhya Pradesh',
    region: 'Central',
    mathsRequired: true,
    degreeGroup: 'btech',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'tech_growth',
  },
  {
    id: 10,
    name: 'IISER Bhopal B.Tech DSE',
    shortName: 'Bhopal B.Tech DSE',
    campus: 'IISER Bhopal',
    state: 'Madhya Pradesh',
    region: 'Central',
    mathsRequired: true,
    degreeGroup: 'btech',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'tech_growth',
  },
  {
    id: 11,
    name: 'IISER Bhopal B.Tech Chemical Engg',
    shortName: 'Bhopal B.Tech ChemE',
    campus: 'IISER Bhopal',
    state: 'Madhya Pradesh',
    region: 'Central',
    mathsRequired: true,
    degreeGroup: 'btech',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'tech_growth',
  },
  {
    id: 12,
    name: 'IISER Bhopal BS Economic Sciences',
    shortName: 'Bhopal BS Econ',
    campus: 'IISER Bhopal',
    state: 'Madhya Pradesh',
    region: 'Central',
    mathsRequired: true,
    degreeGroup: 'bs_econ',
    legacyTier: 'settled',
    climateTag: 'warm_dry',
    campusStyle: 'tech_growth',
  },
  {
    id: 13,
    name: 'IISER Tirupati BS Econ & Stat Sci',
    shortName: 'Tirupati BS Econ&Stat',
    campus: 'IISER Tirupati',
    state: 'Andhra Pradesh',
    region: 'South',
    mathsRequired: true,
    degreeGroup: 'bs_econ',
    legacyTier: 'newer',
    climateTag: 'warm_dry',
    campusStyle: 'tech_growth',
  },
];

export const DEFAULT_TAG_MATRIX: TagScoreMatrix = {
  1: { bio: 3, che: 3, phy: 3, mat: 3, env: 2, cs: 2, eng: 0, eco: 0 }, // Pune
  2: { bio: 3, che: 3, phy: 3, mat: 3, env: 3, cs: 1, eng: 0, eco: 0 }, // Kolkata
  3: { bio: 1, che: 1, phy: 2, mat: 3, env: 1, cs: 3, eng: 2, eco: 1 }, // Kolkata CDS
  4: { bio: 3, che: 3, phy: 3, mat: 3, env: 3, cs: 1, eng: 0, eco: 0 }, // Mohali
  5: { bio: 3, che: 3, phy: 3, mat: 3, env: 2, cs: 1, eng: 1, eco: 1 }, // Bhopal BS-MS
  6: { bio: 3, che: 3, phy: 3, mat: 2, env: 2, cs: 2, eng: 0, eco: 0 }, // TVM
  7: { bio: 3, che: 3, phy: 2, mat: 2, env: 2, cs: 1, eng: 0, eco: 0 }, // Tirupati BS-MS
  8: { bio: 3, che: 3, phy: 2, mat: 2, env: 2, cs: 1, eng: 0, eco: 0 }, // Berhampur
  9: { bio: 0, che: 0, phy: 2, mat: 3, env: 0, cs: 3, eng: 3, eco: 0 }, // Bhopal EECS
  10: { bio: 0, che: 0, phy: 1, mat: 3, env: 0, cs: 3, eng: 3, eco: 1 }, // Bhopal DSE
  11: { bio: 1, che: 3, phy: 2, mat: 2, env: 1, cs: 1, eng: 3, eco: 0 }, // Bhopal ChemE
  12: { bio: 0, che: 0, phy: 0, mat: 3, env: 0, cs: 2, eng: 0, eco: 3 }, // Bhopal Econ
  13: { bio: 0, che: 0, phy: 0, mat: 3, env: 0, cs: 2, eng: 0, eco: 3 }, // Tirupati Econ & Stat
};

export const INDIAN_STATES_AND_UTS: { name: string; region: RegionName }[] = [
  { name: 'Andhra Pradesh', region: 'South' },
  { name: 'Arunachal Pradesh', region: 'East' },
  { name: 'Assam', region: 'East' },
  { name: 'Bihar', region: 'East' },
  { name: 'Chhattisgarh', region: 'Central' },
  { name: 'Goa', region: 'West' },
  { name: 'Gujarat', region: 'West' },
  { name: 'Haryana', region: 'North' },
  { name: 'Himachal Pradesh', region: 'North' },
  { name: 'Jharkhand', region: 'East' },
  { name: 'Karnataka', region: 'South' },
  { name: 'Kerala', region: 'South' },
  { name: 'Madhya Pradesh', region: 'Central' },
  { name: 'Maharashtra', region: 'West' },
  { name: 'Manipur', region: 'East' },
  { name: 'Meghalaya', region: 'East' },
  { name: 'Mizoram', region: 'East' },
  { name: 'Nagaland', region: 'East' },
  { name: 'Odisha', region: 'East' },
  { name: 'Punjab', region: 'North' },
  { name: 'Rajasthan', region: 'North' },
  { name: 'Sikkim', region: 'East' },
  { name: 'Tamil Nadu', region: 'South' },
  { name: 'Telangana', region: 'South' },
  { name: 'Tripura', region: 'East' },
  { name: 'Uttar Pradesh', region: 'North' },
  { name: 'Uttarakhand', region: 'North' },
  { name: 'West Bengal', region: 'East' },
  { name: 'Andaman & Nicobar Islands', region: 'South' },
  { name: 'Chandigarh', region: 'North' },
  { name: 'Dadra & Nagar Haveli and Daman & Diu', region: 'West' },
  { name: 'Delhi', region: 'North' },
  { name: 'Jammu & Kashmir', region: 'North' },
  { name: 'Ladakh', region: 'North' },
  { name: 'Lakshadweep', region: 'South' },
  { name: 'Puducherry', region: 'South' },
];

export const STATE_NEIGHBOURS: Record<string, string[]> = {
  Maharashtra: ['Gujarat', 'Madhya Pradesh', 'Chhattisgarh', 'Telangana', 'Karnataka', 'Goa', 'Dadra & Nagar Haveli and Daman & Diu'],
  'West Bengal': ['Odisha', 'Jharkhand', 'Bihar', 'Sikkim', 'Assam'],
  Punjab: ['Himachal Pradesh', 'Haryana', 'Rajasthan', 'Jammu & Kashmir', 'Chandigarh'],
  'Madhya Pradesh': ['Uttar Pradesh', 'Rajasthan', 'Gujarat', 'Maharashtra', 'Chhattisgarh'],
  Kerala: ['Karnataka', 'Tamil Nadu', 'Puducherry', 'Lakshadweep'],
  'Andhra Pradesh': ['Telangana', 'Odisha', 'Chhattisgarh', 'Karnataka', 'Tamil Nadu', 'Puducherry'],
  Odisha: ['West Bengal', 'Jharkhand', 'Chhattisgarh', 'Andhra Pradesh'],
};

export const CURRENT_DECIDER_RULES_VERSION = 3;

/**
 * Fixed Science/Default preference order:
 * 1 Pune, 2 Kolkata, 3 Mohali, 4 Bhopal, 5 TVM, 6 Tirupati BS-MS, 7 Berhampur BS-MS,
 * 8 Kolkata CDS, 9 Bhopal DSE, 10 Bhopal EECS, 11 Bhopal ChemE,
 * 12 Bhopal BS Econ, 13 Tirupati BS Econ & Stat.
 */
export const DEFAULT_PREFERENCE_ORDER_IDS: readonly number[] = [
  1, 2, 4, 5, 6, 7, 8, 3, 10, 9, 11, 12, 13,
];

/**
 * Maps a state directly to its in-state BS-MS IISER campus (neighbouring states excluded).
 */
export const HOME_STATE_BSMS_ID: Record<string, number> = {
  Maharashtra: 1,
  'West Bengal': 2,
  Punjab: 4,
  'Madhya Pradesh': 5,
  Kerala: 6,
  'Andhra Pradesh': 7,
  Odisha: 8,
};

/**
 * Maps a state directly to its IISER display name for the near-home FREEZE advisory.
 */
export const HOME_STATE_IISER_NAME: Record<string, string> = {
  Maharashtra: 'IISER Pune',
  'West Bengal': 'IISER Kolkata',
  Punjab: 'IISER Mohali',
  'Madhya Pradesh': 'IISER Bhopal',
  Kerala: 'IISER Thiruvananthapuram',
  'Andhra Pradesh': 'IISER Tirupati',
  Odisha: 'IISER Berhampur',
};

export const EMPTY_MODE_A: ModeAAnswers = {
  hasClass12Maths: '',
  primarySubject: '',
  secondarySubjects: [],
  careerGoal: '',
  btechBranch: '',
  btechBranchStrict: '',
  scienceVsBranchChoice: '',
  firstPriorityStrength: '',
  instituteImportance: '',
  nearHomeImportance: '',
  economicsInterest: '',
  cdsPreference: '',
  explicitPicks: [],
  explicitPickRatings: {},
  explicitPickConditionAccepted: null,
  explicitPickCriteriaAcknowledged: false,
  explicitPickPlacementChoice: '',
  explicitPickSubWarningAck: false,
  degreeTrack: '',
  btechFallback: '',
  expectedMarksBeforeExam: '',
  codingComfort: '',
  campusSetting: '',
  preferredRegion: '',
  homeState: '',
  distancePref: '',
  weatherPref: '',
  nirfImportance: '',
  campusAgePref: '',
  mattersMore: '',
};

export const EMPTY_MODE_B: ModeBAnswers = {
  studentName: '',
  category: '',
  marks: '',
  crlRank: '',
  categoryRank: '',
  ratings: {
    bio: 3,
    che: 3,
    phy: 3,
    mat: 3,
    env: 3,
    cs: 3,
    eng: 3,
    eco: 3,
  },
  notes: '',
};
