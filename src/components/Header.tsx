import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { NovaLogo } from './NovaLogo';

interface HeaderProps {
  currentPath: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onNavigate: (path: string, hash?: string) => void;
}

export function Header({ currentPath, theme, onToggleTheme, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    hash?: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path, hash);
  };

  const navItems: Array<{ label: string; href: string; path: string; hash?: string }> = [
    { label: 'Converters', href: '/all-tools', path: '/all-tools' },
    { label: 'Categories', href: '/#categories', path: '/', hash: 'categories' },
    { label: 'Guides', href: '/guides', path: '/guides' },
    { label: 'Privacy', href: '/privacy', path: '/privacy' },
    { label: 'FAQ', href: '/#faq', path: '/', hash: 'faq' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-slate-900 dark:text-white"
        >
          <NovaLogo size={28} />
          <span className="font-display text-[17px] font-bold tracking-tight">
            Nova Converter
          </span>
        </a>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {navItems.map((item) => {
            const isActive =
              item.path === currentPath && !item.hash && item.path !== '/';
            return (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.path, item.hash)}
                className={`whitespace-nowrap shrink-0 text-sm font-medium transition-colors hover:text-violet-700 dark:hover:text-violet-400 ${
                  isActive
                    ? 'text-violet-700 dark:text-violet-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch + 1 Primary action */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <a
            href="/all-tools"
            onClick={(e) => handleLinkClick(e, '/all-tools')}
            className="hidden h-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap sm:inline-flex"
          >
            All Tools
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.path, item.hash)}
                className="flex h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/all-tools"
              onClick={(e) => handleLinkClick(e, '/all-tools')}
              className="mt-2 flex h-11 items-center justify-center rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-sm font-semibold text-white"
            >
              Browse All Tools
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
