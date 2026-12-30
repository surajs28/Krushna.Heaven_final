// Stamp the final bytes after both esbuild and the stylesheet compiler finish.
// Query versions keep the same relative URLs on Vercel and GitHub Pages.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {pages} = require('../src/site/seo.json');
const root = path.join(__dirname, '..');
function version(...names) {
  const hash = createHash('sha256');
  for (const name of names) hash.update(fs.readFileSync(path.join(root, 'public', name)));
  return hash.digest('hex').slice(0, 12);
}

const shared = version('site.css', 'site.js');
const menu = version('menu-page.js');
const files = [...pages.map(page => 'public/' + page.file), 'public/404.html', 'src/site/menu-page.html'];
for (const file of files) {
  const target = path.join(root, file);
  const html = fs.readFileSync(target, 'utf8');
  const next = html.replace(/(\b(?:href|src)="\/?(site\.css|site\.js|menu-page\.js))(?:\?v=[\w-]+)?"/g,
    (_, prefix, asset) => `${prefix}?v=${asset === 'menu-page.js' ? menu : shared}"`);
  if (html !== next) fs.writeFileSync(target, next);
}
console.log(`Assets: site ${shared}, menu ${menu}.`);
