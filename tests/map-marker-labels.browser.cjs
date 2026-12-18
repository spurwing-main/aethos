// Regression: location markers must expose individual names, including after re-add.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { installLegacy } = require('./legacy.cjs');
const executablePath = process.env.AETHOS_CHROMIUM;
(async () => {
  const leaflet = require.resolve('leaflet');
  const browser = await chromium.launch({ headless: true, executablePath });
  try {
    for (const theme of ['club', 'default']) {
      const page = await browser.newPage();
      await page.route('**/*', route => route.abort());
      await page.setContent('<div class="map" style="height:500px;width:800px"></div><div class="map-data" aethos-dest-name="Aethos Ericeira" aethos-dest-lat="38.96" aethos-dest-long="-9.41" aethos-dest-slug="ericeira"></div>');
      await page.addScriptTag({ path: leaflet });
      await page.evaluate(theme => {
        window.aethos = { map: { tileIds: { default: 'test' }, accessToken: 'test' }, settings: { theme }, themes: {}, log() {} };
        window.gsap = { set() {} };
        window.fetch = async () => ({ json: async () => ({ data: [{ location: { latitude: 51.5, longitude: -.12, location_name: 'Partner Club & Spa', city_country: 'London, UK' } }] }) });
      }, theme);
      await installLegacy(page);
      await page.evaluate(() => aethos.map.init());
      const hotel = page.getByLabel('Show details for Aethos Ericeira', { exact: true });
      await assert.equal(await hotel.count(), 1, `${theme}: hotel marker lacks its location name`);
      if (theme === 'club') {
        assert.equal(await hotel.getAttribute('alt'), 'Aethos Ericeira');
        const partner = page.getByRole('button', { name: 'Show details for Partner Club & Spa', exact: true });
        assert.equal(await partner.count(), 1, 'partner circle must expose its name in the accessibility tree');
        await partner.focus();
        await page.keyboard.press('Space');
        assert.equal(await page.locator('.leaflet-popup').count(), 1, 'circle marker must open its popup using the keyboard');
        await hotel.click({ force: true });
        await page.waitForFunction(() => document.querySelectorAll('.leaflet-popup').length === 1);
        assert.equal(await page.locator('.leaflet-popup').count(), 1, 'named marker must still open its popup');
      } else {
        const button = page.getByRole('button', { name: 'Show details for Aethos Ericeira', exact: true });
        assert.equal(await button.count(), 1, 'hotel circle must expose its name in the accessibility tree');
        await button.focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.leaflet-popup').count(), 1);
      }
      await page.evaluate(() => {
        const marker = aethos.map.destinations[0].marker;
        marker.remove();
        marker.addTo(aethos.map.map);
      });
      assert.equal(await hotel.count(), 1, 'label must survive marker re-add');
      const snapshot = await page.locator('.map').ariaSnapshot();
      assert.match(snapshot, /button "Show details for Aethos Ericeira"/);
      if (theme === 'club') assert.match(snapshot, /button "Show details for Partner Club & Spa"/);
      console.log('PASS', theme, 'location labels, marker re-add and popup behaviour');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
