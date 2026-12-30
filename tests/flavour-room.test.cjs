const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8');
const home = read('index.html'), menu = read('menu.html');
const room = home.slice(home.indexOf('data-flavour-room'), home.indexOf('</section>', home.indexOf('data-flavour-room')));

test('The Flavour Room offers all four families with working menu links', () => {
  const links = [...room.matchAll(/href="menu\.html#([\w-]+)" data-room-link="\w+">See all (\d+) flavours/g)].map((m) => [m[1], Number(m[2])]);
  assert.deepEqual(links, [['chocolate-classics', 8], ['fruit-fresh', 12], ['creamy-delights', 15], ['premium-indulgence', 10]]);
  links.forEach(([id]) => assert.ok(menu.includes(`id="${id}"`), id));
});

test('Every flavour named in the room is on the menu', () => {
  const names = [...room.matchAll(/flavour-room__name">([^<]+)</g)].map((m) => m[1]);
  assert.equal(names.length, 20);
  names.forEach((name) => assert.ok(menu.includes(`flavour__name">${name}<`), name));
});

test('Exactly one family opens first and the line waits for JavaScript', () => {
  assert.equal((room.match(/data-room-panel/g) || []).length, 4);
  assert.equal((room.match(/flavour-room__panel is-on/g) || []).length, 1);
  assert.equal((room.match(/aria-pressed="true"/g) || []).length, 1);
  assert.match(room, /data-room-line style="--stop: 0" hidden/);
});

test('Each room link carries a colour the menu knows', () => {
  const tones = [...room.matchAll(/data-room-link="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(tones, ['chocolate', 'fruit', 'cream', 'premium']);
  assert.match(menu, /chocolate\|fruit\|cream\|premium/);
  tones.forEach((tone) => assert.ok(read('site.css').includes(`.flavour-room__light--${tone}{`), tone));
});
