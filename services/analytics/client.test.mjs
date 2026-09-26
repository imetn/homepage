import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const script = readFileSync(new URL('./client.txt', import.meta.url), 'utf8');
function browser(url = 'https://yizhe.me/', embedded = false) {
  const events = new Map();
  const add = (name, callback) => events.set(name, [...(events.get(name) || []), callback]);
  const context = { URL, URLSearchParams, location: new URL(url),
    requestAnimationFrame: fn => fn(),
    document: { readyState: 'complete', title: 'Home', referrer: '',
      createElement: () => ({}), head: { appendChild() {} }, addEventListener: add },
    history: {}, addEventListener: add,
  };
  for (const method of ['pushState', 'replaceState']) context.history[method] = (_, __, next) => {
    context.location = new URL(next, context.location);
  };
  context.window = context;
  context.self = context;
  context.top = embedded ? {} : context;
  vm.createContext(context);
  vm.runInContext(script, context);
  return { context, emit: (name, value) => events.get(name)?.forEach(fn => fn(value)),
    views: () => (context.dataLayer || []).filter(x => x[0] === 'event' && x[1] === 'page_view') };
}

test('initial view, Astro event, and duplicate script produce only one page view', () => {
  const b = browser();
  b.emit('astro:page-load');
  vm.runInContext(script, b.context);
  assert.equal(b.views().length, 1);
  assert.equal(b.views()[0][2].content_group, 'homepage');
  assert.equal(b.views()[0][2].page_referrer, '');
});

test('SPA navigation and return visit count once each with previous page referrer', () => {
  const b = browser();
  b.context.document.title = 'Article';
  b.context.history.pushState({}, '', '/zh/blog/202609/example');
  b.emit('astro:page-load');
  assert.equal(b.views().length, 2);
  assert.equal(b.views()[1][2].content_group, 'blog');
  assert.equal(b.views()[1][2].page_title, 'Article');
  assert.equal(b.views()[1][2].page_referrer, 'https://yizhe.me/');
  b.context.history.replaceState({}, '', '/');
  assert.equal(b.views().length, 3);
});

test('URL secrets and hashes are removed while campaign attribution survives', () => {
  const b = browser('https://yizhe.me/blog?code=secret&token=secret&utm_source=newsletter#hello');
  assert.equal(b.views()[0][2].page_location, 'https://yizhe.me/blog?utm_source=newsletter');
});

test('private navigation does not emit a page view', () => {
  const b = browser();
  b.context.history.pushState({}, '', '/resume?code=secret');
  assert.equal(b.views().length, 1);
});

test('AIUsage aliases share a content group while preserving hostname', () => {
  for (const host of ['token.yizhe.me', 'aiusage.yizhe.me']) {
    const b = browser('https://' + host);
    assert.equal(b.views()[0][2].content_group, 'aiusage');
    assert.equal(new URL(b.views()[0][2].page_location).hostname, host);
  }
});

test('mirrored FrameFlow product pages use the products content group', () => {
  for (const path of ['/pinlist', '/phote/zh', '/screenoff/zh']) {
    assert.equal(browser('https://yizhe.me' + path).views()[0][2].content_group, 'products');
  }
  assert.equal(browser('https://yizhe.me/photos').views()[0][2].content_group, 'homepage');
});

test('embedded widgets do not count as independent page visits', () => {
  assert.equal(browser('https://aiusage.yizhe.me/embed', true).views().length, 0);
});
