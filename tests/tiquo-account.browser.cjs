// Use the real embeds and built assets, with only in-memory test pages and a fake SDK.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
const embed = name => read('embeds/tiquo/' + name + '.html');
const origin = 'https://aethoshotels-tiquo.webflow.io';
const bundle = read('dist/bundle.js');
const css = read('dist/styles.css');

function fixture() {
  window.aethos = {
    boot: { project: 'aethos', domReady: Promise.resolve(), ready() {} },
    log() {}, settings: {}, helpers: {}, functions: {}, anim: {}, nav: {}, map: {}, destinations: {}, themes: {}
  };
  const subscribers = [];
  let session = JSON.parse(sessionStorage.getItem('demo'));
  window.setSession = value => {
    session = value;
    sessionStorage.setItem('demo', JSON.stringify(value));
    document.documentElement.dataset.tiquoAuthReady = 'true';
    for (const block of document.querySelectorAll('[data-tiquo-show]')) {
      block.style.display = (block.dataset.tiquoShow === 'logged-in') === !!value ? '' : 'none';
    }
    for (const field of document.querySelectorAll('input[data-tiquo-profile="firstName"]')) {
      field.value = value?.customer?.firstName || '';
    }
    subscribers.forEach(fn => fn(value));
  };
  window.Tiquo = {
    ready(fn) { fn(); },
    onAuthStateChange(fn) { subscribers.push(fn); fn(session); },
    async updateProfile(patch) {
      sessionStorage.setItem('lastPatch', JSON.stringify(patch));
      if (window.rejectNext) { window.rejectNext = false; throw new Error('Simulated network failure'); }
      const customer = { id:'created', ...session.customer, ...patch };
      window.setSession({...session, customer});
      return {success:true, data:{customer}};
    },
    phoneNumberField: {getCountries: () => []},
    async getFlowServices(flow) {
      if (!flow.startsWith('mvpgaw77')) return { services: [], categories: [] };
      return { services: [{ id:'member', name:'Member', price:0, location:{ name:'London' } }],
        categories:[{ id:'dinner', name:'Supper', serviceIds:['member'] }] };
    },
    async getMemberships() {
      if (session.customer.id === 'waiting') return new Promise(resolve => { window.finish = resolve; });
      return { memberships: session.customer.id === 'member' ? [
        { name:'One London', status:'active', startDate:Date.UTC(2026,0,5) },
        { name:'Old plan', status:'expired' }
      ] : [] };
    },
    async getBookings({range, limit}) {
      if (range === 'past' || session.customer.id === 'empty') return { bookings:[] };
      return { bookings:[
        { serviceCategoryName:'Supper', serviceName:'Member', date:Date.UTC(2027,4,2),
          timezone:'Europe/London', startTime:Date.UTC(2027,4,2,17), status:'confirmed' },
        { serviceName:'Hotel stay', location:{venue:'Test hotel'}, date:Date.UTC(2027,4,4),
          customerActions:{ cancellationBlockedReason:'managed_by_venue' } }
      ].slice(0,limit) };
    },
    async getOrders({cursor}) {
      if (!window.retried) { window.retried = true; throw new Error('offline'); }
      if (cursor === 'more') return {orders:[{orderNumber:'B'}]};
      return {orders:[{orderNumber:'A',total:12.50,currency:'GBP'}],nextCursor:'more'};
    },
    async getPolicies() { return {policies:[{title:'House rules',content:'Text <b>only</b>'}]}; },
    async embedPaymentMethods(root) {
      const frame = document.createElement('iframe');
      root.append(frame);
      return frame;
    },
    getProfileFields: async () => ({ fields: [
      {name:'Home Club',id:'home',type:'text',value:'Private'},
      {name:'Job title',id:'job',type:'text',defaultValue:'Private'},
      {name:'TikTok',id:'tiktok',type:'text'},
      {name:'Primary Nationality',id:'nationality',type:'select',options:[{value:'gb', label:'British'}]},
      {name:'Industry',id:'industry',type:'select',options:[{value:'design',label:'Design'}]},
      {name:'Pronouns',id:'pronouns',type:'select',options:[{value:'they',label:'They'}]},
      {name:'What should we call you?',id:'called',type:'text'},
      {name:'LinkedIn URL',id:'linkedin',type:'text'},
      {name:'Instagram Handle',id:'instagram',type:'text',defaultValue:'example'},
      {name:'Cities you visit',id:'cities',type:'multiselect',options:[{value:'rome',label:'Rome'}]}
    ].map(field => ({...field, value:session?.customer?.profileParameters?.[field.id] ?? field.value})) })
  };
  window.setSession(session);
  const form = document.querySelector('[data-tiquo-form^="passwordless-"]');
  if (form) {
    const steps = form.querySelectorAll('[data-tiquo-passwordless]');
    function step(next) {
      steps.forEach((el, i) => { el.hidden = el.querySelector('input').disabled = i !== next; });
    }
    step(0);
    form.onsubmit = e => {
      e.preventDefault();
      if (steps[1].hidden) {
        step(1);
        form.dispatchEvent(new CustomEvent('tiquo:otp-sent'));
        return;
      }
      if (form.elements.email.value === 'new@example.test') return window.setSession({user:{id:'new'},customer:null});
      window.setSession({customer: {id:'demo', firstName:'Demo', lastName:'Visitor',email:'demo@example.test'}});
    };
  }
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-tiquo-logout]');
    if (!el) return;
    e.preventDefault();
    window.setSession(null);
    location.assign(el.dataset.tiquoLogoutRedirect);
  });
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.AETHOS_CHROMIUM});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(4500);
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://ibe.hotelchamp.io') {
        return route.fulfill({body:'window.__HC__ = {ibe:{search(){window.bookingOpened = true;}}};',contentType:'application/javascript'});
      }
      if (url.origin !== origin || route.request().method() !== 'GET') {
        errors.push('Unexpected ' + route.request().method() + ' ' + url.origin);
        return route.abort();
      }
      if (url.pathname === '/bundle.js') return route.fulfill({body:bundle,contentType:'application/javascript'});
      const nav = url.pathname === '/' ? '' : embed('navigation');
      let body = '';
      if (url.pathname === '/tiquo/register') body = embed('register');
      if (url.pathname === '/tiquo/login') {
        body = embed('login');
        if (url.searchParams.has('native')) {
          body = body.replace('data-tq-login-page','').replace(/<button.*data-tq-change-email.*<\/button>/,'')
            .replace(/<form method="post" data-tq-completion[\s\S]*?<\/form>/,'<a data-tiquo-logout data-tiquo-logout-redirect="/login"></a>');
        }
      }
      const slug = url.pathname.split('/').pop();
      if (['services','profile','membership','bookings','payment','policies'].includes(slug)) body = embed(slug);
      return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}' + css +
        '</style><div class="site-header"><div class="headers">Old</div><div data-mbm-shared>Shared</div></div>' +
        '<div class="page-wrap">' + nav + '<main>' + body + '</main></div><script>(' + fixture +
        ')()</script><script type="module" src="/bundle.js"></script>'});
    });
    const loc = selector => page.locator(selector);
    const goto = path => page.goto(origin + path);
    await goto('/');
    assert(await loc('.headers').isVisible());
    await goto('/tiquo/event?flow=abc-123&categoryId=xyz&tqListing=experiences&vibe=Active&vibe=Nature&tqDay=2027-01-01&email=secret&token=123&_gl=tracking');
    assert(await loc('.headers').isHidden());
    assert(await loc('[data-mbm-shared]').isVisible());
    assert.equal(await loc('[data-mbm-trigger="general"]').getAttribute('href'), '#reservenow');
    await loc('[data-mbm-trigger]').click();
    await page.waitForFunction(() => window.bookingOpened);
    await loc('[data-tq-login]').click();
    await page.waitForURL('**/tiquo/login?**');
    assert(!/secret|token|tracking/.test(page.url()));
    const send = async (email = 'demo@example.test') => {
      await loc('[name=email]').fill(email);
      await loc('input[type=submit]').click();
      await loc('[name=token]').waitFor();
    };
    await send();
    await Promise.all([page.waitForEvent('load'), loc('[data-tq-change-email]').click()]);
    await send();
    await loc('[name=token]').fill('123456');
    await loc('input[type=submit]').click();
    await page.waitForURL('**/tiquo/event?**');
    const query = new URL(page.url()).searchParams;
    assert.deepEqual([...query.keys()].sort(), ['categoryId','flow','tqDay','tqListing','vibe','vibe']);
    assert.deepEqual(query.getAll('vibe'), ['Active','Nature']);
    assert.equal(query.get('categoryId'),'xyz');
    assert.equal(await loc('[data-tq-name]').textContent(), 'Demo Visitor');
    await loc('.tqa summary').press('Enter');
    await loc('.tqa-panel a[href="/tiquo/profile"]').focus();
    await page.keyboard.press('Escape');
    assert(await loc('.tqa-panel').isHidden());
    assert(await loc('.tqa summary').evaluate(el => el === document.activeElement));
    await loc('.tqa summary').click();
    await loc('[data-mbm-shared]').click();
    assert(await loc('.tqa-panel').isHidden());
    for (const width of [1440, 992, 768, 390, 320]) {
      await page.setViewportSize({width, height:780});
      await loc('.tqa summary').click();
      const panel = await loc('.tqa-panel').boundingBox();
      assert(panel && panel.x >= 0 && panel.x + panel.width <= width, 'dropdown width ' + width);
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'overflow at ' + width);
      await page.keyboard.press('Escape');
    }
    await loc('.tqa summary').click();
    await loc('.tqa-panel a[href="/tiquo/profile"]').click();
    await page.waitForURL('**/tiquo/profile');
    await loc('[data-ap-extra] form').first().waitFor();
    assert.equal(await loc('[data-tiquo-profile="firstName"]').inputValue(), 'Demo');
    const extra = loc('[data-custom-fields]');
    await extra.waitFor();
    assert.deepEqual(await extra.locator('.ap-label').allTextContents(), [
      'Industry', 'Pronouns', 'Primary nationality', 'What should we call you?',
      'LinkedIn URL', 'Instagram handle', 'Cities you visit'
    ]);
    assert.equal(await extra.locator('select:not([multiple])').count(), 3);
    assert.equal(await loc('[data-ap-preferences]').count(), 0);
    assert.equal(await loc('[data-tiquo-profile="nickname"]').count(), 1);
    assert.equal(await loc('[data-ap-extra] input[type=email]').getAttribute('readonly'), '');
    assert.equal(await loc('[data-ap-extra] a[href="https://portal.aethos.com/"]').count(), 2);
    const sidebarLogout = loc('.tqm-nav a[href="/tiquo/policies"] + [data-tiquo-logout]');
    assert(await sidebarLogout.isVisible());
    assert.equal(await sidebarLogout.getAttribute('data-tiquo-logout-redirect'), '/tiquo/login');
    await extra.getByLabel('Industry').selectOption('design');
    await page.evaluate(() => window.rejectNext = true);
    await extra.getByRole('button',{name:'Save additional information'}).click();
    assert.match(await extra.innerText(), /Simulated network failure/);
    assert.equal(await extra.getByLabel('Industry').inputValue(),'design');
    await extra.getByRole('button',{name:'Save additional information'}).click();
    assert.equal(await loc('[data-ap-status]').textContent(),'Additional information saved.');
    assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem('lastPatch'))),
      {profileParameters:{industry:'design'}});
    await page.evaluate(() => sessionStorage.removeItem('lastPatch'));
    await page.reload();
    await extra.waitFor();
    assert.equal(await extra.getByLabel('Industry').inputValue(),'design');
    await loc('.tqa summary').click();
    await loc('.tqa-panel').getByRole('link',{name:'Member Events'}).click();
    await page.waitForURL('**/tiquo/services');
    await goto('/tiquo/profile');
    await extra.waitFor();
    await sidebarLogout.click();
    await page.waitForURL(origin + '/tiquo/login');
    await page.evaluate(() => window.setSession({customer:{id:'demo',firstName:'Demo'}}));
    await page.waitForURL('**/tiquo/services');
    await goto('/tiquo/profile');
    await extra.waitFor();
    await loc('[data-tiquo-profile="firstName"]').fill('Updated');
    assert(await loc('[data-ap-cancel]').isVisible());
    await loc('.tqa summary').click();
    await loc('.tqa [data-tiquo-logout]').click();
    await page.waitForURL('**/tiquo/login');
    await goto('/tiquo/profile');
    assert(await loc('[data-ap-personal]').isHidden());
    await loc('.ap-link').first().click();
    await page.waitForURL('**/tiquo/login?returnTo=profile');
    const save = loc('[data-tq-completion] [type=submit]');
    const verify = async email => {
      await send(email);
      assert(await loc('[name=token]').evaluate(el => el === document.activeElement));
      await loc('[name=token]').fill('123456');
      await loc('input[type=submit]').click();
    };
    const lastPatch = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('lastPatch')));
    await verify('new@example.test');
    await save.waitFor();
    assert.equal(await loc('[data-tq-name]').textContent(),'My account');
    assert(await loc('[name=email]').isHidden());
    await loc('#tq-first').fill('   ');
    await save.click();
    assert.equal(await lastPatch(), null);
    await loc('#tq-first').fill('  Alex  ');
    await page.evaluate(() => window.rejectNext = true);
    await save.click();
    assert.match(await loc('[data-tq-feedback]').innerText(), /try again/);
    assert.equal(await loc('#tq-first').inputValue(), '  Alex  ');
    await save.click();
    await page.waitForURL('**/tiquo/profile');
    assert.deepEqual(await lastPatch(), {firstName:'Alex'});
    assert.equal(await loc('[data-tq-name]').textContent(),'Alex');
    await page.evaluate(() => window.setSession(null));
    await goto('/tiquo/login?returnTo=event&flow=abc&categoryId=xyz&vibe=Music&token=secret');
    await loc('[data-tq-switch]').click();
    await page.waitForURL('**/tiquo/register?**');
    assert(!page.url().includes('secret'));
    assert.equal(await loc('[data-tq-switch]').getAttribute('href'), '/tiquo/login?returnTo=event&flow=abc&categoryId=xyz&vibe=Music');
    assert(await loc('[data-tiquo-form=passwordless-signup]').isVisible());
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'registration overflow');
    await verify('new@example.test');
    await save.waitFor();
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'completion overflow');
    await loc('#tq-first').fill('Kai');
    await loc('#tq-last').fill(' Taylor ');
    await save.click();
    await page.waitForURL(origin + '/tiquo/event?flow=abc&categoryId=xyz&vibe=Music');
    assert.deepEqual(await lastPatch(), {firstName:'Kai',lastName:'Taylor'});
    await page.evaluate(() => window.setSession(null));
    await goto('/tiquo/register?returnTo=profile');
    await verify('demo@example.test');
    await page.waitForURL('**/tiquo/profile');
    assert.deepEqual(await lastPatch(), {firstName:'Kai',lastName:'Taylor'});
    await page.evaluate(() => window.setSession(null));
    await goto('/tiquo/register?returnTo=profile');
    await page.evaluate(() => window.setSession({user:{id:'pending'}, customer:{id:'x',lastName:'Existing'}}));
    assert(await loc('#tq-last').isHidden());
    await loc('#tq-first').fill('Draft');
    await page.evaluate(() => window.setSession({user:{id:'other'}, customer:null}));
    assert.equal(await loc('#tq-first').inputValue(), '');
    assert(await loc('#tq-last').isVisible());
    await loc('[data-tq-completion] [data-tiquo-logout]').click();
    await page.waitForURL(origin + '/tiquo/login');
    await page.evaluate(() => window.setSession(null));
    await goto('/tiquo/login?native=1&returnTo=https://other.test');
    assert.equal(await loc('.tiquo-section [data-tiquo-logout]').getAttribute('data-tiquo-logout-redirect'),'/tiquo/login');
    await send();
    await loc('[name=token]').fill('123456');
    await loc('input[type=submit]').click();
    await page.waitForURL(origin + '/tiquo/services');
    await goto('/tiquo/login?returnTo=event&flow=incomplete');
    await page.waitForURL(origin + '/tiquo/services');
    await goto('/tiquo/login');
    await page.waitForURL(origin + '/tiquo/services');
    const asCustomer = id => page.evaluate(id => window.setSession(id ? {customer:{id,firstName:id}} : null),id);
    const panel = key => loc('[data-tq-panel="' + key + '"]');
    const visit = async slug => {
      await loc('.tqm-nav a[href="/tiquo/' + slug + '"]').click();
      await page.waitForURL('**/tiquo/' + slug);
      assert.equal(await loc('.tqm-nav [aria-current]').getAttribute('href'), '/tiquo/' + slug);
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'overflow ' + slug);
    };
    await loc('[data-view-event]').waitFor();
    assert.equal(await loc('[data-tq-welcome]').textContent(), 'Welcome, Demo');
    assert.equal(await panel('upcoming').locator('article').count(), 2);
    assert.match(await loc('[data-view-event]').getAttribute('href'), /event.*categoryId=dinner/);
    assert(await loc('[data-examples]').isChecked());
    assert(await loc('[data-filter=interest]').isVisible());
    await loc('[data-filter=interest] input[value="Food and Drink"]').check();
    await loc('[data-filter=type] input[value="Experiences"]').check();
    await loc('[data-apply]').click();
    const eventUrl = new URL(await loc('[data-view-event]').getAttribute('href'));
    assert.equal(eventUrl.searchParams.get('tq-interest'), 'Food and Drink');
    assert.equal(eventUrl.searchParams.get('tq-type'), 'Experiences');
    await loc('[data-examples]').uncheck();
    assert(await loc('[data-filter=interest]').isHidden());
    assert(await loc('[data-filter=type]').isHidden());
    assert(await loc('[data-filter=destination]').isVisible());
    assert.equal(new URL(page.url()).searchParams.get('tqSamples'), '0');
    assert.equal(new URL(await loc('[data-view-event]').getAttribute('href')).searchParams.get('tqSamples'), '0');
    await loc('[data-examples]').check();
    assert.equal(await loc('.tql-card-actions button').count(), 0);
    await asCustomer('empty');
    const preview = loc('[data-tq-preview]');
    assert(await preview.getByRole('heading', {name:'Your upcoming bookings'}).isVisible());
    assert(await preview.getByRole('link', {name:'View all bookings'}).isVisible());
    assert.equal(await panel('upcoming').innerText(), 'No upcoming bookings.');
    await asCustomer(null);
    assert(await preview.isHidden());
    await asCustomer('empty');
    await goto('/tiquo/membership');
    assert.match(await panel('membership').innerText(), /no active membership/);
    for (const width of [320,390,768,820,1280,320]) {
      await page.setViewportSize({width, height:780});
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth), 'account overflow ' + width);
    }
    await asCustomer('waiting');
    await asCustomer('member');
    await page.evaluate(() => window.finish({memberships:[{name:'Wrong customer',status:'active'}]}));
    assert.match(await panel('membership').innerText(), /One London.*5 Jan 2026/is);
    assert.doesNotMatch(await panel('membership').innerText(), /wrong customer|old plan/i);
    await visit('bookings');
    assert.match(await panel('upcoming').innerText(), /Supper.*18:00.*Hotel stay.*Test hotel.*Contact the venue/is);
    assert.match(await panel('past').innerText(), /No past bookings/);
    await panel('orders').getByText('Try again').click();
    assert.match(await panel('orders').innerText(), /£12.50/);
    await panel('orders').getByText('Show more').click();
    assert.equal(await panel('orders').locator('article').count(), 2);
    await page.setViewportSize({width:1280,height:800});
    await visit('policies');
    await panel('policies').locator('summary').click();
    assert.match(await panel('policies').innerText(), /Text <b>only<\/b>/);
    await visit('payment');
    await asCustomer('member');
    assert.equal(await panel('payment').locator('iframe[title]').count(), 1);
    await asCustomer(null);
    assert.equal(await panel('payment').locator('iframe').count(), 0);
    assert(await loc('.tqm-nav').isHidden());
    await loc('.ap-link').click();
    await page.waitForURL('**/tiquo/login?returnTo=payment');
    await asCustomer('member');
    await page.waitForURL('**/tiquo/payment');
    assert.deepEqual(errors, []);
    console.log('PASS demo navigation, login, signup, conditional profile completion, event return, profile, logout, native form, signed-in landing, account pages and session changes');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
