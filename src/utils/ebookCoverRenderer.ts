import type { BookCoverTheme, GeneratedBookProject } from '../types/nexora';
import { getTrimDimensionsInches } from './ebookBuilder';
import { buildImagePdfBytesFromJpeg } from './ebookExporters';

interface ThemePalette {
  bgTop: string;
  bgBottom: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  scrimRgba: string;
}

const THEME_PALETTES: Record<BookCoverTheme, ThemePalette> = {
  'Editorial Noir': {
    bgTop: '#0F172A',
    bgBottom: '#020617',
    accent: '#F59E0B',
    textPrimary: '#F8FAFC',
    textMuted: '#CBD5E1',
    scrimRgba: 'rgba(2, 6, 23, 0.56)',
  },
  'Minimalist Serif': {
    bgTop: '#F4F1EA',
    bgBottom: '#E6E0D3',
    accent: '#9A3412',
    textPrimary: '#1C1917',
    textMuted: '#44403C',
    scrimRgba: 'rgba(244, 241, 234, 0.72)',
  },
  'Golden Horizon': {
    bgTop: '#1E1B4B',
    bgBottom: '#431407',
    accent: '#FBBF24',
    textPrimary: '#FFFBEB',
    textMuted: '#FDE68A',
    scrimRgba: 'rgba(24, 15, 36, 0.50)',
  },
  'Cyberpunk Neon': {
    bgTop: '#090D16',
    bgBottom: '#1E1B4B',
    accent: '#22D3EE',
    textPrimary: '#F8FAFC',
    textMuted: '#A5F3FC',
    scrimRgba: 'rgba(9, 13, 22, 0.58)',
  },
  'Botanical Sage': {
    bgTop: '#064E3B',
    bgBottom: '#022C22',
    accent: '#A7F3D0',
    textPrimary: '#ECFDF5',
    textMuted: '#D1FAE5',
    scrimRgba: 'rgba(2, 44, 34, 0.52)',
  },
  'Royal Crimson': {
    bgTop: '#450A0A',
    bgBottom: '#18181B',
    accent: '#FCA5A5',
    textPrimary: '#FEF2F2',
    textMuted: '#FECACA',
    scrimRgba: 'rgba(24, 10, 14, 0.56)',
  },
};

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: ThemePalette,
  artImg: HTMLImageElement | null
) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, palette.bgTop);
  grad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  if (artImg && artImg.naturalWidth > 0 && artImg.naturalHeight > 0) {
    const scale = Math.max(w / artImg.naturalWidth, h / artImg.naturalHeight);
    const dw = artImg.naturalWidth * scale;
    const dh = artImg.naturalHeight * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(artImg, dx, dy, dw, dh);
    ctx.restore();

    // Soft editorial contrast overlay for sharp readable typography
    const overlay = ctx.createLinearGradient(x, y, x, y + h);
    overlay.addColorStop(0, palette.scrimRgba);
    overlay.addColorStop(0.5, 'rgba(0,0,0,0.18)');
    overlay.addColorStop(1, palette.scrimRgba);
    ctx.fillStyle = overlay;
    ctx.fillRect(x, y, w, h);
  } else {
    // Architectural geometric foil accents when no raster art is loaded
    ctx.save();
    ctx.strokeStyle = palette.accent;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.52, w * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.52, w * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Editorial inset frame
  const inset = Math.round(w * 0.055);
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(2, w * 0.0025);
  ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawFrontCoverTypography(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  book: GeneratedBookProject,
  palette: ThemePalette
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const centerX = x + w / 2;
  const maxTextW = w * 0.78;

  // Genre kicker or Series badge at top
  const topLabel = book.kdp.seriesName
    ? `${book.kdp.seriesName}${book.kdp.seriesNumber ? ` · Book ${book.kdp.seriesNumber}` : ''}`
    : book.genre;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 ${Math.round(w * 0.028)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(topLabel.toUpperCase(), centerX, y + h * 0.095, maxTextW);

  // Main Book Title
  const titleFontSize = Math.round(w * 0.078);
  ctx.font = `700 ${titleFontSize}px Georgia, "Playfair Display", serif`;
  ctx.fillStyle = palette.textPrimary;
  ctx.shadowColor = palette.bgBottom;
  ctx.shadowBlur = Math.round(w * 0.02);
  const titleLines = wrapCanvasText(ctx, book.kdp.title || 'Untitled Book', maxTextW).slice(0, 4);
  let curY = y + h * 0.16;
  for (const line of titleLines) {
    ctx.fillText(line, centerX, curY);
    curY += titleFontSize * 1.18;
  }

  // Divider rule
  ctx.shadowBlur = 0;
  ctx.fillStyle = palette.accent;
  ctx.fillRect(centerX - w * 0.09, curY + h * 0.015, w * 0.18, Math.max(3, h * 0.002));

  // Subtitle
  if (book.kdp.subtitle) {
    const subSize = Math.round(w * 0.032);
    ctx.font = `400 ${subSize}px "Plus Jakarta Sans", Arial, sans-serif`;
    ctx.fillStyle = palette.textMuted;
    const subLines = wrapCanvasText(ctx, book.kdp.subtitle, maxTextW).slice(0, 3);
    let subY = curY + h * 0.036;
    for (const line of subLines) {
      ctx.fillText(line, centerX, subY);
      subY += subSize * 1.35;
    }
  }

  // Author Name anchored cleanly at bottom
  const authorSize = Math.round(w * 0.038);
  ctx.font = `700 ${authorSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillStyle = palette.textPrimary;
  ctx.fillText(book.kdp.penName || 'NEXORA Author', centerX, y + h * 0.875, maxTextW);
  ctx.restore();
}

/**
 * Renders the official Amazon Kindle eBook cover resolution (1600 x 2560 px, 1:1.6 aspect).
 */
export async function renderKindleEbookCoverDataUrl(
  book: GeneratedBookProject,
  scale = 0.5
): Promise<string> {
  if (typeof document === 'undefined') return '';
  const width = Math.round(1600 * scale);
  const height = Math.round(2560 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const palette = THEME_PALETTES[book.coverTheme] || THEME_PALETTES['Editorial Noir'];
  const artImg = book.coverArtUrl ? await loadHtmlImage(book.coverArtUrl) : null;

  drawCoverBackdrop(ctx, 0, 0, width, height, palette, artImg);
  drawFrontCoverTypography(ctx, 0, 0, width, height, book, palette);

  return canvas.toDataURL('image/png');
}

/**
 * Renders the full Amazon KDP Paperback Cover Wrap (Back Cover + Spine + Front Cover + Bleed).
 */
export async function renderPaperbackWrapCoverDataUrl(
  book: GeneratedBookProject,
  dpi = 150
): Promise<{ pngDataUrl: string; jpegDataUrl: string; widthPx: number; heightPx: number }> {
  if (typeof document === 'undefined') {
    return { pngDataUrl: '', jpegDataUrl: '', widthPx: 0, heightPx: 0 };
  }

  const bleedIn = book.kdp.bleed ? 0.125 : 0;
  const { widthIn, heightIn } = getTrimDimensionsInches(book.kdp.trimSize);
  const spineIn = Math.max(0.06, book.kdp.spineWidthInches || 0.25);
  const totalWIn = bleedIn * 2 + widthIn * 2 + spineIn;
  const totalHIn = bleedIn * 2 + heightIn;

  const widthPx = Math.round(totalWIn * dpi);
  const heightPx = Math.round(totalHIn * dpi);

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { pngDataUrl: '', jpegDataUrl: '', widthPx: 0, heightPx: 0 };

  const palette = THEME_PALETTES[book.coverTheme] || THEME_PALETTES['Editorial Noir'];
  const artImg = book.coverArtUrl ? await loadHtmlImage(book.coverArtUrl) : null;

  const trimW = Math.round(widthIn * dpi);
  const trimH = Math.round(heightIn * dpi);
  const bleedPx = Math.round(bleedIn * dpi);
  const spinePx = Math.round(spineIn * dpi);

  // Full background canvas fill across back + spine + front
  const bgGrad = ctx.createLinearGradient(0, 0, 0, heightPx);
  bgGrad.addColorStop(0, palette.bgTop);
  bgGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Front cover occupies right half after spine
  const frontX = bleedPx + trimW + spinePx;
  drawCoverBackdrop(ctx, frontX, bleedPx, trimW, trimH, palette, artImg);
  drawFrontCoverTypography(ctx, frontX, bleedPx, trimW, trimH, book, palette);

  // Spine text (rotated cleanly) when spine >= 0.18"
  const spineX = bleedPx + trimW;
  ctx.save();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1;
  ctx.strokeRect(spineX, bleedPx, spinePx, trimH);
  ctx.restore();

  if (spinePx >= 24) {
    ctx.save();
    ctx.translate(spineX + spinePx / 2, bleedPx + trimH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = palette.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSz = Math.max(11, Math.min(24, Math.round(spinePx * 0.42)));
    ctx.font = `700 ${fontSz}px Georgia, serif`;
    ctx.fillText(
      `${book.kdp.title.slice(0, 34)}  —  ${book.kdp.penName.slice(0, 22)}`,
      0,
      0,
      trimH * 0.8
    );
    ctx.restore();
  }

  // Back Cover (left side) with KDP blurb + Barcode safe zone
  const backX = bleedPx;
  const backPad = Math.round(trimW * 0.11);
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.font = `700 ${Math.round(trimW * 0.036)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(book.kdp.title.toUpperCase(), backX + backPad, bleedPx + backPad * 1.2, trimW - backPad * 2);

  ctx.fillStyle = palette.textMuted;
  const blurbSize = Math.round(trimW * 0.025);
  ctx.font = `400 ${blurbSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  const blurbLines = wrapCanvasText(
    ctx,
    book.kdp.descriptionPlain.replace(/\s+/g, ' '),
    trimW - backPad * 2
  ).slice(0, 14);
  let blurbY = bleedPx + backPad * 2.1;
  for (const line of blurbLines) {
    ctx.fillText(line, backX + backPad, blurbY);
    blurbY += blurbSize * 1.45;
  }

  // KDP Barcode White Safe Box (2" x 1.2" lower right of back cover)
  const barcodeW = Math.round(2.0 * dpi);
  const barcodeH = Math.round(1.2 * dpi);
  const barcodeX = backX + trimW - barcodeW - Math.round(0.35 * dpi);
  const barcodeY = bleedPx + trimH - barcodeH - Math.round(0.35 * dpi);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(barcodeX, barcodeY, barcodeW, barcodeH);
  ctx.fillStyle = '#334155';
  ctx.font = `500 ${Math.round(dpi * 0.09)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('KDP ISBN BARCODE ZONE', barcodeX + barcodeW / 2, barcodeY + barcodeH / 2);
  ctx.restore();

  return {
    pngDataUrl: canvas.toDataURL('image/png'),
    jpegDataUrl: canvas.toDataURL('image/jpeg', 0.92),
    widthPx,
    heightPx,
  };
}

export async function renderPaperbackCoverPdfBlob(book: GeneratedBookProject): Promise<Blob> {
  const wrap = await renderPaperbackWrapCoverDataUrl(book, 150);
  if (!wrap.jpegDataUrl) {
    return new Blob([''], { type: 'application/pdf' });
  }
  const base64 = wrap.jpegDataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const jpegBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    jpegBytes[i] = bin.charCodeAt(i);
  }
  const pdfBytes = buildImagePdfBytesFromJpeg(
    jpegBytes,
    wrap.widthPx,
    wrap.heightPx,
    book.kdp.coverWrapWidthInches,
    book.kdp.coverWrapHeightInches
  );
  const copy = new Uint8Array(pdfBytes.length);
  copy.set(pdfBytes);
  return new Blob([copy.buffer], { type: 'application/pdf' });
}
