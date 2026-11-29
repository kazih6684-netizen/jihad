import { jsPDF } from 'jspdf';
import {
  StaffMember,
  StaffCategory,
  STAFF_CATEGORIES,
  CATEGORY_HIERARCHY_ORDER
} from '../types';

async function ensureFontsLoaded(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
      await Promise.all([
        document.fonts.load('800 28px "Plus Jakarta Sans"'),
        document.fonts.load('700 22px "Hind Siliguri"'),
        document.fonts.load('600 18px "Hind Siliguri"'),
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
    img.crossOrigin = 'anonymous';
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
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const padded = String(num).padStart(2, '0');
  return padded.replace(/\d/g, (d) => bnDigits[parseInt(d, 10)]);
}

const FORMAL_CATEGORY_LABELS: Record<StaffCategory, { title: string; rowLabel: string; short: string }> = {
  'Senior Team Leader': {
    title: 'সিনিয়র টিম লিডার (Senior Team Leader)',
    rowLabel: 'সিনিয়র টিম লিডার (STL)',
    short: 'STL',
  },
  'Team Leader': {
    title: 'টিম লিডার (Team Leader)',
    rowLabel: 'টিম লিডার (TL)',
    short: 'TL',
  },
  'Senior Counselor': {
    title: 'সিনিয়র কাউন্সেলর (Senior Counselor)',
    rowLabel: 'সিনিয়র কাউন্সেলর (SC)',
    short: 'SC',
  },
  'Counselor': {
    title: 'কাউন্সেলর (Counselor)',
    rowLabel: 'কাউন্সেলর (Counselor)',
    short: 'CO',
  },
  'Teacher': {
    title: 'শিক্ষক (Teacher)',
    rowLabel: 'শিক্ষক (Teacher)',
    short: 'TR',
  },
  'Team Trainer': {
    title: 'টিম ট্রেইনার (Team Trainer)',
    rowLabel: 'টিম ট্রেইনার (TT)',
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

    return a.name.localeCompare(b.name, 'bn');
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
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(truncated + '...').width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated + '...';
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

function drawOfficialSeal(ctx: CanvasRenderingContext2D, centerX: number, centerY: number) {
  ctx.save();
  ctx.translate(centerX, centerY);

  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(30, 58, 138, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#eff6ff';
  ctx.fillRect(-34, -10, 68, 20);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 1;
  ctx.strokeRect(-34, -10, 68, 20);

  ctx.fillStyle = '#1e3a8a';
  ctx.textAlign = 'center';
  ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('UNITY EARNING', 0, -16);

  ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('APPROVED', 0, 4);

  ctx.font = '700 7px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VERIFIED SEAL', 0, 22);

  ctx.restore();
}

/**
 * Draws an authentic flowing handwritten ink signature (non-font Bezier strokes)
 * for Admin Jihadul Islam.
 */
function drawHandwrittenSignature(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  scale = 1.1
) {
  ctx.save();
  // Original viewBox is 210 x 58 -> center at 105
  ctx.translate(centerX - 105 * scale, topY);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#1e3a8a';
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

  // 1. Clean Crisp Official White Paper Surface (No black outer border)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle formal hairline margin frame
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 22, 22, canvasWidth - 44, canvasHeight - 44, 12, false, true);

  // 2. Executive Letterhead Header
  const contentX = 44;
  const contentW = 992;
  const headerY = 44;
  const headerH = 200;

  const headerGrad = ctx.createLinearGradient(contentX, headerY, contentX + contentW, headerY + headerH);
  headerGrad.addColorStop(0, '#0b1220');
  headerGrad.addColorStop(0.6, '#13203b');
  headerGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = headerGrad;
  drawRoundedRect(ctx, contentX, headerY, contentW, headerH, 14, true, false);

  // Gold Top Accent Bar
  ctx.fillStyle = '#c8a24b';
  ctx.fillRect(contentX, headerY, contentW, 4);

  // Circular Logo (Uploaded custom logo OR UE circular crest)
  const logoCenterX = contentX + 64;
  const logoCenterY = headerY + 66;
  const logoRadius = 36;

  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = logoImg ? '#ffffff' : 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.clip();

  if (logoImg) {
    // Cover-fit image inside circle
    const size = logoRadius * 2;
    const scale = Math.max(size / logoImg.width, size / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(
      logoImg,
      logoCenterX - drawW / 2,
      logoCenterY - drawH / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UE', logoCenterX, logoCenterY + 8);
  }
  ctx.restore();

  // Circular Gold Ring around Logo
  ctx.strokeStyle = '#c8a24b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Brand Title & English "E-Learning Platform" Subtitle
  const titleX = logoCenterX + logoRadius + 24;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('UNITY EARNING', titleX, headerY + 52);

  ctx.fillStyle = '#e5c476';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('E-LEARNING PLATFORM', titleX, headerY + 76);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Official Staff Payment Directory · পদবীভিত্তিক তালিকা', titleX, headerY + 105);

  // Right Official Status Text inside Letterhead
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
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
    `তারিখ: ${dateStr}`,
    `সময়: ${timeStr}`,
    `মোট স্টাফ: ${toBanglaSerial(staffList.length)} জন`,
    `পৃষ্ঠা: ${toBanglaSerial(pageNumber)} / ${toBanglaSerial(totalPages)}`
  ];

  const colW = (contentW - 56) / metaItems.length;
  metaItems.forEach((text, idx) => {
    const centerX = contentX + 28 + colW * idx + colW / 2;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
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

  // 3. Formal Table Column Header Bar
  const tableHeaderY = 262;
  const tableHeaderH = 44;
  const colSlX = 60;
  const colNameX = 136;
  const colDesigX = 482;
  const colMethodX = 724;
  const colNumberX = 850;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(contentX, tableHeaderY, contentW, tableHeaderH);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(contentX, tableHeaderY);
  ctx.lineTo(contentX + contentW, tableHeaderY);
  ctx.moveTo(contentX, tableHeaderY + tableHeaderH);
  ctx.lineTo(contentX + contentW, tableHeaderY + tableHeaderH);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 15px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ক্রম', colSlX, tableHeaderY + 28);
  ctx.fillText('স্টাফের নাম', colNameX, tableHeaderY + 28);
  ctx.fillText('পদবী (DESIGNATION)', colDesigX, tableHeaderY + 28);
  ctx.fillText('মেথড', colMethodX + 16, tableHeaderY + 28);
  ctx.fillText('পেমেন্ট নম্বর', colNumberX, tableHeaderY + 28);

  // 6. Render Categorized Sections & Staff Rows
  let currentY = tableHeaderY + tableHeaderH + 10;

  pageItems.forEach((item) => {
    if (item.type === 'category_header') {
      const bannerH = 44;
      const isTopTier = item.category === 'Senior Team Leader';

      ctx.fillStyle = isTopTier ? '#0f172a' : '#1e293b';
      drawRoundedRect(ctx, contentX, currentY, contentW, bannerH, 6, true, false);

      ctx.fillStyle = isTopTier ? '#c8a24b' : '#334155';
      drawRoundedRect(ctx, contentX + 10, currentY + 8, 34, 28, 4, true, false);

      ctx.fillStyle = isTopTier ? '#0f172a' : '#f8fafc';
      ctx.font = '700 15px "Hind Siliguri", "JetBrains Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(item.sectionSerial, contentX + 27, currentY + 27);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.titleBn, contentX + 56, currentY + 28);

      const countText = `${toBanglaSerial(item.memberCount)} জন`;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 15px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(countText, contentX + contentW - 18, currentY + 27);

      currentY += bannerH + 6;
    } else {
      const rowH = item.height;
      const staff = item.staff;

      ctx.fillStyle = item.isEven ? '#ffffff' : '#f8fafc';
      ctx.fillRect(contentX, currentY, contentW, rowH);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(contentX, currentY + rowH);
      ctx.lineTo(contentX + contentW, currentY + rowH);
      ctx.stroke();

      // Serial Number
      ctx.fillStyle = '#64748b';
      ctx.font = '700 17px "Hind Siliguri", "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(item.globalSerial, colSlX, currentY + 36);

      // Staff Name
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 21px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      const fittedName = fitText(ctx, staff.name, 312);
      ctx.fillText(fittedName, colNameX, currentY + 36);

      // Designation
      const formalDesig = FORMAL_CATEGORY_LABELS[staff.category]?.rowLabel || staff.category;
      ctx.fillStyle = '#475569';
      ctx.font = '500 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
      const fittedCat = fitText(ctx, formalDesig, 214);
      ctx.fillText(fittedCat, colDesigX, currentY + 36);

      // High-Grade Solid Brand Payment Method Badge
      const method = staff.method;
      let mBg = '#1e293b';
      let mText = '#ffffff';

      if (method === 'bKash') {
        mBg = '#d81b60';
        mText = '#ffffff';
      } else if (method === 'Nagad') {
        mBg = '#ea580c';
        mText = '#ffffff';
      } else if (method === 'Rocket') {
        mBg = '#7c3aed';
        mText = '#ffffff';
      } else if (method === 'Upay') {
        mBg = '#ca8a04';
        mText = '#ffffff';
      }

      const mTagW = 92;
      const mTagH = 30;
      const mTagX = colMethodX;
      const mTagY = currentY + (rowH - mTagH) / 2;

      ctx.fillStyle = mBg;
      drawRoundedRect(ctx, mTagX, mTagY, mTagW, mTagH, 6, true, false);

      ctx.fillStyle = mText;
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(method.toUpperCase(), mTagX + mTagW / 2, mTagY + 20);

      // Payment Phone Number
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 19px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(staff.number, colNumberX, currentY + 36);

      currentY += rowH;
    }
  });

  // 5. Executive Official Footer & Admin Signature Block
  const footerY = 1700;
  const footerH = 170;

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, contentX, footerY, contentW, footerH, 10, true, true);

  // Dark Navy Top Rule on Footer Card
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(contentX, footerY, contentW, 3);

  // Left: Circular Seal & Verification Text
  drawOfficialSeal(ctx, contentX + 66, footerY + 86);

  const leftTextX = contentX + 124;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 16px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('অফিসিয়াল অনুমোদিত পেমেন্ট ডিরেক্টরি', leftTextX, footerY + 58);

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Unity Earning · E-Learning Platform', leftTextX, footerY + 86);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `REF: UE-${now.getFullYear()}-${String(pageNumber).padStart(2, '0')} | RECORD VERIFIED`,
    leftTextX,
    footerY + 116
  );

  // Center Vertical Divider
  const midDividerX = contentX + 594;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(midDividerX, footerY + 24);
  ctx.lineTo(midDividerX, footerY + footerH - 22);
  ctx.stroke();

  // Right: Admin Identification FIRST ("Jihadul Islam"), THEN Authentic Flowing Signature
  const sigCenterX = contentX + 793;
  ctx.textAlign = 'center';

  ctx.fillStyle = '#64748b';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('APPROVED BY ADMIN', sigCenterX, footerY + 32);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Jihadul Islam', sigCenterX, footerY + 55);

  // Flowing non-font handwritten pen signature right underneath
  drawHandwrittenSignature(ctx, sigCenterX, footerY + 62, 1.08);

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sigCenterX - 125, footerY + 130);
  ctx.lineTo(sigCenterX + 125, footerY + 130);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Authorized Signature · Unity Earning', sigCenterX, footerY + 148);

  return canvas;
}

export async function exportStaffDirectoryImage(staffList: StaffMember[], logoUrl?: string) {
  if (staffList.length === 0) return;

  const paginatedPages = buildPaginatedItems(staffList);
  const totalPages = paginatedPages.length;
  const now = new Date();
  const dateTag = `${now.getFullYear()}_${(now.getMonth() + 1).toString().padStart(2, '0')}_${now.getDate().toString().padStart(2, '0')}`;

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

export async function exportStaffDirectoryPdf(staffList: StaffMember[], logoUrl?: string) {
  if (staffList.length === 0) return;

  const paginatedPages = buildPaginatedItems(staffList);
  const totalPages = paginatedPages.length;
  const now = new Date();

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
    const imgData = canvas.toDataURL('image/jpeg', 0.96);

    doc.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
  }

  const fileName = `Unity_Payment_Directory_Official_${now.getFullYear()}_${(now.getMonth() + 1).toString().padStart(2, '0')}.pdf`;
  doc.save(fileName);
}
