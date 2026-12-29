/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ModeAAnswers, ModeBAnswers, TagKey, DeciderMode } from './types';

export interface CompactDeciderSlotData {
  schemaVersion: number;
  mode: DeciderMode;
  answersCode: string;
  variableValues: {
    studentName: string;
    category: string;
    marks: number | null;
    expectedMarks: number | null;
    crlRank: string;
    categoryRank: string;
    ratings: Record<TagKey, number>;
    notes: string;
    homeState: string;
  };
  customOrderIds: number[] | null;
  counsellingCode: string;
  reportDate: string;
  updatedAtIso: string;
}

export function encodeDeciderAnswersCode(modeA: ModeAAnswers): string {
  const maths = modeA.hasClass12Maths === 'yes' ? '1' : modeA.hasClass12Maths === 'no' ? '2' : '0';
  const primary = modeA.primarySubject || 'skip';
  const secondary = modeA.secondarySubjects.join(',') || 'none';
  const goal = modeA.careerGoal || 'skip';
  const branch = modeA.btechBranch || 'skip';
  const strict = modeA.btechBranchStrict || 'skip';
  const conflict = modeA.scienceVsBranchChoice || 'none';
  const strength = String(modeA.firstPriorityStrength || 3);
  const inst = String(modeA.instituteImportance || 3);
  const near = String(modeA.nearHomeImportance || 3);
  const econ = modeA.economicsInterest || 'skip';
  const cds = modeA.cdsPreference || 'skip';
  const picks = (modeA.explicitPicks || []).join(',') || 'none';

  return JSON.stringify({
    v: 1,
    m: maths,
    p: primary,
    s: secondary,
    g: goal,
    b: branch,
    bs: strict,
    cf: conflict,
    fs: strength,
    ii: inst,
    nh: near,
    ei: econ,
    cd: cds,
    ep: picks,
  });
}

export function decodeDeciderAnswersCode(codeStr: string): Partial<ModeAAnswers> {
  try {
    const obj = JSON.parse(codeStr);
    if (!obj || typeof obj !== 'object') throw new Error('Invalid code structure');
    if (obj.v && obj.v !== 1) {
      throw new Error(`Unsupported schema version: ${obj.v}`);
    }
    const maths = obj.m === '1' ? 'yes' : obj.m === '2' ? 'no' : '';
    const secondary = typeof obj.s === 'string' && obj.s !== 'none' ? (obj.s.split(',').filter(Boolean) as TagKey[]) : [];
    const explicitPicks = typeof obj.ep === 'string' && obj.ep !== 'none' ? obj.ep.split(',').map((x: string) => Number(x)).filter(Number.isFinite) : [];

    return {
      hasClass12Maths: maths,
      primarySubject: obj.p || 'skip',
      secondarySubjects: secondary,
      careerGoal: obj.g || 'skip',
      btechBranch: obj.b || 'skip',
      btechBranchStrict: obj.bs || 'skip',
      scienceVsBranchChoice: obj.cf || '',
      firstPriorityStrength: Number(obj.fs) || 3,
      instituteImportance: Number(obj.ii) || 3,
      nearHomeImportance: Number(obj.nh) || 3,
      economicsInterest: obj.ei || 'skip',
      cdsPreference: obj.cd || 'skip',
      explicitPicks,
    };
  } catch (err) {
    throw new Error(`Failed to decode College Decider answer code: ${err instanceof Error ? err.message : String(err)}`);
  }
}
