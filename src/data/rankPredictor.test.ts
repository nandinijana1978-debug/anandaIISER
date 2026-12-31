import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateApproximateOverallRank,
  evaluateProgramStanding,
  MARKS_RANK_POINTS,
  PREDICTOR_PROGRAMS,
  SUPPORTED_PREDICTOR_CATEGORIES,
} from './rankPredictorData';
import {
  clonePredictorDataset,
  computePredictorDatasetDiff,
  createDefault2027Dataset,
  parseCsvIntoDataset,
  sanitizeRankPredictorRecord,
  serializeTableToCsv,
  tokenizeSpreadsheetLine,
  validatePredictorDataset,
} from './rankPredictorCsv';
import { EMPTY_MODE_A, EMPTY_MODE_B } from '../features/collegeDecider/programs';
import { evaluateCollegeDecider } from '../features/collegeDecider/scoring';

describe('Rank Predictor Default 2027 Parity', () => {
  it('default dataset matches hardcoded 2027 PREDICTOR_PROGRAMS and MARKS_RANK_POINTS verbatim', () => {
    const def = createDefault2027Dataset();
    assert.equal(def.seasonLabel, '2027');
    assert.equal(def.programs.length, 13);
    assert.deepEqual(def.programs, PREDICTOR_PROGRAMS);
    assert.deepEqual(def.marksRankPoints, MARKS_RANK_POINTS);
    assert.equal(validatePredictorDataset(def).ok, true);
  });

  it('produces byte-for-byte identical marks-to-rank estimates for default config across boundary values', () => {
    const def = createDefault2027Dataset();
    const probes = [240, 200, 174, 173.5, 168.5, 163.5, 155, 151.5, 145, 141, 136.5, 132.5, 120, 113.5, 109, 105, 95, 92, 90, 82, 79, 76, 74, 73.5, 60, 0];

    for (const marks of probes) {
      const baseline = calculateApproximateOverallRank(marks);
      const fromConfig = calculateApproximateOverallRank(marks, def.marksRankPoints);
      assert.deepEqual(fromConfig, baseline, `Mismatch at ${marks} marks`);
    }

    assert.equal(calculateApproximateOverallRank(180).estimateText, 'Likely better than rank 808');
    assert.equal(calculateApproximateOverallRank(70).estimateText, 'Likely beyond rank 45,000');
  });

  it('auto-updates top and bottom boundary labels when custom calibration endpoints change', () => {
    const customPoints = [
      { marks: 190, rank: 250 },
      { marks: 120, rank: 8000 },
      { marks: 60, rank: 52000 },
    ];
    assert.equal(
      calculateApproximateOverallRank(195, customPoints).estimateText,
      'Likely better than rank 250'
    );
    assert.equal(
      calculateApproximateOverallRank(55, customPoints).estimateText,
      'Likely beyond rank 52,000'
    );
  });

  it('evaluateCollegeDecider gives identical outputs with default dataset vs omitted config', () => {
    const def = createDefault2027Dataset();
    const sampleModeA = {
      ...EMPTY_MODE_A,
      hasClass12Maths: 'yes' as const,
      primarySubject: 'phy' as const,
      secondarySubjects: ['cs' as const],
      careerGoal: 'research_phd' as const,
      economicsInterest: 'open' as const,
      cdsPreference: 'open_cds' as const,
    };
    const sampleModeB = {
      ...EMPTY_MODE_B,
      studentName: 'Test Student',
      category: 'General' as const,
      marks: '145',
    };

    const baselineEval = evaluateCollegeDecider({
      mode: 'after_exam',
      modeA: sampleModeA,
      modeB: sampleModeB,
    });
    const configEval = evaluateCollegeDecider({
      mode: 'after_exam',
      modeA: sampleModeA,
      modeB: sampleModeB,
      predictorPrograms: def.programs,
      marksRankPoints: def.marksRankPoints,
    });

    assert.deepEqual(configEval, baselineEval);
  });
});

describe('Rank Predictor CSV Parser, Formatting Resilience & Validation', () => {
  it('round-trips both full labeled CSV and numbers-only grids across all 4 tables', () => {
    const def = createDefault2027Dataset();

    for (const table of ['targetMarks', 'closingRank', 'pastGeneral', 'marksRankPoints'] as const) {
      for (const labeled of [true, false]) {
        const csv = serializeTableToCsv(def, table, labeled);
        const res = parseCsvIntoDataset(csv, table, def);
        assert.equal(res.ok, true, `Failed round-trip on ${table} (labeled=${labeled}): ${res.errors.join('; ')}`);
        assert.equal(res.updatedCellsCount, 0);
        assert.ok(res.dataset);
      }
    }
  });

  it('handles thousands commas, quotes, en-dashes, and tabs in CSV/TSV paste', () => {
    const tokensQuoted = tokenizeSpreadsheetLine('1, "IISER Pune, Main", "1,050–1,400*", 45,108', [4]);
    assert.deepEqual(tokensQuoted, ['1', 'IISER Pune, Main', '1,050-1,400*', '45108']);

    const tokensRangeUnquoted = tokenizeSpreadsheetLine('3,028–3,708*, 45,108, 1-10, 2-20, 3-30', [5]);
    assert.deepEqual(tokensRangeUnquoted, ['3028-3708*', '45108', '1-10', '2-20', '3-30']);

    const def = createDefault2027Dataset();
    const lines = def.programs.map((p, idx) =>
      idx === 0
        ? `1\t"IISER Pune (BS-MS)"\t"1,100–1,450*"\t"1,900–2,400*"\t"45,108"`
        : `${p.id}\t${p.name}\t${p.closingRank.General}\t${p.closingRank['OBC-NCL']}\t${p.closingRank.SC}\t${p.closingRank.ST}\t${p.closingRank.EWS}`
    );
    // Replace first row cleanly with 7 tab-separated columns including quotes, en-dash & thousands commas
    lines[0] = [
      '1',
      '"IISER Pune (BS-MS)"',
      '"1,100–1,450*"',
      '2,200–2,700',
      '5,000–6,000',
      '10,000–12,000',
      '2,100–2,500',
    ].join('\t');

    const res = parseCsvIntoDataset(lines.join('\n'), 'closingRank', def);
    assert.equal(res.ok, true, res.errors.join('; '));
    assert.equal(res.dataset?.programs[0].closingRank.General, '1100-1450*');
    assert.equal(res.dataset?.programs[0].closingRank['OBC-NCL'], '2200-2700');

    // Also test numbers-only pastGeneral with unquoted thousands commas like 45,108
    const pastLines = def.programs.map((p, idx) =>
      idx === 0
        ? `1044, 1599, 45,108, 171–176`
        : `${p.pastGeneral.rank2024}, ${p.pastGeneral.rank2025}, ${p.pastGeneral.rank2026}, ${p.pastGeneral.marks2026}`
    );
    const pastRes = parseCsvIntoDataset(pastLines.join('\n'), 'pastGeneral', def);
    assert.equal(pastRes.ok, true, pastRes.errors.join('; '));
    assert.equal(pastRes.dataset?.programs[0].pastGeneral.rank2026, '45108');
    assert.equal(pastRes.dataset?.programs[0].pastGeneral.marks2026, '171-176');
  });

  it('rejects reversed ranges (lower > upper) and non-monotonic calibration points', () => {
    const def = createDefault2027Dataset();
    const badTarget = clonePredictorDataset(def);
    badTarget.programs[0].targetMarks.General = '180-170';
    const check1 = validatePredictorDataset(badTarget);
    assert.equal(check1.ok, false);
    assert.ok(check1.errors.some((e) => e.includes('Lower bound (180) exceeds upper bound (170)')));

    const badCurveCsv = ['Marks, Rank', '170, 1000', '140, 900'].join('\n');
    const curveRes = parseCsvIntoDataset(badCurveCsv, 'marksRankPoints', def);
    assert.equal(curveRes.ok, false);
    assert.ok(curveRes.errors.some((e) => e.includes('must rise above')));
  });

  it('computes accurate before/after diff and preserves frozen baseline isolation', () => {
    const before = createDefault2027Dataset();
    const after = clonePredictorDataset(before);
    after.seasonLabel = '2028';
    after.programs[0].targetMarks.General = '175-182';
    after.marksRankPoints[0] = { marks: 175, rank: 790 };

    const diff = computePredictorDatasetDiff(before, after);
    assert.equal(diff.seasonLabelChanged, true);
    assert.equal(diff.items.length, 2);
    assert.equal(diff.totalChanges, 3);

    // Ensure static PREDICTOR_PROGRAMS & omitted-config evaluation are untouched by edited dataset
    assert.equal(PREDICTOR_PROGRAMS[0].targetMarks.General, '171-176');
    const standingStatic = evaluateProgramStanding(173, PREDICTOR_PROGRAMS[0].targetMarks.General);
    assert.equal(standingStatic.status, 'borderline');

    // Supported categories check
    for (const cat of SUPPORTED_PREDICTOR_CATEGORIES) {
      assert.ok(before.programs[0].targetMarks[cat]);
    }
  });

  it('returns null from sanitizeRankPredictorRecord when remote payload is corrupt', () => {
    assert.equal(sanitizeRankPredictorRecord(null), null);
    assert.equal(sanitizeRankPredictorRecord({ seasonLabel: '2027', programs: [] }), null);

    const def = createDefault2027Dataset();
    const valid = sanitizeRankPredictorRecord(
      {
        ...def,
        version: 2,
        previousVersion: { ...def, version: 1 },
      },
      'firestore'
    );
    assert.ok(valid);
    assert.equal(valid?.version, 2);
    assert.equal(valid?.previousVersion?.version, 1);
  });
});
