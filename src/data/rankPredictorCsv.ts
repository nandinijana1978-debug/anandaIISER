import {
  MARKS_RANK_POINTS,
  PREDICTOR_PROGRAMS,
  SUPPORTED_PREDICTOR_CATEGORIES,
  type MarksRankPoint,
  type PastGeneralRecord,
  type PredictorProgram,
  type SupportedPredictorCategory,
} from './rankPredictorData';

export interface RankPredictorSnapshot {
  seasonLabel: string;
  programs: PredictorProgram[];
  marksRankPoints: MarksRankPoint[];
  version: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface RankPredictorConfigRecord extends RankPredictorSnapshot {
  previousVersion: RankPredictorSnapshot | null;
  source: 'firestore' | 'cache' | 'default';
}

export type PredictorTableDatasetKey =
  | 'targetMarks'
  | 'closingRank'
  | 'pastGeneral'
  | 'marksRankPoints';

export interface RankPredictorDataset {
  seasonLabel: string;
  programs: PredictorProgram[];
  marksRankPoints: MarksRankPoint[];
}

export interface DatasetValidationResult {
  ok: boolean;
  errors: string[];
}

export interface TableDiffItem {
  table: PredictorTableDatasetKey;
  rowLabel: string;
  columnLabel: string;
  before: string;
  after: string;
}

export interface PredictorDatasetDiff {
  seasonLabelChanged: boolean;
  seasonBefore: string;
  seasonAfter: string;
  items: TableDiffItem[];
  totalChanges: number;
}

export function clonePredictorPrograms(programs: PredictorProgram[]): PredictorProgram[] {
  return programs.map((p) => ({
    id: p.id,
    name: p.name,
    shortCampus: p.shortCampus,
    degreeType: p.degreeType,
    targetMarks: { ...p.targetMarks },
    closingRank: { ...p.closingRank },
    pastGeneral: { ...p.pastGeneral },
  }));
}

export function cloneMarksRankPoints(points: MarksRankPoint[]): MarksRankPoint[] {
  return points.map((pt) => ({ marks: pt.marks, rank: pt.rank }));
}

export function clonePredictorDataset(dataset: RankPredictorDataset): RankPredictorDataset {
  return {
    seasonLabel: dataset.seasonLabel,
    programs: clonePredictorPrograms(dataset.programs),
    marksRankPoints: cloneMarksRankPoints(dataset.marksRankPoints),
  };
}

export function createDefault2027Dataset(): RankPredictorDataset {
  return {
    seasonLabel: '2027',
    programs: clonePredictorPrograms(PREDICTOR_PROGRAMS),
    marksRankPoints: cloneMarksRankPoints(MARKS_RANK_POINTS),
  };
}

export function normalizeNumericFormatting(raw: string): string {
  return raw
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u00A0/g, ' ')
    .trim();
}

export function normalizeRangeCell(raw: string, allowAsterisk: boolean): string {
  let clean = normalizeNumericFormatting(raw).replace(/,/g, '').replace(/\s+/g, '');
  if (!clean) return '';
  if (clean === '-') return '-';
  if (!allowAsterisk) {
    clean = clean.replace(/\*/g, '');
  }
  return clean;
}

export function normalizePastCell(raw: string, isMarksRange: boolean): string {
  if (isMarksRange) {
    return normalizeRangeCell(raw, false);
  }
  const clean = normalizeNumericFormatting(raw).replace(/,/g, '').replace(/\s+/g, '');
  return clean;
}

export function validateRangeToken(
  val: string,
  options: { minAllowed: number; maxAllowed: number; allowAsterisk: boolean; allowDash?: boolean }
): { ok: boolean; normalized: string; error?: string } {
  const normalized = normalizeRangeCell(val, options.allowAsterisk);
  if (!normalized) {
    return { ok: false, normalized, error: 'Value cannot be empty.' };
  }
  if (normalized === '-') {
    if (options.allowDash) return { ok: true, normalized: '-' };
    return { ok: false, normalized, error: 'Range cannot be "-".' };
  }

  const hasStar = normalized.endsWith('*');
  if (normalized.includes('*') && (!options.allowAsterisk || !hasStar || normalized.indexOf('*') !== normalized.length - 1)) {
    return { ok: false, normalized, error: `Invalid "*" placement in "${val}".` };
  }

  const body = hasStar ? normalized.slice(0, -1) : normalized;
  const parts = body.split('-');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, normalized, error: `Expected min-max range, got "${val}".` };
  }

  const numRegex = /^\d+(?:\.\d+)?$/;
  if (!numRegex.test(parts[0]) || !numRegex.test(parts[1])) {
    return { ok: false, normalized, error: `Non-numeric range bounds in "${val}".` };
  }

  const lower = Number(parts[0]);
  const upper = Number(parts[1]);
  if (!Number.isFinite(lower) || !Number.isFinite(upper)) {
    return { ok: false, normalized, error: `Invalid numbers in "${val}".` };
  }
  if (lower < options.minAllowed || upper > options.maxAllowed) {
    return {
      ok: false,
      normalized,
      error: `Range "${val}" must stay between ${options.minAllowed} and ${options.maxAllowed}.`,
    };
  }
  if (lower > upper) {
    return {
      ok: false,
      normalized,
      error: `Lower bound (${lower}) exceeds upper bound (${upper}) in "${val}".`,
    };
  }

  return { ok: true, normalized };
}

export function validatePastRankToken(val: string): { ok: boolean; normalized: string; error?: string } {
  const normalized = normalizePastCell(val, false);
  if (!normalized) {
    return { ok: false, normalized, error: 'Past rank cannot be empty (use "-" if unavailable).' };
  }
  if (normalized === '-') {
    return { ok: true, normalized: '-' };
  }
  if (!/^\d+$/.test(normalized)) {
    return { ok: false, normalized, error: `Expected positive integer rank or "-", got "${val}".` };
  }
  const n = Number(normalized);
  if (!Number.isInteger(n) || n < 1 || n > 500000) {
    return { ok: false, normalized, error: `Past rank "${val}" must be between 1 and 500000.` };
  }
  return { ok: true, normalized };
}

export function validateMarksRankPoints(points: MarksRankPoint[]): string[] {
  const errors: string[] = [];
  if (!Array.isArray(points) || points.length < 2 || points.length > 60) {
    errors.push('Marks-to-Rank calibration table must contain between 2 and 60 points.');
    return errors;
  }

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (!Number.isFinite(pt.marks) || pt.marks < 0 || pt.marks > 240) {
      errors.push(`Calibration row ${i + 1}: marks (${pt.marks}) must be between 0 and 240.`);
    }
    if (!Number.isFinite(pt.rank) || !Number.isInteger(pt.rank) || pt.rank < 1 || pt.rank > 500000) {
      errors.push(`Calibration row ${i + 1}: rank (${pt.rank}) must be a whole number between 1 and 500,000.`);
    }
    if (i > 0) {
      const prev = points[i - 1];
      if (pt.marks >= prev.marks) {
        errors.push(
          `Calibration row ${i + 1}: marks (${pt.marks}) must be strictly lower than row ${i} (${prev.marks}).`
        );
      }
      if (pt.rank <= prev.rank) {
        errors.push(
          `Calibration row ${i + 1}: rank (${pt.rank.toLocaleString('en-IN')}) must rise above row ${i} (${prev.rank.toLocaleString('en-IN')}) as marks fall.`
        );
      }
    }
  }
  return errors;
}

export function validatePredictorDataset(dataset: RankPredictorDataset): DatasetValidationResult {
  const errors: string[] = [];

  if (!dataset || typeof dataset !== 'object') {
    return { ok: false, errors: ['Dataset is missing or malformed.'] };
  }

  const season = typeof dataset.seasonLabel === 'string' ? dataset.seasonLabel.trim() : '';
  if (!season || season.length > 32) {
    errors.push('Season label must be 1–32 characters.');
  }

  if (!Array.isArray(dataset.programs) || dataset.programs.length !== 13) {
    errors.push('Exactly 13 programmes are required.');
  } else {
    for (let idx = 0; idx < PREDICTOR_PROGRAMS.length; idx++) {
      const expected = PREDICTOR_PROGRAMS[idx];
      const prog = dataset.programs[idx];
      if (!prog || prog.id !== expected.id) {
        errors.push(`Programme slot #${expected.id} (${expected.name}) is missing or out of order.`);
        continue;
      }
      for (const cat of SUPPORTED_PREDICTOR_CATEGORIES) {
        const tmCheck = validateRangeToken(prog.targetMarks?.[cat] ?? '', {
          minAllowed: 0,
          maxAllowed: 240,
          allowAsterisk: false,
        });
        if (!tmCheck.ok) {
          errors.push(`Target Marks · ${expected.name} (${cat}): ${tmCheck.error}`);
        }

        const crCheck = validateRangeToken(prog.closingRank?.[cat] ?? '', {
          minAllowed: 1,
          maxAllowed: 500000,
          allowAsterisk: true,
        });
        if (!crCheck.ok) {
          errors.push(`Closing Rank · ${expected.name} (${cat}): ${crCheck.error}`);
        }
      }

      const p24 = validatePastRankToken(prog.pastGeneral?.rank2024 ?? '');
      if (!p24.ok) errors.push(`Past General · ${expected.name} (2024 Rank): ${p24.error}`);
      const p25 = validatePastRankToken(prog.pastGeneral?.rank2025 ?? '');
      if (!p25.ok) errors.push(`Past General · ${expected.name} (2025 Rank): ${p25.error}`);
      const p26 = validatePastRankToken(prog.pastGeneral?.rank2026 ?? '');
      if (!p26.ok) errors.push(`Past General · ${expected.name} (2026 CRL): ${p26.error}`);
      const m26 = validateRangeToken(prog.pastGeneral?.marks2026 ?? '', {
        minAllowed: 0,
        maxAllowed: 240,
        allowAsterisk: false,
        allowDash: true,
      });
      if (!m26.ok) errors.push(`Past General · ${expected.name} (2026 Marks): ${m26.error}`);
    }
  }

  errors.push(...validateMarksRankPoints(dataset.marksRankPoints));

  return {
    ok: errors.length === 0,
    errors,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializeTableToCsv(
  dataset: RankPredictorDataset,
  tableKey: PredictorTableDatasetKey,
  includeLabels: boolean = true
): string {
  if (tableKey === 'targetMarks' || tableKey === 'closingRank') {
    const header = includeLabels
      ? ['ID', 'Programme', ...SUPPORTED_PREDICTOR_CATEGORIES].join(', ')
      : null;
    const rows = dataset.programs.map((prog) => {
      const cells = SUPPORTED_PREDICTOR_CATEGORIES.map((cat) =>
        escapeCsvCell(tableKey === 'targetMarks' ? prog.targetMarks[cat] : prog.closingRank[cat])
      );
      if (includeLabels) {
        return [String(prog.id), escapeCsvCell(prog.name), ...cells].join(', ');
      }
      return cells.join(', ');
    });
    return header ? [header, ...rows].join('\n') : rows.join('\n');
  }

  if (tableKey === 'pastGeneral') {
    const header = includeLabels
      ? ['ID', 'Programme', '2024 Category Rank', '2025 Category Rank', '2026 Overall CRL', '2026 Marks'].join(', ')
      : null;
    const rows = dataset.programs.map((prog) => {
      const cells = [
        escapeCsvCell(prog.pastGeneral.rank2024),
        escapeCsvCell(prog.pastGeneral.rank2025),
        escapeCsvCell(prog.pastGeneral.rank2026),
        escapeCsvCell(prog.pastGeneral.marks2026),
      ];
      if (includeLabels) {
        return [String(prog.id), escapeCsvCell(prog.name), ...cells].join(', ');
      }
      return cells.join(', ');
    });
    return header ? [header, ...rows].join('\n') : rows.join('\n');
  }

  // marksRankPoints
  const header = includeLabels ? ['Point', 'Marks', 'Rank'].join(', ') : null;
  const rows = dataset.marksRankPoints.map((pt, idx) => {
    const cells = [String(pt.marks), String(pt.rank)];
    return includeLabels ? [String(idx + 1), ...cells].join(', ') : cells.join(', ');
  });
  return header ? [header, ...rows].join('\n') : rows.join('\n');
}

function splitQuotedCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Re-stitches unquoted thousands-grouped numeric tokens like "45,108" -> "45108"
 * when a comma-separated line yields more tokens than expected columns.
 */
function stitchUnquotedThousandsTokens(tokens: string[], targetLengths: number[]): string[] {
  if (targetLengths.includes(tokens.length)) return tokens;
  const out = [...tokens];
  const minTarget = Math.min(...targetLengths);

  let merged = true;
  while (out.length > minTarget && merged && !targetLengths.includes(out.length)) {
    merged = false;
    for (let i = 0; i < out.length - 1; i++) {
      const left = out[i].trim();
      const right = out[i + 1].trim();
      // Match cases like "45" + "108", "3" + "028-3", "3028-3" + "708*"
      if ((/^\d+$/.test(left) || /^\d+-\d+$/.test(left)) && /^\d{3}(?:[\-*].*)?$/.test(right)) {
        out.splice(i, 2, `${left}${right}`);
        merged = true;
        break;
      }
    }
  }
  return out;
}

export function tokenizeSpreadsheetLine(line: string, expectedColumnCounts: number[]): string[] {
  const normalizedLine = normalizeNumericFormatting(line);
  if (normalizedLine.includes('\t')) {
    return normalizedLine
      .split('\t')
      .map((cell) => {
        const trimmed = cell.trim();
        if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
          return trimmed.slice(1, -1).replace(/""/g, '"').trim();
        }
        return trimmed;
      });
  }
  const rawTokens = splitQuotedCsvLine(normalizedLine);
  return stitchUnquotedThousandsTokens(rawTokens, expectedColumnCounts);
}

function isLikelyHeaderRow(tokens: string[], tableKey: PredictorTableDatasetKey): boolean {
  const joined = tokens.join(' ').toLowerCase();
  if (tableKey === 'marksRankPoints') {
    return /\bmarks\b/.test(joined) || /\brank\b/.test(joined) || /\bpoint\b/.test(joined);
  }
  if (tableKey === 'pastGeneral') {
    return /\bprogramme\b|\bprogram\b|\bcollege\b|\bcategory rank\b|\boverall crl\b/.test(joined);
  }
  return (
    /\bprogramme\b|\bprogram\b|\bcollege\b|\bgeneral\b|\bobc\b|\bews\b/.test(joined)
  );
}

function normalizeProgName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function findProgramIndexFromLabel(label: string): number {
  const norm = normalizeProgName(label);
  if (!norm) return -1;
  return PREDICTOR_PROGRAMS.findIndex((p) => normalizeProgName(p.name) === norm);
}

export interface CsvAdaptResult {
  ok: boolean;
  dataset?: RankPredictorDataset;
  updatedRowsCount: number;
  updatedCellsCount: number;
  errors: string[];
}

function detectExpectedColsForLine(
  line: string,
  baseCount: number,
  tableKey: PredictorTableDatasetKey,
  headerCols: number | null
): number[] {
  if (headerCols !== null) return [headerCols];
  const normalizedLine = normalizeNumericFormatting(line);
  if (normalizedLine.includes('\t')) return [baseCount, baseCount + 1, baseCount + 2];
  const raw = splitQuotedCsvLine(normalizedLine);
  if (tableKey === 'marksRankPoints') {
    // 2 cols (Marks, Rank) vs 3 cols (Point#, Marks, Rank) where Rank could be 45,108
    if (raw.length === 2) return [2];
    const hasPointPrefix = /^\d+$/.test(raw[0]) && Number(raw[0]) <= 60 && /^\d+(?:\.\d+)?$/.test(raw[1]);
    return hasPointPrefix && raw.length >= 3 ? [3] : [2, 3];
  }
  const col0IsProgramId = /^\d+$/.test(raw[0]) && Number(raw[0]) >= 1 && Number(raw[0]) <= 13;
  const col0IsProgramName = findProgramIndexFromLabel(raw[0]) !== -1;
  const col1IsProgramName = raw.length > 1 && findProgramIndexFromLabel(raw[1]) !== -1;
  if (col0IsProgramId && col1IsProgramName) return [baseCount + 2];
  if (col0IsProgramId || col0IsProgramName) return [baseCount + 1];
  return [baseCount];
}

export function parseCsvIntoDataset(
  rawText: string,
  tableKey: PredictorTableDatasetKey,
  currentDataset: RankPredictorDataset
): CsvAdaptResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      ok: false,
      updatedRowsCount: 0,
      updatedCellsCount: 0,
      errors: ['Comma-separated input is empty. Paste or edit values before adapting.'],
    };
  }

  const nextDataset = clonePredictorDataset(currentDataset);
  const errors: string[] = [];

  if (tableKey === 'targetMarks' || tableKey === 'closingRank') {
    const firstRaw = tokenizeSpreadsheetLine(lines[0], [5, 6, 7]);
    const headerCols = isLikelyHeaderRow(firstRaw, tableKey) ? firstRaw.length : null;
    const parsedRows = lines.map((line) =>
      tokenizeSpreadsheetLine(line, detectExpectedColsForLine(line, 5, tableKey, headerCols))
    );
    let startIdx = 0;
    let headerCategories: SupportedPredictorCategory[] = [...SUPPORTED_PREDICTOR_CATEGORIES];

    if (isLikelyHeaderRow(parsedRows[0], tableKey)) {
      const hdr = parsedRows[0];
      const detectedCats: SupportedPredictorCategory[] = [];
      for (const token of hdr) {
        const lower = token.toLowerCase().trim();
        if (lower === 'general' || lower === 'gen') detectedCats.push('General');
        else if (lower === 'obc-ncl' || lower === 'obc') detectedCats.push('OBC-NCL');
        else if (lower === 'sc') detectedCats.push('SC');
        else if (lower === 'st') detectedCats.push('ST');
        else if (lower === 'ews') detectedCats.push('EWS');
      }
      if (detectedCats.length === 5 && new Set(detectedCats).size === 5) {
        headerCategories = detectedCats;
      }
      startIdx = 1;
    }

    const dataRows = parsedRows.slice(startIdx);
    if (dataRows.length !== 13) {
      return {
        ok: false,
        updatedRowsCount: 0,
        updatedCellsCount: 0,
        errors: [`Expected 13 programme rows, found ${dataRows.length} data row(s).`],
      };
    }

    const seenProgramIndices = new Set<number>();
    let updatedCellsCount = 0;
    let updatedRowsCount = 0;

    dataRows.forEach((tokens, rIdx) => {
      let valueTokens: string[];
      let progIdx = rIdx;

      if (tokens.length === 5) {
        valueTokens = tokens;
      } else if (tokens.length === 6) {
        const matchedIdx = /^\d+$/.test(tokens[0])
          ? PREDICTOR_PROGRAMS.findIndex((p) => p.id === Number(tokens[0]))
          : findProgramIndexFromLabel(tokens[0]);
        if (matchedIdx === -1 && /^\d+$/.test(tokens[0]) === false) {
          errors.push(`Row ${rIdx + 1}: Unrecognized programme label "${tokens[0]}".`);
          return;
        }
        progIdx = matchedIdx !== -1 ? matchedIdx : rIdx;
        valueTokens = tokens.slice(1);
      } else if (tokens.length === 7) {
        const byId = /^\d+$/.test(tokens[0])
          ? PREDICTOR_PROGRAMS.findIndex((p) => p.id === Number(tokens[0]))
          : -1;
        const byName = findProgramIndexFromLabel(tokens[1]);
        if (byId !== -1 && byName !== -1 && byId !== byName) {
          errors.push(`Row ${rIdx + 1}: ID "${tokens[0]}" does not match programme "${tokens[1]}".`);
          return;
        }
        if (byId === -1 && byName === -1) {
          errors.push(`Row ${rIdx + 1}: Unrecognized ID/Programme ("${tokens[0]}", "${tokens[1]}").`);
          return;
        }
        progIdx = byName !== -1 ? byName : byId;
        valueTokens = tokens.slice(2);
      } else {
        errors.push(
          `Row ${rIdx + 1}: Expected 5 values (or 6–7 with ID/Programme), got ${tokens.length} column(s).`
        );
        return;
      }

      if (seenProgramIndices.has(progIdx)) {
        errors.push(`Row ${rIdx + 1}: Duplicate row for ${PREDICTOR_PROGRAMS[progIdx].name}.`);
        return;
      }
      seenProgramIndices.add(progIdx);

      const prog = nextDataset.programs[progIdx];
      let rowChanged = false;
      headerCategories.forEach((cat, cIdx) => {
        const rawCell = valueTokens[cIdx];
        const check = validateRangeToken(rawCell, {
          minAllowed: tableKey === 'targetMarks' ? 0 : 1,
          maxAllowed: tableKey === 'targetMarks' ? 240 : 500000,
          allowAsterisk: tableKey === 'closingRank',
        });
        if (!check.ok) {
          errors.push(`Row ${rIdx + 1} (${prog.name} · ${cat}): ${check.error}`);
          return;
        }
        const prev = tableKey === 'targetMarks' ? prog.targetMarks[cat] : prog.closingRank[cat];
        if (prev !== check.normalized) {
          updatedCellsCount++;
          rowChanged = true;
        }
        if (tableKey === 'targetMarks') {
          prog.targetMarks[cat] = check.normalized;
        } else {
          prog.closingRank[cat] = check.normalized;
        }
      });
      if (rowChanged) updatedRowsCount++;
    });

    if (errors.length > 0) {
      return { ok: false, updatedRowsCount: 0, updatedCellsCount: 0, errors };
    }

    return {
      ok: true,
      dataset: nextDataset,
      updatedRowsCount,
      updatedCellsCount,
      errors: [],
    };
  }

  if (tableKey === 'pastGeneral') {
    const firstRaw = tokenizeSpreadsheetLine(lines[0], [4, 5, 6]);
    const headerCols = isLikelyHeaderRow(firstRaw, 'pastGeneral') ? firstRaw.length : null;
    const parsedRows = lines.map((line) =>
      tokenizeSpreadsheetLine(line, detectExpectedColsForLine(line, 4, 'pastGeneral', headerCols))
    );
    const startIdx = isLikelyHeaderRow(parsedRows[0], 'pastGeneral') ? 1 : 0;
    const dataRows = parsedRows.slice(startIdx);

    if (dataRows.length !== 13) {
      return {
        ok: false,
        updatedRowsCount: 0,
        updatedCellsCount: 0,
        errors: [`Expected 13 programme rows, found ${dataRows.length} data row(s).`],
      };
    }

    const seenProgramIndices = new Set<number>();
    let updatedCellsCount = 0;
    let updatedRowsCount = 0;

    dataRows.forEach((tokens, rIdx) => {
      let valueTokens: string[];
      let progIdx = rIdx;

      if (tokens.length === 4) {
        valueTokens = tokens;
      } else if (tokens.length === 5) {
        const matchedIdx = /^\d+$/.test(tokens[0])
          ? PREDICTOR_PROGRAMS.findIndex((p) => p.id === Number(tokens[0]))
          : findProgramIndexFromLabel(tokens[0]);
        if (matchedIdx === -1) {
          errors.push(`Row ${rIdx + 1}: Unrecognized programme label "${tokens[0]}".`);
          return;
        }
        progIdx = matchedIdx;
        valueTokens = tokens.slice(1);
      } else if (tokens.length === 6) {
        const byId = /^\d+$/.test(tokens[0])
          ? PREDICTOR_PROGRAMS.findIndex((p) => p.id === Number(tokens[0]))
          : -1;
        const byName = findProgramIndexFromLabel(tokens[1]);
        if (byId === -1 && byName === -1) {
          errors.push(`Row ${rIdx + 1}: Unrecognized ID/Programme ("${tokens[0]}", "${tokens[1]}").`);
          return;
        }
        progIdx = byName !== -1 ? byName : byId;
        valueTokens = tokens.slice(2);
      } else {
        errors.push(
          `Row ${rIdx + 1}: Expected 4 values (2024, 2025, 2026 CRL, 2026 Marks), got ${tokens.length} column(s).`
        );
        return;
      }

      if (seenProgramIndices.has(progIdx)) {
        errors.push(`Row ${rIdx + 1}: Duplicate row for ${PREDICTOR_PROGRAMS[progIdx].name}.`);
        return;
      }
      seenProgramIndices.add(progIdx);

      const prog = nextDataset.programs[progIdx];
      const r24 = validatePastRankToken(valueTokens[0]);
      const r25 = validatePastRankToken(valueTokens[1]);
      const r26 = validatePastRankToken(valueTokens[2]);
      const m26 = validateRangeToken(valueTokens[3], {
        minAllowed: 0,
        maxAllowed: 240,
        allowAsterisk: false,
        allowDash: true,
      });

      if (!r24.ok) errors.push(`Row ${rIdx + 1} (${prog.name} · 2024 Rank): ${r24.error}`);
      if (!r25.ok) errors.push(`Row ${rIdx + 1} (${prog.name} · 2025 Rank): ${r25.error}`);
      if (!r26.ok) errors.push(`Row ${rIdx + 1} (${prog.name} · 2026 CRL): ${r26.error}`);
      if (!m26.ok) errors.push(`Row ${rIdx + 1} (${prog.name} · 2026 Marks): ${m26.error}`);

      if (!r24.ok || !r25.ok || !r26.ok || !m26.ok) return;

      const nextPast: PastGeneralRecord = {
        rank2024: r24.normalized,
        rank2025: r25.normalized,
        rank2026: r26.normalized,
        marks2026: m26.normalized,
      };
      let rowChanged = false;
      (['rank2024', 'rank2025', 'rank2026', 'marks2026'] as (keyof PastGeneralRecord)[]).forEach((field) => {
        if (prog.pastGeneral[field] !== nextPast[field]) {
          updatedCellsCount++;
          rowChanged = true;
        }
      });
      if (rowChanged) updatedRowsCount++;
      prog.pastGeneral = nextPast;
    });

    if (errors.length > 0) {
      return { ok: false, updatedRowsCount: 0, updatedCellsCount: 0, errors };
    }

    return {
      ok: true,
      dataset: nextDataset,
      updatedRowsCount,
      updatedCellsCount,
      errors: [],
    };
  }

  // marksRankPoints
  const firstRaw = tokenizeSpreadsheetLine(lines[0], [2, 3]);
  const headerCols = isLikelyHeaderRow(firstRaw, 'marksRankPoints') ? firstRaw.length : null;
  const parsedRows = lines.map((line) =>
    tokenizeSpreadsheetLine(line, detectExpectedColsForLine(line, 2, 'marksRankPoints', headerCols))
  );
  const startIdx = isLikelyHeaderRow(parsedRows[0], 'marksRankPoints') ? 1 : 0;
  const dataRows = parsedRows.slice(startIdx);

  if (dataRows.length < 2 || dataRows.length > 60) {
    return {
      ok: false,
      updatedRowsCount: 0,
      updatedCellsCount: 0,
      errors: [`Expected between 2 and 60 calibration rows, found ${dataRows.length}.`],
    };
  }

  const parsedPoints: MarksRankPoint[] = [];
  dataRows.forEach((tokens, rIdx) => {
    let marksRaw: string;
    let rankRaw: string;
    if (tokens.length === 2) {
      [marksRaw, rankRaw] = tokens;
    } else if (tokens.length === 3) {
      [, marksRaw, rankRaw] = tokens;
    } else {
      errors.push(`Row ${rIdx + 1}: Expected 2 values (Marks, Rank) or 3 (Point#, Marks, Rank), got ${tokens.length}.`);
      return;
    }

    const cleanMarksStr = normalizeNumericFormatting(marksRaw).replace(/,/g, '');
    const cleanRankStr = normalizeNumericFormatting(rankRaw).replace(/,/g, '');
    const marksNum = Number(cleanMarksStr);
    const rankNum = Number(cleanRankStr);

    if (!cleanMarksStr || !Number.isFinite(marksNum) || marksNum < 0 || marksNum > 240) {
      errors.push(`Row ${rIdx + 1}: Invalid marks "${marksRaw}" (must be 0–240).`);
      return;
    }
    if (!cleanRankStr || !Number.isInteger(rankNum) || rankNum < 1 || rankNum > 500000) {
      errors.push(`Row ${rIdx + 1}: Invalid rank "${rankRaw}" (must be integer 1–500,000).`);
      return;
    }
    parsedPoints.push({ marks: marksNum, rank: rankNum });
  });

  if (errors.length > 0) {
    return { ok: false, updatedRowsCount: 0, updatedCellsCount: 0, errors };
  }

  const sortedPoints = [...parsedPoints].sort((a, b) => b.marks - a.marks);
  const curveErrors = validateMarksRankPoints(sortedPoints);
  if (curveErrors.length > 0) {
    return {
      ok: false,
      updatedRowsCount: 0,
      updatedCellsCount: 0,
      errors: curveErrors,
    };
  }

  const prevPts = currentDataset.marksRankPoints;
  let changedRows = Math.abs(sortedPoints.length - prevPts.length);
  const minLen = Math.min(sortedPoints.length, prevPts.length);
  let changedCells = Math.abs(sortedPoints.length - prevPts.length) * 2;
  for (let i = 0; i < minLen; i++) {
    const mChanged = sortedPoints[i].marks !== prevPts[i].marks;
    const rChanged = sortedPoints[i].rank !== prevPts[i].rank;
    if (mChanged || rChanged) changedRows++;
    if (mChanged) changedCells++;
    if (rChanged) changedCells++;
  }

  nextDataset.marksRankPoints = sortedPoints;

  return {
    ok: true,
    dataset: nextDataset,
    updatedRowsCount: changedRows,
    updatedCellsCount: changedCells,
    errors: [],
  };
}

export function computePredictorDatasetDiff(
  before: RankPredictorDataset,
  after: RankPredictorDataset
): PredictorDatasetDiff {
  const items: TableDiffItem[] = [];

  for (let i = 0; i < PREDICTOR_PROGRAMS.length; i++) {
    const bProg = before.programs[i];
    const aProg = after.programs[i];
    if (!bProg || !aProg) continue;

    for (const cat of SUPPORTED_PREDICTOR_CATEGORIES) {
      if (bProg.targetMarks[cat] !== aProg.targetMarks[cat]) {
        items.push({
          table: 'targetMarks',
          rowLabel: aProg.name,
          columnLabel: cat,
          before: bProg.targetMarks[cat],
          after: aProg.targetMarks[cat],
        });
      }
      if (bProg.closingRank[cat] !== aProg.closingRank[cat]) {
        items.push({
          table: 'closingRank',
          rowLabel: aProg.name,
          columnLabel: cat,
          before: bProg.closingRank[cat],
          after: aProg.closingRank[cat],
        });
      }
    }

    const pastFields: { key: keyof PastGeneralRecord; label: string }[] = [
      { key: 'rank2024', label: '2024 Rank' },
      { key: 'rank2025', label: '2025 Rank' },
      { key: 'rank2026', label: '2026 CRL' },
      { key: 'marks2026', label: '2026 Marks' },
    ];
    for (const pf of pastFields) {
      if (bProg.pastGeneral[pf.key] !== aProg.pastGeneral[pf.key]) {
        items.push({
          table: 'pastGeneral',
          rowLabel: aProg.name,
          columnLabel: pf.label,
          before: bProg.pastGeneral[pf.key],
          after: aProg.pastGeneral[pf.key],
        });
      }
    }
  }

  const maxPts = Math.max(before.marksRankPoints.length, after.marksRankPoints.length);
  for (let i = 0; i < maxPts; i++) {
    const bPt = before.marksRankPoints[i];
    const aPt = after.marksRankPoints[i];
    if (!bPt && aPt) {
      items.push({
        table: 'marksRankPoints',
        rowLabel: `Point #${i + 1}`,
        columnLabel: 'Marks -> Rank',
        before: '—',
        after: `${aPt.marks} -> ${aPt.rank.toLocaleString('en-IN')}`,
      });
    } else if (bPt && !aPt) {
      items.push({
        table: 'marksRankPoints',
        rowLabel: `Point #${i + 1}`,
        columnLabel: 'Marks -> Rank',
        before: `${bPt.marks} -> ${bPt.rank.toLocaleString('en-IN')}`,
        after: 'Removed',
      });
    } else if (bPt && aPt && (bPt.marks !== aPt.marks || bPt.rank !== aPt.rank)) {
      items.push({
        table: 'marksRankPoints',
        rowLabel: `Point #${i + 1}`,
        columnLabel: 'Marks -> Rank',
        before: `${bPt.marks} -> ${bPt.rank.toLocaleString('en-IN')}`,
        after: `${aPt.marks} -> ${aPt.rank.toLocaleString('en-IN')}`,
      });
    }
  }

  const seasonLabelChanged = before.seasonLabel.trim() !== after.seasonLabel.trim();

  return {
    seasonLabelChanged,
    seasonBefore: before.seasonLabel,
    seasonAfter: after.seasonLabel,
    items,
    totalChanges: items.length + (seasonLabelChanged ? 1 : 0),
  };
}

export function sanitizeSnapshot(
  raw: unknown,
  fallbackVersion: number = 0
): RankPredictorSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const seasonLabel =
    typeof obj.seasonLabel === 'string' && obj.seasonLabel.trim()
      ? obj.seasonLabel.trim().slice(0, 32)
      : '2027';

  if (!Array.isArray(obj.programs) || obj.programs.length !== 13) return null;
  if (!Array.isArray(obj.marksRankPoints) || obj.marksRankPoints.length < 2 || obj.marksRankPoints.length > 60) {
    return null;
  }

  const programs: PredictorProgram[] = [];
  for (let i = 0; i < PREDICTOR_PROGRAMS.length; i++) {
    const base = PREDICTOR_PROGRAMS[i];
    const row = obj.programs[i];
    if (!row || typeof row !== 'object') return null;
    const r = row as Record<string, unknown>;
    if (Number(r.id) !== base.id) return null;

    const rawTarget = (r.targetMarks && typeof r.targetMarks === 'object' ? r.targetMarks : null) as Record<
      string,
      unknown
    > | null;
    const rawClosing = (r.closingRank && typeof r.closingRank === 'object' ? r.closingRank : null) as Record<
      string,
      unknown
    > | null;
    const rawPast = (r.pastGeneral && typeof r.pastGeneral === 'object' ? r.pastGeneral : null) as Record<
      string,
      unknown
    > | null;
    if (!rawTarget || !rawClosing || !rawPast) return null;

    const targetMarks = { ...base.targetMarks };
    const closingRank = { ...base.closingRank };
    for (const cat of SUPPORTED_PREDICTOR_CATEGORIES) {
      if (typeof rawTarget[cat] !== 'string' || typeof rawClosing[cat] !== 'string') return null;
      targetMarks[cat] = rawTarget[cat] as string;
      closingRank[cat] = rawClosing[cat] as string;
    }

    if (
      typeof rawPast.rank2024 !== 'string' ||
      typeof rawPast.rank2025 !== 'string' ||
      typeof rawPast.rank2026 !== 'string' ||
      typeof rawPast.marks2026 !== 'string'
    ) {
      return null;
    }

    programs.push({
      id: base.id,
      name: base.name,
      shortCampus: base.shortCampus,
      degreeType: base.degreeType,
      targetMarks,
      closingRank,
      pastGeneral: {
        rank2024: rawPast.rank2024,
        rank2025: rawPast.rank2025,
        rank2026: rawPast.rank2026,
        marks2026: rawPast.marks2026,
      },
    });
  }

  const marksRankPoints: MarksRankPoint[] = [];
  for (const pt of obj.marksRankPoints) {
    if (!pt || typeof pt !== 'object') return null;
    const p = pt as Record<string, unknown>;
    const m = Number(p.marks);
    const rk = Number(p.rank);
    if (!Number.isFinite(m) || !Number.isFinite(rk)) return null;
    marksRankPoints.push({ marks: m, rank: rk });
  }

  const check = validatePredictorDataset({
    seasonLabel,
    programs,
    marksRankPoints,
  });
  if (!check.ok) return null;

  const rawVer = Number(obj.version);
  const version = Number.isInteger(rawVer) && rawVer >= 1 ? rawVer : fallbackVersion;

  return {
    seasonLabel,
    programs: clonePredictorPrograms(programs),
    marksRankPoints: cloneMarksRankPoints(marksRankPoints),
    version,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : undefined,
    updatedAt: obj.updatedAt,
  };
}

export function sanitizeRankPredictorRecord(
  raw: unknown,
  source: 'firestore' | 'cache' = 'firestore'
): RankPredictorConfigRecord | null {
  const main = sanitizeSnapshot(raw, 1);
  if (!main) return null;
  const obj = raw as Record<string, unknown>;
  const previousVersion =
    obj.previousVersion != null ? sanitizeSnapshot(obj.previousVersion, 1) : null;

  return {
    ...main,
    previousVersion,
    source,
  };
}
