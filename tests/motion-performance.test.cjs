const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {buildSync} = require('esbuild');

const code = buildSync({
  entryPoints: ['src/site.ts'], bundle: true, packages: 'external',
  write: false, format: 'cjs', platform: 'node'
}).outputFiles[0].text;

// Run the real homepage entry point with only its hero mounted.
function setup({mobile = false, reduced = false, connection, webm = true} = {}) {
  const loads = [];
  const classes = new Set();
  const hero = {classList: {add: key => classes.add(key), remove: key => classes.delete(key)}};
  const video = Object.assign(new EventTarget(), {
    dataset: {
      mobileWebm: 'mobile.webm', mobileMp4: 'mobile.mp4', mobilePoster: 'mobile.webp',
      desktopWebm: 'desktop.webm', desktopMp4: 'desktop.mp4', desktopPoster: 'desktop.webp'
    },
    paused: true,
    getAttribute(key) { return this[key] ?? null; },
    removeAttribute(key) { delete this[key]; },
    canPlayType() { return webm ? 'probably' : ''; },
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
    load() { this.paused = true; if (this.src) loads.push(this.src); }
  });
  const document = Object.assign(new EventTarget(), {
    hidden: false, documentElement: {dataset: {}},
    querySelector: key => ({'[data-hero]': hero, '[data-hero-video]': video})[key] ?? null,
    querySelectorAll: () => []
  });
  const size = Object.assign(new EventTarget(), {matches: mobile});
  const motion = Object.assign(new EventTarget(), {matches: reduced});
  const window = Object.assign(new EventTarget(), {
    location: {hash: ''},
    matchMedia: query => query.includes('max-width') ? size : query.includes('reduced-motion') ? motion : new EventTarget()
  });
  let intersect;
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; }
    observe(element) { if (element === hero) intersect = this.callback; }
  }
  vm.runInNewContext(code, {
    window, document, navigator: {connection}, performance, IntersectionObserver,
    require: () => ({createIcons() {}, gsap: {registerPlugin() {}, matchMedia: () => ({add() {}})}})
  });
  const visible = ratio => intersect([{isIntersecting: ratio > 0, intersectionRatio: ratio}]);
  const menu = open => document.dispatchEvent(new CustomEvent('site-menu-toggle', {detail: {open}}));
  return {video, loads, visible, menu, classes, size, motion, document};
}

test('Offscreen heroes skip loading and only fetch the matching film on return', () => {
  const {video, loads, visible, menu, size, document} = setup();
  visible(0);
  assert.deepEqual(loads, []);
  visible(1);
  video.dispatchEvent(new Event('error'));
  assert.deepEqual(loads, ['desktop.webm', 'desktop.mp4']);
  assert.equal(video.paused, false);
  menu(true);
  assert.equal(video.paused, true);
  menu(false);
  assert.equal(video.paused, false);
  visible(0);
  assert.equal(video.paused, true);
  size.matches = true;
  size.dispatchEvent(new Event('change'));
  assert.equal(video.poster, 'mobile.webp');
  assert.deepEqual(loads, ['desktop.webm', 'desktop.mp4']);
  document.hidden = true;
  visible(1);
  assert.equal(video.paused, true);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(loads, ['desktop.webm', 'desktop.mp4', 'mobile.webm']);
  assert.equal(video.paused, false);
});

test('Reduced motion and data-saving visitors keep the poster without fetching a film', () => {
  for (const options of [{reduced: true}, {connection: {saveData: true}}, {connection: {effectiveType: 'slow-2g'}}]) {
    const {visible, video, loads} = setup({mobile: true, ...options});
    visible(1);
    assert.equal(video.poster, 'mobile.webp');
    assert.equal(video.paused, true);
    assert.deepEqual(loads, []);
  }
});

test('The film replaces the poster only after playback and honours live motion changes', () => {
  const {visible, video, loads, classes, motion} = setup({webm: false});
  visible(1);
  assert.deepEqual(loads, ['desktop.mp4']);
  assert.equal(classes.has('is-video-ready'), false);
  video.dispatchEvent(new Event('playing'));
  assert.equal(classes.has('is-video-ready'), true);
  motion.matches = true;
  motion.dispatchEvent(new Event('change'));
  assert.equal(video.paused, true);
  assert.equal(video.getAttribute('src'), null);
  assert.equal(classes.has('is-video-ready'), false);
});

test('A film blocked by Low Power Mode starts on the first touch', () => {
  const {video, visible, document} = setup({mobile: true});
  let blocked = true;
  const play = video.play;
  video.play = function () { return blocked ? Promise.reject(new Error('NotAllowedError')) : play.call(this); };
  visible(1);
  assert.equal(video.paused, true);
  blocked = false;
  document.dispatchEvent(new Event('touchend'));
  assert.equal(video.paused, false);
});

test('A closed menu is taken out of the page so Safari cannot leave a piece behind', () => {
  const read = (file) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
  assert.match(read('src/site.ts'), /overlay\.hidden = true; \}, 700\)/);
  assert.match(read('src/site.css'), /\.site-menu\[hidden\] \{ display: none; \}/);
});
