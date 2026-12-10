/** Offline gate for the 2026-12-10 user-facing optimization:
 *  a visible + screen-reader-readable "current location" state in the main nav.
 *
 *  Reads source only. No network, no credentials, no browser. Also protects
 *  the invariants that must never regress: six acquisition entrances, UTM
 *  attribution, ranking / announcement surfaces, canonical + social metadata,
 *  schema honesty, skip link, and analytics isolation.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const header = read('components/SiteHeader.tsx');
const layout = read('app/layout.tsx');

// 1. Client-side pathname reading (server components cannot read the route).
assert(header.startsWith("'use client';"), 'SiteHeader must be a client component to read pathname');
assert(header.includes("import { usePathname } from 'next/navigation'"), 'usePathname import missing');
assert(header.includes('const pathname = usePathname()'), 'pathname must be read at render time');

// 2. Current-route rules: exact home, /api + its sub-pages, never an external URL.
assert(header.includes('function isCurrent('), 'current-route helper missing');
assert(header.includes("if (href === '/') return pathname === '/'"), 'home must match exactly');
assert(header.includes("pathname === '/api' || pathname.startsWith('/api/')"),
  'API docs must keep the API nav item current');
assert(header.includes('if (!pathname) return false'), 'null pathname must not mark anything current');
assert(header.includes('return false;'), 'external entrances must never be current');

// 3. Accessibility + visible state, applied only to internal links.
assert(header.includes("aria-current={active ? 'page' : undefined}"),
  'active internal link needs aria-current="page"');
assert(header.includes('activeClasses'), 'active item needs a visible state');
assert(header.includes('bg-cyan-300/10'), 'visible active highlight missing');
assert.equal((header.match(/aria-current=/g) || []).length, 1,
  'aria-current must be emitted from exactly one place');
const internalBranch = header.slice(header.indexOf('if (href.startsWith'), header.indexOf('return (\n    <a href'));
assert(internalBranch.includes('aria-current='), 'aria-current must live on the internal-link branch');
assert(!header.slice(header.indexOf('return (\n    <a href')).includes('aria-current='),
  'external links must not be marked as the current page');

// 4. Six acquisition entrances stay byte-for-byte in place.
const navItems = header.slice(header.indexOf('const navItems'), header.indexOf('] as const;'));
assert.equal((navItems.match(/href:/g) || []).length, 6, 'six navigation entrances must remain');
for (const url of ['news.chatgpt5x.com/', 'news.chatgpt5x.com/ai-rankings',
  'forum.chatgpt5x.com/', 'www.chatgpt5x.com/#/']) {
  assert(navItems.includes(url), 'navigation entrance removed: ' + url);
}
assert(header.includes('target="_blank" rel="noopener noreferrer"'),
  'external entrance security attributes removed');
assert(header.includes('<nav aria-label="主导航"') && header.includes('<nav aria-label="移动端导航"'),
  'both desktop and mobile nav landmarks must remain');
assert(header.includes('active={isCurrent(item.href, pathname)}'),
  'both navs must receive the same current-route state');

// 5. Existing accessibility + product invariants.
assert.equal((layout.match(/href="#main-content"/g) || []).length, 1, 'skip link must remain unique');
assert(layout.includes('跳转到主要内容'), 'skip link label removed');
assert(layout.includes('<AttributionCapture />'), 'UTM attribution capture removed');
const attribution = read('components/StoreAttributionLink.tsx');
for (const param of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
  assert(attribution.includes(`'${param}'`), 'UTM attribution field removed: ' + param);
}
const home = read('app/page.tsx');
assert(home.includes('<NewsSection/>'), 'homepage announcement/news surface removed');
assert(fs.existsSync(path.join(root, 'lib/model-ranking.ts')), 'model ranking data source removed');
assert(layout.includes('siteGraphSchema'), 'site graph schema removed');
assert(layout.includes('window.location.hostname !== "www.zhibeimao.com"'),
  'production analytics isolation removed');
for (const p of ['app/page.tsx', 'app/api/page.tsx', 'app/api/docs/page.tsx', 'app/about/page.tsx']) {
  const src = read(p);
  assert(src.includes('<main id="main-content" tabIndex={-1}'), `${p}: focusable main removed`);
  assert(/alternates:\s*\{\s*canonical:/.test(src), `${p}: canonical removed`);
  assert(!/["']@type["']\s*:\s*["'](Product|Offer|AggregateRating)["']/.test(src),
    `${p}: no fabricated commerce/rating schema fields`);
}

// 6. Gate must run in CI, and no credential-like material may be committed.
const workflow = read('.github/workflows/verify-site.yml');
assert(workflow.includes('verify-nav-current.cjs'), 'nav-current gate must run in CI');
const changed = [header, layout, workflow];
for (const text of changed) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS nav-current: aria-current + visible active state on internal routes only; ' +
  '6 entrances, UTM, ranking/news, canonical, schema honesty, skip link intact; CI wired; no secrets');
