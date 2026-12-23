import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { CONVERSION_GUIDES, type ConversionGuide } from '../data/guides';
import { TOOL_BY_SLUG } from '../data/tools';
import { getGuideHref, getToolHref } from '../lib/router';

interface GuidesIndexProps {
  onNavigate: (path: string) => void;
}

export function GuidesIndexPage({ onNavigate }: GuidesIndexProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          Conversion Guides
        </h1>
        <p className="mt-2.5 text-base leading-relaxed text-slate-600 dark:text-slate-400">
          Practical, step-by-step instructions covering common document, PDF, image, and data workflows — linked directly to working Nova Converter tools.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {CONVERSION_GUIDES.map((guide) => (
          <a
            key={guide.slug}
            href={getGuideHref(guide.slug)}
            onClick={(e) => handleLink(e, getGuideHref(guide.slug))}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
          >
            <div>
              <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                <span>Guide · {guide.readingTime}</span>
              </p>
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                {guide.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {guide.summary}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 dark:text-violet-400">
              Read guide
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

interface GuideDetailProps {
  guide: ConversionGuide;
  onNavigate: (path: string) => void;
}

export function GuideDetailPage({ guide, onNavigate }: GuideDetailProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const relatedTools = guide.relatedToolSlugs
    .map((s) => TOOL_BY_SLUG.get(s))
    .filter((t) => Boolean(t));

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
      >
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="inline-flex items-center gap-1 hover:text-violet-700 dark:hover:text-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Home
        </a>
        <span aria-hidden="true">/</span>
        <a
          href="/guides"
          onClick={(e) => handleLink(e, '/guides')}
          className="hover:text-violet-700 dark:hover:text-violet-400"
        >
          Guides
        </a>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-slate-900 dark:text-slate-200">{guide.title}</span>
      </nav>

      <header>
        <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
          Conversion Guide · {guide.readingTime}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          {guide.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
          {guide.summary}
        </p>

        <div className="mt-6">
          <a
            href={getToolHref(guide.primaryToolSlug)}
            onClick={(e) => handleLink(e, getToolHref(guide.primaryToolSlug))}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-95"
          >
            {guide.primaryToolLabel}
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </header>

      <div className="mt-10 space-y-8 border-t border-slate-200 pt-8 text-sm leading-relaxed text-slate-700 sm:text-[15px] dark:border-slate-800 dark:text-slate-300">
        {guide.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {section.heading}
            </h2>
            {section.body.map((para, idx) => (
              <p key={idx} className="mt-2.5 text-slate-600 dark:text-slate-400">
                {para}
              </p>
            ))}
            {section.bullets && (
              <ol className="mt-3 space-y-2.5 text-slate-600 dark:text-slate-400">
                {section.bullets.map((item, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-400">
                      0{i + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>

      {relatedTools.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-8 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Related Converters
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {relatedTools.map((tool) =>
              tool ? (
                <a
                  key={tool.id}
                  href={getToolHref(tool.slug)}
                  onClick={(e) => handleLink(e, getToolHref(tool.slug))}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-600"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-slate-900 group-hover:text-violet-700 dark:text-white dark:group-hover:text-violet-400">
                      {tool.title}
                    </p>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {tool.inputLabel} → {tool.outputLabel}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </a>
              ) : null
            )}
          </div>
        </section>
      )}
    </article>
  );
}
