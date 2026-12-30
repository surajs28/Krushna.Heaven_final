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
      const menu = graph.find((node) => node['@type'] === 'Menu');
      assert.equal(menu.hasMenuSection.length, 5);
      for (const section of menu.hasMenuSection) assert.ok(page.html.includes(`id="${new URL(section.url).hash.slice(1)}"`));
      assert.match(page.html, /Ask us/);
    }
  }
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
  assert.deepEqual(vercel.redirects, [{source: '/index.html', destination: '/', permanent: true}]);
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
