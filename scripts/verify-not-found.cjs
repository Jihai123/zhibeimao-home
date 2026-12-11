/** Offline gate for the 2026-12-11 user-facing optimization:
 *  a visible recovery page for stale / mistyped / externally broken links.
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

// 1. The recovery page exists and is a real Next.js App Router not-found route.
assert(exists('app/not-found.tsx'), 'app/not-found.tsx is missing');
const page = read('app/not-found.tsx');
assert(/export default function NotFound\s*\(/.test(page), 'default NotFound export missing');
assert(page.includes('<main id="main-content" tabIndex={-1}'),
  '404 page must keep the same focusable main landmark as canonical pages');
assert(/<h1[^>]*>[^<]*没有对应的页面/.test(page), 'a readable 404 heading is required');
assert(page.includes('aria-label="页面未找到时的常用入口"'),
  'recovery navigation needs an explicit landmark label');

// 2. Real recovery destinations: the four canonical, no-query URLs only.
for (const href of ["'/'" , "'/api'", "'/api/docs'", "'/about'"]) {
  assert(page.includes('href: ' + href), 'recovery link missing: ' + href);
}
assert(!/href:\s*['"]https?:\/\//.test(page),
  '404 must not introduce a new external link or acquisition surface');
assert(!/\?utm_|#\//.test(page.replace(/<code[^>]*>.*?<\/code>/gs, '')),
  '404 must not ship a query/hash link');

// 3. No invented structured data, no tracking, no client-side data collection.
//    The root layout's site graph (Organization + WebSite) is inherited by
//    every route; this page must not add any schema of its own.
assert(!page.includes('StructuredData'), '404 must not import a schema component');
assert(!page.includes('application/ld+json'), '404 must not invent structured data');
assert(!page.includes('@type'), '404 must not emit schema fields');
assert(!page.includes("'use client'"), '404 must stay a server component');
assert(!/<script\b/.test(page), '404 must not inject scripts');
assert(!page.includes('fetch(') && !page.includes('navigator.'), '404 must not collect data');

// 4. Existing invariants stay byte-for-byte in place (same assertions as the
//    earlier gates, so this additive change cannot silently remove a feature).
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
for (const p of ['app/page.tsx', 'app/api/page.tsx', 'app/api/docs/page.tsx', 'app/about/page.tsx']) {
  const src = read(p);
  assert(src.includes('<main id="main-content" tabIndex={-1}'), `${p}: focusable main removed`);
  assert(/alternates:\s*\{\s*canonical:/.test(src), `${p}: canonical removed`);
  assert(!/["']@type["']\s*:\s*["'](Product|Offer|AggregateRating)["']/.test(src),
    `${p}: fabricated commerce/rating schema fields`);
}

// 5. Gate runs in CI; no credential-like material may be committed.
const workflow = read('.github/workflows/verify-site.yml');
assert(workflow.includes('verify-not-found.cjs'), '404 gate must run in CI');
assert(workflow.includes('verify-nav-current.cjs'), 'previous gate must stay in CI');
for (const text of [page, workflow]) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS not-found: visible recovery page on 404; four canonical links, no new external ' +
  'entrances, no invented schema/tracking; six entrances + UTM + ranking/announcement + ' +
  'canonical + skip link + analytics isolation intact; CI wired.');
