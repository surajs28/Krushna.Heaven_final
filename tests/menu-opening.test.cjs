const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/menu.html', 'utf8');
const opening = html.slice(html.indexOf('<header class="site-header"'), html.indexOf('<div class="carte-chapters"'));

test('The menu opens with one filled button, one photograph and the allergy line', () => {
  const filled = [...opening.matchAll(/class="(button[^"]*)"[^>]*>([^<]+)/g)].filter((m) => !m[1].includes('button--ghost'));
  assert.deepEqual(filled.map((m) => m[2].trim()), ['Start with gelato']);
  const hero = opening.slice(opening.indexOf('<section class="carte-hero"'), opening.indexOf('</section>'));
  assert.equal((hero.match(/<img\b/g) || []).length, 1);
  assert.doesNotMatch(hero, /data-ambient/);
  assert.match(hero, /Have an allergy\?<\/strong> Please tell our team before you order\./);
  assert.match(hero, /href="[^"]+\.pdf" download/);
});

test('The five chapter names appear once before the menu, and each leads to its chapter', () => {
  const links = [...opening.matchAll(/data-carte-link="([\w-]+)">([^<]+)</g)];
  assert.deepEqual(links.map((m) => m[2]), ['Gelatos', 'Woodfire Pizza', 'Brews', 'Waffles', 'Savoury Bites']);
  for (const [, id, name] of links) {
    assert.ok(html.includes(`id="${id}"`), id);
    assert.equal(opening.split(`>${name}<`).length - 1, 1, name);
  }
});

test('The menu loads the real italic instead of a slanted imitation', () => {
  assert.match(html, /rel="preload" href="assets\/krushna\/fraunces-italic\.woff2" as="font"/);
  assert.match(html, /@font-face \{ font-family: "Fraunces"; font-style: italic;/);
  assert.equal(fs.readFileSync('public/assets/krushna/fraunces-italic.woff2').toString('latin1', 0, 4), 'wOF2');
});
