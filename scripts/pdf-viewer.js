import { cpSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import express from 'express';

// Annotate can still run by itself. A configured viewer must be complete.
export function viewerDistribution(root, configured) {
  const local = resolve(root, '../meddeid-pdf/dist');
  const installed = resolve(root, 'node_modules/@meddeid/pdf-viewer/dist');
  const dir = configured ? resolve(root, configured) :
    [local, installed].find(path => existsSync(join(path, 'viewer.json')));
  if (!dir) return null;
  const manifest = JSON.parse(readFileSync(join(dir, 'viewer.json'), 'utf8'));
  const files = ['index.html', 'standalone.js', 'viewer.js', 'viewer.css', 'viewer.json'];
  const assets = readdirSync(join(dir, 'assets'));
  if (manifest.name !== '@meddeid/pdf-viewer' || manifest.api !== 1 ||
      !files.every(file => existsSync(join(dir, file))) ||
      !assets.some(name => /^worker-.*\.js$/.test(name)) || !assets.some(name => name.endsWith('.wasm'))) {
    throw Error('Expected a complete @meddeid/pdf-viewer v1 API distribution.');
  }
  return dir;
}

export function pdfViewer() {
  const dir = viewerDistribution(process.cwd(), process.env.MEDDEID_PDF_DIST);
  return {
    name: 'meddeid-pdf',
    config() {
      return { define: { 'import.meta.env.HAS_PDF_VIEWER': JSON.stringify(Boolean(dir)) } };
    },
    configureServer(server) {
      if (dir) server.middlewares.use('/pdf', express.static(dir));
    },
    writeBundle({ dir: out }) {
      if (dir) cpSync(dir, join(out, 'pdf'), { recursive: true });
    },
  };
}
