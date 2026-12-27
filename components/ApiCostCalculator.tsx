'use client';

import { useState } from 'react';
import { estimate, presets, type Route } from '@/lib/api-cost-estimator';
import { StoreAttributionLink } from './StoreAttributionLink';

const field = 'mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 p-3 text-white focus:border-cyan-300';
const format = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 12 });

function Comparison({ routes, initial, usage, side }: {
  routes: Route[]; initial: string; usage: [number, number, number]; side: string;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(initial);
  const [notice, setNotice] = useState('');
  const needle = query.toLowerCase().replace(/[ .-]/g, '');
  const matches = routes.filter(route =>
    [route.id, route.family, route.variant].some(value => value.toLowerCase().replace(/[ .-]/g, '').includes(needle))
  );
  const route = matches.find(item => item.id === selected) ?? (needle ? matches[0] : undefined);
  const result = route && estimate(route, ...usage);

  async function copy(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setNotice('已复制 ' + id);
    } catch {
      setNotice('请手动复制 ' + id);
    }
  }

  return (
    <section className="min-w-0 rounded-2xl border border-white/15 bg-slate-900 p-5">
      <h3 className="mb-3 font-bold text-white">方案 {side}</h3>
      <label>搜索模型或线路
        <input type="search" className={field} value={query} placeholder="如 Gemini、标准线路"
          onChange={event => { setQuery(event.target.value); setNotice(''); }} />
      </label>
      <label className="mt-3 block">完整模型 ID（{matches.length} 条）
        <select className={field} disabled={!matches.length} value={route?.id ?? ''}
          onChange={event => { setSelected(event.target.value); setNotice(''); }}>
          {!route && <option value="">暂无匹配线路</option>}
          {matches.map(item => <option key={item.id} value={item.id}>{item.id} · {item.variant}</option>)}
        </select>
      </label>
      {route?.status === 'ok' && result ? <>
        <p className="mt-3 break-all font-mono text-cyan-200">{route.id}</p>
        <p>{route.variant} · 输入 {format.format(route.input)} / 输出 {format.format(route.output)} ⚡额度 / 百万 Token</p>
        <div aria-live="polite" className="my-4 break-words border-y border-white/10 py-4">
          {result.status === 'ok' ? <>
            <p>单次 {format.format(result.single)} ⚡</p>
            <p className="mt-1 text-2xl font-bold text-white">总计 {format.format(result.total)} ⚡</p>
          </> : result.reason}
        </div>
        <div className="flex flex-wrap gap-4 text-cyan-200 underline">
          <button type="button" onClick={() => copy(route.id)}>复制完整模型 ID</button>
          <a href={`/api?model=${encodeURIComponent(route.id)}#models`}>查看线路详情 →</a>
        </div>
        <span role="status" className="break-all">{notice}</span>
      </> : <p className="mt-4">没有匹配的可估算线路，请换个关键词或查看完整目录。</p>}
    </section>
  );
}

export function ApiCostCalculator({ routes }: { routes: Route[] }) {
  const [preset, setPreset] = useState({ id: presets[0][0], revision: 0 });
  const [values, setValues] = useState(['1000000', '200000', '1']);
  const usage = values.map(value => /^\d+$/.test(value) ? Number(value) : NaN) as [number, number, number];

  return (
    <section className="mt-6 rounded-3xl border border-cyan-300/20 bg-cyan-950/30 p-3 text-sm leading-6 sm:p-6">
      <h2 className="text-lg font-bold text-white">快速对比默认与标准线路</h2>
      <div className="my-4 flex flex-wrap gap-2">
        {presets.map(([id, label]) => (
          <button key={id} type="button" className="rounded-full border border-cyan-300/40 px-4 py-2 text-cyan-200 hover:bg-cyan-900"
            onClick={() => setPreset({ id, revision: preset.revision + 1 })}>{label}</button>
        ))}
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {['每次输入 Token', '每次输出 Token', '调用次数'].map((label, index) => (
          <label key={label}>{label}
            <input className={field} inputMode="numeric" value={values[index]} maxLength={20}
              onChange={event => setValues(values.map((v, i) => i === index ? event.target.value : v))} />
          </label>
        ))}
      </div>
      <div key={preset.revision} className="grid gap-4 md:grid-cols-2">
        <Comparison routes={routes} initial={preset.id} usage={usage} side="A" />
        <Comparison routes={routes} initial={'standard/' + preset.id} usage={usage} side="B" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <StoreAttributionLink placement="api_calculator" target="_blank" rel="noopener noreferrer" className="rounded-xl bg-cyan-300 px-5 py-3 font-bold text-slate-950">购买 API Key ↗</StoreAttributionLink>
        <a href="/api/docs#first-call" className="text-cyan-200 underline">查看首次调用示例 →</a>
      </div>
    </section>
  );
}
