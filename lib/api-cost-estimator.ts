import type { ListedModel } from './model-catalog';

export const presets = [
  ['claude-opus-5-6', 'Claude Opus 5.6'],
  ['claude-sonnet-5-6', 'Claude Sonnet 5.6'],
  ['gemini-helium', 'Gemini Helium']
];

type Rates = { status: 'ok'; input: number; output: number };
type Unsupported = { status: 'unsupported'; reason: string };
export type Route = Pick<ListedModel, 'id' | 'canonicalId' | 'variant' | 'family'> & (Rates | Unsupported);

const unsupported = (reason: string): Unsupported => ({ status: 'unsupported', reason });

// The catalog parser extracts terms even from conditional expressions.
// Accept only a complete sum of plain token terms inside one base tier.
const baseTier = /^tier\(\s*"base"\s*,\s*(?:p|c|cr|cc|cc1h|cc12h)\s*\*\s*\d+(?:\.\d+)?(?:\s*\+\s*(?:p|c|cr|cc|cc1h|cc12h)\s*\*\s*\d+(?:\.\d+)?)*\s*\)$/;

export function ratesFor({ pricing, id }: ListedModel, expression?: string): Rates | Unsupported {
  if (pricing.kind === 'request') return unsupported('按次计价');
  if (/image|video|audio|banana|imagine|tts|whisper|sora|veo|\bvl\b/i.test(id)) return unsupported('媒体模型');
  if (pricing.kind === 'tiered') {
    if (pricing.timeVariable) return unsupported('含时段倍率');
    const [tier] = pricing.tiers;
    if (pricing.tiers.length !== 1 || tier.condition) return unsupported('上下文阶梯计价');
    if (tier.terms.seconds !== undefined || tier.terms.inputImages !== undefined) return unsupported('媒体计价');
    if (!expression || !baseTier.test(expression.trim())) return unsupported('无法确认固定单价');
  } else if (pricing.kind !== 'token' || expression) {
    return unsupported('缺少单价或计价规则复杂');
  }
  const { input, output } = pricing.kind === 'token' ? pricing : pricing.tiers[0].terms;
  if (input === undefined || output === undefined || ![input, output].every(n => Number.isFinite(n) && n >= 0)) {
    return unsupported('输入或输出单价缺失或无效');
  }
  return { status: 'ok', input, output };
}

export function estimate(route: Rates | Unsupported, input: number, output: number, calls: number) {
  if (route.status === 'unsupported') return route;
  if (![input, output, calls].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000_000) || calls < 1) {
    return { status: 'invalid' as const, reason: '请输入不超过 10 亿的非负整数，调用次数至少为 1。' };
  }
  const single = (input * route.input + output * route.output) / 1_000_000;
  const total = single * calls;
  if (!Number.isFinite(total) || total > Number.MAX_SAFE_INTEGER) {
    return { status: 'invalid' as const, reason: '总额过大，请减少用量。' };
  }
  return { status: 'ok' as const, single, total };
}
