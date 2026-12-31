// Every script of the page can be read. The page itself needs a browser, so nothing else here would notice. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs'; import { spawnSync } from 'node:child_process';
const src = new URL('../src/', import.meta.url);
for (const f of readdirSync(src).filter(f => f.endsWith('.js'))) test(`${f} can be read`, () => { const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(new URL(f, src)) }); assert.equal(r.status, 0, String(r.stderr)); });
