export interface CertificateData {
  recipientName: string;
  recipientTitle: string;
  title: string;
  description: string;
  issuerName: string;
  issuerTitle: string;
  date: string;
  score?: number;
  certificateCode: string;
}

export interface TemplateConfig {
  id: string;
  name: string;
  nameTr: string;
  preview: string;
  bgGradient: [string, string, string?];
  accentColor: string;
  textColor: string;
  subTextColor: string;
  borderColor: string;
  ornamentColor: string;
}

export const CERTIFICATE_TEMPLATES: TemplateConfig[] = [
  {
    id: 'elegant-gold',
    name: 'Elegant Gold',
    nameTr: 'Zarif Altin',
    preview: 'bg-gradient-to-br from-amber-50 via-yellow-50 to-amber-100',
    bgGradient: ['#FFFBEB', '#FEF3C7', '#FDE68A'],
    accentColor: '#B45309',
    textColor: '#1C1917',
    subTextColor: '#78716C',
    borderColor: '#D97706',
    ornamentColor: '#F59E0B',
  },
  {
    id: 'modern-teal',
    name: 'Modern Teal',
    nameTr: 'Modern Turkuaz',
    preview: 'bg-gradient-to-br from-teal-50 via-cyan-50 to-teal-100',
    bgGradient: ['#F0FDFA', '#CCFBF1', '#99F6E4'],
    accentColor: '#0F766E',
    textColor: '#0F172A',
    subTextColor: '#64748B',
    borderColor: '#14B8A6',
    ornamentColor: '#2DD4BF',
  },
  {
    id: 'corporate-navy',
    name: 'Corporate Navy',
    nameTr: 'Kurumsal Lacivert',
    preview: 'bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950',
    bgGradient: ['#1E293B', '#0F172A', '#020617'],
    accentColor: '#38BDF8',
    textColor: '#F1F5F9',
    subTextColor: '#94A3B8',
    borderColor: '#0EA5E9',
    ornamentColor: '#38BDF8',
  },
  {
    id: 'classic-cream',
    name: 'Classic Cream',
    nameTr: 'Klasik Krem',
    preview: 'bg-gradient-to-br from-orange-50 via-stone-50 to-orange-100',
    bgGradient: ['#FFF7ED', '#FAFAF9', '#FFEDD5'],
    accentColor: '#9A3412',
    textColor: '#1C1917',
    subTextColor: '#78716C',
    borderColor: '#C2410C',
    ornamentColor: '#EA580C',
  },
  {
    id: 'emerald-prestige',
    name: 'Emerald Prestige',
    nameTr: 'Zumrut Prestij',
    preview: 'bg-gradient-to-br from-emerald-50 via-green-50 to-emerald-100',
    bgGradient: ['#ECFDF5', '#F0FDF4', '#D1FAE5'],
    accentColor: '#065F46',
    textColor: '#0F172A',
    subTextColor: '#64748B',
    borderColor: '#059669',
    ornamentColor: '#10B981',
  },
  {
    id: 'midnight-luxury',
    name: 'Midnight Luxury',
    nameTr: 'Gece Yarisi Luks',
    preview: 'bg-gradient-to-br from-gray-900 via-zinc-900 to-neutral-950',
    bgGradient: ['#18181B', '#09090B', '#0A0A0A'],
    accentColor: '#FBBF24',
    textColor: '#FAFAFA',
    subTextColor: '#A1A1AA',
    borderColor: '#EAB308',
    ornamentColor: '#F59E0B',
  },
];

function drawOrnamentCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  flipX: boolean,
  flipY: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.6;

  ctx.beginPath();
  ctx.moveTo(0, size * 0.6);
  ctx.quadraticCurveTo(0, 0, size * 0.6, 0);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(8, size * 0.45);
  ctx.quadraticCurveTo(8, 8, size * 0.45, 8);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size * 0.12, size * 0.12, 3, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  ctx.restore();
}

function drawBorderFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  borderColor: string,
  ornamentColor: string
) {
  const margin = 40;
  const innerMargin = 52;

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.5;
  ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);

  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.3;
  ctx.strokeRect(innerMargin, innerMargin, w - innerMargin * 2, h - innerMargin * 2);
  ctx.globalAlpha = 1;

  const ornSize = 60;
  drawOrnamentCorner(ctx, margin + 6, margin + 6, ornSize, ornamentColor, false, false);
  drawOrnamentCorner(ctx, w - margin - 6, margin + 6, ornSize, ornamentColor, true, false);
  drawOrnamentCorner(ctx, margin + 6, h - margin - 6, ornSize, ornamentColor, false, true);
  drawOrnamentCorner(ctx, w - margin - 6, h - margin - 6, ornSize, ornamentColor, true, true);
}

function drawSealStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  code: string
) {
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, radius - 8, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalAlpha = 0.2;
  ctx.font = '700 10px "Georgia", serif';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const text = 'SAIPLAY CERTIFIED';
  const chars = text.split('');
  const angleStep = (Math.PI * 1.2) / chars.length;
  const startAngle = -Math.PI * 0.6 - Math.PI / 2;

  chars.forEach((char, i) => {
    const angle = startAngle + i * angleStep;
    const cx = x + (radius - 20) * Math.cos(angle);
    const cy = y + (radius - 20) * Math.sin(angle);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });

  ctx.globalAlpha = 0.12;
  ctx.font = '600 8px monospace';
  ctx.fillText(code.slice(0, 12), x, y + 5);

  ctx.restore();
}

function drawDecorativeLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  color: string
) {
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width * 0.35, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width * 0.65, y);
  ctx.lineTo(x + width, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + width * 0.5, y, 4, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + width * 0.38, y, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + width * 0.62, y, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderCertificate(
  canvas: HTMLCanvasElement,
  data: CertificateData,
  template: TemplateConfig
): void {
  const w = 1200;
  const h = 850;
  canvas.width = w;
  canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, template.bgGradient[0]);
  grad.addColorStop(0.5, template.bgGradient[1]);
  grad.addColorStop(1, template.bgGradient[2] || template.bgGradient[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  drawBorderFrame(ctx, w, h, template.borderColor, template.ornamentColor);

  ctx.save();
  ctx.globalAlpha = 0.03;
  ctx.font = '700 200px "Georgia", serif';
  ctx.fillStyle = template.accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', w / 2, h / 2);
  ctx.restore();

  let yOffset = 100;

  ctx.font = '400 13px "Georgia", serif';
  ctx.fillStyle = template.subTextColor;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '6px';
  ctx.fillText('SAIPLAY SIMULATION PLATFORM', w / 2, yOffset);
  ctx.letterSpacing = '0px';

  yOffset += 50;

  ctx.font = '700 38px "Georgia", serif';
  ctx.fillStyle = template.accentColor;
  ctx.fillText(data.title || 'CERTIFICATE OF COMPLETION', w / 2, yOffset);

  yOffset += 30;
  drawDecorativeLine(ctx, w / 2 - 150, yOffset, 300, template.ornamentColor);

  yOffset += 50;

  ctx.font = '400 15px "Georgia", serif';
  ctx.fillStyle = template.subTextColor;
  ctx.fillText('This is to certify that', w / 2, yOffset);

  yOffset += 55;

  ctx.font = '700 42px "Georgia", serif';
  ctx.fillStyle = template.textColor;
  ctx.fillText(data.recipientName || '---', w / 2, yOffset);

  if (data.recipientTitle) {
    yOffset += 35;
    ctx.font = '400 16px "Georgia", serif';
    ctx.fillStyle = template.subTextColor;
    ctx.fillText(data.recipientTitle, w / 2, yOffset);
  }

  yOffset += 40;
  drawDecorativeLine(ctx, w / 2 - 120, yOffset, 240, template.ornamentColor);

  yOffset += 45;

  if (data.description) {
    ctx.font = '400 15px "Georgia", serif';
    ctx.fillStyle = template.subTextColor;

    const words = data.description.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    const maxWidth = 700;

    words.forEach(word => {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    });
    if (currentLine) lines.push(currentLine);

    lines.forEach(line => {
      ctx.fillText(line, w / 2, yOffset);
      yOffset += 24;
    });
  }

  if (data.score !== undefined && data.score !== null) {
    yOffset += 10;
    ctx.font = '700 20px "Georgia", serif';
    ctx.fillStyle = template.accentColor;
    ctx.fillText(`Score: ${data.score}/100`, w / 2, yOffset);
    yOffset += 10;
  }

  const bottomY = h - 140;

  if (data.issuerName) {
    ctx.beginPath();
    ctx.moveTo(w / 2 - 100, bottomY);
    ctx.lineTo(w / 2 + 100, bottomY);
    ctx.strokeStyle = template.subTextColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.font = '700 16px "Georgia", serif';
    ctx.fillStyle = template.textColor;
    ctx.fillText(data.issuerName, w / 2, bottomY + 25);

    if (data.issuerTitle) {
      ctx.font = '400 12px "Georgia", serif';
      ctx.fillStyle = template.subTextColor;
      ctx.fillText(data.issuerTitle, w / 2, bottomY + 45);
    }
  }

  ctx.font = '400 12px "Georgia", serif';
  ctx.fillStyle = template.subTextColor;
  ctx.textAlign = 'left';
  ctx.fillText(data.date, 80, h - 70);

  ctx.textAlign = 'right';
  ctx.font = '400 10px monospace';
  ctx.fillText(`Code: ${data.certificateCode.slice(0, 16)}`, w - 80, h - 70);

  drawSealStamp(ctx, w - 160, h - 200, 50, template.ornamentColor, data.certificateCode);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to convert canvas to blob'));
      },
      'image/png',
      1.0
    );
  });
}
