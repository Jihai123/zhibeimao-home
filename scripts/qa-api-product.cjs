const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { parseModelPricing } = require('../lib/model-catalog-pricing.ts');
const snapshot = require('../data/model-catalog.json');

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:3000';
const output = path.join(process.cwd(), 'qa-artifacts');
const analyticsHosts = [
  ['www.zhibeimao.com', true],
  ['zhibeimao.com', false],
  ['localhost', false],
  ['127.0.0.1', false],
  ['zhibeimao-home-git-analytics-preview.vercel.app', false],
  ['helpwork.zhibeimao.com', false],
  ['www.zhibeimao.com.example.test', false]
];

async function visit(page, pathname, label) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const response = await page.goto(base + pathname, { waitUntil: 'domcontentloaded', timeout: 30000 });
  assert(response, label + ': missing HTTP response');
  assert.equal(response.status(), 200, label + ': unexpected HTTP status');
  await page.locator('main').waitFor({ state: 'visible' });

  const widths = await page.evaluate(() => ({
    inner: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  if (widths.document > widths.inner + 2 || widths.body > widths.inner + 2) {
    const offenders = await page.evaluate(() => Array.from(document.querySelectorAll('body *'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: String(element.className).slice(0, 115),
          text: (element.textContent || '').trim().slice(0, 55),
          left: Math.round(rect.left),
          right: Math.round(rect.right)
        };
      })
      .filter((item) => item.right > window.innerWidth + 2 && item.left >= -2)
      .sort((a, b) => b.right - a.right)
      .slice(0, 12));
    console.error('OVERFLOW DETAILS', label, JSON.stringify(offenders));
  }
  assert(widths.document <= widths.inner + 2, label + ': horizontal document overflow ' + JSON.stringify(widths));
  assert(widths.body <= widths.inner + 2, label + ': horizontal body overflow ' + JSON.stringify(widths));
  assert.deepEqual(errors, [], label + ': uncaught page exceptions');
  console.log('PASS', label, widths);
}

async function verifyBaiduAnalytics(browser) {
  const scriptUrl = 'https://hm.baidu.com/hm.js?8dbf8b58ca53a47a0654705d5db34f60';

  for (const [hostname, enabled] of analyticsHosts) {
    const origin = new URL(base);
    origin.hostname = hostname;
    if (hostname.endsWith('.vercel.app')) origin.protocol = 'https:';
    const page = await browser.newPage();
    try {
      // Serve the isolated build under the requested hostname, including HTTPS-only Vercel hosts.
      await page.route(origin.origin + '/**', async (route) => {
        const request = route.request();
        if (!['document', 'script'].includes(request.resourceType())) {
          await route.abort();
          return;
        }
        const url = new URL(request.url());
        const response = await page.request.get(new URL(url.pathname + url.search, base).href);
        await route.fulfill({ response });
      });

      // Observe the browser request without contacting Baidu or recording test PVs.
      const requests = [];
      await page.route('https://hm.baidu.com/**', async (route) => {
        requests.push(route.request().url());
        await route.fulfill({ contentType: 'application/javascript', body: '' });
      });

      const [response] = await Promise.all([
        page.goto(new URL('/about', origin).href, { waitUntil: 'load' }),
        enabled ? page.waitForResponse(scriptUrl, { timeout: 10000 }) : null
      ]);
      assert.equal(response?.status(), 200, hostname + ': expected the app page');
      await page.locator('#baidu-tongji').waitFor({ state: 'attached' });
      const initialized = await page.evaluate(() => Array.isArray(window._hmt));
      assert.equal(initialized, enabled, hostname + ': unexpected Baidu initialization');
      assert.deepEqual(requests, enabled ? [scriptUrl] : [], hostname + ': unexpected Baidu requests');
      console.log('PASS Baidu Analytics', hostname, requests.length);
    } finally {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.close();
    }
  }
}

async function run() {
  fs.mkdirSync(output, { recursive: true });

  // Validate SEO discovery endpoints against the same Next production preview
  // used for the rest of the browser regression.
  const robotsResponse = await fetch(base + '/robots.txt');
  assert.equal(robotsResponse.status, 200, 'SEO robots.txt must return HTTP 200');
  const robotsBody = await robotsResponse.text();
  assert.match(robotsBody, /Sitemap:\s*https:\/\/www\.zhibeimao\.com\/sitemap\.xml/, 'robots.txt must advertise the canonical sitemap');

  const sitemapResponse = await fetch(base + '/sitemap.xml');
  assert.equal(sitemapResponse.status, 200, 'SEO sitemap.xml must return HTTP 200');
  const sitemapBody = await sitemapResponse.text();
  for (const pagePath of ['/', '/api', '/api/docs', '/about']) {
    assert(sitemapBody.includes('<loc>https://www.zhibeimao.com' + pagePath + '</loc>'),
      'sitemap.xml is missing canonical URL: ' + pagePath);
  }
  console.log('PASS: SEO discovery endpoints and four canonical sitemap URLs');
  const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' }), headless: true, args: ['--no-sandbox'] });
  try {
    await verifyBaiduAnalytics(browser);
    for (const width of [320, 375, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: width === 375 ? 812 : 844 }, deviceScaleFactor: 1 });
      const isMobile = width < 768;

      await visit(page, '/', 'home-' + width);
      // The homepage deliberately separates "AI 直通" (web tools) from the
      // "统一 API 接入" product section. Preserve that separation in QA.
      const homeDirect = page.locator('section[aria-label="指北猫AI直通"]');
      const homeApi = page.locator('section[aria-label="统一 API 接入"]');
      assert(await homeDirect.isVisible(), 'homepage direct-use section should be visible');
      assert(await homeApi.isVisible(), 'homepage separate API section should be visible');
      assert.equal(await page.locator('section[aria-label="AI API 开放平台推荐"]').count(), 0, 'duplicate API banner must be absent');
      assert.equal(await homeDirect.count(), 1, 'only one online-tools section is expected');
      assert.equal(await homeApi.count(), 1, 'only one API section is expected');
      assert(await homeDirect.getByRole('heading', { name: '指北猫 AI 直通' }).isVisible());
      assert(await homeApi.getByRole('heading', { name: '指北猫 API' }).isVisible());
      assert.equal(await homeDirect.locator('a[href^="https://online.chatgpt5x.com/"]').count(), 1, 'direct-use panel purchase link missing');
      assert.equal(await homeDirect.locator('a[href="https://api.zhibeimao.com/balance"]').count(), 1, 'direct-use panel balance link missing');
      assert.equal(await homeApi.locator('a[href="/api"]').count(), 1, 'API section product link missing');
      assert.equal(await homeApi.locator('a[href="/api/docs"]').count(), 1, 'API section developer docs link missing');
      assert.equal(await homeDirect.locator('a[href="https://librechat.chatgpt5x.com/"]').count(), 1, 'homepage LibreChat link missing');
      assert.equal(await homeDirect.locator('a[href="https://art.chatgpt5x.com/"]').count(), 1, 'homepage ArtChat link missing');
      assert.equal(await homeDirect.locator('a[href="https://aiview.chatgpt5x.com/"]').count(), 1, 'homepage AIView link missing');
      if (isMobile) {
        const mobileNav = page.getByRole('navigation', { name: '移动端导航' });
        assert.equal(await mobileNav.isVisible(), false, 'mobile nav should start collapsed');
        await page.locator('summary').getByText('菜单').click();
        assert.equal(await mobileNav.isVisible(), true, 'mobile nav should open');
        await mobileNav.getByRole('link', { name: 'API 服务' }).click();
        await page.waitForURL('**/api');
      } else {
        await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: 'API 服务' }).click();
        await page.waitForURL('**/api');
      }

      await visit(page, '/api', 'api-' + width);
      const heroCalculator = page.locator('main > section').first()
        .getByRole('link', { name: '免费估算成本 · 无需 Key' });
      assert(await heroCalculator.isVisible());
      assert.equal(await heroCalculator.getAttribute('href'), '/api/calculator');
      if (width === 375) {
        const box = await heroCalculator.boundingBox();
        assert(box.y >= 0 && box.y < 700 && box.y + box.height <= page.viewportSize().height);
        assert(box.x >= 0 && box.x + box.width <= width);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      const publicCopy = await page.locator('main').innerText();
      for (const forbidden of [
        'HTTP 200 已实测', '已完成的实际验证', '反代', '临时域名',
        '待逐项验证', '上游扣费', '较新版本优先', '117 个型号',
        'API ID（含不同线路）', '分档计费', '复杂计费'
      ]) {
        assert.equal(publicCopy.includes(forbidden), false, 'customer-facing copy contains internal or unclear language: ' + forbidden);
      }

      const sectionOrder = await page.locator('main').evaluate((main) =>
        Array.from(main.querySelectorAll('#pricing, #models')).map((section) => section.id)
      );
      assert.deepEqual(sectionOrder, ['pricing', 'models'], 'credit offers should appear before model prices');

      const overview = page.locator('aside[aria-label="API 接入概览"]');
      const modelNav = overview.getByRole('link', { name: '跳转到模型列表和价格' });
      const quickCallNav = overview.getByRole('link', { name: '打开快速调用示例' });
      assert.equal(await modelNav.getAttribute('href'), '#models', 'model overview card should link to model catalog');
      assert.equal(await quickCallNav.getAttribute('href'), '/api/docs#first-call', 'quick call overview card should link to code examples');

      const featured = page.locator('#featured-pricing');
      const cards = await featured.locator('li').allInnerTexts();
      assert.deepEqual(cards.map(text => text.replace(/\s/g, '')), [
        '¥10买$3约¥3.33/$1', '¥16买$5约¥3.20/$1', '¥30买$10约¥3.00/$1', '¥55买$20约¥2.75/$1'
      ]);
      assert(await featured.getByText('公开参考价，实时售价与库存以商城页面为准').isVisible());
      assert.equal(await featured.locator('a[href^="https://online.chatgpt5x.com/"]').count(), 1);
      const { presets, ratesFor } = require('../lib/api-cost-estimator.ts');
      const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 8 });
      for (const [id, name] of presets) {
        const expected = [];
        for (const prefix of ['', 'standard/', 'basic/']) {
          const row = snapshot.models.find(item => item.name === prefix + id);
          if (!row) continue;
          const rates = ratesFor({ id: row.name, pricing: parseModelPricing(row) }, row.billingExpr);
          if (rates.status !== 'ok') continue;
          expected.push([prefix.slice(0, -1) || '默认', ...[rates.input, rates.output,
            rates.input + rates.output / 5].map(value => number.format(value))]);
        }
        const table = featured.locator('table').filter({ hasText: name });
        assert.equal(await table.count(), expected.length ? 1 : 0);
        const actual = await table.locator('tbody tr').evaluateAll(rows =>
          rows.map(row => Array.from(row.cells, cell => cell.textContent)));
        assert.deepEqual(actual, expected, name);
      }

      const pricing = page.locator('#pricing');
      assert(await pricing.getByRole('heading', { name: '美元 API 额度，人民币优惠购买' }).isVisible(), 'credit pricing must remain visible');
      assert(await pricing.getByText('支持支付宝扫码 · 即买即发').isVisible(), 'payment and delivery notice must be visible');
      const catalog = page.locator('#models');
      assert(await catalog.getByRole('heading', { name: '模型目录与调用价格' }).isVisible(), 'model pricing catalog must exist');
      assert(await catalog.getByText(/价格单位说明/).isVisible(), 'model price unit explanation must be visible');
      assert(await catalog.getByText(/不是人民币价格/).first().isVisible(), 'quota unit must not be confused with RMB prices');
      assert(await catalog.getByText(/每百万 Token/).first().isVisible(), 'token price unit must be clear');
      assert(await catalog.getByRole('searchbox', { name: '搜索模型' }).isVisible(), 'model search must exist');

      const modelRows = catalog.locator('.divide-y > article');
      assert.equal(await modelRows.count(), 10, 'the first view should show exactly ten models');
      assert(await pricing.getByText(/同一模型，不同线路/).isVisible(), 'the purchase section must explain route-cost differences');
      assert(await pricing.getByRole('link', { name: /看各线路实际费用/ }).isVisible(), 'pricing explanation must link to comparison');
      assert.equal(await catalog.locator('article h3').count(), 0, 'duplicated featured model cards should be removed');

      const firstGroup = modelRows.first();
      await firstGroup.locator('summary').click();
      assert.equal(await firstGroup.locator('details[open]').count(), 1, 'model details should expand');
      assert(await firstGroup.getByText(/⚡表示模型调用时消耗的额度单位/).count() > 0, 'expanded pricing unit explanation missing');
      assert.equal((await firstGroup.innerText()).includes('标准上下文上下文'), false, 'tier label and context condition must not be duplicated');

      const search = catalog.getByRole('searchbox', { name: '搜索模型' });
      const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 4 });
      const canonicalId = (name) => name.replace(/^(basic|standard|codex|openclaw)\//i, '');
      const models = snapshot.models.map((model) => ({ ...model, pricing: parseModelPricing(model) }));
      const countGroups = (rows) => new Set(rows.map((model) => canonicalId(model.name))).size;

      const searchCases = [
        ['GPT-6.3 Astra', ['gpt-6.3-astra']],
        ['GPT-6.2 Astra', ['gpt-6.2-astra']],
        ['Claude Fable 5.2', ['claude-fable-5-2']],
        ['Gemini 4 Neon', ['gemini-4-neon']],
        ['DeepSeek V4.1', [...new Set(models.map(({ name }) => canonicalId(name))
          .filter((name) => /^deepseek-v4[.-]1(?:-|$)/i.test(name)))]],
        ['  GPT-6.3   ASTRA  ', ['gpt-6.3-astra']],
        ['GPT 6 3 ASTRA', ['gpt-6.3-astra']],
        ['gpt_6_3_astra', ['gpt-6.3-astra']],
        ['fable-5-2', ['claude-fable-5-2']],
        ['Claude Fable 5.20', []],
        ['missing-route/Gemini 4 Neon', []]
      ];
      for (const [query, expected] of searchCases) {
        if (query === 'DeepSeek V4.1') assert(expected.length > 0, 'expected DeepSeek V4.1 variants in the catalog');
        await search.fill(query);
        const actual = await modelRows.locator(':scope > div code').allTextContents();
        assert.deepEqual(actual.map(canonicalId).sort(), [...expected].sort(), 'model groups for ' + query);
      }

      const routeGroups = new Map();
      for (const { name } of models) {
        const key = canonicalId(name);
        if (!routeGroups.has(key)) routeGroups.set(key, []);
        routeGroups.get(key).push(name);
      }
      const priority = (id) => {
        if (/^basic\//i.test(id)) return 0;
        if (/^standard\//i.test(id)) return 1;
        return id === canonicalId(id) ? 2 : 3;
      };
      const samples = new Map();
      function addSample(key, preferredId) {
        const ids = routeGroups.get(key);
        assert(ids?.length, 'missing catalog sample ' + key);
        assert.equal(new Set(ids).size, ids.length, 'duplicate catalog route for ' + key);
        const expected = [...ids].sort((a, b) => priority(a) - priority(b));
        samples.set(ids.includes(preferredId) ? preferredId : expected[0], expected);
      }
      addSample('gpt-6.3-astra', 'basic/gpt-6.3-astra');
      addSample('gemini-4-neon', 'standard/gemini-4-neon');
      for (const size of [2, 3]) {
        if ([...samples.values()].some((ids) => ids.length === size)) continue;
        const sample = [...routeGroups].find(([, ids]) => ids.length === size);
        assert(sample, 'missing ' + size + '-route catalog sample');
        addSample(sample[0]);
      }
      for (const [id, expected] of samples) {
        await search.fill(id);
        assert.equal(await modelRows.count(), 1, 'full route ID must find one group for ' + id);
        const details = modelRows.locator('details');
        await details.locator('summary').click();
        const routes = await details.locator('code').allTextContents();
        assert.equal(new Set(routes).size, routes.length, 'duplicate rendered route for ' + id);
        assert.deepEqual(routes, expected, 'ordered route IDs for ' + id);
        assert(await details.locator('code').getByText(id, { exact: true }).isVisible(), 'show unchanged route ID ' + id);
      }
      for (const query of ['   ', '']) {
        await search.fill(query);
        assert.equal(await modelRows.count(), 10, 'blank search should restore ten model groups');
      }
      console.log('PASS model search', width, '5 display names, separator variants, exact route IDs and reset');

      async function searchFor(id) {
        await search.fill(id);
        const row = modelRows.filter({ has: page.locator('code').getByText(id, { exact: true }) });
        await row.waitFor({ state: 'visible' });
        assert.equal(await row.count(), 1, 'search should find exactly one model group for ' + id);
        return row;
      }

      const standard = models.find(({ name }) =>
        name.startsWith('standard/') && models.some((model) => model.name === 'basic/' + canonicalId(name))
      );
      assert(standard, 'missing standard/basic comparison sample');
      {
        const group = await searchFor(standard.name);
        assert.equal(await group.locator('code').first().innerText(), standard.name, 'prefer the standard route in the summary');
        await group.locator('summary').click();
        assert(await group.getByText(/偶尔可能出现响应波动/).isVisible(), 'show the Basic note in the expanded comparison');
        for (const { name } of models.filter((model) => canonicalId(model.name) === canonicalId(standard.name))) {
          assert(await group.locator('code').getByText(name, { exact: true }).last().isVisible(), 'show route ID ' + name);
        }
      }

      const unprefixed = models.filter(({ name }) => !name.includes('/') &&
        !models.some((model) => model.name === 'standard/' + name || model.name === 'basic/' + name));
      const priceSamples = [
        unprefixed.find(({ pricing }) => pricing.kind === 'token' && pricing.input !== undefined && pricing.output !== undefined),
        unprefixed.find(({ pricing }) => pricing.kind === 'tiered' && pricing.tiers.length > 1),
        unprefixed.find(({ pricing }) => pricing.kind === 'tiered' && pricing.tiers.some(({ terms }) => terms.seconds !== undefined)),
        unprefixed.find(({ billingExpr, pricing }) => billingExpr && pricing.kind === 'request')
          ?? unprefixed.find(({ pricing }) => pricing.kind === 'request' && pricing.perRequest !== undefined)
      ].filter(Boolean);

      for (const { name, pricing } of priceSamples) {
        const row = await searchFor(name);
        const summary = await row.locator(':scope > div').first().innerText();
        if (pricing.kind === 'request') {
          assert(summary.includes('⚡' + format.format(pricing.perRequest) + ' / 次'), name + ' should show the per-request price');
          continue;
        }
        const tiers = pricing.kind === 'tiered' ? pricing.tiers : [{ terms: pricing }];
        for (const { condition, terms } of tiers) {
          if (condition) assert(summary.includes(condition), name + ' should show the price band');
          if (terms.seconds !== undefined) {
            assert(summary.includes('⚡' + format.format(terms.seconds) + ' / 秒'), name + ' should show the per-second price');
          } else {
            if (terms.input !== undefined) assert(summary.includes('输入 ⚡' + format.format(terms.input)), name + ' should show the input price');
            if (terms.output !== undefined) assert(summary.includes('输出 ⚡' + format.format(terms.output)), name + ' should show the output price');
          }
        }
        assert(!summary.includes('分档计费'), name + ' should show concrete prices');
      }

      if (snapshot.syncedAt) {
        assert.equal(await catalog.locator('time').getAttribute('datetime'), snapshot.syncedAt);
      }
      await search.fill('');
      await catalog.getByRole('button', { name: 'Claude', exact: true }).click();
      assert.equal(await catalog.getByRole('button', { name: 'Claude', exact: true }).getAttribute('aria-pressed'), 'true');
      assert.equal(await modelRows.count(), Math.min(10, countGroups(models.filter(({ name }) => /claude/i.test(canonicalId(name))))));
      await catalog.getByRole('button', { name: '全部', exact: true }).click();
      await catalog.getByRole('button', { name: '显示更多模型' }).click();
      assert.equal(await modelRows.count(), Math.min(20, countGroups(models)), 'show up to twenty models after expanding');

      assert(await page.getByRole('heading', { name: /一个 Key/ }).isVisible());
      assert.equal(await page.locator('#direct-use').count(), 0, 'API product page must not repeat the online-tools section');
      for (const site of ['librechat.chatgpt5x.com', 'art.chatgpt5x.com', 'aiview.chatgpt5x.com']) {
        assert.equal((await page.locator('main').innerText()).includes(site), false, 'API product content must remain API-only: ' + site);
      }
      assert.equal(await page.getByRole('link', { name: /查看接入文档/ }).count() >= 1, true, 'API docs CTA missing');
      assert.equal(await page.locator('code').filter({ hasText: 'https://api.zhibeimao.com/v1' }).count() >= 1, true, 'API Base URL missing');
      assert.equal(await pricing.locator('a[aria-label*="美元额度，人民币"]').count(), 3, 'expect three credit offers');
      for (const [amount, price, fold, percent] of [['3', '10', '5.0', '50'], ['10', '30', '4.5', '55'], ['20', '55', '4.1', '59']]) {
        const offer = pricing.locator('a[aria-label^="' + amount + ' 美元额度，人民币"]');
        assert.equal(await offer.count(), 1, 'missing credit offer for amount ' + amount);
        const label = await offer.getAttribute('aria-label');
        assert(label.includes('人民币 ' + price + ' 元'), 'wrong RMB price for credit amount ' + amount);
        const flatText = (await offer.innerText()).replace(/\s+/g, '');
        assert(flatText.includes('约' + fold + '折'), 'missing discount fold for ' + amount);
        assert(flatText.includes('约省' + percent + '%'), 'missing discount saving for ' + amount);
      }
      assert(await pricing.getByText(/不代表各模型调用费用比官方 API 便宜相同比例/).isVisible(), 'credit savings caveat missing');
      assert(await pricing.getByText(/参考汇率：2026-11-20/).isVisible(), 'dated exchange rate note missing');
      assert(await pricing.locator('a[href^="https://online.chatgpt5x.com/"]').count() >= 3);
      await page.waitForFunction(() => {
        const a = document.querySelector('#pricing a[aria-label*="美元额度，人民币"]');
        return a && a.getAttribute('href')?.includes('utm_source=zhibeimao');
      }, null, { timeout: 5000 });
      const outbound = await pricing.locator('a[aria-label*="美元额度，人民币"]').first().getAttribute('href');
      assert(outbound.includes('utm_campaign=api_key_sales'), 'store attribution campaign must pass through');
      assert(outbound.includes('zbm_placement=api_plan_'), 'store checkout placement must pass through');


      await page.screenshot({ path: path.join(output, 'api-' + width + '.png'), fullPage: true });

      await modelNav.click();
      await page.waitForFunction(() => window.location.hash === '#models');
      await quickCallNav.click();
      await page.waitForURL('**/api/docs#first-call');
      await visit(page, '/api/docs', 'docs-' + width);
      const docsCopy = await page.locator('main').innerText();
      for (const forbidden of ['HTTP 200 已实测', '待逐项验证', '反代', '项目临时域名', '验收']) {
        assert.equal(docsCopy.includes(forbidden), false, 'documentation contains internal language: ' + forbidden);
      }
      assert.equal(await page.locator('pre').count() >= 3, true, 'expected curl, Python and model query examples');
      assert.equal(await page.locator('#no-code-title').count(), 0, 'API docs must not show online tool cards');
      assert.equal(await page.getByRole('heading', { name: /接入配置/ }).count() >= 1, true, 'API configuration section missing');
      await page.goto(base + '/api/docs#first-call');
      const firstCall = page.locator('#first-call');
      const preparation = firstCall.getByRole('list', { name: '首次调用准备' });
      const setupStep = preparation.getByRole('link', { name: '获取 API Key 与基础配置' });
      const modelsStep = preparation.getByRole('link', { name: '查询当前 Key 可用的模型 ID' });
      const modelIdHint = preparation.getByText('将示例中的模型 ID 替换为查询返回的完整模型 ID。');
      assert.equal(await setupStep.getAttribute('href'), '#setup', 'first-call setup step must link to the setup section');
      assert.equal(await modelsStep.getAttribute('href'), '#models', 'first-call model step must link to the model query');
      assert(await modelIdHint.isVisible(), 'first-call must explain how to replace the example model ID');
      await page.waitForFunction(() => {
        const list = document.querySelector('#first-call ol').getBoundingClientRect();
        const example = document.querySelector('#first-call pre').getBoundingClientRect();
        return list.top >= 0 && list.bottom <= window.innerHeight && list.bottom <= example.top;
      });
      await setupStep.click();
      await page.waitForURL('**/api/docs#setup');
      assert(await page.locator('#setup').getByRole('link', { name: '获取 API Key', exact: true }).isVisible());
      await modelsStep.click();
      await page.waitForURL('**/api/docs#models');
      assert(await page.locator('#models').getByRole('heading', { name: /查询模型/ }).isVisible());
      await page.getByText('更多接口路径参考').click();
      assert(await page.getByText('/v1/responses').isVisible(), 'additional API protocol reference should expand');
      const docsWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(docsWidth <= width + 2, 'expanded API docs must not overflow viewport');
      await page.screenshot({ path: path.join(output, 'docs-' + width + '.png'), fullPage: true });

      // A visitor referred by chatgpt5x must keep the FIRST site and placement
      // when landing on this site and going on to the standalone Key store.
      if (width === 1280) {
        await visit(page, '/api?utm_source=chatgpt5x&utm_medium=referral&utm_campaign=api_key_sales&utm_content=nav_dropdown', 'attribution-api');
        const offerLink = page.locator('#pricing a[aria-label*="美元额度，人民币"]').first();
        await page.waitForFunction(() => {
          const anchor = document.querySelector('#pricing a[aria-label*="美元额度，人民币"]');
          return anchor && anchor.getAttribute('href')?.includes('utm_source=chatgpt5x');
        }, null, { timeout: 5000 });
        const taggedHref = await offerLink.getAttribute('href');
        assert(taggedHref.includes('utm_content=nav_dropdown'), 'original referral placement must survive');
        assert(taggedHref.includes('zbm_placement=api_plan_'), 'checkout placement must survive');
        await visit(page, '/api/docs', 'attribution-docs');
        await page.waitForFunction(() => {
          const link = document.querySelector('main a[href^="https://online.chatgpt5x.com/"]');
          return link && link.getAttribute('href')?.includes('utm_source=chatgpt5x');
        }, null, { timeout: 5000 });
        const docsTagged = await page.locator('main a[href^="https://online.chatgpt5x.com/"]').first().getAttribute('href');
        assert(docsTagged.includes('utm_content=nav_dropdown'), 'first referral attribution lost on internal navigation');
      }
      await visit(page, '/api', 'featured-filters-' + width);
      const started = await page.evaluate(() => performance.timeOrigin);
      for (const link of await featured.locator('caption a').all()) {
        const url = new URL(await link.getAttribute('href'), base);
        assert.equal(url.hash, '#models');
        await link.click();
        await page.waitForURL(url.href);
        await page.waitForFunction(id => document.querySelector('#models input').value === id,
          url.searchParams.get('model'));
        assert.equal(await page.evaluate(() => performance.timeOrigin), started, 'filter must not reload the page');
      }
      await page.close();
    }
    console.log('PASS: customer-focused API pricing, model navigation and responsive browser regression');
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
