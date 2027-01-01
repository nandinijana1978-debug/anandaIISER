import type { jsPDF as JsPdfType } from 'jspdf';
import { CHANNEL, publicAsset } from '../../data/channelData';
import {
  DARK_BLUE_FIRST_PICK_RGB,
  FIRST_PICK_LEGEND_TEXT,
} from './explicitPickRules';
import {
  BEFORE_EXAM_NOTICE_BODY,
  BEFORE_EXAM_NOTICE_HEADING,
  buildDeciderReportModel,
  type CustomPdfNotice,
  type DeciderReportModel,
  type ResolvedCustomPdfNotice,
} from './reportModel';
import type {
  DeciderEvaluationResult,
  DeciderSessionState,
  PremiumDeciderContent,
} from './types';

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 68;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // ~459.28 pt
const HEADER_IMG_X = 40;
const HEADER_IMG_Y = 20;
const HEADER_IMG_SIZE = 38;
const BODY_TOP_CONTINUATION = 78;
const MAX_Y = PAGE_H - 54; // ~787.89 pt
const FOOTER_Y = PAGE_H - 26;

const COLOR_BLACK: [number, number, number] = [0, 0, 0];
const COLOR_HEADING: [number, number, number] = [59, 56, 56]; // #3B3838
const COLOR_GREEN: [number, number, number] = [0, 176, 80]; // #00B050
const COLOR_RED: [number, number, number] = [220, 38, 38]; // Red for ineligible Maths & FREEZE warning
const COLOR_DARK_RED: [number, number, number] = [139, 0, 0]; // #8B0000 for important disclaimer
const COLOR_GREY_ITALIC: [number, number, number] = [170, 166, 166]; // #AAA6A6
const COLOR_MUTED: [number, number, number] = [88, 92, 99];
const COLOR_LINK: [number, number, number] = [29, 78, 216];
const COLOR_BADGE_NAVY: [number, number, number] = [15, 23, 42]; // #0F172A (1st priority navy blue)
const COLOR_BADGE_YELLOW: [number, number, number] = [202, 138, 4]; // #CA8A04 (2nd priority deep yellow)
const COLOR_DARK_BLUE_FIRST_PICK: [number, number, number] = DARK_BLUE_FIRST_PICK_RGB; // #1E3A8A

interface PdfTextRun {
  text: string;
  color?: [number, number, number];
  style?: ArimoWeight;
  url?: string;
}

type ArimoWeight = 'normal' | 'bold' | 'italic' | 'bolditalic';

interface ArimoFontCache {
  normal: string;
  bold: string;
  italic: string;
  bolditalic: string;
}

let cachedArimoFonts: ArimoFontCache | null = null;
let cachedBrandSquarePng: string | null = null;
let cachedVerifiedStampPng: string | null = null;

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
    const url = /^https?:\/\//i.test(relativePath)
      ? relativePath
      : publicAsset(relativePath);
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return uint8ToBase64(new Uint8Array(buf));
  } catch {
    return null;
  }
}

export async function loadArimoFontFamily(pdf: JsPdfType): Promise<string> {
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

function loadImageElement(src: string, timeoutMs = 2800): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function loadSquareBrandDataUrl(): Promise<string | null> {
  if (cachedBrandSquarePng) return cachedBrandSquarePng;

  // Try mentor avatar first (matches reference visual), then square PWA icon
  const candidates = [CHANNEL.mentorAvatarUrl, publicAsset('pwa-192x192.png')];

  for (const src of candidates) {
    const img = await loadImageElement(src);
    if (img && typeof document !== 'undefined') {
      try {
        const size = 152;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = Math.max(0, (img.height - minSide) * 0.15);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          cachedBrandSquarePng = canvas.toDataURL('image/png');
          return cachedBrandSquarePng;
        }
      } catch {
        // Fallback below
      }
    }

    const rawB64 = await fetchAssetBase64(src);
    if (rawB64) {
      cachedBrandSquarePng = `data:image/png;base64,${rawB64}`;
      return cachedBrandSquarePng;
    }
  }

  return null;
}

export async function loadVerifiedStampDataUrl(): Promise<string | null> {
  if (cachedVerifiedStampPng) return cachedVerifiedStampPng;

  const stampSrc = CHANNEL.verifiedSealUrl;
  const img = await loadImageElement(stampSrc);
  if (img && typeof document !== 'undefined') {
    try {
      const size = 320;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const d = imageData.data;
        for (let i = 0; i < d.length; i += 4) {
          // Make pure/near-white background transparent so ink stamps cleanly over paper
          if (d[i] > 240 && d[i + 1] > 240 && d[i + 2] > 240) {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(imageData, 0, 0);
        cachedVerifiedStampPng = canvas.toDataURL('image/png');
        return cachedVerifiedStampPng;
      }
    } catch {
      // Fallback below
    }
  }

  const rawB64 = await fetchAssetBase64(stampSrc);
  if (rawB64) {
    cachedVerifiedStampPng = `data:image/png;base64,${rawB64}`;
    return cachedVerifiedStampPng;
  }

  return null;
}

export async function buildDeciderPdf(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<{ pdf: JsPdfType; filename: string }> {
  const model = buildDeciderReportModel(params);
  return buildDeciderPdfFromModel(model);
}

/**
 * Generates an A4 jsPDF directly from a pre-built DeciderReportModel.
 * Used for locked/fixed student guidance PDFs so live scoring is never rerun.
 */
export async function buildDeciderPdfFromModel(
  model: DeciderReportModel
): Promise<{ pdf: JsPdfType; filename: string }> {
  const isBeforeExam = model.mode === 'before_exam';
  const [{ jsPDF }, brandSquareDataUrl, verifiedStampDataUrl] = await Promise.all([
    import('jspdf'),
    loadSquareBrandDataUrl(),
    model.includeVerifiedStamp ? loadVerifiedStampDataUrl() : Promise.resolve(null),
  ]);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const fontFamily = await loadArimoFontFamily(pdf);
  const currencySign = fontFamily === 'Arimo' ? '₹' : 'Rs ';

  let y = model.includeVerifiedStamp && verifiedStampDataUrl ? 104 : 98;

  const drawWatermarkOnCurrentPage = () => {
    try {
      const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
      if (GStateCtor && typeof pdf.setGState === 'function') {
        pdf.setGState(new GStateCtor({ opacity: 0.045 }));
      } else {
        pdf.setTextColor(238, 240, 243);
      }
    } catch {
      pdf.setTextColor(238, 240, 243);
    }
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(46);
    pdf.setTextColor(15, 23, 30);
    for (let wy = 190; wy <= 740; wy += 210) {
      for (let wx = 75; wx <= 420; wx += 230) {
        pdf.text('IATX Edge', wx, wy, { angle: 32 });
      }
    }
    try {
      const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
      if (GStateCtor && typeof pdf.setGState === 'function') {
        pdf.setGState(new GStateCtor({ opacity: 1 }));
      }
    } catch {
      // Ignore graphics state restore issue
    }
  };

  const drawPageHeader = (pageNumber: number) => {
    if (brandSquareDataUrl) {
      try {
        pdf.addImage(
          brandSquareDataUrl,
          'PNG',
          HEADER_IMG_X,
          HEADER_IMG_Y,
          HEADER_IMG_SIZE,
          HEADER_IMG_SIZE
        );
      } catch {
        pdf.setDrawColor(200, 204, 210);
        pdf.rect(HEADER_IMG_X, HEADER_IMG_Y, HEADER_IMG_SIZE, HEADER_IMG_SIZE, 'S');
      }
    } else {
      pdf.setDrawColor(190, 195, 202);
      pdf.setFillColor(248, 249, 250);
      pdf.rect(HEADER_IMG_X, HEADER_IMG_Y, HEADER_IMG_SIZE, HEADER_IMG_SIZE, 'FD');
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(...COLOR_HEADING);
      pdf.text('AI', HEADER_IMG_X + HEADER_IMG_SIZE / 2, HEADER_IMG_Y + 23, { align: 'center' });
    }

    const hasPage1Stamp = Boolean(pageNumber === 1 && model.includeVerifiedStamp && verifiedStampDataUrl);
    const stampSize = 60;
    const stampX = PAGE_W - 38 - stampSize;
    const stampY = 12;
    const headerRightX = hasPage1Stamp ? stampX - 10 : PAGE_W - MARGIN_X;

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text('Anand IISER', headerRightX, 34, { align: 'right' });

    if (pageNumber === 1) {
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(...COLOR_HEADING);
      pdf.text('SUBSCRIBER REPORT', headerRightX, 46, { align: 'right' });
    }

    if (hasPage1Stamp && verifiedStampDataUrl) {
      try {
        pdf.addImage(verifiedStampDataUrl, 'PNG', stampX, stampY, stampSize, stampSize);
      } catch {
        // Ignore stamp draw error gracefully
      }
    }
  };

  const addNewPage = () => {
    pdf.addPage();
    drawWatermarkOnCurrentPage();
    drawPageHeader(pdf.getNumberOfPages());
    y = BODY_TOP_CONTINUATION;
  };

  drawWatermarkOnCurrentPage();
  drawPageHeader(1);

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > MAX_Y) {
      addNewPage();
    }
  };

  const writeSectionHeading = (title: string, minFollowingSpace = 68) => {
    const upper = title.toUpperCase();
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(20);
    const lines = pdf.splitTextToSize(upper, CONTENT_W) as string[];
    const headingHeight = lines.length * 24 + 8;
    ensureSpace(headingHeight + minFollowingSpace);
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(20);
    pdf.setTextColor(...COLOR_HEADING);
    for (const line of lines) {
      pdf.text(line, MARGIN_X, y);
      y += 24;
    }
    y += 4;
  };

  const writeWrappedParagraph = (
    text: string,
    opts?: {
      x?: number;
      maxWidth?: number;
      fontSize?: number;
      style?: ArimoWeight;
      color?: [number, number, number];
      lineHeight?: number;
      spaceAfter?: number;
    }
  ) => {
    const x = opts?.x ?? MARGIN_X;
    const maxW = opts?.maxWidth ?? CONTENT_W - (x - MARGIN_X);
    const fontSize = opts?.fontSize ?? 11;
    const style = opts?.style ?? 'normal';
    const color = opts?.color ?? COLOR_BLACK;
    const lineHeight = opts?.lineHeight ?? Math.round(fontSize * 1.42 * 10) / 10;
    const spaceAfter = opts?.spaceAfter ?? 5;

    pdf.setFont(fontFamily, style);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...color);
    const lines = pdf.splitTextToSize(text, maxW) as string[];
    for (const line of lines) {
      if (y + lineHeight > MAX_Y) {
        addNewPage();
        pdf.setFont(fontFamily, style);
        pdf.setFontSize(fontSize);
        pdf.setTextColor(...color);
      }
      pdf.text(line, x, y);
      y += lineHeight;
    }
    y += spaceAfter;
  };

  const writeMixedBoldLeadParagraph = (
    boldLead: string,
    rest: string,
    spaceAfter = 6
  ) => {
    const full = `${boldLead} ${rest}`;
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    const totalLines = pdf.splitTextToSize(full, CONTENT_W) as string[];
    ensureSpace(Math.min(2, totalLines.length) * 15.6 + 4);

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    const leadW = pdf.getTextWidth(`${boldLead} `);
    const firstLineRem = Math.max(80, CONTENT_W - leadW);

    pdf.setFont(fontFamily, 'normal');
    const words = rest.split(/\s+/).filter(Boolean);
    let line1Rest = '';
    let idx = 0;
    while (idx < words.length) {
      const candidate = line1Rest ? `${line1Rest} ${words[idx]}` : words[idx];
      if (pdf.getTextWidth(candidate) <= firstLineRem) {
        line1Rest = candidate;
        idx++;
      } else {
        break;
      }
    }

    if (y + 15.6 > MAX_Y) addNewPage();
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(`${boldLead} `, MARGIN_X, y);

    if (line1Rest) {
      pdf.setFont(fontFamily, 'normal');
      pdf.text(line1Rest, MARGIN_X + leadW, y);
    }
    y += 15.6;

    const remainingText = words.slice(idx).join(' ');
    if (remainingText) {
      writeWrappedParagraph(remainingText, { spaceAfter });
    } else {
      y += spaceAfter;
    }
  };

  const writeWrappedRuns = (
    runs: PdfTextRun[],
    startX: number,
    maxW: number,
    fontSize = 11,
    lineHeight = 15.4,
    spaceAfter = 4
  ) => {
    interface StyledToken {
      text: string;
      color: [number, number, number];
      style: ArimoWeight;
      width: number;
      url?: string;
    }

    const tokens: StyledToken[] = [];
    for (const run of runs) {
      const color = run.color ?? COLOR_BLACK;
      const style = run.style ?? 'normal';
      pdf.setFont(fontFamily, style);
      pdf.setFontSize(fontSize);
      const parts = run.text.split(/(\s+)/).filter((p) => p.length > 0);
      for (const part of parts) {
        tokens.push({
          text: part,
          color,
          style,
          width: pdf.getTextWidth(part),
          url: run.url,
        });
      }
    }

    const lines: StyledToken[][] = [];
    let currentLine: StyledToken[] = [];
    let currentW = 0;

    for (const tok of tokens) {
      const isSpace = /^\s+$/.test(tok.text);
      if (isSpace && currentLine.length === 0) {
        continue;
      }
      if (!isSpace && currentLine.length > 0 && currentW + tok.width > maxW) {
        lines.push(currentLine);
        currentLine = [tok];
        currentW = tok.width;
      } else {
        currentLine.push(tok);
        currentW += tok.width;
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    ensureSpace(Math.min(2, Math.max(1, lines.length)) * lineHeight + 2);

    for (let li = 0; li < lines.length; li++) {
      if (y + lineHeight > MAX_Y) {
        addNewPage();
      }
      let cx = startX;
      for (const tok of lines[li]) {
        pdf.setFont(fontFamily, tok.style);
        pdf.setFontSize(fontSize);
        pdf.setTextColor(...tok.color);
        if (tok.url && !/^\s+$/.test(tok.text)) {
          pdf.textWithLink(tok.text, cx, y, { url: tok.url });
        } else {
          pdf.text(tok.text, cx, y);
        }
        cx += tok.width;
      }
      y += lineHeight;
    }
    y += spaceAfter;
  };

  const drawSubjectBadgeRect = (
    leftX: number,
    cy: number,
    code: string,
    tone: 'primary' | 'secondary'
  ) => {
    const fill = tone === 'primary' ? COLOR_BADGE_NAVY : COLOR_BADGE_YELLOW;
    pdf.setFillColor(...fill);
    pdf.setFont(fontFamily, 'bold');
    const codeFontSize = 7.5;
    pdf.setFontSize(codeFontSize);
    const codeUpper = code.toUpperCase();
    const textW = pdf.getTextWidth(codeUpper);
    const rectW = textW + 6;
    const rectH = 10;
    const rectX = leftX;
    const rectY = cy - 5.5;
    pdf.roundedRect(rectX, rectY, rectW, rectH, 3, 3, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.text(codeUpper, rectX + rectW / 2, cy + 2.4, { align: 'center' });
    return rectW + 4;
  };

  const writeNumberedItemWithBadges = (
    numLabel: string,
    programName: string,
    suffix: string,
    badges: { code: string; tone: 'primary' | 'secondary' }[],
    spaceAfter = 3,
    nameColor: [number, number, number] = COLOR_BLACK,
    nameStyle: ArimoWeight = 'normal'
  ) => {
    const indentX = MARGIN_X + 18;
    const textX = indentX + 22;
    const maxW = PAGE_W - MARGIN_X - textX;
    const fontSize = 11;
    const lineHeight = 15.4;

    pdf.setFont(fontFamily, nameStyle);
    pdf.setFontSize(fontSize);

    // Build simple single-line fast path if everything fits
    const nameW = pdf.getTextWidth(programName);
    pdf.setFont(fontFamily, 'normal');
    const suffixW = suffix ? pdf.getTextWidth(suffix) : 0;
    const computedBadgesW = badges.reduce((acc, b) => acc + pdf.getTextWidth(b.code.toUpperCase()) + 10, 0);

    if (nameW + computedBadgesW + suffixW <= maxW) {
      ensureSpace(lineHeight + 2);
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...COLOR_BLACK);
      pdf.text(numLabel, indentX, y);
      pdf.setFont(fontFamily, nameStyle);
      pdf.setTextColor(...nameColor);
      pdf.text(programName, textX, y);
      let cursorX = textX + nameW;
      if (badges.length > 0) {
        cursorX += 4;
        const cy = y - 3.2;
        for (const b of badges) {
          const addedW = drawSubjectBadgeRect(cursorX, cy, b.code, b.tone);
          cursorX += addedW;
        }
      }
      if (suffix) {
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(fontSize);
        pdf.setTextColor(...COLOR_BLACK);
        pdf.text(suffix, cursorX, y);
      }
      y += lineHeight + spaceAfter;
      return;
    }

    // Wrapped path: draw name lines, place badges right after the name, then suffix
    pdf.setFont(fontFamily, nameStyle);
    pdf.setFontSize(fontSize);
    const nameLines = pdf.splitTextToSize(programName, maxW) as string[];
    const needLines = Math.min(2, nameLines.length + (suffix ? 1 : 0));
    ensureSpace(needLines * lineHeight + 2);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(numLabel, indentX, y);

    let lastLineW = 0;
    for (let li = 0; li < nameLines.length; li++) {
      if (li > 0 && y + lineHeight > MAX_Y) {
        addNewPage();
      }
      pdf.setFont(fontFamily, nameStyle);
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...nameColor);
      pdf.text(nameLines[li], textX, y);
      lastLineW = pdf.getTextWidth(nameLines[li]);
      if (li < nameLines.length - 1) {
        y += lineHeight;
      }
    }

    let afterBadgesX = textX + lastLineW;
    if (badges.length > 0) {
      if (lastLineW + computedBadgesW > maxW) {
        y += lineHeight;
        if (y + lineHeight > MAX_Y) addNewPage();
        afterBadgesX = textX;
      } else {
        afterBadgesX += 4;
      }
      const cy = y - 3.2;
      let bx = afterBadgesX;
      for (const b of badges) {
        const addedW = drawSubjectBadgeRect(bx, cy, b.code, b.tone);
        bx += addedW;
      }
      afterBadgesX = bx;
    }

    if (suffix) {
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...COLOR_BLACK);
      const remW = PAGE_W - MARGIN_X - afterBadgesX;
      if (suffixW <= remW) {
        pdf.text(suffix, afterBadgesX, y);
        y += lineHeight;
      } else {
        y += lineHeight;
        const suffixTrim = suffix.trimStart();
        const sLines = pdf.splitTextToSize(suffixTrim, maxW) as string[];
        for (const sLine of sLines) {
          if (y + lineHeight > MAX_Y) {
            addNewPage();
            pdf.setFont(fontFamily, 'normal');
            pdf.setFontSize(fontSize);
            pdf.setTextColor(...COLOR_BLACK);
          }
          pdf.text(sLine, textX, y);
          y += lineHeight;
        }
      }
    } else {
      y += lineHeight;
    }
    y += spaceAfter;
  };

  const writePriorityColorLegend = (compact = false) => {
    const { primary, secondary } = model.priorityLegend;
    if (!primary && !secondary) return;
    const noteText = compact
      ? ''
      : 'Both pills appear only if strong in both priorities. Colours do not change the preference order.';
    const boxH = compact ? 22 : 34;
    y += 3;
    ensureSpace(boxH + 4);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'FD');

    let lx = MARGIN_X + 10;
    const rowY = y + 13;

    if (primary) {
      const addedW = drawSubjectBadgeRect(lx, rowY - 3, primary.code, 'primary');
      lx += addedW + 6;
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(8.8);
      pdf.setTextColor(...COLOR_BLACK);
      const lead = `Navy Blue (${primary.code}): `;
      pdf.text(lead, lx, rowY);
      lx += pdf.getTextWidth(lead);
      pdf.setFont(fontFamily, 'normal');
      pdf.setTextColor(...COLOR_MUTED);
      const tail = `1st priority — ${primary.label}`;
      pdf.text(tail, lx, rowY);
      lx += pdf.getTextWidth(tail) + 16;
    }

    if (secondary) {
      const addedW = drawSubjectBadgeRect(lx, rowY - 3, secondary.code, 'secondary');
      lx += addedW + 6;
      pdf.setFont(fontFamily, 'bold');
      pdf.setFontSize(8.8);
      pdf.setTextColor(...COLOR_BLACK);
      const lead = `Deep Yellow (${secondary.code}): `;
      pdf.text(lead, lx, rowY);
      lx += pdf.getTextWidth(lead);
      pdf.setFont(fontFamily, 'normal');
      pdf.setTextColor(...COLOR_MUTED);
      const tail = `2nd priority — ${secondary.label}`;
      pdf.text(tail, lx, rowY);
    }

    if (!compact && noteText) {
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(7.8);
      pdf.setTextColor(...COLOR_MUTED);
      pdf.text(noteText, MARGIN_X + 10, y + 26.5);
    }

    y += boxH + 6;
  };

  const writeFirstPickLegendLine = () => {
    ensureSpace(16);
    pdf.setFillColor(...COLOR_DARK_BLUE_FIRST_PICK);
    pdf.roundedRect(MARGIN_X, y - 7.5, 8.5, 8.5, 1.5, 1.5, 'F');
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(...COLOR_DARK_BLUE_FIRST_PICK);
    pdf.text(FIRST_PICK_LEGEND_TEXT, MARGIN_X + 13, y);
    y += 12;
  };

  const writeQuizAnswersBlock = () => {
    for (const [label, value] of model.quizRows) {
      if (label === 'L. Explicit First Picks' && model.explicitPickEntries.length > 0) {
        const runs: PdfTextRun[] = [{ text: `${label}: `, color: COLOR_BLACK, style: 'bold' }];
        model.explicitPickEntries.forEach((p, idx) => {
          if (idx > 0) runs.push({ text: ' > ', color: COLOR_BLACK, style: 'normal' });
          const ratingSuffix = p.ratingText ? ` (${p.ratingText})` : '';
          if (p.ineligibleMaths) {
            runs.push({
              text: `${p.name}${ratingSuffix} (Not eligible: needs Class 12 Maths)`,
              color: COLOR_RED,
              style: 'normal',
            });
          } else {
            runs.push({ text: `${p.name}${ratingSuffix}`, color: COLOR_BLACK, style: 'normal' });
          }
        });
        writeWrappedRuns(runs, MARGIN_X, CONTENT_W, 11, 15.6, 3.5);
      } else {
        writeMixedBoldLeadParagraph(`${label}:`, value, 3.5);
      }
    }
  };

  const writeNumberedItem = (numLabel: string, text: string, spaceAfter = 5) => {
    const indentX = MARGIN_X + 18;
    const textX = indentX + 22;
    const maxW = PAGE_W - MARGIN_X - textX;

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    const lines = pdf.splitTextToSize(text, maxW) as string[];
    const minKeepLines = lines.length <= 3 ? lines.length : Math.min(2, lines.length);
    ensureSpace(minKeepLines * 15.4 + 4);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(numLabel, indentX, y);

    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && y + 15.4 > MAX_Y) {
        addNewPage();
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(11);
        pdf.setTextColor(...COLOR_BLACK);
      }
      pdf.text(lines[i], textX, y);
      y += 15.4;
    }
    y += spaceAfter;
  };

  const writeNumberedRuns = (numLabel: string, runs: PdfTextRun[], spaceAfter = 3) => {
    const indentX = MARGIN_X + 18;
    const textX = indentX + 22;
    const maxW = PAGE_W - MARGIN_X - textX;

    ensureSpace(15.4 + 4);
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text(numLabel, indentX, y);
    writeWrappedRuns(runs, textX, maxW, 11, 15.4, spaceAfter);
  };

  const writeBulletItem = (text: string, spaceAfter = 3.5) => {
    const bulletX = MARGIN_X + 20;
    const textX = bulletX + 14;
    const maxW = PAGE_W - MARGIN_X - textX;

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    const lines = pdf.splitTextToSize(text, maxW) as string[];
    ensureSpace(15.4);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    pdf.text('•', bulletX, y);

    for (let i = 0; i < lines.length; i++) {
      if (i > 0 && y + 15.4 > MAX_Y) {
        addNewPage();
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(11);
        pdf.setTextColor(...COLOR_BLACK);
      }
      pdf.text(lines[i], textX, y);
      y += 15.4;
    }
    y += spaceAfter;
  };

  const writeBeforeExamOfficialNoticeBox = () => {
    const padX = 14;
    const padY = 12;
    const innerW = CONTENT_W - padX * 2;
    const headFontSize = 13.5;
    const headLineH = 17.5;
    const bodyFontSize = 11.5;
    const bodyLineH = 15.5;
    const gapBetween = 6;

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(headFontSize);
    const headLines = pdf.splitTextToSize(BEFORE_EXAM_NOTICE_HEADING, innerW) as string[];

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(bodyFontSize);
    const bodyLines = pdf.splitTextToSize(BEFORE_EXAM_NOTICE_BODY, innerW) as string[];

    const boxH =
      padY +
      headLines.length * headLineH +
      gapBetween +
      bodyLines.length * bodyLineH +
      padY -
      3;

    ensureSpace(boxH + 10);

    pdf.setFillColor(254, 242, 242); // #FEF2F2
    pdf.setDrawColor(...COLOR_DARK_RED); // #8B0000
    pdf.setLineWidth(1.8);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 5, 5, 'FD');

    let ty = y + padY + headFontSize - 2;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(headFontSize);
    pdf.setTextColor(...COLOR_DARK_RED);
    for (const hl of headLines) {
      pdf.text(hl, MARGIN_X + padX, ty);
      ty += headLineH;
    }

    ty += gapBetween - 2;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(bodyFontSize);
    pdf.setTextColor(...COLOR_DARK_RED);
    for (const bl of bodyLines) {
      pdf.text(bl, MARGIN_X + padX, ty);
      ty += bodyLineH;
    }

    y += boxH + 10;
  };

  const writeCustomAdminNoticeBox = (notice: ResolvedCustomPdfNotice) => {
    const padX = 12;
    const padY = 10;
    const innerW = CONTENT_W - padX * 2;
    const headFontSize = 11.5;
    const headLineH = 15.5;
    const bodyFontSize = 10.5;
    const bodyLineH = 14.5;
    const hasTitle = Boolean(notice.title.trim());
    const hasBody = Boolean(notice.body.trim());

    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(headFontSize);
    const headLines = hasTitle
      ? (pdf.splitTextToSize(notice.title.trim(), innerW) as string[])
      : [];

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(bodyFontSize);
    const bodyLines: string[] = [];
    if (hasBody) {
      for (const rawLine of notice.body.trim().split('\n')) {
        if (!rawLine.trim()) {
          bodyLines.push('');
        } else {
          const wrapped = pdf.splitTextToSize(rawLine, innerW) as string[];
          bodyLines.push(...wrapped);
        }
      }
    }

    const gapBetween = hasTitle && hasBody ? 5 : 0;
    const boxH =
      padY * 2 +
      headLines.length * headLineH +
      gapBetween +
      bodyLines.length * bodyLineH -
      3;

    const maxPageBodyH = MAX_Y - BODY_TOP_CONTINUATION;
    if (boxH + 8 <= maxPageBodyH) {
      ensureSpace(boxH + 10);
      pdf.setFillColor(239, 246, 255); // #EFF6FF
      pdf.setDrawColor(30, 58, 138); // #1E3A8A
      pdf.setLineWidth(1.2);
      pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 4, 4, 'FD');

      let ty = y + padY + headFontSize - 2;
      if (hasTitle) {
        pdf.setFont(fontFamily, 'bold');
        pdf.setFontSize(headFontSize);
        pdf.setTextColor(30, 58, 138);
        for (const hl of headLines) {
          pdf.text(hl, MARGIN_X + padX, ty);
          ty += headLineH;
        }
        if (hasBody) ty += gapBetween - 1;
      }

      if (hasBody) {
        pdf.setFont(fontFamily, 'normal');
        pdf.setFontSize(bodyFontSize);
        pdf.setTextColor(15, 23, 42);
        for (const bl of bodyLines) {
          if (bl) pdf.text(bl, MARGIN_X + padX, ty);
          ty += bodyLineH;
        }
      }

      y += boxH + 10;
    } else {
      // Long custom notice fallback: flow cleanly across pages with a crisp left accent rule
      if (hasTitle) {
        writeWrappedParagraph(notice.title.trim(), {
          fontSize: headFontSize,
          style: 'bold',
          color: [30, 58, 138],
          lineHeight: headLineH,
          spaceAfter: hasBody ? 4 : 8,
        });
      }
      if (hasBody) {
        for (const rawLine of notice.body.trim().split('\n')) {
          if (!rawLine.trim()) {
            y += 6;
          } else {
            writeWrappedParagraph(rawLine, {
              fontSize: bodyFontSize,
              style: 'normal',
              color: [15, 23, 42],
              lineHeight: bodyLineH,
              spaceAfter: 3,
            });
          }
        }
        y += 6;
      }
    }
  };

  // =====================================================================
  // PAGE 1 TITLE BLOCK (MATCHING REFERENCE LAYOUT & 2027 BRANDING)
  // =====================================================================
  const docPart = 'NSICGP Doc ';
  const mainPart = isBeforeExam ? 'BEFORE-EXAM' : 'MAIN';
  let titleFontSize = 36;
  pdf.setFontSize(titleFontSize);
  pdf.setFont(fontFamily, 'bold');
  let wDoc = pdf.getTextWidth(docPart);
  pdf.setFont(fontFamily, 'italic');
  let wMain = pdf.getTextWidth(mainPart);
  if (wDoc + wMain > CONTENT_W) {
    titleFontSize = Math.floor((titleFontSize * CONTENT_W) / (wDoc + wMain));
    pdf.setFontSize(titleFontSize);
    pdf.setFont(fontFamily, 'bold');
    wDoc = pdf.getTextWidth(docPart);
    pdf.setFont(fontFamily, 'italic');
    wMain = pdf.getTextWidth(mainPart);
  }
  const startTitleX = (PAGE_W - (wDoc + wMain)) / 2;

  pdf.setFont(fontFamily, 'bold');
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text(docPart, startTitleX, y);

  pdf.setFont(fontFamily, 'italic');
  pdf.setTextColor(...COLOR_GREY_ITALIC);
  pdf.text(mainPart, startTitleX + wDoc, y);

  y += 20;
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(12);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('NETAJI SUBHAS IISER COUNSELLING GUIDE PREMIUM 2027', PAGE_W / 2, y, {
    align: 'center',
  });

  y += 30;
  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(...COLOR_BLACK);
  pdf.text('Personal Preference Order and Guide', PAGE_W / 2, y, {
    align: 'center',
  });

  y += 34;

  // =====================================================================
  // 1. STUDENT DETAILS
  // =====================================================================
  writeSectionHeading('STUDENT DETAILS', 90);

  // Name: 28 pt green (#00B050), wrapped cleanly if long
  pdf.setFont(fontFamily, 'normal');
  pdf.setFontSize(28);
  pdf.setTextColor(...COLOR_GREEN);
  const nameLines = pdf.splitTextToSize(`Name: ${model.displayName}`, CONTENT_W) as string[];
  for (const nl of nameLines) {
    if (y + 32 > MAX_Y) {
      addNewPage();
      pdf.setFont(fontFamily, 'normal');
      pdf.setFontSize(28);
      pdf.setTextColor(...COLOR_GREEN);
    }
    pdf.text(nl, MARGIN_X, y);
    y += 32;
  }
  y += 2;

  if (model.homeState) {
    writeWrappedParagraph(`Home State: ${model.homeState}`, {
      fontSize: 11,
      style: 'normal',
      spaceAfter: 4,
    });
  }

  if (model.marksHeading) {
    writeWrappedParagraph(model.marksHeading, {
      fontSize: 18,
      style: 'bold',
      lineHeight: 22,
      spaceAfter: 5,
    });
  }

  if (model.rankLine) {
    writeWrappedParagraph(model.rankLine, {
      fontSize: 11,
      spaceAfter: 3,
    });
  }

  if (model.category) {
    writeWrappedParagraph(`Category: ${model.category}`, {
      fontSize: 11,
      spaceAfter: 3,
    });
  }

  if (model.careerGoalLabel) {
    writeWrappedParagraph(`Career Goal: ${model.careerGoalLabel}`, {
      fontSize: 11,
      spaceAfter: 3,
    });
  }

  if (model.keyPreferencesText) {
    writeWrappedParagraph(`Key Preferences: ${model.keyPreferencesText}`, {
      fontSize: 11,
      spaceAfter: 3,
    });
  }

  writeWrappedParagraph(`Counselling Code: ${model.counsellingCode}`, {
    fontSize: 11,
    spaceAfter: 14,
  });

  // =====================================================================
  // 2. FINAL PREFERENCE ORDER
  // =====================================================================
  writeSectionHeading(model.mainOrderTitle, 70);

  if (isBeforeExam) {
    writeBeforeExamOfficialNoticeBox();
  }

  if (model.isCustomOrder) {
    writeWrappedParagraph(
      'Note: Shows your saved preference order including manual adjustments made in the app. Preference order stays independent of admission chance labels.',
      { fontSize: 10, style: 'italic', color: COLOR_MUTED, spaceAfter: 6 }
    );
  }

  for (const item of model.mainOrderItems) {
    if (!item.eligibleMaths) {
      writeNumberedRuns(
        `${item.rank}.`,
        [
          { text: item.programName, color: COLOR_RED, style: 'bold' },
          { text: ' — Not eligible: needs Class 12 Maths', color: COLOR_RED, style: 'normal' },
        ],
        3
      );
    } else {
      const tags: string[] = [];
      if (item.mathsRequired) {
        tags.push('Maths required');
      }
      if (item.chanceSummary) {
        tags.push(item.chanceSummary);
      } else if (item.chanceLabel) {
        tags.push(`Chance: ${item.chanceLabel}`);
      }
      const suffix = tags.length > 0 ? ` [${tags.join(' | ')}]` : '';
      const activeFirstPickId = model.firstPickDisplay.activeFirstPickId;
      const isFirstPick =
        activeFirstPickId !== null &&
        (item.programIds
          ? item.programIds.includes(activeFirstPickId)
          : item.programId === activeFirstPickId);
      writeNumberedItemWithBadges(
        `${item.rank}.`,
        item.programName,
        suffix,
        item.subjectBadges,
        item.portalNote ? 1.5 : 3,
        isFirstPick ? COLOR_DARK_BLUE_FIRST_PICK : COLOR_BLACK,
        isFirstPick ? 'bold' : 'normal'
      );
      if (item.portalNote) {
        writeWrappedParagraph(item.portalNote, {
          x: MARGIN_X + 40,
          fontSize: 9,
          style: 'italic',
          color: COLOR_MUTED,
          lineHeight: 12,
          spaceAfter: 3,
        });
      }
    }
  }

  if (model.firstPickDisplay.showDarkBlueLegend) {
    y += 2;
    writeFirstPickLegendLine();
  }

  writePriorityColorLegend(false);

  if (model.firstPickDisplay.freezeNote) {
    y += 3;
    writeWrappedParagraph(model.firstPickDisplay.freezeNote, {
      fontSize: 10.5,
      style: 'bold',
      color: COLOR_DARK_BLUE_FIRST_PICK,
      spaceAfter: 6,
    });
  }

  if (model.topPickDisplacedNote) {
    y += 2;
    ensureSpace(32);
    pdf.setFillColor(254, 243, 199);
    pdf.setDrawColor(245, 158, 11);
    pdf.setLineWidth(0.5);
    const boxLines = pdf.splitTextToSize(model.topPickDisplacedNote, CONTENT_W - 16);
    const boxH = boxLines.length * 11 + 10;
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'FD');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(146, 64, 14);
    pdf.text(boxLines, MARGIN_X + 8, y + 12);
    y += boxH + 6;
  }

  if (model.nearHomeNote) {
    y += 4;
    writeWrappedParagraph(model.nearHomeNote, {
      fontSize: 10.5,
      style: 'bold',
      color: COLOR_RED,
      spaceAfter: 8,
    });
  } else {
    y += 10;
  }

  if (model.alternativeView) {
    writeSectionHeading(`Alternative view: according to ${model.alternativeView.subjectLabel}`, 70);
    if (isBeforeExam) {
      writeBeforeExamOfficialNoticeBox();
    }
    writeWrappedParagraph(
      `Reference ranking computed with ${model.alternativeView.subjectLabel} as the first subject (Maths eligibility kept intact). Your saved preference order above remains unchanged.`,
      { fontSize: 10, style: 'italic', color: COLOR_MUTED, spaceAfter: 6 }
    );

    for (const item of model.alternativeView.items) {
      if (!item.eligibleMaths) {
        writeNumberedRuns(
          `${item.rank}.`,
          [
            { text: item.programName, color: COLOR_RED, style: 'bold' },
            { text: ' — Not eligible: needs Class 12 Maths', color: COLOR_RED, style: 'normal' },
          ],
          3
        );
      } else {
        const tags: string[] = [];
        if (item.mathsRequired) {
          tags.push('Maths required');
        }
        if (item.chanceSummary) {
          tags.push(item.chanceSummary);
        } else if (item.chanceLabel) {
          tags.push(`Chance: ${item.chanceLabel}`);
        }
        const suffix = tags.length > 0 ? ` [${tags.join(' | ')}]` : '';
        const altFirstPickId = model.altFirstPickDisplay?.activeFirstPickId ?? null;
        const isFirstPick =
          altFirstPickId !== null &&
          (item.programIds
            ? item.programIds.includes(altFirstPickId)
            : item.programId === altFirstPickId);
        writeNumberedItemWithBadges(
          `${item.rank}.`,
          item.programName,
          suffix,
          item.subjectBadges,
          item.portalNote ? 1.5 : 3,
          isFirstPick ? COLOR_DARK_BLUE_FIRST_PICK : COLOR_BLACK,
          isFirstPick ? 'bold' : 'normal'
        );
        if (item.portalNote) {
          writeWrappedParagraph(item.portalNote, {
            x: MARGIN_X + 40,
            fontSize: 9,
            style: 'italic',
            color: COLOR_MUTED,
            lineHeight: 12,
            spaceAfter: 3,
          });
        }
      }
    }

    if (model.altFirstPickDisplay?.showDarkBlueLegend) {
      y += 2;
      writeFirstPickLegendLine();
    }

    writePriorityColorLegend(true);

    if (model.altFirstPickDisplay?.freezeNote) {
      y += 3;
      writeWrappedParagraph(model.altFirstPickDisplay.freezeNote, {
        fontSize: 10.5,
        style: 'bold',
        color: COLOR_DARK_BLUE_FIRST_PICK,
        spaceAfter: 6,
      });
    }

    if (model.altTopPickDisplacedNote) {
      y += 2;
      ensureSpace(32);
      pdf.setFillColor(254, 243, 199);
      pdf.setDrawColor(245, 158, 11);
      pdf.setLineWidth(0.5);
      const boxLines = pdf.splitTextToSize(model.altTopPickDisplacedNote, CONTENT_W - 16);
      const boxH = boxLines.length * 11 + 10;
      pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 3, 3, 'FD');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(146, 64, 14);
      pdf.text(boxLines, MARGIN_X + 8, y + 12);
      y += boxH + 6;
    }

    y += 10;
  }

  if (model.customNotice && model.customNotice.position === 'after_preferences') {
    writeCustomAdminNoticeBox(model.customNotice);
  }

  if (!isBeforeExam) {
  // =====================================================================
  // 3. WHEN TO FREEZE OR FLOAT (STANDARD COUNSELLING GUIDE)
  // =====================================================================
  writeSectionHeading('WHEN TO FREEZE OR FLOAT', 95);

  writeWrappedParagraph(
    'During IISER counselling, seat allotment progresses according to your preference order and seat availability. Since newer campuses and less-preferred programs generally close at lower ranks, many students first receive offers from institutes appearing lower in their preference list (commonly IISER Berhampur, IISER Tirupati, Economics programs, etc.) before potentially moving upward in later rounds.',
    { spaceAfter: 4 }
  );

  writeWrappedParagraph(
    'If you receive a seat offer, you must first pay the Seat Acceptance Fee (SAF) to remain in the counselling process:',
    { spaceAfter: 4 }
  );

  writeBulletItem(`${currencySign}${model.safGeneral.toLocaleString('en-IN')} for General / EWS / OBC-NCL / PwD / KM candidates`, 2.5);
  writeBulletItem(`${currencySign}${model.safReserved.toLocaleString('en-IN')} for SC / ST candidates`, 4);

  {
    const safNoticeText =
      "Important Notice: We do not guide, advise, or take responsibility for any student fee payment. Paying the Seat Acceptance Fee (SAF) to retain an allotted seat is entirely the student's own decision. Please verify the exact, latest fee amounts directly on the official website (iiseradmission.in) before making any payment.";
    const padX = 10;
    const padY = 8;
    const fontSize = 9.5;
    const lineH = 12.8;
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(fontSize);
    const noticeLines = pdf.splitTextToSize(safNoticeText, CONTENT_W - padX * 2) as string[];
    const boxH = padY * 2 + noticeLines.length * lineH - 3;
    ensureSpace(boxH + 8);
    pdf.setFillColor(254, 242, 242); // #FEF2F2
    pdf.setDrawColor(254, 202, 202); // #FECACA
    pdf.setLineWidth(1);
    pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 4, 4, 'FD');
    pdf.setTextColor(220, 38, 38); // #DC2626
    let ty = y + padY + fontSize - 1.5;
    for (const nl of noticeLines) {
      pdf.text(nl, MARGIN_X + padX, ty);
      ty += lineH;
    }
    y += boxH + 7;
    pdf.setTextColor(...COLOR_BLACK);
    pdf.setFont(fontFamily, 'normal');
  }

  writeWrappedParagraph(
    'Failure to pay the SAF within the prescribed deadline will result in cancellation of the offered seat and removal from subsequent counselling rounds.',
    { spaceAfter: 4 }
  );

  writeWrappedParagraph('After paying the SAF, you may choose one of the following options:', {
    spaceAfter: 5,
  });

  ensureSpace(48);
  writeWrappedParagraph('FREEZE', { fontSize: 11, style: 'bold', spaceAfter: 3 });
  writeBulletItem('Choose FREEZE if you are satisfied with the currently allotted institute/program.', 2.5);
  writeBulletItem('Your seat becomes final.', 2.5);
  writeBulletItem('You will not participate in any further counselling rounds.', 2.5);
  writeBulletItem('No further upgrades will be considered.', 5);

  ensureSpace(48);
  writeWrappedParagraph('FLOAT', { fontSize: 11, style: 'bold', spaceAfter: 3 });
  writeBulletItem(
    'Choose FLOAT if you wish to keep your current seat while remaining eligible for higher preferences listed above it in your preference order.',
    2.5
  );
  writeBulletItem('Your current seat remains protected.', 2.5);
  writeBulletItem(
    'In subsequent rounds, you may be upgraded to a higher-preference institute/program if a vacancy becomes available.',
    2.5
  );
  writeBulletItem('If you are upgraded, you give up your earlier seat.', 2.5);
  writeBulletItem(
    'Important: FLOAT is NOT a one-time setting. You must log in and actively re-select FLOAT (or FREEZE) in EVERY subsequent counselling round after each allotment; missing one round risks automatic withdrawal/cancellation.',
    2.5
  );
  writeBulletItem(
    'Continue confirming FLOAT round-by-round until you receive a satisfactory allotment and choose FREEZE (or reach the final round).',
    6
  );

  writeMixedBoldLeadParagraph(
    'NSICGP Recommendation:',
    'In most cases, students should choose FLOAT unless they have already received their preferred institute/program and are completely satisfied with the allotment. This maximizes the possibility of securing the highest preference available at your rank while keeping the currently allotted seat safe.',
    5
  );

  // Item 2: Float/Freeze notice line
  ensureSpace(28);
  pdf.setDrawColor(...COLOR_HEADING);
  pdf.setLineWidth(0.5);
  pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
  y += 10;
  if (model.counsellingNoticeLine.includes(model.admissionsUrl)) {
    const [beforeUrl, afterUrl] = model.counsellingNoticeLine.split(model.admissionsUrl);
    const runs: PdfTextRun[] = [];
    if (beforeUrl) runs.push({ text: beforeUrl, color: COLOR_HEADING, style: 'normal' });
    runs.push({ text: model.admissionsUrl, color: COLOR_LINK, style: 'normal', url: model.admissionsUrl });
    if (afterUrl) runs.push({ text: afterUrl, color: COLOR_HEADING, style: 'normal' });
    writeWrappedRuns(runs, MARGIN_X, CONTENT_W, 9.5, 13.5, 6);
  } else {
    writeWrappedParagraph(model.counsellingNoticeLine, {
      fontSize: 9.5,
      style: 'normal',
      color: COLOR_HEADING,
      spaceAfter: 6,
    });
  }
  pdf.line(MARGIN_X, y - 2, PAGE_W - MARGIN_X, y - 2);
  y += 10;

  // =====================================================================
  writeSectionHeading('COLLEGE-SPECIFIC JUSTIFICATIONS', 75);

  const ELIGIBILITY_URL =
    model.eligibilityUrl && model.eligibilityUrl.trim()
      ? model.eligibilityUrl.trim()
      : 'https://www.iiseradmission.in/eligibility';
  for (const entry of model.justifications) {
    if (!entry.eligibleMaths) {
      const runs: PdfTextRun[] = [
        { text: entry.programName, color: COLOR_RED, style: 'bold' },
        { text: ' (Not eligible: needs Class 12 Maths): ', color: COLOR_RED, style: 'normal' },
      ];
      if (entry.body.includes(ELIGIBILITY_URL)) {
        const [beforeUrl, afterUrl] = entry.body.split(ELIGIBILITY_URL);
        if (beforeUrl) runs.push({ text: beforeUrl, color: COLOR_BLACK, style: 'normal' });
        runs.push({ text: ELIGIBILITY_URL, color: COLOR_LINK, style: 'normal', url: ELIGIBILITY_URL });
        if (afterUrl) runs.push({ text: afterUrl, color: COLOR_BLACK, style: 'normal' });
      } else {
        runs.push({ text: entry.body, color: COLOR_BLACK, style: 'normal' });
      }
      writeNumberedRuns(`${entry.rank}.`, runs, 6);
    } else if (/https?:\/\/[^\s)]+/.test(entry.body)) {
      const runs: PdfTextRun[] = [
        { text: `${entry.programName}: `, color: COLOR_BLACK, style: 'bold' },
      ];
      const parts = entry.body.split(/(https?:\/\/[^\s)]+)/g);
      for (const part of parts) {
        if (!part) continue;
        if (/^https?:\/\//.test(part)) {
          const cleanUrl = part.replace(/[.,;]+$/, '');
          const trailingPunct = part.slice(cleanUrl.length);
          runs.push({ text: cleanUrl, color: COLOR_LINK, style: 'normal', url: cleanUrl });
          if (trailingPunct) runs.push({ text: trailingPunct, color: COLOR_BLACK, style: 'normal' });
        } else {
          runs.push({ text: part, color: COLOR_BLACK, style: 'normal' });
        }
      }
      writeNumberedRuns(`${entry.rank}.`, runs, 6);
    } else {
      writeNumberedItem(`${entry.rank}.`, `${entry.programName}: ${entry.body}`, 6);
    }
  }

  y += 10;

  // =====================================================================
  // 5. FINAL COUNSELLING ADVICE
  // =====================================================================
  writeSectionHeading('FINAL COUNSELLING ADVICE', 70);
  for (const para of model.counsellingAdviceParas) {
    writeWrappedParagraph(para, { spaceAfter: 6 });
  }
  y += 8;

  // =====================================================================
  // 6. FINAL CAREER ADVICE
  // =====================================================================
  writeSectionHeading('FINAL CAREER ADVICE', 70);
  for (const para of model.careerAdviceParas) {
    writeWrappedParagraph(para, { spaceAfter: 6 });
  }
  y += 8;

  // =====================================================================
  // 7. YOUR QUIZ ANSWERS AND REPORT SUMMARY (CURRENT SECTIONS PRESERVED)
  // =====================================================================
  writeSectionHeading('YOUR QUIZ ANSWERS AND SUMMARY', 75);

  if (model.notices.length > 0 || model.nirfReminder) {
    ensureSpace(44);
    writeWrappedParagraph('What We Noticed', { fontSize: 12, style: 'bold', spaceAfter: 4 });
    for (const notice of model.notices) {
      writeBulletItem(notice, 2.5);
    }
    if (model.nirfReminder) {
      writeBulletItem('Check the latest NIRF list at nirfindia.org before final locking.', 2.5);
    }
    y += 6;
  }

  ensureSpace(64);
  writeWrappedParagraph('Your Top 3', { fontSize: 12, style: 'bold', spaceAfter: 4 });
  for (let i = 0; i < model.top3Highlights.length; i++) {
    const item = model.top3Highlights[i];
    if (!item.eligibleMaths) {
      ensureSpace(16);
      writeWrappedRuns(
        [
          { text: `#${i + 1} `, color: COLOR_BLACK, style: 'bold' },
          { text: item.programName, color: COLOR_RED, style: 'bold' },
          { text: ' — Not eligible: needs Class 12 Maths', color: COLOR_RED, style: 'normal' },
        ],
        MARGIN_X,
        CONTENT_W,
        11,
        15.4,
        1.5
      );
    } else {
      const chanceText = item.chanceSummary
        ? ` (${item.chanceSummary})`
        : item.chanceLabel
          ? ` (Chance: ${item.chanceLabel})`
          : '';
      writeWrappedParagraph(`#${i + 1} ${item.programName}${chanceText}`, {
        fontSize: 11,
        style: 'bold',
        spaceAfter: 1.5,
      });
    }
    writeWrappedParagraph(item.reasons.join(' '), {
      x: MARGIN_X + 14,
      fontSize: 10.5,
      color: COLOR_HEADING,
      spaceAfter: 5,
    });
  }
  y += 4;

  ensureSpace(50);
  writeWrappedParagraph('Your Quiz Answers', { fontSize: 12, style: 'bold', spaceAfter: 5 });
  writeQuizAnswersBlock();

  if (model.studentNotes) {
    y += 4;
    ensureSpace(44);
    writeWrappedParagraph('Your Questions / Notes', { fontSize: 12, style: 'bold', spaceAfter: 3 });
    writeWrappedParagraph(model.studentNotes, { spaceAfter: 6 });
  }

  y += 4;
  ensureSpace(50);
  writeWrappedParagraph('Counselling Next Steps', { fontSize: 12, style: 'bold', spaceAfter: 4 });
  for (const tip of model.roundTips) {
    writeBulletItem(tip, 3);
  }

  y += 4;
  ensureSpace(50);
  writeWrappedParagraph('Document Checklist', { fontSize: 12, style: 'bold', spaceAfter: 4 });
  for (const docItem of model.documentChecklist) {
    writeBulletItem(`[ ] ${docItem}`, 2.5);
  }

  if (model.deadlines.length > 0) {
    y += 4;
    ensureSpace(44);
    writeWrappedParagraph('Key Counselling Milestones', { fontSize: 12, style: 'bold', spaceAfter: 4 });
    for (const d of model.deadlines) {
      writeBulletItem(`${d.label}: ${d.dateText}`, 2.5);
    }
  }

  y += 10;

  // =====================================================================
  // 8. OTHER INSTITUTIONS ACCEPTING IAT SCORES
  // =====================================================================
  writeSectionHeading('IMPORTANT NOTE REGARDING OTHER INSTITUTIONS ACCEPTING IAT SCORES', 75);

  for (let i = 0; i < model.otherInstClauses.length; i++) {
    writeNumberedItem(`${i + 1}.`, model.otherInstClauses[i], 4);
  }

  y += 10;
  }

  if (isBeforeExam) {
    writeSectionHeading('YOUR QUIZ ANSWERS', 65);
    writeQuizAnswersBlock();
    y += 10;
  }

  // =====================================================================
  // 9. TERMS & CONDITIONS AND DISCLAIMER
  // =====================================================================
  writeSectionHeading('TERMS & CONDITIONS AND DISCLAIMER', 80);

  writeWrappedParagraph(
    'This IATX Edge / NSICGP (Netaji Subhas IISER Counselling Guide Premium) advisory report is generated from the quiz inputs provided in the app under the following advisory terms:',
    { spaceAfter: 5 }
  );

  for (let i = 0; i < model.termsClauses.length; i++) {
    writeNumberedItem(`${i + 1}.`, model.termsClauses[i], 4);
  }

  writeWrappedParagraph(
    "NSICGP is a guidance initiative intended to assist students in making informed decisions. Admission to any institution is determined solely by official counselling authorities and the student's eligibility, rank, category, verified documents, and choices.",
    { spaceAfter: 10 }
  );

  pdf.setFont(fontFamily, 'bold');
  pdf.setFontSize(11);
  const disclaimerLineH = Math.round(11 * 1.42 * 10) / 10;
  const disclaimerHeadingLines = pdf.splitTextToSize(model.disclaimerHeading, CONTENT_W) as string[];
  const disclaimerParaLines = model.disclaimerParagraphs.reduce(
    (sum, p) => sum + (pdf.splitTextToSize(p, CONTENT_W) as string[]).length,
    0
  );
  const disclaimerBlockHeight =
    disclaimerHeadingLines.length * disclaimerLineH +
    5 +
    disclaimerParaLines * disclaimerLineH +
    Math.max(0, model.disclaimerParagraphs.length - 1) * 5;
  ensureSpace(Math.min(disclaimerBlockHeight, MAX_Y - BODY_TOP_CONTINUATION));
  writeWrappedParagraph(model.disclaimerHeading, {
    fontSize: 11,
    style: 'bold',
    color: COLOR_DARK_RED,
    spaceAfter: 5,
  });
  for (let i = 0; i < model.disclaimerParagraphs.length; i++) {
    writeWrappedParagraph(model.disclaimerParagraphs[i], {
      fontSize: 11,
      style: 'bold',
      color: COLOR_DARK_RED,
      spaceAfter: i === model.disclaimerParagraphs.length - 1 ? 12 : 5,
    });
  }

  // =====================================================================
  // 10. IMPORTANT LINKS (CLICKABLE URLS)
  // =====================================================================
  writeSectionHeading('IMPORTANT LINKS', 75);

  for (const item of model.importantLinks) {
    ensureSpace(22);
    pdf.setFont(fontFamily, 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_BLACK);
    const labelStr = `${item.label}: `;
    pdf.text(labelStr, MARGIN_X, y);
    const labelWidth = pdf.getTextWidth(labelStr);

    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(...COLOR_LINK);
    const remWidth = PAGE_W - MARGIN_X - (MARGIN_X + labelWidth);
    if (pdf.getTextWidth(item.url) <= remWidth) {
      pdf.textWithLink(item.url, MARGIN_X + labelWidth, y, { url: item.url });
      y += 17;
    } else {
      y += 15;
      pdf.textWithLink(item.url, MARGIN_X + 14, y, { url: item.url });
      y += 17;
    }
  }

  if (model.customNotice && model.customNotice.position === 'footer') {
    y += 8;
    writeCustomAdminNoticeBox(model.customNotice);
  }

  // =====================================================================
  // STAMP PAGE FOOTERS WITH FINAL PAGE COUNT
  // =====================================================================
  const totalPages = pdf.getNumberOfPages();
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    pdf.setPage(pageNum);
    pdf.setFont(fontFamily, 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...COLOR_MUTED);
    pdf.text(
      `Page ${pageNum} of ${totalPages}  ·  Estimate, not a guarantee. Living in a state gives no admission advantage.`,
      MARGIN_X,
      FOOTER_Y
    );
  }

  return {
    pdf,
    filename: model.filename,
  };
}

/**
 * Creates a PDF Blob URL for in-app preview inside the modal (avoids blocked window.open).
 */
export async function createDeciderPdfBlobUrl(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<{ blobUrl: string; filename: string }> {
  const { pdf, filename } = await buildDeciderPdf(params);
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return { blobUrl, filename };
}

/**
 * Downloads the generated A4 PDF report directly (uses blob URL fallback on mobile browsers if needed).
 */
export async function downloadDeciderPdf(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<void> {
  const { pdf, filename } = await buildDeciderPdf(params);
  pdf.save(filename);
}

/**
 * Downloads a PDF built strictly from a pre-built DeciderReportModel (e.g. locked snapshot).
 */
export async function downloadDeciderPdfFromModel(model: DeciderReportModel): Promise<void> {
  const { pdf, filename } = await buildDeciderPdfFromModel(model);
  pdf.save(filename);
}

/**
 * Builds the PDF once, triggers browser download from that exact Blob,
 * and returns the Blob so archival reuses the byte-identical generated PDF.
 */
export async function downloadAndReturnDeciderPdfBlob(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
  customPdfNotice?: CustomPdfNotice | null;
  includeVerifiedStamp?: boolean;
}): Promise<{ blob: Blob; filename: string }> {
  const { pdf, filename } = await buildDeciderPdf(params);
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  }
  return { blob, filename };
}

