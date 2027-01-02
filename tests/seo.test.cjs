const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const config = require('../src/site/seo.json');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pages = config.pages.map((page) => ({...page, html: read(`public/${page.file}`)}));
const decode = (value) => value.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const meta = (html, key) => [...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].filter((m) => m[1] === key).map((m) => decode(m[2]));
const schema = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('Every public page has unique search metadata and one matching production canonical', () => {
  const titles = new Set(), descriptions = new Set();
  for (const page of pages) {
    const titlesOnPage = [...page.html.matchAll(/<title>(.*?)<\/title>/g)];
    assert.equal(titlesOnPage.length, 1, page.file);
    const title = decode(titlesOnPage[0][1]);
    assert.equal(title, page.title);
    titles.add(title);
    assert.deepEqual(meta(page.html, 'description'), [page.description]);
    descriptions.add(page.description);
    const canonicals = [...page.html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.deepEqual(canonicals.map((m) => m[1]), [config.origin + page.path]);
    assert.deepEqual(meta(page.html, 'og:url'), [config.origin + page.path]);
    assert.match(meta(page.html, 'robots')[0], /^index, follow/);
    assert.doesNotMatch(page.html, /surajs28\.github\.io/);
    assert.equal((page.html.match(/<h1\b/g) || []).length, 1, page.file);
  }
  assert.equal(titles.size, pages.length);
  assert.equal(descriptions.size, pages.length);
});

test('Sharing metadata is complete and the real preview image and logo are published', () => {
  for (const page of pages) {
    for (const key of ['og:title', 'twitter:title']) assert.deepEqual(meta(page.html, key), [page.title]);
    for (const key of ['og:description', 'twitter:description']) assert.deepEqual(meta(page.html, key), [page.description]);
    for (const key of ['og:image', 'twitter:image']) assert.deepEqual(meta(page.html, key), [config.origin + config.image]);
    assert.deepEqual(meta(page.html, 'og:image:width'), ['1200']);
    assert.deepEqual(meta(page.html, 'og:image:height'), ['630']);
    assert.ok(meta(page.html, 'twitter:image:alt')[0]);
  }
  assert.ok(fs.existsSync(path.join(root, 'public', config.image)));
  assert.ok(fs.existsSync(path.join(root, 'public/assets/krushna/logo-mark.png')));
});

test('Business schema agrees with visible contact facts and uses overnight hours correctly', () => {
  for (const page of pages) {
    const data = schema(page.html)[0];
    assert.equal(data['@id'], config.origin + '/#cafe');
    assert.deepEqual(data.brand, {'@type': 'Brand', name: 'Mr Gelato'});
    assert.equal(data.address.postalCode, '411040');
    assert.match(page.html, /Wanowrie, Pune 411040/);
    assert.match(page.html, /tel:\+919156600883/);
    assert.equal(data.telephone.replace(/-/g, ''), '+919156600883');
    assert.equal(data.openingHoursSpecification[0].opens, '08:00');
    assert.equal(data.openingHoursSpecification[0].closes, '01:30');
    assert.equal(data.openingHoursSpecification[0].dayOfWeek.length, 7);
    assert.equal(data.menu, config.origin + '/menu.html');
    assert.ok(data.sameAs.every((link) => page.html.includes(link)));
    assert.doesNotMatch(JSON.stringify(schema(page.html)), /aggregateRating|reviewRating|priceRange/);
  }
});

test('Page types, breadcrumbs and menu schema reference real pages and section anchors', () => {
  for (const page of pages) {
    const graph = schema(page.html)[1]['@graph'];
    assert.ok(graph.some((node) => node['@type'] === 'WebSite'));
    assert.ok(graph.some((node) => node['@type'] === page.type && node.url === config.origin + page.path));
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList');
    if (page.path !== '/') {
      assert.equal(crumbs.itemListElement[0].item, config.origin + '/');
      assert.equal(crumbs.itemListElement[1].item, config.origin + page.path);
      assert.match(page.html, /aria-label="Breadcrumb"/);
    }
    if (page.file === 'menu.html') {
      // Item-level data lives after the visible menu, outside the critical head.
      const menu = schema(page.html).find((node) => node['@type'] === 'Menu');
      const collection = graph.find((node) => node['@type'] === page.type);
      assert.equal(collection.mainEntity['@id'], menu['@id']);
      assert.equal(schema(page.html)[0].hasMenu['@id'], menu['@id']);
      assert.equal(menu.hasMenuSection.length, 5);
      for (const section of menu.hasMenuSection.flatMap(s => [s, ...s.hasMenuSection])) {
        assert.ok(page.html.includes(`id="${new URL(section.url).hash.slice(1)}"`), section.url);
      }
      assert.match(page.html, /Ask us/);
    }
  }
});

test('Gallery schema and image sitemap follow visible photography and avoid duplicate URLs per page', () => {
  const sitemap = read('public/sitemap.xml');
  assert.match(sitemap, /xmlns:image="http:\/\/www.google.com\/schemas\/sitemap-image\/1.1"/);
  const entries = [...sitemap.matchAll(/<url>([\s\S]+?)<\/url>/g)];
  assert.equal(entries.length, pages.length);
  pages.forEach((page, i) => {
    const urls = [...entries[i][1].matchAll(/<image:loc>(.*?)<\/image:loc>/g)].map(m => m[1]);
    assert.ok(urls.length);
    assert.equal(new Set(urls).size, urls.length);
    for (const image of urls) {
      assert.equal(new URL(image).origin, config.origin);
      const file = new URL(image).pathname.slice(1);
      assert.ok(page.html.includes(`src="${file}"`) && fs.existsSync(path.join(root, 'public', file)), file);
      assert.doesNotMatch(file, /-atlas|logo-|responsive\/|panna-cotta|brownie/);
    }
    if (page.file === 'gallery.html') {
      const gallery = schema(page.html)[1]['@graph'].find(node => node['@type'] === 'ImageGallery');
      assert.equal(gallery.image.length, 14);
      assert.deepEqual(gallery.image.map(image => image.contentUrl), urls);
      assert.ok(gallery.image.every(image => image.caption && image.height > 0 && image.width > 0));
    }
  });
});

test('All pages link straight home and load a consistent version of the critical assets', () => {
  for (const {html} of pages) {
    assert.ok(html.includes('href="./"'));
    assert.doesNotMatch(html, /href="index\.html"/);
    assert.match(html, /rel="preload" href="assets\/krushna\/fraunces-site\.woff2"/);
    assert.match(html, /site\.css\?v=[a-f0-9]{12}"/);
    assert.match(html, /site\.js\?v=[a-f0-9]{12}"/);
  }
  assert.match(read('public/menu.html'), /menu-page\.js\?v=[a-f0-9]{12}"/);
});

test('Sitemap and crawler instructions agree with canonicals, without speculative modification dates', () => {
  const sitemap = read('public/sitemap.xml');
  const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locations, config.pages.map((page) => config.origin + page.path));
  assert.doesNotMatch(sitemap, /lastmod|localhost|github\.io/);
  assert.match(read('public/robots.txt'), /User-agent: \*\nAllow: \//);
  assert.ok(read('public/robots.txt').includes(`Sitemap: ${config.origin}/sitemap.xml`));
  const vercel = JSON.parse(read('vercel.json'));
  assert.equal(vercel.outputDirectory, 'public');
  // The last four keep links to the café's previous website working after the domain moves here.
  const pages = vercel.redirects.filter((redirect) => !redirect.has);
  assert.deepEqual(pages, [{source: '/index.html', destination: '/', permanent: true}, {source: '/menu', destination: '/menu.html', permanent: true}, {source: '/contact', destination: '/visit.html', permanent: true}, {source: '/assets/Menu_0111-BgbqR93O.pdf', destination: '/assets/krushna/krushnas-heaven-menu.pdf', permanent: true}, {source: '/assets/Broacher-BzZ-DKKP.pdf', destination: '/assets/krushna/krushnas-heaven-menu.pdf', permanent: true}]);
  for (const {destination} of pages) assert.ok(destination === '/' || fs.existsSync(path.join(root, 'public', destination)), destination);
});

test('SEO generation is repeatable and preserves visible page bodies', () => {
  const files = config.pages.map((page) => `public/${page.file}`).concat('src/site/menu-page.html', 'public/sitemap.xml', 'public/robots.txt');
  const before = files.map(read);
  execFileSync(process.execPath, ['scripts/build-seo.cjs'], {cwd: root});
  assert.deepEqual(files.map(read), before);
  for (const page of pages) {
    const previous = before[config.pages.findIndex(p => p.file === page.file)];
    const body = html => html.slice(html.indexOf('<body')).replace(/\r\n/g, '\n');
    assert.equal(body(read('public/'+page.file)), body(previous), page.file+' body changed');
  }
});

test('Local search data carries the map pin, the lasting Facebook page and both area spellings', () => {
  for (const page of pages) {
    const data = schema(page.html)[0];
    assert.deepEqual(data.geo, {'@type': 'GeoCoordinates', latitude: 18.4974787, longitude: 73.9004891});
    assert.doesNotMatch(page.html, /facebook\.com\/share\//);
  }
  for (const file of ['index.html', 'visit.html']) {
    const main = read(`public/${file}`).match(/<main[\s\S]*<\/main>/)[0];
    assert.match(main, /Wanowrie \(Wanwadi\)/, file);
  }
});
