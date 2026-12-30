import Link from 'next/link';
import type { Category } from '@/app/blog/utils';
import { cn } from '@/lib/utils';

export function CategoryFilter({
  categories,
  current,
}: {
  categories: Category[];
  current?: string;
}) {
  if (categories.length === 0) return null;

  const items = [
    { name: 'All', href: '/blog', active: !current },
    ...categories.map(({ slug, name }) => ({
      name,
      href: `/blog/category/${slug}`,
      active: slug === current,
    })),
  ];

  return (
    <nav aria-label="Filter posts by category" className="mb-12">
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {items.map(({ name, href, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'inline-block border-b-2 py-1.5',
                active
                  ? 'border-(--post-accent) text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
