import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { CONVERTER_TOOLS, TOOL_CATEGORIES } from '../data/tools';
import { filterAndRankTools } from '../lib/conversionUtils';
import { getToolHref } from '../lib/router';
import type { ToolCategoryId } from '../types/converter';

interface AllToolsPageProps {
  initialCategory?: ToolCategoryId;
  onNavigate: (path: string) => void;
}

export function AllToolsPage({ initialCategory, onNavigate }: AllToolsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory ?? 'all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setSelectedCategory(initialCategory ?? 'all');
  }, [initialCategory]);

  const activeCategories = useMemo(
    () => TOOL_CATEGORIES.filter((c) => !c.comingSoon),
    []
  );

  const filteredTools = useMemo(
    () => filterAndRankTools(CONVERTER_TOOLS, query, selectedCategory),
    [query, selectedCategory]
  );

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          All Conversion Tools
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
          {CONVERTER_TOOLS.length} browser-based converters across {activeCategories.length} active categories. Every tool runs privately on your device with no account required.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter converters by category"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900"
        >
          <button
            role="tab"
            type="button"
            aria-selected={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            All ({CONVERTER_TOOLS.length})
          </button>
          {activeCategories.map((cat) => {
            const count = CONVERTER_TOOLS.filter((t) => t.category === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {cat.shortName} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <label htmlFor="all-tools-search" className="sr-only">
            Filter tools
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="all-tools-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results grid */}
      {filteredTools.length > 0 ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <a
              key={tool.id}
              href={getToolHref(tool.slug)}
              onClick={(e) => handleLink(e, getToolHref(tool.slug))}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
            >
              <div>
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {tool.inputLabel} → {tool.outputLabel}
                </p>
                <h2 className="mt-2 font-display text-base font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                  {tool.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {tool.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-500">
                <span>Max {tool.maxFileSizeMB} MB</span>
                <span className="inline-flex items-center gap-1 font-medium text-violet-700 group-hover:translate-x-0.5 transition-transform dark:text-violet-400">
                  Open tool <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No matching converters found
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Clear your search or switch to All categories to browse every available tool.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('all');
            }}
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
