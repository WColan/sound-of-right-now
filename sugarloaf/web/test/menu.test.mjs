// The menu's pages, and what the Save page says. Run with: npm test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
let full = false; const m = {}; globalThis.localStorage = { getItem: k => m[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); m[k] = String(v); }, removeItem: k => { delete m[k]; } };
const { Pages } = await import('../src/pages.js'), { Slots } = await import('../src/slots.js'), { PLACE } = await import('../src/store.js'), { Save } = await import('../src/save.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), game = readFileSync(new URL('../src/game.js', import.meta.url), 'utf8'), all = (s, r) => [...s.matchAll(r)].map(x => x[1]);

/** As much of a page as the menu uses */
function panel() {
  let on = null; const button = d => ({ dataset: d, hidden: false, focus() { on = this; } }), page = (d, ...b) => ({ dataset: d, hidden: false, b, contains: x => b.includes(x), querySelector: () => b.find(x => !x.hidden) });
  const resume = button({}), toSet = button({ to: 'settings' }), toKeys = button({ to: 'keys' }), b1 = button({ back: '' }), b2 = button({ back: '' }), pages = [page({ page: 'main' }, resume, toSet), page({ page: 'settings' }, b1, toKeys), page({ page: 'keys', up: 'settings' }, b2)], every = pages.flatMap(p => p.b);
  return { box: { querySelectorAll: q => q === '[data-page]' ? pages : every.filter(b => (q === '[data-to]' ? 'to' : 'back') in b.dataset), querySelector: q => every.find(b => q === `[data-to="${b.dataset.to}"]`) }, pages, resume, toSet, toKeys, b1, b2, get on() { return on; } };
}
test('one page at a time, and back to the button that led there', () => {
  const p = panel(), g = new Pages(p.box), shown = () => p.pages.filter(x => !x.hidden).map(x => x.dataset.page); assert.deepEqual(shown(), ['main']);
  p.toSet.onclick(); assert.deepEqual(shown(), ['settings']); assert.equal(p.on, p.b1); p.toKeys.onclick(); assert.deepEqual(shown(), ['keys']);
  assert.equal(g.up(), true); assert.deepEqual(shown(), ['settings']); assert.equal(p.on, p.toKeys); p.b1.onclick(); assert.deepEqual(shown(), ['main']); assert.equal(p.on, p.toSet); assert.equal(g.up(), false);
});
test('every page can be reached and left, and every id the game asks for is there once', () => {
  const pages = all(html, /data-page="(\w+)"/g), to = all(html, /data-to="(\w+)"/g); assert.deepEqual([...pages].slice(1).sort(), [...to].sort()); assert.equal(all(html, /(data-back)/g).length, pages.length - 1);
  const ids = all(html, /\sid="([\w-]+)"/g); assert.equal(new Set(ids).size, ids.length); for (const id of all(game, /\$\('([\w-]+)'\)/g)) assert.ok(ids.includes(id), id);
});
test('the Save page says when nothing is being kept', () => {
  const s = new Save({}), slots = new Slots(s, PLACE); s.put('kit', 1); assert.match(slots.state().text, /^Saves by itself, on this device\. Last saved /);
  full = true; s.put('kit', 0); assert.equal(slots.state().ok, false); full = false; s.put('kit', 1); assert.equal(slots.state().ok, true);
});
