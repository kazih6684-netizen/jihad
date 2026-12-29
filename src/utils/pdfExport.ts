import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  StaffMember,
  StaffCategory,
  PaymentMethod,
  STAFF_CATEGORIES,
  CATEGORY_HIERARCHY_ORDER
} from '../types';
import { toEnglishName } from './transliterateBn';

export type ExportFormat = 'directory' | 'table' | 'all_in_one';

// Unified Executive Palette (synced 1:1 with website index.css)
const PALETTE = {
  navyDeep: '#081b33',
  navy: '#0f294a',
  navyLight: '#1a3d6b',
  brass: '#a67c37',
  brassLight: '#d8b97a',
  brassText: '#e4c98e',
  canvas: '#ffffff',
  surfaceSubtle: '#f6f8fb',
  surfaceFooter: '#f8fafc',
  border: '#d4dce8',
  borderStrong: '#94a3b8',
  inkPrimary: '#0d1f36',
  inkSecondary: '#33465e',
  inkMuted: '#526277',
  signatureInk: '#173464',
};

const METHOD_COLORS: Record<PaymentMethod, { text: string; badgeBg: string; badgeText: string }> = {
  bKash: { text: '#c81d6a', badgeBg: '#c81d6a', badgeText: '#ffffff' },
  Nagad: { text: '#d45200', badgeBg: '#d45200', badgeText: '#ffffff' },
  Rocket: { text: '#6d28a8', badgeBg: '#6d28a8', badgeText: '#ffffff' },
  Upay: { text: '#0e7490', badgeBg: '#0e7490', badgeText: '#ffffff' },
};

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load('800 34px "Plus Jakarta Sans"'),
        document.fonts.load('800 20px "Plus Jakarta Sans"'),
        document.fonts.load('700 25px "Hind Siliguri"'),
        document.fonts.load('600 19px "Hind Siliguri"'),
        document.fonts.load('700 24px "JetBrains Mono"'),
        document.fonts.load('700 20px "JetBrains Mono"'),
      ]);
    } catch {
      // Smooth fallback
    }
  }
}

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export function toBanglaSerial(num: number): string {
  return String(num).padStart(2, '0');
}

const FORMAL_CATEGORY_LABELS: Record<StaffCategory, { title: string; rowLabel: string; short: string }> = {
  'Senior Team Leader': {
    title: 'Senior Team Leader (STL)',
    rowLabel: 'Senior Team Leader (STL)',
    short: 'STL',
  },
  'Team Leader': {
    title: 'Team Leader (TL)',
    rowLabel: 'Team Leader (TL)',
    short: 'TL',
  },
  'Senior Counselor': {
    title: 'Senior Counselor (SC)',
    rowLabel: 'Senior Counselor (SC)',
    short: 'SC',
  },
  'Counselor': {
    title: 'Counselor (CO)',
    rowLabel: 'Counselor (CO)',
    short: 'CO',
  },
  'Teacher': {
    title: 'Teacher (TR)',
    rowLabel: 'Teacher (TR)',
    short: 'TR',
  },
  'Team Trainer': {
    title: 'Team Trainer (TT)',
    rowLabel: 'Team Trainer (TT)',
    short: 'TT',
  },
};

export function sortStaffByHierarchy(staffList: StaffMember[]): StaffMember[] {
  return [...staffList].sort((a, b) => {
    const rankA = CATEGORY_HIERARCHY_ORDER[a.category] ?? 99;
    const rankB = CATEGORY_HIERARCHY_ORDER[b.category] ?? 99;
    if (rankA !== rankB) return rankA - rankB;

    if (a.order !== undefined && b.order !== undefined && a.order !== b.order) {
      return a.order - b.order;
    }

    return toEnglishName(a.name).localeCompare(toEnglishName(b.name), 'en');
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill = true,
  stroke = false
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();

  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  const chars = Array.from(text);
  while (chars.length > 0 && ctx.measureText(chars.join('') + '...').width > maxWidth) {
    chars.pop();
  }
  return chars.join('') + '...';
}

export interface CategoryHeaderItem {
  type: 'category_header';
  category: StaffCategory;
  titleBn: string;
  shortCode: string;
  sectionSerial: string;
  memberCount: number;
  height: number;
}

export interface StaffRowItem {
  type: 'staff_row';
  staff: StaffMember;
  globalSerial: string;
  categoryShort: string;
  isEven: boolean;
  height: number;
}

export type PageRenderItem = CategoryHeaderItem | StaffRowItem;

export function buildPaginatedItems(staffList: StaffMember[]): PageRenderItem[][] {
  const sorted = sortStaffByHierarchy(staffList);
  const items: PageRenderItem[] = [];

  let globalCounter = 1;
  let sectionIndex = 1;

  for (const cat of STAFF_CATEGORIES) {
    const matching = sorted.filter((s) => s.category === cat);
    if (matching.length === 0) continue;

    const info = FORMAL_CATEGORY_LABELS[cat] || { title: cat, rowLabel: cat, short: cat };
    const sectionSerial = toBanglaSerial(sectionIndex++);

    items.push({
      type: 'category_header',
      category: cat,
      titleBn: info.title,
      shortCode: info.short,
      sectionSerial,
      memberCount: matching.length,
      height: 50,
    });

    matching.forEach((staff, rIdx) => {
      items.push({
        type: 'staff_row',
        staff,
        globalSerial: toBanglaSerial(globalCounter++),
        categoryShort: info.short,
        isEven: rIdx % 2 === 0,
        height: 58,
      });
    });
  }

  const maxContentHeight = 1350;
  const pages: PageRenderItem[][] = [];
  let currentPage: PageRenderItem[] = [];
  let currentHeight = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    if (item.type === 'category_header') {
      const nextStaffHeight = i + 1 < items.length ? items[i + 1].height : 58;
      if (currentHeight + item.height + nextStaffHeight > maxContentHeight && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentHeight = 0;
      }
    } else {
      if (currentHeight + item.height > maxContentHeight && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentHeight = 0;
      }
    }

    currentPage.push(item);
    currentHeight += item.height;
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[]];
}

async function drawQrCodeBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  payload: string
) {
  try {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, payload, {
      width: Math.max(size * 2, 224),
      margin: 1,
      color: {
        dark: PALETTE.navy,
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, x, y, size, size, 8, true, true);

    const pad = 5;
    ctx.drawImage(qrCanvas, x + pad, y + pad, size - pad * 2, size - pad * 2);
  } catch {
    ctx.fillStyle = PALETTE.surfaceSubtle;
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, x, y, size, size, 8, true, true);
    ctx.fillStyle = PALETTE.navy;
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QR', x + size / 2, y + size / 2 + 4);
  }
}

/**
 * Draws an authentic flowing handwritten ink signature (non-font Bezier strokes)
 * for Admin Jihadul Islam.
 */
function drawHandwrittenSignature(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  scale = 1.15
) {
  ctx.save();
  ctx.translate(centerX - 105 * scale, topY);
  ctx.scale(scale, scale);

  ctx.strokeStyle = PALETTE.signatureInk;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Stroke 1: Sweeping capital loop + continuous flowing pen strokes
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(24, 19);
  ctx.bezierCurveTo(37, 7, 54, 6, 48, 21);
  ctx.bezierCurveTo(42, 36, 28, 52, 18, 47);
  ctx.bezierCurveTo(11, 44, 21, 31, 43, 27);
  ctx.bezierCurveTo(57, 24, 61, 17, 63, 27);
  ctx.bezierCurveTo(65, 34, 69, 20, 74, 26);
  ctx.bezierCurveTo(78, 31, 83, 22, 87, 27);
  ctx.bezierCurveTo(91, 31, 96, 10, 100, 18);
  ctx.bezierCurveTo(102, 25, 97, 34, 105, 27);
  ctx.bezierCurveTo(111, 22, 115, 29, 122, 25);
  ctx.bezierCurveTo(128, 21, 134, 13, 137, 22);
  ctx.bezierCurveTo(139, 29, 133, 34, 142, 26);
  ctx.bezierCurveTo(149, 20, 156, 28, 165, 24);
  ctx.bezierCurveTo(174, 20, 181, 26, 194, 21);
  ctx.stroke();

  // Stroke 2: Small dot/accent flick
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(62, 14);
  ctx.bezierCurveTo(65, 11, 68, 11, 71, 13);
  ctx.stroke();

  // Stroke 3: Confident underline tail
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(32, 45);
  ctx.bezierCurveTo(74, 38, 132, 35, 186, 36);
  ctx.stroke();

  ctx.restore();
}

function drawCircularLogo(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  logoImg: HTMLImageElement | null,
  outerRingColor = PALETTE.brassLight,
  innerWhiteBorder = true
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = logoImg ? '#ffffff' : 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.clip();

  if (logoImg) {
    const size = radius * 2;
    const scale = Math.max(size / logoImg.width, size / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(logoImg, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(radius * 0.62)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('UE', centerX, centerY + 1);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  if (innerWhiteBorder) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = outerRingColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + (innerWhiteBorder ? 3 : 0), 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Unified Oxford Navy + Antique Brass executive letterhead band used in Table & All-in-One exports.
 */
function drawExecutiveLetterheadBand(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  bandHeight: number,
  marginX: number,
  logoImg: HTMLImageElement | null,
  subtitleText: string,
  rightCaption?: string,
  compact = false
) {
  // Deep Oxford Navy gradient fill
  const grad = ctx.createLinearGradient(0, 0, canvasWidth, bandHeight);
  grad.addColorStop(0, PALETTE.navyDeep);
  grad.addColorStop(0.55, PALETTE.navy);
  grad.addColorStop(1, PALETTE.navyLight);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, bandHeight);

  // Subtle brass ambient highlight behind top-center
  const glow = ctx.createRadialGradient(
    canvasWidth * 0.5,
    0,
    20,
    canvasWidth * 0.5,
    0,
    canvasWidth * 0.55
  );
  glow.addColorStop(0, 'rgba(216, 185, 122, 0.14)');
  glow.addColorStop(1, 'rgba(216, 185, 122, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvasWidth, bandHeight);

  // Crisp metallic brass top & bottom hairlines
  const brassGrad = ctx.createLinearGradient(0, 0, canvasWidth, 0);
  brassGrad.addColorStop(0, '#856124');
  brassGrad.addColorStop(0.5, PALETTE.brassLight);
  brassGrad.addColorStop(1, '#856124');
  ctx.fillStyle = brassGrad;
  ctx.fillRect(0, 0, canvasWidth, 3);
  ctx.fillRect(0, bandHeight - 3, canvasWidth, 3);

  // Circular Logo
  const logoRadius = compact ? 34 : 38;
  const logoCenterX = marginX + logoRadius + 4;
  const logoCenterY = bandHeight / 2;
  drawCircularLogo(ctx, logoCenterX, logoCenterY, logoRadius, logoImg, PALETTE.brassLight, true);

  // Brand Title + Subtitle
  const textX = logoCenterX + logoRadius + 24;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#ffffff';
  ctx.font = compact
    ? '800 30px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
    : '800 34px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('UNITY EARNING', textX, logoCenterY - (compact ? 12 : 14));

  ctx.fillStyle = PALETTE.brassText;
  ctx.font = compact
    ? '700 14px "Plus Jakarta Sans", sans-serif'
    : '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('E-LEARNING PLATFORM', textX, logoCenterY + (compact ? 10 : 12));

  ctx.fillStyle = '#cbd5e1';
  ctx.font = compact
    ? '500 16px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
    : '600 17px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(subtitleText, textX, logoCenterY + (compact ? 33 : 38));

  if (rightCaption) {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.brassText;
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OFFICIAL RECORD', canvasWidth - marginX, logoCenterY - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(rightCaption, canvasWidth - marginX, logoCenterY + 18);
  }
}

export async function generatePhoneFrameCanvas(
  staffList: StaffMember[],
  pageNumber: number,
  totalPages: number,
  pageItems: PageRenderItem[],
  logoUrl?: string
): Promise<HTMLCanvasElement> {
  const [, logoImg] = await Promise.all([
    ensureFontsLoaded(),
    loadImageSafe(logoUrl),
  ]);

  const canvasWidth = 1080;
  const canvasHeight = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to obtain Canvas 2D context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Clean Crisp Official White Paper Surface (no outer black border)
  ctx.fillStyle = PALETTE.canvas;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle formal hairline margin frame
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 22, 22, canvasWidth - 44, canvasHeight - 44, 12, false, true);

  // Executive Oxford Navy Letterhead Card
  const contentX = 44;
  const contentW = 992;
  const headerY = 44;
  const headerH = 200;

  const headerGrad = ctx.createLinearGradient(contentX, headerY, contentX + contentW, headerY + headerH);
  headerGrad.addColorStop(0, PALETTE.navyDeep);
  headerGrad.addColorStop(0.55, PALETTE.navy);
  headerGrad.addColorStop(1, PALETTE.navyLight);
  ctx.fillStyle = headerGrad;
  drawRoundedRect(ctx, contentX, headerY, contentW, headerH, 14, true, false);

  // Brass top accent bar
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillRect(contentX, headerY, contentW, 3);

  // Circular Logo
  const logoCenterX = contentX + 64;
  const logoCenterY = headerY + 66;
  const logoRadius = 35;
  drawCircularLogo(ctx, logoCenterX, logoCenterY, logoRadius, logoImg, PALETTE.brassLight, true);

  // Brand Title & Subtitle
  const titleX = logoCenterX + logoRadius + 24;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('UNITY EARNING', titleX, headerY + 52);

  ctx.fillStyle = PALETTE.brassText;
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('E-LEARNING PLATFORM', titleX, headerY + 76);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Official Staff Payment Directory · By Designation', titleX, headerY + 105);

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.brassText;
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('AUTHORIZED RECORD', contentX + contentW - 28, headerY + 46);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VERIFIED LEDGER', contentX + contentW - 28, headerY + 70);

  // Letterhead Divider
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(contentX + 28, headerY + 134);
  ctx.lineTo(contentX + contentW - 28, headerY + 134);
  ctx.stroke();

  // Unboxed Metadata Strip
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const metaY = headerY + 168;
  const metaItems = [
    `Date: ${dateStr}`,
    `Time: ${timeStr}`,
    `Total Staff: ${String(staffList.length).padStart(2, '0')}`,
    `Page: ${String(pageNumber).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`
  ];

  const colW = (contentW - 56) / metaItems.length;
  metaItems.forEach((text, idx) => {
    const centerX = contentX + 28 + colW * idx + colW / 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, centerX, metaY);

    if (idx < metaItems.length - 1) {
      const divX = contentX + 28 + colW * (idx + 1);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.moveTo(divX, metaY - 16);
      ctx.lineTo(divX, metaY + 5);
      ctx.stroke();
    }
  });

  // Table Column Header Bar
  const tableHeaderY = 262;
  const tableHeaderH = 44;
  const colSlX = 60;
  const colNameX = 136;
  const colDesigX = 482;
  const colMethodX = 724;
  const colNumberX = 850;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(contentX, tableHeaderY, contentW, tableHeaderH);

  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(contentX, tableHeaderY);
  ctx.lineTo(contentX + contentW, tableHeaderY);
  ctx.moveTo(contentX, tableHeaderY + tableHeaderH);
  ctx.lineTo(contentX + contentW, tableHeaderY + tableHeaderH);
  ctx.stroke();

  ctx.fillStyle = PALETTE.inkPrimary;
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SL', colSlX, tableHeaderY + 28);
  ctx.fillText('MEMBER NAME', colNameX, tableHeaderY + 28);
  ctx.fillText('DESIGNATION', colDesigX, tableHeaderY + 28);
  ctx.fillText('METHOD', colMethodX + 14, tableHeaderY + 28);
  ctx.fillText('PAYMENT NUMBER', colNumberX, tableHeaderY + 28);

  // Render Categorized Sections & Staff Rows
  let currentY = tableHeaderY + tableHeaderH + 10;

  pageItems.forEach((item) => {
    if (item.type === 'category_header') {
      const bannerH = 44;
      const isTopTier = item.category === 'Senior Team Leader';

      ctx.fillStyle = isTopTier ? PALETTE.navyDeep : PALETTE.navy;
      drawRoundedRect(ctx, contentX, currentY, contentW, bannerH, 6, true, false);

      ctx.fillStyle = isTopTier ? PALETTE.brassLight : PALETTE.navyLight;
      drawRoundedRect(ctx, contentX + 10, currentY + 8, 34, 28, 4, true, false);

      ctx.fillStyle = isTopTier ? PALETTE.navyDeep : '#f8fafc';
      ctx.font = '700 15px "Hind Siliguri", "JetBrains Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.sectionSerial, contentX + 27, currentY + 27);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.titleBn, contentX + 56, currentY + 28);

      const countText = `${item.memberCount} ${item.memberCount === 1 ? 'Member' : 'Members'}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(countText, contentX + contentW - 18, currentY + 27);

      currentY += bannerH + 6;
    } else {
      const rowH = item.height;
      const staff = item.staff;

      ctx.fillStyle = item.isEven ? '#ffffff' : PALETTE.surfaceSubtle;
      ctx.fillRect(contentX, currentY, contentW, rowH);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentX, currentY + rowH);
      ctx.lineTo(contentX + contentW, currentY + rowH);
      ctx.stroke();

      // Serial Number
      ctx.fillStyle = PALETTE.inkMuted;
      ctx.font = '700 17px "Hind Siliguri", "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(item.globalSerial, colSlX, currentY + 36);

      // Staff Name (always rendered in English)
      ctx.fillStyle = PALETTE.inkPrimary;
      ctx.font = '700 20px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
      const fittedName = fitText(ctx, toEnglishName(staff.name), 312);
      ctx.fillText(fittedName, colNameX, currentY + 36);

      // Designation
      const formalDesig = FORMAL_CATEGORY_LABELS[staff.category]?.rowLabel || staff.category;
      ctx.fillStyle = PALETTE.inkSecondary;
      ctx.font = '500 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      const fittedCat = fitText(ctx, formalDesig, 214);
      ctx.fillText(fittedCat, colDesigX, currentY + 36);

      // Unified Jewel-Toned Payment Method Tag
      const mStyle = METHOD_COLORS[staff.method] || METHOD_COLORS.bKash;
      const mTagW = 92;
      const mTagH = 30;
      const mTagX = colMethodX;
      const mTagY = currentY + (rowH - mTagH) / 2;

      ctx.fillStyle = mStyle.badgeBg;
      drawRoundedRect(ctx, mTagX, mTagY, mTagW, mTagH, 6, true, false);

      ctx.fillStyle = mStyle.badgeText;
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(staff.method.toUpperCase(), mTagX + mTagW / 2, mTagY + 20);

      // Payment Phone Number
      ctx.fillStyle = PALETTE.inkPrimary;
      ctx.font = '700 19px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(staff.number, colNumberX, currentY + 36);

      currentY += rowH;
    }
  });

  // Official Footer
  const footerY = 1700;
  const footerH = 170;
  const qrPayload = `Unity Earning E-Learning Platform | Official Payment Directory | Date: ${dateStr} | Time: ${timeStr} | Staff: ${staffList.length} | Page: ${pageNumber}/${totalPages}`;

  await drawOfficialExportFooter(ctx, {
    x: contentX,
    width: contentW,
    y: footerY,
    height: footerH,
    qrPayload,
    dateStr,
    timeStr,
    refText: `REF: UE-${now.getFullYear()}-${String(pageNumber).padStart(2, '0')} | STAFF: ${staffList.length} | PAGE ${pageNumber}/${totalPages}`,
    subtitle: 'Unity Earning · E-Learning Platform',
    boxed: true,
  });

  return canvas;
}

function paginateReportTableRows(staffList: StaffMember[], rowsPerPage = 23): StaffMember[][] {
  const sorted = sortStaffByHierarchy(staffList);
  const pages: StaffMember[][] = [];
  for (let i = 0; i < sorted.length; i += rowsPerPage) {
    pages.push(sorted.slice(i, i + rowsPerPage));
  }
  return pages.length > 0 ? pages : [[]];
}

interface FooterDrawOptions {
  x: number;
  width: number;
  y: number;
  height: number;
  qrPayload: string;
  dateStr: string;
  timeStr: string;
  refText: string;
  subtitle: string;
  boxed?: boolean;
}

/**
 * Shared official footer:
 * - Bottom-left: Scannable QR Code + Date & Time + Reference metadata (no seal mark)
 * - Bottom-right: Flowing handwritten signature above the line, ADMIN label directly underneath (no duplicate text name)
 */
async function drawOfficialExportFooter(
  ctx: CanvasRenderingContext2D,
  opts: FooterDrawOptions
) {
  const { x, width, y, height, qrPayload, dateStr, timeStr, refText, subtitle, boxed } = opts;

  if (boxed) {
    ctx.fillStyle = PALETTE.surfaceFooter;
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, x, y, width, height, 10, true, true);

    ctx.fillStyle = PALETTE.navy;
    ctx.fillRect(x, y, width, 3);
  } else {
    ctx.fillStyle = PALETTE.surfaceFooter;
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x + width, y + height);
    ctx.stroke();
  }

  // Bottom-left: Scannable QR Code
  const qrSize = Math.min(112, height - 38);
  const qrX = x + 22;
  const qrY = y + Math.round((height - qrSize) / 2);
  await drawQrCodeBox(ctx, qrX, qrY, qrSize, qrPayload);

  // Date & Time + Portal Info next to QR code
  const infoX = qrX + qrSize + 20;
  ctx.textAlign = 'left';

  ctx.fillStyle = PALETTE.navy;
  ctx.font = '700 17px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText(subtitle, infoX, qrY + 26);

  ctx.fillStyle = PALETTE.inkPrimary;
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Date: ${dateStr}  |  Time: ${timeStr}`, infoX, qrY + 56);

  ctx.fillStyle = PALETTE.inkSecondary;
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Scan QR code to verify document details', infoX, qrY + 80);

  ctx.fillStyle = PALETTE.inkMuted;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(refText, infoX, qrY + 104);

  // Bottom-right: Flowing Handwritten Signature above the line, ADMIN label directly underneath
  const sigCenterX = x + width - 160;
  ctx.textAlign = 'center';

  drawHandwrittenSignature(ctx, sigCenterX, y + 44, 1.15);

  ctx.strokeStyle = PALETTE.borderStrong;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 128, y + 110);
  ctx.lineTo(sigCenterX + 128, y + 110);
  ctx.stroke();

  ctx.fillStyle = PALETTE.navy;
  ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ADMIN', sigCenterX, y + 131);

  ctx.fillStyle = PALETTE.inkMuted;
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Authorized Signature', sigCenterX, y + 148);
}

interface TableColumnDef {
  key: 'name' | 'designation' | 'method' | 'number';
  label: string;
  width: number;
  align: CanvasTextAlign;
}

function drawSpreadsheetTable(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  columns: TableColumnDef[],
  rows: StaffMember[],
  colHeaderH = 54,
  rowH = 54,
  density: 'standard' | 'twoCol' | 'large' = 'standard',
  minRows = 0
) {
  const tableW = columns.reduce((acc, c) => acc + c.width, 0);
  const padX = density === 'large' ? 18 : density === 'twoCol' ? 13 : 16;
  const totalRowSlots = Math.max(rows.length, minRows);

  ctx.save();
  ctx.textBaseline = 'middle';

  // Deep Oxford Navy Header Bar
  ctx.fillStyle = PALETTE.navy;
  ctx.fillRect(startX, startY, tableW, colHeaderH);

  // Brass accent underline inside header bar
  ctx.fillStyle = PALETTE.brassLight;
  ctx.fillRect(startX, startY + colHeaderH - 3, tableW, 3);

  let cursorX = startX;
  columns.forEach((col) => {
    ctx.fillStyle = '#ffffff';
    ctx.font =
      density === 'large'
        ? '700 19px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
        : '700 17px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
    ctx.textAlign = col.align;

    let textX = cursorX + padX;
    if (col.align === 'center') textX = cursorX + col.width / 2;
    else if (col.align === 'right') textX = cursorX + col.width - padX;

    ctx.fillText(col.label, textX, startY + (colHeaderH - 2) / 2);
    cursorX += col.width;
  });

  // Render Rows (plus subtle blank ledger slots if minRows > rows.length for symmetry)
  let currentY = startY + colHeaderH;

  for (let idx = 0; idx < totalRowSlots; idx++) {
    const staff = rows[idx];
    ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : PALETTE.surfaceSubtle;
    ctx.fillRect(startX, currentY, tableW, rowH);

    // Subtle row horizontal rule
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = density === 'large' ? 1.2 : 1.0;
    ctx.beginPath();
    ctx.moveTo(startX, currentY + rowH);
    ctx.lineTo(startX + tableW, currentY + rowH);
    ctx.stroke();

    if (staff) {
      const midY = currentY + rowH / 2 + 1;
      let colX = startX;

      columns.forEach((col) => {
        if (col.key === 'name') {
          ctx.fillStyle = PALETTE.inkPrimary;
          ctx.font =
            density === 'large'
              ? '700 24px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
              : density === 'twoCol'
              ? '700 21px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
              : '700 19px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(fitText(ctx, toEnglishName(staff.name), col.width - padX * 1.8), colX + padX, midY);
        } else if (col.key === 'designation') {
          ctx.fillStyle = PALETTE.inkSecondary;
          ctx.font =
            density === 'large'
              ? '600 19px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
              : density === 'twoCol'
              ? '600 16px "Plus Jakarta Sans", "Hind Siliguri", sans-serif'
              : '500 17px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
          ctx.textAlign = 'left';
          const dPad = density === 'twoCol' ? 11 : density === 'large' ? 14 : padX;
          ctx.fillText(fitText(ctx, staff.category, col.width - dPad * 1.6), colX + dPad, midY);
        } else if (col.key === 'method') {
          const mStyle = METHOD_COLORS[staff.method] || METHOD_COLORS.bKash;
          ctx.fillStyle = mStyle.text;
          ctx.font =
            density === 'large'
              ? '800 20px "Plus Jakarta Sans", sans-serif'
              : '800 17px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(staff.method, colX + col.width / 2, midY);
        } else if (col.key === 'number') {
          ctx.fillStyle = PALETTE.navyDeep;
          ctx.font =
            density === 'large'
              ? '700 24px "JetBrains Mono", monospace'
              : density === 'twoCol'
              ? '700 20px "JetBrains Mono", monospace'
              : '700 19px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText(fitText(ctx, staff.number, col.width - padX * 1.5), colX + col.width - padX, midY);
        }
        colX += col.width;
      });
    }

    currentY += rowH;
  }

  // Vertical Hairline Borders & Crisp Outer Table Frame
  const totalTableH = colHeaderH + totalRowSlots * rowH;
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = density === 'large' ? 1.1 : 0.9;

  let vX = startX;
  for (let i = 0; i <= columns.length; i++) {
    ctx.beginPath();
    ctx.moveTo(vX, startY + (i === 0 || i === columns.length ? 0 : colHeaderH));
    ctx.lineTo(vX, startY + totalTableH);
    ctx.stroke();
    if (i < columns.length) vX += columns[i].width;
  }

  ctx.strokeStyle = PALETTE.borderStrong;
  ctx.lineWidth = density === 'large' ? 1.4 : 1.25;
  ctx.strokeRect(startX, startY, tableW, totalTableH);

  ctx.restore();
}

/**
 * Multi-page A4 Portrait Spreadsheet Report Table (unified Oxford Navy + Brass letterhead).
 */
export async function generateReportTableCanvas(
  totalStaffCount: number,
  pageNumber: number,
  totalPages: number,
  pageRows: StaffMember[],
  logoUrl?: string
): Promise<HTMLCanvasElement> {
  const [, logoImg] = await Promise.all([
    ensureFontsLoaded(),
    loadImageSafe(logoUrl),
  ]);

  const canvasWidth = 1240;
  const canvasHeight = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to obtain Canvas 2D context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = PALETTE.canvas;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const marginX = 64;
  const tableW = canvasWidth - marginX * 2; // 1112px

  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  drawExecutiveLetterheadBand(
    ctx,
    canvasWidth,
    144,
    marginX,
    logoImg,
    `Official Staff Payment Directory  ·  ${dateStr}  ·  Total Staff: ${totalStaffCount}`,
    `PAGE ${pageNumber} / ${totalPages}`,
    true
  );

  // Exact column order: Member Name (far left) -> Designation -> Method -> Payment Number (far right)
  const columns: TableColumnDef[] = [
    { key: 'name', label: 'Member Name', width: 384, align: 'left' },
    { key: 'designation', label: 'Designation', width: 280, align: 'left' },
    { key: 'method', label: 'Method', width: 152, align: 'center' },
    { key: 'number', label: 'Payment Number', width: 296, align: 'right' },
  ];

  drawSpreadsheetTable(ctx, marginX, 184, columns, pageRows, 54, 54, 'standard');

  const footerTopY = canvasHeight - 204;
  const qrPayload = `Unity Earning E-Learning Platform | Official Payment Report | Month: ${monthStr} | Date: ${dateStr} | Time: ${timeStr} | Staff: ${totalStaffCount} | Page: ${pageNumber}/${totalPages}`;

  await drawOfficialExportFooter(ctx, {
    x: marginX,
    width: tableW,
    y: footerTopY,
    height: 162,
    qrPayload,
    dateStr,
    timeStr,
    refText: `REF: UE-RPT-${monthStr} | PAGE ${pageNumber} OF ${totalPages}`,
    subtitle: 'Unity Earning · E-Learning Platform',
    boxed: false,
  });

  return canvas;
}

/**
 * Single-Sheet "All-in-One" Report Table:
 * Balanced two-column side-by-side layout (Left & Right tables on one compact page)
 * so all staff fit cleanly on one shareable screen/image without becoming overly tall.
 */
export async function generateAllInOneTableCanvas(
  staffList: StaffMember[],
  logoUrl?: string
): Promise<HTMLCanvasElement> {
  const [, logoImg] = await Promise.all([
    ensureFontsLoaded(),
    loadImageSafe(logoUrl),
  ]);

  const sorted = sortStaffByHierarchy(staffList);
  const useTwoColumns = sorted.length > 1;

  const canvasWidth = useTwoColumns ? 1860 : 1080;
  const marginX = useTwoColumns ? 36 : 32;
  const columnGap = 28;
  const contentW = canvasWidth - marginX * 2; // 1788px (2-col) or 1016px (1-col)

  const headerBandH = 148;
  const tableTopY = headerBandH + 28; // 176px
  const colHeaderH = useTwoColumns ? 56 : 60;
  const rowH = useTwoColumns ? 60 : 72;
  const footerGap = 28;
  const footerH = 160;
  const bottomPad = 28;

  const mid = useTwoColumns ? Math.ceil(sorted.length / 2) : sorted.length;
  const leftRows = sorted.slice(0, mid);
  const rightRows = useTwoColumns ? sorted.slice(mid) : [];
  const rowsPerColumn = Math.max(leftRows.length, 1);

  const contentEndY = tableTopY + colHeaderH + rowsPerColumn * rowH;
  const canvasHeight = contentEndY + footerGap + footerH + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to obtain Canvas 2D context');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Pure crisp white document surface (no outer black border)
  ctx.fillStyle = PALETTE.canvas;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  drawExecutiveLetterheadBand(
    ctx,
    canvasWidth,
    headerBandH,
    marginX,
    logoImg,
    `Official Payment Directory  ·  ${dateStr}  ·  Total Staff: ${sorted.length}`,
    `${monthStr}`,
    !useTwoColumns
  );

  // Exact column order in both tables: Member Name (far left) -> Designation -> Method -> Payment Number (far right)
  if (useTwoColumns) {
    // Each half-table width = (1788 - 28) / 2 = 880px
    const halfColumns: TableColumnDef[] = [
      { key: 'name', label: 'Member Name', width: 292, align: 'left' },
      { key: 'designation', label: 'Designation', width: 214, align: 'left' },
      { key: 'method', label: 'Method', width: 118, align: 'center' },
      { key: 'number', label: 'Payment Number', width: 256, align: 'right' },
    ];
    const halfTableW = 880;

    drawSpreadsheetTable(ctx, marginX, tableTopY, halfColumns, leftRows, colHeaderH, rowH, 'twoCol', rowsPerColumn);
    drawSpreadsheetTable(
      ctx,
      marginX + halfTableW + columnGap,
      tableTopY,
      halfColumns,
      rightRows,
      colHeaderH,
      rowH,
      'twoCol',
      rowsPerColumn
    );
  } else {
    const singleColumns: TableColumnDef[] = [
      { key: 'name', label: 'Member Name', width: 344, align: 'left' },
      { key: 'designation', label: 'Designation', width: 256, align: 'left' },
      { key: 'method', label: 'Method', width: 136, align: 'center' },
      { key: 'number', label: 'Payment Number', width: 280, align: 'right' },
    ];
    drawSpreadsheetTable(ctx, marginX, tableTopY, singleColumns, sorted, colHeaderH, rowH, 'large');
  }

  const footerTopY = contentEndY + footerGap;
  const qrPayload = `Unity Earning E-Learning Platform | Complete Staff Directory | Month: ${monthStr} | Date: ${dateStr} | Time: ${timeStr} | Total Staff: ${sorted.length}`;

  await drawOfficialExportFooter(ctx, {
    x: marginX,
    width: contentW,
    y: footerTopY,
    height: footerH,
    qrPayload,
    dateStr,
    timeStr,
    refText: `REF: UE-ALL-${monthStr} | TOTAL STAFF: ${sorted.length} | ${useTwoColumns ? '2-COL SHEET' : 'SINGLE SHEET'}`,
    subtitle: 'Unity Earning · E-Learning Platform',
    boxed: false,
  });

  return canvas;
}

export async function exportStaffDirectoryImage(
  staffList: StaffMember[],
  logoUrl?: string,
  format: ExportFormat = 'directory'
) {
  if (staffList.length === 0) return;

  const now = new Date();
  const dateTag = `${now.getFullYear()}_${(now.getMonth() + 1).toString().padStart(2, '0')}_${now.getDate().toString().padStart(2, '0')}`;

  if (format === 'all_in_one') {
    const canvas = await generateAllInOneTableCanvas(staffList, logoUrl);
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const link = document.createElement('a');
    link.download = `Unity_Payment_All_In_One_${dateTag}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  if (format === 'table') {
    const tablePages = paginateReportTableRows(staffList, 23);
    const totalPages = tablePages.length;

    for (let page = 1; page <= totalPages; page++) {
      const pageRows = tablePages[page - 1];
      const canvas = await generateReportTableCanvas(
        staffList.length,
        page,
        totalPages,
        pageRows,
        logoUrl
      );

      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      link.download = `Unity_Payment_Report_Table_Page_${page}_${dateTag}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (page < totalPages) {
        await new Promise((res) => setTimeout(res, 350));
      }
    }
    return;
  }

  const paginatedPages = buildPaginatedItems(staffList);
  const totalPages = paginatedPages.length;

  for (let page = 1; page <= totalPages; page++) {
    const pageItems = paginatedPages[page - 1];
    const canvas = await generatePhoneFrameCanvas(staffList, page, totalPages, pageItems, logoUrl);
    const dataUrl = canvas.toDataURL('image/png', 1.0);

    const link = document.createElement('a');
    link.download = `Unity_Payment_Directory_Page_${page}_${dateTag}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (page < totalPages) {
      await new Promise((res) => setTimeout(res, 350));
    }
  }
}

export async function exportStaffDirectoryPdf(
  staffList: StaffMember[],
  logoUrl?: string,
  format: ExportFormat = 'directory'
) {
  if (staffList.length === 0) return;

  const now = new Date();
  const monthTag = `${now.getFullYear()}_${(now.getMonth() + 1).toString().padStart(2, '0')}`;

  if (format === 'all_in_one') {
    const canvas = await generateAllInOneTableCanvas(staffList, logoUrl);
    const isLandscape = canvas.width > canvas.height;
    const widthMm = isLandscape ? 297 : 210;
    const heightMm = Math.round((canvas.height / canvas.width) * widthMm);

    const doc = new jsPDF({
      orientation: isLandscape ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [widthMm, heightMm],
    });

    // Lossless PNG keeps table typography razor-sharp with zero JPEG artifacts
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, widthMm, heightMm, undefined, 'FAST');
    doc.save(`Unity_Payment_All_In_One_${monthTag}.pdf`);
    return;
  }

  if (format === 'table') {
    const tablePages = paginateReportTableRows(staffList, 23);
    const totalPages = tablePages.length;
    const pageWidth = 210;
    const pageHeight = 297;

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    for (let page = 1; page <= totalPages; page++) {
      if (page > 1) {
        doc.addPage('a4', 'portrait');
      }

      const pageRows = tablePages[page - 1];
      const canvas = await generateReportTableCanvas(
        staffList.length,
        page,
        totalPages,
        pageRows,
        logoUrl
      );

      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
    }

    doc.save(`Unity_Payment_Report_Table_${monthTag}.pdf`);
    return;
  }

  const paginatedPages = buildPaginatedItems(staffList);
  const totalPages = paginatedPages.length;

  const pageWidth = 108;
  const pageHeight = 192;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight]
  });

  for (let page = 1; page <= totalPages; page++) {
    if (page > 1) {
      doc.addPage([pageWidth, pageHeight], 'portrait');
    }

    const pageItems = paginatedPages[page - 1];
    const canvas = await generatePhoneFrameCanvas(staffList, page, totalPages, pageItems, logoUrl);
    const imgData = canvas.toDataURL('image/png');

    doc.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  }

  const fileName = `Unity_Payment_Directory_Official_${monthTag}.pdf`;
  doc.save(fileName);
}
