import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { host } from '../../host/serve.mjs';

test('the hosted copy gives out the game and nothing beside it', async () => {
  const box = await mkdtemp(join(tmpdir(), 'snow-')), root = join(box, 'live'); await mkdir(join(root, 'assets'), { recursive: true });
  await writeFile(join(box, 'secret.txt'), 'no'); await mkdir(join(box, 'live2')); await writeFile(join(box, 'live2', 'x.txt'), 'no');
  await writeFile(join(root, 'index.html'), '<title>SNOW</title>'); await writeFile(join(root, 'assets', 'a-1.js'), 'let a = 1;'.repeat(50)); await writeFile(join(root, 'world.bin.gz'), Buffer.from([31, 139, 8, 0])); await writeFile(join(root, 'now.wasm'), 'w');
  const s = host(root); await new Promise(ok => s.listen(0, '127.0.0.1', ok)); const port = s.address().port;
  // fetch would tidy the path first, so this asks for it exactly as written
  const get = (path, headers = {}, method = 'GET') => new Promise((ok, no) => { const q = request({ port, path, method, headers, host: '127.0.0.1' }, r => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ code: r.statusCode, h: r.headers, body: Buffer.concat(b) })); }); q.on('error', no); q.end(); });
  try {
    const home = await get('/?name=x'); assert.equal(home.code, 200); assert.match(home.body.toString(), /SNOW/); assert.equal(home.h['cache-control'], 'no-cache');
    assert.equal((await get('/', { 'if-none-match': home.h.etag })).code, 304);
    await writeFile(join(root, 'index.html'), '<title>SNOW, newer</title>'); assert.match((await get('/', { 'if-none-match': home.h.etag })).body.toString(), /newer/);
    const js = await get('/assets/a-1.js', { 'accept-encoding': 'gzip, br' }); assert.equal(js.h['content-encoding'], 'gzip'); assert.match(js.h['cache-control'], /immutable/); assert.ok(js.body.length < 200);
    assert.equal((await get('/world.bin.gz', { 'accept-encoding': 'gzip' })).h['content-encoding'], undefined); assert.equal((await get('/now.wasm')).h['content-type'], 'application/wasm');
    for (const p of ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/../live2/x.txt', '/..%2flive2%2fx.txt', '//etc/hosts', '/assets', '/nothing']) assert.equal((await get(p)).code, 404, p);
    assert.equal((await get('/%')).code, 400); assert.equal((await get('/%00')).code, 404); assert.equal((await get('/', {}, 'POST')).code, 405); assert.equal((await get('/', {}, 'HEAD')).body.length, 0);
  } finally { s.close(); s.closeAllConnections(); await rm(box, { recursive: true }); }
});
