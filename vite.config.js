import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pdfViewer } from './scripts/pdf-viewer.js';

const apiPort = Number(process.env.API_PORT || process.env.PORT || 8787);
const clientPort = Number(process.env.VITE_PORT || 5173);

export default defineConfig({
  plugins: [react(), pdfViewer()],
  server: {
    port: clientPort,
    strictPort: true,
    proxy: {
      '/api': `http://localhost:${apiPort}`,
    },
  },
});
