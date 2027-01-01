import type { jsPDF as JsPdfType } from 'jspdf';
import type {
  AltPathGuidanceModel,
  AltPathInterest,
  AltPathNoticeBox,
} from './alternatePathsContent';
import {
  loadArimoFontFamily,
  loadSquareBrandDataUrl,
} from './reportGenerator';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 499.28 pt
const TOP_FIRST_PAGE = 34;
const TOP_CONT_PAGE = 54;
const MAX_Y = PAGE_H - 48;
const FOOTER_Y = PAGE_H - 22;

const COLOR_BLACK: [number, number, number] = [0, 0, 0];
const COLOR_DARK: [number, number, number] = [38, 38, 38];
const COLOR_GREEN: [number, number, number] = [22, 163, 74]; // #16A34A
const COLOR_GREY_ITALIC: [number, number, number] = [140, 140, 140];

/**
 * Generates an evergreen A4 PDF for "Alternate Career Paths: Backup Guidance"
 * reusing the existing website jsPDF engine, Arimo font loader, and Anand IISER
 * brand photo helper from reportGenerator.ts.
 * Does NOT include any round badge or seal.
 */
export async function buildAltPathsPdf(
  model: AltPathGuidanceModel,
  selectedInterest: AltPathInterest | null
): Promise<{ pdf: JsPdfType; filename: string }> {
  const [{ jsPDF }, brandSquareDataUrl] = await Promise.all([
    import('jspdf'),
    loadSquareBrandDataUrl(),
  ]);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const fontFamily = await loadArimoFontFamily(pdf);

  let y = TOP_FIRST_PAGE;

  const drawContinuationHeader = () => {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(80, 80, 80);
    pdf.text(model.title, MARGIN_X, 30);
    pdf.text(model.brandTopRight, PAGE_W - MARGIN_X, 30, { align: 'right' });
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.5);
    pdf.line(MARGIN_X, 37, PAGE_W - MARGIN_X, 37);
  };

  const addNewPage = () => {
    pdf.addPage();
    drawContinuationHeader();
    y = TOP_CONT_PAGE;
  };

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > MAX_Y) {
      addNewPage();
    }
  };

  const drawSectionHeading = (num: string, title: string, minFollowingSpace = 58) => {
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(13.5);
    const full = `${num}. ${title}`;
    const lines = pdf.splitTextToSize(full, CONTENT_W) as string[];
    ensureSpace(lines.length * 17 + minFollowingSpace);

    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(lines, MARGIN_X, y);
    y += lines.length * 17 - 10;
    pdf.setDrawColor(45, 45, 45);
    pdf.setLineWidth(0.75);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 13;
  };

  const drawNoticeBox = (notice: AltPathNoticeBox, compact = false) => {
    const padX = 10;
    const padY = compact ? 7 : 8;
    const fontSize = compact ? 9.8 : 10;
    const lineH = compact ? 13.5 : 14;
    const innerW = CONTENT_W - padX * 2;
    const prefix = `${notice.label}: `;
    const fullText = `${prefix}${notice.text}`;

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    const wrapped = pdf.splitTextToSize(fullText, innerW - 6) as string[];
    const boxH = padY * 2 + wrapped.length * lineH;

    ensureSpace(boxH + 7);

    const isImportant = notice.label === 'Important';
    pdf.setFillColor(isImportant ? 243 : 249, isImportant ? 244 : 250, isImportant ? 246 : 251);
    pdf.setDrawColor(isImportant ? 35 : 125, isImportant ? 35 : 125, isImportant ? 35 : 125);
    pdf.setLineWidth(isImportant ? 0.95 : 0.6);
    pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

    if (isImportant) {
      pdf.setFillColor(15, 23, 30);
      pdf.rect(MARGIN_X, y, 3, boxH, 'F');
    }

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...COLOR_BLACK);
    const firstLine = wrapped[0] ?? '';
    if (firstLine.startsWith(prefix)) {
      const rest = firstLine.slice(prefix.length);
      pdf.text(prefix, MARGIN_X + padX, y + padY + fontSize - 1);
      const prefixW = pdf.getTextWidth(prefix);
      pdf.setFont(fontFamily, 'normal');
      pdf.text(rest, MARGIN_X + padX + prefixW, y + padY + fontSize - 1);
    } else {
      pdf.setFont(fontFamily, 'normal');
      pdf.text(firstLine, MARGIN_X + padX, y + padY + fontSize - 1);
    }

    pdf.setFont(fontFamily, 'normal');
    for (let i = 1; i < wrapped.length; i++) {
      pdf.text(wrapped[i], MARGIN_X + padX, y + padY + fontSize - 1 + i * lineH);
    }

    y += boxH + 7;
  };

  const drawVerifyLine = (text: string) => {
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10);
    const lines = pdf.splitTextToSize(text, CONTENT_W) as string[];
    ensureSpace(lines.length * 14 + 8);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(lines, MARGIN_X, y);
    y += lines.length * 14 + 4;
  };

  // ======================== PAGE 1 HEADER (NO SEAL / BADGE) ========================
  const imgSize = 38;
  const headerTopY = y;
  if (brandSquareDataUrl) {
    try {
      pdf.addImage(brandSquareDataUrl, 'PNG', MARGIN_X, headerTopY, imgSize, imgSize);
    } catch {
      pdf.setDrawColor(160, 160, 160);
      pdf.rect(MARGIN_X, headerTopY, imgSize, imgSize, 'S');
    }
  } else {
    pdf.setDrawColor(160, 160, 160);
    pdf.rect(MARGIN_X, headerTopY, imgSize, imgSize, 'S');
  }

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(model.brandTopRight, PAGE_W - MARGIN_X, headerTopY + 16, { align: 'right' });

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(59, 56, 56);
  pdf.text(model.brandSubLabel, PAGE_W - MARGIN_X, headerTopY + 28, { align: 'right' });

  y = headerTopY + imgSize + 9;
  pdf.setDrawColor(215, 219, 224);
  pdf.setLineWidth(0.6);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 20;

  // Centered Wordmark
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(...COLOR_BLACK);
  const wordmarkMain = `${model.brandWordmarkMain} `;
  const mainW = pdf.getTextWidth(wordmarkMain);
  pdf.setFont(fontFamily, 'italic');
  const suffixW = pdf.getTextWidth(model.brandWordmarkSuffix);
  const wmStartX = PAGE_W / 2 - (mainW + suffixW) / 2;

  pdf.setFont(fontFamily, 'bold');
  pdf.text(wordmarkMain, wmStartX, y);
  pdf.setFont(fontFamily, 'italic');
  pdf.setTextColor(...COLOR_GREY_ITALIC);
  pdf.text(model.brandWordmarkSuffix, wmStartX + mainW, y);
  y += 13;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(8.2);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(model.brandFullName, PAGE_W / 2, y, { align: 'center' });
  y += 20;

  // Main Title & Subtitle
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(...COLOR_BLACK);
  const titleLines = pdf.splitTextToSize(model.title, CONTENT_W) as string[];
  pdf.text(titleLines, PAGE_W / 2, y, { align: 'center' });
  y += titleLines.length * 20 - 3;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...COLOR_DARK);
  const subLines = pdf.splitTextToSize(model.subtitle, CONTENT_W) as string[];
  pdf.text(subLines, PAGE_W / 2, y, { align: 'center' });
  y += subLines.length * 14 + 8;

  // "Your selections" Box + Generated on <date>
  const summaryPad = 10;
  const rowH = 14;
  const metaLine = `Generated on ${model.generatedDateLabel}`;
  const summaryH = summaryPad * 2 + 15 + model.selectionSummaryLines.length * rowH + 14;

  pdf.setFillColor(248, 249, 250);
  pdf.setDrawColor(135, 135, 135);
  pdf.setLineWidth(0.7);
  pdf.rect(MARGIN_X, y, CONTENT_W, summaryH, 'FD');

  let sy = y + summaryPad + 9;
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('Your selections', MARGIN_X + summaryPad, sy);
  sy += 14;

  for (const row of model.selectionSummaryLines) {
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_BLACK);
    const labelText = `${row.label}: `;
    pdf.text(labelText, MARGIN_X + summaryPad, sy);
    const lw = pdf.getTextWidth(labelText);
    pdf.setFont(fontFamily, 'normal');
    pdf.text(row.value, MARGIN_X + summaryPad + lw, sy);
    sy += rowH;
  }

  sy += 2;
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(75, 75, 75);
  pdf.text(metaLine, MARGIN_X + summaryPad, sy);

  y += summaryH + 10;

  // Top notice box
  drawNoticeBox(model.topNotice);
  y += 6;

  // ======================== SECTION 1: HOW TO USE THIS GUIDE ========================
  drawSectionHeading('1', model.section1.heading);
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_BLACK);
  for (const para of model.section1.paragraphs) {
    const lines = pdf.splitTextToSize(para, CONTENT_W) as string[];
    ensureSpace(lines.length * 14 + 5);
    pdf.text(lines, MARGIN_X, y);
    y += lines.length * 14 + 5;
  }
  drawNoticeBox({ label: 'Note', text: model.section1.nameChangeNote }, true);
  y += 6;

  // ======================== SECTION 2: WHERE YOU ARE NOW ========================
  drawSectionHeading('2', model.section2.heading);
  if (model.section2.intro) {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_DARK);
    const introLines = pdf.splitTextToSize(model.section2.intro, CONTENT_W) as string[];
    ensureSpace(introLines.length * 14 + 5);
    pdf.text(introLines, MARGIN_X, y);
    y += introLines.length * 14 + 5;
  }
  for (const block of model.section2.blocks) {
    const padX = 10;
    const padY = 8;
    const innerW = CONTENT_W - padX * 2;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10.2);
    const hLines = pdf.splitTextToSize(block.heading, innerW) as string[];
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    const bLines = pdf.splitTextToSize(block.body, innerW) as string[];
    const boxH = padY * 2 + hLines.length * 14 + bLines.length * 14 + 2;
    ensureSpace(boxH + 7);

    pdf.setFillColor(249, 250, 251);
    pdf.setDrawColor(145, 155, 165);
    pdf.setLineWidth(0.65);
    pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');
    pdf.setFillColor(...COLOR_GREEN);
    pdf.rect(MARGIN_X, y, 3, boxH, 'F');

    let by = y + padY + 9;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10.2);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(hLines, MARGIN_X + padX, by);
    by += hLines.length * 14 + 2;

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_DARK);
    pdf.text(bLines, MARGIN_X + padX, by);
    y += boxH + 7;
  }
  y += 6;

  // ======================== SECTION 3: MAIN PATHS TO CONSIDER ========================
  drawSectionHeading('3', model.section3.heading);
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_DARK);
  const s3Intro = pdf.splitTextToSize(model.section3.intro, CONTENT_W) as string[];
  ensureSpace(s3Intro.length * 14 + 6);
  pdf.text(s3Intro, MARGIN_X, y);
  y += s3Intro.length * 14 + 6;

  const isFocusInterest =
    selectedInterest === 'research_science' || selectedInterest === 'engineering_tech';

  for (const path of model.section3.paths) {
    const matchesInterest =
      isFocusInterest && path.interests.includes(selectedInterest);

    const padX = 10;
    const padY = 8;
    const innerW = CONTENT_W - padX * 2;
    const fontSize = 9.8;
    const lineH = 13.2;

    const fields: { label: string; value: string }[] = [
      { label: 'What it is: ', value: path.whatItIs },
      { label: 'Who it may suit: ', value: path.whoItSuits },
      { label: 'Things to check: ', value: path.thingsToCheck },
      { label: 'Pros: ', value: path.pros },
      { label: 'Cons: ', value: path.cons },
    ];

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10.5);
    const titleLines = pdf.splitTextToSize(`${path.number}. ${path.title}`, innerW) as string[];

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    const wrappedFields = fields.map((f) => {
      const full = `${f.label}${f.value}`;
      return {
        label: f.label,
        lines: pdf.splitTextToSize(full, innerW - 4) as string[],
      };
    });

    const tagH = matchesInterest ? 13 : 0;
    const totalContentH =
      titleLines.length * 14 +
      tagH +
      wrappedFields.reduce((acc, f) => acc + f.lines.length * lineH + 2, 0) +
      13;
    const cardH = padY * 2 + totalContentH;

    // Never split a path card across pages
    ensureSpace(cardH + 8);

    pdf.setFillColor(matchesInterest ? 243 : 250, matchesInterest ? 249 : 250, matchesInterest ? 245 : 251);
    pdf.setDrawColor(matchesInterest ? 35 : 155, matchesInterest ? 90 : 163, matchesInterest ? 55 : 175);
    pdf.setLineWidth(matchesInterest ? 0.9 : 0.6);
    pdf.rect(MARGIN_X, y, CONTENT_W, cardH, 'FD');

    if (matchesInterest) {
      pdf.setFillColor(...COLOR_GREEN);
      pdf.rect(MARGIN_X, y, 3, cardH, 'F');
    }

    let cy = y + padY + 9.5;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(titleLines, MARGIN_X + padX, cy);
    cy += titleLines.length * 14;

    if (matchesInterest) {
      pdf.setFont(fontFamily, 'italic');
      pdf.setFontSize(8.8);
      pdf.setTextColor(21, 128, 61);
      pdf.text('Matches your selected interest', MARGIN_X + padX, cy);
      cy += 13;
    }

    for (const f of wrappedFields) {
      const firstLine = f.lines[0] ?? '';
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...COLOR_BLACK);
      if (firstLine.startsWith(f.label)) {
        pdf.text(f.label, MARGIN_X + padX, cy);
        const lw = pdf.getTextWidth(f.label);
        pdf.setFont(fontFamily, 'normal');
        pdf.setTextColor(...COLOR_DARK);
        pdf.text(firstLine.slice(f.label.length), MARGIN_X + padX + lw, cy);
      } else {
        pdf.setFont(fontFamily, 'normal');
        pdf.setTextColor(...COLOR_DARK);
        pdf.text(firstLine, MARGIN_X + padX, cy);
      }
      cy += lineH;

      pdf.setFont(fontFamily, 'normal');
      pdf.setTextColor(...COLOR_DARK);
      for (let i = 1; i < f.lines.length; i++) {
        pdf.text(f.lines[i], MARGIN_X + padX, cy);
        cy += lineH;
      }
      cy += 2;
    }

    pdf.setFont(fontFamily, 'italic');
    pdf.setFontSize(9.2);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(path.closingNote, MARGIN_X + padX, cy + 1);

    y += cardH + 7;
  }

  drawVerifyLine(model.section3.verifyLine);
  y += 6;

  // ======================== SECTION 4: LONG-TERM ROUTES ========================
  drawSectionHeading('4', model.section4.heading);
  for (const item of model.section4.bullets) {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    const lines = pdf.splitTextToSize(item, CONTENT_W - 14) as string[];
    ensureSpace(lines.length * 14 + 4);
    pdf.setFont(fontFamily, 'bold');
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text('•', MARGIN_X + 3, y);
    pdf.setFont(fontFamily, 'normal');
    pdf.text(lines, MARGIN_X + 14, y);
    y += lines.length * 14 + 4;
  }
  drawNoticeBox({ label: 'Note', text: model.section4.changeNote }, true);
  drawVerifyLine(model.section4.verifyLine);
  y += 6;

  // ======================== SECTION 5: LOW-COST & FUNDING ========================
  drawSectionHeading('5', model.section5.heading);
  for (const item of model.section5.bullets) {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    const lines = pdf.splitTextToSize(item, CONTENT_W - 14) as string[];
    ensureSpace(lines.length * 14 + 4);
    pdf.setFont(fontFamily, 'bold');
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text('•', MARGIN_X + 3, y);
    pdf.setFont(fontFamily, 'normal');
    pdf.text(lines, MARGIN_X + 14, y);
    y += lines.length * 14 + 4;
  }
  drawNoticeBox({ label: 'Note', text: model.section5.portalAdvice }, true);
  drawVerifyLine(model.section5.verifyLine);
  y += 6;

  // ======================== SECTION 6: BLANK PLAN A / B / C TABLE ========================
  const labelColW = 109;
  const planColW = (CONTENT_W - labelColW) / 3;
  const headerRowH = 22;
  const dataRowH = 44;
  const fullTableH = headerRowH + model.section6.criteriaRows.length * dataRowH;

  // Keep heading + intro + full printable worksheet table cleanly together
  ensureSpace(64 + fullTableH);
  drawSectionHeading('6', model.section6.heading, 42);

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_DARK);
  const compLines = pdf.splitTextToSize(model.section6.compareSentence, CONTENT_W) as string[];
  pdf.text(compLines, MARGIN_X, y);
  y += compLines.length * 14 + 8;

  // Table header row
  pdf.setFillColor(235, 238, 242);
  pdf.setDrawColor(40, 40, 40);
  pdf.setLineWidth(0.75);
  pdf.rect(MARGIN_X, y, labelColW, headerRowH, 'FD');
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('Criteria', MARGIN_X + 6, y + 14);

  model.section6.columns.forEach((col, i) => {
    const cx = MARGIN_X + labelColW + i * planColW;
    pdf.setFillColor(235, 238, 242);
    pdf.rect(cx, y, planColW, headerRowH, 'FD');
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(col, cx + planColW / 2, y + 14, { align: 'center' });
  });
  y += headerRowH;

  // Empty write-in rows
  for (const criteria of model.section6.criteriaRows) {
    pdf.setFillColor(250, 250, 251);
    pdf.setDrawColor(65, 65, 65);
    pdf.setLineWidth(0.6);
    pdf.rect(MARGIN_X, y, labelColW, dataRowH, 'FD');
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9.8);
    pdf.setTextColor(...COLOR_BLACK);
    const cLines = pdf.splitTextToSize(criteria, labelColW - 10) as string[];
    pdf.text(cLines, MARGIN_X + 6, y + 17);

    for (let i = 0; i < 3; i++) {
      const cx = MARGIN_X + labelColW + i * planColW;
      pdf.setFillColor(255, 255, 255);
      pdf.rect(cx, y, planColW, dataRowH, 'FD');
    }
    y += dataRowH;
  }
  y += 8;
  drawVerifyLine(model.section6.verifyLine);
  y += 6;

  // ======================== SECTION 7: IMPORTANT NOTICES ========================
  drawSectionHeading('7', model.section7.heading);
  for (const notice of model.section7.notices) {
    drawNoticeBox(notice, true);
  }
  y += 6;

  // ======================== SECTION 8: OFFICIAL LINKS ========================
  drawSectionHeading('8', model.section8.heading);
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_DARK);
  const liLines = pdf.splitTextToSize(model.section8.linksIntro, CONTENT_W) as string[];
  ensureSpace(liLines.length * 14 + 6);
  pdf.text(liLines, MARGIN_X, y);
  y += liLines.length * 14 + 4;

  for (const link of model.section8.officialLinks) {
    ensureSpace(18);
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_BLACK);
    const lbl = `${link.label}: `;
    pdf.text(lbl, MARGIN_X + 6, y);
    const lw = pdf.getTextWidth(lbl);
    pdf.setTextColor(29, 78, 216);
    pdf.textWithLink(link.url, MARGIN_X + 6 + lw, y, { url: link.url });
    pdf.setDrawColor(29, 78, 216);
    pdf.setLineWidth(0.5);
    pdf.line(MARGIN_X + 6 + lw, y + 1.5, MARGIN_X + 6 + lw + pdf.getTextWidth(link.url), y + 1.5);
    y += 16;
  }
  y += 3;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_DARK);
  const opLines = pdf.splitTextToSize(model.section8.otherPortalsGuidance, CONTENT_W) as string[];
  ensureSpace(opLines.length * 14 + 8);
  pdf.text(opLines, MARGIN_X, y);
  y += opLines.length * 14 + 8;

  ensureSpace(22 + model.section8.doubleCheckSteps.length * 15);
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('How to double-check:', MARGIN_X, y);
  y += 14;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10);
  for (let i = 0; i < model.section8.doubleCheckSteps.length; i++) {
    const sLines = pdf.splitTextToSize(
      `${i + 1}) ${model.section8.doubleCheckSteps[i]}`,
      CONTENT_W - 10
    ) as string[];
    ensureSpace(sLines.length * 14 + 3);
    pdf.text(sLines, MARGIN_X + 8, y);
    y += sLines.length * 14 + 2;
  }
  y += 10;

  // ======================== SECTION 9: BOXED DISCLAIMER ========================
  const dPad = 11;
  const dInnerW = CONTENT_W - dPad * 2;
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(9.8);
  const dBlocks = model.disclaimer.paragraphs.map(
    (p) => pdf.splitTextToSize(p, dInnerW) as string[]
  );
  const pLines = pdf.splitTextToSize(model.disclaimer.privacyLine, dInnerW) as string[];
  const dTotalH =
    dPad * 2 +
    16 +
    dBlocks.reduce((acc, lines) => acc + lines.length * 13.5 + 5, 0) +
    pLines.length * 13.5 +
    4;

  ensureSpace(dTotalH + 6);
  pdf.setFillColor(246, 246, 246);
  pdf.setDrawColor(25, 25, 25);
  pdf.setLineWidth(1);
  pdf.rect(MARGIN_X, y, CONTENT_W, dTotalH, 'FD');

  let dy = y + dPad + 10;
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(`9. ${model.disclaimer.heading.toUpperCase()}`, MARGIN_X + dPad, dy);
  dy += 16;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(9.8);
  pdf.setTextColor(30, 30, 30);
  for (const lines of dBlocks) {
    pdf.text(lines, MARGIN_X + dPad, dy);
    dy += lines.length * 13.5 + 5;
  }

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9.8);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(pLines, MARGIN_X + dPad, dy);

  // ======================== PAGE FOOTERS ========================
  const pageCount = pdf.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(210, 210, 210);
    pdf.setLineWidth(0.5);
    pdf.line(MARGIN_X, FOOTER_Y - 10, PAGE_W - MARGIN_X, FOOTER_Y - 10);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8.2);
    pdf.setTextColor(95, 95, 95);
    pdf.text(`NSICGP / ${model.brandTopRight}  ·  ${model.title}`, MARGIN_X, FOOTER_Y);
    pdf.text(`Page ${p} of ${pageCount}`, PAGE_W - MARGIN_X, FOOTER_Y, {
      align: 'right',
    });
  }

  return { pdf, filename: model.filename };
}

export async function downloadAltPathsPdf(
  model: AltPathGuidanceModel,
  selectedInterest: AltPathInterest | null
): Promise<void> {
  const { pdf, filename } = await buildAltPathsPdf(model, selectedInterest);
  pdf.save(filename);
}
