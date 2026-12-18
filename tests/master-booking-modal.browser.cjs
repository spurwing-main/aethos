const assert = require('node:assert/strict');
const path = require('node:path');
const { buildSync } = require('esbuild');
const { chromium } = require('playwright');

// Exercise the registered modules in their real order, with synthetic CMS rows.
const bundle = buildSync({
  entryPoints: [path.resolve(__dirname, '../src/modules/index.js')],
  define: { 'import.meta.url': JSON.stringify('https://mbm.test/bundle.js') },
  bundle: true,
  format: 'iife',
  globalName: 'registry',
  write: false,
}).outputFiles[0].text;
const id = '00000000-1111-2222-3333-444444444444';
const demo = '/?mbm-demo=1';
const clone = 'https://aethoshotels-tiquo.webflow.io';
const restaurant = 'ericeira-onda-restaurant';
const list = (kind, rows) => `<div class="w-dyn-list" data-mbm-list="${kind}"><div class="w-dyn-items">
  ${rows.map((row) => `<div class="w-dyn-item">${row}</div>`).join('')}</div></div>`;
const dates = (...names) => `<div data-mbm-dates>
  ${names.map((name) => `<button type="button" class="mbm-date" name="${name}"><span>${name}</span><span class="mbm-date-value"></span></button>`).join('')}
  <div class="mbm-calendar" hidden></div></div>`;
const panel = '<p data-mbm-status></p><div data-mbm-message></div><button type="submit">Search</button>';
const markup = `<!doctype html><div class="page-wrap">
  <div class="button reservenow"><a id="book" href="#" data-mbm-trigger="general"><span>Book</span></a></div>
  <a id="member-book" href="#reservenow" data-mbm-trigger="general">Book now</a>
  <a id="offer" href="#reservenow?pr=123" data-mbm-trigger="general">Offer</a>
  <a id="direct" href="#reservenow">Direct</a>
  <div hidden inert data-mbm-shared>
    <template data-mbm-catalogue="1">
      ${list('destinations', [
        `<div data-mbm-destination data-key="ericeira" data-label="Coast" data-enabled="true" data-property-id="${id}"></div>`,
      ])}
      ${list('restaurants', [
        `<div data-mbm-restaurant data-key="${restaurant}" data-label="Table" data-mode="Booking enabled" data-destination-key="ericeira"
          data-sevenrooms-url="https://www.sevenrooms.com/explore/test/reservations/create/search?ref=site&amp;date=old"></div>`,
        '<div data-mbm-restaurant data-key="bar" data-label="Bar" data-mode="Message only" data-destination-key="ericeira"><p data-mbm-copy>Walk in</p></div>',
        '<div data-mbm-restaurant data-key="hidden" data-label="Hidden" data-mode="Hidden" data-destination-key="ericeira"></div>',
      ])}
    </template>
    <template data-mbm-shared-calendar><button type="button" data-month-step="-1">Prev</button>
      <span class="mbm-month"></span><div class="mbm-days"></div><button type="button" class="mbm-clear">Clear</button>
    </template>
    <div data-mbm-shared-drawer hidden inert><dialog data-mbm-dialog aria-labelledby="title">
      <h2 id="title">Booking</h2><button data-mbm-close>Close</button>
      <div role="tablist"><button role="tab" aria-controls="stay">Stay</button><button role="tab" aria-controls="eat">Eat</button></div>
      <form id="stay"><select name="hotel"><option value="">Select hotel</option></select>${dates('checkIn', 'checkOut')}${panel}</form>
      <form id="eat"><select name="restaurant"><option value="">Select venue</option></select>${dates('date')}
        <select name="time"></select><select name="guests"></select><a data-mbm-contact hidden></a>${panel}</form>
    </dialog></div>
    <div data-mbm-shared-service hidden inert><dialog><h2></h2><button data-close>Close</button><p role="status"></p>
      <div class="mbm-service-actions"><button data-retry>Retry</button><a data-contact hidden></a></div><iframe hidden></iframe>
    </dialog></div>
  </div></div><div id="hc-ibe-root" data-hc-ibe-widget-state="hidden"></div>`;

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.AETHOS_CHROMIUM });
  try {
    const page = await browser.newPage({ timezoneId: 'America/Los_Angeles' });
    page.setDefaultTimeout(3000);
    const errors = [],
      frames = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (['https://mbm.test', clone].includes(url.origin)) return route.fulfill({ contentType: 'text/html', body: markup });
      if (url.origin === 'https://www.sevenrooms.com') {
        frames.push(url.href);
        return route.fulfill({
          contentType: 'text/html',
          body: '<script>parent.postMessage({topic:"open"},"https://mbm.test")</script>',
        });
      }
      return route.abort();
    });
    const drawer = page.locator('[data-mbm-dialog]');
    const service = page.locator('[data-mbm-shared-service] dialog');
    const searches = () => page.evaluate(() => window.searches);
    async function load(route, remove, { origin = 'https://mbm.test', defaultOn } = {}) {
      await page.goto(origin + route);
      await page.addScriptTag({ content: bundle });
      await page.evaluate(
        ({ remove, restaurant, defaultOn }) => {
          if (defaultOn !== undefined) window.aethosMbmDefault = defaultOn;
          if (remove) document.querySelector(remove).remove();
          const wrap = document.querySelector('.page-wrap');
          if (location.pathname.startsWith('/destinations/')) {
            wrap.setAttribute('aethos-destination-slug', location.pathname.split('/').pop());
          }
          if (location.pathname.startsWith('/dining/')) {
            wrap.setAttribute('aethos-destination-slug', 'ericeira');
            wrap.setAttribute('aethos-dining-slug', restaurant);
          }
          window.aethos = {
            boot: {},
            anim: {},
            functions: {},
            helpers: {},
            settings: {},
            themes: {},
            destinations: {},
            map: {},
            nav: {},
            log() {},
          };
          window.searches = [];
          window.__HC__ = {
            ibe: {
              search(options) {
                const localDate = (d) =>
                  [d.getFullYear(), d.getMonth() + 1, d.getDate()]
                    .map((n) => String(n).padStart(2, '0'))
                    .join('-');
                searches.push(
                  options?.checkin
                    ? [options.propertyId, localDate(options.checkin), localDate(options.checkout)]
                    : options ?? null,
                );
                if (options?.checkin) document.querySelector('#hc-ibe-root').dataset.hcIbeWidgetState = 'visible';
              },
            },
          };
          window.aethosMbmSevenRoomsConsent = {
            isGranted: () => !!window.granted,
            watch(fn) {
              window.withdraw = fn;
              return () => {
                window.withdraw = null;
              };
            },
          };
          for (const mod of registry.modules) {
            if (['siteSetup', 'masterBookingModal', 'hotelChamp'].includes(mod.name)) mod.init(document);
          }
        },
        { remove, restaurant, defaultOn },
      );
    }
    async function pick(name) {
      await drawer.locator('[name="' + name + '"]').click();
      const day = drawer.locator('[data-date]:visible:enabled').first();
      const date = await day.getAttribute('data-date');
      await day.click();
      return date;
    }
    for (const [route, remove] of [
      ['/'],
      ['/?mbm-demo=true'],
      ['/?mbm-demo=0'],
      [demo + '&mbm-demo=1'],
      ['/destinations/monterosa?mbm-demo=1'],
      [demo, '[data-mbm-shared]'],
      [demo, '[data-mbm-catalogue]'],
      [demo, '.mbm-date-value'],
    ]) {
      await load(route, remove);
      await page.click('#book span');
      assert.deepEqual(await searches(), [null], route + ' ' + remove);
      assert.equal(await drawer.isVisible(), false);
    }
    console.log('PASS MBM opt-in, coverage and incomplete markup fallbacks');
    for (const route of ['/', '/tiquo/services', '/tiquo/login?env=local', '/tiquo/profile', '/destinations/ericeira', '/dining/' + restaurant]) {
      await load(route, null, { origin: clone });
      await page.click(route.startsWith('/tiquo/') ? '#member-book' : '#book');
      assert.equal(await drawer.isVisible(), true, route);
      assert.deepEqual(await searches(), []);
      if (route.startsWith('/destinations/')) assert.equal(await drawer.locator('[name=hotel]').inputValue(), 'ericeira');
      if (route.startsWith('/dining/')) assert.equal(await drawer.locator('[name=restaurant]:visible').inputValue(), restaurant);
      await page.keyboard.press('Escape');
      await page.click('#offer');
      assert.deepEqual(await searches(), [{ promotionalRateId: '123' }]);
    }
    for (const [query, defaultOn, remove] of [
      ['?mbm-demo=0', true], ['?mbm-demo=true', true], ['?mbm-demo=1&mbm-demo=1', true],
      ['', false], ['', true, '[data-mbm-shared]'],
    ]) {
      await load('/tiquo/services' + query, remove, { origin: clone, defaultOn });
      await page.click('#member-book');
      assert.deepEqual(await searches(), [null]);
    }
    await load('/tiquo/services?mbm-demo=1', null, { origin: clone, defaultOn: false });
    await page.click('#member-book');
    assert.equal(await drawer.isVisible(), true);
    await load('/', null, { defaultOn: true });
    await page.click('#book');
    assert.deepEqual(await searches(), [null]);
    console.log('PASS clone-only MBM default, Tiquo navigation, page context, offers and overrides');
    await load(demo + '&env=local');
    await page.click('#offer');
    await page.click('#direct');
    assert.deepEqual(await searches(), [{ promotionalRateId: '123' }, null]);
    const history = await page.evaluate(() => window.history.length);
    await page.click('#book span');
    assert.equal(await drawer.isVisible(), true);
    assert.equal(await drawer.locator('[name=hotel]').inputValue(), '');
    await page.keyboard.press('ArrowRight');
    await drawer.locator('[name=restaurant]').selectOption('bar');
    assert.equal(await drawer.locator('[data-mbm-message]:visible').textContent(), 'Walk in');
    assert.equal(await drawer.locator('option[value=hidden]').count(), 0);
    assert.equal(await drawer.locator('[type=submit]:visible').count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'book');
    assert.equal(await page.evaluate(() => window.history.length), history);
    console.log('PASS MBM direct links, offer, message-only venue, focus and history');
    await page.evaluate(() => document.querySelector('#book').setAttribute('href', '#reservenow'));
    await page.click('#book');
    await drawer.locator('[name=hotel]').selectOption('ericeira');
    const start = await pick('checkIn');
    assert.equal(await drawer.locator('[type=submit]:visible').isDisabled(), true);
    const end = await pick('checkOut');
    assert.ok(end > start);
    await drawer.locator('[type=submit]:visible').click();
    assert.deepEqual((await searches()).slice(2), [[id, start, end]]);
    assert.equal(await drawer.isVisible(), false);
    console.log('PASS MBM stay dates and single HotelChamp handoff');
    await load('/dining/' + restaurant + '?mbm-demo=1');
    for (const consent of [false, true]) {
      await page.evaluate((value) => (window.granted = value), consent);
      await page.click('#book');
      assert.equal(await drawer.locator('[name=restaurant]:visible').inputValue(), restaurant);
      assert.equal(await drawer.locator('[name=hotel]').inputValue(), 'ericeira');
      const date = await pick('date');
      await drawer.locator('[name=time]').selectOption('19:30');
      await drawer.locator('[type=submit]:visible').click();
      const link = await service.locator('[data-sevenrooms-continue]').getAttribute('href');
      assert.deepEqual(
        [...new URL(link).searchParams],
        [
          ['ref', 'site'],
          ['date', date],
          ['start_time', '19:30'],
          ['party_size', '2'],
        ],
      );
      if (consent) {
        await service.locator('[data-mbm-frame-ready]').waitFor();
        assert.deepEqual(frames, [link]);
        await page.evaluate(() => {
          window.granted = false;
          window.withdraw();
        });
      } else assert.deepEqual(frames, []);
      assert.equal(await service.locator('iframe').getAttribute('src'), null);
      assert.equal(await service.locator('[data-sevenrooms-continue]').isVisible(), true);
      await service.locator('[data-close]').click();
      assert.equal(await page.locator('.page-wrap').evaluate((el) => el.inert), false);
    }
    assert.deepEqual(await searches(), []);
    assert.deepEqual(errors, []);
    console.log('PASS MBM dining defaults, SevenRooms consent, fallback and withdrawal');
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
