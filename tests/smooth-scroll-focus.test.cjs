const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

// Exercise the actual ScrollSmoother configuration without starting the rest of the site.
const source = fs.readFileSync(path.join(__dirname, '../aethos.js'), 'utf8');
const start = source.indexOf('\taethos.anim.smoothScroll = function');
const end = source.indexOf('\n\t};', start);
assert.ok(start >= 0 && end > start);

function focusResult(tagName, id) {
  const aethos = { settings: { dev: { smooth: true } }, anim: {}, log() {} };
  const target = { tagName, id };
  vm.runInNewContext(source.slice(start, end + 4), {
    aethos,
    document: { activeElement: target },
    gsap: { matchMedia: () => ({ add: (_, setup) => setup() }) },
    ScrollSmoother: { create: options => options },
  });
  aethos.anim.smoothScroll();
  return aethos.smoother.onFocusIn(aethos.smoother, { target });
}

test('Usercentrics focus does not scroll to its shadow host', () => {
  assert.equal(focusResult('ASIDE', 'usercentrics-cmp-ui'), false);
});

test('Hotelchamp keeps its existing focus exception', () => {
  assert.equal(focusResult('HC-IBE', 'hc-ibe'), false);
});

test('ordinary keyboard focus still allows ScrollSmoother to reveal the target', () => {
  assert.notEqual(focusResult('ASIDE', 'sidebar'), false);
  assert.notEqual(focusResult('INPUT', 'email'), false);
});
