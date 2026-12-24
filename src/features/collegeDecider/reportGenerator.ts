import type { jsPDF as JsPdfType } from 'jspdf';
import { CHANNEL, publicAsset } from '../../data/channelData';
import { TAG_LABELS } from './programs';
import type {
  DeciderEvaluationResult,
  DeciderSessionState,
  PremiumDeciderContent,
} from './types';

function formatEconomicsLabel(val: string): string {
  switch (val) {
    case 'first_priority':
      return 'First priority';
    case 'interested_with_subjects':
      return 'Interested alongside science';
    case 'backup_only':
      return 'Backup option only';
    case 'no_economics':
      return 'Not interested';
    default:
      return 'Skipped';
  }
}

function formatCdsLabel(val: string): string {
  switch (val) {
    case 'yes_prefer':
      return 'Yes, prefer CDS / Data';
    case 'open_mix':
      return 'Open to both';
    case 'no_pure_science':
      return 'Prefer pure BS-MS';
    default:
      return 'Skipped';
  }
}

function formatBtechFallbackLabel(val: string): string {
  switch (val) {
    case 'take_btech_any':
      return 'Still take Bhopal B.Tech';
    case 'prefer_bsms_instead':
      return 'Prefer BS-MS instead';
    case 'only_desired_branch':
      return 'Only exact B.Tech branch';
    default:
      return 'Skipped';
  }
}

function buildAnswerPairs(session: DeciderSessionState): [string, string][] {
  const { modeA, modeB, mode } = session;
  const subjLabel =
    modeA.primarySubject && modeA.primarySubject !== 'none' && modeA.primarySubject !== 'skip'
      ? TAG_LABELS.find((t) => t.key === modeA.primarySubject)?.label ?? modeA.primarySubject
      : 'Not specified';
  const secLabels = modeA.secondarySubjects
    .map((k) => TAG_LABELS.find((t) => t.key === k)?.short ?? k)
    .join(', ');

  const pairs: [string, string][] = [
    ['Mode', mode === 'after_exam' ? 'After-Exam Counselling' : 'Before-Exam Exploration'],
    ['Class 12 Maths', modeA.hasClass12Maths === 'no' ? 'No' : 'Yes'],
    ['Main Subject', subjLabel],
    ['Other Areas', secLabels || 'Skipped'],
    [
      'Degree Track',
      modeA.degreeTrack === 'bs_ms'
        ? '5-yr BS-MS'
        : modeA.degreeTrack === 'btech'
          ? '4-yr B.Tech'
          : modeA.degreeTrack === 'bs_econ'
            ? '4-yr BS Econ'
            : 'Open to all',
    ],
    ['Economics Track', formatEconomicsLabel(modeA.economicsInterest)],
    ['CDS / Data Track', formatCdsLabel(modeA.cdsPreference)],
    ['B.Tech Off-Branch', formatBtechFallbackLabel(modeA.btechFallback)],
    ['Home State', modeA.homeState || 'Not set'],
    ['Matters More', String(modeA.mattersMore || 'Equal')],
    [
      'NIRF Focus',
      typeof modeA.nirfImportance === 'number' ? `${modeA.nirfImportance} / 5` : 'Skipped',
    ],
  ];

  if (mode === 'before_exam') {
    pairs.push([
      'Expected Marks',
      modeA.expectedMarksBeforeExam.trim()
        ? `${modeA.expectedMarksBeforeExam.trim()} / 240`
        : 'Not reported',
    ]);
  } else {
    pairs.push(['Category', modeB.category || 'Not set']);
    pairs.push([
      'Exact Marks',
      modeB.marks.trim() ? `${modeB.marks.trim()} / 240` : 'Not entered',
    ]);
  }

  return pairs;
}

function loadImageElement(src: string, timeoutMs = 2800): Promise<HTMLImageElement | null> {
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

async function renderSquareOrCirclePng(
  src: string,
  shape: 'circle' | 'rounded'
): Promise<string | null> {
  const img = await loadImageElement(src);
  if (!img) return null;
  try {
    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.save();
    if (shape === 'circle') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
    } else {
      const r = 34;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(size - r, 0);
      ctx.quadraticCurveTo(size, 0, size, r);
      ctx.lineTo(size, size - r);
      ctx.quadraticCurveTo(size, size, size - r, size);
      ctx.lineTo(r, size);
      ctx.quadraticCurveTo(0, size, 0, size - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      ctx.clip();
    }

    // Crop square centered-top for portrait look
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = shape === 'circle' ? Math.max(0, (img.height - minSide) * 0.15) : (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    ctx.restore();

    if (shape === 'circle') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

async function buildDeciderPdf(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
}): Promise<{ pdf: JsPdfType; filename: string }> {
  const { session, evaluation, content } = params;
  const [{ jsPDF }, productLogoDataUrl, faceLogoDataUrl] = await Promise.all([
    import('jspdf'),
    renderSquareOrCirclePng(publicAsset('pwa-192x192.png'), 'rounded'),
    renderSquareOrCirclePng(CHANNEL.mentorAvatarUrl, 'circle'),
  ]);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const displayName = session.modeB.studentName.trim() || 'IAT 2027 Aspirant';
  const modeBadge =
    session.mode === 'after_exam' ? 'After-Exam Counselling' : 'Before-Exam Exploration';

  const drawWatermark = () => {
    try {
      const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
      if (GStateCtor && typeof pdf.setGState === 'function') {
        pdf.setGState(new GStateCtor({ opacity: 0.06 }));
      } else {
        pdf.setTextColor(235, 238, 242);
      }
    } catch {
      pdf.setTextColor(235, 238, 242);
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(34);
    pdf.setTextColor(15, 23, 30);
    for (let wy = 58; wy <= 265; wy += 65) {
      for (let wx = 25; wx <= 170; wx += 80) {
        pdf.text('IATX Edge', wx, wy, { angle: 32 });
      }
    }
    try {
      const GStateCtor = (pdf as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
      if (GStateCtor && typeof pdf.setGState === 'function') {
        pdf.setGState(new GStateCtor({ opacity: 1 }));
      }
    } catch {
      // ignore
    }
  };

  // --- PAGE 1 ---
  drawWatermark();

  // Top dark header bar (NO student name here; left = brand title & mode, right = Product + Creator Face + YouTube logos)
  pdf.setFillColor(15, 23, 30);
  pdf.rect(0, 0, pageW, 28, 'F');

  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('IATX Edge · College Decider Report', 14, 12);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(203, 213, 225);
  pdf.text(`${CHANNEL.name}  ·  ${modeBadge}`, 14, 20.5);

  // Top-right corner: Product Logo (IATX Edge), Creator Face Logo, and YouTube Logo
  const iconSize = 13;
  const prodX = 148;
  const faceX = 164.5;
  const ytX = 181;
  const logoY = 6.5;

  if (productLogoDataUrl) {
    pdf.addImage(productLogoDataUrl, 'PNG', prodX, logoY, iconSize, iconSize);
  } else {
    pdf.setFillColor(37, 99, 235);
    pdf.roundedRect(prodX, logoY, iconSize, iconSize, 2.5, 2.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text('IX', prodX + iconSize / 2, logoY + 8.5, { align: 'center' });
  }

  if (faceLogoDataUrl) {
    pdf.addImage(faceLogoDataUrl, 'PNG', faceX, logoY, iconSize, iconSize);
  } else {
    pdf.setFillColor(51, 65, 85);
    pdf.circle(faceX + iconSize / 2, logoY + iconSize / 2, iconSize / 2, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.text('AJ', faceX + iconSize / 2, logoY + 8, { align: 'center' });
  }

  // Red YouTube badge with crisp white play triangle + clickable channel URL
  const ytH = 9.8;
  const ytY = logoY + (iconSize - ytH) / 2;
  const ytW = 14.5;
  pdf.setFillColor(255, 0, 0);
  pdf.roundedRect(ytX, ytY, ytW, ytH, 2.4, 2.4, 'F');
  pdf.setFillColor(255, 255, 255);
  pdf.triangle(ytX + 5.7, ytY + 2.4, ytX + 5.7, ytY + 7.4, ytX + 10.1, ytY + 4.9, 'F');
  pdf.link(ytX, ytY, ytW, ytH, { url: CHANNEL.channelUrl });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.8);
  pdf.setTextColor(148, 163, 184);
  pdf.text('YouTube', ytX + ytW / 2, logoY + iconSize + 3.6, { align: 'center' });

  // BIG Student Name in the WHITE portion (never in black bar) + Marks line (NO expected rank on PDF!)
  let y = 39;
  pdf.setTextColor(15, 23, 30);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  const nameText = displayName.length > 34 ? `${displayName.slice(0, 33)}…` : displayName;
  pdf.text(nameText, 14, y);

  // Subscriber badge beside name / right aligned in white section
  pdf.setFillColor(15, 23, 30);
  pdf.roundedRect(166, y - 6.2, 30, 7.5, 3.5, 3.5, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.text('SUBSCRIBER', 181, y - 1.2, { align: 'center' });

  y += 6.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(30, 41, 59);

  if (session.mode === 'before_exam') {
    const exp = session.modeA.expectedMarksBeforeExam.trim();
    const expLabel = exp
      ? `Expected Marks (as reported by student): ${exp} / 240`
      : 'Expected Marks (as reported by student): Not reported';
    pdf.text(expLabel, 14, y);
  } else {
    const exact = session.modeB.marks.trim();
    const catPart = session.modeB.category ? `  |  Category: ${session.modeB.category}` : '';
    const marksLabel = exact
      ? `Marks Scored in Exam: ${exact} / 240${catPart}`
      : `Marks Scored in Exam: Not entered${catPart}`;
    pdf.text(marksLabel, 14, y);
  }

  y += 3.5;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.line(14, y, 196, y);
  y += 7;

  // What we noticed
  pdf.setTextColor(15, 23, 30);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.text('What We Noticed', 14, y);
  y += 5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.2);
  pdf.setTextColor(51, 65, 85);
  for (const notice of evaluation.notices) {
    const lines = pdf.splitTextToSize(`• ${notice}`, 182) as string[];
    pdf.text(lines, 14, y);
    y += lines.length * 4.3;
  }
  if (evaluation.nirfReminder) {
    pdf.text('• Check the latest NIRF list at nirfindia.org before final locking.', 14, y);
    y += 4.5;
  }

  y += 3.5;

  // Predicted Top 3 & Why
  pdf.setTextColor(15, 23, 30);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.text('Why Your Predicted Top 3', 14, y);
  y += 4.5;

  const top3 = evaluation.ordered.slice(0, 3);
  for (let i = 0; i < top3.length; i++) {
    const item = top3[i];
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(14, y, 182, 16.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 30);
    const chanceSuffix =
      item.chanceLabel && item.eligibleMaths ? ` · ${item.chanceLabel}` : '';
    pdf.text(
      `#${i + 1} ${item.program.name} (${item.confidencePct}% fit${chanceSuffix})`,
      17,
      y + 5.2
    );

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.7);
    pdf.setTextColor(71, 85, 105);
    const reasonLine = pdf.splitTextToSize(item.reasons.slice(0, 2).join(' '), 176) as string[];
    pdf.text(reasonLine.slice(0, 2), 17, y + 10);
    y += 18.2;
  }

  y += 3;

  // Complete 1-13 Preference Order
  pdf.setTextColor(15, 23, 30);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.text('Predicted Preference Order (1–13)', 14, y);
  y += 4.5;

  for (let i = 0; i < evaluation.ordered.length; i++) {
    const item = evaluation.ordered[i];
    if (i % 2 === 0) {
      pdf.setFillColor(244, 245, 247);
      pdf.rect(14, y - 3.4, 182, 6.8, 'F');
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 30);
    pdf.text(`${String(i + 1).padStart(2, '0')}. ${item.program.name}`, 16, y + 1.1);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.7);
    const statusText = !item.eligibleMaths
      ? 'Needs Class 12 Maths'
      : item.chanceLabel
        ? `${item.confidencePct}% fit · ${item.chanceLabel}`
        : `${item.confidencePct}% fit`;
    pdf.setTextColor(
      !item.eligibleMaths ? 180 : 51,
      !item.eligibleMaths ? 83 : 65,
      !item.eligibleMaths ? 9 : 85
    );
    pdf.text(statusText, 193, y + 1.1, { align: 'right' });
    y += 7.2;
  }

  pdf.setFontSize(8.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Page 1 of 2 · Estimate, not a guarantee. Living in a state gives no admission advantage.',
    14,
    pageH - 9
  );

  // --- PAGE 2 ---
  pdf.addPage();
  drawWatermark();

  let y2 = 18;
  pdf.setTextColor(15, 23, 30);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(`${displayName} · Your Quiz Inputs & Notes`, 14, y2);
  y2 += 7;

  const pairs = buildAnswerPairs(session);
  pdf.setFontSize(9.2);
  for (let i = 0; i < pairs.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = 14 + col * 93;
    const py = y2 + row * 6.8;
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(71, 85, 105);
    pdf.text(`${pairs[i][0]}:`, px, py);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(15, 23, 30);
    pdf.text(pairs[i][1].slice(0, 34), px + 34, py);
  }
  y2 += Math.ceil(pairs.length / 2) * 6.8 + 7;

  if (session.mode === 'after_exam' && session.modeB.notes.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 30);
    pdf.text('Your Questions / Notes', 14, y2);
    y2 += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.2);
    pdf.setTextColor(51, 65, 85);
    const nLines = pdf.splitTextToSize(session.modeB.notes.trim(), 182) as string[];
    pdf.text(nLines.slice(0, 6), 14, y2);
    y2 += Math.min(6, nLines.length) * 4.6 + 6;
  }

  // Counselling Next Steps
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 30);
  pdf.text('Counselling Next Steps', 14, y2);
  y2 += 6;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.2);
  pdf.setTextColor(51, 65, 85);

  const tips = content?.counselling?.roundTips?.length
    ? content.counselling.roundTips
    : [
        'Keep your preference order based purely on genuine academic & personal preference.',
        'Use Float to wait for higher preferences while holding an allotted seat after paying SAF.',
        'Verify 2027 official rules, fees, and dates on iiseradmission.in before taking action.',
      ];

  for (const tip of tips) {
    const lines = pdf.splitTextToSize(`• ${tip}`, 182) as string[];
    pdf.text(lines, 14, y2);
    y2 += lines.length * 4.6 + 1.4;
  }

  if (content?.counselling?.documentChecklist?.length) {
    y2 += 4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 30);
    pdf.text('Document Checklist', 14, y2);
    y2 += 5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(51, 65, 85);
    for (const docItem of content.counselling.documentChecklist.slice(0, 8)) {
      const lines = pdf.splitTextToSize(`[ ] ${docItem}`, 182) as string[];
      pdf.text(lines, 14, y2);
      y2 += lines.length * 4.2;
    }
  }

  y2 += 6;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(15, 23, 30);
  pdf.text('Important Links', 14, y2);
  y2 += 6;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.8);
  pdf.setTextColor(37, 99, 235);
  pdf.textWithLink('IISER Admissions Portal (iiseradmission.in)', 14, y2, {
    url: 'https://iiseradmission.in',
  });
  y2 += 5.5;
  pdf.textWithLink('NIRF Official Rankings (nirfindia.org)', 14, y2, {
    url: 'https://nirfindia.org',
  });
  y2 += 5.5;
  pdf.textWithLink(`${CHANNEL.name} Official YouTube Channel`, 14, y2, {
    url: CHANNEL.channelUrl,
  });

  pdf.setFontSize(8.2);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Page 2 of 2 · Estimate, not a guarantee. Living in a state gives no admission advantage.',
    14,
    pageH - 9
  );

  const safeName = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'student';
  return {
    pdf,
    filename: `iatx-edge-college-decider-${safeName}.pdf`,
  };
}

/**
 * Creates a PDF Blob URL for in-app preview inside the modal (avoids blocked window.open).
 */
export async function createDeciderPdfBlobUrl(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
}): Promise<{ blobUrl: string; filename: string }> {
  const { pdf, filename } = await buildDeciderPdf(params);
  const blob = pdf.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return { blobUrl, filename };
}

/**
 * Downloads the generated A4 PDF report directly.
 */
export async function downloadDeciderPdf(params: {
  session: DeciderSessionState;
  evaluation: DeciderEvaluationResult;
  content: PremiumDeciderContent | null;
}): Promise<void> {
  const { pdf, filename } = await buildDeciderPdf(params);
  pdf.save(filename);
}
