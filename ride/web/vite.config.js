import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '../..');
// A page inside Claude may not contact other services, so there two of Sound of Now's files give way to its offline ones.
const offline = { name: 'offline', enforce: 'pre', resolveId(id, from) {
  const m = from && id.match(/(?:^|\/)(data|place)\.js$/); return m && /now\/(web\/src|artifact)\/|ride\/web\/src\//.test(from) ? resolve(root, 'now/artifact', m[1] + '.js') : null;
} };
export default ({ mode }) => ({
  base: './', plugins: mode === 'artifact' ? [offline] : [],
  resolve: { alias: [{ find: /^\.\/elsewhere\.js$/, replacement: resolve(root, 'now/web/src/elsewhere.js') }] },
  build: { outDir: mode === 'artifact' ? '../dist-artifact' : '../dist', emptyOutDir: true, target: 'es2022', modulePreload: false, chunkSizeWarningLimit: 900 },
  server: { fs: { allow: [root] }, headers: { 'Cache-Control': 'no-store' } }, preview: { headers: { 'Cache-Control': 'no-cache' } },
});
