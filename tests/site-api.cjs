const path = require('node:path');
const { buildSync } = require('esbuild');
const code = buildSync({
  stdin: {
    resolveDir: path.join(__dirname, '../src'),
    contents: [
      "export { registerSiteApi } from './modules/site-api.js';",
      "export { prepareSite } from './modules/site-setup.js';",
      "export { startHotelChamp } from './modules/hotelchamp.js';",
      "export { setSplideDefaults } from './utils/splide.js';",
    ].join('\n'),
  },
  bundle: true, format: 'iife', globalName: 'siteModules', write: false,
}).outputFiles[0].text;

async function installSiteApi(page, { prepare = false } = {}) {
  await page.addScriptTag({content: code});
  await page.evaluate(prepare => {
    window.aethos = Object.assign({
      anim: {}, nav: {}, map: {}, functions: {}, settings: {}, themes: {},
      helpers: {}, destinations: {}, log() {},
    }, window.aethos);
    const entry = prepare ? siteModules.prepareSite(aethos) : location.href;
    siteModules.registerSiteApi(aethos, entry);
  }, prepare);
}
module.exports = { installSiteApi };
