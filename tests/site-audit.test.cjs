const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8');
const names = ['index.html', 'menu.html', 'story.html', 'gallery.html', 'visit.html'];

test('Homepage prices carry the GST notice printed on the menu', () => {
  for (const page of ['index.html', 'menu.html']) assert.match(read(page), /GST is charged separately/, page);
});

test('Homepage chapter links use the same names as the Story page', () => {
  const story = read('story.html');
  const links = [...read('index.html').matchAll(/story\.html#(chapter-\d)"><span>\d+<\/span>([^<]+)</g)];
  assert.equal(links.length, 5);
  for (const [, id, name] of links) {
    const chapter = story.slice(story.indexOf(`id="${id}"`)).split('</article>')[0].replace(/<[^>]+>/g, ' ');
    assert.ok(chapter.includes(name), `${id}: ${name}`);
  }
});

test('Menu descriptions have balanced brackets', () => {
  for (const [, text] of read('menu.html').matchAll(/class="dish__desc">([^<]*)</g)) {
    assert.equal((text.match(/\(/g) || []).length, (text.match(/\)/g) || []).length, text);
  }
});

test('Controls are named and the visit details are a valid list', () => {
  for (const page of names) assert.match(read(page), /data-menu-trigger[^>]*aria-label="Open menu"/, page);
  assert.match(read('menu.html'), /data-carte-search-toggle aria-label="Search the menu"/);
  assert.equal((read('visit.html').match(/<div class="visit-row reveal"><dt>/g) || []).length, 5);
});

test('Every footer includes the small heart', () => {
  for (const page of names) assert.equal((read(page).match(/data-cafe-heart/g) || []).length, 1, page);
});
