import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, KeyRound, ShieldAlert, Terminal } from 'lucide-react';

import { siteLinks } from '@/data/site-links';
import { StoreAttributionLink } from '@/components/StoreAttributionLink';
import { alternativeApiBaseUrl, apiBaseUrl } from '@/data/api-product';
import { StructuredData } from '@/components/StructuredData';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CopyButton } from '@/components/CopyButton';
import {
  apiFaq,
  apiFaqSchema,
  docsBreadcrumbSchema,
  docsBreadcrumbItems,
  docsPageSchema
} from '@/lib/structured-data';

export const metadata: Metadata = {
  title: docsPageSchema.name,
  description: docsPageSchema.description,
  alternates: { canonical: 'https://www.zhibeimao.com/api/docs' },
  openGraph: {
    title: docsPageSchema.name,
    description: docsPageSchema.description,
    url: 'https://www.zhibeimao.com/api/docs',
    type: 'article',
    siteName: '指北猫',
    locale: 'zh_CN'
  },
  twitter: {
    card: 'summary',
    title: docsPageSchema.name,
    description: docsPageSchema.description
  }
};

const baseUrl = apiBaseUrl;

const curlExample = [
  "curl -X POST 'https://api.zhibeimao.com/v1/chat/completions' \\",
  "  -H 'Authorization: Bearer YOUR_API_KEY' \\",
  "  -H 'Content-Type: application/json' \\",
  "  -d '{\"model\":\"gpt-5.6-terra\",\"messages\":[{\"role\":\"user\",\"content\":\"你好，请只回复 OK\"}]}'"
].join('\n');

const pythonExample = [
  'from openai import OpenAI',
  'import os',
  '',
  'client = OpenAI(',
  '    api_key=os.environ["AI_API_KEY"],',
  '    base_url="https://api.zhibeimao.com/v1"',
  ')',
  'response = client.chat.completions.create(',
  '    model="gpt-5.6-terra",',
  '    messages=[{"role": "user", "content": "你好，请只回复 OK"}]',
  ')',
  'print(response.choices[0].message.content)'
].join('\n');

const modelsExample = "curl 'https://api.zhibeimao.com/v1/models' -H 'Authorization: Bearer YOUR_API_KEY'";

const endpoints = [
  { method: 'GET', path: '/v1/models', detail: '获取当前 API Key 可用的模型列表' },
  { method: 'POST', path: '/v1/chat/completions', detail: '按 OpenAI 兼容格式发起模型对话' }
];

// Troubleshooting content is derived only from the configuration and interface
// notes already present on this page. No invented error codes or promises.
const apiTroubleshooting = [
  {
    symptom: '鉴权失败 / 提示 Key 无效',
    checks: [
      '请求头是否为 Authorization: Bearer <你的 API Key>（可复制上方请求头）',
      'Base URL 是否填写完整并以 /v1 结尾，且没有误用备选地址',
      'Key 是否仍有可用额度，可在余额查询页面确认'
    ]
  },
  {
    symptom: '提示模型不存在或不可用',
    checks: [
      '先用 GET /v1/models 查询当前 Key 实际可用的模型 ID',
      '填写完整模型 ID，包含 basic/ 或 standard/ 等线路前缀',
      '换用目录内其他线路或模型再试，不同线路可用范围可能不同'
    ]
  },
  {
    symptom: '请求长时间无响应',
    checks: [
      '先用上方最小 cURL 示例验证基础连通性，再逐步增加参数',
      '在客户端设置合理超时与重试上限，避免无限等待',
      '确认使用的是本页列出的接口路径，而非其他协议格式的路径'
    ]
  },
  {
    symptom: '接入成功但结果不符合预期',
    checks: [
      '确认所选模型支持当前调用格式（OpenAI / Responses / Messages / Gemini）',
      '核对多模态、图片或视频任务是否走对应接口，而非 /v1/chat/completions',
      '费用与能力以实时模型目录和账户账单为准，本页不承诺特定效果'
    ]
  }
];

const additionalEndpoints = [
  { method: 'POST', path: '/v1/responses', detail: 'Responses 格式对话' },
  { method: 'POST', path: '/v1/messages', detail: 'Messages 格式对话' },
  { method: 'POST', path: '/v1beta/models/{model}:generateContent', detail: 'Gemini 模型内容生成' },
  { method: 'POST', path: '/v1/embeddings', detail: '文本向量生成' },
  { method: 'POST', path: '/v1/images/generations', detail: '图像生成' },
  { method: 'POST', path: '/v1/images/edits', detail: '图像编辑' },
  { method: 'POST', path: '/v1/videos', detail: '部分视频模型任务创建' },
  { method: 'GET', path: '/v1/videos/{task_id}', detail: '部分视频模型任务查询' }
];

export default function ApiDocsPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8 md:py-12">
      <StructuredData data={[docsPageSchema, docsBreadcrumbSchema, apiFaqSchema]} />
      <Breadcrumbs items={docsBreadcrumbItems} />
      <Link href="/api" className="inline-flex items-center gap-2 text-sm text-cyan-200 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> 返回 API 产品首页
      </Link>
      <header className="mt-7 max-w-3xl">
        <div className="mb-4 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-cyan-300">
          <BookOpen className="h-4 w-4" /> API DOCUMENTATION
        </div>
        <h1 className="text-3xl font-bold text-white md:text-5xl">{docsPageSchema.headline}</h1>
        <p className="mt-4 text-sm leading-7 text-slate-300 md:text-base">
          配置您的 API Key 和统一接口地址，即可通过 OpenAI 兼容格式访问模型服务。以下提供基本接入步骤、客户端配置和接口参考。
        </p>
      </header>

      <nav aria-label="文档章节导航" className="mt-6 flex max-w-full flex-wrap gap-2 text-xs sm:text-sm">
        {[
          { href: '#setup', label: '接入配置' },
          { href: '#first-call', label: '调用示例' },
          { href: '#client-setup', label: '客户端配置' },
          { href: '#models', label: '模型列表' },
          { href: '#endpoints', label: '接口参考' },
          { href: '#troubleshooting', label: '报错自检' },
          { href: '#faq', label: '常见问题' }
        ].map((item) => (
          <a key={item.href} href={item.href} className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-2 text-slate-200 transition hover:border-cyan-300/40 hover:text-white">
            {item.label}
          </a>
        ))}
      </nav>

      <section id="setup" className="surface-panel mt-8 scroll-mt-24 rounded-2xl p-5 md:p-7" aria-labelledby="setup-title">
        <h2 id="setup-title" className="flex items-center gap-2 text-xl font-bold text-white"><KeyRound className="h-5 w-5 text-cyan-200" /> 01 / 接入配置</h2>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">API Base URL</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <code className="block min-w-0 break-all select-all text-sm font-semibold text-cyan-200">{baseUrl}</code>
              <CopyButton text={baseUrl} label="复制地址" compact />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">备选：{alternativeApiBaseUrl}</p>
              <CopyButton text={alternativeApiBaseUrl} label="复制备选" compact />
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-4">
            <p className="text-xs uppercase tracking-wider text-slate-400">Authentication</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <code className="min-w-0 break-all text-sm text-cyan-200">Authorization: Bearer YOUR_API_KEY</code>
              <CopyButton text="Authorization: Bearer YOUR_API_KEY" label="复制请求头" compact />
            </div>
            <p className="mt-2 text-xs text-slate-400">不要将真实 Key 提交到公开代码仓库或浏览器前端。</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <StoreAttributionLink placement="api_docs" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-300">
            获取 API Key <ArrowRight className="h-4 w-4" />
          </StoreAttributionLink>
          <a href={siteLinks.apiKeyBalance} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm text-slate-200 hover:bg-white/5">
            查询 Key 余额
          </a>
        </div>
      </section>

      <section id="first-call" className="mt-10 scroll-mt-24" aria-labelledby="first-call-title">
        <h2 id="first-call-title" className="flex items-center gap-2 text-xl font-bold text-white md:text-2xl"><Terminal className="h-5 w-5 text-cyan-200" /> 02 / 对话接口示例</h2>
        <ol aria-label="首次调用准备" className="surface-panel mt-3 grid list-decimal gap-x-8 gap-y-3 rounded-xl py-4 pl-9 pr-4 text-sm leading-6 text-slate-300 marker:font-bold marker:text-cyan-200 md:grid-cols-2">
          <li>
            <a href="#setup" className="font-semibold text-cyan-200 underline underline-offset-4 hover:text-white">获取 API Key 与基础配置</a>
            <p>在接入配置中使用「获取 API Key」入口，并查看 Base URL 和请求头。</p>
          </li>
          <li>
            <a href="#models" className="font-semibold text-cyan-200 underline underline-offset-4 hover:text-white">查询当前 Key 可用的模型 ID</a>
            <p>将示例中的模型 ID 替换为查询返回的完整模型 ID。</p>
          </li>
        </ol>
        <div className="mt-5 grid min-w-0 gap-4">
          <div className="surface-panel min-w-0 overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3 text-sm font-semibold text-slate-200"><span>cURL · OpenAI 兼容对话</span><CopyButton text={curlExample} label="复制 cURL" compact /></div>
            <pre className="max-w-full overflow-x-auto p-4 text-xs leading-7 text-cyan-100 sm:p-5 md:text-sm"><code>{curlExample}</code></pre>
          </div>
          <div className="surface-panel overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3 text-sm font-semibold text-slate-200"><span>Python · OpenAI SDK</span><CopyButton text={pythonExample} label="复制 Python" compact /></div>
            <pre className="max-w-full overflow-x-auto p-4 text-xs leading-7 text-cyan-100 sm:p-5 md:text-sm"><code>{pythonExample}</code></pre>
            <p className="px-5 pb-5 text-xs leading-6 text-slate-400">先安装 openai SDK，并通过服务器环境变量 AI_API_KEY 保存 Key。</p>
          </div>
        </div>
      </section>

      <section id="client-setup" className="mt-10 scroll-mt-24" aria-labelledby="client-setup-title">
        <h2 id="client-setup-title" className="text-xl font-bold text-white md:text-2xl">03 / AI 客户端快速配置</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          先在<StoreAttributionLink placement="api_docs" target="_blank" rel="noopener noreferrer" className="text-cyan-200 underline underline-offset-4">智享AI商城购买 API Key</StoreAttributionLink>，再到
          <Link href="/api#models" className="text-cyan-200 underline underline-offset-4">模型目录</Link>搜索模型名称。展开结果，复制所选线路的完整模型 ID，保留原有的 <code>basic/</code> 或 <code>standard/</code> 前缀。用下方的模型查询确认当前 Key 可用的 ID。
        </p>
        <div className="surface-panel mt-4 overflow-hidden rounded-2xl">
          {[
            { name: '服务商类型', value: 'OpenAI Compatible / 自定义 OpenAI' },
            { name: 'Base URL', value: baseUrl },
            { name: 'API Key', value: '您的 API Key' },
            { name: '模型 ID', value: '从 /v1/models 查询后填写' }
          ].map((item) => (
            <div key={item.name} className="grid gap-1 border-b border-white/10 px-5 py-3 last:border-b-0 sm:grid-cols-[150px_1fr]">
              <span className="text-xs text-slate-400">{item.name}</span>
              <span className="break-all text-sm text-slate-100">{item.value}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 text-sm leading-7 text-slate-300 md:grid-cols-2">
          {[
            ['Cherry Studio', '在「设置 → 模型服务」添加 OpenAI 兼容服务，填写 API 密钥和 API 地址。启用服务，添加模型时把完整 ID 填入模型 ID 栏。'],
            ['Chatbox', '在「设置 → 模型提供方」添加自定义提供方，选择 OpenAI API 兼容格式。填写 API Key 和 API Host，在模型列表中添加完整 ID。'],
            ['Cursor', '打开 Settings → Models，在 API Keys 下填写 OpenAI API Key。若版本支持，打开 Override OpenAI Base URL，填入上表地址并添加完整模型 ID。覆盖地址可能影响其他模型，请先记下原设置。'],
            ['Cline', '打开设置，在 API Provider 中选择 OpenAI Compatible。依次填写 Base URL、API Key 和 Model ID，保存后检查当前模式选用的模型。']
          ].map(([client, steps]) => (
            <div key={client} className="surface-panel min-w-0 rounded-2xl p-5">
              <h3 className="font-bold text-white">{client}</h3>
              <p className="mt-1">{steps}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm leading-7 text-slate-300">
          保存后新建对话，选中刚添加的模型，发送「请回复 OK」。若客户端不支持自定义地址或模型，可用
          <Link href="#first-call" className="text-cyan-200 underline underline-offset-4">首次调用示例</Link>单独验证接口。
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-7 text-slate-300">
          <li>401：检查当前服务的 API Key 栏，只粘贴密钥本身，去掉多余空格和 Bearer 前缀。</li>
          <li>404：检查完整模型 ID 和请求路径。聊天补全路径应为 <code className="break-all">/v1/chat/completions</code>。若客户端自动补上 /v1，主机栏只填域名和协议，避免重复。</li>
        </ul>
      </section>

      <section id="models" className="mt-10 scroll-mt-24" aria-labelledby="model-list">
        <h2 id="model-list" className="text-xl font-bold text-white md:text-2xl">04 / 查询模型</h2>
        <div className="surface-panel mt-4 min-w-0 rounded-2xl p-5">
          <p className="text-sm leading-7 text-slate-300">请求 <code className="text-cyan-200">GET /v1/models</code> 并携带 API Key，可获得当前可用的模型 ID。请使用返回的模型 ID 进行调用。</p>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            同名模型可能同时提供 <code className="text-cyan-200">basic/</code>、<code className="text-cyan-200">standard/</code> 和无前缀线路，费用可能相差数倍。
            首次使用先在 <Link href="/api#models" className="text-cyan-200 underline underline-offset-4">模型价格目录</Link> 对比，并填写完整的模型 ID。
            也可先用 <Link href="/api/calculator" className="text-cyan-200 underline">API 价格计算器</Link> 估算用量。
            基础线路适合日常任务，偶尔可能出现响应波动；如遇问题可尝试其他可用线路。
          </p>
          <div className="mt-4 overflow-hidden rounded-xl bg-slate-950/80">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2 text-xs text-slate-300">
              <span>查询可用模型</span>
              <CopyButton text={modelsExample} label="复制命令" compact />
            </div>
            <pre className="max-w-full overflow-x-auto p-4 text-xs leading-7 text-cyan-100 md:text-sm"><code>{modelsExample}</code></pre>
          </div>
        </div>
      </section>

      <section id="endpoints" className="mt-10 scroll-mt-24" aria-labelledby="all-endpoints">
        <h2 id="all-endpoints" className="text-xl font-bold text-white md:text-2xl">05 / 接口目录</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">以下列出基础接口，使用时需提供 API Key。其他协议和多模态能力因模型而异。</p>
        <div className="surface-panel mt-5 overflow-hidden rounded-2xl">
          <div className="divide-y divide-white/10">
            {endpoints.map((route) => (
              <div key={route.path} className="grid gap-2 px-5 py-4 md:grid-cols-[70px_minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
                <span className="text-xs font-bold text-cyan-300">{route.method}</span>
                <code className="break-all text-xs text-white md:text-sm">{route.path}</code>
                <span className="text-xs leading-6 text-slate-400 md:text-sm">{route.detail}</span>
              </div>
            ))}
          </div>
        </div>
        <details className="surface-panel group mt-4 overflow-hidden rounded-2xl">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-4 text-sm font-semibold text-slate-200 marker:hidden [&::-webkit-details-marker]:hidden">
            更多接口路径参考
            <span className="text-xs font-normal text-cyan-200 group-open:text-slate-400">查看接口</span>
          </summary>
          <div className="divide-y divide-white/10 border-t border-white/10">
            {additionalEndpoints.map((route) => (
              <div key={route.path} className="grid gap-2 px-5 py-3 md:grid-cols-[70px_minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
                <span className="text-xs font-bold text-cyan-300">{route.method}</span>
                <code className="break-all text-xs text-white md:text-sm">{route.path}</code>
                <span className="text-xs leading-6 text-slate-400 md:text-sm">{route.detail}</span>
              </div>
            ))}
          </div>
        </details>
        <p className="mt-3 text-xs leading-6 text-slate-400">不同模型支持的接口格式与功能范围可能不同。请根据所选模型的能力说明和账户权限使用相应接口。</p>
      </section>

      <section id="troubleshooting" className="mt-10 scroll-mt-24" aria-labelledby="troubleshooting-title">
        <h2 id="troubleshooting-title" className="text-xl font-bold text-white md:text-2xl">06 / 接入报错自检</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">以下检查项全部整理自本页已有的配置说明与接口参考，按顺序逐项核对即可定位多数接入问题。具体错误码与返回内容以接口实际结果为准。</p>
        <div className="surface-panel mt-5 overflow-hidden rounded-2xl">
          <div className="divide-y divide-white/10">
            {apiTroubleshooting.map((item) => (
              <div key={item.symptom} className="grid gap-2 px-5 py-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
                <h3 className="text-sm font-semibold text-slate-100">{item.symptom}</h3>
                <ul className="list-disc space-y-1 pl-5 text-xs leading-6 text-slate-300 md:text-sm">
                  {item.checks.map((check) => <li key={check}>{check}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mt-10 scroll-mt-24" aria-labelledby="faq-title">
        <h2 id="faq-title" className="text-xl font-bold text-white md:text-2xl">07 / 接入常见问题</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">以下问题整理自本页接入说明与模型目录，具体能力、可用模型及计费请以实时目录和账户账单为准。</p>
        <div className="surface-panel mt-5 divide-y divide-white/10 overflow-hidden rounded-2xl">
          {apiFaq.map((item) => (
            <div key={item.question} className="px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-100 md:text-base">{item.question}</h3>
              <p className="mt-2 break-words text-xs leading-7 text-slate-300 md:text-sm">{item.answer}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link href="/api#models" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-slate-200 transition hover:bg-white/5">
            查看模型价格目录 <ArrowRight className="h-4 w-4" />
          </Link>
          <a href={siteLinks.apiKeyBalance} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-slate-200 transition hover:bg-white/5">
            查询余额与消费明细
          </a>
          <a href="https://www.chatgpt5x.com/guides/ai-tools-or-api/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-slate-200 transition hover:bg-white/5">
            延伸阅读：网页工具还是 API？看选型指南
          </a>
        </div>
      </section>

      <section className="surface-panel mt-10 rounded-2xl p-5 md:p-7" aria-label="接入注意事项">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white"><ShieldAlert className="h-5 w-5 text-amber-300" /> 接入注意事项</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">API Key 余额及可用额度可通过 <Link href={siteLinks.apiKeyBalance} className="text-cyan-200 hover:underline">余额查询页面</Link> 查看。不同模型的接口格式及可用能力，请以对应模型说明为准。</p>
        <p className="mt-3 text-sm leading-7 text-slate-300">如遇鉴权错误，请检查 API Key、请求头及 Base URL；如提示模型不可用，请查询 /v1/models 确认正确的模型 ID。</p>
      </section>
    </main>
  );
}
