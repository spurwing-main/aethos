const path = require('node:path');
const { buildSync } = require('esbuild');
const code = buildSync({
  entryPoints: [path.join(__dirname, '../src/modules/legacy-site.js')],
  bundle: true, format: 'iife', globalName: 'legacy', write: false,
}).outputFiles[0].text;

async function installLegacy(page, { prepare = false } = {}) {
  await page.addScriptTag({content: code});
  await page.evaluate(prepare => {
    window.aethos = Object.assign({
      anim: {}, nav: {}, map: {}, functions: {}, settings: {}, themes: {},
      helpers: {}, destinations: {}, log() {},
    }, window.aethos);
    const entry = prepare ? legacy.prepareSite(aethos) : location.href;
    legacy.registerLegacySite(aethos, entry);
  }, prepare);
}
module.exports = { installLegacy };
