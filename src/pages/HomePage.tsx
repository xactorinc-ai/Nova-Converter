import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FileType,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Music,
  Search,
  ShieldCheck,
  Table2,
  Video,
  X,
} from 'lucide-react';
import { SmartDropzone } from '../components/SmartDropzone';
import { CONVERSION_GUIDES } from '../data/guides';
import { CONVERTER_TOOLS, TOOL_BY_SLUG, TOOL_CATEGORIES } from '../data/tools';
import { filterAndRankTools } from '../lib/conversionUtils';
import { getGuideHref, getToolHref } from '../lib/router';
import type { ConverterTool, ToolCategoryId } from '../types/converter';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onSelectToolWithFile: (tool: ConverterTool, file: File) => void;
}

const CATEGORY_ICONS: Record<ToolCategoryId, React.ComponentType<{ className?: string }>> = {
  pdf: FileText,
  document: FileType,
  image: ImageIcon,
  spreadsheet: FileSpreadsheet,
  'text-data': Table2,
  archive: Archive,
  audio: Music,
  video: Video,
};

const HOME_FAQS = [
  {
    question: 'Do I need to create an account or give my email address?',
    answer:
      'No. Every converter on Nova Converter is immediately available without registration, logins, watermarks, or email gates.',
  },
  {
    question: 'Are my files uploaded to a server?',
    answer:
      'No. Every active converter executes directly inside your browser using JavaScript and Web Workers. Your files remain in your device memory until you close or reset the tab.',
  },
  {
    question: 'Are there file size limits?',
    answer:
      'Because conversions run inside your browser tab, individual limits range from 10 MB to 50 MB depending on format so your device stays responsive. Each tool page lists its exact limit.',
  },
  {
    question: 'Why are Audio and Video converters marked Coming Soon?',
    answer:
      'Reliable MP3/MP4 transcoding requires heavy WebAssembly FFmpeg workers and special cross-origin headers (COOP/COEP) or server-side workers that exceed lightweight free hosting budgets. We only list tools as active when they genuinely work end-to-end.',
  },
  {
    question: 'Can I convert scanned PDFs to editable Word documents?',
    answer:
      'PDF to Word currently extracts embedded selectable text from digital PDFs. Scanned image-based PDFs require optical character recognition (OCR), which is not yet included.',
  },
];

export function HomePage({ onNavigate, onSelectToolWithFile }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const searchResults = useMemo(
    () => (searchQuery.trim() ? filterAndRankTools(CONVERTER_TOOLS, searchQuery).slice(0, 8) : []),
    [searchQuery]
  );

  const popularTools = useMemo(
    () => CONVERTER_TOOLS.filter((t) => t.popular).slice(0, 12),
    []
  );

  const recentTools = useMemo(
    () => CONVERTER_TOOLS.filter((t) => t.recentlyAdded),
    []
  );

  const activeCategories = useMemo(
    () => TOOL_CATEGORIES.filter((c) => !c.comingSoon),
    []
  );

  const upcomingCategories = useMemo(
    () => TOOL_CATEGORIES.filter((c) => c.comingSoon),
    []
  );

  const heroShortcuts = useMemo(
    () =>
      [
        'pdf-to-word',
        'word-to-pdf',
        'compress-pdf',
        'jpg-to-pdf',
        'png-to-webp',
        'csv-to-excel',
      ]
        .map((slug) => TOOL_BY_SLUG.get(slug))
        .filter((t): t is ConverterTool => Boolean(t)),
    []
  );

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-violet-50/70 via-blue-50/30 to-transparent dark:from-violet-950/20 dark:via-blue-950/10 dark:to-transparent"
        />
        <div className="relative mx-auto max-w-4xl px-4 pb-12 pt-11 text-center sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
          <p className="text-sm font-medium text-violet-700 dark:text-violet-400">
            All Your Files. One Place.
          </p>
          <h1 className="mt-2.5 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08] dark:text-white">
            Every File. Every Format. One Simple Tool.
          </h1>
          <p className="mx-auto mt-3.5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
            Convert documents, PDFs, images, and spreadsheets with simple, reliable online tools.
          </p>

          {/* Search bar */}
          <div className="relative mx-auto mt-8 max-w-xl text-left">
            <label htmlFor="home-converter-search" className="sr-only">
              Search for a converter
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                id="home-converter-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for a converter..."
                className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-10 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-violet-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-violet-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div
                role="region"
                aria-label="Search results"
                className="mt-2 rounded-xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                {searchResults.length > 0 ? (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {searchResults.map((tool) => (
                      <li key={tool.id}>
                        <a
                          href={getToolHref(tool.slug)}
                          onClick={(e) => handleLink(e, getToolHref(tool.slug))}
                          className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                              {tool.title}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {tool.inputLabel} → {tool.outputLabel} · {tool.description}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3 py-4 text-center text-sm text-slate-500 dark:text-slate-400">
                    No converter matched &ldquo;{searchQuery}&rdquo;. Try searching for PDF, JPG, WebP, Excel, CSV, or ZIP.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Popular tool shortcuts */}
          <nav
            aria-label="Popular converter shortcuts"
            className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs"
          >
            <span className="font-medium text-slate-500 dark:text-slate-400">Popular:</span>
            {heroShortcuts.map((tool) => (
              <a
                key={tool.id}
                href={getToolHref(tool.slug)}
                onClick={(e) => handleLink(e, getToolHref(tool.slug))}
                className="whitespace-nowrap font-medium text-slate-700 underline-offset-4 transition-colors hover:text-violet-700 hover:underline dark:text-slate-300 dark:hover:text-violet-400"
              >
                {tool.title}
              </a>
            ))}
          </nav>

          {/* Drag-and-drop file detector */}
          <div className="mx-auto mt-7 max-w-3xl text-left">
            <SmartDropzone onSelectToolWithFile={onSelectToolWithFile} />
          </div>
        </div>
      </section>

      {/* Popular Conversion Tools */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Popular Conversion Tools
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Start directly with the formats people convert every day.
            </p>
          </div>
          <a
            href="/all-tools"
            onClick={(e) => handleLink(e, '/all-tools')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-300"
          >
            View all {CONVERTER_TOOLS.length} tools
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {popularTools.map((tool) => {
            const Icon = CATEGORY_ICONS[tool.category];
            return (
              <a
                key={tool.id}
                href={getToolHref(tool.slug)}
                onClick={(e) => handleLink(e, getToolHref(tool.slug))}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors group-hover:bg-violet-50 group-hover:text-violet-700 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-violet-950/60 dark:group-hover:text-violet-400">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {tool.inputLabel} → {tool.outputLabel}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                    {tool.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-500">
                  Up to {tool.maxFileSizeMB} MB · No sign-up
                </p>
              </a>
            );
          })}
        </div>
      </section>

      {/* Categories */}
      <section
        id="categories"
        className="border-y border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Focused toolsets organized by file family so you can find the right converter quickly.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeCategories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.id];
              const count = CONVERTER_TOOLS.filter((t) => t.category === cat.id).length;
              return (
                <a
                  key={cat.id}
                  href={`/all-tools?category=${cat.id}`}
                  onClick={(e) => handleLink(e, `/all-tools?category=${cat.id}`)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-6 transition-colors hover:border-violet-400 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <Icon className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {count} {count === 1 ? 'tool' : 'tools'}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {cat.description}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-violet-700 group-hover:underline dark:text-violet-400">
                    Explore {cat.shortName}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </a>
              );
            })}
          </div>

          {/* Honest Coming Soon row */}
          <div className="mt-8 border-t border-slate-200 pt-8 dark:border-slate-800">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Planned for Future Releases
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {upcomingCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                return (
                  <div
                    key={cat.id}
                    className="flex items-start gap-4 rounded-xl border border-dashed border-slate-300 bg-transparent p-5 dark:border-slate-700"
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500" />
                    <div>
                      <p className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {cat.name} · Coming Soon
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {cat.description} {cat.comingSoonNote}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Recently Added Tools */}
      {recentTools.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <h2 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Recently Added Tools
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Latest browser-native converters
            </span>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recentTools.map((tool) => (
              <a
                key={tool.id}
                href={getToolHref(tool.slug)}
                onClick={(e) => handleLink(e, getToolHref(tool.slug))}
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
              >
                <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  {tool.inputLabel} → {tool.outputLabel}
                </p>
                <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                  {tool.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {tool.description}
                </p>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* How Conversion Works */}
      <section
        id="how-it-works"
        className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              How Conversion Works
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Three straightforward steps from original file to ready download.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            <div>
              <p className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-400">
                01
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Choose your file
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Select a file from your device or drop it straight onto the homepage. Nova Converter validates format and size before processing begins.
              </p>
            </div>
            <div>
              <p className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-400">
                02
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Convert inside your browser
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Adjust format options like resolution, quality, delimiter, or page range. Dedicated browser engines process your file locally in memory.
              </p>
            </div>
            <div>
              <p className="font-mono text-sm font-semibold text-violet-700 dark:text-violet-400">
                03
              </p>
              <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Download your result
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Review the actual output file size, preview supported text or tables, and download immediately with no watermarks or wait queues.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Security */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid gap-10 rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 lg:grid-cols-12 lg:items-center dark:border-slate-800 dark:bg-slate-900">
          <div className="lg:col-span-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Built for Real File Privacy
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
              Instead of uploading confidential contracts, invoices, or spreadsheets to remote conversion servers, Nova Converter executes every implemented tool directly inside your browser sandbox.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <a
                href="/privacy"
                onClick={(e) => handleLink(e, '/privacy')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:underline dark:text-violet-400"
              >
                Read how files are handled
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="/hosting"
                onClick={(e) => handleLink(e, '/hosting')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                GoogieHost &amp; deployment guide
              </a>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-3 lg:col-span-6">
            <div>
              <HardDrive className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                Local processing
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Files stay inside browser memory and are released when you clear the tool or close the tab.
              </p>
            </div>
            <div>
              <Lock className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                No accounts
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                No sign-ups, no passwords, and no email tracking required to convert any file.
              </p>
            </div>
            <div>
              <ShieldCheck className="h-5 w-5 text-violet-600 dark:text-violet-400" />
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-white">
                Safe parsing
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                HTML and SVG inputs are sanitized, and ZIP extraction blocks directory traversal paths.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Practical Guides */}
      <section className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Practical Guides
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Step-by-step instructions to get clean output from common document, image, and data formats.
              </p>
            </div>
            <a
              href="/guides"
              onClick={(e) => handleLink(e, '/guides')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-violet-700 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-300"
            >
              All guides
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CONVERSION_GUIDES.map((guide) => (
              <a
                key={guide.slug}
                href={getGuideHref(guide.slug)}
                onClick={(e) => handleLink(e, getGuideHref(guide.slug))}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-5 transition-colors hover:border-violet-400 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
              >
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span>{guide.readingTime}</span>
                  </p>
                  <h3 className="mt-2.5 font-display text-sm font-semibold leading-snug text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                    {guide.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {guide.summary}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-violet-700 dark:text-violet-400">
                  Read guide
                  <ArrowRight className="h-3 w-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Honest Trust Strip */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-100/70 px-6 py-5 dark:border-slate-800 dark:bg-slate-900/70">
          <p className="font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
            Built for simple, everyday file conversion. No account required.
          </p>
          <a
            href="/all-tools"
            onClick={(e) => handleLink(e, '/all-tools')}
            className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
          >
            Browse All {CONVERTER_TOOLS.length} Tools
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section
        id="faq"
        className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Clear answers on formats, privacy, and how Nova Converter works.
            </p>
          </div>

          <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {HOME_FAQS.map((item) => (
              <details key={item.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-white">
                  <span>{item.question}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
