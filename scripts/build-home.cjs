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
// Five names per room, taken from the catalogue. Badged flavours lead.
const featured = [
  ['Belgian Chocolate', 'Dark Italian Chocolate', 'Chocolate Hazelnut', 'Vanilla Fudge Brownie', 'Swiss Chocolate'],
  ['Mango Alphonso', 'Sitafal', 'Pink Guava', 'Blueberry Cheesecake', 'Chikoo'],
  ['Royal Kulfi', 'Vanilla Madagascar', 'Vanilla Oreo Twist', 'Mint After 9', 'Blue Sky'],
  ['Pistachio', 'Whisky N Cream', 'Yoghurt Wild Berry', 'Ferrero Rocher', 'Tiramisu'],
];
const tierTags = {'Classics': 'Classic', 'Most Loved': 'Most loved', 'Premium Picks': 'Premium pick'};
// The room opens on the first stop, so the line reads left to right.
const opening = 0;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const flavourList = (family, i) => featured[i].map(name => {
  const flavour = family.items.find(item => item.name === name);
  if (!flavour) throw new Error(`${name} is not in ${family.title}`);
  const tag = flavour.badge ?? tierTags[flavour.tier];
  if (!tag) throw new Error(`${name} has no badge or tier`);
  return `<li><span class="flavour-room__name">${escape(name)}</span><span class="flavour-room__tag">${escape(tag)}</span></li>`;
}).join('');
const lights = tones.map((tone, i) => `<div class="flavour-room__light flavour-room__light--${tone}${i === opening ? ' is-on' : ''}" data-room-light></div>`).join('');
const panels = families.map((family, i) => {
  const words = family.title.split(' ');
  return `
          <article class="flavour-room__panel${i === opening ? ' is-on' : ''}" data-room-panel>
            <div class="flavour-room__copy">
              <h3>${escape(words[0])} <br />${escape(words.slice(1).join(' '))}</h3>
              <p>${descriptions[i]}</p>
              <a class="button" href="menu.html#${family.id}" data-room-link="${tones[i]}">See all ${family.items.length} flavours</a>
            </div>
            <div class="flavour-room__scoop" aria-hidden="true"><img src="assets/krushna/menu/${art[i]}.webp" alt="" width="420" height="400" loading="lazy" decoding="async" /></div>
            <ul class="flavour-room__names" aria-label="Flavours to try in ${escape(family.title)}">${flavourList(family, i)}</ul>
          </article>`;
}).join('');
const stops = families.map((family, i) => {
  const [first, ...rest] = family.title.split(' ');
  return `<button type="button" data-room-stop="${i}" aria-pressed="${i === opening}"><span class="flavour-room__stop-name">${escape(first)}<span> ${escape(rest.join(' '))}</span></span><span class="flavour-room__stop-count">${family.items.length} flavours</span></button>`;
}).join('');
const room = `
      <div class="flavour-room__lights" aria-hidden="true">${lights}</div>
      <div class="flavour-room__inner container">
        <img class="flavour-room__mark" src="assets/mr-gelato/signature-ivory.webp" alt="Mr Gelato, The Taste of Italy" width="394" height="374" loading="lazy" decoding="async" />
        <div class="flavour-room__stage">${panels}
        </div>
        <div class="flavour-room__line" data-room-line style="--stop: ${opening}" hidden>
          <div class="flavour-room__track" aria-hidden="true"><img src="assets/mr-gelato/signature-cart.webp" alt="" width="150" height="200" loading="lazy" decoding="async" /></div>
          <div class="flavour-room__stops" role="group" aria-label="Choose a flavour family">${stops}</div>
        </div>
        <p class="flavour-room__note">Serving images are illustrative.</p>
      </div>
      <script>
        // Show one room before the first paint, so the stacked no-script version never flashes.
        (function (room) {
          room.classList.add('is-ready');
          room.querySelector('[data-room-line]').hidden = false;
        })(document.currentScript.parentNode);
      </script>`;
const htmlPath = path.join(root, 'public/index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const marker = /<!-- GELATO_FAMILIES:START -->[\s\S]*?<!-- GELATO_FAMILIES:END -->/;
if (!marker.test(html)) throw new Error('Homepage flavour markers are missing');
html = html.replace(marker, `<!-- GELATO_FAMILIES:START -->${room}\n      <!-- GELATO_FAMILIES:END -->`);
fs.writeFileSync(htmlPath, html);
console.log(`Homepage: ${families.length} flavour families, ${families.reduce((n, f) => n + f.items.length, 0)} catalogue flavours.`);
