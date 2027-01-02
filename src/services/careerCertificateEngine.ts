import { CAREER_CERT_SEAL_URL } from './career';

export interface CertificateRenderPayload {
  certificateId: string;
  issueDateLabel: string;
  studentName: string;
  trackType: 'internship' | 'workshop';
  trackTitle: string;
  customCertificateText: string;
  /** Protected E-signature PNG data URL (ONLY supplied for issued certificates). */
  signatureDataUrl?: string | null;
}

const CANVAS_W = 1600;
const CANVAS_H = 1131; // A4 landscape ratio

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Draws the exact IATX IX squircle logo WITHOUT any TM mark. */
function drawIxLogoWithoutTm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 120;
  ctx.scale(s, s);

  // Squircle clip path
  ctx.beginPath();
  ctx.moveTo(60, 4);
  ctx.bezierCurveTo(95, 4, 116, 14, 116, 60);
  ctx.bezierCurveTo(116, 106, 95, 116, 60, 116);
  ctx.bezierCurveTo(25, 116, 4, 106, 4, 60);
  ctx.bezierCurveTo(4, 14, 25, 4, 60, 4);
  ctx.closePath();
  ctx.clip();

  // Base obsidian black
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 120, 120);

  // Top-right cobalt glow
  const tr = ctx.createRadialGradient(101, 12, 0, 101, 12, 72);
  tr.addColorStop(0, 'rgba(15, 75, 255, 1)');
  tr.addColorStop(0.28, 'rgba(0, 44, 255, 0.96)');
  tr.addColorStop(0.56, 'rgba(0, 22, 154, 0.58)');
  tr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = tr;
  ctx.fillRect(0, 0, 120, 120);

  // Bottom-left cobalt glow
  const bl = ctx.createRadialGradient(17, 106, 0, 17, 106, 74);
  bl.addColorStop(0, 'rgba(45, 111, 255, 1)');
  bl.addColorStop(0.22, 'rgba(0, 54, 255, 0.98)');
  bl.addColorStop(0.52, 'rgba(0, 26, 168, 0.62)');
  bl.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bl;
  ctx.fillRect(0, 0, 120, 120);

  // Sharp flat-ended geometric "IX" (NO TM!)
  const textGrad = ctx.createLinearGradient(60, 41, 60, 81);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.6, '#f4f7ff');
  textGrad.addColorStop(1, '#dce5ff');
  ctx.fillStyle = textGrad;

  // I
  ctx.fillRect(26, 41, 15, 40);
  // X
  ctx.beginPath();
  ctx.moveTo(46, 41);
  ctx.lineTo(59.5, 41);
  ctx.lineTo(95, 81);
  ctx.lineTo(81.5, 81);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(81.5, 41);
  ctx.lineTo(95, 41);
  ctx.lineTo(59.5, 81);
  ctx.lineTo(46, 81);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRotatedRoundRect(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angleDeg: number,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the distinct left-edge modular geometric illustration ribbon (260 × 1035 coords)
 * matching CertificateCard.tsx pixel-for-pixel.
 */
function drawCertificateLeftRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  trackType: 'internship' | 'workshop'
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(w / 260, h / 1035);

  if (trackType === 'internship') {
    // Deep navy base
    ctx.fillStyle = '#0c1644';
    ctx.fillRect(0, 0, 260, 1035);

    // Band 1 (y: 0..235): Teal vertical columns + cyan stepped architecture
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, 130, 235);
    drawRoundedRect(ctx, 18, 0, 18, 205, 9);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    drawRoundedRect(ctx, 52, 0, 18, 168, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    drawRoundedRect(ctx, 86, 0, 18, 214, 9);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(130, 0, 130, 145);
    ctx.fillStyle = '#0c1644';
    ctx.beginPath();
    ctx.moveTo(130, 0);
    ctx.lineTo(218, 0);
    ctx.lineTo(218, 44);
    ctx.lineTo(176, 44);
    ctx.lineTo(176, 92);
    ctx.lineTo(130, 92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(195, 145, 65, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(195, 190, 65, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Band 2 (y: 235..500): Orbital compass reticle + golden directional starburst
    ctx.fillStyle = '#0c1644';
    ctx.fillRect(0, 235, 260, 265);
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(76, 356, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(76, 356, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(76, 356, 7, 0, Math.PI * 2);
    ctx.fill();

    drawRotatedRoundRect(ctx, 192, 358, 0, -5, -44, 10, 88, 3, '#f59e0b');
    drawRotatedRoundRect(ctx, 192, 358, 0, -44, -5, 88, 10, 3, '#f59e0b');
    drawRotatedRoundRect(ctx, 192, 358, 45, -4, -38, 8, 76, 2, '#fbbf24');
    drawRotatedRoundRect(ctx, 192, 358, -45, -4, -38, 8, 76, 2, '#fbbf24');
    ctx.fillStyle = '#0c1644';
    ctx.beginPath();
    ctx.arc(192, 358, 10, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal accent beam
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 476, 260, 24);

    // Band 3 (y: 500..770): Career ladder chevrons + vertical pillar bridge
    ctx.fillStyle = '#16245c';
    ctx.fillRect(0, 500, 130, 270);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(130, 575);
    ctx.lineTo(0, 650);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.lineTo(130, 695);
    ctx.lineTo(0, 770);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(130, 575);
    ctx.lineTo(130, 695);
    ctx.lineTo(62, 635);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(130, 500, 130, 270);
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(130, 500);
    ctx.lineTo(260, 500);
    ctx.lineTo(260, 635);
    ctx.arc(195, 635, 65, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(195, 585, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(195, 770, 65, Math.PI, Math.PI * 2, false);
    ctx.closePath();
    ctx.fill();

    // Band 4 (y: 770..1035): Sweeping concentric base arches + geometric prism grid
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 770, 130, 265);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 905);
    ctx.arc(130, 905, 130, Math.PI, Math.PI * 1.5, false);
    ctx.lineTo(130, 905);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, 1035);
    ctx.arc(130, 1035, 130, Math.PI, Math.PI * 1.5, false);
    ctx.lineTo(130, 1035);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#081033';
    ctx.fillRect(130, 770, 130, 265);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(130, 770);
    ctx.lineTo(260, 770);
    ctx.lineTo(130, 902);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(130, 902);
    ctx.lineTo(260, 902);
    ctx.lineTo(130, 1035);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(260, 770);
    ctx.lineTo(260, 902);
    ctx.lineTo(195, 836);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(260, 902);
    ctx.lineTo(260, 1035);
    ctx.lineTo(195, 968);
    ctx.closePath();
    ctx.fill();
  } else {
    // Deep plum-indigo ground
    ctx.fillStyle = '#23113c';
    ctx.fillRect(0, 0, 260, 1035);

    // Band 1 (y: 0..235): Kinetic studio diagonal stripes + stacked bowls
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, 134, 235);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(44, 0);
    ctx.lineTo(0, 72);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(74, 0);
    ctx.lineTo(118, 0);
    ctx.lineTo(0, 194);
    ctx.lineTo(0, 122);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#23113c';
    ctx.beginPath();
    ctx.moveTo(134, 36);
    ctx.lineTo(134, 108);
    ctx.lineTo(56, 235);
    ctx.lineTo(12, 235);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(134, 158);
    ctx.lineTo(134, 235);
    ctx.lineTo(88, 235);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath();
    ctx.moveTo(134, 22);
    ctx.lineTo(260, 22);
    ctx.lineTo(260, 112);
    ctx.lineTo(188, 112);
    ctx.lineTo(188, 66);
    ctx.lineTo(134, 66);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(197, 112, 63, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#14b8a6';
    ctx.beginPath();
    ctx.arc(197, 176, 63, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // Band 2 (y: 235..510): Coral maker ring + yellow 10-ray studio rosette
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(72, 368, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#23113c';
    ctx.beginPath();
    ctx.arc(72, 368, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(72, 368, 9, 0, Math.PI * 2);
    ctx.fill();

    const petalAngles = [0, 36, 72, 108, 144];
    petalAngles.forEach((deg, idx) => {
      ctx.save();
      ctx.translate(190, 368);
      ctx.rotate((deg * Math.PI) / 180);
      ctx.fillStyle = idx % 2 === 0 ? '#facc15' : '#f97316';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#23113c';
    ctx.beginPath();
    ctx.arc(190, 368, 14, 0, Math.PI * 2);
    ctx.fill();

    // Band 3 (y: 510..790): Interlocking Swiss workshop curves
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, 510);
    ctx.arc(0, 638, 128, -Math.PI / 2, 0, false);
    ctx.lineTo(0, 638);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(128, 638);
    ctx.arc(260, 638, 132, Math.PI, Math.PI * 1.5, false);
    ctx.lineTo(260, 638);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#23113c';
    ctx.beginPath();
    ctx.moveTo(174, 638);
    ctx.arc(260, 638, 84, Math.PI, Math.PI * 1.5, false);
    ctx.lineTo(260, 638);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(130, 638, 130, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#14b8a6';
    ctx.beginPath();
    ctx.arc(130, 638, 66, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    drawRoundedRect(ctx, 44, 746, 172, 22, 11);
    ctx.fillStyle = '#8b5cf6';
    ctx.fill();

    // Band 4 (y: 790..1035): Marigold leaf + Bauhaus triangle mosaic
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 790, 130, 245);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, 1035);
    ctx.bezierCurveTo(0, 910, 38, 825, 130, 790);
    ctx.bezierCurveTo(130, 915, 92, 1000, 0, 1035);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(130, 790);
    ctx.lineTo(260, 790);
    ctx.lineTo(130, 912);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(130, 912);
    ctx.lineTo(260, 912);
    ctx.lineTo(130, 1035);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(260, 790);
    ctx.lineTo(260, 912);
    ctx.lineTo(195, 851);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(260, 912);
    ctx.lineTo(260, 1035);
    ctx.lineTo(195, 974);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

async function renderCertificateCanvas(
  payload: CertificateRenderPayload
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with system fallback
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas context');

  // 1. Deep dark obsidian/navy outer frame
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // 2. Colorful sweeping ribbons inspired by landscape certificate template
  // Top-left cyan/blue wave
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(460, 0);
  ctx.bezierCurveTo(320, 120, 160, 260, 0, 520);
  ctx.closePath();
  ctx.fill();

  // Top-right warm amber wave
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(520, 0);
  ctx.bezierCurveTo(860, 180, 1260, 180, 1600, 0);
  ctx.lineTo(1600, 260);
  ctx.bezierCurveTo(1360, 210, 960, 240, 520, 0);
  ctx.closePath();
  ctx.fill();

  // Right-side indigo/violet arc
  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.moveTo(1600, 210);
  ctx.bezierCurveTo(1410, 390, 1410, 740, 1600, 900);
  ctx.lineTo(1600, 210);
  ctx.closePath();
  ctx.fill();

  // Bottom-left pink/rose ribbon
  ctx.fillStyle = '#ec4899';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.bezierCurveTo(120, 780, 120, 960, 300, 1131);
  ctx.lineTo(0, 1131);
  ctx.closePath();
  ctx.fill();

  // Bottom-center-right cobalt + emerald ribbons
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.moveTo(320, 1131);
  ctx.bezierCurveTo(640, 960, 980, 960, 1340, 1131);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(1180, 1131);
  ctx.bezierCurveTo(1340, 990, 1480, 960, 1600, 900);
  ctx.lineTo(1600, 1131);
  ctx.closePath();
  ctx.fill();

  // 3. Crisp white inner landscape sheet
  const padX = 56;
  const padY = 48;
  const sheetW = CANVAS_W - padX * 2;
  const sheetH = CANVAS_H - padY * 2;
  const ribbonW = 260;
  const bodyX = padX + ribbonW;
  const bodyW = sheetW - ribbonW;
  const bodyCenterX = bodyX + bodyW / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  drawRoundedRect(ctx, padX, padY, sheetW, sheetH, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Clipped inner landscape surface: Left geometric stripe + Right subtle radial wash
  ctx.save();
  drawRoundedRect(ctx, padX, padY, sheetW, sheetH, 28);
  ctx.clip();

  // Right body background wash
  const baseWash = ctx.createLinearGradient(bodyX, padY, bodyX + bodyW, padY + sheetH);
  baseWash.addColorStop(0, '#ffffff');
  baseWash.addColorStop(0.5, '#f9fbff');
  baseWash.addColorStop(1, '#ffffff');
  ctx.fillStyle = baseWash;
  ctx.fillRect(bodyX, padY, bodyW, sheetH);

  const cornerTints: Array<{ x: number; y: number; r: number; rgba: string }> = [
    { x: bodyX, y: padY, r: 540, rgba: 'rgba(14, 165, 233, 0.09)' },
    { x: bodyX + bodyW, y: padY, r: 520, rgba: 'rgba(245, 158, 11, 0.09)' },
    { x: bodyX, y: padY + sheetH, r: 480, rgba: 'rgba(236, 72, 153, 0.07)' },
    { x: bodyX + bodyW, y: padY + sheetH, r: 540, rgba: 'rgba(16, 185, 129, 0.09)' },
  ];
  for (const tint of cornerTints) {
    const grad = ctx.createRadialGradient(tint.x, tint.y, 0, tint.x, tint.y, tint.r);
    grad.addColorStop(0, tint.rgba);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bodyX, padY, bodyW, sheetH);
  }

  // Distinct geometric illustration ribbon on left side
  drawCertificateLeftRibbon(ctx, padX, padY, ribbonW, sheetH, payload.trackType);

  // Crisp divider line on right edge of illustration ribbon
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bodyX, padY);
  ctx.lineTo(bodyX, padY + sheetH);
  ctx.stroke();

  // Giant ultra-bold, ultra-low-opacity INTERNSHIP / WORKSHOP text in top-left & top-right corners
  const bgCornerLabel = payload.trackType === 'internship' ? 'INTERNSHIP' : 'WORKSHOP';
  ctx.save();
  ctx.beginPath();
  ctx.rect(bodyX, padY, bodyW, sheetH);
  ctx.clip();
  ctx.font = '900 116px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.036)';
  ctx.textAlign = 'left';
  ctx.fillText(bgCornerLabel, bodyX + 14, padY + 108);
  ctx.textAlign = 'right';
  ctx.fillText(bgCornerLabel, bodyX + bodyW - 14, padY + 202);
  ctx.restore();

  ctx.restore();

  // Subtle inner hairline frame around certificate body
  drawRoundedRect(ctx, bodyX + 18, padY + 18, bodyW - 36, sheetH - 36, 18);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Faint corner directional ticks tucked inside hairline border
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.055)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'square';
  const bx1 = bodyX + 32;
  const by1 = padY + 32;
  const bx2 = bodyX + bodyW - 32;
  const by2 = padY + sheetH - 32;
  const al = 16;
  const cornerArrows: Array<[number, number, number, number]> = [
    [bx1, by1, 1, 1],
    [bx2, by1, -1, 1],
    [bx1, by2, 1, -1],
    [bx2, by2, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of cornerArrows) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx * al, cy + dy * al);
    ctx.moveTo(cx + dx * (al - 9), cy + dy * al);
    ctx.lineTo(cx + dx * al, cy + dy * al);
    ctx.lineTo(cx + dx * al, cy + dy * (al - 9));
    ctx.stroke();
  }
  ctx.restore();

  // 4. Top metadata row (Certificate ID left, Issue Date right)
  ctx.font = '600 20px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(`Certificate ${payload.certificateId}`, bodyX + 44, padY + 66);

  ctx.textAlign = 'right';
  ctx.fillText(`Issued ${payload.issueDateLabel}`, bodyX + bodyW - 44, padY + 66);

  // 5. Center Brand Lockup: IX Logo (NO TM) + IATX Edge (NO TM)
  const logoSize = 58;
  ctx.font = '700 42px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const brandText = 'IATX Edge';
  const brandTextW = ctx.measureText(brandText).width;
  const lockupGap = 16;
  const lockupW = logoSize + lockupGap + brandTextW;
  const lockupX = bodyCenterX - lockupW / 2;
  const lockupY = padY + 114;

  drawIxLogoWithoutTm(ctx, lockupX, lockupY, logoSize);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(brandText, lockupX + logoSize + lockupGap, lockupY + logoSize / 2 + 2);
  ctx.textBaseline = 'alphabetic';

  // 6. Kicker
  ctx.textAlign = 'center';
  ctx.font = '700 22px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#475569';
  const kicker =
    payload.trackType === 'internship'
      ? 'VIRTUAL INTERNSHIP COMPLETION CERTIFICATE'
      : 'WORKSHOP COMPLETION CERTIFICATE';
  ctx.fillText(kicker, bodyCenterX, padY + 236);

  // 7. Body Statement
  ctx.font = '400 27px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('This is to certify that', bodyCenterX, padY + 334);

  // 8. Recipient Name (dynamic fit)
  let nameFontSize = 74;
  ctx.font = `700 ${nameFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  while (ctx.measureText(payload.studentName).width > bodyW - 180 && nameFontSize > 42) {
    nameFontSize -= 4;
    ctx.font = `700 ${nameFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  }
  ctx.fillStyle = '#0f172a';
  ctx.fillText(payload.studentName, bodyCenterX, padY + 428);

  // Decorative accent underline beneath name
  const underW = Math.min(420, Math.max(200, ctx.measureText(payload.studentName).width * 0.72));
  const underGrad = ctx.createLinearGradient(
    bodyCenterX - underW / 2,
    0,
    bodyCenterX + underW / 2,
    0
  );
  if (payload.trackType === 'internship') {
    underGrad.addColorStop(0, '#0ea5e9');
    underGrad.addColorStop(0.5, '#2563eb');
    underGrad.addColorStop(1, '#10b981');
  } else {
    underGrad.addColorStop(0, '#f97316');
    underGrad.addColorStop(0.5, '#ec4899');
    underGrad.addColorStop(1, '#8b5cf6');
  }
  ctx.fillStyle = underGrad;
  ctx.fillRect(bodyCenterX - underW / 2, padY + 450, underW, 4);

  // 9. Track completion phrase
  ctx.font = '400 26px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(
    payload.trackType === 'internship'
      ? 'has successfully completed the virtual internship:'
      : 'has successfully completed the workshop:',
    bodyCenterX,
    padY + 520
  );

  // 10. Track Title (wrap up to 2 lines)
  ctx.font = '700 44px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#1e293b';
  const titleLines = wrapLines(ctx, payload.trackTitle, bodyW - 150, 2);
  let yCursor = padY + 594;
  for (const line of titleLines) {
    ctx.fillText(line, bodyCenterX, yCursor);
    yCursor += 54;
  }

  // 11. Custom Admin Certificate Text
  if (payload.customCertificateText.trim()) {
    ctx.font = '400 23px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = '#334155';
    const noteLines = wrapLines(ctx, payload.customCertificateText, bodyW - 210, 3);
    yCursor += 18;
    for (const line of noteLines) {
      ctx.fillText(line, bodyCenterX, yCursor);
      yCursor += 33;
    }
  }

  // 12. Footer Area: Verified Seal PNG (left), Division Text (center), Issuer + Protected Signature (right)
  const [sealImg, sigImg] = await Promise.all([
    loadImage(CAREER_CERT_SEAL_URL),
    payload.signatureDataUrl ? loadImage(payload.signatureDataUrl) : Promise.resolve(null),
  ]);
  if (sealImg) {
    const sealSize = 188;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(sealImg, bodyX + 68, CANVAS_H - padY - sealSize - 52, sealSize, sealSize);
    ctx.restore();
  }

  // Center credit
  ctx.textAlign = 'center';
  ctx.font = '500 20px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Issued by the Career & Learning Division', bodyCenterX, CANVAS_H - padY - 126);
  ctx.font = '700 30px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('IATX Edge', bodyCenterX, CANVAS_H - padY - 86);

  // Right signature block
  const sigCenterX = bodyX + bodyW - 180;
  const sigLineY = CANVAS_H - padY - 134;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 108, sigLineY);
  ctx.lineTo(sigCenterX + 108, sigLineY);
  ctx.stroke();

  // Official E-signature PNG drawn ONLY when provided via protected server endpoint
  if (sigImg && sigImg.naturalWidth > 0 && sigImg.naturalHeight > 0) {
    const aspect = sigImg.naturalWidth / sigImg.naturalHeight;
    let drawW = 270;
    let drawH = drawW / aspect;
    if (drawH > 106) {
      drawH = 106;
      drawW = drawH * aspect;
    }
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(sigImg, sigCenterX - drawW / 2, sigLineY - drawH + 10, drawW, drawH);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.font = '700 21px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('CHIEF, IATX Edge', sigCenterX, CANVAS_H - padY - 96);

  return canvas;
}

function safeFilename(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'certificate'
  );
}

/** Downloads a crisp 1600×1131 landscape PNG certificate (stamp PNG loaded lazily inside). */
export async function downloadCertificatePng(
  payload: CertificateRenderPayload
): Promise<void> {
  const canvas = await renderCertificateCanvas(payload);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 1.0)
  );
  if (!blob) throw new Error('Could not generate PNG image');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `anand-iiser-${safeFilename(payload.trackTitle)}-${payload.certificateId}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Downloads a landscape A4 PDF certificate (dynamically imports jsPDF only when clicked). */
export async function downloadCertificatePdf(
  payload: CertificateRenderPayload
): Promise<void> {
  const [canvas, { jsPDF }] = await Promise.all([
    renderCertificateCanvas(payload),
    import('jspdf'),
  ]);

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  pdf.addImage(dataUrl, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
  pdf.save(`anand-iiser-${safeFilename(payload.trackTitle)}-${payload.certificateId}.pdf`);
}
