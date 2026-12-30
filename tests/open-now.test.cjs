const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {buildSync} = require('esbuild');
const code = buildSync({entryPoints: ['src/open-now.ts'], bundle: true, write: false, format: 'cjs', platform: 'node'}).outputFiles[0].text;
const context = {module: {exports: {}}, Intl};
vm.runInNewContext(code, context);
const {openState} = context.module.exports;
const at = (time, opens = '08:00', closes = '01:30') => openState(opens, closes, new Date(`2026-12-30T${time}:00+05:30`)).text;

test('The badge follows Pune time through midnight', () => {
  const open = 'Open now, until 1:30 AM', soon = 'Closing soon, at 1:30 AM', closed = 'Closed now, opens at 8:00 AM';
  for (const [time, text] of [['07:59', closed], ['08:00', open], ['12:00', open], ['23:59', open], ['00:00', open],
    ['00:59', open], ['01:00', soon], ['01:29', soon], ['01:30', closed], ['04:00', closed]]) assert.equal(at(time), text, time);
});

test('The badge copes with other hours the owner may confirm', () => {
  assert.equal(at('09:41', '10:00', '02:00'), 'Closed now, opens at 10:00 AM');
  assert.equal(at('01:15', '10:00', '02:00'), 'Open now, until 2:00 AM');
  assert.equal(at('12:30', '08:00', '12:00'), 'Closed now, opens at 8:00 AM');
  assert.equal(at('09:00', '08:00', '12:00'), 'Open now, until 12:00 PM');
});

test('Badge hours match the written hours, and it is hidden until it knows the time', () => {
  const {opens, closes} = require('../src/site/seo.json').business.openingHoursSpecification[0];
  assert.deepEqual([opens, closes], ['08:00', '01:30']);
  for (const page of ['index', 'visit']) {
    const html = fs.readFileSync(`public/${page}.html`, 'utf8');
    assert.match(html, /8:00 AM – 1:30 AM/, page);
    assert.equal((html.match(/data-open-now hidden><\/(?:p|span)>/g) || []).length, 1, page);
  }
});
