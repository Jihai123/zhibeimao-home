'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, KeyRound, Layers3, RotateCcw } from 'lucide-react';

/**
 * Visible recovery surface for a runtime error on any route.
 *
 * The root layout still supplies the six acquisition entrances (SiteHeader),
 * the footer, the skip link, UTM attribution capture and production-only
 * analytics isolation. This boundary only adds a readable explanation, a
 * retry control and four canonical no-query internal links.
 *
 * Deliberately: no schema, no tracking, no network call, no new external link,
 * and no rendering of the raw error object/message (which could leak internals).
 */
const recoveryLinks = [
  {
    href: '/',
    icon: Compass,
    title: '返回首页',
    detail: 'AI 工具导航、模型总榜与在线 AI 体验入口'
  },
  {
    href: '/api',
    icon: Layers3,
    title: '模型目录与价格',
    detail: '查看可用模型、线路与计费口径'
  },
  {
    href: '/api/docs',
    icon: BookOpen,
    title: 'API 接入文档',
    detail: 'Base URL、鉴权请求头与最小调用示例'
  },
  {
    href: '/about',
    icon: KeyRound,
    title: '关于与联系方式',
    detail: '服务边界说明与反馈渠道'
  }
];

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 py-10 md:px-8 md:py-16">
      <section className="surface-panel rounded-3xl p-6 md:p-10">
        <p className="text-xs font-semibold tracking-[0.18em] text-amber-300">TEMPORARY ERROR</p>
        <h1 className="text-primary mt-4 text-3xl font-bold md:text-4xl">页面加载遇到问题</h1>
        <p className="mt-4 text-sm leading-7 text-secondary md:text-base">
          这次加载没有完成，可能是临时的网络或服务波动。可以先重试一次；如果仍然出现，页头导航与页脚链接依然可用，也可以从下面几个常用入口继续。
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-cyan-300 px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          重试加载
        </button>

        <nav aria-label="加载失败时的常用入口" className="mt-8 grid gap-3 sm:grid-cols-2">
          {recoveryLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-cyan-300/40 hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-300/10 text-cyan-200">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold text-white">
                    {item.title}
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-cyan-200" aria-hidden="true" />
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-secondary">{item.detail}</span>
                </span>
              </Link>
            );
          })}
        </nav>
      </section>
    </main>
  );
}
