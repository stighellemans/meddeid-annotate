import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { preview } from 'vite';
import { open, readPage } from '../../pdf/document.js';

const server = process.env.PDF_VIEWER_URL ? null : await preview({
  preview: { port: 0, host: '127.0.0.1' },
});
const url = process.env.PDF_VIEWER_URL || 'http://127.0.0.1:' + server.httpServer.address().port + '/pdf/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1370, height: 900 } });
  page.setDefaultTimeout(6000);
  const errors = [], sent = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.method() !== 'GET' || new URL(r.url()).origin !== new URL(url).origin) sent.push(r.url());
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const click = name => button(name).click();
  const draw = async (x,y,u,v) => {
    const box = await page.locator('.surface').boundingBox();
    await page.mouse.move(box.x + x * box.width, box.y + y * box.height);
    await page.mouse.down();
    await page.mouse.move(box.x + u * box.width, box.y + v * box.height, { steps: 4 });
    await page.mouse.up();
  };
  await page.goto(url);
  await page.locator('.surface').waitFor();
  assert.equal(await page.locator('.item').count(), 7);
  const settings = () => click('Instellingen voor afscherming');
  const box = name => page.getByRole('checkbox', { name, exact: true });
  await settings();
  assert.equal(await page.locator('dialog input:checked').count(), 15);
  await click('Geen');
  assert.equal(await page.locator('dialog input:checked').count(), 0);
  await page.keyboard.press('d');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.mask.excluded').count(), 0);
  assert.ok(await button('Download PDF').isDisabled());
  const nextType = page.getByLabel('Categorie voor nieuwe markeringen');
  assert.equal(await nextType.inputValue(), 'Name:Patient');
  await page.keyboard.press('o');
  await page.keyboard.press('f');
  assert.equal(await nextType.inputValue(), 'Organization:Other');
  await page.keyboard.press('Control+d');
  assert.equal(await nextType.inputValue(), 'Organization:Other');
  await page.getByLabel('Zoekterm').pressSequentially('din');
  assert.equal(await nextType.inputValue(), 'Organization:Other');
  await page.getByLabel('Zoekterm').fill('');
  await page.locator('.shortcuts summary').click();
  await page.locator('.key-grid [aria-keyshortcuts="N"]').click();
  await page.locator('.key-grid [aria-keyshortcuts="P"]').click();
  assert.equal(await nextType.inputValue(), 'Name:Patient');
  await page.locator('.shortcuts summary').click();
  await click('Tekst');
  await draw(.113,.382,.113,.382);
  assert.equal(await page.locator('.item').count(), 8);
  await page.keyboard.press('z');
  assert.equal(await page.getByLabel('Categorie wijzigen').inputValue(), 'Name:Caregiver');
  await page.keyboard.press('Escape');
  assert.equal(await nextType.inputValue(), 'Name:Patient');
  await page.locator('.item .jump').last().click();
  await page.getByLabel('Categorie wijzigen').selectOption('Date');
  await click('Ongedaan maken');
  await click('Opnieuw');
  await page.getByLabel('Zoekterm').fill('Testaert');
  await click('Markeer alle');
  await page.locator('.item').nth(8).waitFor();
  await click('Resultaat bekijken');
  await click('Pagina 1 gecontroleerd');
  await click('Naar pagina 2');
  await page.locator('.warning').waitFor();
  assert.ok(await button('Tekst').isDisabled());
  await click('Inzoomen');
  await draw(.055,.108,.82,.16);
  await page.locator('.mask.selected').waitFor();
  await click('Resultaat');
  await click('Pagina 2 gecontroleerd');
  await click('Markeringen aanpassen');
  await click('Markering 1 verwijderen');
  assert.ok(await button('Download PDF').isDisabled());
  await click('Ongedaan maken');
  await click('Resultaat');
  await click('Pagina 2 gecontroleerd');
  // A change affecting only page one must discard only that page's snapshot.
  await settings();
  await box('Datum').uncheck();
  await click('Toepassen');
  assert.ok(await button('Download PDF').isDisabled());
  await page.getByText('1 van 2 pagina’s gecontroleerd').waitFor();
  await click('Naar pagina 1');
  await page.locator('.mask.excluded').first().waitFor();
  assert.equal(await page.locator('.mask.excluded').count(), 2);
  assert.equal(await page.locator('.item').count(), 9);
  await click('Resultaat');
  await page.getByText(/Overgeslagen op deze pagina/).waitFor();
  await click('Pagina 1 gecontroleerd');
  await settings();
  await click('Alles');
  await click('Annuleren');
  const pending = page.waitForEvent('download');
  await click('Download PDF');
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'meddeid-gecontroleerd.pdf');
  const result = open(await readFile(await download.path()));
  assert.equal(result.countPages(), 2);
  for (let i=0; i<2; i++) {
    assert.equal(readPage(result,i).text, '');
    const p = result.loadPage(i);
    const pix = p.toPixmap([1,0,0,1,0,0], (await import('mupdf')).default.ColorSpace.DeviceRGB);
    const bytes = pix.getPixels();
    const sample = (x,y) => bytes[y * pix.getStride() + 3*x];
    assert.equal(i ? sample(70,110) : sample(78,219), 0);
    if (i === 0) {
      // The disabled consultation date has both printed ink and background.
      const area = [];
      for (let x=322; x<376; x++) for (let y=259; y<265; y++) area.push(sample(x,y));
      assert.ok(Math.max(...area) > 200 && Math.min(...area) < 80);
      assert.equal(sample(340,219), 0); // enabled patient ID
    }
    assert.equal(sample(25,25), 255);
    pix.destroy();
    p.destroy();
  }
  result.destroy();
  if (process.env.PDF_TEST_OUTPUT) await download.saveAs(process.env.PDF_TEST_OUTPUT);
  await settings();
  await click('Geen');
  await click('Toepassen');
  await click('Pagina 1 gecontroleerd');
  await click('Naar pagina 2');
  await page.locator('[aria-label="Pagina 2"]').waitFor();
  await page.locator('.mask.excluded').waitFor();
  await click('Resultaat');
  await click('Pagina 2 gecontroleerd');
  await page.getByText('Scherm minstens één markering af voor export.').waitFor();
  assert.ok(await button('Download PDF').isDisabled());
  await settings();
  await click('Alles');
  await click('Toepassen');
  const pdf = await PDFDocument.create();
  pdf.setTitle('FICTIEF-GEHEIM');
  for (let i=0; i<2; i++) pdf.addPage().drawText('FICTIEF-GEHEIM', { x: 65, y: 680 });
  const input = page.locator('input[type=file]');
  await input.setInputFiles({ name: 'FICTIEF-GEHEIM.pdf', mimeType:'application/pdf', buffer: Buffer.from(await pdf.save()) });
  await page.getByText('Geopende PDF').waitFor();
  assert.equal(await page.locator('.item').count(), 0);
  await page.getByLabel('Zoekterm').fill('fictief-geheim');
  await click('Markeer alle');
  await page.locator('.item').waitFor();
  await click('Volgende pagina');
  await page.locator('[aria-label="Pagina 2"]').waitFor();
  assert.equal(await page.locator('.item').count(), 1);
  page.once('dialog', d => d.accept());
  await click('PDF sluiten');
  await page.getByText('Open een PDF voor controle').waitFor();
  assert.equal(await page.locator('canvas').count(), 0);
  await input.setInputFiles({ name: 'broken.pdf', mimeType:'application/pdf', buffer: Buffer.from('not a pdf') });
  await page.getByText(/Openen mislukt/).waitFor();
  assert.deepEqual(errors, []);
  if (server) {
    assert.deepEqual(sent, []);
    let requests = 0;
    await page.route(url, async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace('id="pdf-viewer"', 'id="pdf-viewer" data-meddeid="/approved/deidentify"');
      await route.fulfill({ response, body });
    });
    await page.route('**/approved/deidentify', async route => {
      requests++;
      const { text, ...rest } = route.request().postDataJSON();
      assert.deepEqual(rest, { metadata: { lang: 'nl-BE' } });
      assert.ok(text.includes('DEMO-58429'));
      const begin = text.indexOf('Testaert');
      await route.fulfill({ json: {
        spans: [{ begin, end: begin+8, label:'Name:Caregiver', text:'Testaert' }],
        provenance: { language_profile: { profile_id:'nl-BE' } },
      } });
    });
    await page.reload();
    await settings();
    await box('Naam zorgverlener').uncheck();
    await click('Toepassen');
    page.once('dialog', d => d.dismiss());
    await click('Voorstellen via MedDeID');
    assert.equal(requests, 0);
    page.once('dialog', d => d.accept());
    await click('Voorstellen via MedDeID');
    await page.locator('.item').filter({ hasText: 'MedDeID ·' }).getByText(/Overgeslagen/).waitFor();
    assert.equal(await page.locator('.mask.excluded').count(), 2);
    assert.equal(requests, 1);
  }
  console.log('PDF viewer review, scans, edit invalidation, export and temporary state passed.');
} finally {
  await browser.close();
  server?.httpServer.close();
}
