'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { cn } from '@/lib/utils';

const navItems = {
  '/': {
    name: 'home',
  },
  '/blog': {
    name: 'blog',
  },
};

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="mb-12 tracking-tight md:mb-16">
      <nav className="-mx-3 flex flex-row items-center justify-between">
        <div className="flex flex-row space-x-0 pr-10">
          {Object.entries(navItems).map(([path, { name }]) => {
            const isActive =
              path === '/' ? pathname === '/' : pathname.startsWith(path);

            return (
              <Link
                key={path}
                href={path}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'transition-all hover:text-neutral-800 dark:hover:text-neutral-200 flex align-middle relative py-1 px-2 m-1',
                  isActive && 'text-neutral-900 dark:text-neutral-100'
                )}
              >
                {name}
              </Link>
            );
          })}
        </div>
        <ThemeToggle />
      </nav>
    </header>
  );
}
