import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { viewerDistribution } from '../scripts/pdf-viewer.js';

test('standalone Annotate runs without the optional viewer and rejects incomplete or incompatible builds', t => {
  const root = mkdtempSync(join(tmpdir(), 'annotate-viewer-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const app = join(root, 'annotate');
  const dist = join(root, 'meddeid-pdf/dist');
  assert.equal(viewerDistribution(app), null);
  assert.throws(() => viewerDistribution(app, dist));
  mkdirSync(join(dist, 'assets'), { recursive: true });
  const manifest = api => writeFileSync(join(dist, 'viewer.json'), JSON.stringify({name:'@meddeid/pdf-viewer', api}));
  manifest(1);
  assert.throws(() => viewerDistribution(app));
  for (const file of ['index.html', 'standalone.js', 'viewer.css', 'viewer.js', 'assets/worker-v1.js', 'assets/test.wasm']) {
    writeFileSync(join(dist, file), '');
  }
  assert.equal(viewerDistribution(app), dist);
  assert.equal(viewerDistribution(app, dist), dist);
  manifest(2);
  assert.throws(() => viewerDistribution(app));
});
