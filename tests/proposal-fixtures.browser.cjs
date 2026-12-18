// Run the self-contained fixtures. The vendor-hosted dynamic form is a separate integration check.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.AETHOS_CHROMIUM });
  const failures = [];
  try {
    for (const mode of ['', 'authoring', 'legacy', 'scenarios']) {
      const page = await browser.newPage();
      page.on('pageerror', error => failures.push(error.message));
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        const file = path.resolve(root, '.' + url.pathname);
        if (url.hostname !== 'fixtures.test' || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
        return route.fulfill({ path: file });
      });
      const suffix = ['authoring', 'legacy'].includes(mode) ? '-' + mode : '';
      await page.goto('https://fixtures.test/tests/fixtures/proposal-modal' + suffix + '.html?utm_source=qa');
      await page.waitForFunction(() => window.fixtureReady, null, {timeout: 5000});
      const test = 'proposal-modal' + (mode ? '.' + mode : '') + '.browser.js';
      const results = await page.evaluate(fs.readFileSync(path.join(root, 'tests', test), 'utf8'));
      assert.ok(results.length);
      for (const result of results) {
        console.log(result.pass ? 'PASS' : 'FAIL', result.name);
        if (!result.pass) failures.push(result);
      }
      await page.close();
    }
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
