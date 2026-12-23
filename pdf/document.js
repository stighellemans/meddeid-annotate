import mupdf from 'mupdf';
import { PDFDocument } from 'pdf-lib';
import { search } from './geometry.js';

// Do not forward parser diagnostics (which can include source strings).
mupdf.setLog(() => {});

export function open(bytes) {
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf');
  if (!doc.isPDF() || doc.needsPassword() || !doc.countPages()) {
    doc.destroy();
    throw Error('Unreadable document');
  }
  return doc;
}

export function readPage(doc, index, render = true) {
  const page = doc.loadPage(index);
  try {
    const [x, y, right, bottom] = page.getBounds();
    const w = right - x, h = bottom - y;
    if (!(w > 0 && h > 0 && w <= 14400 && h <= 14400)) throw Error('Page size');
    const scale = Math.min(2.5, 4096 / Math.max(w, h));
    const matrix = [scale, 0, 0, scale, -x * scale, -y * scale];
    const info = {
      w, h, width: Math.ceil(w * scale), height: Math.ceil(h * scale),
      text: '', glyphs: [],
    };
    if (render) {
      const pixels = page.toPixmap(matrix, mupdf.ColorSpace.DeviceRGB, false, true);
      try {
        info.width = pixels.getWidth();
        info.height = pixels.getHeight();
        info.png = pixels.asPNG().slice();
      } finally { pixels.destroy(); }
    }

    // Build the exact UTF-16 string consumed by the .NET client and the UI.
    const data = page.toStructuredText('ignore-actualtext,accurate-bboxes,accurate-side-bearings');
    let line = 0;
    try {
      data.walk({
        beginLine() {
          if (info.text) info.text += '\n';
          line++;
        },
        onChar(c, _pos, font, _size, q) {
          font.destroy();
          const start = info.text.length;
          info.text += c;
          if (!c.trim()) return;
          const xs = [q[0], q[2], q[4], q[6]].map(n => (n - x) * scale);
          const ys = [q[1], q[3], q[5], q[7]].map(n => (n - y) * scale);
          const rect = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
          info.glyphs.push({ start, end: info.text.length, line, rect });
        },
      });
    } finally { data.destroy(); }
    return info;
  } finally { page.destroy(); }
}

export function findAll(doc, query) {
  const hits = [];
  for (let i = 0; i < doc.countPages(); i++) {
    for (const rects of search(readPage(doc, i, false), query)) {
      hits.push({ page: i, rects });
      if (hits.length > 2000) throw Error('Too many matches');
    }
  }
  return hits;
}

// Accept only reviewed, flattened PNG snapshots. Never copy objects from the input.
export async function exportPdf(pages) {
  if (!pages.length || pages.some(p => !p?.blob)) throw Error('Missing review');
  const result = await PDFDocument.create({ updateMetadata: false });
  for (const { w, h, blob } of pages) {
    const image = await result.embedPng(await blob.arrayBuffer());
    result.addPage([w, h]).drawImage(image, { x: 0, y: 0, width: w, height: h });
    await image.embed();
  }
  return result.save();
}
