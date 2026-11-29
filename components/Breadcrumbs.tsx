import Link from 'next/link';

type Crumb = { name: string; url: string };

/** Visible breadcrumb trail. The items come from lib/structured-data.ts, the
 *  exact same array used to emit BreadcrumbList JSON-LD on the page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="面包屑导航" className="mb-4">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 sm:text-sm">
        {items.map((item, index) => {
          const isCurrent = index === items.length - 1;
          const href = new URL(item.url).pathname || '/';
          return (
            <li key={item.url} className="flex items-center gap-x-2">
              {index > 0 && <span aria-hidden="true" className="text-slate-600">/</span>}
              {isCurrent ? (
                <span aria-current="page" className="font-medium text-slate-200">{item.name}</span>
              ) : (
                <Link href={href} className="text-slate-300 transition-colors hover:text-cyan-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
                  {item.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
