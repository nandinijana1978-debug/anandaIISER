/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF as JsPdfType } from 'jspdf';
import { publicAsset } from '../../data/channelData';
import { formatReadableDate } from './engine';
import type { RoadmapOutputModel } from './types';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 36;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 523.28 pt
const TOP_Y = 38;
const MAX_Y = PAGE_H - 44; // 797.89 pt
const FOOTER_Y = PAGE_H - 22;

const COLOR_BLACK: [number, number, number] = [15, 23, 30];
const COLOR_TEXT: [number, number, number] = [39, 39, 42];
const COLOR_MUTED: [number, number, number] = [100, 116, 139];
const COLOR_BORDER: [number, number, number] = [203, 213, 225];
const COLOR_FILL_LIGHT: [number, number, number] = [248, 250, 252];
const COLOR_FILL_HEADER: [number, number, number] = [241, 245, 249];
const COLOR_FILL_AMBER: [number, number, number] = [254, 243, 199];
const COLOR_AMBER_TEXT: [number, number, number] = [120, 53, 15];
const COLOR_RED_TEXT: [number, number, number] = [185, 28, 28];
const COLOR_BLUE_TEXT: [number, number, number] = [29, 78, 216];

type ArimoWeight = 'normal' | 'bold' | 'italic' | 'bolditalic';

interface ArimoFontCache {
  normal: string;
  bold: string;
  italic: string;
  bolditalic: string;
}

let cachedArimoFonts: ArimoFontCache | null = null;

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchAssetBase64(relativePath: string): Promise<string | null> {
  try {
    const res = await fetch(publicAsset(relativePath));
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return uint8ToBase64(new Uint8Array(buf));
  } catch {
    return null;
  }
}

async function loadArimoFontFamily(pdf: JsPdfType): Promise<string> {
  if (!cachedArimoFonts) {
    const [regular, bold, italic, bolditalic] = await Promise.all([
      fetchAssetBase64('fonts/arimo/Arimo-Regular.ttf'),
      fetchAssetBase64('fonts/arimo/Arimo-Bold.ttf'),
      fetchAssetBase64('fonts/arimo/Arimo-Italic.ttf'),
      fetchAssetBase64('fonts/arimo/Arimo-BoldItalic.ttf'),
    ]);
    if (regular && bold && italic && bolditalic) {
      cachedArimoFonts = {
        normal: regular,
        bold,
        italic,
        bolditalic,
      };
    }
  }

  if (!cachedArimoFonts) {
    return 'helvetica';
  }

  const files: [string, ArimoWeight, string][] = [
    ['Arimo-Regular.ttf', 'normal', cachedArimoFonts.normal],
    ['Arimo-Bold.ttf', 'bold', cachedArimoFonts.bold],
    ['Arimo-Italic.ttf', 'italic', cachedArimoFonts.italic],
    ['Arimo-BoldItalic.ttf', 'bolditalic', cachedArimoFonts.bolditalic],
  ];

  for (const [filename, style, data] of files) {
    pdf.addFileToVFS(filename, data);
    pdf.addFont(filename, 'Arimo', style);
  }
  return 'Arimo';
}

/**
 * Ensures clean glyph rendering across both Arimo TTF and fallback Helvetica.
 */
function pdfSafe(input: string): string {
  return input
    .replace(/→/g, '->')
    .replace(/–|—/g, '-')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/✓/g, '[OK]')
    .replace(/◆/g, '[CORE]')
    .replace(/▲/g, '[EXTRA]')
    .replace(/✕/g, '[SKIP]')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
}

export async function buildRoadmapPdf(params: {
  model: RoadmapOutputModel;
  studentName?: string;
  studentEmail?: string;
}): Promise<{ pdf: JsPdfType; filename: string }> {
  const { model, studentName, studentEmail } = params;
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const fontFamily = await loadArimoFontFamily(pdf);

  let y = TOP_Y;

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > MAX_Y) {
      pdf.addPage();
      y = TOP_Y;
    }
  };

  const drawSectionTitle = (title: string, minFollowingSpace = 55) => {
    ensureSpace(24 + minFollowingSpace);
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(pdfSafe(title.toUpperCase()), MARGIN_X, y);
    y += 5;
    pdf.setDrawColor(...COLOR_BLACK);
    pdf.setLineWidth(0.9);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 12;
  };

  const drawCalloutBox = (
    title: string,
    body: string,
    opts?: {
      fill?: [number, number, number];
      border?: [number, number, number];
      textColor?: [number, number, number];
    }
  ) => {
    const padX = 9;
    const padY = 7;
    const fontSize = 8.8;
    const lineH = 12;
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    const bodyLines = pdf.splitTextToSize(pdfSafe(body), CONTENT_W - padX * 2) as string[];
    const titleH = title ? 12 : 0;
    const boxH = padY * 2 + titleH + bodyLines.length * lineH;
    ensureSpace(boxH + 4);

    const fill = opts?.fill ?? COLOR_FILL_LIGHT;
    const border = opts?.border ?? COLOR_BORDER;
    const tc = opts?.textColor ?? COLOR_TEXT;

    pdf.setFillColor(...fill);
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.6);
    pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

    let cy = y + padY + 8;
    if (title) {
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(8.8);
      pdf.setTextColor(...tc);
      pdf.text(pdfSafe(title), MARGIN_X + padX, cy);
      cy += titleH;
    }
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...tc);
    for (const line of bodyLines) {
      pdf.text(line, MARGIN_X + padX, cy);
      cy += lineH;
    }
    y += boxH + 8;
  };

  interface TableCol {
    header: string;
    width: number;
    align?: 'left' | 'right' | 'center';
  }

  const drawTable = (
    columns: TableCol[],
    rows: { cells: string[]; fill?: [number, number, number]; boldCols?: number[]; textColor?: [number, number, number] }[]
  ) => {
    const padX = 6;
    const padY = 5.5;
    const fontSize = 8.5;
    const lineH = 11.2;

    const drawHeaderRow = () => {
      let maxH = 1;
      const wrappedCols = columns.map((col) => {
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(8.5);
        const lines = pdf.splitTextToSize(pdfSafe(col.header), col.width - padX * 2) as string[];
        if (lines.length > maxH) maxH = lines.length;
        return lines;
      });
      const rowH = padY * 2 + maxH * lineH;
      ensureSpace(rowH + 22);

      let cx = MARGIN_X;
      columns.forEach((col, i) => {
        pdf.setFillColor(...COLOR_FILL_HEADER);
        pdf.setDrawColor(...COLOR_BORDER);
        pdf.setLineWidth(0.5);
        pdf.rect(cx, y, col.width, rowH, 'FD');

        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(8.5);
        pdf.setTextColor(...COLOR_BLACK);
        let ly = y + padY + 8;
        for (const line of wrappedCols[i]) {
          pdf.text(line, cx + padX, ly);
          ly += lineH;
        }
        cx += col.width;
      });
      y += rowH;
    };

    drawHeaderRow();

    rows.forEach((row) => {
      let maxLines = 1;
      const wrappedCells = columns.map((col, idx) => {
        const isBold = row.boldCols?.includes(idx) ?? false;
        pdf.setFont(fontFamily, isBold ? 'bold' : 'normal');
        pdf.setFontSize(fontSize);
        const lines = pdf.splitTextToSize(pdfSafe(row.cells[idx] ?? ''), col.width - padX * 2) as string[];
        if (lines.length > maxLines) maxLines = lines.length;
        return lines;
      });
      const rowH = padY * 2 + maxLines * lineH;

      // Page break before drawing row so rows NEVER get cut in half
      if (y + rowH > MAX_Y) {
        pdf.addPage();
        y = TOP_Y;
        drawHeaderRow();
      }

      let cx = MARGIN_X;
      columns.forEach((col, idx) => {
        const fill = row.fill ?? [255, 255, 255];
        pdf.setFillColor(...fill);
        pdf.setDrawColor(...COLOR_BORDER);
        pdf.setLineWidth(0.5);
        pdf.rect(cx, y, col.width, rowH, 'FD');

        const isBold = row.boldCols?.includes(idx) ?? false;
        pdf.setFont(fontFamily, isBold ? 'bold' : 'normal');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(...(row.textColor ?? COLOR_TEXT));
        let ly = y + padY + 8;
        for (const line of wrappedCells[idx]) {
          pdf.text(line, cx + padX, ly);
          ly += lineH;
        }
        cx += col.width;
      });
      y += rowH;
    });

    y += 10;
  };

  // =====================================================================
  // HEADER BLOCK
  // =====================================================================
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(pdfSafe(`IATX PERSONALIZED STUDY PLAN | ENGINE V${model.engineVersion}`), MARGIN_X, y);

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(
    pdfSafe(`${formatReadableDate(model.startDate)} - ${formatReadableDate(model.endDate)}`),
    PAGE_W - MARGIN_X,
    y,
    { align: 'right' }
  );
  y += 16;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('IAT 2027 Personalized Study Roadmap', MARGIN_X, y);

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(pdfSafe(`${model.totalWeeks} Weeks | Ref #${model.codeString}`), PAGE_W - MARGIN_X, y, {
    align: 'right',
  });
  y += 15;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_TEXT);
  pdf.text(pdfSafe(`Track: ${model.trackTitle}`), MARGIN_X, y);

  if (studentName || studentEmail) {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...COLOR_MUTED);
    const idText = [studentName, studentEmail].filter(Boolean).join(' | ');
    pdf.text(pdfSafe(idText), PAGE_W - MARGIN_X, y, { align: 'right' });
  }
  y += 8;

  pdf.setDrawColor(...COLOR_BLACK);
  pdf.setLineWidth(1.4);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 12;

  drawCalloutBox('Student Profile', model.youSummaryLine);

  if (model.isCompressed && model.compressionNote) {
    drawCalloutBox('Compressed Timeline Notice', model.compressionNote, {
      fill: COLOR_FILL_AMBER,
      border: [245, 158, 11],
      textColor: COLOR_AMBER_TEXT,
    });
  }

  if (model.crowdedWarning) {
    drawCalloutBox('Schedule Load Warning', model.crowdedWarning, {
      fill: [254, 242, 242],
      border: [239, 68, 68],
      textColor: COLOR_RED_TEXT,
    });
  }

  // =====================================================================
  // SECTION 1: PLAN LOGIC & PRACTICE STYLE
  // =====================================================================
  drawSectionTitle('1. Plan Strategy & Exam Approach', 60);
  drawCalloutBox('Why This Plan Fits You', model.whyThisPlan);
  drawCalloutBox('Exam Question Style Note', model.practiceStyleNote);

  // =====================================================================
  // SECTION 2: WEEKLY SUGGESTED STRATEGY & SUBJECT HOURS
  // =====================================================================
  drawSectionTitle('2. Weekly Suggested Strategy & Subject Hours', 120);

  const weeklyBullets = [
    ...model.weeklySummary.weeklyRhythmNotes,
    `Missed-Day Catch-Up Rule: ${model.weeklySummary.missedDayRule}`,
  ].join('\n- ');

  drawCalloutBox(
    `Weekly Budget: ${model.weeklySummary.totalWeeklyHours} hrs/wk (${model.weeklySummary.weekdayHoursPerDay}h/weekday, ${model.weeklySummary.weekendHoursPerDay}h/active weekend day, Rest Day: ${model.weeklySummary.restDayLabel})`,
    `- ${weeklyBullets}`
  );

  const hasPhase2Split = model.hourSplits.some(
    (s) => s.hoursPhase2 !== undefined && s.hoursPhase2 !== s.hoursPhase1
  );

  const splitCols: TableCol[] = hasPhase2Split
    ? [
        { header: 'Subject', width: 92 },
        { header: 'Level', width: 68 },
        { header: 'Phase 1', width: 62 },
        { header: 'Phase 2', width: 62 },
        { header: 'Weekly Focus Note', width: CONTENT_W - 284 },
      ]
    : [
        { header: 'Subject', width: 100 },
        { header: 'Level', width: 75 },
        { header: 'Weekly Hours', width: 78 },
        { header: 'Weekly Focus Note', width: CONTENT_W - 253 },
      ];

  drawTable(
    splitCols,
    model.hourSplits.map((split) => ({
      boldCols: [0, 2],
      cells: hasPhase2Split
        ? [
            split.label,
            split.confidenceLabel,
            `${split.hoursPhase1}h/wk`,
            `${split.hoursPhase2 ?? split.hoursPhase1}h/wk`,
            split.note || 'Balanced theory, PYQ sets & error analysis',
          ]
        : [
            split.label,
            split.confidenceLabel,
            `${split.hoursPhase1}h/wk`,
            split.note || 'Balanced theory, PYQ sets & error analysis',
          ],
    }))
  );

  // =====================================================================
  // SECTION 3: DAILY SUGGESTED ROUTINE
  // =====================================================================
  drawSectionTitle('3. Daily Suggested Routine', 110);

  drawTable(
    [
      { header: model.dailySuggested.weekdayTitle, width: 145 },
      { header: 'Duration', width: 65 },
      { header: 'Suggested Daily Focus', width: CONTENT_W - 210 },
    ],
    model.dailySuggested.weekdayBlocks.map((b) => ({
      boldCols: [0, 1],
      cells: [b.blockLabel, b.durationLabel, b.focusArea],
    }))
  );

  drawCalloutBox(model.dailySuggested.weekendTitle, model.dailySuggested.weekendSummary);
  drawCalloutBox('Rest & Catch-Up Buffer Rule', model.dailySuggested.restDayRule, {
    fill: COLOR_FILL_AMBER,
    border: [245, 158, 11],
    textColor: COLOR_AMBER_TEXT,
  });

  // =====================================================================
  // SECTION 4: WEEK 1 DAY-BY-DAY EXECUTION PLAN (MON - SUN)
  // =====================================================================
  drawSectionTitle('4. Week 1 Day-by-Day Execution Plan (Mon - Sun)', 160);

  drawTable(
    [
      { header: 'Day', width: 66 },
      { header: 'Hours', width: 68 },
      { header: 'Planned Topics & Activities', width: CONTENT_W - 284 },
      { header: 'Daily Finish Line', width: 150 },
    ],
    model.week1Days.map((day) => ({
      boldCols: [0, 1],
      fill: day.isRest ? COLOR_FILL_AMBER : [255, 255, 255],
      textColor: day.isRest ? COLOR_AMBER_TEXT : COLOR_TEXT,
      cells: [day.dayName, day.hoursLabel, day.planText, `[OK] ${day.doneWhenText}`],
    }))
  );

  // =====================================================================
  // SECTION 5: PREPARATION PHASES & EXAM DATES
  // =====================================================================
  drawSectionTitle('5. Preparation Phases & Key Exam Milestones', 120);

  drawTable(
    [
      { header: 'Phase', width: 130 },
      { header: 'Dates', width: 120 },
      { header: 'Primary Focus & Milestones', width: CONTENT_W - 250 },
    ],
    model.timelinePhases.map((p) => ({
      boldCols: [0],
      cells: [
        `Phase ${p.phaseNumber}: ${p.title}`,
        `${formatReadableDate(p.startDate)} - ${formatReadableDate(p.endDate)}`,
        p.examMarker ? `${p.focusText}\nMilestone: ${p.examMarker}` : p.focusText,
      ],
    }))
  );

  // =====================================================================
  // SECTION 6: SYLLABUS PRIORITY & OVERLAP
  // =====================================================================
  drawSectionTitle('6. Subject Syllabus Strategy & Exam Overlap', 110);

  for (const card of model.subjectCards) {
    const lines: { text: string; style: ArimoWeight; color: [number, number, number] }[] = [];
    lines.push({
      text: `${card.label.toUpperCase()} (${card.hoursText})`,
      style: 'bold',
      color: COLOR_BLACK,
    });
    lines.push({
      text: `[CORE] Study Once: ${card.studyOnce.join(' | ')}`,
      style: 'normal',
      color: COLOR_TEXT,
    });
    if (card.extras.length > 0) {
      lines.push({
        text: `[EXTRA] Track-Specific: ${card.extras.join(' | ')}`,
        style: 'normal',
        color: COLOR_BLUE_TEXT,
      });
    }
    if (card.notAsked.length > 0) {
      lines.push({
        text: `[NOT IN IAT] Skip for IISER: ${card.notAsked.join(' | ')}`,
        style: 'normal',
        color: COLOR_RED_TEXT,
      });
    }
    if (card.foundationNote) {
      lines.push({
        text: `Note: ${card.foundationNote}`,
        style: 'italic',
        color: COLOR_MUTED,
      });
    }

    const padX = 9;
    const padY = 6;
    const lineH = 11.5;
    const renderedBlocks = lines.map((entry) => {
      pdf.setFont(fontFamily, entry.style);
      pdf.setFontSize(8.5);
      return {
        ...entry,
        wrapped: pdf.splitTextToSize(pdfSafe(entry.text), CONTENT_W - padX * 2) as string[],
      };
    });
    const totalLineCount = renderedBlocks.reduce((acc, b) => acc + b.wrapped.length, 0);
    const boxH = padY * 2 + totalLineCount * lineH + 4;
    ensureSpace(boxH + 6);

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.6);
    pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

    let cy = y + padY + 8;
    for (const block of renderedBlocks) {
      pdf.setFont(fontFamily, block.style);
      pdf.setFontSize(8.5);
      pdf.setTextColor(...block.color);
      for (const line of block.wrapped) {
        pdf.text(line, MARGIN_X + padX, cy);
        cy += lineH;
      }
      cy += 1;
    }
    y += boxH + 7;
  }

  // =====================================================================
  // SECTION 7: CHECKPOINTS, PORTALS & DISCLAIMER
  // =====================================================================
  drawSectionTitle('7. Mid-Journey Checkpoints & Official Portals', 85);

  for (const cp of model.checkpoints) {
    drawCalloutBox(`Checkpoint: ${cp.dateText}`, cp.adviceText);
  }

  if (model.syllabusStatusNotes.length > 0) {
    drawCalloutBox('Syllabus & Exam Date Status', model.syllabusStatusNotes.join(' '));
  }

  const portalsText = model.officialLinks
    .map((l) => `${l.label}: ${l.url.replace(/^https?:\/\//, '')}`)
    .join('  |  ');

  drawCalloutBox('Official Authority Portals', portalsText, {
    fill: COLOR_FILL_LIGHT,
    border: COLOR_BORDER,
    textColor: COLOR_TEXT,
  });

  // =====================================================================
  // SECTION 8: MANDATORY DISCLAIMER & STUDENT RESPONSIBILITY NOTICE
  // =====================================================================
  drawSectionTitle('8. Mandatory Disclaimer & Student Responsibility Notice', 130);

  {
    const padX = 11;
    const padY = 9;
    const titleStr = pdfSafe(
      'HEURISTIC SUGGESTIONS ONLY | NO GUARANTEE | OUTCOME IS STRICTLY STUDENT RESPONSIBILITY'
    );
    const bodyStr = pdfSafe(model.disclaimer);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9.5);
    const titleLines = pdf.splitTextToSize(titleStr, CONTENT_W - padX * 2) as string[];

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    const bodyLines = pdf.splitTextToSize(bodyStr, CONTENT_W - padX * 2) as string[];

    const titleLineH = 13;
    const bodyLineH = 14.2;
    const boxH = padY * 2 + titleLines.length * titleLineH + 6 + bodyLines.length * bodyLineH;
    ensureSpace(boxH + 8);

    pdf.setFillColor(...COLOR_FILL_LIGHT);
    pdf.setDrawColor(...COLOR_BLACK);
    pdf.setLineWidth(1.2);
    pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

    let cy = y + padY + 9;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...COLOR_BLACK);
    for (const line of titleLines) {
      pdf.text(line, MARGIN_X + padX, cy);
      cy += titleLineH;
    }

    cy += 4;
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_BLACK);
    for (const line of bodyLines) {
      pdf.text(line, MARGIN_X + padX, cy);
      cy += bodyLineH;
    }

    y += boxH + 10;
  }

  // Page numbers footer across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(
      pdfSafe(`IAT 2027 Personalized Study Roadmap | Ref #${model.codeString} | ${model.contentVersionLabel}`),
      MARGIN_X,
      FOOTER_Y
    );
    pdf.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y, { align: 'right' });
  }

  const filename = `IAT-2027-Roadmap-${model.codeString}.pdf`;
  return { pdf, filename };
}

export async function downloadRoadmapPdf(params: {
  model: RoadmapOutputModel;
  studentName?: string;
  studentEmail?: string;
}): Promise<void> {
  const { pdf, filename } = await buildRoadmapPdf(params);
  pdf.save(filename);
}
