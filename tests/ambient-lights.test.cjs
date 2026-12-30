const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {buildSync} = require('esbuild');

const code = buildSync({
  entryPoints: ['src/ambient-lights.ts'], bundle: true, write: false, format: 'cjs', platform: 'node'
}).outputFiles[0].text;

test('Every frame erases past the last canvas row, so drifting lights leave no dashed line', () => {
  for (const ratio of [1, 1.1, 1.25, 1.5, 3]) {
    for (let height = 700; height < 740; height++) {
      let cleared, observe, scale = 1;
      const context = {
        setTransform(a) { scale = a; },
        clearRect(x, y, w, h) { cleared = [x, y, w * scale, h * scale]; },
        beginPath() {}, arc() {}, fill() {}
      };
      const canvas = {clientWidth: 1526, clientHeight: height, getContext: () => context};
      const window = Object.assign(new EventTarget(), {
        devicePixelRatio: ratio, cancelAnimationFrame() {}, requestAnimationFrame: () => 1,
        matchMedia: () => ({matches: false})
      });
      const document = Object.assign(new EventTarget(), {
        hidden: false, createElement: (tag) => tag === 'canvas' ? canvas : {setAttribute() {}, append() {}}
      });
      const module = {exports: {}};
      vm.runInNewContext(code, {
        module, exports: module.exports, window, document,
        ResizeObserver: class { observe() {} },
        IntersectionObserver: class { constructor(run) { observe = run; } observe() {} }
      });
      // Reduced motion draws one still frame at once, through the same draw step.
      module.exports.mountAmbientLights({prepend() {}}, {matches: true, addEventListener() {}});
      observe([{isIntersecting: true}]);
      const [x, y, right, bottom] = cleared;
      assert.ok(x <= 0 && y <= 0 && right >= canvas.width + 0.5 && bottom >= canvas.height + 0.5,
        `${ratio}x at ${height}px: ${bottom} of ${canvas.height}`);
    }
  }
});
