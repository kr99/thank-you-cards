const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const DS = require('../dock-state.js'), DSum = require('../dock-summary.js');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const src = () => ({ msg: 'HI\nYOU', msg2: 'abc', mode2: 'fade', notes: 2, bg: 'pcb', pal: 'tron', colors: ['#1', '#2', '#3'],
  rows: 3, cols: 14, cubes: true, runes: true, cpulse: false, spd: 1, crawl: false, blur: true, blurPx: 1.5,
  stages: [{ effect: 'slidingLanes', t0: 0, t1: 4 }, { effect: 'lightSweep', t0: 5, t1: 6 }], share: null });
test('build: shapes match dock-summary input', () => {
  const s = DS.build(src());
  assert.deepEqual(s.message, { msg: 'HI\nYOU', msg2: 'abc', mode2: 'fade', notes: 2 });
  assert.deepEqual(s.look, { bg: 'pcb', circuit: true, colors: ['#1', '#2', '#3'], palette: 'tron', rows: 3, cols: 14, features: ['cubes rotate', 'runes'] });
  assert.deepEqual(s.motion, { phases: [{ tag: 'slidingLanes', sec: 4 }, { tag: 'lightSweep', sec: 1 }], speed: 1, crawl: false, blur: 1.5 });
  assert.deepEqual(s.share, { status: 'none', chars: 0 });
  assert.equal(DSum.summarize(s).motion.lines[0], 'lanes 4s . sweep 1s = 5s');
});
test('build: wood is not circuit, blur off -> 0, share copied', () => {
  const s = DS.build(Object.assign(src(), { bg: 'wood', blur: false, share: 321 }));
  assert.equal(s.look.circuit, false); assert.equal(s.look.palette, ''); assert.equal(s.motion.blur, 0);
  assert.deepEqual(s.share, { status: 'copied', chars: 321 });
});
test('wiring: accordions, describedby, clamp, exclusive, loaded', () => {
  const html = rd('index.html'), app = rd('app.js'), css = rd('controls.css');
  for (const g of ['message', 'look', 'motion', 'share']) {
    assert.ok(new RegExp('<details class="acc" data-acc="' + g + '"').test(html), g);
    assert.ok(new RegExp('<summary[^>]*aria-describedby="acc-sum-' + g + '"').test(html), g);
    assert.ok(new RegExp('class="acc-sum" id="acc-sum-' + g + '" data-acc="' + g + '"').test(html), g);
  }
  assert.ok(html.indexOf('dock-state.js') > 0 && html.indexOf('dock-summary.js') > 0);
  assert.ok(/line-clamp:\s*2/.test(css));
  assert.ok(/\.acc\[open\] > summary \.acc-sum\s*\{\s*display:\s*none/.test(css));
  assert.ok(/DockSummary\.summarize/.test(app) && /DockState\.build/.test(app) && /matchMedia\('\(min-width: 900px\)'\)/.test(app));
});
