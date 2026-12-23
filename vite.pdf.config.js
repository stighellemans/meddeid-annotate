import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

export default defineConfig({
  root: 'pdf',
  base: './',
  plugins: [react(), {
    name: 'pdf-notices',
    writeBundle() {
      const html = readFileSync('pdf/index.html', 'utf8')
        .replace('./viewer.jsx', './viewer.js')
        .replace('</head>', '<link rel="stylesheet" href="./viewer.css" />\n  </head>');
      writeFileSync('dist/pdf/index.html', html);
      for (const [source, name] of [
        ['NOTICE', 'NOTICE.txt'], ['LICENSE', 'LICENSE.txt'],
        ['node_modules/pdf-lib/LICENSE.md', 'pdf-lib.txt'],
        ['node_modules/mupdf/LICENSE', 'mupdf.txt'],
      ]) copyFileSync(source, 'dist/pdf/' + name);
    },
  }],
  worker: { format: 'es' },
  build: {
    target: 'esnext',
    outDir: '../dist/pdf',
    emptyOutDir: true,
    rollupOptions: {
      input: 'pdf/viewer.jsx',
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: 'viewer.js',
        assetFileNames: asset => asset.name?.endsWith('.css') ? 'viewer.css' : 'assets/[name]-[hash][extname]',
      },
    },
  },
});
