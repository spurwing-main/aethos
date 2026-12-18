// Run the shipping loader and minified bundle with no external requests or credentials.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const host = 'https://aethoshotels-tiquo.webflow.io';
const cdn = 'https://cdn.jsdelivr.net/gh/spurwing-main/aethos@' + 'a'.repeat(40);
const loader = readFileSync(join(__dirname, '../loader.js'), 'utf8');
const bundle = readFileSync(join(__dirname, '../dist/bundle.js'), 'utf8');
const profile = '<section data-aethos-profile data-portal-slug="">' +
  '<div data-ap-extra></div><p data-ap-status></p><form data-ap-personal data-tiquo-form="profile">' +
  '<input type=file><input data-tiquo-profile="title"><input data-tiquo-profile="customTitle">' +
  '<input data-ap-phone data-tiquo-profile="phone"><p data-tiquo-message></p></form></section>';
const listings = '<section data-aethos-listings><p role=status></p><button data-retry></button>' +
  '<div data-flow="mock" data-kind="services"></div><dialog><button></button><div data-booking></div></dialog>' +
  '<template><article><img><h3></h3><span class=tql-meta></span><details></details><ul></ul><button></button></article></template></section>';

async function scenario(browser, {slug = '', query = '', sdk = 'deferred', late = false, markup = '', disable = false}) {
  const page = await browser.newPage({serviceWorkers:'block'});
  const errors = [], requests = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  const tag = '<script src="' + cdn + '/loader.js"></script>';
  const html = '<!doctype html><html><head><script>' +
    'const aethos = window.aethos = {settings:{}, helpers:{}, functions:{}, anim:{}, nav:{}, map:{}, destinations:{}, themes:{}};' +
    'window.original = aethos.settings; window.started = []; window.subscribers = []; window.opens = 0;' +
    'window.__HC__ = {ibe:{}}; window.makeSDK = () => window.Tiquo = {' +
    'ready(fn){fn();fn()}, onAuthStateChange(fn){subscribers.push(fn);fn(null)},' +
    'phoneNumberField:{getCountries:()=>[]},getProfileFields:async()=>({fields:[]}),' +
    'getFlowServices:async()=>({services:[{id:1,name:"Day pass",price:0}]})};' +
    '</script>' + tag + tag + '<script defer src="/deferred.js"></script></head><body>' +
    '<div class="page-wrap" aethos-destination-slug="' + slug + '"></div>' +
    '<div class="dest-data_item" aethos-destination-slug="ericeira"></div>' + markup +
    '<script>aethos.log = message => {if(message.startsWith("Updated aethos"))started.push(window.vendorReady===true)};</script></body></html>';
  await page.route('**/*', async route => {
    const url = route.request().url();
    requests.push(url);
    const script = body => route.fulfill({body,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});
    if (route.request().resourceType() === 'document') return route.fulfill({body:html,contentType:'text/html'});
    if (url === cdn + '/loader.js') return script(loader);
    if (url === cdn + '/dist/bundle.js') {
      if (late) await new Promise(resolve => setTimeout(resolve, 250));
      return script(bundle);
    }
    if (url === host + '/deferred.js') {
      if (!late) await new Promise(resolve => setTimeout(resolve, 150));
      return script('window.vendorReady=true;' + (sdk === 'deferred' ? 'makeSDK();' : ''));
    }
    if (url.startsWith('https://ibe.hotelchamp.io/')) {
      return script('window.seen = [aethos.settings.destinationSlug,window.aethos.settings.destinationSlug];' +
        'window.__HC__.ibe.search = () => window.opens++;');
    }
    return route.abort();
  });
  try {
    await page.goto(host + '/listings' + query);
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-modules-ready'));
    assert.equal(requests.filter(url => url.endsWith('/bundle.js')).length, 1);
    assert.equal(requests.filter(url => url.endsWith('/aethos.js')).length, 0);
    assert.deepEqual(await page.evaluate(() => started), [true]);
    assert.equal(await page.evaluate(() => aethos === window.aethos && original === aethos.settings), true);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('aethos-ready')), true);
    const expected = slug || (query.includes('dest=ericeira') ? 'ericeira' : '');
    assert.equal(await page.evaluate(() => aethos.settings.destinationSlug), expected);
    if (!disable) {
      // Deliberately omit GSAP. Booking and SDK subscribers must still work.
      await page.evaluate(() => aethos.helpers.ensureHotelChampLoaded());
      assert.deepEqual(await page.evaluate(() => seen), [expected, expected]);
      assert.equal(requests.filter(url => url.startsWith('https://ibe.hotelchamp.io/')).length,1);
    }
    if (query.includes('fo=true')) assert.equal(await page.evaluate(() => opens), 0);
    if (sdk === 'late') await page.evaluate(() => { makeSDK(); });
    if (markup === profile + listings) {
      await page.waitForFunction(() => subscribers.length === 2 && document.querySelector('.tql-grid article'));
      await page.evaluate(async () => {
        for (const m of aethos.modules.slice(0,2)) m.init();
        for (const notify of subscribers) await notify({customer:{id:'alice', email:'one@example.test'}});
      });
      assert.equal(await page.locator('[data-ap-extra] form').count(), 2);
      assert.equal(await page.locator('.tql-grid article').count(),1);
      assert.equal(await page.evaluate(() => subscribers.length),2);
      const title = page.locator('[data-tiquo-profile="title"]');
      await title.fill('other');
      assert.equal(await page.locator('[data-tiquo-profile="customTitle"]').evaluate(el => el.required),true);
      await page.evaluate(async () => {
        for (const notify of subscribers) await notify({customer:{id:'alice'}});
      });
      assert.equal(await title.inputValue(),'other');
      await page.evaluate(async () => {
        for (const notify of subscribers) await notify({customer:{id:'bob'}});
      });
      assert.equal(await title.inputValue(),'');
      assert.equal(await page.locator('[data-ap-extra] form').count(),1);
      await page.evaluate(async () => { for (const notify of subscribers) await notify(null); });
      assert.equal(await page.locator('[data-ap-extra] form').count(),0);
    } else if (markup) {
      assert.equal(await page.locator('[data-ap-mounted]').count(),0);
    }
    assert.deepEqual(errors,[]);
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({executablePath: process.env.AETHOS_CHROMIUM});
  try {
    for (const [name, options] of [
      ['page slug wins at Hotelchamp startup, deferred SDK, draft and account changes',
        {slug:'monterosa',query:'?dest=ericeira&p=base&c=search&fo=true',markup:profile+listings}],
      ['valid destination fallback, late bundle and late SDK', {query:'?dest=ericeira',late:true,sdk:'late',markup:profile+listings}],
      ['unknown destination ignored, incomplete embed not mounted', {query:'?dest=unknown&all=off',markup:'<section data-aethos-profile></section>',disable:true}],
      ['SDK absence does not block startup', {query:'?dest=ericeira',markup:profile,sdk:'absent'}],
    ]) {
      await scenario(browser, options);
      console.log('PASS',name);
    }
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error); process.exitCode=1});
