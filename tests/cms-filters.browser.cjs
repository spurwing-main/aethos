const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { installSiteApi } = require('./site-api.cjs');

const picker = '<button class="drp-inputs"><span class="drp-input">Start</span><span class="drp-input">End</span></button>' +
  '<div class="drp-calendar"><button class="drp-prev"></button><span class="drp-month"></span>' +
  '<button class="drp-next"></button><div class="drp_grid"></div></div>';
const item = dates => '<article data-date-range="list-item"><span fs-cmsfilter-field="date">' + dates + '</span></article>';

async function fixture(browser, path, html, test) {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.request().resourceType() === 'document'
      ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort());
    await page.goto('https://aethos.example' + path);
    await installSiteApi(page);
    await test(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function run(browser) {
  await fixture(browser, '/experiences?category=spa&start-date=2027-03-11&end-date=2027-03-09#cards',
    '<main class="c-destinations-grid">' + picker +
    '<div data-date-range="tag"><b data-date-range="text"></b></div><div class="empty"></div>' +
    '<button data-date-range="apply">Apply</button><button data-date-range="clear">Clear</button>' +
    item('2027-03-09, 2027-04-01') + item('2027-03-11') + item('2027-03-22') + '</main>', async page => {
      const states = () => page.locator('article').evaluateAll(nodes => nodes.map(n => n.style.display !== 'none'));
      const aliases = await page.evaluate(() => {
        aethos.functions.initDateRangePicker();
        aethos.functions.dateRangeFilter();
        return window.dateRangePicker === aethos.functions.dateRangePicker &&
          datePicker === document.querySelector('main').drp && datePicker === dateRangePicker('main');
      });
      assert.ok(aliases);
      await page.waitForFunction(() => document.querySelector('[data-date-range=text]').textContent === '2027-03-09 - 2027-03-11');
      assert.deepEqual(await states(), [true, true, false]);
      assert.equal(await page.locator('.drp-day').count(), 42);
      assert.equal(await page.locator('[data-date="2027-03-10"].unavailable').count(), 1);
      await page.locator('.drp-inputs').click();
      await page.locator('[data-date="2027-03-22"]').click();
      await page.locator('[data-date="2027-03-22"]').click();
      assert.equal(await page.locator('.drp-inputs').getAttribute('aria-expanded'), 'false');
      assert.deepEqual(await states(), [true, true, false]);
      await page.locator('[data-date-range=apply]').click();
      assert.deepEqual(await states(), [false, false, true]);
      await page.evaluate(() => {
        document.querySelector('article:last-of-type').remove();
        window.dispatchEvent(new Event('cmsFilterRendered'));
      });
      assert.deepEqual(await states(), [false, false]);
      assert.equal(await page.locator('.empty').evaluate(e => e.style.display), '');
      await page.locator('[data-date-range=clear]').click();
      assert.deepEqual(await states(), [true, true]);
      assert.equal(new URL(page.url()).search + new URL(page.url()).hash, '?category=spa#cards');
      assert.equal(await page.locator('.empty').evaluate(e => e.style.display), 'none');
    });
  console.log('PASS date preset, available dates, inclusive range, Apply, CMS rerender, empty state and Clear');

  await fixture(browser, '/proposal?ref=one', '<section class="s-proposal">' + picker +
    '<input data-drp-output="start"></section>', async page => {
    await page.evaluate(() => aethos.functions.initDateRangePicker());
    await page.locator('.drp-inputs').click();
    await page.locator('.drp-next').click();
    const day = page.locator('.drp-day:not(.outside)').first();
    const expected = await day.getAttribute('data-date');
    await day.click();
    assert.equal(await page.locator('input').inputValue(), expected);
    assert.equal(await page.locator('.drp-inputs').getAttribute('aria-expanded'), 'false');
    assert.equal(new URL(page.url()).search, '?ref=one');
    await page.locator('.drp-inputs').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.drp-inputs').getAttribute('aria-expanded'), 'false');
  });
  console.log('PASS proposal single-date selection and dismissal leave the URL untouched');

  await fixture(browser, '/destinations', '<main class="c-destinations-grid"><section fs-cmsfilter-element="list">' +
    '<div class="card-grid_item w-dyn-item"><a class="link-cover" href="/destinations/rome#top"></a>' +
    '<span data-facility-link="spa" fs-cmsfilter-field="facility">Spa</span></div></section></main>' +
    '<div class="card-grid-header"><button class="grid-header_filter-btn"></button></div>' +
    '<div class="u-empty-section"><div class="w-dyn-empty"></div></div><div class="u-empty-section"></div>', async page => {
    const actual = await page.evaluate(() => {
      const calls = [];
      const card = document.querySelector('.w-dyn-item');
      aethos.helpers.refreshSticky = hard => calls.push(hard ? 'hard' : 'soft');
      window.addEventListener('cmsFilterRendered', e => {
        if (e.detail.items[0].element === card) calls.push(card.querySelector('a').getAttribute('href'));
      });
      aethos.functions.handleCMSLoad();
      aethos.functions.handleCMSFilter();
      aethos.anim.filterDrawerOpenClose();
      aethos.functions.hideEmptySections();
      aethos.functions.handleCMSLoad();
      aethos.functions.handleCMSFilter();
      aethos.anim.filterDrawerOpenClose();
      if (fsAttributes.length !== 2) throw new Error('Duplicate CMS subscriptions');
      const values = new Set(['Spa']);
      const listeners = {};
      for (const [name, ready] of fsAttributes) {
        const list = { on(event, callback) {
          if (listeners[name]) throw new Error('Duplicate list listener');
          if (event === 'renderitems') listeners[name] = callback;
        } };
        const instances = name === 'cmsload' ? [list] : [{ listInstance: list, filtersData: [{ filterKeys: ['facility'], values }] }];
        ready(instances);
        ready(instances);
      }
      listeners.cmsload([]);
      listeners.cmsfilter([{ element: card }]);
      values.clear();
      listeners.cmsfilter([{ element: card }]);
      return calls;
    });
    assert.deepEqual(actual, ['soft', '/destinations/rome/spa#top', 'hard', '/destinations/rome#top', 'hard']);
    assert.deepEqual(await page.locator('.u-empty-section').evaluateAll(els => els.map(e => e.style.display)), ['none', '']);
    for (const count of [1, 0]) {
      await page.locator('.grid-header_filter-btn').click();
      assert.equal(await page.locator('.card-grid-header.is-open').count(), count);
    }
  });
  console.log('PASS CMS load, facility rewrite and restoration before the filter event, sticky refresh, empty sections and drawer');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.AETHOS_CHROMIUM });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
