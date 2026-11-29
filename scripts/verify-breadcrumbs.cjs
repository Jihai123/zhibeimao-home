/** Offline gate for the visible-breadcrumb improvement.
 *  No network, no credentials, no browser. Protects both the new navigation
 *  and the site invariants that must not regress (six entry points, UTM,
 *  ranking/announcement surfaces, canonical/social metadata, schema honesty). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const sd = read('lib/structured-data.ts');
const component = read('components/Breadcrumbs.tsx');
const pages = {
  'app/api/page.tsx': { schema: 'apiBreadcrumbSchema', items: 'apiBreadcrumbItems', count: 2 },
  'app/api/docs/page.tsx': { schema: 'docsBreadcrumbSchema', items: 'docsBreadcrumbItems', count: 3 },
  'app/about/page.tsx': { schema: 'aboutBreadcrumbSchema', items: 'aboutBreadcrumbItems', count: 2 }
};

// 1. Structured data still uses the single source, and no fabricated fields.
for (const [page, cfg] of Object.entries(pages)) {
  const src = read(page);
  assert(src.includes(cfg.schema), `${page}: BreadcrumbList schema emission removed`);
  assert(src.includes(`<Breadcrumbs items={${cfg.items}} />`), `${page}: visible breadcrumb missing`);
  assert(src.includes("import { Breadcrumbs } from '@/components/Breadcrumbs';"), `${page}: component import missing`);
  assert(src.includes(cfg.items), `${page}: must import the shared items array`);
  assert(/alternates:\s*\{\s*canonical:/.test(src), `${page}: canonical removed`);
  assert(src.includes('openGraph:') && src.includes('twitter:'), `${page}: social metadata removed`);
  assert(src.includes('StructuredData'), `${page}: structured data removed`);
  assert(sd.includes(`export const ${cfg.schema} = breadcrumbSchema(${cfg.items})`),
    `${page}: schema must be built from the exact array rendered visibly`);
}

// 2. The visible trail is deterministic and matches the schema item count.
for (const name of ['apiBreadcrumbItems', 'docsBreadcrumbItems', 'aboutBreadcrumbItems']) {
  const start = sd.indexOf(`export const ${name} = [`);
  assert(start > -1, `missing shared breadcrumb array: ${name}`);
  const block = sd.slice(start, sd.indexOf('];', start));
  const count = (block.match(/name:/g) || []).length;
  const expected = name.startsWith('docs') ? 3 : 2;
  assert.equal(count, expected, `${name}: expected ${expected} crumbs, found ${count}`);
  assert.equal((block.match(/url:/g) || []).length, count, `${name}: every crumb needs a URL`);
  assert(block.includes("name: '首页'"), `${name}: must start at the homepage`);
}
for (const name of ['API 服务', '接入文档', '关于我们']) {
  assert(sd.includes(`name: '${name}'`), `schema label missing: ${name}`);
}

// 3. Accessible, internal-only navigation with a current-page marker.
assert(component.includes("import Link from 'next/link';"), 'breadcrumbs must use internal links');
assert(component.includes('aria-label="面包屑导航"'), 'breadcrumb nav needs an accessible label');
assert(component.includes('aria-current="page"'), 'current page must be marked');
assert(component.includes('<ol'), 'breadcrumbs must be an ordered list');
assert(component.includes('new URL(item.url).pathname'), 'links must be derived from canonical URLs');

// 4. Existing acquisition surface and core product surfaces stay intact.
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
assert(home.includes("import { NewsSection } from '@/components/NewsSection';") &&
  home.includes('<NewsSection/>'), 'homepage announcement/news surface removed');
assert(fs.existsSync(path.join(root, 'lib/model-ranking.ts')), 'model ranking data source removed');
assert(read('components/NewsSection.tsx').includes("fetch('/api/news'"), 'news/announcement API surface removed');
assert(navItems.includes('news.chatgpt5x.com/ai-rankings'), 'ranking entrance removed');
const layout = read('app/layout.tsx');
assert(layout.includes('window.location.hostname !== "www.zhibeimao.com"'), 'production analytics isolation removed');
assert(layout.includes('siteGraphSchema'), 'site graph schema removed');

// 5. No credential-like material may enter the committed source tree.
const changed = [sd, component, ...Object.keys(pages).map(read),
  read('.github/workflows/verify-site.yml'), read('scripts/growth-ops/growthops.py')];
for (const text of changed) {
  assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), 'private key material in source');
  assert(!/(access_token|refresh_token|api_key|secret_key)\s*[:=]\s*['"][A-Za-z0-9_\-]{20,}['"]/.test(text),
    'literal credential value in source');
}

console.log('PASS breadcrumbs: 3 visible trails synced to BreadcrumbList schema; ' +
  '6 entrances, UTM, ranking/news, canonical, analytics isolation intact; no secrets');
