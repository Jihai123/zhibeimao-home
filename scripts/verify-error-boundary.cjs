/** Offline gate for the 2026-12-12 user-facing optimization:
 *  a visible recovery surface for runtime errors (app/error.tsx).
 *
 *  Reads source only. No network, no credentials, no browser. Also protects
 *  every invariant that must never regress: six acquisition entrances, UTM
 *  attribution, ranking / announcement surfaces, canonical + social metadata,
 *  schema honesty, skip link, production analytics isolation, and the four
 *  canonical pages themselves.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

// 1. The boundary exists and is a real Next.js App Router error route.
assert(exists('app/error.tsx'), 'app/error.tsx is missing');
const page = read('app/error.tsx');
assert(page.startsWith("'use client';"), 'error.tsx must be a client component');
assert(/export default function Error\s*\(/.test(page), 'default Error export missing');
assert(page.includes('reset: () => void'), 'typed reset prop missing');
assert(/onClick=\{reset\}/.test(page), 'retry control must actually call reset');
assert(page.includes('<main id="main-content" tabIndex={-1}'),
  'error boundary must keep the same focusable main landmark as canonical pages');
assert(/<h1[^>]*>页面加载遇到问题<\/h1>/.test(page), 'a readable error heading is required');
assert(page.includes('重试加载'), 'visible retry control text missing');
assert(page.includes('aria-label="加载失败时的常用入口"'),
  'recovery navigation needs an explicit landmark label');

// 2. Real recovery destinations: the four canonical, no-query URLs only.
for (const href of ["'/'" , "'/api'", "'/api/docs'", "'/about'"]) {
  assert(page.includes('href: ' + href), 'recovery link missing: ' + href);
}
assert(!/href:\s*['"]https?:\/\//.test(page),
  'error boundary must not introduce a new external link or acquisition surface');
assert(!/\?utm_|#\//.test(page), 'error boundary must not ship a query/hash link');

// 3. No invented structured data, no tracking, no client-side data collection,
//    and no rendering of raw error details (which could leak internals).
assert(!page.includes('StructuredData'), 'error boundary must not import a schema component');
assert(!page.includes('application/ld+json'), 'error boundary must not invent structured data');
assert(!page.includes('@type'), 'error boundary must not emit schema fields');
assert(!/<script\b/.test(page), 'error boundary must not inject scripts');
assert(!page.includes('fetch(') && !page.includes('navigator.'), 'error boundary must not collect data');
assert(!/\{error\.(message|stack|digest)\}/.test(page), 'raw error details must not be rendered');
assert(!page.includes('console.'), 'error boundary must not log anything');

// 4. Existing invariants stay in place (same assertions as the earlier gates,
//    so this additive change cannot silently remove a feature).
const layout = read('app/layout.tsx');
assert.equal((layout.match(/href="#main-content"/g) || []).length, 1, 'skip link must remain unique');
assert(layout.includes('<AttributionCapture />'), 'UTM attribution capture removed');
const attribution = read('components/StoreAttributionLink.tsx');
for (const param of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
  assert(attribution.includes(`'${param}'`), 'UTM attribution field removed: ' + param);
}
const header = read('components/SiteHeader.tsx');
const navItems = header.slice(header.indexOf('const navItems'), header.indexOf('] as const;'));
assert.equal((navItems.match(/href:/g) || []).length, 6, 'six navigation entrances must remain');
assert(header.includes('<nav aria-label="主导航"') && header.includes('<nav aria-label="移动端导航"'),
  'desktop and mobile nav landmarks must remain');
assert(header.includes("aria-current={active ? 'page' : undefined}"), 'nav current-location state removed');
const home = read('app/page.tsx');
assert(home.includes('<NewsSection/>'), 'homepage announcement/news surface removed');
assert(exists('lib/model-ranking.ts'), 'model ranking data source removed');
assert(layout.includes('siteGraphSchema'), 'site graph schema removed');
assert(layout.includes('window.location.hostname !== "www.zhibeimao.com"'),
  'production analytics isolation removed');
assert(exists('app/not-found.tsx'), '404 recovery page must remain');
for (const p of ['app/page.tsx', 'app/api/page.tsx', 'app/api/docs/page.tsx', 'app/about/page.tsx']) {
  const src = read(p);
  assert(src.includes('<main id="main-content" tabIndex={-1}'), `${p}: focusable main removed`);
  assert(/alternates:\s*\{\s*canonical:/.test(src), `${p}: canonical removed`);
  assert(!/["']@type["']\s*:\s*["'](Product|Offer|AggregateRating)["']/.test(src),
    `${p}: fabricated commerce/rating schema fields`);
}

// 5. Gate runs in CI; no credential-like material may be committed.
const workflow = read('.github/workflows/verify-site.yml');
assert(workflow.includes('verify-error-boundary.cjs'), 'error-boundary gate must run in CI');
assert(workflow.includes('verify-not-found.cjs'), 'previous 404 gate must stay in CI');
assert(workflow.includes('verify-nav-current.cjs'), 'previous nav gate must stay in CI');
for (const text of [page, workflow]) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS error-boundary: visible recovery surface on runtime errors; retry + four canonical ' +
  'links, no new external entrances, no invented schema/tracking, no raw error details; six ' +
  'entrances + UTM + ranking/announcement + canonical + skip link + analytics isolation intact; CI wired.');
