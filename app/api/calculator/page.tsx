import type { Metadata } from 'next';
import { ApiCostCalculator } from '@/components/ApiCostCalculator';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { StructuredData } from '@/components/StructuredData';
import snapshot from '@/data/model-catalog.json';
import { estimate, presets, ratesFor } from '@/lib/api-cost-estimator';
import { getPublicModelCatalog } from '@/lib/model-catalog';
import { SITE_URL, apiBreadcrumbItems, breadcrumbSchema } from '@/lib/structured-data';

const url = SITE_URL + '/api/calculator';
const title = '大模型 API 价格计算器与成本对比工具';
const description = '按输入、输出 Token 和调用次数估算 API 额度，对比 Claude、Gemini 等模型不同线路的单次成本和总消耗。';
const crumbs = [...apiBreadcrumbItems, { name: '价格计算器', url }];
export const metadata: Metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { title, description, url }, twitter: { card: 'summary', title, description }
};

export default function CalculatorPage() {
  const expressions = new Map(snapshot.models.map(row => [row.name, row.billingExpr]));
  const routes = getPublicModelCatalog().models.map(model => ({
    id: model.id, canonicalId: model.canonicalId, family: model.family, variant: model.variant,
    ...ratesFor(model, expressions.get(model.id))
  }));
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8 leading-7 text-slate-300">
      <StructuredData data={[breadcrumbSchema(crumbs), {
        '@context': 'https://schema.org', '@type': 'WebApplication', name: title, url,
        description, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Web', isAccessibleForFree: true
      }]} />
      <Breadcrumbs items={crumbs} />
      <h1 className="my-4 text-3xl font-bold text-white sm:text-4xl">{title}</h1>
      <p>输入一次请求的用量，比较两条线路。免费试算，无需 Key，也不会发起 API 调用。</p>
      <ApiCostCalculator routes={routes.filter(route => route.status === 'ok')} />
      <h2 className="mb-3 mt-10 text-xl font-bold text-white">如何计算 API 成本？</h2>
      <p>目录单价单位为 ⚡额度 / 百万 Token。单次额度 =（输入 Token × 输入单价 + 输出 Token × 输出单价）÷ 1,000,000。总额度 = 单次额度 × 调用次数。</p>
      <table className="my-5 w-full text-left text-sm">
        <caption className="pb-3 text-left text-cyan-200">100 万输入 + 20 万输出 Token 的额度对比（⚡）</caption>
        <thead><tr>{['模型', '默认线路', '标准线路', '基础线路'].map(label => <th key={label} className="py-2">{label}</th>)}</tr></thead>
        <tbody>{presets.map(([id, label]) => (
          <tr key={id} className="border-t border-white/15">
            <th className="w-2/5 py-3 pr-2 text-white">{label}</th>
            {['', 'standard/', 'basic/'].map(prefix => {
              const route = routes.find(item => item.id === prefix + id);
              const result = route && estimate(route, 1_000_000, 200_000, 1);
              return <td key={prefix}>{result?.status === 'ok' ? result.total : '—'}</td>;
            })}
          </tr>
        ))}</tbody>
      </table>
      <p>示例用量可由多次请求累计，不代表单次上下文上限。横线表示目录暂无该线路或无法估算。</p>
      <h2 className="mb-3 mt-10 text-xl font-bold text-white">常见问题</h2>
      <h3 className="font-semibold text-white">为什么找不到某些模型？</h3>
      <p>仅支持输入和输出单价明确、按 Token 线性计价的线路。长上下文阶梯、时段倍率、按次、媒体和价格不完整的线路请查阅<a className="text-cyan-200 underline" href="/api#models">完整模型目录</a>。</p>
      <h3 className="mt-4 font-semibold text-white">估算和实际消耗为什么不同？</h3>
      <p>工具按普通文本用量估算，不计缓存读写、额外工具费用或账户优惠。实际输出长度、可用线路和价格可能变化，请以调用记录为准。</p>
    </main>
  );
}
