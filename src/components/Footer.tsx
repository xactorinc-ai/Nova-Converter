import { CONVERTER_TOOLS, TOOL_CATEGORIES } from '../data/tools';
import { getToolHref } from '../lib/router';
import { NovaLogo } from './NovaLogo';

interface FooterProps {
  onNavigate: (path: string, hash?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string, hash?: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path, hash);
  };

  const popularTools = CONVERTER_TOOLS.filter((t) => t.popular).slice(0, 8);
  const activeCategories = TOOL_CATEGORIES.filter((c) => !c.comingSoon);

  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand summary */}
          <div>
            <a
              href="/"
              onClick={(e) => handleClick(e, '/')}
              className="inline-flex items-center gap-2.5 text-slate-900 dark:text-white"
            >
              <NovaLogo size={26} />
              <span className="font-display text-base font-bold tracking-tight">
                Nova Converter
              </span>
            </a>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              All Your Files. One Place. Free, browser-based conversion utilities for documents, PDFs, images, spreadsheets, data, and archives.
            </p>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-500">
              No account required · Local browser processing
            </p>
          </div>

          {/* Popular Tools */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Popular Converters
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {popularTools.map((tool) => (
                <li key={tool.id}>
                  <a
                    href={getToolHref(tool.slug)}
                    onClick={(e) => handleClick(e, getToolHref(tool.slug))}
                    className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                  >
                    {tool.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Categories
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {activeCategories.map((cat) => (
                <li key={cat.id}>
                  <a
                    href={`/all-tools?category=${cat.id}`}
                    onClick={(e) => handleClick(e, `/all-tools?category=${cat.id}`)}
                    className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                  >
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Platform & Transparency */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href="/all-tools"
                  onClick={(e) => handleClick(e, '/all-tools')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  All Converters
                </a>
              </li>
              <li>
                <a
                  href="/guides"
                  onClick={(e) => handleClick(e, '/guides')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Conversion Guides
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleClick(e, '/about')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  About Nova Converter
                </a>
              </li>
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => handleClick(e, '/privacy')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Privacy &amp; File Handling
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => handleClick(e, '/terms')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Terms of Service
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => handleClick(e, '/contact')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Contact &amp; Feedback
                </a>
              </li>
              <li>
                <a
                  href="/hosting"
                  onClick={(e) => handleClick(e, '/hosting')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Hosting &amp; Architecture
                </a>
              </li>
              <li>
                <a
                  href="/#faq"
                  onClick={(e) => handleClick(e, '/', 'faq')}
                  className="text-slate-600 transition-colors hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-400"
                >
                  Frequently Asked Questions
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:text-slate-500">
          <p>© {new Date().getFullYear()} Nova Converter. All rights reserved.</p>
          <p>Files are processed locally inside your browser — nothing is uploaded to a remote server.</p>
        </div>
      </div>
    </footer>
  );
}
