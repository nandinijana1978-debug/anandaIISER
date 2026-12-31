import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DECIDER_PROGRAMS, EMPTY_MODE_A, EMPTY_MODE_B } from './programs';
import {
  buildFixedResultSnapshot,
  buildReportModelFromFixedResult,
  CHANCE_CODE_TO_LABEL,
  COMPLAINT_MAX_CHARS,
  COMPLAINT_MAX_WORDS,
  COMPACT_ANSWERS_SCHEMA_VERSION,
  CUSTOM_NOTICE_MAX_BODY,
  CUSTOM_NOTICE_MAX_TITLE,
  countWords,
  decodeCompactAnswers,
  encodeCompactAnswers,
  estimateAdditiveFieldsBytes,
  FIXED_RESULT_SCHEMA_VERSION,
  resolveActiveCustomNotice,
  sanitizeCustomPdfNotice,
  validateComplaintText,
  type CompactAnswersPayload,
} from './compactGuidanceCodec';
import { buildDeciderReportModel } from './reportModel';
import { evaluateCollegeDecider } from './scoring';
import type { ModeAAnswers, ModeBAnswers, ProgramMeta } from './types';

function makeSampleModeA(): ModeAAnswers {
  return {
    ...EMPTY_MODE_A,
    hasClass12Maths: 'yes',
    primarySubject: 'phy',
    secondarySubjects: ['mat', 'cs'],
    careerGoal: 'research_phd',
    btechBranch: 'dse',
    btechBranchStrict: 'other_fine',
    scienceVsBranchChoice: 'subject',
    firstPriorityStrength: 5,
    instituteImportance: 4,
    nearHomeImportance: 2,
    economicsInterest: 'open',
    cdsPreference: 'yes_prefer',
    explicitPicks: [1, 4, 8],
    explicitPickRatings: { 1: 5, 4: 4, 8: 3 },
    explicitPickConditionAccepted: true,
    explicitPickCriteriaAcknowledged: true,
    explicitPickPlacementChoice: 'exact_first',
    explicitPickSubWarningAck: true,
    degreeTrack: 'all',
    btechFallback: 'prefer_bsms_instead',
    expectedMarksBeforeExam: '158',
    codingComfort: 'love',
    preferredRegion: 'South',
    homeState: 'West Bengal',
    distancePref: 'anywhere',
    weatherPref: 'cool_winter',
    campusAgePref: 'settled',
    nirfImportance: 3,
    campusSetting: 'legacy',
    mattersMore: 'Branch',
    subjectInterestRatings: { bio: 2, che: 3, phy: 5, mat: 4, cs: 5 },
  };
}

function makeSampleModeB(): ModeBAnswers {
  return {
    ...EMPTY_MODE_B,
    studentName: 'Aarav Sen',
    category: 'OBC-NCL',
    marks: '146',
    ratings: { bio: 2, che: 3, phy: 5, mat: 4, env: 2, cs: 5, eng: 3, eco: 4 },
  };
}

describe('compactGuidanceCodec', () => {
  it('round-trips full Mode A and Mode B answers via integer codes without text duplication', () => {
    const modeA = makeSampleModeA();
    const modeB = makeSampleModeB();
    const encoded = encodeCompactAnswers({ mode: 'after_exam', modeA, modeB });

    assert.equal(encoded.v, COMPACT_ANSWERS_SCHEMA_VERSION);
    assert.equal(encoded.c.length, 28);
    assert.equal(encoded.m, 146);
    assert.equal(encoded.em, 158);
    assert.deepEqual(encoded.p, [1, 4, 8]);
    assert.deepEqual(encoded.pr, [5, 4, 3]);
    assert.equal(encoded.r.length, 8);
    assert.equal(encoded.sr.length, 5);

    const decoded = decodeCompactAnswers(encoded, { fallbackStudentName: 'Aarav Sen' });
    assert.equal(decoded.schemaVersion, COMPACT_ANSWERS_SCHEMA_VERSION);
    assert.equal(decoded.mode, 'after_exam');
    assert.equal(decoded.modeA.hasClass12Maths, 'yes');
    assert.equal(decoded.modeA.primarySubject, 'phy');
    assert.deepEqual(decoded.modeA.secondarySubjects, ['mat', 'cs']);
    assert.equal(decoded.modeA.careerGoal, 'research_phd');
    assert.equal(decoded.modeA.btechBranch, 'dse');
    assert.equal(decoded.modeA.btechBranchStrict, 'other_fine');
    assert.equal(decoded.modeA.scienceVsBranchChoice, 'subject');
    assert.equal(decoded.modeA.firstPriorityStrength, 5);
    assert.equal(decoded.modeA.instituteImportance, 4);
    assert.equal(decoded.modeA.nearHomeImportance, 2);
    assert.equal(decoded.modeA.economicsInterest, 'open');
    assert.equal(decoded.modeA.cdsPreference, 'yes_prefer');
    assert.deepEqual(decoded.modeA.explicitPicks, [1, 4, 8]);
    assert.deepEqual(decoded.modeA.explicitPickRatings, { 1: 5, 4: 4, 8: 3 });
    assert.equal(decoded.modeA.explicitPickConditionAccepted, true);
    assert.equal(decoded.modeA.explicitPickCriteriaAcknowledged, true);
    assert.equal(decoded.modeA.explicitPickPlacementChoice, 'exact_first');
    assert.equal(decoded.modeA.explicitPickSubWarningAck, true);
    assert.equal(decoded.modeA.degreeTrack, 'all');
    assert.equal(decoded.modeA.btechFallback, 'prefer_bsms_instead');
    assert.equal(decoded.modeA.expectedMarksBeforeExam, '158');
    assert.equal(decoded.modeA.codingComfort, 'love');
    assert.equal(decoded.modeA.preferredRegion, 'South');
    assert.equal(decoded.modeA.homeState, 'West Bengal');
    assert.equal(decoded.modeA.distancePref, 'anywhere');
    assert.equal(decoded.modeA.weatherPref, 'cool_winter');
    assert.equal(decoded.modeA.campusAgePref, 'settled');
    assert.equal(decoded.modeA.nirfImportance, 3);
    assert.equal(decoded.modeA.campusSetting, 'legacy');
    assert.equal(decoded.modeA.mattersMore, 'Branch');
    assert.deepEqual(decoded.modeA.subjectInterestRatings, { bio: 2, che: 3, phy: 5, mat: 4, cs: 5 });

    assert.equal(decoded.modeB.studentName, 'Aarav Sen');
    assert.equal(decoded.modeB.category, 'OBC-NCL');
    assert.equal(decoded.modeB.marks, '146');
    assert.deepEqual(decoded.modeB.ratings, modeB.ratings);
  });

  it('decodes older / partial schema payloads (v0, truncated c[], missing arrays) safely', () => {
    const legacyV0 = {
      v: 0,
      c: [0, 1, 2], // only mode, maths, primarySubject present
      m: null,
      em: 120,
      p: [],
      pr: [],
      sec: [],
      r: [4, 4, 3], // shorter ratings array
      sr: [-1], // shorter subject ratings array
    } as unknown as CompactAnswersPayload;

    const decoded = decodeCompactAnswers(legacyV0, { fallbackStudentName: 'Legacy Student' });
    assert.equal(decoded.schemaVersion, 0);
    assert.equal(decoded.mode, 'before_exam');
    assert.equal(decoded.modeA.hasClass12Maths, 'yes');
    assert.equal(decoded.modeA.primarySubject, 'che');
    assert.equal(decoded.modeA.expectedMarksBeforeExam, '120');
    assert.equal(decoded.modeB.studentName, 'Legacy Student');
    assert.equal(decoded.modeB.ratings.bio, 4);
    assert.equal(decoded.modeB.ratings.che, 4);
    assert.equal(decoded.modeB.ratings.phy, 3);

    const decodedNull = decodeCompactAnswers(null, {
      fallbackMode: 'before_exam',
      fallbackStudentName: 'Fallback Aspirant',
    });
    assert.equal(decodedNull.schemaVersion, 0);
    assert.equal(decodedNull.mode, 'before_exam');
    assert.equal(decodedNull.modeB.studentName, 'Fallback Aspirant');
  });

  it('builds PDF report model strictly from fixedResult snapshot without calling live scoring engine', () => {
    const modeA = makeSampleModeA();
    const modeB = makeSampleModeB();
    const compactAnswers = encodeCompactAnswers({ mode: 'after_exam', modeA, modeB });

    const fakeOrder: { program: ProgramMeta; eligibleMaths: boolean; chanceLabel: 'Likely' | 'Borderline' | 'Less likely, but possible' | 'Not estimated' | null }[] = [
      {
        program: { id: 7, name: 'IISER Berhampur', campus: 'Berhampur', state: 'Odisha', region: 'East', mathsRequired: false } as ProgramMeta,
        eligibleMaths: true,
        chanceLabel: 'Less likely, but possible',
      },
      {
        program: { id: 1, name: 'IISER Pune', campus: 'Pune', state: 'Maharashtra', region: 'West', mathsRequired: false } as ProgramMeta,
        eligibleMaths: true,
        chanceLabel: 'Likely',
      },
      {
        program: { id: 9, name: 'IISER Bhopal BS Economics', campus: 'Bhopal', state: 'Madhya Pradesh', region: 'Central', mathsRequired: true } as ProgramMeta,
        eligibleMaths: true,
        chanceLabel: 'Borderline',
      },
    ];

    const fixed = buildFixedResultSnapshot({
      mode: 'after_exam',
      ordered: fakeOrder,
      modeA,
      modeB,
      revisionNumber: 3,
      answersVersion: COMPACT_ANSWERS_SCHEMA_VERSION,
      counsellingCode: 'NSI27-AE-0001-ED-2',
      studentName: 'Aarav Sen',
      lockedByUid: 'admin-uid-1',
      lockedByName: 'Admin',
      lockedAt: new Date('2026-12-30T10:00:00Z'),
    });

    assert.equal(fixed.v, FIXED_RESULT_SCHEMA_VERSION);
    assert.deepEqual(fixed.orderIds, [7, 1, 9]);
    assert.deepEqual(fixed.chanceCodes, [3, 1, 2]);
    assert.equal(CHANCE_CODE_TO_LABEL[fixed.chanceCodes[0]], 'Less likely, but possible');
    assert.equal(fixed.builtFromRevision, 3);

    const model = buildReportModelFromFixedResult({
      fixedResult: fixed,
      compactAnswers,
      content: null,
    });

    // Strictly follows fixedResult orderIds and locked chanceCodes
    assert.deepEqual(
      model.mainOrderItems.map((it) => it.programId),
      [7, 1, 9]
    );
    assert.deepEqual(
      model.mainOrderItems.map((it) => it.chanceLabel),
      ['Less likely, but possible', 'Likely', 'Borderline']
    );
    assert.equal(model.counsellingCode, 'NSI27-AE-0001-ED-2');
    assert.equal(model.marksHeading, 'IAT Marks: 146 / 240');
    assert.equal(model.category, 'OBC-NCL');
    assert.equal(model.isCustomOrder, true);
    assert.ok(model.alternativeView, 'Expected alternativeView for secondary subject');
    assert.equal(model.alternativeView.subjectLabel, 'Maths');
    const altProg7 = model.alternativeView.items.find((it) => it.programId === 7);
    assert.equal(altProg7?.chanceLabel, 'Less likely, but possible');
    const altBtechRow = model.alternativeView.items.find(
      (it) => it.programId === 9 || it.programIds?.includes(9)
    );
    assert.ok(altBtechRow, 'Expected program 9 (standalone or grouped B.Tech) in alternativeView');
    assert.match(
      `${altBtechRow.chanceLabel ?? ''} ${altBtechRow.chanceSummary ?? ''}`,
      /Borderline/
    );
  });

  it('groups contiguous Bhopal B.Tech branches and includes both priority orders for full 13-program fixed snapshots', () => {
    const modeA = makeSampleModeA();
    const modeB = makeSampleModeB();
    const compactAnswers = encodeCompactAnswers({ mode: 'after_exam', modeA, modeB });

    // Place Bhopal B.Tech branches [10, 9, 11] contiguously alongside the remaining 10 programs
    const orderedIds = [1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 10, 9, 11];
    const fullOrder = orderedIds.map((id) => {
      const program = DECIDER_PROGRAMS.find((p) => p.id === id)!;
      return {
        program,
        eligibleMaths: true,
        chanceLabel: (id === 10 || id === 9 || id === 11 ? 'Borderline' : 'Likely') as
          | 'Likely'
          | 'Borderline',
      };
    });

    const fixed = buildFixedResultSnapshot({
      mode: 'after_exam',
      ordered: fullOrder,
      modeA,
      modeB,
      revisionNumber: 2,
      answersVersion: COMPACT_ANSWERS_SCHEMA_VERSION,
      counsellingCode: 'NSI27-AE-0042',
      studentName: 'Aarav Sen',
      lockedByUid: 'admin-uid-1',
      lockedByName: 'Admin',
      lockedAt: new Date('2026-12-30T10:00:00Z'),
    });

    const model = buildReportModelFromFixedResult({
      fixedResult: fixed,
      compactAnswers,
      content: null,
    });

    // 13 programs collapse into 11 rows because contiguous [10, 9, 11] are grouped
    assert.equal(model.mainOrderItems.length, 11);
    const groupedRow = model.mainOrderItems.find((it) => it.isGroupedBtech);
    assert.ok(groupedRow, 'Expected grouped Bhopal B.Tech row in locked mainOrderItems');
    assert.deepEqual(groupedRow.programIds, [10, 9, 11]);
    assert.equal(groupedRow.chanceLabel, 'Borderline');

    // Second priority subject ('mat' -> Mathematics) produces alternative preference order with grouped B.Tech
    assert.ok(model.alternativeView);
    assert.equal(model.alternativeView.subjectLabel, 'Maths');
    assert.equal(model.alternativeView.items.length, 11);
    const altGroupedRow = model.alternativeView.items.find((it) => it.isGroupedBtech);
    assert.ok(altGroupedRow, 'Expected grouped Bhopal B.Tech row in alternativeView');
    assert.equal(altGroupedRow.chanceLabel, 'Borderline');
  });

  it('enforces 30-word and 200-character complaint limits', () => {
    assert.equal(validateComplaintText('   ').ok, false);
    assert.equal(countWords('one  two\nthree'), 3);

    const thirtyWords = Array.from({ length: COMPLAINT_MAX_WORDS }, (_, i) => `w${i + 1}`).join(' ');
    assert.ok(thirtyWords.length <= COMPLAINT_MAX_CHARS);
    assert.equal(validateComplaintText(thirtyWords).ok, true);

    const thirtyOneWords = Array.from({ length: COMPLAINT_MAX_WORDS + 1 }, (_, i) => `w${i + 1}`).join(' ');
    const res31 = validateComplaintText(thirtyOneWords);
    assert.equal(res31.ok, false);
    assert.match(res31.error || '', /30 words/);

    const twoHundredChars = 'a'.repeat(COMPLAINT_MAX_CHARS);
    assert.equal(validateComplaintText(twoHundredChars).ok, true);

    const twoHundredOneChars = 'a'.repeat(COMPLAINT_MAX_CHARS + 1);
    const res201 = validateComplaintText(twoHundredOneChars);
    assert.equal(res201.ok, false);
    assert.match(res201.error || '', /200 characters/);
  });

  it('keeps additive fields compact per student record (< 1 KB typical)', () => {
    const modeA = makeSampleModeA();
    const modeB = makeSampleModeB();
    const compactAnswers = encodeCompactAnswers({ mode: 'after_exam', modeA, modeB });
    const fixedResult = buildFixedResultSnapshot({
      mode: 'after_exam',
      ordered: Array.from({ length: 13 }, (_, idx) => ({
        program: { id: idx + 1, name: `P${idx + 1}`, campus: 'C', state: 'S', region: 'North', mathsRequired: false } as ProgramMeta,
        eligibleMaths: true,
        chanceLabel: 'Likely' as const,
      })),
      modeA,
      modeB,
      revisionNumber: 1,
      answersVersion: 1,
      counsellingCode: 'NSI27-AE-0001',
      studentName: 'Aarav Sen',
      lockedByUid: 'admin_uid_28_chars_example00',
      lockedByName: 'Admin',
      lockedAt: '2026-12-30T10:00:00Z',
    });

    const bytesWithoutComplaint = estimateAdditiveFieldsBytes({ compactAnswers, fixedResult });
    const bytesWithComplaint = estimateAdditiveFieldsBytes({
      compactAnswers,
      fixedResult,
      complaint: {
        text: 'Please check my home state preference order again.',
        status: 'open',
        createdAt: '2026-12-30T10:05:00Z',
        resolvedAt: null,
        resolvedBy: null,
      },
    });

    assert.ok(bytesWithoutComplaint < 900, `Expected < 900 bytes, got ${bytesWithoutComplaint}`);
    assert.ok(bytesWithComplaint < 1100, `Expected < 1100 bytes, got ${bytesWithComplaint}`);
    console.log(
      `[metric] additive bytes (no complaint): ${bytesWithoutComplaint} B, (with complaint): ${bytesWithComplaint} B`
    );
  });

  it('sanitizes customPdfNotice and propagates active notices into both live and fixed PDF models', () => {
    // Enabled but completely empty collapses to null
    assert.equal(
      sanitizeCustomPdfNotice({ enabled: true, title: '   ', body: '\n  ', position: 'footer' }),
      null
    );
    assert.equal(
      resolveActiveCustomNotice({ enabled: false, title: 'Saved Draft', body: 'Hidden', position: 'after_preferences' }),
      null
    );

    // Enforces max bounds & normalizes CRLF -> LF
    const longTitle = 'T'.repeat(CUSTOM_NOTICE_MAX_TITLE + 25);
    const longBody = `Line1\r\n${'B'.repeat(CUSTOM_NOTICE_MAX_BODY + 50)}`;
    const sanitized = sanitizeCustomPdfNotice({
      enabled: true,
      title: longTitle,
      body: longBody,
      position: 'footer',
    });
    assert.ok(sanitized);
    assert.equal(sanitized.title.length, CUSTOM_NOTICE_MAX_TITLE);
    assert.equal(sanitized.body.length, CUSTOM_NOTICE_MAX_BODY);
    assert.equal(sanitized.body.includes('\r'), false);
    assert.equal(sanitized.position, 'footer');

    const modeA = makeSampleModeA();
    const modeB = makeSampleModeB();
    const compactAnswers = encodeCompactAnswers({ mode: 'after_exam', modeA, modeB });
    const evaluation = evaluateCollegeDecider({
      mode: 'after_exam',
      modeA,
      modeB,
    });

    const afterPrefsNotice = {
      enabled: true,
      title: 'Mentor Note',
      body: 'Keep IISER Pune above Bhopal for your preference.',
      position: 'after_preferences' as const,
    };

    const liveModel = buildDeciderReportModel({
      session: {
        mode: 'after_exam',
        modeA,
        modeB,
        customOrderIds: null,
        saveToCloudAgreed: true,
        helpfulFeedback: '',
        counsellingCode: 'NSI27-AE-0101',
        updatedAtIso: '2026-12-30T10:00:00Z',
      },
      evaluation,
      content: null,
      customPdfNotice: afterPrefsNotice,
      includeVerifiedStamp: true,
    });
    assert.deepEqual(liveModel.customNotice, {
      title: 'Mentor Note',
      body: 'Keep IISER Pune above Bhopal for your preference.',
      position: 'after_preferences',
    });
    assert.equal(liveModel.includeVerifiedStamp, true);

    const fixed = buildFixedResultSnapshot({
      mode: 'after_exam',
      ordered: evaluation.ordered,
      modeA,
      modeB,
      revisionNumber: 1,
      answersVersion: COMPACT_ANSWERS_SCHEMA_VERSION,
      counsellingCode: 'NSI27-AE-0101',
      studentName: 'Aarav Sen',
      lockedByUid: 'admin-uid-1',
      lockedByName: 'Admin',
      lockedAt: new Date('2026-12-30T10:00:00Z'),
    });

    const fixedModelFooter = buildReportModelFromFixedResult({
      fixedResult: fixed,
      compactAnswers,
      content: null,
      customPdfNotice: {
        enabled: true,
        title: 'Counselling Update',
        body: 'Verify Round 1 date on portal.',
        position: 'footer',
      },
      includeVerifiedStamp: true,
    });
    assert.deepEqual(fixedModelFooter.customNotice, {
      title: 'Counselling Update',
      body: 'Verify Round 1 date on portal.',
      position: 'footer',
    });
    assert.equal(fixedModelFooter.includeVerifiedStamp, true);

    const fixedModelDisabled = buildReportModelFromFixedResult({
      fixedResult: fixed,
      compactAnswers,
      content: null,
      customPdfNotice: {
        enabled: false,
        title: 'Disabled Notice',
        body: 'Should not appear',
        position: 'after_preferences',
      },
    });
    assert.equal(fixedModelDisabled.customNotice, null);
    assert.equal(fixedModelDisabled.includeVerifiedStamp, false);
  });
});
