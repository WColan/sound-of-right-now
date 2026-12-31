// A field with the name of one of its own methods takes the method's place without a word. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
const src = new URL('../src/', import.meta.url);
test('no field has the name of a method in its class', () => {
  for (const file of readdirSync(src).filter(f => f.endsWith('.js'))) for (const part of readFileSync(new URL(file, src), 'utf8').split(/^(?=(?:export )?class )/m)) {
    const [, name] = /^(?:export )?class (\w+)/.exec(part) ?? []; if (!name) continue; const body = part.slice(0, part.search(/^}/m)), methods = new Set([...body.matchAll(/^  (?:async |get |set |\*)?(\w+)\([^;=]*?\) \{/gm)].map(m => m[1])), set = [...body.matchAll(/this\.(\w+) (?:\?\?|\|\||&&|[-+*/])?= /g)].map(m => m[1]), both = [...new Set(set)].filter(k => methods.has(k));
    assert.deepEqual(both, [], `${file}, ${name}`);
  }
});
