const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Every page links to the full Google Maps address, never the short link some networks block', () => {
  for (const page of ['index', 'menu', 'story', 'gallery', 'visit']) {
    const html = fs.readFileSync(`public/${page}.html`, 'utf8');
    assert.ok(!html.includes('maps.app.goo.gl'), page);
    assert.match(html, /href="https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=[^"]+&amp;query_place_id=ChIJFyl8WgDBwjsRqj1nxPtOa54"/, page);
  }
});
