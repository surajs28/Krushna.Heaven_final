// Homepage discovery uses the same catalogue as the menu, never a second product list.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {buildSync} = require('esbuild');
const root = path.resolve(__dirname, '..');
const code = buildSync({entryPoints: [path.join(root, 'src/site/menu-data.ts')], bundle: true,
  write: false, format: 'cjs', platform: 'node'}).outputFiles[0].text;
const context = {module: {exports: {}}};
vm.runInNewContext(code, context);
const families = context.module.exports.menuChapters.find(c => c.id === 'gelato').groups.slice(0, 4);
const art = ['scoop-chocolate', 'scoop-fruit', 'scoop-vanilla', 'scoop-caramel'];
const tones = ['chocolate', 'fruit', 'cream', 'premium'];
const descriptions = [
  'Rich chocolate, familiar favourites.',
  'A little bright. A little tangy.',
  'Smooth, mellow and comforting.',
  'Something a little more indulgent.',
];
// Lead with recognisable flavours; most carry a recommendation badge on the menu.
const featured = [
  ['Belgian Chocolate', 'Chocolate Hazelnut'],
  ['Mango Alphonso', 'Sitafal'],
  ['Royal Kulfi', 'Vanilla Madagascar'],
  ['Pistachio', 'Whisky N Cream'],
];
families.forEach((family, i) => featured[i].forEach(name => {
  if (!family.items.some(item => item.name === name)) throw new Error(`${name} is not in ${family.title}`);
}));
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const familyLinks = families.map((family, i) => `
          <li class="reveal"><a class="gelato-family gelato-family--${tones[i]}" href="menu.html#${family.id}">
            <span class="gelato-family__art"><img src="assets/krushna/menu/${art[i]}.webp" alt="" width="420" height="400" loading="lazy" decoding="async" /></span>
            <span class="gelato-family__body"><span class="gelato-family__count">${family.items.length} flavours</span><h3>${escape(family.title)}</h3><span class="gelato-family__description">${descriptions[i]}</span><span class="gelato-family__examples">${escape(featured[i].join(' · '))}</span><span class="gelato-family__action">Explore flavours <i data-lucide="arrow-right"></i></span></span>
          </a></li>`).join('');
const htmlPath = path.join(root, 'public/index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const marker = /<!-- GELATO_FAMILIES:START -->[\s\S]*?<!-- GELATO_FAMILIES:END -->/;
if (!marker.test(html)) throw new Error('Homepage flavour markers are missing');
html = html.replace(marker, `<!-- GELATO_FAMILIES:START -->${familyLinks}\n        <!-- GELATO_FAMILIES:END -->`);
fs.writeFileSync(htmlPath, html);
console.log(`Homepage: ${families.length} flavour families, ${families.reduce((n, f) => n + f.items.length, 0)} catalogue flavours.`);
