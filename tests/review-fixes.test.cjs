const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (file) => fs.readFileSync(file, 'utf8');

test('Menu section links clear an active search', () => {
  assert.match(read('src/menu-page.ts'), /catalogue\.contains\(target\)\) setOpen\(false\)/);
  const menu = read('public/menu.html');
  const catalogue = menu.slice(menu.indexOf('data-menu-catalogue'));
  for (const id of ['gelato', 'woodfire', 'brews', 'waffles', 'savoury']) assert.ok(catalogue.includes(`id="${id}"`), id);
});

test('The gallery address follows the photo by its stable ID', () => {
  assert.match(read('src/site.ts'), /history\.replaceState\(history\.state, "", `#\$\{photoId\}`\)/);
  const ids = [...read('public/gallery.html').matchAll(/<figure[^>]*id="(photo-\d+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, 11);
  assert.equal(new Set(ids).size, 11);
});

test('One labelled button pauses the film, flavour band and lights', () => {
  assert.match(read('public/index.html'), /<button class="motion-toggle" type="button" aria-label="Pause background motion" data-motion-toggle hidden>/);
  assert.match(read('src/site.ts'), /if \(motionPaused\(\) \|\| menuOpen/);
  assert.match(read('src/ambient-lights.ts'), /is-motion-paused/);
  assert.match(read('public/site.css'), /\.is-motion-paused \.flavour-band__track\{animation-play-state:paused\}/);
});
