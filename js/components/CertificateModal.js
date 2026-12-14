import { h } from '../utils/dom.js';
import { icon } from '../utils/icons.js';
import { openModal } from './Modal.js';
import { toast as showToast } from './Toast.js';
import { trackEvent } from '../utils/analytics.js';

function formatSchoolClassLine(schoolName, grade, section) {
  const cleanSchool = String(schoolName || '').trim();
  const cleanGrade = String(grade || '').trim();
  const cleanSection = String(section || '')
    .trim()
    .replace(/^(?:sec(?:tion)?[\s.:-]*)/i, '')
    .trim();

  const classSegment = cleanGrade
    ? (cleanSection ? `${cleanGrade}-${cleanSection}` : cleanGrade)
    : cleanSection;

  return [cleanSchool, classSegment].filter(Boolean).join(', ');
}

function drawFittedText(ctx, text, x, y, maxWidth, fontWeightStyle, baseSize, minSize, fontFamily) {
  let size = baseSize;
  ctx.font = `${fontWeightStyle} ${size}px ${fontFamily}`;
  while (size > minSize && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `${fontWeightStyle} ${size}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y);
}

function drawPencilFlourish(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left continuous loop swooping from top into left edge of pencil cone
  ctx.beginPath();
  ctx.moveTo(1292, -10);
  ctx.bezierCurveTo(1292, 48, 1308, 92, 1296, 118);
  ctx.bezierCurveTo(1284, 142, 1252, 140, 1246, 114);
  ctx.bezierCurveTo(1240, 88, 1266, 66, 1294, 72);
  ctx.bezierCurveTo(1328, 80, 1352, 124, 1368, 174);
  ctx.lineTo(1394, 238);
  ctx.stroke();

  // Right continuous loop swooping down from top-right into right edge of pencil cone
  ctx.beginPath();
  ctx.moveTo(1524, -10);
  ctx.bezierCurveTo(1548, 22, 1538, 66, 1502, 86);
  ctx.bezierCurveTo(1456, 110, 1432, 136, 1418, 174);
  ctx.lineTo(1394, 238);
  ctx.stroke();

  // Subtle inner pencil center line & collar bands
  ctx.beginPath();
  ctx.moveTo(1394, 174);
  ctx.lineTo(1394, 214);
  ctx.moveTo(1368, 174);
  ctx.lineTo(1418, 174);
  ctx.moveTo(1383, 214);
  ctx.lineTo(1405, 214);
  ctx.stroke();

  // Three delicate sketch underlines beneath pencil tip
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.moveTo(1314, 252);
  ctx.lineTo(1474, 252);
  ctx.moveTo(1340, 263);
  ctx.lineTo(1448, 263);
  ctx.moveTo(1372, 274);
  ctx.lineTo(1416, 274);
  ctx.stroke();

  ctx.restore();
}

function drawCertificateCanvas(canvas, { studentName, schoolName, grade, section, certCfg }) {
  const W = 1600;
  const H = 1000;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Pure white base
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  /* ---- 1. Top Vibrant Gradient Header (y: 0 -> 286) ---- */
  const topH = 286;
  const topGrad = ctx.createLinearGradient(0, 0, W, 0);
  topGrad.addColorStop(0.0, '#FF007F');
  topGrad.addColorStop(0.21, '#FF006E');
  topGrad.addColorStop(0.31, '#FF3E00');
  topGrad.addColorStop(0.45, '#FF8E00');
  topGrad.addColorStop(0.60, '#FFE600');
  topGrad.addColorStop(0.78, '#9FF000');
  topGrad.addColorStop(1.0, '#00E800');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, topH);

  // Right-side delicate white line-art pencil flourish (clipped to top banner)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, topH);
  ctx.clip();
  drawPencilFlourish(ctx);
  ctx.restore();

  // Top-left "Adobe Express / for Education" lockup
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#111827';
  ctx.font = '800 30px "Plus Jakarta Sans", Inter, -apple-system, sans-serif';
  ctx.fillText(certCfg.brandTop1 || 'Adobe Express', 72, 34);
  ctx.fillText(certCfg.brandTop2 || 'for Education', 72, 70);

  // Center white two-line display heading
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.font = '800 54px "Plus Jakarta Sans", Inter, -apple-system, sans-serif';
  ctx.fillText(certCfg.bannerLine1 || 'Adobe Express for Education', W / 2, 108);
  ctx.fillText(certCfg.bannerLine2 || 'Creative Activity', W / 2, 174);
  ctx.restore();

  /* ---- 2. White Center Certificate Content (y: 286 -> 826) ---- */
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // "Certificate of Participation"
  ctx.fillStyle = '#121528';
  ctx.font = '800 66px "Plus Jakarta Sans", Inter, -apple-system, sans-serif';
  ctx.fillText(certCfg.heading || 'Certificate of Participation', W / 2, 392);

  // "This is presented to"
  ctx.fillStyle = '#1E2235';
  ctx.font = '700 28px "Plus Jakarta Sans", Inter, -apple-system, sans-serif';
  ctx.fillText(certCfg.awardLine || 'This is presented to', W / 2, 468);

  // Student Name in bold italic serif (matching reference style)
  const nameStr = String(studentName || 'Student Name').trim();
  ctx.fillStyle = '#171C3A';
  drawFittedText(
    ctx,
    nameStr,
    W / 2,
    546,
    1080,
    'italic 700',
    56,
    34,
    '"Lora", Georgia, "Times New Roman", serif',
  );

  // Clean dark divider rule under student name
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(434, 594);
  ctx.lineTo(1166, 594);
  ctx.stroke();

  // School Name, Class (and Section only if provided)
  const detailsLine = formatSchoolClassLine(schoolName, grade, section);
  ctx.fillStyle = '#334155';
  drawFittedText(
    ctx,
    detailsLine,
    W / 2,
    646,
    1240,
    '500',
    29,
    20,
    'Inter, -apple-system, sans-serif',
  );

  // Participation description (2 crisp centered lines)
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 25px Inter, -apple-system, sans-serif';
  ctx.fillText(
    certCfg.completionLine1 || 'for actively participating in the Adobe Express for Education Creative Activity',
    W / 2,
    720,
  );
  ctx.fillText(
    certCfg.completionLine2 || 'and demonstrating creativity and innovative use of the platform.',
    W / 2,
    758,
  );

  /* ---- 3. Bottom Vibrant Gradient Footer Band (y: 826 -> 1000) ---- */
  const bottomY = 826;
  const bottomH = H - bottomY;
  const botGrad = ctx.createLinearGradient(0, bottomY, W, bottomY);
  botGrad.addColorStop(0.0, '#5BA8FF');
  botGrad.addColorStop(0.17, '#7F22FF');
  botGrad.addColorStop(0.35, '#9A00FF');
  botGrad.addColorStop(0.62, '#D800BE');
  botGrad.addColorStop(1.0, '#FF0078');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, bottomY, W, bottomH);

  // Right-aligned award date
  const dateText = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 27px "Plus Jakarta Sans", Inter, -apple-system, sans-serif';
  ctx.fillText(
    `${certCfg.datePrefix || 'The certificate is awarded on:'} ${dateText}`,
    W - 68,
    bottomY + bottomH / 2,
  );
}

/**
 * Opens an accessible modal previewing the student's personalised Certificate of Participation
 * with direct high-resolution PNG download. Dismissible via top-right × cross, clicking
 * anywhere outside the popup, or pressing Escape.
 */
export function openCertificateModal({
  studentName,
  schoolName,
  grade,
  section,
  certCfg = {},
  onDownloaded,
} = {}) {
  trackEvent('certificate_generated', { grade: grade || '' });

  const canvas = h('canvas', {
    class: 'cert-preview-canvas',
    role: 'img',
    'aria-label': `Certificate of Participation for ${studentName}`,
  });

  const render = () => drawCertificateCanvas(canvas, { studentName, schoolName, grade, section, certCfg });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(render);
  }
  render();

  const safeSlug = String(studentName || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'student';

  let downloadNotified = false;
  const onDownload = () => {
    try {
      const link = document.createElement('a');
      link.download = `${safeSlug}-adobe-express-certificate.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.append(link);
      link.click();
      link.remove();
      showToast('Certificate downloaded!', { type: 'success' });
      trackEvent('certificate_downloaded', { grade: grade || '' });
      if (!downloadNotified && typeof onDownloaded === 'function') {
        downloadNotified = true;
        Promise.resolve(onDownloaded()).catch(() => {});
      }
    } catch {
      showToast('Could not download certificate. Please try again.', { type: 'error' });
    }
  };

  const content = h('div', { class: 'cert-modal-body' },
    h('div', { class: 'cert-canvas-frame' }, canvas),
    h('div', { class: 'cert-modal-actions' },
      h('button', { type: 'button', class: 'btn btn-primary btn-lg', onClick: onDownload },
        icon('download', { size: 18 }),
        h('span', null, 'Download Certificate (PNG)'))));

  return openModal({
    badge: '🏆 Certificate Unlocked',
    title: certCfg.heading || 'Certificate of Participation',
    size: 'lg',
    className: 'modal-certificate',
    content,
  });
}
