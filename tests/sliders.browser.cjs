const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { installSiteApi } = require('./site-api.cjs');

const dist = path.dirname(path.dirname(require.resolve('@splidejs/splide')));
const track = (list, item, count = 4) => '<div class="splide__track"><div class="splide__list ' + list + '">' +
  ('<div class="splide__slide ' + item + '">Slide</div>').repeat(count) + '</div></div>';
const rail = name => '<div class="splide ' + name + '">' + track('', '') +
  '<div class="progress"><div class="progress_bar"></div></div></div>';
const card = (name, count) => '<section class="' + name + '"><div class="splide">' +
  track(name + '_media-list', 'img-wrap', count) + '</div><div class="' + name + '_pagination"></div>' +
  '<div class="room-card_counters"><b class="room-card_counter-item is-active">1</b>' +
  '<b class="room-card_counter-item is-total"></b></div></section>';
const cms = '<div class="cms-carousel_inner splide">' + track('', 'cms-carousel_list-item', 3) + '</div>';

async function fixture(browser, html, test, library = true) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.setContent('<style>.splide{width:400px}.splide__slide{width:200px;height:50px}' +
      '.progress{width:160px}.progress_bar{width:40px}</style>' + html);
    await page.addStyleTag({ path: path.join(dist, 'css/splide-core.min.css') });
    await page.evaluate(() => {
      window.aethos = { settings: { dev: { splide: true } }, breakpoints: { mbl: 767 } };
    });
    await installSiteApi(page);
    if (library) await page.addScriptTag({ path: path.join(dist, 'js/splide.min.js') });
    await test(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function run(browser) {
  await fixture(browser, ['carousel', 'carousel-square_inner', 'c-carousel-loose'].map(rail).join(''), async page => {
    const options = await page.evaluate(() => {
      aethos.anim.loadSliders();
      return aethos.splides.map(s => [s.length, s.options.arrows, s.options.autoWidth, s.options.drag, s.options.speed]);
    });
    assert.deepEqual(options, [[4, false, true, 'free', 600], [4, true, true, 'free', 600], [4, false, true, 'free', 600]]);
    await page.locator('.carousel-square_inner .splide__arrow--next').click();
    await page.waitForFunction(() => aethos.splides[1].index === 1);
    await page.evaluate(() => aethos.splides[0].go(1));
    await page.waitForFunction(() => document.querySelector('.carousel .progress_bar').style.transform === 'translateX(60px)');
    await page.setViewportSize({ width: 390, height: 800 });
    await page.waitForFunction(() => !document.querySelector('.carousel .progress_bar').style.transform);
    await page.evaluate(() => window.dispatchEvent(new Event('scroll')));
    await page.waitForFunction(() => aethos.splides[0].options.drag === false);
    await page.evaluate(() => window.dispatchEvent(new Event('scrollend')));
    assert.equal(await page.evaluate(() => aethos.splides[0].options.drag), 'free');
  });
  console.log('PASS standard, square and loose slider options, navigation, progress, mobile resize and scroll drag lock');

  await fixture(browser, card('block', 2) + card('room-card', 3) + card('room-card', 1), async page => {
    await page.evaluate(() => { aethos.anim.loadSliders(); aethos.anim.carousel(); });
    assert.equal(await page.locator('.block_pagination-dot').count(), 2);
    assert.equal(await page.locator('.room-card_pagination-dot').count(), 3);
    assert.equal(await page.locator('.room-card .is-total').first().textContent(), '3');
    assert.equal(await page.locator('.room-card .room-card_counters').last().isVisible(), false);
    await page.locator('.block .splide__arrow--next').click();
    assert.equal(await page.locator('.block_pagination-dot:nth-child(2).is-active').count(), 1);
    await page.locator('.room-card .splide__arrow--next').click();
    assert.equal(await page.locator('.room-card .room-card_counter-item.is-active').first().textContent(), '2');
    assert.equal(await page.locator('.room-card_pagination-dot:nth-child(2).is-active').count(), 1);
  });
  console.log('PASS block pagination, room card navigation and counters, and single-image fallback');

  const section = '<section aethos-cms-carousel="enabled"';
  await fixture(browser, section + '><div class="cms-carousel">' + cms + '</div></section>' +
    section + ' aethos-cms-carousel-path="/blocks" aethos-cms-carousel-slug="sample">' +
    '<div class="cms-carousel"></div></section>', async page => {
    const config = await page.evaluate(html => {
      window.fetches = [];
      window.fetch = async url => {
        fetches.push(url);
        return new Response('<main class="page-resources">' + html + '</main>');
      };
      window.triggers = [];
      window.ScrollTrigger = { create(options) { triggers.push(options); } };
      aethos.anim.loadSliders();
      aethos.anim.carousel();
      aethos.anim.carousel();
      return [triggers.length, triggers[0].start, triggers[0].once, fetches.length, document.querySelectorAll('.is-initialized').length];
    }, cms);
    assert.deepEqual(config, [1, 'top 150%', true, 0, 1]);
    await page.evaluate(() => triggers[0].onEnter());
    await page.waitForFunction(() => document.querySelectorAll('.cms-carousel_inner.is-initialized').length === 2);
    await page.evaluate(() => aethos.anim.carousel());
    assert.deepEqual(await page.evaluate(() => [triggers.length, fetches]), [1, ['/blocks/sample']]);
  });
  console.log('PASS inline and deferred CMS carousels with a local response');

  await fixture(browser, rail('carousel') + card('room-card', 2), async page => {
    const state = await page.evaluate(() => {
      const list = document.querySelector('.carousel .splide__list');
      const watched = new Set();
      window.MutationObserver = class extends MutationObserver {
        observe(node, options) {
          if (node === list && options.attributeFilter?.includes('style')) watched.add(this);
          super.observe(node, options);
        }
        disconnect() { watched.delete(this); super.disconnect(); }
      };
      aethos.anim.loadSliders();
      aethos.anim.carousel();
      const original = aethos.splides[0];
      const dots = document.querySelector('.room-card_pagination-dot');
      aethos.anim.loadSliders();
      aethos.anim.carousel();
      for (let i = 0; i < 5; i++) window.dispatchEvent(new Event('resize'));
      const mounted = [aethos.splides.length, original === aethos.splides[0], watched.size,
        dots === document.querySelector('.room-card_pagination-dot')];
      original.destroy(true);
      const removed = [aethos.splides.length, watched.size, document.querySelector('.progress_bar').style.transform];
      aethos.anim.loadSliders();
      return [mounted, removed, [aethos.splides.length, aethos.splides[0] !== original, watched.size]];
    });
    assert.deepEqual(state, [[1, true, 1, true], [0, 0, ''], [1, true, 1]]);
  });
  console.log('PASS reinitialisation, repeated resize, destroy and remount keep a single progress observer');

  await fixture(browser, rail('carousel') + card('room-card', 2), async page => {
    await page.evaluate(() => { aethos.anim.loadSliders(); aethos.anim.carousel(); });
    assert.equal(await page.locator('.is-initialized').count(), 0);
    assert.equal(await page.locator('.room-card .img-wrap').count(), 2);
    assert.equal(await page.locator('.room-card_counters').isVisible(), false);
  }, false);
  console.log('PASS absent Splide leaves authored slides intact and hides inactive counters');

  await fixture(browser, '<div class="carousel"></div><main>' + rail('carousel') + '</main>' + rail('carousel'), async page => {
    const counts = await page.evaluate(() => {
      aethos.settings.dev.splide = false;
      aethos.anim.loadSliders();
      const disabled = document.querySelectorAll('.is-initialized').length;
      aethos.settings.dev.splide = true;
      aethos.anim.loadSliders(document.querySelector('main'));
      const scoped = aethos.splides.length;
      aethos.anim.loadSliders();
      return [disabled, scoped, aethos.splides.length];
    });
    assert.deepEqual(counts, [0, 1, 2]);
  });
  console.log('PASS disabled, scoped and incomplete sliders leave other sliders available');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.AETHOS_CHROMIUM });
  try { await run(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
