import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, degrees } from 'pdf-lib';
import { open, readPage, findAll, exportPdf } from '../pdf/document.js';
import { selection, boxRects, spanRects, paint, search } from '../pdf/geometry.js';

test('rotated and cropped pages, literal repeated search and partial letter coverage', async () => {
  const pdf = await PDFDocument.create();
  for (const rotation of [0, 90, 180, 270]) {
    const page = pdf.addPage([400, 300]);
    page.setCropBox(10, 10, 380, 260);
    page.setRotation(degrees(rotation));
    page.drawText('TEST [A.1]   HELLO', { x: 50, y: 110 });
  }
  const doc = open(await pdf.save());
  try {
    assert.equal(findAll(doc, '[a.1]').length, 4);
    for (let i = 0; i < 4; i++) {
      const p = readPage(doc, i);
      const [x, y, u, v] = p.glyphs[0].rect;
      const mid = [(x + u) / 2, (y + v) / 2];
      assert.deepEqual(selection(p, mid, mid), search(p, 'TEST')[0]);
      const [, [l, t, r, b]] = boxRects(p, [mid[0], mid[1], mid[0]+1, mid[1]+1]);
      assert.ok(l < x && t < y && r > u && b > v);
      assert.ok(l >= 0 && t >= 0 && r <= p.width && b <= p.height);
    }
  } finally { doc.destroy(); }
});

test('UTF-16 spans, lines, malformed offsets and outward rounding', () => {
  const page = { text: '😀A\nB', width: 40, height: 40, glyphs: [
    {start: 0, end: 2, line: 1, rect: [0, 0, 8, 8]},
    {start: 2, end: 3, line: 1, rect: [10, 1, 18, 8]},
    {start: 4, end: 5, line: 2, rect: [1, 30, 8, 39]},
  ] };
  const rects = spanRects(page, { start: 2, length: 3 });
  assert.deepEqual(rects, [[8, 0, 20, 10], [0, 28, 10, 40]]);
  assert.throws(() => spanRects(page, { start: 3, length: 1 }));
  assert.throws(() => spanRects(page, { start: 2, length: 4 }));
  const calls = [];
  paint({fillRect: (...args) => calls.push(args)}, [{rects: boxRects(page, [23.9, 2.8, 39.1, 40])}]);
  assert.deepEqual(calls, [[23, 2, 17, 38]]);
});

test('export rejects unreviewed pages and builds a new image-only PDF', async () => {
  await assert.rejects(exportPdf([null]));
  const source = await PDFDocument.create();
  source.setTitle('SECRET');
  source.addPage([320, 200]);
  const doc = open(await source.save());
  const { png, w, h } = readPage(doc, 0);
  doc.destroy();
  const bytes = await exportPdf([{ w, h, blob: new Blob([png]) }]);
  const result = open(bytes);
  assert.equal(readPage(result, 0).text, '');
  assert.equal(result.getMetaData('info:Title'), undefined);
  result.destroy();
});

import { convertResponse, proposals } from '../pdf/detection.js';

test('same-origin suggestions validate source, language, offsets and category', () => {
  const text = '😀 Test';
  const response = { provenance: { language_profile: { profile_id: 'nl-BE' } },
    spans: [{ begin: 2, end: 6, label: 'Name:Patient', text: 'Test' }] };
  const { spans } = convertResponse(text, response);
  assert.deepEqual(spans, [{start: 3, length: 4, label: 'Name:Patient'}]);
  assert.throws(() => proposals({text}, spans, []));
  assert.throws(() => convertResponse('😀 1234', response));
  assert.throws(() => convertResponse(text, {...response, provenance: {}}));
});

import mupdf from 'mupdf';
import { StandardFonts } from 'pdf-lib';

test('proposed masks cover every painted pixel of the demo birthdate and name, in all orientations', async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const phrase = '14/08/1972 Marit Proefveld gjpqç';
  for (const angle of [0,90,180,270]) {
    const page = pdf.addPage([340, 140]);
    page.setCropBox(12, 8, 310, 120);
    page.setRotation(degrees(angle));
    page.drawText(phrase, { x: 64, y: 58, size: 12, font });
  }
  const doc = open(await pdf.save());
  for (let i=0; i<4; i++) {
    const page = readPage(doc, i);
    const [rects] = search(page, phrase);
    const image = new mupdf.Image(page.png);
    const pix = image.toPixmap();
    const pixels = pix.getPixels();
    let ink = 0;
    for (let y=0; y<page.height; y++) {
      for (let x=0; x<page.width; x++) {
        if (pixels[y*pix.getStride() + x*pix.getNumberOfComponents()] === 255) continue;
        ink++;
        assert.ok(rects.some(([l,t,r,b]) => x>=l && x<r && y>=t && y<b), 'exposed pixel ' + [i,x,y]);
      }
    }
    assert.ok(ink > 200);
    pix.destroy();
    image.destroy();
  }
  doc.destroy();
});
