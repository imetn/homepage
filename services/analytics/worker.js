import clientScript from './client.txt';

const hosts = new Set([
  'yizhe.me', 'www.yizhe.me', 'weather.yizhe.me', 'status.yizhe.me',
  'feishu-lottery.yizhe.me', 'aiusage.yizhe.me', 'token.yizhe.me',
]);
const scriptPath = '/_yizhe/analytics.js';

// FrameFlow 产品页在 yizhe.me 下同路径镜像，地址栏保持 yizhe.me；
// canonical 仍指向 frameflowtech.com。
const productOrigin = 'https://frameflowtech.com';
const productPath = /^\/(?:pinlist|phote|screenoff)(?:\/|$)/;
const legalPath = /^\/(?:zh\/)?(?:privacy|terms|support)$/;

async function fetchProduct(request, url) {
  const upstream = new URL(url.pathname + url.search, productOrigin);
  // 只转发与内容协商、缓存相关的请求头，不带 yizhe.me 的 Cookie。
  const headers = new Headers();
  for (const name of ['accept', 'accept-language', 'user-agent', 'range',
    'if-none-match', 'if-modified-since']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return fetch(upstream, { method: request.method, headers, redirect: 'manual' });
}

async function proxyProduct(request, url) {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const upstream = await fetchProduct(request, url);
  const response = new Response(upstream.body, upstream);
  // 不把 frameflowtech.com 的 HSTS（includeSubDomains）和 Cookie 带到 yizhe.me。
  response.headers.delete('strict-transport-security');
  response.headers.delete('set-cookie');
  const location = response.headers.get('location');
  if (location) {
    const target = new URL(location, productOrigin);
    if (target.origin === productOrigin && productPath.test(target.pathname)) {
      response.headers.set('location', 'https://yizhe.me' + target.pathname + target.search);
    }
  }
  if (!response.headers.get('content-type')?.includes('text/html')) return response;
  // 法务页只在公司站维护，改为绝对地址。
  return new HTMLRewriter().on('a[href]', {
    element(a) {
      const href = a.getAttribute('href');
      if (legalPath.test(href)) a.setAttribute('href', productOrigin + href);
    },
  }).transform(response);
}

// 产品页 CSS 引用公司站根目录 /_astro 下的字体；Pages 对不存在的文件回退为 HTML。
async function fetchAsset(request, url) {
  const response = await fetch(request);
  if (request.method !== 'GET' || (response.status !== 404 &&
      !response.headers.get('content-type')?.includes('text/html'))) return response;
  const fallback = await proxyProduct(request, url);
  return fallback.ok ? fallback : response;
}

function blogDestination(url) {
  const target = new URL(url);
  target.protocol = 'https:';
  target.hostname = 'yizhe.me';
  target.port = '';
  if (!/^\/(?:zh\/)?blog(?:\/|$)/.test(target.pathname)) {
    target.pathname = '/blog' + (target.pathname === '/' ? '' : target.pathname);
  }
  return target.href;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'blog.yizhe.me') {
      return Response.redirect(blogDestination(url), 301);
    }
    ctx.passThroughOnException();
    if (!hosts.has(url.hostname)) return fetch(request);
    if (url.pathname === scriptPath && ['GET', 'HEAD'].includes(request.method)) {
      return new Response(request.method === 'HEAD' ? null : clientScript, {
        headers: { 'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' },
      });
    }
    const isYizhe = url.hostname === 'yizhe.me';
    const response = isYizhe && productPath.test(url.pathname) ? await proxyProduct(request, url)
      : isYizhe && url.pathname.startsWith('/_astro/') ? await fetchAsset(request, url)
      : await fetch(request);
    if (request.method !== 'GET' || response.status !== 200 ||
        !response.headers.get('content-type')?.includes('text/html') ||
        /\/(?:api|admin|dashboard|auth|login|resume)(?:\/|$)/i.test(url.pathname) ||
        response.headers.has('content-security-policy')) return response;
    return new HTMLRewriter().on('head', {
      element(head) {
        head.append(`<script defer src="${scriptPath}" data-yizhe-analytics="G-Y6S9BHFK07"></script>`, { html: true });
      },
    }).transform(response);
  },
};
