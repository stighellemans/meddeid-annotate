import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

// No fixtures on disk. Include an image-only page to exercise manual inspection.
export async function example() {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(.12, .20, .29), muted = rgb(.31, .39, .46), teal = rgb(0, .43, .43);
  const page = pdf.addPage([595, 842]);
  const text = (value, x, top, size = 11, font = regular, color = ink) =>
    page.drawText(value, { x, y: 842 - top, size, font, color });
  const rect = (x, y, width, height, color) =>
    page.drawRectangle({ x, y: 842-y-height, width, height, color });
  const line = y => rect(48, y, 499, .8, rgb(.82, .86, .87));
  rect(48, 47, 29, 10, teal);
  rect(57.5, 37.5, 10, 29, teal);
  text('Zorgcentrum Linden', 87, 59, 17, bold);
  text('FICTIEF VERSLAG    /    01', 431, 55, 9, bold, muted);
  line(86);
  text('Consultatieverslag', 48, 136, 25, bold);
  text('Interne geneeskunde', 48, 158, 12, regular, teal);
  rect(48, 187, 499, 98, rgb(.95, .97, .98));
  for (const [x, label, value, other, detail] of [
    [64, 'Patiënt', 'Marit Proefveld', 'Geboortedatum', '14/08/1972'],
    [320, 'Dossiernummer', 'DEMO-58429', 'Consultatiedatum', '11/03/2026'],
  ]) {
    text(label, x, 207, 9, regular, muted);
    text(value, x, 223, 12, bold);
    text(other, x, 250, 9, regular, muted);
    text(detail, x, 266, 12, bold);
  }
  text('Geachte collega,', 48, 326);
  text('Ik zag Marit Proefveld op de raadpleging voor een geplande controle.', 48, 351);
  text('Anamnese', 48, 397, 13, bold, teal);
  text('Patiënte voelt zich goed. Ze wandelt dagelijks en meldt geen nieuwe klachten.', 48, 422);
  text('De thuismetingen bleven stabiel sinds de vorige raadpleging.', 48, 440);
  text('Klinisch onderzoek', 48, 486, 13, bold, teal);
  text('Bloeddruk 124/78 mmHg. Pols 68/min, regelmatig.', 48, 511);
  text('Besluit en beleid', 48, 557, 13, bold, teal);
  text('De huidige behandeling wordt voortgezet. Controle over zes maanden.', 48, 582);
  text('Met vriendelijke groeten,', 48, 654);
  text('Dr. Robin Testaert', 48, 680, 11, bold);
  text('Arts-specialist interne geneeskunde', 48, 697, 10, regular, muted);
  line(770);
  text('Oefendocument  /  Alle gegevens zijn fictief', 48, 791, 9, regular, muted);
  text('1 / 2', 520, 791, 9, bold, muted);

  const canvas = document.createElement('canvas');
  canvas.width = 1190;
  canvas.height = 1684;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#263544';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('Bijlage  /  Thuismetingen', 95, 155);
  ctx.font = '26px sans-serif';
  ctx.fillText('Marit Proefveld                                  DEMO-58429', 95, 230);
  ctx.fillText('Bloeddruk (mmHg)                                 Pols (/min)', 95, 380);
  for (const [i, row] of ['124/78                                                     68',
    '122/80                                                     71', '123/78                                                     67'].entries()) {
    ctx.fillText(row, 95, 450 + i * 65);
  }
  ctx.fillText('Fictieve scan    /    2 van 2', 95, 1570);
  const scan = await pdf.embedPng(canvas.toDataURL());
  pdf.addPage([595, 842]).drawImage(scan, { x: 0, y: 0, width: 595, height: 842 });
  return pdf.save();
}
