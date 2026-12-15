import { ArrowRight, Trophy } from 'lucide-react';
import Image from 'next/image';
import { featuredTopics } from '@/src/data/featuredTopics';
import Link from 'next/link';
import type { getHomeContent } from '@/lib/home-content';
import type { FeaturedTopic } from '@/src/data/featuredTopics';

const modelBoard='https://news.chatgpt5x.com/ai-rankings/intelligence';
const external={target:'_blank',rel:'noopener noreferrer'} as const;
type Props={modelFeed:Awaited<ReturnType<typeof getHomeContent>>['modelFeed']|null;topics:FeaturedTopic[]};

const defaultTopicThumbnails = {
  forum: '/images/topics/forum/default-forum.jpg',
  aijianghu: '/images/topics/aijianghu/default-aijianghu.jpg'
} as const;
function getTopicThumbnail(source: 'forum' | 'aijianghu', thumbnail?: string) {
  return thumbnail || defaultTopicThumbnails[source];
}

export function HomeInsights({modelFeed}:Props) {
  const topicPicks = [...featuredTopics].sort((a,b)=>b.priority-a.priority).slice(0,5);
  return <section aria-label="全球 AI 模型能力总榜与专题精选">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-primary text-2xl font-bold md:text-3xl">全球 AI 模型能力总榜</h2>
      <a href={modelBoard} {...external} className="zbm-more">完整模型榜 <ArrowRight size={16}/></a>
    </div>
    <div className="grid items-start min-w-0 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <article className="surface-panel min-w-0 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2"><Trophy size={20} className="text-cyan-300" aria-hidden="true"/><h3 className="text-primary text-lg font-semibold">综合智能 · TOP 10</h3></div>
        <p className="text-secondary mt-2 text-xs">按综合智能评分排序，包含不同推理配置。价格链接对应 API 基础模型组。</p>
        {modelFeed ? <>
          <div className="zbm-rank-table" role="table" aria-label="全球 AI 模型综合智能排名">
            <div className="zbm-rank-row zbm-rank-heading" role="row"><span role="columnheader">排名</span><span role="columnheader">模型 / 厂商</span><span role="columnheader">综合评分</span></div>
            {modelFeed.rows.map((row, index) => (
              <div className="zbm-rank-row" role="row" key={row.model + '-' + index}>
                <span role="cell" className={'zbm-rank-number ' + (index < 3 ? 'zbm-medal-' + index : '')}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span role="cell" className="zbm-rank-model">
                  <strong>{row.model}</strong>
                  <small>{row.creator}</small>
                  {row.pricingModelId && (
                    <Link href={`/api?model=${encodeURIComponent(row.pricingModelId)}#models`} className="zbm-more w-fit !whitespace-normal">
                      查看 {row.pricingModelId} API 线路与价格
                    </Link>
                  )}
                </span>
                <span role="cell" className="zbm-rank-score">{row.intelligence.toFixed(1)}</span>
              </div>
            ))}
          </div>
          {modelFeed.snapshot && <p className="text-secondary mt-3 text-xs" role="status">当前展示最近有效榜单，暂未取得更新。</p>}
        </>:<p role="status" className="text-secondary rounded-lg border border-white/10 p-4 mt-4 text-sm">榜单暂未更新，请查看完整模型榜。</p>}
        <div className="mt-4 flex flex-wrap gap-4">
          <a href={modelBoard} {...external} className="zbm-more">查看完整榜单 <ArrowRight size={15}/></a>
          <Link href="/api#models" className="zbm-more">查询模型接入价格 <ArrowRight size={15}/></Link>
        </div>
      </article>
        <div className="surface-panel min-w-0 rounded-2xl p-4 sm:p-5">
          <h3 className="text-primary mb-4 text-base font-semibold">AI 专题精选</h3>
          <div className="space-y-3">
            {topicPicks.map((pick) => (
              <a
                href={pick.href}
                key={`${pick.source}-${pick.title}`}
                {...external}
                className="group flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 transition-all duration-300 hover:border-fuchsia-300/35 hover:bg-fuchsia-500/[0.06]"
              >
                <Image
                  src={getTopicThumbnail(pick.source, pick.thumbnail)}
                  alt={pick.title}
                  width={84}
                  height={60}
                  className="h-[60px] w-[84px] flex-none rounded-lg border border-white/10 object-cover"
                />
                <article className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-secondary">{pick.badge}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-colors duration-300 group-hover:text-fuchsia-300" />
                  </div>
                  <h4 className="text-primary line-clamp-1 text-sm font-semibold">{pick.title}</h4>
                  <p className="text-secondary mt-1 line-clamp-2 text-xs leading-relaxed">{pick.summary}</p>
                </article>
              </a>
            ))}
          </div>
        </div>
    </div>
  </section>;
}
