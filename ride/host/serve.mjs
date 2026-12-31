// Serves the built game to this computer only. Tailscale stands in front of it with the address and the certificate.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png', '.gz': 'application/gzip' };
const SMALL = new Set(['.html', '.js', '.css', '.wasm', '.webmanifest', '.json']), pack = promisify(gzip);

export function host(root) {
  root = resolve(root); const kept = new Map();
  /** A file and its packed form, read again whenever it changes */
  const file = async path => {
    const s = await stat(path); if (!s.isFile()) throw new Error('Not a file'); const mark = `${s.mtimeMs}:${s.size}`, k = kept.get(path); if (k?.mark === mark) return k;
    const body = await readFile(path), f = { mark, body, tag: createHash('sha256').update(body).digest('base64url').slice(0, 22), zip: SMALL.has(extname(path)) ? await pack(body) : null }; kept.set(path, f); return f;
  };
  return createServer(async (q, r) => {
    const end = (code, head = {}, body) => { r.writeHead(code, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...head }); r.end(q.method === 'HEAD' ? undefined : body); };
    if (q.method !== 'GET' && q.method !== 'HEAD') return end(405, { Allow: 'GET, HEAD' });
    let path; try { path = resolve(root, '.' + decodeURIComponent(new URL(q.url, 'http://localhost').pathname)); } catch { return end(400); }
    if (path === root) path = resolve(root, 'index.html'); if (!path.startsWith(root + sep)) return end(404);
    let f; try { f = await file(path); } catch { return end(404, { 'Content-Type': 'text/plain' }, 'Not found'); }
    const zip = f.zip && /\bgzip\b/.test(q.headers['accept-encoding'] ?? ''), tag = `"${f.tag}${zip ? '-gz' : ''}"`;
    // Files in assets have their contents in their names. The rest are checked each time, so a new version arrives on the next visit.
    const head = { ETag: tag, Vary: 'Accept-Encoding', 'Cache-Control': path.startsWith(resolve(root, 'assets') + sep) ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if ((q.headers['if-none-match'] ?? '').includes(tag)) return end(304, head);
    const body = zip ? f.zip : f.body; end(200, { ...head, 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Content-Length': body.length, ...zip && { 'Content-Encoding': 'gzip' } }, body);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 5290, s = host(resolve(import.meta.dirname, '../live'));
  s.on('error', e => { console.error(e.message); process.exit(1); }); s.listen(port, '127.0.0.1', () => console.log(`SNOW on http://127.0.0.1:${port}`));
}
