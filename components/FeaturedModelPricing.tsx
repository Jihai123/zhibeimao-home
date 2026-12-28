import Link from 'next/link';
import { StoreAttributionLink } from '@/components/StoreAttributionLink';
import { keyOffers } from '@/data/api-product';
import snapshot from '@/data/model-catalog.json';
import { estimate, presets, ratesFor } from '@/lib/api-cost-estimator';
import type { ListedModel } from '@/lib/model-catalog';

const offers = [...keyOffers, { amount: '5', price: '16' }].sort((a, b) => Number(a.amount) - Number(b.amount));
const expressions = new Map(snapshot.models.map(row => [row.name, row.billingExpr]));
const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 8 });

export function FeaturedModelPricing({ models }: { models: ListedModel[] }) {
  const byId = new Map(models.map(model => [model.id, model]));
  const groups = presets.flatMap(([id, name]) => {
    const rows = ['', 'standard/', 'basic/'].flatMap(prefix => {
      const model = byId.get(prefix + id);
      if (!model) return [];
      const rates = ratesFor(model, expressions.get(model.id));
      if (rates.status !== 'ok') return [];
      const cost = estimate(rates, 1_000_000, 200_000, 1);
      if (cost.status !== 'ok') return [];
      return [{ id: model.id, label: prefix.slice(0, -1) || '默认', ...rates, total: cost.total }];
    });
    return rows.length ? [{ name, rows }] : [];
  });

  return (
    <section id="featured-pricing" className="min-w-0 rounded-2xl border border-cyan-200/20 bg-slate-950/50 p-4 text-sm text-slate-200 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-white">通用 Key · 人民币参考价</h2>
        <StoreAttributionLink placement="api_featured" target="_blank" rel="noopener noreferrer" className="font-semibold text-cyan-200 hover:underline">
          去商城购买 ↗
        </StoreAttributionLink>
      </div>
      <ul className="my-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {offers.map(({ amount, price }) => (
          <li key={amount} className="rounded-lg bg-cyan-300/10 py-2 text-center">
            <strong className="text-lg text-cyan-100">¥{price}</strong> 买 ${amount}
            <span className="block text-xs text-slate-300">约 ¥{(Number(price) / Number(amount)).toFixed(2)}/$1</span>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-5 text-slate-400">公开参考价，实时售价与库存以商城页面为准</p>
      {groups.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-white">旗舰模型线路对比</h2>
            <Link href="/api/calculator" className="font-semibold text-cyan-200 hover:underline">免费试算 →</Link>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-300">输入、输出单价为 ⚡额度 / 百万 Token。示例消耗按 100 万输入 + 20 万输出 Token 估算，单位为 ⚡，非人民币。</p>
          {groups.map(({ name, rows }) => (
            <table key={name} className="mt-3 w-full table-fixed text-right text-xs leading-6 tabular-nums">
              <caption className="text-left text-sm font-semibold text-white">
                {/* The catalog reads the query on mount. Reload even for same-page filters. */}
                <a href={`/api?model=${encodeURIComponent(rows[0].id)}#models`} className="flex justify-between hover:underline">
                  {name}<span className="text-xs text-cyan-200">筛选线路 ↓</span>
                </a>
              </caption>
              <thead className="text-slate-400">
                <tr><th className="text-left">线路</th><th>输入</th><th>输出</th><th>示例消耗</th></tr>
              </thead>
              <tbody>{rows.map(row => (
                <tr key={row.id} className="border-t border-white/10">
                  <th className="text-left font-normal">{row.label}</th>
                  <td>{format.format(row.input)}</td><td>{format.format(row.output)}</td>
                  <td className="font-bold text-cyan-200">{format.format(row.total)}</td>
                </tr>
              ))}</tbody>
            </table>
          ))}
        </div>
      )}
    </section>
  );
}
