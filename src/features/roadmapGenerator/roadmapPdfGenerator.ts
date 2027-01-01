/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF as JsPdfType } from 'jspdf';
import { publicAsset } from '../../data/channelData';
import { loadVerifiedStampDataUrl } from '../collegeDecider/reportGenerator';
import { fmtH, formatReadableDate } from './engine';
import type { RoadmapOutputModel, SubjectKey } from './types';

const PAGE_W = 595.28; // A4 width pt
const PAGE_H = 841.89; // A4 height pt
const MARGIN_X = 34;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 527.28 pt
const TOP_Y = 36;
const MAX_Y = PAGE_H - 44;
const FOOTER_Y = PAGE_H - 20;

type RGB = [number, number, number];

const COLOR_BLACK: RGB = [15, 23, 42];
const COLOR_TEXT: RGB = [39, 39, 42];
const COLOR_MUTED: RGB = [100, 116, 139];
const COLOR_BORDER: RGB = [203, 213, 225];
const COLOR_FILL_LIGHT: RGB = [248, 250, 252];
const COLOR_FILL_HEADER: RGB = [241, 245, 249];
const COLOR_FILL_AMBER: RGB = [254, 243, 199];
const COLOR_AMBER_TEXT: RGB = [146, 64, 14];
const COLOR_BLUE_TEXT: RGB = [29, 78, 216];
const COLOR_RED_TEXT: RGB = [185, 28, 28];

const SUBJECT_PDF_COLORS: Record<
  SubjectKey,
  { fill: RGB; border: RGB; text: RGB; dot: RGB; shortLabel: string }
> = {
  physics: {
    fill: [239, 246, 255],
    border: [191, 219, 254],
    text: [30, 64, 175],
    dot: [37, 99, 235],
    shortLabel: 'PHYS',
  },
  chemistry: {
    fill: [236, 253, 245],
    border: [167, 243, 208],
    text: [6, 95, 70],
    dot: [5, 150, 105],
    shortLabel: 'CHEM',
  },
  maths: {
    fill: [245, 243, 255],
    border: [221, 214, 254],
    text: [91, 33, 182],
    dot: [109, 40, 217],
    shortLabel: 'MATH',
  },
  biology: {
    fill: [255, 251, 235],
    border: [253, 230, 138],
    text: [146, 64, 14],
    dot: [217, 119, 6],
    shortLabel: 'BIO',
  },
};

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

function pdfSafe(input: string): string {
  return input
    .replace(/→/g, '->')
    .replace(/–|—/g, '-')
    .replace(/·/g, '|')
    .replace(/×/g, 'x')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
}

export async function buildRoadmapPdf(params: {
  model: RoadmapOutputModel;
  studentName?: string;
  studentEmail?: string;
}): Promise<{ pdf: JsPdfType; filename: string }> {
  const { model, studentName, studentEmail } = params;
  const [{ jsPDF }, stampDataUrl] = await Promise.all([
    import('jspdf'),
    loadVerifiedStampDataUrl(),
  ]);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const fontFamily = await loadArimoFontFamily(pdf);

  let y = TOP_Y;

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > MAX_Y) {
      pdf.addPage();
      y = TOP_Y;
    }
  };

  const drawPillBadge = (
    x: number,
    baselineY: number,
    text: string,
    fill: RGB,
    textColor: RGB,
    border?: RGB
  ): number => {
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(6.8);
    const label = pdfSafe(text);
    const w = pdf.getTextWidth(label) + 9;
    const h = 11.5;
    pdf.setFillColor(...fill);
    pdf.setDrawColor(...(border ?? fill));
    pdf.setLineWidth(0.5);
    pdf.roundedRect(x, baselineY - 8.5, w, h, 2.5, 2.5, 'FD');
    pdf.setTextColor(...textColor);
    pdf.text(label, x + 4.5, baselineY - 0.5);
    return w;
  };

  const drawVectorCheckmark = (x: number, cy: number, color: RGB) => {
    pdf.setDrawColor(...color);
    pdf.setLineWidth(1.2);
    pdf.line(x, cy, x + 2.5, cy + 2.5);
    pdf.line(x + 2.5, cy + 2.5, x + 6.8, cy - 2.8);
  };

  const drawSectionTitle = (title: string, minFollowingSpace = 55) => {
    ensureSpace(24 + minFollowingSpace);
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(pdfSafe(title.toUpperCase()), MARGIN_X, y);
    y += 4.5;
    pdf.setDrawColor(...COLOR_BLACK);
    pdf.setLineWidth(0.9);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 11;
  };

  const drawCalloutBox = (
    title: string,
    body: string,
    opts?: {
      fill?: RGB;
      border?: RGB;
      textColor?: RGB;
    }
  ) => {
    const padX = 9;
    const padY = 6.5;
    const fontSize = 8.4;
    const lineH = 11.5;
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    const bodyLines = pdf.splitTextToSize(pdfSafe(body), CONTENT_W - padX * 2) as string[];
    const titleH = title ? 11.5 : 0;
    const boxH = padY * 2 + titleH + bodyLines.length * lineH;
    ensureSpace(boxH + 6);

    const fill = opts?.fill ?? COLOR_FILL_LIGHT;
    const border = opts?.border ?? COLOR_BORDER;
    const tc = opts?.textColor ?? COLOR_TEXT;

    pdf.setFillColor(...fill);
    pdf.setDrawColor(...border);
    pdf.setLineWidth(0.6);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'FD');

    let cy = y + padY + 7.5;
    if (title) {
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(8.5);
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
    y += boxH + 7;
  };

  interface TableCol {
    header: string;
    width: number;
    headerFill?: RGB;
    headerText?: RGB;
  }

  interface TableRowData {
    cells: string[];
    fill?: RGB;
    boldCols?: number[];
    textColor?: RGB;
    subjectCol?: number;
    subjectKey?: SubjectKey;
    badgeCol?: number;
    badgeText?: string;
    badgeStyle?: { fill: RGB; text: RGB; border: RGB };
    checkCol?: number;
    subjectsRowChips?: SubjectKey[];
  }

  const drawTable = (columns: TableCol[], rows: TableRowData[]) => {
    const padX = 5;
    const padY = 4.8;
    const fontSize = 8;
    const lineH = 10.6;

    const drawHeaderRow = () => {
      let maxH = 1;
      const wrappedCols = columns.map((col) => {
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(8);
        const lines = pdf.splitTextToSize(pdfSafe(col.header), col.width - padX * 2) as string[];
        if (lines.length > maxH) maxH = lines.length;
        return lines;
      });
      const rowH = padY * 2 + maxH * lineH;
      ensureSpace(rowH + 22);

      let cx = MARGIN_X;
      columns.forEach((col, i) => {
        pdf.setFillColor(...(col.headerFill ?? COLOR_FILL_HEADER));
        pdf.setDrawColor(...COLOR_BORDER);
        pdf.setLineWidth(0.5);
        pdf.rect(cx, y, col.width, rowH, 'FD');

        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(...(col.headerText ?? COLOR_BLACK));
        let ly = y + padY + 7.2;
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
        const extraInset = row.checkCol === idx ? 10 : 0;
        const lines = pdf.splitTextToSize(
          pdfSafe(row.cells[idx] ?? ''),
          col.width - padX * 2 - extraInset
        ) as string[];
        if (lines.length > maxLines) maxLines = lines.length;
        return lines;
      });

      const hasTopChips = Boolean(row.subjectsRowChips && row.subjectsRowChips.length > 0);
      const chipExtraH = hasTopChips ? 14 : 0;
      const rowH = Math.max(20, padY * 2 + maxLines * lineH + chipExtraH);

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

        if (row.subjectCol === idx && row.subjectKey) {
          const sc = SUBJECT_PDF_COLORS[row.subjectKey];
          drawPillBadge(cx + padX, y + padY + 8, row.cells[idx] ?? '', sc.fill, sc.text, sc.border);
        } else if (row.badgeCol === idx && row.badgeText && row.badgeStyle) {
          drawPillBadge(
            cx + padX,
            y + padY + 8,
            row.badgeText,
            row.badgeStyle.fill,
            row.badgeStyle.text,
            row.badgeStyle.border
          );
        } else if (idx === 2 && hasTopChips && row.subjectsRowChips) {
          let chipX = cx + padX;
          for (const sk of row.subjectsRowChips) {
            const sc = SUBJECT_PDF_COLORS[sk];
            const cw = drawPillBadge(chipX, y + padY + 7.5, sc.shortLabel, sc.fill, sc.text, sc.border);
            chipX += cw + 3;
          }
          pdf.setFont(fontFamily, row.boldCols?.includes(idx) ? 'bold' : 'normal');
          pdf.setFontSize(fontSize);
          pdf.setTextColor(...(row.textColor ?? COLOR_TEXT));
          let ly = y + padY + 21;
          for (const line of wrappedCells[idx]) {
            pdf.text(line, cx + padX, ly);
            ly += lineH;
          }
        } else {
          if (row.checkCol === idx) {
            drawVectorCheckmark(cx + padX, y + padY + 5, [5, 150, 105]);
          }
          const isBold = row.boldCols?.includes(idx) ?? false;
          pdf.setFont(fontFamily, isBold ? 'bold' : 'normal');
          pdf.setFontSize(fontSize);
          pdf.setTextColor(...(row.textColor ?? COLOR_TEXT));
          const textX = row.checkCol === idx ? cx + padX + 10 : cx + padX;
          let ly = y + padY + 7.2;
          for (const line of wrappedCells[idx]) {
            pdf.text(line, textX, ly);
            ly += lineH;
          }
        }
        cx += col.width;
      });
      y += rowH;
    });

    y += 9;
  };

  // =====================================================================
  // COMPACT TOP SUMMARY CARD
  // =====================================================================
  const trackBadgeW = drawPillBadge(
    MARGIN_X,
    y + 4,
    model.trackBadgeLabel,
    COLOR_BLACK,
    [255, 255, 255],
    COLOR_BLACK
  );
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(
    pdfSafe(`IATX STUDY ROADMAP ENGINE V${model.engineVersion}`),
    MARGIN_X + trackBadgeW + 6,
    y + 3.5
  );

  // Top-right IATX Edge • NSICGP • IISER Counseling stamp
  const hasStamp = Boolean(stampDataUrl);
  const stampSize = 44;
  const stampX = PAGE_W - MARGIN_X - stampSize;
  const stampY = y - 12;
  const headerRightX = hasStamp ? stampX - 8 : PAGE_W - MARGIN_X;

  if (hasStamp && stampDataUrl) {
    try {
      pdf.addImage(stampDataUrl, 'PNG', stampX, stampY, stampSize, stampSize);
    } catch {
      // Ignore stamp draw error gracefully
    }
  }

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(
    pdfSafe(`${formatReadableDate(model.startDate)} - ${formatReadableDate(model.endDate)}`),
    headerRightX,
    y + 3.5,
    { align: 'right' }
  );
  y += 17;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(16.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(pdfSafe(`IAT ${model.seasonLabel} Personalized Study Roadmap`), MARGIN_X, y);

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(8.2);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(pdfSafe(`${model.totalWeeks} Weeks | Ref ${model.referenceId}`), headerRightX, y, {
    align: 'right',
  });
  y += 13;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...COLOR_TEXT);
  pdf.text(pdfSafe(model.trackTitle), MARGIN_X, y);

  if (studentName || studentEmail) {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...COLOR_MUTED);
    const idText = [studentName, studentEmail].filter(Boolean).join(' | ');
    pdf.text(pdfSafe(idText), headerRightX, y, { align: 'right' });
  }
  y += hasStamp ? 9 : 7;

  pdf.setDrawColor(...COLOR_BLACK);
  pdf.setLineWidth(1.2);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 8;

  // 4-Box Top Summary Metrics Card
  const cardGap = 6;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cardH = 44;
  const summaryBoxes = [
    {
      label: 'DAILY TARGET',
      val: `${fmtH(model.weeklySummary.currentDailyHours)} -> ${
        model.weeklySummary.targetDailyCapHours === 11
          ? '11h (Intensive)'
          : `${fmtH(model.weeklySummary.targetDailyCapHours)}/day`
      }`,
      sub: `${model.weeklySummary.activeStudyDaysPerWeek}d/wk (${fmtH(model.weeklySummary.targetWeeklyHours)}/wk)`,
    },
    {
      label: 'CHOSEN FORMAT',
      val: model.weeklySummary.preferredFormatLabel.replace(' (Alternating)', ''),
      sub: `Rest: ${model.weeklySummary.restDayLabel}`,
    },
    {
      label: 'WEAK FOCUS',
      val: model.weeklySummary.weakSubjectsLabels.join(', '),
      sub: 'Reflected directly in table',
    },
    {
      label: 'KEY DATES',
      val: model.keyDatesSummary.slice(0, 2).map((k) => `${k.label}: ${k.dateText}`).join(' | '),
      sub: model.keyDatesSummary[2] ? `${model.keyDatesSummary[2].label}: ${model.keyDatesSummary[2].dateText}` : 'Verify official portals',
    },
  ];

  summaryBoxes.forEach((box, idx) => {
    const bx = MARGIN_X + idx * (cardW + cardGap);
    pdf.setFillColor(...COLOR_FILL_LIGHT);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(bx, y, cardW, cardH, 3, 3, 'FD');

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(pdfSafe(box.label), bx + 6, y + 10);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(...COLOR_BLACK);
    const valLines = pdf.splitTextToSize(pdfSafe(box.val), cardW - 12) as string[];
    pdf.text(valLines.slice(0, 2), bx + 6, y + 20);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(...COLOR_MUTED);
    const subLines = pdf.splitTextToSize(pdfSafe(box.sub), cardW - 12) as string[];
    pdf.text(subLines[0] ?? '', bx + 6, y + 38);
  });
  y += cardH + 9;

  if (model.isCompressed && model.compressionNote) {
    drawCalloutBox('Timeline Notice', model.compressionNote, {
      fill: COLOR_FILL_AMBER,
      border: [245, 158, 11],
      textColor: COLOR_AMBER_TEXT,
    });
  }

  // =====================================================================
  // SECTION 1: VISUAL JOURNEY TIMELINE & DAILY-HOUR RAMP BAR CHART
  // =====================================================================
  drawSectionTitle('1. Preparation Timeline & Weekly Study-Hour Ramp', 145);

  // Native Vector Timeline Graphic (Clean Markers on Rail + Structured Milestone Table Below)
  {
    const boxH = 44;
    ensureSpace(boxH + 75);
    pdf.setFillColor(...COLOR_FILL_LIGHT);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'FD');

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(pdfSafe(`FULL ${model.totalWeeks}-WEEK JOURNEY TIMELINE`), MARGIN_X + 8, y + 11);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(
      pdfSafe(`${formatReadableDate(model.startDate)} -> ${formatReadableDate(model.endDate)}`),
      PAGE_W - MARGIN_X - 8,
      y + 11,
      { align: 'right' }
    );

    const trackX = MARGIN_X + 20;
    const trackW = CONTENT_W - 40;
    const trackY = y + 26;

    pdf.setFillColor(226, 232, 240);
    pdf.roundedRect(trackX, trackY, trackW, 6, 3, 3, 'F');

    // Span Bands (compact letter tags only above band)
    for (const band of model.timelineMilestones.filter((m) => m.kind === 'board' || m.kind === 'mock_phase')) {
      const bx1 = trackX + (band.percentStart / 100) * trackW;
      const bx2 = trackX + ((band.percentEnd ?? band.percentStart) / 100) * trackW;
      const bw = Math.max(12, bx2 - bx1);
      const isBoard = band.kind === 'board';
      const bandFill: RGB = isBoard ? COLOR_FILL_AMBER : [219, 234, 254];
      const bandBorder: RGB = isBoard ? [217, 119, 6] : [37, 99, 235];
      pdf.setFillColor(...bandFill);
      pdf.setDrawColor(...bandBorder);
      pdf.setLineWidth(0.8);
      pdf.roundedRect(bx1, trackY - 2, bw, 10, 2, 2, 'FD');

      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(6.8);
      pdf.setTextColor(...(isBoard ? COLOR_AMBER_TEXT : COLOR_BLUE_TEXT));
      pdf.text(pdfSafe(band.markerKey), bx1 + bw / 2, trackY - 4, { align: 'center' });
    }

    // Milestone Circles (clean numbered badges on the rail — zero colliding captions)
    const pointPins = model.timelineMilestones.filter((m) => m.kind !== 'board' && m.kind !== 'mock_phase');
    pointPins.forEach((pin) => {
      const cx = trackX + (pin.percentStart / 100) * trackW;
      const dotColor: RGB =
        pin.kind === 'iat'
          ? COLOR_BLACK
          : pin.kind === 'jee_adv'
            ? [109, 40, 217]
            : pin.kind === 'jee_main'
              ? [37, 99, 235]
              : [5, 150, 105];
      pdf.setFillColor(...dotColor);
      pdf.setDrawColor(255, 255, 255);
      pdf.setLineWidth(1.2);
      pdf.circle(cx, trackY + 3, 6.2, 'FD');

      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(6.8);
      pdf.setTextColor(255, 255, 255);
      pdf.text(pdfSafe(pin.markerKey), cx, trackY + 5.2, { align: 'center' });
    });

    y += boxH + 5;
  }

  // Milestone Legend Table directly below the Timeline Graphic
  drawTable(
    [
      { header: 'Marker', width: 46 },
      { header: 'Milestone', width: 175 },
      { header: 'Date / Window', width: CONTENT_W - 305 },
      { header: 'Source', width: 84 },
    ],
    model.timelineMilestones.map((m) => {
      const badgeStyle: { fill: RGB; text: RGB; border: RGB } =
        m.kind === 'board'
          ? { fill: COLOR_FILL_AMBER, text: COLOR_AMBER_TEXT, border: [217, 119, 6] }
          : m.kind === 'mock_phase'
            ? { fill: [219, 234, 254], text: COLOR_BLUE_TEXT, border: [37, 99, 235] }
            : m.kind === 'iat'
              ? { fill: COLOR_BLACK, text: [255, 255, 255], border: COLOR_BLACK }
              : m.kind === 'jee_adv'
                ? { fill: [109, 40, 217], text: [255, 255, 255], border: [109, 40, 217] }
                : m.kind === 'jee_main'
                  ? { fill: [37, 99, 235], text: [255, 255, 255], border: [37, 99, 235] }
                  : { fill: [5, 150, 105], text: [255, 255, 255], border: [5, 150, 105] };
      const sourceText =
        m.kind === 'start'
          ? 'Plan Start'
          : m.isCustom
            ? 'Custom'
            : 'Cycle Default';
      return {
        badgeCol: 0,
        badgeText: m.markerKey,
        badgeStyle,
        boldCols: [1],
        cells: [m.markerKey, m.label, m.dateText, sourceText],
      };
    })
  );

  if (model.studyHourRamp.boardPlateauSummary) {
    drawCalloutBox('Board Exam Pacing & Caution', model.studyHourRamp.boardPlateauSummary, {
      fill: COLOR_FILL_AMBER,
      border: [245, 158, 11],
      textColor: COLOR_AMBER_TEXT,
    });
  }

  // Native Vector Ramp Step Bar Chart
  {
    const chartH = 92;
    ensureSpace(chartH + 10);
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, chartH, 3, 3, 'FD');

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(8.2);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(pdfSafe(model.studyHourRamp.headline), MARGIN_X + 8, y + 12);

    if (model.studyHourRamp.hasBoardPlateau) {
      pdf.setFillColor(245, 158, 11);
      pdf.rect(PAGE_W - MARGIN_X - 88, y + 7, 5, 5, 'F');
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(6.5);
      pdf.setTextColor(...COLOR_AMBER_TEXT);
      pdf.text('Board Trim (-1h, held)', PAGE_W - MARGIN_X - 81, y + 11.5);
    }

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(7.4);
    pdf.setTextColor(...COLOR_TEXT);
    const wrappedNote = pdf.splitTextToSize(
      pdfSafe(model.studyHourRamp.suggestionSummary),
      CONTENT_W - 16
    ) as string[];
    pdf.text(wrappedNote.slice(0, 2), MARGIN_X + 8, y + 22);

    const plotX = MARGIN_X + 12;
    const plotW = CONTENT_W - 24;
    const baseLineY = y + chartH - 15;
    const maxBarH = 34;
    const steps = model.studyHourRamp.rampSteps;
    const slotW = plotW / Math.max(1, steps.length);
    const barW = Math.min(18, Math.max(8, slotW - 4));
    const maxHrs = Math.max(10, model.studyHourRamp.targetDailyHours);

    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.5);
    pdf.line(plotX, baseLineY, plotX + plotW, baseLineY);

    steps.forEach((pt, idx) => {
      const cx = plotX + idx * slotW + slotW / 2;
      const bh = Math.max(6, (pt.hoursPerDay / maxHrs) * maxBarH);
      const fill: RGB = pt.isBoardPlateau ? [245, 158, 11] : COLOR_BLACK;
      pdf.setFillColor(...fill);
      pdf.rect(cx - barW / 2, baseLineY - bh, barW, bh, 'F');

      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...COLOR_TEXT);
      pdf.text(pdfSafe(fmtH(pt.hoursPerDay)), cx, baseLineY - bh - 2.5, { align: 'center' });

      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...COLOR_MUTED);
      pdf.text(`W${pt.weekNumber}`, cx, baseLineY + 8, { align: 'center' });
    });

    y += chartH + 9;
  }

  // =====================================================================
  // SECTION 2: SUBJECT HOURS TABLE & PLAN STRATEGY
  // =====================================================================
  drawSectionTitle('2. Subject Weekly Hours & Track Strategy', 110);
  drawCalloutBox('Exact Hour Allocation & Pacing Note', `${model.whyThisPlan}\n${model.practiceStyleNote}`);

  drawTable(
    [
      { header: 'Subject', width: 70 },
      { header: 'Role', width: 68 },
      { header: 'Weekly Target', width: 70 },
      { header: 'Daily Format', width: 84 },
      { header: 'Chapter & Practice Focus', width: CONTENT_W - 292 },
    ],
    model.hourSplits.map((split) => ({
      subjectCol: 0,
      subjectKey: split.subject,
      badgeCol: 1,
      badgeText: split.priorityTag,
      badgeStyle:
        split.priorityTag === 'Weak Priority'
          ? { fill: [255, 241, 242], text: [159, 18, 57], border: [254, 205, 211] }
          : split.priorityTag === 'Maintenance'
            ? { fill: COLOR_FILL_AMBER, text: COLOR_AMBER_TEXT, border: [253, 230, 138] }
            : { fill: COLOR_FILL_HEADER, text: COLOR_TEXT, border: COLOR_BORDER },
      boldCols: [2],
      cells: [
        split.label,
        split.priorityTag,
        `${fmtH(split.targetWeeklyHours)} / ${fmtH(model.weeklySummary.targetWeeklyHours)}`,
        split.dailyFormatHoursLabel,
        split.note,
      ],
    }))
  );

  // =====================================================================
  // SECTION 3: DAILY FORMAT SELECTION
  // =====================================================================
  drawSectionTitle(`3. Daily Study Format (${model.weeklySummary.preferredFormatLabel})`, 90);

  for (const opt of model.formatOptions) {
    drawCalloutBox(
      `${opt.title} (${opt.badge.toUpperCase()})`,
      `${opt.dailySplitExample}\n${opt.bestFor}`,
      opt.isChosen
        ? { fill: [241, 245, 249], border: COLOR_BLACK, textColor: COLOR_BLACK }
        : { fill: [255, 255, 255], border: COLOR_BORDER, textColor: COLOR_TEXT }
    );
  }

  drawCalloutBox(
    'Weekly Rhythm & Missed-Day Rule',
    `${model.weeklySummary.weeklyRhythmNotes.join('\n')}\nMissed-Day Rule: ${model.weeklySummary.missedDayRule}`
  );

  // =====================================================================
  // SECTION 4: WEEKS 1–2 DETAILED DAILY PLAN
  // =====================================================================
  drawSectionTitle('4. Weeks 1-2 Detailed Daily Plan (What to Study This Week)', 140);

  for (const wk of model.demoWeeks) {
    ensureSpace(58);
    pdf.setFillColor(...COLOR_FILL_HEADER);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.5);
    pdf.rect(MARGIN_X, y, CONTENT_W, 27, 'FD');

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(pdfSafe(wk.title), MARGIN_X + 7, y + 11);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(pdfSafe(wk.subtitle), MARGIN_X + 7, y + 21.5);
    y += 27;

    drawTable(
      [
        { header: 'Day', width: 62 },
        { header: 'Hours', width: 54 },
        { header: 'Subjects & Scheduled Chapters', width: CONTENT_W - 256 },
        { header: 'Daily Checkpoint', width: 140 },
      ],
      wk.days.map((day) => ({
        boldCols: [0, 1],
        fill: day.isRest ? COLOR_FILL_AMBER : [255, 255, 255],
        textColor: day.isRest ? COLOR_AMBER_TEXT : COLOR_TEXT,
        subjectsRowChips: day.subjectsInvolved,
        checkCol: 3,
        cells: [day.dayName, day.hoursLabel, day.planText, day.doneWhenText],
      }))
    );
  }

  // =====================================================================
  // SECTION 5: FULL-DURATION WEEKS 3–N CHAPTER PROGRESSION
  // =====================================================================
  if (model.weeklyChapterPlan.length > 0) {
    drawSectionTitle(`5. Full-Duration Chapter Progression (Weeks 3-${model.totalWeeks})`, 100);

    const wWeek = 64;
    const wTarget = 46;
    const wCheck = 82;
    const subColW = (CONTENT_W - wWeek - wTarget - wCheck) / 4;

    drawTable(
      [
        { header: 'Week', width: wWeek },
        { header: 'Target', width: wTarget },
        {
          header: 'Physics',
          width: subColW,
          headerFill: SUBJECT_PDF_COLORS.physics.fill,
          headerText: SUBJECT_PDF_COLORS.physics.text,
        },
        {
          header: 'Chemistry',
          width: subColW,
          headerFill: SUBJECT_PDF_COLORS.chemistry.fill,
          headerText: SUBJECT_PDF_COLORS.chemistry.text,
        },
        {
          header: 'Maths',
          width: subColW,
          headerFill: SUBJECT_PDF_COLORS.maths.fill,
          headerText: SUBJECT_PDF_COLORS.maths.text,
        },
        {
          header: 'Biology',
          width: subColW,
          headerFill: SUBJECT_PDF_COLORS.biology.fill,
          headerText: SUBJECT_PDF_COLORS.biology.text,
        },
        { header: 'Milestone', width: wCheck },
      ],
      model.weeklyChapterPlan.map((row) => ({
        boldCols: [0, 1],
        fill: row.isBoardPlateau
          ? COLOR_FILL_AMBER
          : row.isMockSprint
            ? [239, 246, 255]
            : [255, 255, 255],
        textColor: row.isBoardPlateau ? COLOR_AMBER_TEXT : COLOR_TEXT,
        cells: [
          `Wk ${row.weekNumber}\n${row.dateRangeLabel}\n${row.phaseLabel}`,
          `${row.dailyHoursLabel}\n${fmtH(row.weeklyHoursTotal)}/wk`,
          row.physicsChapter,
          row.chemistryChapter,
          row.mathsChapter,
          row.biologyChapter,
          row.weeklyTargetCheck,
        ],
      }))
    );
  }

  // =====================================================================
  // SECTION 6: SYLLABUS STRATEGY & EXAM OVERLAP
  // =====================================================================
  drawSectionTitle('6. Subject Syllabus Scope & Exam Overlap', 100);

  for (const card of model.subjectCards) {
    const sc = SUBJECT_PDF_COLORS[card.subject];
    const entries: {
      badge?: { text: string; fill: RGB; textCol: RGB; border: RGB };
      text: string;
      color: RGB;
    }[] = [
      {
        badge: { text: 'CORE SHARED', fill: COLOR_FILL_HEADER, textCol: COLOR_BLACK, border: COLOR_BORDER },
        text: card.studyOnce.join(' | '),
        color: COLOR_TEXT,
      },
    ];
    if (card.extras.length > 0) {
      entries.push({
        badge: { text: 'TRACK DEPTH', fill: [239, 246, 255], textCol: COLOR_BLUE_TEXT, border: [191, 219, 254] },
        text: card.extras.join(' | '),
        color: COLOR_BLUE_TEXT,
      });
    }
    if (card.notAsked.length > 0) {
      entries.push({
        badge: { text: 'NOT IN IAT', fill: [254, 242, 242], textCol: COLOR_RED_TEXT, border: [254, 202, 202] },
        text: card.notAsked.join(' | '),
        color: COLOR_RED_TEXT,
      });
    }

    const lineH = 11;
    const padX = 9;
    const wrappedEntries = entries.map((e) => {
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(8);
      return {
        ...e,
        lines: pdf.splitTextToSize(pdfSafe(e.text), CONTENT_W - padX * 2 - 68) as string[],
      };
    });

    const headerH = 20;
    const bodyH =
      wrappedEntries.reduce((acc, e) => acc + Math.max(14, e.lines.length * lineH + 4), 0) +
      (card.foundationNote ? 16 : 0) +
      10;
    const totalBoxH = headerH + bodyH;

    ensureSpace(totalBoxH + 8);

    // Card frame
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...sc.border);
    pdf.setLineWidth(0.7);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, totalBoxH, 3, 3, 'FD');

    // Color header strip
    pdf.setFillColor(...sc.fill);
    pdf.rect(MARGIN_X, y, CONTENT_W, headerH, 'F');
    pdf.setDrawColor(...sc.border);
    pdf.line(MARGIN_X, y + headerH, MARGIN_X + CONTENT_W, y + headerH);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...sc.text);
    pdf.text(pdfSafe(card.label.toUpperCase()), MARGIN_X + padX, y + 13.5);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(...COLOR_TEXT);
    pdf.text(pdfSafe(card.hoursText), PAGE_W - MARGIN_X - padX, y + 13.5, { align: 'right' });

    let cy = y + headerH + 12;
    for (const ent of wrappedEntries) {
      if (ent.badge) {
        drawPillBadge(
          MARGIN_X + padX,
          cy,
          ent.badge.text,
          ent.badge.fill,
          ent.badge.textCol,
          ent.badge.border
        );
      }
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...ent.color);
      let lineY = cy;
      for (const l of ent.lines) {
        pdf.text(l, MARGIN_X + padX + 66, lineY);
        lineY += lineH;
      }
      cy += Math.max(14, ent.lines.length * lineH + 4);
    }

    if (card.foundationNote) {
      pdf.setFont(fontFamily, 'italic');
      pdf.setFontSize(7.8);
      pdf.setTextColor(...COLOR_MUTED);
      pdf.text(pdfSafe(`Bridge Note: ${card.foundationNote}`), MARGIN_X + padX, cy + 2);
    }

    y += totalBoxH + 7;
  }

  // =====================================================================
  // SECTION 7: CHECKPOINTS & OFFICIAL AUTHORITIES
  // =====================================================================
  drawSectionTitle('7. Mid-Journey Checkpoints & Official Portals', 85);

  for (const cp of model.checkpoints) {
    drawCalloutBox(`Checkpoint: ${cp.dateText}`, cp.adviceText);
  }

  const portalsLine = [
    ...model.syllabusStatusNotes,
    `Official Portals: ${model.officialLinks.map((l) => `${l.label} (${l.url.replace(/^https?:\/\//, '')})`).join(' | ')}`,
  ].join('\n');
  drawCalloutBox('Syllabus Status & Official Verification Links', portalsLine);

  // =====================================================================
  // SECTION 8: MANDATORY DISCLAIMER & STUDENT RESPONSIBILITY NOTICE
  // DEDICATED CALM FINAL PAGE WITH VERBATIM FROZEN COPY
  // =====================================================================
  pdf.addPage();
  y = TOP_Y;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...COLOR_MUTED);
  pdf.text(pdfSafe('8. MANDATORY DISCLAIMER & STUDENT RESPONSIBILITY NOTICE'), MARGIN_X, y);
  y += 6;
  pdf.setDrawColor(...COLOR_BORDER);
  pdf.setLineWidth(0.7);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 18;

  {
    const padX = 14;
    const padY = 12;
    const titleStr = pdfSafe(
      'HEURISTIC SUGGESTIONS ONLY | NO GUARANTEE | OUTCOME IS STRICTLY STUDENT RESPONSIBILITY'
    );
    const bodyStr = pdfSafe(model.disclaimer);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(8.8);
    const titleLines = pdf.splitTextToSize(titleStr, CONTENT_W - padX * 2) as string[];

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(9.8);
    const bodyLines = pdf.splitTextToSize(bodyStr, CONTENT_W - padX * 2) as string[];

    const titleLineH = 12.5;
    const bodyLineH = 14.5;
    const boxH = padY * 2 + titleLines.length * titleLineH + 8 + bodyLines.length * bodyLineH;

    pdf.setFillColor(...COLOR_FILL_LIGHT);
    pdf.setDrawColor(...COLOR_BORDER);
    pdf.setLineWidth(0.8);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 4, 4, 'FD');

    let cy = y + padY + 9;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...COLOR_TEXT);
    for (const line of titleLines) {
      pdf.text(line, MARGIN_X + padX, cy);
      cy += titleLineH;
    }

    cy += 5;
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(9.8);
    pdf.setTextColor(...COLOR_TEXT);
    for (const line of bodyLines) {
      pdf.text(line, MARGIN_X + padX, cy);
      cy += bodyLineH;
    }
  }

  // Page numbers footer across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(
      pdfSafe(`IAT ${model.seasonLabel} Personalized Study Roadmap | Ref ${model.referenceId} | ${model.contentVersionLabel}`),
      MARGIN_X,
      FOOTER_Y
    );
    pdf.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y, { align: 'right' });
  }

  const safeRef = model.referenceId.replace(/[^A-Za-z0-9_-]/g, '_');
  const filename = `IAT-${model.seasonLabel}-Roadmap-${safeRef}.pdf`;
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
