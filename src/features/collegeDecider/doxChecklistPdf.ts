import type { jsPDF as JsPdfType } from 'jspdf';
import type {
  DoxChecklistModel,
  DoxHeadingSegment,
  DoxNoticeBox,
} from './doxChecklistContent';
import {
  loadArimoFontFamily,
  loadSquareBrandDataUrl,
  loadVerifiedStampDataUrl,
} from './reportGenerator';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 48;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 499.28 pt
const TOP_FIRST_PAGE = 32;
const TOP_CONT_PAGE = 56;
const MAX_Y = PAGE_H - 48;
const FOOTER_Y = PAGE_H - 22;

const COLOR_BLACK: [number, number, number] = [0, 0, 0];
const COLOR_DARK_TEXT: [number, number, number] = [38, 38, 38];
const COLOR_HEADING_DEFAULT: [number, number, number] = [45, 45, 45];
const COLOR_GREEN: [number, number, number] = [22, 163, 74]; // #16A34A (NSICGP Doc GUIDE1 accent)
const COLOR_RED: [number, number, number] = [185, 28, 28]; // #B91C1C (NOT Required / BEST of LUCK accent)
const COLOR_YELLOW_BG: [number, number, number] = [254, 240, 138]; // #FEF08A (NSICGP Doc GUIDE1 NB highlight)
const COLOR_YELLOW_BORDER: [number, number, number] = [161, 98, 7]; // #A16207
const COLOR_GREY_ITALIC: [number, number, number] = [148, 148, 148];

/**
 * Generates an A4 PDF inspired by NSICGP Doc GUIDE1 (two-tone headings,
 * clean numbered/bullet lists with NO checkboxes, yellow NB highlight callouts,
 * framed IMPORTANT/NOTE notice boxes, top-right verified stamp seal, and
 * step-by-step physical verification), reusing the existing jsPDF dependency,
 * Arimo font loader, brand-photo loader, and verified-stamp loader from reportGenerator.ts.
 */
export async function buildDoxChecklistPdf(
  model: DoxChecklistModel
): Promise<{ pdf: JsPdfType; filename: string }> {
  const [{ jsPDF }, brandSquareDataUrl, verifiedStampDataUrl] = await Promise.all([
    import('jspdf'),
    loadSquareBrandDataUrl(),
    model.includeVerifiedStamp ? loadVerifiedStampDataUrl() : Promise.resolve(null),
  ]);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const fontFamily = await loadArimoFontFamily(pdf);

  let y = TOP_FIRST_PAGE;

  const drawContinuationHeader = () => {
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(80, 80, 80);
    pdf.text(`${model.title}  ·  ${model.cycleLabel}`, MARGIN_X, 30);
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

  const getSegmentColor = (accent: DoxHeadingSegment['accent']): [number, number, number] => {
    if (accent === 'green') return COLOR_GREEN;
    if (accent === 'red') return COLOR_RED;
    return COLOR_HEADING_DEFAULT;
  };

  /**
   * Draws a multi-color inline section heading (e.g. "Keep Ready Before [Green]Counselling Registration")
   * with graceful word-wrapping across lines so long headings never clip at the right margin.
   */
  const drawSegmentedHeading = (segments: DoxHeadingSegment[]) => {
    const fontSize = 14;
    const lineH = 18;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(fontSize);

    // Flatten into word tokens preserving color
    const tokens: { text: string; color: [number, number, number] }[] = [];
    for (const seg of segments) {
      const color = getSegmentColor(seg.accent);
      const parts = seg.text.match(/\S+|\s+/g) ?? [];
      for (const part of parts) {
        tokens.push({ text: part, color });
      }
    }

    const lines: { text: string; color: [number, number, number]; width: number }[][] = [[]];
    let currentW = 0;

    for (const tok of tokens) {
      const w = pdf.getTextWidth(tok.text);
      const isSpace = /^\s+$/.test(tok.text);
      if (isSpace && currentW === 0) continue;
      if (!isSpace && currentW + w > CONTENT_W && currentW > 0) {
        lines.push([]);
        currentW = 0;
      }
      lines[lines.length - 1].push({ text: tok.text, color: tok.color, width: w });
      currentW += w;
    }

    // Keep heading attached to at least ~58pt of following content
    ensureSpace(lines.length * lineH + 62);

    for (const line of lines) {
      let cx = MARGIN_X;
      for (const run of line) {
        pdf.setTextColor(...run.color);
        pdf.text(run.text, cx, y);
        cx += run.width;
      }
      y += lineH;
    }

    y -= 10;
    pdf.setDrawColor(210, 214, 220);
    pdf.setLineWidth(0.6);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 13;
  };

  const drawNoticeBox = (notice: DoxNoticeBox, compact = false) => {
    const padX = 10;
    const padY = compact ? 7 : 8;
    const fontSize = compact ? 9.5 : 10;
    const lineH = compact ? 13 : 14;
    const innerW = CONTENT_W - padX * 2;
    const isYellow = notice.tone === 'yellow';
    const isImportant = notice.label === 'IMPORTANT';
    const prefix = notice.label === 'NB' ? 'NB : ' : `${notice.label}: `;
    const fullText = `${prefix}${notice.text}`;

    pdf.setFont(fontFamily, isYellow ? 'bold' : 'normal');
    pdf.setFontSize(fontSize);
    const wrapped = pdf.splitTextToSize(fullText, innerW - (isYellow ? 2 : 6)) as string[];
    const boxH = padY * 2 + wrapped.length * lineH;

    ensureSpace(boxH + 7);

    if (isYellow) {
      pdf.setFillColor(...COLOR_YELLOW_BG);
      pdf.setDrawColor(...COLOR_YELLOW_BORDER);
      pdf.setLineWidth(0.8);
      pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

      // Dark red left bar for strong visual anchor & B&W clarity
      pdf.setFillColor(...COLOR_RED);
      pdf.rect(MARGIN_X, y, 3, boxH, 'F');

      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...COLOR_RED);
      for (let i = 0; i < wrapped.length; i++) {
        pdf.text(wrapped[i], MARGIN_X + padX, y + padY + fontSize - 1 + i * lineH);
      }
    } else {
      pdf.setFillColor(isImportant ? 243 : 249, isImportant ? 244 : 250, isImportant ? 246 : 251);
      pdf.setDrawColor(isImportant ? 40 : 130, isImportant ? 40 : 130, isImportant ? 40 : 130);
      pdf.setLineWidth(isImportant ? 0.9 : 0.6);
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
    }

    y += boxH + 7;
  };

  // ======================== PAGE 1 HEADER BLOCK ========================
  const imgSize = 40;
  const headerTopY = y;
  if (brandSquareDataUrl) {
    try {
      pdf.addImage(brandSquareDataUrl, 'PNG', MARGIN_X, headerTopY + 4, imgSize, imgSize);
    } catch {
      pdf.setDrawColor(160, 160, 160);
      pdf.rect(MARGIN_X, headerTopY + 4, imgSize, imgSize, 'S');
    }
  } else {
    pdf.setDrawColor(160, 160, 160);
    pdf.rect(MARGIN_X, headerTopY + 4, imgSize, imgSize, 'S');
  }

  // Top-right verified stamp badge (exact same seal helper as College Decider PDF)
  const hasStamp = Boolean(model.includeVerifiedStamp && verifiedStampDataUrl);
  const stampSize = 58;
  const stampX = PAGE_W - MARGIN_X - stampSize;
  const stampY = headerTopY - 6;
  const textRightX = hasStamp ? stampX - 10 : PAGE_W - MARGIN_X;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(model.brandTopRight, textRightX, headerTopY + 18, { align: 'right' });

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(59, 56, 56);
  pdf.text(model.brandSubLabel, textRightX, headerTopY + 30, { align: 'right' });

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(7.8);
  pdf.setTextColor(100, 100, 100);
  pdf.text(`${model.cycleLabel}  ·  ${model.versionLabel}`, textRightX, headerTopY + 41, {
    align: 'right',
  });

  if (hasStamp && verifiedStampDataUrl) {
    try {
      pdf.addImage(verifiedStampDataUrl, 'PNG', stampX, stampY, stampSize, stampSize);
    } catch {
      // Ignore stamp draw error gracefully
    }
  }

  y = headerTopY + Math.max(imgSize + 10, hasStamp ? stampSize - 2 : imgSize + 10);
  pdf.setDrawColor(215, 219, 224);
  pdf.setLineWidth(0.6);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 22;

  // Wordmark (mirrors NSICGP Doc GUIDE1 style)
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(...COLOR_BLACK);
  const wordmarkMain = `${model.brandWordmarkMain} `;
  const mainW = pdf.getTextWidth(wordmarkMain);
  pdf.setFont(fontFamily, 'italic');
  const suffixW = pdf.getTextWidth(model.brandWordmarkSuffix);
  const wordmarkStartX = PAGE_W / 2 - (mainW + suffixW) / 2;

  pdf.setFont(fontFamily, 'bold');
  pdf.text(wordmarkMain, wordmarkStartX, y);
  pdf.setFont(fontFamily, 'italic');
  pdf.setTextColor(...COLOR_GREY_ITALIC);
  pdf.text(model.brandWordmarkSuffix, wordmarkStartX + mainW, y);
  y += 14;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(model.brandFullName, PAGE_W / 2, y, { align: 'center' });
  y += 22;

  // Main Title & Subtitle
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(17.5);
  pdf.setTextColor(...COLOR_BLACK);
  const titleLines = pdf.splitTextToSize(model.title, CONTENT_W) as string[];
  pdf.text(titleLines, PAGE_W / 2, y, { align: 'center' });
  y += titleLines.length * 20 - 4;

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(45, 45, 45);
  const subLines = pdf.splitTextToSize(model.subtitle, CONTENT_W) as string[];
  pdf.text(subLines, PAGE_W / 2, y, { align: 'center' });
  y += subLines.length * 14 + 8;

  // "Your selections" Summary Box
  const summaryPad = 10;
  const lineSummaryH = 14;
  const metaLine = `Generated on ${model.generatedDateLabel}  ·  ${model.versionLabel}  ·  Content last checked: ${model.lastCheckedDate}`;
  const summaryH = summaryPad * 2 + 15 + model.selectionSummaryLines.length * lineSummaryH + 15;

  pdf.setFillColor(248, 249, 250);
  pdf.setDrawColor(135, 135, 135);
  pdf.setLineWidth(0.7);
  pdf.rect(MARGIN_X, y, CONTENT_W, summaryH, 'FD');

  let sy = y + summaryPad + 9;
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9.8);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('Your selections', MARGIN_X + summaryPad, sy);
  sy += 14;

  for (const row of model.selectionSummaryLines) {
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9.8);
    pdf.setTextColor(...COLOR_BLACK);
    const labelText = `${row.label}: `;
    pdf.text(labelText, MARGIN_X + summaryPad, sy);
    const lw = pdf.getTextWidth(labelText);
    pdf.setFont(fontFamily, 'normal');
    pdf.text(row.value, MARGIN_X + summaryPad + lw, sy);
    sy += lineSummaryH;
  }

  sy += 2;
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(8.2);
  pdf.setTextColor(80, 80, 80);
  pdf.text(metaLine, MARGIN_X + summaryPad, sy);

  y += summaryH + 18;

  // ======================== SECTIONS 1 – 8 ========================
  for (const section of model.sections) {
    const isNotRequired = section.id === 'section-6';

    drawSegmentedHeading(section.headingSegments);

    if (section.intro) {
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(9.8);
      pdf.setTextColor(...COLOR_DARK_TEXT);
      const introLines = pdf.splitTextToSize(section.intro, CONTENT_W) as string[];
      ensureSpace(introLines.length * 13.5 + 5);
      pdf.text(introLines, MARGIN_X, y);
      y += introLines.length * 13.5 + 5;
    }

    if (section.smallTextNote) {
      pdf.setFont(fontFamily, 'italic');
      pdf.setFontSize(9.2);
      pdf.setTextColor(70, 70, 70);
      const noteLines = pdf.splitTextToSize(section.smallTextNote, CONTENT_W) as string[];
      ensureSpace(noteLines.length * 12.5 + 5);
      pdf.text(noteLines, MARGIN_X, y);
      y += noteLines.length * 12.5 + 5;
    }

    if (section.plainParagraphs) {
      for (const p of section.plainParagraphs) {
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(...COLOR_BLACK);
        const lines = pdf.splitTextToSize(p, CONTENT_W) as string[];
        ensureSpace(lines.length * 14 + 5);
        pdf.text(lines, MARGIN_X, y);
        y += lines.length * 14 + 5;
      }
    }

    // Numbered lists (1. 2. 3.) or Bullet lists (•) — NO checkboxes
    if (section.items && section.items.length > 0) {
      const isBullet = section.listStyle === 'bullet';
      const itemFont = isNotRequired ? 9.5 : 10;
      const itemLineH = isNotRequired ? 13 : 14;
      const gutterW = isBullet ? 14 : 20;
      const textX = MARGIN_X + gutterW;
      const textW = CONTENT_W - gutterW;

      for (let idx = 0; idx < section.items.length; idx++) {
        const item = section.items[idx];
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(itemFont);
        const mainLines = pdf.splitTextToSize(item.text, textW) as string[];
        let subLines: string[] = [];
        if (item.subtext) {
          pdf.setFontSize(9);
          subLines = pdf.splitTextToSize(item.subtext, textW) as string[];
        }
        const blockH =
          mainLines.length * itemLineH +
          (subLines.length > 0 ? subLines.length * 12 + 1.5 : 0);

        ensureSpace(blockH + 4);

        pdf.setFont(fontFamily, isBullet ? 'bold' : 'normal');
        pdf.setFontSize(itemFont);
        pdf.setTextColor(...COLOR_BLACK);
        if (isBullet) {
          pdf.text('•', MARGIN_X + 3, y);
        } else {
          pdf.text(`${idx + 1}.`, MARGIN_X + 15, y, { align: 'right' });
        }

        pdf.setFont(fontFamily, 'normal');
        pdf.text(mainLines, textX, y);
        let curY = y + mainLines.length * itemLineH;

        if (subLines.length > 0) {
          pdf.setFont(fontFamily, 'italic');
          pdf.setFontSize(9);
          pdf.setTextColor(75, 75, 75);
          pdf.text(subLines, textX, curY);
          curY += subLines.length * 12;
        }

        y = curY + (isNotRequired ? 2.5 : 3.5);
      }
      y += 4;
    }

    // Format guidance & suggested filenames block (clean light box)
    if (section.formatGuidance) {
      const fg = section.formatGuidance;
      const pad = 9;
      const innerW = CONTENT_W - pad * 2;
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(9.5);
      const summaryLines = pdf.splitTextToSize(fg.summary, innerW) as string[];
      const sizeLines = pdf.splitTextToSize(fg.sizeNote, innerW) as string[];
      const namesLine = `Suggested digital file names: ${fg.suggestedFilenames.join(', ')}`;
      const nameLines = pdf.splitTextToSize(namesLine, innerW) as string[];
      const fnNoteLines = pdf.splitTextToSize(fg.filenameNote, innerW) as string[];
      const totalH =
        pad * 2 +
        (summaryLines.length + sizeLines.length + nameLines.length + fnNoteLines.length) * 13 +
        14;

      ensureSpace(totalH + 8);
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(148, 163, 184);
      pdf.setLineWidth(0.6);
      pdf.rect(MARGIN_X, y, CONTENT_W, totalH, 'FD');

      let fy = y + pad + 9;
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(...COLOR_BLACK);
      pdf.text(summaryLines, MARGIN_X + pad, fy);
      fy += summaryLines.length * 13 + 4;

      pdf.setFont(fontFamily, 'normal');
      pdf.setTextColor(40, 40, 40);
      pdf.text(sizeLines, MARGIN_X + pad, fy);
      fy += sizeLines.length * 13 + 5;

      pdf.setFont(fontFamily, 'bold');
      pdf.setTextColor(...COLOR_BLACK);
      pdf.text(nameLines, MARGIN_X + pad, fy);
      fy += nameLines.length * 13 + 4;

      pdf.setFont(fontFamily, 'italic');
      pdf.setTextColor(70, 70, 70);
      pdf.text(fnNoteLines, MARGIN_X + pad, fy);

      y += totalH + 10;
    }

    // Step-by-step Physical Verification blocks (no checkboxes — crisp bullet lists per step)
    if (section.verificationSteps && section.verificationSteps.length > 0) {
      for (const step of section.verificationSteps) {
        const padX = 10;
        const padY = 8;
        const innerW = CONTENT_W - padX * 2;
        const bulletIndent = 12;

        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(10.2);
        const titleLines = pdf.splitTextToSize(`${step.stepNumber}: ${step.title}`, innerW) as string[];

        let noteLines: string[] = [];
        if (step.note) {
          pdf.setFont(fontFamily, 'italic');
          pdf.setFontSize(8.8);
          noteLines = pdf.splitTextToSize(step.note, innerW) as string[];
        }

        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(9.4);
        const wrappedItems = step.items.map(
          (it) => pdf.splitTextToSize(it, innerW - bulletIndent) as string[]
        );

        const contentH =
          titleLines.length * 13.5 +
          (noteLines.length > 0 ? noteLines.length * 11.5 + 3 : 2) +
          wrappedItems.reduce((acc, lines) => acc + lines.length * 12.6 + 2.5, 0) +
          2;
        const boxH = padY * 2 + contentH;

        ensureSpace(boxH + 7);

        pdf.setFillColor(249, 250, 251);
        pdf.setDrawColor(160, 174, 192);
        pdf.setLineWidth(0.6);
        pdf.rect(MARGIN_X, y, CONTENT_W, boxH, 'FD');

        // Green left accent strip matching the section heading
        pdf.setFillColor(...COLOR_GREEN);
        pdf.rect(MARGIN_X, y, 3, boxH, 'F');

        let cy = y + padY + 9;
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(10.2);
        pdf.setTextColor(...COLOR_BLACK);
        pdf.text(titleLines, MARGIN_X + padX, cy);
        cy += titleLines.length * 13.5;

        if (noteLines.length > 0) {
          pdf.setFont(fontFamily, 'italic');
          pdf.setFontSize(8.8);
          pdf.setTextColor(75, 85, 99);
          pdf.text(noteLines, MARGIN_X + padX, cy);
          cy += noteLines.length * 11.5 + 3;
        } else {
          cy += 2;
        }

        pdf.setFontSize(9.4);
        for (const lines of wrappedItems) {
          pdf.setFont(fontFamily, 'bold');
          pdf.setTextColor(...COLOR_GREEN);
          pdf.text('•', MARGIN_X + padX + 2, cy);
          pdf.setFont(fontFamily, 'normal');
          pdf.setTextColor(25, 25, 25);
          pdf.text(lines, MARGIN_X + padX + bulletIndent, cy);
          cy += lines.length * 12.6 + 2.5;
        }

        y += boxH + 7;
      }
      y += 2;
    }

    if (section.highlightedAdvice) {
      drawNoticeBox(section.highlightedAdvice);
    }

    if (section.notices) {
      for (const notice of section.notices) {
        drawNoticeBox(notice, section.id === 'section-7');
      }
    }

    if (section.officialLinks) {
      for (const link of section.officialLinks) {
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(10);
        const guideLines = pdf.splitTextToSize(link.guidance, CONTENT_W) as string[];
        ensureSpace(28 + guideLines.length * 14 + 6);

        pdf.setTextColor(...COLOR_BLACK);
        pdf.text(`${link.label}: `, MARGIN_X, y);
        const lw = pdf.getTextWidth(`${link.label}: `);
        pdf.setTextColor(29, 78, 216);
        pdf.textWithLink(link.url, MARGIN_X + lw, y, { url: link.url });
        pdf.setDrawColor(29, 78, 216);
        pdf.setLineWidth(0.5);
        pdf.line(MARGIN_X + lw, y + 1.5, MARGIN_X + lw + pdf.getTextWidth(link.url), y + 1.5);
        y += 15;

        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(40, 40, 40);
        pdf.text(guideLines, MARGIN_X, y);
        y += guideLines.length * 14 + 6;
      }
    }

    if (section.doubleCheckSteps) {
      ensureSpace(26 + section.doubleCheckSteps.length * 15);
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(...COLOR_BLACK);
      pdf.text('How to double-check:', MARGIN_X, y);
      y += 14;

      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(10);
      for (let i = 0; i < section.doubleCheckSteps.length; i++) {
        const stepLines = pdf.splitTextToSize(
          `${i + 1}. ${section.doubleCheckSteps[i]}`,
          CONTENT_W - 8
        ) as string[];
        ensureSpace(stepLines.length * 14 + 3);
        pdf.text(stepLines, MARGIN_X + 8, y);
        y += stepLines.length * 14 + 2;
      }
      y += 4;
    }

    if (section.overrideLine) {
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(9.5);
      const ovLines = pdf.splitTextToSize(section.overrideLine, CONTENT_W) as string[];
      ensureSpace(ovLines.length * 13 + 6);
      pdf.setTextColor(30, 30, 30);
      pdf.text(ovLines, MARGIN_X, y);
      y += ovLines.length * 13 + 4;
    }

    y += 12;
  }

  // ======================== CLOSING BANNER (mirrors Page 2 of Doc GUIDE1) ========================
  ensureSpace(34);
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(...COLOR_RED);
  pdf.text(model.closingCheerLine, PAGE_W / 2, y + 6, { align: 'center' });
  y += 28;

  // ======================== SECTION 9: DISCLAIMER ========================
  const dPad = 10;
  const dInnerW = CONTENT_W - dPad * 2;
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(9.2);
  const dParaBlocks = model.disclaimer.paragraphs.map(
    (p) => pdf.splitTextToSize(p, dInnerW) as string[]
  );
  const privacyLines = pdf.splitTextToSize(model.disclaimer.privacyLine, dInnerW) as string[];
  const dTotalH =
    dPad * 2 +
    15 +
    dParaBlocks.reduce((acc, lines) => acc + lines.length * 12.6 + 4.5, 0) +
    privacyLines.length * 12.6 +
    3;

  ensureSpace(dTotalH + 6);

  pdf.setFillColor(246, 246, 246);
  pdf.setDrawColor(30, 30, 30);
  pdf.setLineWidth(0.9);
  pdf.rect(MARGIN_X, y, CONTENT_W, dTotalH, 'FD');

  let dy = y + dPad + 9;
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(model.disclaimer.heading.toUpperCase(), MARGIN_X + dPad, dy);
  dy += 15;

  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(9.2);
  pdf.setTextColor(30, 30, 30);
  for (const lines of dParaBlocks) {
    pdf.text(lines, MARGIN_X + dPad, dy);
    dy += lines.length * 12.6 + 4.5;
  }

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(9.2);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(privacyLines, MARGIN_X + dPad, dy);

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
    pdf.text(
      `NSICGP / ${model.brandTopRight}  ·  ${model.title}  ·  ${model.cycleLabel}`,
      MARGIN_X,
      FOOTER_Y
    );
    pdf.text(`Page ${p} of ${pageCount}`, PAGE_W - MARGIN_X, FOOTER_Y, {
      align: 'right',
    });
  }

  return { pdf, filename: model.filename };
}

export async function downloadDoxChecklistPdf(model: DoxChecklistModel): Promise<void> {
  const { pdf, filename } = await buildDoxChecklistPdf(model);
  pdf.save(filename);
}
