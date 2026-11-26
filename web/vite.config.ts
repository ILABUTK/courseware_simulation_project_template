import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API runs separately (`uv run serve`), on the port it wrote to ../.api-port
// (8000 unless that was taken). Start the API first; /api requests are forwarded to it.
function apiPort(): string {
  try {
    return readFileSync(new URL('../.api-port', import.meta.url), 'utf8').trim();
  } catch {
    // Without .api-port, requests would go to whatever else answers on 8000; say so loudly.
    console.warn('\n  ⚠  No .api-port file: start the API first with `uv run serve`, then restart `npm run dev`.');
    console.warn('     Until then /api requests go to port 8000, which may be a different program.\n');
    return '8000';
  }
}

export default defineConfig({
  base: './',
  plugins: [react()],
  // If 5173 is taken, Vite uses the next free port and prints it.
  server: { port: 5173, proxy: { '/api': `http://127.0.0.1:${apiPort()}` } },
});
