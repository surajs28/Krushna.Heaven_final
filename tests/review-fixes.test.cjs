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
  assert.equal(ids.length, 14);
  assert.equal(new Set(ids).size, 14);
});

test('Opening the menu never swaps in a second, unstyled label', () => {
  assert.doesNotMatch(read('public/site.css'), /home-menu-trigger:{1,2}after\{content:"Menu"/);
});

test('A wrong address opens our own page, which works at any depth and uses the current styles', () => {
  const lost = read('public/404.html');
  assert.match(lost, /name="robots" content="noindex"/);
  const links = [...lost.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  links.forEach((link) => {
    assert.ok(link.startsWith('/'), link);
    const file = link.split(/[?#]/)[0];
    assert.ok(fs.existsSync(`public${file === '/' ? '/index.html' : file}`), link);
  });
  assert.equal(lost.match(/site\.css\?v=([\w-]+)/)[1], read('public/index.html').match(/site\.css\?v=([\w-]+)/)[1]);
});

test('Sections meant for reading have no drifting lights', () => {
  const html = ['index', 'story', 'visit'].map((page) => read(`public/${page}.html`)).join('');
  for (const name of ['reviews', 'visit-info', 'arrive', 'roof', 'hello', 'story-chapters', 'story-stats', 'menu-explore', 'dish-stories', 'home-story']) {
    assert.doesNotMatch(html, new RegExp(`<section class="${name}"[^>]*data-ambient`), name);
  }
});

test('Read reviews on Google opens the Reviews tab, not the listing overview', () => {
  const fs = require('node:fs'), path = require('node:path');
  for (const page of ['story', 'visit']) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', page + '.html'), 'utf8');
    const link = html.match(/href="([^"]+)"[^>]*>Read reviews on Google/);
    assert.ok(link, page);
    assert.match(link[1], /0x9e6b4efbc4673daa.*!9m1!1b1$/);
  }
});

test('Reviews change by themselves, but wait for readers and respect reduced motion', () => {
  const source = read('src/site.ts');
  assert.match(source, /if \(!onScreen \|\| document\.hidden \|\| reducedMotion\.matches\) return;/);
  assert.match(source, /if \(!reading\(\)\) go\(1\);/);
});

test('Review arrows show only to people who have turned animations off', () => {
  assert.match(read('public/site.css'), /@media \(prefers-reduced-motion:\s*no-preference\)\{\.reviews__controls\{display:none\}\}/);
});

test('Both footer social links use the aligned icon style on every page', () => {
  for (const page of ['index', 'story', 'visit', 'gallery', 'menu']) {
    assert.equal((read(`public/${page}.html`).match(/class="footer-social"/g) || []).length, 2, page);
  }
});

test('The menu asks guests to mention allergies before the first price', () => {
  const html = read('public/menu.html');
  const line = html.indexOf('Please tell our team before you order.');
  assert.ok(line > 0 && line < html.indexOf('₹'));
});
