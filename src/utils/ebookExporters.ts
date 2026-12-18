import type { GeneratedBookProject } from '../types/nexora';
import { getTrimDimensionsInches } from './ebookBuilder';

/* ==================== PURE BINARY ZIP BUILDER (SUPPORTS UNCOMPRESSED EPUB MIMETYPE) ==================== */

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface BinaryZipEntry {
  path: string;
  data: Uint8Array | string;
}

export function buildBinaryZipUint8(entries: BinaryZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const entry of entries) {
    const cleanPath = (entry.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleanPath) continue;
    const nameBytes = encoder.encode(cleanPath);
    const dataBytes =
      typeof entry.data === 'string' ? encoder.encode(entry.data) : entry.data;
    const crc = crc32Bytes(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store (method 0 — required for EPUB mimetype!)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localChunks.push(localHeader, dataBytes);
    centralChunks.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
    count += 1;
  }

  let centralSize = 0;
  for (const c of centralChunks) centralSize += c.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, count, true);
  ev.setUint16(10, count, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + endRecord.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of localChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  out.set(endRecord, pos);
  return out;
}

function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dataUrlToBytes(dataUrl?: string): { bytes: Uint8Array; mime: string; ext: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const header = dataUrl.slice(5, comma);
  const mime = header.split(';')[0].trim().toLowerCase();
  const ext = mime.includes('png') ? 'png' : mime.includes('svg') ? 'svg' : 'jpg';
  const payload = dataUrl.slice(comma + 1);
  if (header.includes(';base64')) {
    const bin = atob(payload);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return { bytes, mime, ext };
  }
  const decoded = decodeURIComponent(payload);
  return { bytes: new TextEncoder().encode(decoded), mime, ext };
}

function paragraphsToXhtml(text: string): string {
  const blocks = (text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      if (block.startsWith('### ')) {
        return `<h4>${escapeXml(block.slice(4).trim())}</h4>`;
      }
      if (block.startsWith('## ')) {
        return `<h3>${escapeXml(block.slice(3).trim())}</h3>`;
      }
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l))) {
        const items = lines.map((l) => `<li>${escapeXml(l.replace(/^[-*]\s+/, ''))}</li>`).join('');
        return `<ul>${items}</ul>`;
      }
      if (lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l))) {
        const items = lines.map((l) => `<li>${escapeXml(l.replace(/^\d+\.\s+/, ''))}</li>`).join('');
        return `<ol>${items}</ol>`;
      }
      const safe = escapeXml(block).replace(/\n/g, '<br/>');
      return `<p>${safe}</p>`;
    })
    .join('\n');
}

/* ==================== 1. EPUB 3 ARCHIVE (.epub) ==================== */

export function buildEpubBytes(book: GeneratedBookProject): Uint8Array {
  const uid = `urn:uuid:${book.id}`;
  const langCode = book.kdp.language.toLowerCase().startsWith('hindi') ? 'hi' : 'en';
  const coverAsset = dataUrlToBytes(book.renderedEbookCoverDataUrl || book.coverArtUrl);

  const entries: BinaryZipEntry[] = [
    // EPUB OCF requirement: mimetype MUST be first & stored uncompressed
    { path: 'mimetype', data: 'application/epub+zip' },
    {
      path: 'META-INF/container.xml',
      data: `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
    },
    {
      path: 'OEBPS/styles.css',
      data: `body { font-family: Georgia, "Times New Roman", serif; line-height: 1.65; margin: 5%; color: #1a1a1a; }
h1, h2, h3 { font-family: Georgia, serif; line-height: 1.25; margin-top: 1.2em; margin-bottom: 0.6em; }
h1.title { font-size: 2em; text-align: center; margin-top: 2em; }
p.subtitle { font-size: 1.15em; text-align: center; color: #555; margin-bottom: 2em; }
p.author { font-size: 1em; text-align: center; font-weight: bold; }
p { margin: 0 0 0.85em 0; text-indent: 0; }
.toc-list { list-style: none; padding-left: 0; }
.toc-list li { margin: 0.4em 0; }`,
    },
  ];

  const manifestItems: string[] = [
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>`,
  ];
  const spineItems: string[] = [`<itemref idref="titlepage"/>`];

  if (coverAsset) {
    const coverPath = `images/cover.${coverAsset.ext}`;
    entries.push({ path: `OEBPS/${coverPath}`, data: coverAsset.bytes });
    manifestItems.push(
      `<item id="cover-image" href="${coverPath}" media-type="${coverAsset.mime}" properties="cover-image"/>`,
      `<item id="cover-page" href="cover.xhtml" media-type="application/xhtml+xml"/>`
    );
    entries.push({
      path: 'OEBPS/cover.xhtml',
      data: `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${langCode}">
<head><title>Cover</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body style="margin:0;padding:0;text-align:center;">
  <img src="${coverPath}" alt="${escapeXml(book.kdp.title)} Cover" style="max-width:100%;height:auto;"/>
</body>
</html>`,
    });
    spineItems.unshift(`<itemref idref="cover-page"/>`);
  }

  entries.push({
    path: 'OEBPS/titlepage.xhtml',
    data: `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${langCode}">
<head><title>${escapeXml(book.kdp.title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <h1 class="title">${escapeXml(book.kdp.title)}</h1>
  ${book.kdp.subtitle ? `<p class="subtitle">${escapeXml(book.kdp.subtitle)}</p>` : ''}
  <p class="author">By ${escapeXml(book.kdp.penName)}</p>
  <hr/>
  <p><strong>Dedication:</strong> ${escapeXml(book.dedication)}</p>
  <h2>Foreword</h2>
  ${paragraphsToXhtml(book.foreword)}
</body>
</html>`,
  });

  const navLinks: string[] = [`<li><a href="titlepage.xhtml">Title &amp; Foreword</a></li>`];
  const ncxPoints: string[] = [
    `<navPoint id="navPoint-0" playOrder="1"><navLabel><text>Title &amp; Foreword</text></navLabel><content src="titlepage.xhtml"/></navPoint>`,
  ];

  book.chapters.forEach((ch, idx) => {
    const fileName = `chapter-${idx + 1}.xhtml`;
    const id = `ch${idx + 1}`;
    manifestItems.push(`<item id="${id}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineItems.push(`<itemref idref="${id}"/>`);
    navLinks.push(`<li><a href="${fileName}">Chapter ${ch.number}: ${escapeXml(ch.title)}</a></li>`);
    ncxPoints.push(
      `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 2}"><navLabel><text>Chapter ${ch.number}: ${escapeXml(ch.title)}</text></navLabel><content src="${fileName}"/></navPoint>`
    );

    entries.push({
      path: `OEBPS/${fileName}`,
      data: `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${langCode}">
<head><title>Chapter ${ch.number}: ${escapeXml(ch.title)}</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <h2>Chapter ${ch.number}: ${escapeXml(ch.title)}</h2>
  ${paragraphsToXhtml(ch.content)}
</body>
</html>`,
    });
  });

  manifestItems.push(`<item id="backmatter" href="backmatter.xhtml" media-type="application/xhtml+xml"/>`);
  spineItems.push(`<itemref idref="backmatter"/>`);
  navLinks.push(`<li><a href="backmatter.xhtml">Epilogue &amp; About the Author</a></li>`);
  entries.push({
    path: 'OEBPS/backmatter.xhtml',
    data: `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${langCode}">
<head><title>Epilogue &amp; About the Author</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <h2>Epilogue</h2>
  ${paragraphsToXhtml(book.epilogue)}
  <h2>About the Author</h2>
  ${paragraphsToXhtml(book.aboutAuthor)}
</body>
</html>`,
  });

  entries.push({
    path: 'OEBPS/nav.xhtml',
    data: `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${langCode}">
<head><title>Table of Contents</title><link rel="stylesheet" type="text/css" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h2>Table of Contents</h2>
    <ol class="toc-list">
      ${navLinks.join('\n      ')}
    </ol>
  </nav>
</body>
</html>`,
  });

  entries.push({
    path: 'OEBPS/toc.ncx',
    data: `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(uid)}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escapeXml(book.kdp.title)}</text></docTitle>
  <navMap>
    ${ncxPoints.join('\n    ')}
  </navMap>
</ncx>`,
  });

  entries.push({
    path: 'OEBPS/content.opf',
    data: `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${escapeXml(uid)}</dc:identifier>
    <dc:title>${escapeXml(book.kdp.title)}</dc:title>
    <dc:creator>${escapeXml(book.kdp.penName)}</dc:creator>
    <dc:language>${langCode}</dc:language>
    <dc:description>${escapeXml(book.kdp.descriptionPlain)}</dc:description>
    <meta property="dcterms:modified">${new Date(book.updatedAt || Date.now()).toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`,
  });

  return buildBinaryZipUint8(entries);
}

export function buildEpubBlob(book: GeneratedBookProject): Blob {
  return uint8ToBlob(buildEpubBytes(book), 'application/epub+zip');
}

/* ==================== 2. PRINT-READY BINARY PDF GENERATOR (.pdf) ==================== */

function toWinAnsiSafe(text: string): string {
  // Replace smart quotes/dashes with safe Latin-1 / ASCII equivalents for standard PDF Type1 fonts
  const normalized = (text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*');

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 10 || (code >= 32 && code <= 126)) {
      out += normalized[i];
    } else if (code >= 160 && code <= 255) {
      out += normalized[i];
    } else {
      out += ' ';
    }
  }
  return out;
}

function escapePdfLiteral(str: string): string {
  return toWinAnsiSafe(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const words = toWinAnsiSafe(text).trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

interface PdfLineSpec {
  text: string;
  size: number;
  bold?: boolean;
  align?: 'left' | 'center';
  indent?: number;
  gapAfter?: number;
}

export function buildBookInteriorPdfBytes(book: GeneratedBookProject): Uint8Array {
  const { widthIn, heightIn } = getTrimDimensionsInches(book.kdp.trimSize);
  const pageW = Math.round(widthIn * 72);
  const pageH = Math.round(heightIn * 72);
  const marginX = 52;
  const marginTop = 64;
  const marginBottom = 58;
  const usableWidth = pageW - marginX * 2;
  const maxBodyChars = Math.max(36, Math.floor(usableWidth / 5.3));

  const pages: string[][] = [];

  const renderFlow = (blocks: PdfLineSpec[], includeFooterHeader = true, startPageNum = 1) => {
    let curY = pageH - marginTop;
    let ops: string[] = [];
    let pageNumber = startPageNum;

    const flushPage = () => {
      if (includeFooterHeader) {
        ops.push(
          `BT /F1 8 Tf 0.45 0.45 0.45 rg ${marginX} ${pageH - 36} Td (${escapePdfLiteral(book.kdp.title.slice(0, 48))}) Tj ET`,
          `BT /F1 8.5 Tf 0.35 0.35 0.35 rg ${(pageW / 2 - 8).toFixed(1)} 32 Td (${pageNumber}) Tj ET`
        );
      }
      pages.push(ops);
      ops = [];
      curY = pageH - marginTop;
      pageNumber += 1;
    };

    for (const blk of blocks) {
      const lineStep = blk.size * 1.45;
      if (curY - lineStep < marginBottom) {
        flushPage();
      }
      const fontKey = blk.bold ? '/F2' : '/F1';
      let drawX = marginX + (blk.indent || 0);
      if (blk.align === 'center') {
        const approxW = blk.text.length * blk.size * 0.46;
        drawX = Math.max(marginX, (pageW - approxW) / 2);
      }
      ops.push(
        `BT ${fontKey} ${blk.size} Tf 0.1 0.1 0.1 rg ${drawX.toFixed(1)} ${curY.toFixed(1)} Td (${escapePdfLiteral(blk.text)}) Tj ET`
      );
      curY -= lineStep + (blk.gapAfter || 0);
    }
    if (ops.length > 0) {
      flushPage();
    }
  };

  // Title Page
  const titleBlocks: PdfLineSpec[] = [
    { text: '', size: 12, gapAfter: 80 },
    ...wrapTextLines(book.kdp.title, 26).map((line) => ({
      text: line,
      size: 22,
      bold: true,
      align: 'center' as const,
      gapAfter: 4,
    })),
    ...(book.kdp.subtitle
      ? wrapTextLines(book.kdp.subtitle, 42).map((line) => ({
          text: line,
          size: 12,
          align: 'center' as const,
          gapAfter: 4,
        }))
      : []),
    { text: '', size: 12, gapAfter: 36 },
    { text: `By ${book.kdp.penName}`, size: 13, bold: true, align: 'center', gapAfter: 14 },
    { text: `${book.genre} · ${book.kdp.language} Edition`, size: 10, align: 'center', gapAfter: 12 },
  ];
  renderFlow(titleBlocks, false);

  // Copyright & Frontmatter Page
  const frontBlocks: PdfLineSpec[] = [
    { text: book.kdp.title, size: 13, bold: true, gapAfter: 4 },
    { text: `Copyright (c) ${new Date().getFullYear()} ${book.kdp.penName}. All rights reserved.`, size: 10, gapAfter: 12 },
    { text: `Trim Size: ${book.kdp.trimSize} in · Edition ${book.kdp.editionNumber || '1'}`, size: 9.5, gapAfter: 20 },
    { text: 'Dedication', size: 12, bold: true, gapAfter: 6 },
    ...wrapTextLines(book.dedication, maxBodyChars).map((l) => ({ text: l, size: 10.5 })),
    { text: '', size: 10, gapAfter: 12 },
    { text: 'Foreword', size: 12, bold: true, gapAfter: 6 },
    ...wrapTextLines(book.foreword, maxBodyChars).map((l) => ({ text: l, size: 10.5 })),
    { text: '', size: 10, gapAfter: 14 },
    { text: 'Table of Contents', size: 13, bold: true, gapAfter: 8 },
    ...book.chapters.map((ch) => ({
      text: `${ch.number}. ${ch.title}`,
      size: 10.5,
      gapAfter: 3,
    })),
  ];
  renderFlow(frontBlocks, true, 1);

  // Chapters (each chapter starts cleanly on a new page)
  let runningPage = pages.length;
  for (const ch of book.chapters) {
    const chBlocks: PdfLineSpec[] = [
      { text: `CHAPTER ${ch.number}`, size: 10, bold: true, gapAfter: 4 },
      ...wrapTextLines(ch.title, 34).map((l) => ({ text: l, size: 16, bold: true, gapAfter: 6 })),
      { text: '', size: 8, gapAfter: 8 },
    ];
    const paras = ch.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    for (const para of paras) {
      if (para.startsWith('## ') || para.startsWith('### ')) {
        const headingText = para.replace(/^#{2,3}\s+/, '').trim();
        chBlocks.push({ text: '', size: 6, gapAfter: 2 });
        wrapTextLines(headingText, Math.max(28, maxBodyChars - 10)).forEach((line, idx, arr) => {
          chBlocks.push({
            text: line,
            size: 12,
            bold: true,
            gapAfter: idx === arr.length - 1 ? 5 : 0,
          });
        });
        continue;
      }

      const lines = para.split('\n').map((l) => l.trim()).filter(Boolean);
      const isList = lines.length > 0 && lines.every((l) => /^([-*]|\d+\.)\s+/.test(l));
      if (isList) {
        for (const item of lines) {
          const cleanItem = item.replace(/^[-*]\s+/, '* ');
          const wrapped = wrapTextLines(cleanItem, maxBodyChars - 6);
          wrapped.forEach((line, idx) => {
            chBlocks.push({
              text: line,
              size: 10.2,
              indent: 14,
              gapAfter: idx === wrapped.length - 1 ? 4 : 0,
            });
          });
        }
        chBlocks.push({ text: '', size: 5, gapAfter: 2 });
        continue;
      }

      const wrapped = wrapTextLines(para, maxBodyChars);
      wrapped.forEach((line, idx) => {
        chBlocks.push({
          text: line,
          size: 10.5,
          gapAfter: idx === wrapped.length - 1 ? 8 : 0,
        });
      });
    }
    const beforeLen = pages.length;
    renderFlow(chBlocks, true, runningPage);
    runningPage += pages.length - beforeLen;
  }

  // Epilogue & About Author
  const backBlocks: PdfLineSpec[] = [
    { text: 'Epilogue', size: 15, bold: true, gapAfter: 10 },
    ...wrapTextLines(book.epilogue, maxBodyChars).map((l) => ({ text: l, size: 10.5 })),
    { text: '', size: 10, gapAfter: 16 },
    { text: 'About the Author', size: 14, bold: true, gapAfter: 8 },
    ...wrapTextLines(book.aboutAuthor, maxBodyChars).map((l) => ({ text: l, size: 10.5 })),
  ];
  renderFlow(backBlocks, true, runningPage);

  return assembleAsciiPdfDocument(pageW, pageH, pages);
}

function assembleAsciiPdfDocument(pageW: number, pageH: number, pageStreams: string[][]): Uint8Array {
  const objects: string[] = [];
  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Helvetica Regular, Obj 4: Helvetica Bold
  const pageCount = Math.max(1, pageStreams.length);
  const firstPageObj = 5;
  const kidsRefs = Array.from({ length: pageCount }, (_, i) => `${firstPageObj + i * 2} 0 R`).join(' ');

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${pageCount} >>\nendobj\n`);
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`);

  for (let i = 0; i < pageCount; i++) {
    const pageObjId = firstPageObj + i * 2;
    const contentObjId = pageObjId + 1;
    const streamBody = (pageStreams[i] || []).join('\n');
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function buildBookInteriorPdfBlob(book: GeneratedBookProject): Blob {
  return uint8ToBlob(buildBookInteriorPdfBytes(book), 'application/pdf');
}

export function buildImagePdfBytesFromJpeg(
  jpegBytes: Uint8Array,
  pixelW: number,
  pixelH: number,
  widthInches: number,
  heightInches: number
): Uint8Array {
  const ptW = Math.round(widthInches * 72);
  const ptH = Math.round(heightInches * 72);
  const encoder = new TextEncoder();

  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    parts.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(bytePos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );
  offsets.push(bytePos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pixelW} /Height ${pixelH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const drawStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im1 Do\nQ\n`;
  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${drawStream.length} >>\nstream\n${drawStream}endstream\nendobj\n`);

  const xrefStart = bytePos;
  pushStr(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(bytePos);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

/* ==================== 3. MICROSOFT WORD (.docx) ARCHIVE ==================== */

export function buildBookDocxBytes(book: GeneratedBookProject): Uint8Array {
  const mkPara = (text: string, style?: string) => {
    const pPr = style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
    return `<w:p>${pPr}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  };

  const bodyBlocks: string[] = [
    mkPara(book.kdp.title, 'Title'),
    ...(book.kdp.subtitle ? [mkPara(book.kdp.subtitle, 'Subtitle')] : []),
    mkPara(`By ${book.kdp.penName}`, 'Normal'),
    mkPara('Dedication', 'Heading1'),
    mkPara(book.dedication, 'Normal'),
    mkPara('Foreword', 'Heading1'),
    ...book.foreword.split(/\n{2,}/).filter(Boolean).map((p) => mkPara(p.trim(), 'Normal')),
  ];

  for (const ch of book.chapters) {
    bodyBlocks.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    bodyBlocks.push(mkPara(`Chapter ${ch.number}: ${ch.title}`, 'Heading1'));
    for (const para of ch.content.split(/\n{2,}/).filter(Boolean)) {
      const clean = para.trim();
      if (clean.startsWith('## ') || clean.startsWith('### ')) {
        bodyBlocks.push(mkPara(clean.replace(/^#{2,3}\s+/, ''), 'Subtitle'));
      } else {
        for (const subLine of clean.split('\n').filter(Boolean)) {
          bodyBlocks.push(mkPara(subLine.trim(), 'Normal'));
        }
      }
    }
  }

  bodyBlocks.push(mkPara('Epilogue', 'Heading1'));
  bodyBlocks.push(mkPara(book.epilogue, 'Normal'));
  bodyBlocks.push(mkPara('About the Author', 'Heading1'));
  bodyBlocks.push(mkPara(book.aboutAuthor, 'Normal'));

  return buildBinaryZipUint8([
    {
      path: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
    },
    {
      path: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    },
    {
      path: 'word/_rels/document.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    {
      path: 'word/styles.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="48"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:rPr><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>
</w:styles>`,
    },
    {
      path: 'word/document.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyBlocks.join('\n    ')}
    <w:sectPr/>
  </w:body>
</w:document>`,
    },
  ]);
}

export function buildBookDocxBlob(book: GeneratedBookProject): Blob {
  return uint8ToBlob(
    buildBookDocxBytes(book),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
}

/* ==================== 4. HTML, MARKDOWN & PLAIN TEXT ==================== */

export function buildBookHtmlString(book: GeneratedBookProject): string {
  const coverImg = book.renderedEbookCoverDataUrl || book.coverArtUrl;
  const chaptersHtml = book.chapters
    .map(
      (ch) => `<section class="chapter">
  <h2>Chapter ${ch.number}: ${escapeXml(ch.title)}</h2>
  ${paragraphsToXhtml(ch.content)}
</section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${escapeXml(book.kdp.title)}</title>
<style>
  body { font-family: Georgia, serif; max-width: 740px; margin: 48px auto; padding: 0 24px; line-height: 1.7; color: #18181b; }
  header { text-align: center; margin-bottom: 56px; border-bottom: 1px solid #e4e4e7; padding-bottom: 40px; }
  img.cover { max-width: 320px; border-radius: 6px; box-shadow: 0 12px 30px rgba(0,0,0,0.18); margin-bottom: 24px; }
  h1 { font-size: 2.3rem; margin: 0 0 8px; }
  .sub { font-size: 1.15rem; color: #52525b; margin: 0 0 14px; }
  .chapter { page-break-before: always; margin-top: 48px; }
  h2 { font-size: 1.5rem; margin-bottom: 16px; }
</style>
</head>
<body>
<header>
  ${coverImg ? `<img class="cover" src="${coverImg}" alt="${escapeXml(book.kdp.title)} Cover"/>` : ''}
  <h1>${escapeXml(book.kdp.title)}</h1>
  ${book.kdp.subtitle ? `<p class="sub">${escapeXml(book.kdp.subtitle)}</p>` : ''}
  <p><strong>By ${escapeXml(book.kdp.penName)}</strong></p>
</header>
<section>
  <h2>Dedication</h2>
  <p>${escapeXml(book.dedication)}</p>
  <h2>Foreword</h2>
  ${paragraphsToXhtml(book.foreword)}
</section>
${chaptersHtml}
<section class="chapter">
  <h2>Epilogue</h2>
  ${paragraphsToXhtml(book.epilogue)}
  <h2>About the Author</h2>
  ${paragraphsToXhtml(book.aboutAuthor)}
</section>
</body>
</html>`;
}

export function buildBookMarkdownString(book: GeneratedBookProject): string {
  const parts = [
    `# ${book.kdp.title}`,
    book.kdp.subtitle ? `*${book.kdp.subtitle}*` : '',
    `**By ${book.kdp.penName}** | Genre: ${book.genre} | Language: ${book.kdp.language}`,
    '',
    '## Dedication',
    book.dedication,
    '',
    '## Foreword',
    book.foreword,
    '',
    ...book.chapters.flatMap((ch) => [`## Chapter ${ch.number}: ${ch.title}`, '', ch.content, '']),
    '## Epilogue',
    book.epilogue,
    '',
    '## About the Author',
    book.aboutAuthor,
  ];
  return parts.filter((line) => line !== undefined).join('\n\n');
}

export function buildBookTextString(book: GeneratedBookProject): string {
  const divider = '============================================================';
  return [
    book.kdp.title.toUpperCase(),
    book.kdp.subtitle || '',
    `By ${book.kdp.penName}`,
    divider,
    '',
    'DEDICATION',
    book.dedication,
    '',
    'FOREWORD',
    book.foreword,
    '',
    ...book.chapters.flatMap((ch) => [
      `CHAPTER ${ch.number}: ${ch.title.toUpperCase()}`,
      '-'.repeat(40),
      ch.content,
      '',
    ]),
    'EPILOGUE',
    book.epilogue,
    '',
    'ABOUT THE AUTHOR',
    book.aboutAuthor,
  ].join('\n\n');
}

/* ==================== 5. AMAZON KDP COPY-PASTE SHEET & ALL-IN-ONE ZIP ==================== */

export function buildKdpCopySheetText(book: GeneratedBookProject): string {
  const k = book.kdp;
  return `AMAZON KDP DIRECT PUBLISHING KIT (READY TO PASTE)
============================================================
Note: All metadata and files below are prepared for Amazon KDP.
You ONLY need to sign into kdp.amazon.com, upload your manuscript + cover,
select your AI-generated content declaration, and set your Pricing & Royalties.

[1] KINDLE EBOOK & PAPERBACK DETAILS
------------------------------------------------------------
Language:            ${k.language}
Book Title:          ${k.title}
Subtitle:            ${k.subtitle || '(none)'}
Series Name:         ${k.seriesName || '(standalone)'}
Series Number:       ${k.seriesNumber || '(none)'}
Edition Number:      ${k.editionNumber || '1'}
Author First Name:   ${k.authorFirstName}
Author Last Name:    ${k.authorLastName}
Pen Name / Display:  ${k.penName}
Primary Marketplace: ${k.primaryMarketplace}
Publishing Rights:   I own the copyright and hold the necessary publishing rights
Reading Age:         ${k.readingAgeMin} to ${k.readingAgeMax}

[2] AMAZON KDP DESCRIPTION (HTML READY TO PASTE)
------------------------------------------------------------
${k.descriptionHtml}

[3] 7 BACKEND SEARCH KEYWORDS (<= 50 CHARS EACH)
------------------------------------------------------------
${k.keywords.map((kw, i) => `Keyword ${i + 1}: ${kw}`).join('\n')}

[4] RECOMMENDED AMAZON BISAC CATEGORIES
------------------------------------------------------------
${k.bisacCategories.map((c, i) => `Category ${i + 1}: ${c}`).join('\n')}

[5] PAPERBACK PRINT SPECIFICATIONS
------------------------------------------------------------
Trim Size:           ${k.trimSize} inches
Paper & Ink:         ${k.paperType.toUpperCase()}
Bleed Setting:       ${k.bleed ? 'Bleed (PDF only)' : 'No Bleed'}
Estimated Pages:     ${k.estimatedPageCount} pages
Calculated Spine:    ${k.spineWidthInches}" inches
Full Wrap Cover:     ${k.coverWrapWidthInches}" × ${k.coverWrapHeightInches}" inches

[6] LEFT FOR YOU ON AMAZON KDP (AUTHOR ACTION REQUIRED)
------------------------------------------------------------
- AI-Generated / AI-Assisted Content Declaration (select honestly inside KDP Content tab)
- List Price, Territory Rights & 35%/70% Royalty Tier (set inside KDP Pricing tab)
`;
}

export function buildCompleteKdpBundleZipBlob(book: GeneratedBookProject): Blob {
  const slug =
    book.kdp.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'nexora-book';

  const entries: BinaryZipEntry[] = [
    { path: `${slug}-kindle-ebook.epub`, data: buildEpubBytes(book) },
    { path: `${slug}-interior-print-${book.kdp.trimSize}.pdf`, data: buildBookInteriorPdfBytes(book) },
    { path: `${slug}-manuscript.docx`, data: buildBookDocxBytes(book) },
    { path: `${slug}-manuscript.html`, data: buildBookHtmlString(book) },
    { path: `${slug}-manuscript.md`, data: buildBookMarkdownString(book) },
    { path: `${slug}-manuscript.txt`, data: buildBookTextString(book) },
    { path: `KDP_Metadata_Ready_To_Paste.txt`, data: buildKdpCopySheetText(book) },
  ];

  const ebookCover = dataUrlToBytes(book.renderedEbookCoverDataUrl || book.coverArtUrl);
  if (ebookCover) {
    entries.push({ path: `${slug}-kindle-cover-1600x2560.${ebookCover.ext}`, data: ebookCover.bytes });
  }
  const wrapCover = dataUrlToBytes(book.renderedPaperbackWrapDataUrl);
  if (wrapCover) {
    entries.push({ path: `${slug}-paperback-full-wrap.${wrapCover.ext}`, data: wrapCover.bytes });
  }

  return uint8ToBlob(buildBinaryZipUint8(entries), 'application/zip');
}
