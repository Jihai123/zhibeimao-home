import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, KeyRound, Layers3 } from 'lucide-react';

/**
 * Recovery surface for stale / mistyped / externally broken links.
 *
 * The root layout still provides the six acquisition entrances (SiteHeader),
 * the footer, the skip link, UTM attribution capture and production-only
 * analytics isolation. This page only adds a visible way back into the
 * product; it deliberately adds no schema, no tracking and no new external
 * link, so a 404 can never be mistaken for an indexed landing page.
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

export default function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-4 py-10 md:px-8 md:py-16">
      <section className="surface-panel rounded-3xl p-6 md:p-10">
        <p className="text-xs font-semibold tracking-[0.18em] text-cyan-300">404 · PAGE NOT FOUND</p>
        <h1 className="text-primary mt-4 text-3xl font-bold md:text-4xl">这个地址没有对应的页面</h1>
        <p className="mt-4 text-sm leading-7 text-secondary md:text-base">
          可能是链接里的路径已经变更、网址拼写不完整，或者内容尚未上线。页头导航与页脚链接依然可用，也可以从下面几个常用入口继续。
        </p>
        <p className="mt-3 text-xs leading-6 text-secondary">
          提示：网址中 <code className="text-cyan-200">?</code> 之后的 utm 参数只用于来源归因，不影响页面地址；若链接来自旧文章，请核对 <code className="text-cyan-200">?</code> 前面的路径是否完整。
        </p>

        <nav aria-label="页面未找到时的常用入口" className="mt-8 grid gap-3 sm:grid-cols-2">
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
