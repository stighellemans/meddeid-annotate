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
  const page = await browser.newPage();
  await page.goto(url);
  await page.locator('.surface').waitFor();
  await page.getByRole('button', { name: 'Instellingen voor afscherming' }).click();
  assert.equal(await page.locator('dialog input:checked').count(), 15);
  console.log('Annotate serves the complete shared PDF distribution.');
} finally {
  await browser.close();
  server.httpServer.close();
}
