import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { viewerDistribution } from '../../scripts/pdf-viewer.js';

const dir = viewerDistribution(process.cwd(), process.env.MEDDEID_PDF_DIST);
assert.ok(dir, 'Build meddeid-pdf or set MEDDEID_PDF_DIST first.');
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch();
try {
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/pdf/';
  for (const file of await readdir(dir, { recursive: true })) {
    if (file === 'assets') continue;
    const response = await fetch(url + file.replaceAll('\\', '/'));
    assert.equal(response.status, 200);
    assert.ok((await readFile(join(dir, file))).equals(Buffer.from(await response.arrayBuffer())), file);
  }
  const workspace = await browser.newPage();
  workspace.setDefaultTimeout(5000);
  // The static Vite preview has no workspace API. Keep the fixture local.
  await workspace.route('**/api/workspace', route => route.fulfill({
    json: { mode:'workspace', assignments:[] },
  }));
  await workspace.goto(new URL('/', url).href);
  const link = workspace.getByRole('link', {name:'Documentviewer'});
  assert.equal(await link.getAttribute('href'), '/pdf/');
  const popup = workspace.waitForEvent('popup');
  await link.click();
  const page = await popup;
  page.setDefaultTimeout(8000);
  await page.locator('.surface').waitFor();
  await page.locator('input[type=file]').setInputFiles({
    name:'synthetic.hl7', mimeType:'text/plain', buffer:Buffer.from('MSH|^~\\&|DEMO\rPID|1|TEST\r'),
  });
  await page.getByText('HL7 v2').waitFor();
  await page.getByLabel('Naar onderdeel').selectOption('1');
  await page.getByLabel('Zoekterm').fill('TEST');
  await page.getByRole('button', { name:'Markeer alle' }).click();
  await page.locator('.mask').waitFor();
  await page.getByRole('button', { name: 'Instellingen voor afscherming' }).click();
  assert.equal(await page.locator('dialog input:checked').count(), 15);
  console.log('Annotate opens the shared viewer and reviews a synthetic HL7 message.');
} finally {
  await browser.close();
  server.httpServer.close();
}
