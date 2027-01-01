const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('Contact details hidden from Plan your visit on phones stay under Talk to us', () => {
  const html = read('public/visit.html');
  const hello = html.slice(html.indexOf('<section class="hello"'), html.indexOf('</section>', html.indexOf('<section class="hello"')));
  for (const link of ['tel:+919156600883', 'tel:+919156600884', 'mailto:krushnasaiicecream@gmail.com', 'ig.me/m/krushnasheaven']) assert.ok(hello.includes(link), link);
});

test('Desserts without a photo use the full width on phones', () => {
  const css = read('src/site.css');
  const phone = css.slice(css.indexOf('/* Clean phone layout'));
  assert.match(phone, /body \.dish--no-photo \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});
