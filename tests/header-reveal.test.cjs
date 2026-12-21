const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../aethos.js'), 'utf8');

function animation(name) {
  const start = source.indexOf(`\taethos.anim.${name} = function`);
  const end = source.indexOf('\n\t};', start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end + 4);
}

function setup(intro = false) {
  const window = { scrollY: 0 };
  const aethos = {
    anim: {}, nav: {}, loader: { isActive: intro }, settings: { dev: { headerReveal: true } },
  };
  const tween = {
    progress(value) { this.shown = value === 1; return this; },
    play() { this.shown = true; },
    reverse() { this.shown = false; },
  };
  vm.runInNewContext(animation('headerReveal'), {
    aethos, window,
    gsap: { from: () => tween },
    ScrollTrigger: { create: options => options },
  });
  aethos.anim.headerReveal();
  return {
    aethos,
    update(position, nativePosition = position) {
      window.scrollY = nativePosition;
      aethos.headerScrollTrigger.onUpdate({ scroll: () => position });
      return tween.shown;
    },
  };
}

test('consent focus during the intro cannot hide the parent of the animated header bar', () => {
  const { aethos, update } = setup(true);
  assert.equal(update(5336), true);
  aethos.loader.isActive = false;
  assert.equal(update(0, 5336), true);
  assert.equal(update(150), false);
});

test('a return to the top reveals the header even when native scrolling lags behind', () => {
  const { update } = setup();
  assert.equal(update(5336), false);
  assert.equal(update(0, 5336), true);
});

test('repeat visits keep the scroll thresholds and ignore fractional settling after a reveal', () => {
  const { update } = setup();
  assert.equal(update(100), true);
  assert.equal(update(300), false);
  assert.equal(update(270), false);
  assert.equal(update(250), true);
  assert.equal(update(250.002, 250), true);
  assert.equal(update(320), false);
  assert.equal(update(50), true);
});

test('the open menu keeps the header visible until normal scrolling resumes', () => {
  const { aethos, update } = setup();
  aethos.nav.headerForcedShown = true;
  assert.equal(update(300), true);
  aethos.nav.headerForcedShown = false;
  assert.equal(update(240), true);
  assert.equal(update(350), false);
});

test('an incomplete intro releases the header and the queued scroll lock', () => {
  const frames = [];
  const loader = {};
  let paused;
  const aethos = {
    anim: {}, functions: { showHC() {} },
    helpers: {
      shouldRunSiteLoader: () => true,
      getProp: () => '',
      pauseScroll(value) { paused = value; },
    },
  };
  vm.runInNewContext(animation('loader'), {
    aethos,
    document: {
      querySelector: selector => selector === '.site-loader' ? loader : null,
      dispatchEvent() {},
    },
    CustomEvent,
    localStorage: { setItem() {} },
    requestAnimationFrame: fn => frames.push(fn),
    gsap: { set: (el, props) => Object.assign(el, props) },
  });
  aethos.anim.loader();
  frames.forEach(fn => fn());
  assert.equal(aethos.loader.isActive, false);
  assert.equal(loader.display, 'none');
  assert.equal(paused, false);
});
