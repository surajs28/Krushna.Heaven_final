const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pages = ['index', 'menu', 'story', 'gallery', 'visit'].map((name) => read(`public/${name}.html`));

test('The hero uses the cropped logo and the promotional photograph is not published', () => {
  assert.match(pages[0], /<image href="assets\/mr-gelato\/logo-mark\.png"/);
  assert.doesNotMatch(pages.join(''), /logo-source/);
  assert.deepEqual(fs.readdirSync(path.join(root, 'public/assets/mr-gelato')), ['logo-mark.png', 'signature-cart.webp', 'signature-ivory.webp']);
  assert.ok(fs.statSync(path.join(root, 'public/assets/mr-gelato/logo-mark.png')).size < 50000);
});

test('Phones are not told to download the desktop hero poster', () => {
  const video = pages[0].match(/<video[\s\S]*?>/)[0];
  assert.doesNotMatch(video, /\sposter=/);
  assert.match(video, /data-mobile-poster="[^"]+mobile\.webp"/);
});

test('Every page requests the same version of the shared styles and scripts', () => {
  const versions = pages.flatMap((html) => [...html.matchAll(/site\.(?:css|js)\?v=([\w-]+)/g)].map((m) => m[1]));
  assert.equal(versions.length, 10);
  assert.equal(new Set(versions).size, 1);
});
