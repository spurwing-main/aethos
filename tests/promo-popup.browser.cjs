// Exercise the actual enquiry and promotion controllers together. Hold the
// promotion timer and GSAP fade until their intermediate state is checked.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { installSiteApi } = require('./site-api.cjs');

const html = `<!doctype html><body style="position:relative;width:91%">
  <main><button data-proposal-modal-open="enquiry" id="ask">Enquire</button>
  <section id="enquiry" style="--proposal-modal-ready:1" data-proposal-modal="enabled">
    <h2>Enquire</h2><div data-proposal-modal-content><form><input id="name"></form></div>
  </section><section id="offer">Offer</section></main>
  <div class="promopop-data_item" data-promopop-id="stay"></div>
  <div class="promopop-holder" style="display:none"><div class="promopop-holder_bg"></div></div>
</body>`;
const popup = `<div class="c-promopop"><div class="promopop_inner">
  <span id="copy">Stay</span><button class="button promopop_close">Close</button>
  <a id="local" href="#offer">Offer</a><a id="other" href="/other?x=1#offer">More</a>
  <a id="external" href="https://other.example/#offer">External</a>
</div></div>`;

async function check(browser, mode) {
  const ios = mode === 'ios';
  const page = await browser.newPage(ios ? { userAgent: 'Mozilla/5.0 (iPhone)', hasTouch: true, isMobile: true } : {});
  page.setDefaultTimeout(3000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'promo.test') return route.abort();
      if (url.pathname === '/pop-ups/stay') {
        requests.push(url.pathname);
        return route.fulfill({ contentType: 'text/html', body: popup });
      }
      if (url.pathname === '/hotel') return route.fulfill({ contentType: 'text/html', body: html });
      return route.abort();
    });
    await page.goto('https://promo.test/hotel?utm_source=qa');
    await installSiteApi(page);
    await page.evaluate(() => {
      window.dataLayer = [];
      window.pauses = [];
      window.ScrollTrigger = { refresh() {} };
      window.gsap = { to(target, options) {
        if (target === window) window.scrollTarget = options.scrollTo.y.id;
        else window.finishFade = options.onComplete;
      } };
      const timeout = window.setTimeout;
      window.setTimeout = (fn, ms, ...args) => {
        if (ms === 2500) { window.showPromo = fn; return 0; }
        return timeout(fn, ms, ...args);
      };
      aethos.smoother = { paused(value) {
        if (value !== undefined) pauses.push(value);
        return pauses.at(-1) || false;
      } };
      aethos.loader = { isActive: true };
      aethos.transition = { isActive: true };
      aethos.functions.proposalModal();
      aethos.functions.promopop();
      aethos.functions.promopop();
      document.dispatchEvent(new Event('aethos:loaderEnd'));
    });
    assert.deepEqual(requests, []);
    await page.evaluate(() => document.dispatchEvent(new Event('aethos:transitionEnd')));
    await page.waitForFunction(() => !!window.showPromo);
    assert.deepEqual(requests, ['/pop-ups/stay']);
    if (mode === 'enquiry-first') {
      await page.click('#ask');
      await page.evaluate(() => showPromo());
      assert.equal(await page.evaluate(() => aethos.proposalModal.open && !dataLayer.length), true);
      assert.equal(await page.locator('.c-promopop').count(), 0);
    } else {
      await page.evaluate(() => showPromo());
      await page.click('#copy');
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('promopop-open')), true);
      assert.equal(await page.getAttribute('#other', 'href'), '/other?x=1&popups=suppressed#offer');
      assert.equal(await page.getAttribute('#external', 'href'), 'https://other.example/#offer');
      assert.equal(await page.getAttribute('#other', 'target'), '_blank');
      if (ios) {
        const touch = await page.evaluate(() => ['#copy', 'main'].map(selector =>
          document.querySelector(selector).dispatchEvent(new Event('touchmove', { bubbles: true, cancelable: true }))));
        assert.deepEqual(touch, [true, false]);
        assert.equal(await page.evaluate(() => document.body.style.position), 'fixed');
      }
      if (mode === 'anchor') {
        await page.click('#local');
        await page.evaluate(() => finishFade());
        await page.waitForFunction(() => window.scrollTarget === 'offer');
        assert.equal(new URL(page.url()).hash, '#offer');
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.aethos_promopop_shown_cache).id), 'stay');
      } else {
        if (mode === 'closing' || ios) {
          await page.evaluate(() => {
            document.querySelector('.promopop_close').click();
            document.querySelector('.promopop-holder_bg').click();
          });
        }
        await page.click('#ask');
        assert.equal(await page.evaluate(() => aethos.proposalModal.pending && !aethos.proposalModal.open), true);
        await page.evaluate(() => finishFade());
        await page.waitForFunction(() => aethos.proposalModal.open);
        await page.fill('#name', 'Fixture');
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'ask');
        await page.click('#ask');
        assert.equal(await page.inputValue('#name'), 'Fixture');
        await page.click('.proposal-modal_close');
      }
      assert.deepEqual(await page.evaluate(() => dataLayer.map(e => e.event)), mode === 'anchor'
        ? ['promopop_shown', 'promopop_cta_click', 'promopop_closed']
        : ['promopop_shown', 'promopop_closed']);
      assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.aethos_promopops_shown)), ['stay']);
      assert.deepEqual(await page.evaluate(() => [document.body.style.position, document.body.style.width,
        aethos.smoother.paused(), document.documentElement.hasAttribute('data-scroll-lock'),
        document.body.dispatchEvent(new Event('touchmove', { bubbles: true, cancelable: true }))]),
        ['relative', '91%', false, false, true]);
    }
    assert.deepEqual(errors, []);
    console.log('PASS promotion and enquiry interaction', mode);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.AETHOS_CHROMIUM });
  try {
    for (const mode of ['promotion-open', 'closing', 'enquiry-first', 'ios', 'anchor']) await check(browser, mode);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
