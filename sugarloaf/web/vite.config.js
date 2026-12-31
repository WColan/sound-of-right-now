import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../..');
export default {
  base: './', build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', modulePreload: false, chunkSizeWarningLimit: 900 },
  server: { fs: { allow: [root] }, headers: { 'Cache-Control': 'no-store' } }, preview: { headers: { 'Cache-Control': 'no-cache' } },
};
