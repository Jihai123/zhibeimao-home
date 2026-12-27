const assert = require('node:assert/strict');
const { parseModelPricing } = require('../lib/model-catalog-pricing.ts');
const { estimate, ratesFor } = require('../lib/api-cost-estimator.ts');
const { models } = require('../data/model-catalog.json');

function rates(row) {
  return ratesFor({ id: row.name || 'test', pricing: parseModelPricing(row) }, row.billingExpr);
}
function find(id) {
  const row = models.find(item => item.name === id);
  assert.ok(row, id);
  return rates(row);
}
for (const [id, expected] of Object.entries({
  'claude-opus-5-6': 32, 'standard/claude-opus-5-6': 16,
  'claude-sonnet-5-6': 16, 'standard/claude-sonnet-5-6': 8,
  'gemini-helium': 12, 'standard/gemini-helium': 6, 'basic/gemini-helium': 3
})) {
  assert.deepEqual(estimate(find(id), 1000000, 200000, 3), { status: 'ok', single: expected, total: expected * 3 });
}
const opus = find('claude-opus-5-6');
assert.equal(estimate(opus, 0, 200000, 1).total, 16);
assert.equal(estimate(opus, 0, 0, 1).total, 0);
assert.equal(estimate(opus, 1000000000, 0, 1).total, 16000);
assert.equal(estimate(opus, 1, 1, 0).status, 'invalid');
for (const bad of [-1, NaN, Infinity, 0.5, 1000000001, 1e100, '1', null]) {
  for (let index = 0; index < 3; index++) {
    const args = [1, 1, 1];
    args[index] = bad;
    assert.equal(estimate(opus, ...args).status, 'invalid');
  }
}
for (const route of [
  find('gpt-6.3-astra'), find('deepseek-flash'), find('grok-imagine-video-1.5'),
  find('gemini-2.5-flash-image-bs'), rates({}), rates({ inputPrice: 1 }), rates({ outputPrice: 1 }),
  rates({ billingExpr: 'tier("base", p * 1 + c * 2) * 2' }),
  rates({ billingExpr: 'tier("base", p * 1 + c * 2 + u("seconds") * 2)' }),
  rates({ billingExpr: 'tier("base", p * 1)' })
]) {
  const result = estimate(route, 0, 0, 1);
  assert.equal(result.status, 'unsupported');
  assert.ok(result.reason);
  assert.equal(result.total, undefined);
}
assert.equal(estimate(find('gpt-4.1'), 1000000, 0, 1).total, 8);
assert.equal(estimate(find('gpt-4.1-mini'), 1000000, 0, 1).total, 1.6);
console.log('PASS estimator', models.filter(row => rates(row).status === 'ok').length, 'linear routes');
