/** Offline gate for the single user-facing optimization of 2026-12-05:
 *  a keyboard/screen-reader "skip to main content" link (WCAG 2.4.1).
 *
 *  No network, no credentials, no browser. Also protects the invariants that
 *  must never regress (six acquisition entrances, UTM attribution, ranking /
 *  announcement surfaces, canonical + social metadata, schema honesty) and
 *  the two reliability repairs shipped in the same change.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// 1. Exactly one skip link, visually hidden until focused, pointing at main.
const layout = read('app/layout.tsx');
const skipLinks = layout.match(/href="#main-content"/g) || [];
assert.equal(skipLinks.length, 1, 'exactly one skip-to-content link must exist');
assert(layout.includes('跳转到主要内容'), 'skip link needs a human-readable label');
assert(layout.includes('sr-only focus:not-sr-only'), 'skip link must stay hidden until focused');
assert(layout.includes('<AttributionCapture />'), 'UTM attribution capture must remain mounted');
const skipPos = layout.indexOf('href="#main-content"');
const capturePos = layout.indexOf('<AttributionCapture />');
assert(skipPos < capturePos, 'skip link must be the first focusable element in <body>');

// 2. Every canonical page exposes a focusable main landmark target.
const pages = ['app/page.tsx', 'app/api/page.tsx', 'app/api/docs/page.tsx', 'app/about/page.tsx'];
for (const p of pages) {
  const src = read(p);
  assert(src.includes('<main id="main-content" tabIndex={-1}'),
    `${p}: main content must be a focusable skip-link target`);
  assert.equal((src.match(/id="main-content"/g) || []).length, 1,
    `${p}: main-content id must be unique`);
}

// 3. Core product / acquisition surfaces must be untouched.
const header = read('components/SiteHeader.tsx');
const navItems = header.slice(header.indexOf('const navItems'), header.indexOf('] as const;'));
assert.equal((navItems.match(/href:/g) || []).length, 6, 'six navigation entrances must remain');
for (const url of ['news.chatgpt5x.com/', 'news.chatgpt5x.com/ai-rankings',
  'forum.chatgpt5x.com/', 'www.chatgpt5x.com/#/']) {
  assert(navItems.includes(url), 'navigation entrance removed: ' + url);
}
const attribution = read('components/StoreAttributionLink.tsx');
for (const param of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
  assert(attribution.includes(`'${param}'`), 'UTM attribution field removed: ' + param);
}
const home = read('app/page.tsx');
assert(home.includes('<NewsSection/>'), 'homepage announcement/news surface removed');
assert(fs.existsSync(path.join(root, 'lib/model-ranking.ts')), 'model ranking data source removed');
assert(read('components/NewsSection.tsx').includes("fetch('/api/news'"), 'news API surface removed');
assert(layout.includes('siteGraphSchema'), 'site graph schema removed');
assert(layout.includes('window.location.hostname !== "www.zhibeimao.com"'),
  'production analytics isolation removed');
for (const p of pages) {
  const src = read(p);
  assert(/alternates:\s*\{\s*canonical:/.test(src), `${p}: canonical removed`);
  assert(src.includes('openGraph:') && src.includes('twitter:'), `${p}: social metadata removed`);
  assert(!/["']@type["']\s*:\s*["'](Product|Offer|AggregateRating)["']/.test(src),
    `${p}: no fabricated commerce/rating schema fields`);
}

// 4. Reliability repairs must stay in place (real HTTPS observations on Windows).
const audit = read('scripts/growth-seo-audit.py');
const growthops = read('scripts/growth-ops/growthops.py');
const perms = read('scripts/growth-ops/verify_permissions.py');
for (const [name, src] of [['audit', audit], ['growthops', growthops], ['permissions', perms]]) {
  assert(src.includes('TLS_FLAGS') || src.includes('_tls_flags'),
    `${name}: conditional Schannel TLS override removed`);
  assert(src.includes('"Schannel" in v'), `${name}: TLS override must be Schannel-only`);
  assert(src.includes('errors="replace"'), `${name}: non-UTF-8 curl output guard removed`);
}
assert(audit.includes('(r.stderr or "")'), 'audit: NoneType stderr guard removed');
assert(read('.github/workflows/verify-site.yml').includes('verify-skip-link.cjs'),
  'skip-link gate must run in CI');

// 5. No credential-like material may enter the committed source tree.
const changed = [layout, ...pages.map(read), audit, growthops, perms,
  read('.github/workflows/verify-site.yml')];
for (const text of changed) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS skip-link: 4 canonical pages expose a focusable main target; ' +
  '6 entrances, UTM, ranking/news, canonical, schema honesty and TLS repairs intact; no secrets');
