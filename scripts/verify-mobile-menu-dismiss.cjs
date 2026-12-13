/** Offline gate for the 2026-12-13 user-facing optimization:
 *  the mobile navigation disclosure closes after a link is followed or on Esc.
 *
 *  The header lives in the root layout and is not remounted on client-side
 *  navigation, so a natively-open <details> used to leave the dropdown
 *  covering the page. The fix stays purely additive: native <details>/<summary>
 *  semantics, six acquisition entrances, aria-current, UTM attribution,
 *  ranking / announcement surfaces, canonical + social metadata, schema
 *  honesty, skip link and analytics isolation must all remain intact.
 *
 *  Reads source only. No network, no credentials, no browser.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const header = read('components/SiteHeader.tsx');
const layout = read('app/layout.tsx');

// 1. The fix: a ref to the native disclosure, plus a single close helper.
assert(header.startsWith("'use client';"), 'SiteHeader must remain a client component');
assert(header.includes("import { useRef } from 'react'"), 'useRef import missing');
assert(header.includes('const mobileMenuRef = useRef<HTMLDetailsElement>(null)'),
  'menu ref missing or wrong element type');
assert(header.includes('const closeMobileMenu = () =>'), 'close helper missing');
assert(header.includes('mobileMenuRef.current.open = false'),
  'close helper must not fabricate controlled state; set native open to false');
assert.equal((header.match(/open = false/g) || []).length, 1,
  'close must be emitted from exactly one place');

// 2. Native disclosure semantics stay intact (browser exposes expanded state).
assert(header.includes('<details') && header.includes('<summary'),
  'native details/summary disclosure removed');
assert(header.includes('ref={mobileMenuRef}'), 'details element not wired to the ref');
assert(!/aria-expanded/.test(header),
  'do not override the native summary expanded state with a hand-rolled attribute');
assert(!/useState/.test(header), 'disclosure must not become controlled state');

// 3. Both dismissal paths, only for the mobile disclosure.
assert(/onKeyDown=\{\(event\) => \{[\s\S]*?event\.key === 'Escape'[\s\S]*?closeMobileMenu\(\)/.test(header),
  'Esc key dismissal missing');
assert(header.includes("event.currentTarget.querySelector('summary')?.focus()"),
  'focus must return to the summary after Esc dismissal');
assert(/onClick=\{\(event\) => \{[\s\S]*?\(event\.target as HTMLElement\)\.closest\('a'\)[\s\S]*?closeMobileMenu\(\)/.test(header),
  'link-activation dismissal missing');
assert(header.indexOf('onKeyDown=') < header.indexOf('<summary'),
  'key handler must live on details, not inside the dropdown nav');

// 4. Six acquisition entrances and current-location state stay byte-for-byte.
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
assert(header.includes("aria-current={active ? 'page' : undefined}"),
  'aria-current state removed');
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
assert(workflow.includes('verify-mobile-menu-dismiss.cjs'), 'mobile-menu gate must run in CI');
const changed = [header, layout, workflow, fs.readFileSync(__filename, 'utf8')];
for (const text of changed) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS mobile-menu-dismiss: native disclosure closes on Esc and link activation; ' +
  '6 entrances, aria-current, UTM, ranking/news, canonical, schema honesty, skip link intact; ' +
  'CI wired; no secrets');
