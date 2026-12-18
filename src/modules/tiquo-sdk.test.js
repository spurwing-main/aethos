import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { withTiquo } from './tiquo-sdk.js';
import { initTiquoProfile } from './tiquo-profile.js';

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<section data-aethos-profile data-portal-slug=""><div data-tiquo-show="logged-in" hidden><p data-ap-status></p></div></section>';
});
afterEach(() => {
  vi.useRealTimers();
  delete window.Tiquo;
  document.body.replaceChildren();
});

it('shows a timeout outside authenticated content and ignores a stale ready callback', () => {
  let ready;
  const mount = vi.fn();
  const root = document.querySelector('section');
  window.Tiquo = { ready(cb) { ready = cb; }, onAuthStateChange() {} };
  withTiquo(root, '[data-ap-status]', mount);
  vi.advanceTimersByTime(8000);
  expect(root.querySelector(':scope > [role=status]').textContent).toMatch(/Refresh/);
  expect(root.querySelector('[data-tiquo-show]').hidden).toBe(true);
  ready();
  expect(mount).not.toHaveBeenCalled();
});

it('leaves a partial embed unmounted without subscribing', () => {
  const subscribe = vi.fn();
  window.Tiquo = { ready(cb) { cb(); }, onAuthStateChange: subscribe };
  initTiquoProfile();
  expect(subscribe).not.toHaveBeenCalled();
  expect(document.querySelector('[data-ap-mounted]')).toBeNull();
});

it('shares one pending connection per root and stops polling if the SDK never arrives', () => {
  initTiquoProfile();
  initTiquoProfile();
  vi.advanceTimersByTime(10000);
  expect(document.querySelectorAll('[role=status]')).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
});
